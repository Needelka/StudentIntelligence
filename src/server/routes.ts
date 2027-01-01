import { deadLinks, linkReport } from "./sync";
import { FileError, filesSchema, readFiles } from "./files";
import { interview, turnsSchema } from "./interview";
import { logoFor } from "./logos";
import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { aiConfigured, config, googleConfigured, mailConfigured, now } from "./config";
import { MailError, resetMail, sendMail, verificationMail } from "./mail";
import { randomBytes } from "node:crypto";
import * as db from "./db";
import { allOpportunities, getOpportunity, loadOpportunities } from "./opportunities";
import { availabilityOf, daysUntil, evaluate, fitsProfile } from "./eligibility";
import { getNextMove, matchContext, scoreOpportunity } from "./nextmove";
import { addToPlan, preparation } from "./plan";
import { aiSteps } from "./ai/plan";
import { rankByFeedback } from "./advice";
import { seedDemoUser } from "./seed";
import { runAdvisor } from "./ai/advisor";
import { essayFeedback } from "./ai/essay";
import { AiError, AiNotConfigured } from "./ai/anthropic";
import { interestLabel } from "../shared/labels";
import {
  ACHIEVEMENT_KINDS,
  CATEGORIES,
  INTERESTS,
  achievementInputSchema,
  applicationPatchSchema,
  goalInputSchema,
  feedbackSchema,
  profileInputSchema,
  type GrowthInsights,
  type Interest,
  type Lang,
  type OpportunityListItem,
  type LockCheck,
  type Profile,
  type SystemStatus,
} from "../shared/schema";

/* ───────────── plumbing ───────────── */

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user: Profile | null;
      guest?: Profile | null;
      lang: Lang;
    }
  }
}

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code = "error",
  ) {
    super(message);
  }
}

const COOKIE = "si_sid";
const MAX_AGE = 60 * 60 * 24 * 90;

function readCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie ?? "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}
const secureFlag = () => (config.production && (config.appUrl.startsWith("https://") || process.env.COOKIE_SECURE === "1") ? "; Secure" : "");
function setSession(res: Response, token: string) {
  res.setHeader(
    "Set-Cookie",
    `${COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${MAX_AGE}${secureFlag()}`,
  );
}
function clearSession(res: Response) {
  res.setHeader("Set-Cookie", `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
}

function parse<S extends z.ZodType>(schema: S, data: unknown): z.infer<S> {
  const r = schema.safeParse(data);
  if (!r.success) {
    const msg = r.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; ");
    throw new HttpError(400, msg, "validation");
  }
  return r.data;
}

const id = (req: Request, name = "id") => {
  const n = Number(req.params[name]);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `Invalid ${name}`);
  return n;
};

function requireUser(req: Request): Profile {
  if (!req.user) throw new HttpError(401, "No active session", "no_session");
  return req.user;
}

/** Small in-memory limiter to keep AI costs predictable. */
const hits = new Map<string, number[]>();
function limit(key: string, max: number, windowMs: number) {
  const t = Date.now();
  const arr = (hits.get(key) ?? []).filter((x) => t - x < windowMs);
  if (arr.length >= max) throw new HttpError(429, "Too many requests. Please wait a moment.", "rate_limited");
  arr.push(t);
  hits.set(key, arr);
}

/** per-IP budget for auth calls; generous because a classroom can share one address */
const AUTH_MAX = Number(process.env.AUTH_RATE_MAX ?? 40);

export function buildRouter(): Router {
  const r = Router();

  r.use((req, _res, next) => {
    const lang = req.header("x-lang");
    req.lang = lang === "ru" || lang === "uz" ? lang : "en";
    const token = readCookie(req, COOKIE);
    const found = token ? db.userByToken(token) : null;
      // only a confirmed account signs in; an old guest cookie is kept just so sign-up can take its data along
      const signedIn = !!found && (found.isDemo || process.env.ENABLE_GUEST === "1" || db.isVerified(found.id));
      req.user = signedIn ? found : null;
      req.guest = signedIn ? null : found;
    next();
  });

  /* ───────────── system & session ───────────── */

  r.get("/system/status", (_req, res) => {
    const data = loadOpportunities();
    const body: SystemStatus = {
      ai: { configured: aiConfigured(), model: null, provider: config.ai.provider },
      opportunityCount: allOpportunities().length,
      dataVerifiedOn: data.verifiedOn,
      now: now().toISOString(),
    };
    res.json(body);
  });

  r.get("/session", (req, res) => res.json({ profile: req.user }));
  // Guests exist only for the automated tests: the site itself requires an account.
  if (process.env.ENABLE_GUEST === "1") r.post("/session/guest", (req, res) => {
    const { token } = db.createUser();
    setSession(res, token);
    res.status(201).json({ profile: db.userByToken(token) });
  });
  // Sample account for automated tests only; never enabled on the live site.
  if (process.env.ENABLE_DEMO === "1")
    r.post("/session/demo", (req, res) => {
      const { token } = seedDemoUser(req.lang);
      setSession(res, token);
      res.status(201).json({ profile: db.userByToken(token) });
    });
  /* ───────────── accounts: e-mail + password (verified via Resend), Google, password reset ───────────── */

  const baseUrl = (req: Request) => config.appUrl || `${req.protocol}://${req.get("host")}`;
  const email = z.string().trim().toLowerCase().email("Enter a valid email address").max(200);
  const newPassword = z.string().min(8, "Use at least 8 characters").max(200);
  const VERIFY_TTL = 24 * 60 * 60_000;
  const RESET_TTL = 60 * 60_000;

  r.get("/auth/config", (_req, res) => res.json({ google: googleConfigured(), email: mailConfigured(), production: config.production, contact: process.env.CONTACT_EMAIL?.trim() || "arslonovalisher095@gmail.com" }));

  /** Sends the verification mail. Throws an HttpError (never silently succeeds). */
  async function sendVerification(req: Request, row: { id: string; email: string; display_name: string }) {
    const token = db.createAuthToken(row.id, "verify", VERIFY_TTL);
    const mail = verificationMail(row.email, row.display_name, baseUrl(req), token);
    if (!mailConfigured()) {
      if (config.production) throw new HttpError(503, "Email sending is not set up on this server yet, so accounts cannot be confirmed.", "mail_not_configured");
      console.log(`\n[dev] Email is not configured. Verification link for ${row.email}:\n  ${baseUrl(req)}/verify?token=${token}\n`);
      return { devLink: `${baseUrl(req)}/verify?token=${token}` };
    }
    try {
      await sendMail(mail);
    } catch (e) {
      throw new HttpError(502, e instanceof MailError ? `We could not send the confirmation email. ${e.message}` : "We could not send the confirmation email.", "mail_failed");
    }
    return {};
  }

  r.post("/auth/signup", async (req, res) => {
    limit(`auth:${req.ip}`, AUTH_MAX, 10 * 60_000);
    const b = parse(z.object({ email, password: newPassword, name: z.string().trim().max(80).default("") }), req.body);
    if (db.emailTaken(b.email)) throw new HttpError(409, "An account with this email already exists. Sign in instead.", "email_taken");
    if (config.production && !mailConfigured()) throw new HttpError(503, "Email sending is not set up on this server yet, so accounts cannot be confirmed.", "mail_not_configured");
    const who = req.user ?? req.guest;
    const keep = who && !who.isDemo && !who.email ? who.id : undefined;
    const id = db.registerAccount(b.email, b.password, b.name, keep);
    const extra = await sendVerification(req, { id, email: b.email, display_name: b.name });
    // No session yet: the address has to be confirmed first.
    res.status(201).json({ pending: true, email: b.email, ...extra });
  });

  r.post("/auth/resend", async (req, res) => {
    limit(`auth:${req.ip}`, AUTH_MAX, 10 * 60_000);
    const b = parse(z.object({ email }), req.body);
    limit(`resend:${b.email}`, 3, 10 * 60_000);
    const row = db.userByEmail(b.email);
    // Same answer whether or not the address exists, so this cannot be used to probe for accounts.
    if (row && !row.email_verified) await sendVerification(req, row);
    res.json({ ok: true });
  });

  r.post("/auth/verify", (req, res) => {
    limit(`auth:${req.ip}`, AUTH_MAX, 10 * 60_000);
    const b = parse(z.object({ token: z.string().min(20).max(200) }), req.body);
    const userId = db.consumeAuthToken(b.token, "verify");
    if (!userId) throw new HttpError(400, "This confirmation link is invalid or has expired. Request a new one.", "bad_token");
    db.markVerified(userId);
    const token = db.sessionTokenOf(userId);
    setSession(res, token);
    res.json({ profile: db.userByToken(token) });
  });

  r.post("/auth/signin", (req, res) => {
    limit(`auth:${req.ip}`, AUTH_MAX, 10 * 60_000);
    const b = parse(z.object({ email, password: z.string().min(1).max(200) }), req.body);
    limit(`signin:${b.email}`, Number(process.env.SIGNIN_RATE_MAX ?? 10), 10 * 60_000);
    const out = db.signIn(b.email, b.password);
    if (!out.ok) {
      if (out.reason === "unverified") throw new HttpError(403, "Confirm your email first. We sent you a link when you signed up.", "email_unverified");
      throw new HttpError(401, "Wrong email or password.", "bad_credentials");
    }
    setSession(res, out.token);
    res.json({ profile: db.userByToken(out.token) });
  });

  r.post("/auth/forgot", async (req, res) => {
    limit(`auth:${req.ip}`, AUTH_MAX, 10 * 60_000);
    const b = parse(z.object({ email }), req.body);
    limit(`forgot:${b.email}`, 3, 10 * 60_000);
    if (!mailConfigured()) throw new HttpError(503, "Email sending is not set up on this server yet, so passwords cannot be reset.", "mail_not_configured");
    const row = db.userByEmail(b.email);
    if (row) {
      const token = db.createAuthToken(row.id, "reset", RESET_TTL);
      try {
        await sendMail(resetMail(row.email, baseUrl(req), token));
      } catch (e) {
        throw new HttpError(502, e instanceof MailError ? `We could not send the email. ${e.message}` : "We could not send the email.", "mail_failed");
      }
    }
    res.json({ ok: true });
  });

  r.post("/auth/reset", (req, res) => {
    limit(`auth:${req.ip}`, AUTH_MAX, 10 * 60_000);
    const b = parse(z.object({ token: z.string().min(20).max(200), password: newPassword }), req.body);
    const userId = db.consumeAuthToken(b.token, "reset");
    if (!userId) throw new HttpError(400, "This reset link is invalid or has expired. Request a new one.", "bad_token");
    db.setPassword(userId, b.password);
    const token = db.sessionTokenOf(userId);
    setSession(res, token);
    res.json({ profile: db.userByToken(token) });
  });

  /* Google: authorization-code flow. The code is exchanged server-side with the client secret. */
  const GSTATE = "si_gstate";
  const gRedirect = (req: Request) => `${baseUrl(req)}/api/auth/google/callback`;
  const gFail = (res: Response, why: string) => {
    res.setHeader("Set-Cookie", `${GSTATE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
    res.redirect(`/signin?error=${encodeURIComponent(why)}`);
  };

  r.get("/auth/google/start", (req, res) => {
    if (!googleConfigured()) return gFail(res, "google_not_configured");
    limit(`auth:${req.ip}`, AUTH_MAX, 10 * 60_000);
    const state = randomBytes(18).toString("base64url");
    res.setHeader("Set-Cookie", `${GSTATE}=${state}; HttpOnly; SameSite=Lax; Path=/; Max-Age=600${secureFlag()}`);
    const q = new URLSearchParams({
      client_id: config.google.clientId,
      redirect_uri: gRedirect(req),
      response_type: "code",
      scope: "openid email profile",
      state,
      prompt: "select_account",
    });
    res.redirect(`${config.google.authUrl}?${q}`);
  });

  r.get("/auth/google/callback", async (req, res) => {
    if (!googleConfigured()) return gFail(res, "google_not_configured");
    if (req.query.error) return gFail(res, "google_denied");
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const saved = readCookie(req, GSTATE);
    if (!code || !state || !saved || state !== saved) return gFail(res, "google_state");
    try {
      const tr = await fetch(config.google.tokenUrl, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: config.google.clientId,
          client_secret: config.google.clientSecret,
          redirect_uri: gRedirect(req),
          grant_type: "authorization_code",
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!tr.ok) {
        console.error(`[google] token exchange ${tr.status}: ${(await tr.text().catch(() => "")).slice(0, 300)}`);
        return gFail(res, "google_exchange");
      }
      const idToken = ((await tr.json()) as { id_token?: string }).id_token;
      // The token came straight from Google over TLS in exchange for our secret, so claims are read without a signature check.
      const claims = idToken ? (JSON.parse(Buffer.from(idToken.split(".")[1] ?? "", "base64url").toString()) as Record<string, any>) : null;
      const okIss = claims && ["https://accounts.google.com", "accounts.google.com"].includes(claims.iss);
      if (!claims || !okIss || claims.aud !== config.google.clientId || claims.exp * 1000 < Date.now()) return gFail(res, "google_token");
      if (!claims.email || claims.email_verified !== true) return gFail(res, "google_unverified");
      const who = req.user ?? req.guest;
      const guest = who && !who.isDemo && !who.email ? who.id : undefined;
      const token = db.googleSignIn({ sub: String(claims.sub), email: String(claims.email).toLowerCase(), name: String(claims.name ?? "").slice(0, 80), picture: String(claims.picture ?? "").slice(0, 500) }, guest);
      setSession(res, token);
      res.redirect("/");
    } catch (e) {
      console.error("[google] callback failed", e);
      gFail(res, "google_exchange");
    }
  });

  r.post("/session/logout", (_req, res) => {
    clearSession(res);
    res.json({ ok: true });
  });
  r.delete("/account", (req, res) => {
    const u = requireUser(req);
    db.deleteUser(u.id);
    clearSession(res);
    res.json({ ok: true });
  });

  /* ───────────── profile ───────────── */

  r.get("/profile", (req, res) => res.json({ profile: requireUser(req) }));
  r.put("/profile", (req, res) => {
    const u = requireUser(req);
    const patch = parse(profileInputSchema.partial(), req.body);
    if (patch.onboarded) {
      const m = { ...u, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) } as Profile;
      const missing = [!m.birthDate && "birthDate", !m.country && "country", !m.interests?.length && "interests"].filter(Boolean);
      if (missing.length) throw new HttpError(400, `Fill in: ${missing.join(", ")}`, "profile_incomplete");
    }
    res.json({ profile: db.updateProfile(u.id, patch) });
  });

  /* ───────────── opportunities ───────────── */

  const listItem = (opp: ReturnType<typeof allOpportunities>[number], req: Request, ctx: ReturnType<typeof matchContext>): OpportunityListItem => {
    const el = evaluate(opp, ctx.profile, now(), req.lang);
    const app = req.user ? db.applicationForOpportunity(req.user.id, opp.id) : null;
    return {
      opportunity: opp,
      eligibility: el,
      fits: fitsProfile(opp, ctx.profile, now(), el),
      matchScore: scoreOpportunity(opp, ctx, el, now()),
      saved: ctx.saved.has(opp.id),
      applicationId: app?.id ?? null,
      daysLeft: daysUntil(opp.cycle.deadline, now()),
    };
  };

  const listQuery = z.object({
    q: z.string().trim().max(100).optional(),
    category: z.enum(CATEGORIES).optional(),
    status: z.enum(["open", "closed", "all"]).optional(),
    verification: z.enum(["verified", "partial", "unverified", "listed", "auto"]).optional(),
    verdict: z.enum(["meets_published", "cannot_verify", "not_eligible"]).optional(),
    interest: z.enum(INTERESTS).optional(),
    country: z.string().length(2).optional(),
    age: z.coerce.number().int().min(5).max(30).optional(),
    deadlineWithin: z.coerce.number().int().min(1).max(730).optional(),
    saved: z.enum(["1"]).optional(),
    sort: z.enum(["match", "deadline", "name", "verified"]).optional(),
  });

  const checkQuery = z.object({
    grade: z.coerce.number().int().min(1).max(12),
    age: z.coerce.number().int().min(10).max(25),
    country: z.string().regex(/^[A-Z]{2}$/),
  });

  // Nothing is stored: the numbers are turned into a throwaway profile for the rules engine.
  // what the daily link check found, for manual review
  r.get("/health/links", (_req, res) => res.json(linkReport()));

  r.get("/check", (req, res) => {
    const q = parse(checkQuery, req.query);
    const at = now();
    const birth = new Date(Date.UTC(at.getUTCFullYear() - q.age, at.getUTCMonth() - 6, at.getUTCDate()));
    const profile = { birthDate: birth.toISOString().slice(0, 10), grade: q.grade, country: q.country, citizenship: q.country } as Profile;
    const down = deadLinks();
    const rows = loadOpportunities().items.filter((o) => !o.officialUrl || !down.has(o.officialUrl)).map((o) => ({ o, el: evaluate(o, profile, at, req.lang) }));
    const line = ({ o, el }: (typeof rows)[number]) => ({
      id: o.id,
      name: o.name,
      url: o.officialUrl ?? "",
      deadline: o.cycle.deadline ?? null,
      closed: el.availability === "closed",
      why: el.criteria.find((c) => c.status === "not_met")?.detail ?? el.criteria.find((c) => c.status === "unknown")?.detail ?? null,
    });
    const listOf = (v: string) => rows.filter((x) => x.el.verdict === v).map(line).sort((a, b) => Number(a.closed) - Number(b.closed) || (a.deadline ?? "9").localeCompare(b.deadline ?? "9"));
    const count = (v: string) => rows.filter((x) => x.el.verdict === v).length;
    const body: LockCheck = {
      total: rows.length,
      pass: count("meets_published"),
      unpublished: count("cannot_verify"),
      locked: count("not_eligible"),
      passList: listOf("meets_published"),
      unclearList: listOf("cannot_verify"),
      lockedList: listOf("not_eligible"),
    };
    res.json(body);
  });

  r.get("/opportunities", (req, res) => {
    const q = parse(listQuery, req.query);
    const ctx = matchContext(req.user?.id ?? null);
    const words = (q.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
    let items = allOpportunities().map((o) => listItem(o, req, ctx));

    items = items.filter(({ opportunity: o, eligibility: el, saved, daysLeft }) => {
      const status = q.status ?? "open";
      if (status === "open" && el.availability === "closed") return false;
      if (status === "closed" && el.availability !== "closed") return false;
      if (q.category && o.category !== q.category) return false;
      if (q.verification && o.verification.status !== q.verification) return false;
      if (q.verdict && el.verdict !== q.verdict) return false;
      if (q.interest && !o.tags.includes(q.interest as Interest)) return false;
      if (q.saved && !saved) return false;
      if (q.country) {
        const rule = o.eligibility.countries;
        if (rule.mode === "list" && !(rule.list ?? []).includes(q.country)) return false;
      }
      if (q.age != null) {
        const a = o.eligibility.age;
        if (a && ((a.min != null && q.age < a.min) || (a.max != null && q.age > a.max))) return false;
      }
      if (q.deadlineWithin != null) {
        if (daysLeft == null || daysLeft < 0 || daysLeft > q.deadlineWithin) return false;
      }
      if (words.length) {
        const hay = `${o.name} ${o.organization} ${o.summary.en} ${o.summary.ru} ${o.tags.join(" ")} ${o.category}`.toLowerCase();
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    });

    const sort = q.sort ?? (req.user ? "match" : "deadline");
    const rank = { verified: 0, partial: 1, auto: 2, listed: 3, unverified: 4 };
    items.sort((a, b) => {
      if (sort === "match") return b.matchScore - a.matchScore;
      if (sort === "name") return a.opportunity.name.localeCompare(b.opportunity.name);
      if (sort === "verified") return rank[a.opportunity.verification.status] - rank[b.opportunity.verification.status];
      const da = a.opportunity.cycle.deadline ? new Date(a.opportunity.cycle.deadline).getTime() : Infinity;
      const dbb = b.opportunity.cycle.deadline ? new Date(b.opportunity.cycle.deadline).getTime() : Infinity;
      return da - dbb;
    });
    res.json({ items, total: allOpportunities().length });
  });

  /* Ustoz suggests: what fits, is still open and is not planned yet, reordered by the student's answers. */
  r.get("/advice", (req, res) => {
    const user = requireUser(req);
    const ctx = matchContext(user.id);
    const open = allOpportunities()
      .map((o) => listItem(o, req, ctx))
      .filter((i) => i.fits && i.applicationId == null && i.eligibility.availability !== "closed" && i.eligibility.verdict !== "not_eligible");
    const ranked = rankByFeedback(open, db.listFeedback(user.id), getOpportunity);
    // at most two of one area among the first picks, so it is not five of the same thing
    const used = new Map<string, number>();
    const items = ranked.filter((i) => {
      const n = used.get(i.opportunity.field ?? "") ?? 0;
      used.set(i.opportunity.field ?? "", n + 1);
      return n < 2;
    });
    res.json({ items: items.slice(0, 8), rated: db.listFeedback(user.id).length });
  });

  r.get("/opportunities/:oppId", (req, res) => {
    const opp = getOpportunity(String(req.params.oppId));
    if (!opp) throw new HttpError(404, "Opportunity not found", "not_found");
    res.json({ item: listItem(opp, req, matchContext(req.user?.id ?? null)) });
  });

  r.get("/feedback", (req, res) => res.json({ feedback: db.listFeedback(requireUser(req).id) }));
  r.put("/feedback/:oppId", (req, res) => {
    const user = requireUser(req);
    const opp = getOpportunity(String(req.params.oppId));
    if (!opp) throw new HttpError(404, "Opportunity not found", "not_found");
    db.saveFeedbackFor(user.id, { opportunityId: opp.id, ...parse(feedbackSchema, req.body) });
    res.json({ feedback: db.listFeedback(user.id) });
  });
  r.delete("/feedback", (req, res) => {
    db.clearFeedback(requireUser(req).id);
    res.json({ feedback: [] });
  });

  r.get("/saved", (req, res) => res.json({ ids: db.listSaved(requireUser(req).id) }));
  r.put("/saved/:oppId", (req, res) => {
    const u = requireUser(req);
    if (!getOpportunity(String(req.params.oppId))) throw new HttpError(404, "Opportunity not found", "not_found");
    db.saveOpportunity(u.id, String(req.params.oppId));
    res.json({ ids: db.listSaved(u.id) });
  });
  r.delete("/saved/:oppId", (req, res) => {
    const u = requireUser(req);
    db.unsaveOpportunity(u.id, String(req.params.oppId));
    res.json({ ids: db.listSaved(u.id) });
  });

  /* ───────────── next move ───────────── */

  r.get("/next-move", async (req, res) => {
    const u = requireUser(req);
    res.json(await getNextMove(u.id, req.lang, now(), req.query.refresh === "1"));
  });

  /* ───────────── applications ───────────── */

  r.get("/applications", (req, res) => res.json({ applications: db.listApplications(requireUser(req).id) }));
  r.post("/applications", async (req, res) => {
    const u = requireUser(req);
    const { opportunityId } = parse(z.object({ opportunityId: z.string() }), req.body);
    const opp = getOpportunity(opportunityId);
    if (!opp) throw new HttpError(404, "Opportunity not found", "not_found");
    if (availabilityOf(opp, now()) === "closed") {
      throw new HttpError(409, "This cycle is closed; it cannot be added to your plan. Save it and re-check the official page for the next cycle.", "closed");
    }
    let { application, created } = addToPlan(u.id, opp, req.lang, now());
    // a new plan is rewritten for this very event when the mentor is available; otherwise the general one stays
    if (created) {
      const steps = await aiSteps(opp, req.lang);
      if (steps) application = db.mentorSteps(u.id, application.id, steps) ?? application;
    }
    res.status(created ? 201 : 200).json({ application, created });
  });
  r.patch("/applications/:id", (req, res) => {
    const u = requireUser(req);
    const a = db.patchApplication(u.id, id(req), parse(applicationPatchSchema, req.body));
    if (!a) throw new HttpError(404, "Application not found", "not_found");
    res.json({ application: a });
  });
  r.post("/applications/:id/mentor", async (req, res) => {
    const u = requireUser(req);
    const cur = db.getApplication(u.id, id(req));
    const opp = cur && getOpportunity(cur.opportunityId);
    if (!cur || !opp) throw new HttpError(404, "Application not found", "not_found");
    const steps = await aiSteps(opp, req.lang);
    if (!steps) throw new HttpError(503, { en: "Ustoz could not write the plan right now.", ru: "Ustoz сейчас не смог составить план.", uz: "Ustoz hozir reja tuza olmadi." }[req.lang], "ai_unavailable");
    res.json({ application: db.mentorSteps(u.id, cur.id, steps) });
  });
  r.post("/applications/:id/rebuild", (req, res) => {
    const u = requireUser(req);
    const cur = db.getApplication(u.id, id(req));
    if (!cur) throw new HttpError(404, "Application not found", "not_found");
    const opp = getOpportunity(cur.opportunityId);
    if (!opp) throw new HttpError(404, "Opportunity not found", "not_found");
    // the student's own deadline wins over the published one
    const own = cur.deadline ? { ...opp, cycle: { ...opp.cycle, deadline: cur.deadline.length === 10 ? `${cur.deadline}T23:59:00Z` : cur.deadline } } : opp;
    const tasks = availabilityOf(opp, now()) === "closed" ? [] : preparation(own, req.lang, now());
    // never wipe a plan when there is nothing to replace it with
    if (!tasks.length) throw new HttpError(409, "There is no time left to prepare before this deadline, so the plan was not changed.", "too_late");
    res.json({ application: db.rebuildPrep(u.id, cur.id, tasks) });
  });
  r.delete("/applications/:id", (req, res) => {
    if (!db.deleteApplication(requireUser(req).id, id(req))) throw new HttpError(404, "Application not found", "not_found");
    res.json({ ok: true });
  });

  const taskBody = z.object({ title: z.string().trim().min(1).max(200), due: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional() });
  r.post("/applications/:id/tasks", (req, res) => {
    const b = parse(taskBody, req.body);
    const a = db.addTask(requireUser(req).id, id(req), b.title, b.due ?? null);
    if (!a) throw new HttpError(404, "Application not found", "not_found");
    res.status(201).json({ application: a });
  });
  r.patch("/applications/:id/tasks/:taskId", (req, res) => {
    const b = parse(taskBody.partial().extend({ done: z.boolean().optional() }), req.body);
    const a = db.patchTask(requireUser(req).id, id(req), id(req, "taskId"), b);
    if (!a) throw new HttpError(404, "Task not found", "not_found");
    res.json({ application: a });
  });
  r.delete("/applications/:id/tasks/:taskId", (req, res) => {
    const a = db.deleteTask(requireUser(req).id, id(req), id(req, "taskId"));
    if (!a) throw new HttpError(404, "Application not found", "not_found");
    res.json({ application: a });
  });
  const docBody = z.object({ name: z.string().trim().min(1).max(200) });
  r.post("/applications/:id/docs", (req, res) => {
    const a = db.addDoc(requireUser(req).id, id(req), parse(docBody, req.body).name);
    if (!a) throw new HttpError(404, "Application not found", "not_found");
    res.status(201).json({ application: a });
  });
  r.patch("/applications/:id/docs/:docId", (req, res) => {
    const b = parse(z.object({ have: z.boolean() }), req.body);
    const a = db.patchDoc(requireUser(req).id, id(req), id(req, "docId"), b.have);
    if (!a) throw new HttpError(404, "Application not found", "not_found");
    res.json({ application: a });
  });
  r.delete("/applications/:id/docs/:docId", (req, res) => {
    const a = db.deleteDoc(requireUser(req).id, id(req), id(req, "docId"));
    if (!a) throw new HttpError(404, "Application not found", "not_found");
    res.json({ application: a });
  });

  /* ───────────── growth ───────────── */

  r.get("/growth", (req, res) => {
    const u = requireUser(req);
    const achievements = db.listAchievements(u.id);
    const goals = db.listGoals(u.id);
    res.json({ achievements, goals, insights: growthInsights(u, achievements, req.lang) });
  });
  r.post("/achievements", (req, res) => {
    const u = requireUser(req);
    res.status(201).json({ achievement: db.addAchievement(u.id, parse(achievementInputSchema, req.body)) });
  });
  r.put("/achievements/:id", (req, res) => {
    const a = db.updateAchievement(requireUser(req).id, id(req), parse(achievementInputSchema, req.body));
    if (!a) throw new HttpError(404, "Not found", "not_found");
    res.json({ achievement: a });
  });
  r.delete("/achievements/:id", (req, res) => {
    if (!db.deleteAchievement(requireUser(req).id, id(req))) throw new HttpError(404, "Not found", "not_found");
    res.json({ ok: true });
  });
  r.post("/goals", (req, res) => {
    const b = parse(goalInputSchema, req.body);
    res.status(201).json({ goal: db.addGoal(requireUser(req).id, b.title, b.targetDate ?? null) });
  });
  r.patch("/goals/:id", (req, res) => {
    const b = parse(goalInputSchema.partial().extend({ done: z.boolean().optional() }), req.body);
    const g = db.patchGoal(requireUser(req).id, id(req), b);
    if (!g) throw new HttpError(404, "Not found", "not_found");
    res.json({ goal: g });
  });
  r.delete("/goals/:id", (req, res) => {
    if (!db.deleteGoal(requireUser(req).id, id(req))) throw new HttpError(404, "Not found", "not_found");
    res.json({ ok: true });
  });

  /* ───────────── essays ───────────── */

  r.get("/essays", (req, res) => res.json({ essays: db.listEssays(requireUser(req).id) }));
  r.post("/essays", (req, res) => {
    const b = parse(
      z.object({ title: z.string().trim().min(1).max(160), prompt: z.string().max(1500).optional(), opportunityId: z.string().nullable().optional() }),
      req.body,
    );
    if (b.opportunityId && !getOpportunity(b.opportunityId)) throw new HttpError(404, "Opportunity not found", "not_found");
    res.status(201).json({ essay: db.createEssay(requireUser(req).id, b.title, b.prompt ?? "", b.opportunityId ?? null) });
  });
  r.get("/essays/:id", (req, res) => {
    const u = requireUser(req);
    const e = db.getEssay(u.id, id(req));
    if (!e) throw new HttpError(404, "Essay not found", "not_found");
    res.json({ essay: e, versions: db.listVersions(u.id, e.id) });
  });
  r.put("/essays/:id", (req, res) => {
    const b = parse(
      z.object({
        title: z.string().trim().min(1).max(160).optional(),
        prompt: z.string().max(1500).optional(),
        content: z.string().max(60_000).optional(),
        opportunityId: z.string().nullable().optional(),
      }),
      req.body,
    );
    const e = db.updateEssay(requireUser(req).id, id(req), b);
    if (!e) throw new HttpError(404, "Essay not found", "not_found");
    res.json({ essay: e });
  });
  r.delete("/essays/:id", (req, res) => {
    if (!db.deleteEssay(requireUser(req).id, id(req))) throw new HttpError(404, "Essay not found", "not_found");
    res.json({ ok: true });
  });
  r.post("/essays/:id/versions", (req, res) => {
    const u = requireUser(req);
    const e = db.getEssay(u.id, id(req));
    if (!e) throw new HttpError(404, "Essay not found", "not_found");
    const b = parse(z.object({ note: z.string().max(120).optional() }), req.body ?? {});
    const last = db.latestVersion(u.id, e.id);
    if (last && last.content === e.content) throw new HttpError(409, "Nothing has changed since the last version.", "unchanged");
    res.status(201).json({ version: db.addVersion(u.id, e.id, e.content, b.note ?? "") });
  });
  r.post("/essays/:id/feedback", async (req, res) => {
    const u = requireUser(req);
    const e = db.getEssay(u.id, id(req));
    if (!e) throw new HttpError(404, "Essay not found", "not_found");
    if (e.content.trim().split(/\s+/).filter(Boolean).length < 30) {
      throw new HttpError(422, "Write at least 30 words before asking for feedback.", "too_short");
    }
    if (!aiConfigured()) throw new HttpError(503, "AI is not configured on this server.", "ai_not_configured");
    limit(`fb:${u.id}`, 12, 10 * 60_000);
    // Feedback is always attached to an exact snapshot of the text it was written about.
    let version = db.latestVersion(u.id, e.id);
    if (!version || version.content !== e.content) version = db.addVersion(u.id, e.id, e.content, "Feedback request")!;
    const feedback = await essayFeedback(u.id, e, e.content, req.lang);
    db.saveFeedback(version.id, feedback);
    res.json({ version: { ...version, feedback } });
  });

  /* ───────────── advisor ───────────── */

  r.get("/advisor/history", (req, res) => res.json({ messages: db.listMessages(requireUser(req).id) }));
  r.delete("/advisor/history", (req, res) => {
    db.clearMessages(requireUser(req).id);
    res.json({ ok: true });
  });
  r.post("/advisor/chat", async (req, res) => {
    const u = requireUser(req);
    const { message, files } = parse(z.object({ message: z.string().trim().max(2000), files: filesSchema }).refine((b) => b.message || b.files.length, "Write a message or attach a file."), req.body);
    if (!aiConfigured()) throw new HttpError(503, "AI is not configured on this server.", "ai_not_configured");
    limit(`chat:${u.id}`, 20, 10 * 60_000);
    const content = (message + (await readFiles(files))).trim();
    const result = await runAdvisor(u.id, content, req.lang, now());
    // Persist only after the AI actually succeeded, so history never contains a question with a fake/missing answer.
    const user = db.addMessage(u.id, "user", content);
    const assistant = db.addMessage(u.id, "assistant", result.text, result.opportunityIds, result.profileUpdates);
    res.json({ user, assistant });
  });

  r.post("/interview", async (req, res) => {
    const u = requireUser(req);
    const { turns, files } = parse(z.object({ turns: turnsSchema, files: filesSchema }), req.body);
    if (!aiConfigured()) throw new HttpError(503, "AI is not configured on this server.", "ai_not_configured");
    limit(`interview:${u.id}`, 40, 10 * 60_000);
    const attached = await readFiles(files);
    const next = turns.map((t) => ({ ...t }));
    if (attached) {
      const last = next[next.length - 1];
      if (last?.from === "me") last.text += attached;
      else next.push({ from: "me", text: attached.trim() });
    }
    res.json({ ...(await interview(u.id, next, req.lang)), attached });
  });

  /** The organiser's own site icon, fetched by event id (never by a URL from the client). */
  r.get("/logo/:oppId", async (req, res) => {
    const icon = await logoFor(String(req.params.oppId));
    // no icon is normal: an empty answer lets the card show its own mark without a console error
    if (!icon) return void res.setHeader("Cache-Control", "public, max-age=3600").status(204).end();
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.type(icon.type).send(icon.body);
  });

  /* ───────────── errors ───────────── */

  r.use((_req, _res, next) => next(new HttpError(404, "Not found", "not_found")));
  r.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof FileError) return res.status(415).json({ error: "bad_file", message: err.message });
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.code, message: err.message });
    if (err instanceof AiNotConfigured) return res.status(503).json({ error: "ai_not_configured", message: "AI is not configured on this server." });
    if (err instanceof AiError) return res.status(502).json({ error: "ai_error", message: err.message });
    console.error("[api] unexpected error:", err);
    res.status(500).json({ error: "internal", message: "Something went wrong on our side." });
  });

  return r;
}

/* ───────────── growth insights (deterministic, from the student's own entries) ───────────── */

function growthInsights(profile: Profile, achievements: ReturnType<typeof db.listAchievements>, lang: Lang): GrowthInsights {
  const t = (en: string, ru: string, uz: string) => (lang === "ru" ? ru : lang === "uz" ? uz : en);
  const skillMap = new Map<string, { display: string; sources: string[] }>();
  for (const a of achievements) {
    for (const s of a.skills) {
      const key = s.trim().toLowerCase();
      const cur = skillMap.get(key) ?? { display: s.trim(), sources: [] };
      cur.sources.push(a.title);
      skillMap.set(key, cur);
    }
  }
  for (const s of profile.skills) {
    const key = s.trim().toLowerCase();
    if (!skillMap.has(key)) skillMap.set(key, { display: s.trim(), sources: [] });
  }
  const skills = [...skillMap.values()]
    .map((v) => ({ skill: v.display, count: v.sources.length, sources: v.sources, selfReportedOnly: v.sources.length === 0 }))
    .sort((a, b) => b.count - a.count || a.skill.localeCompare(b.skill));

  const byKind = Object.fromEntries(ACHIEVEMENT_KINDS.map((k) => [k, achievements.filter((a) => a.kind === k).length])) as GrowthInsights["byKind"];
  const interestCoverage = profile.interests.map((i) => ({ interest: i, count: achievements.filter((a) => a.tags.includes(i)).length }));

  const gaps: GrowthInsights["gaps"] = [];
  for (const c of interestCoverage) {
    if (c.count === 0) {
      gaps.push({
        id: `interest:${c.interest}`,
        text: t(
          `No logged work for “${interestLabel(c.interest, "en")}” yet. Add a project, competition or course that shows this interest.`,
          `Пока нет записей по теме «${interestLabel(c.interest, "ru")}». Добавьте проект, конкурс или курс, которые показывают этот интерес.`, `«${interestLabel(c.interest, "uz")}» bo‘yicha hali ish yozilmagan. Shu qiziqishni ko‘rsatadigan loyiha, tanlov yoki kurs qo‘shing.`,
        ),
      });
    }
  }
  for (const s of skills) {
    if (s.selfReportedOnly) {
      gaps.push({
        id: `skill:${s.skill}`,
        text: t(
          `“${s.skill}” is listed as a skill, but no entry shows it yet.`,
          `Навык «${s.skill}» указан в профиле, но пока ни одна запись его не подтверждает.`, `«${s.skill}» ko‘nikma sifatida ko‘rsatilgan, lekin hali hech bir yozuv uni tasdiqlamaydi.`,
        ),
      });
    }
  }
  if (!byKind.project) gaps.push({ id: "kind:project", text: t("No project logged yet.", "Пока нет ни одного проекта.", "Hali loyiha yozilmagan.") });
  if (!byKind.competition && !byKind.award) gaps.push({ id: "kind:competition", text: t("No competition or award logged yet.", "Пока нет конкурсов или наград.", "Hali tanlov yoki mukofot yozilmagan.") });
  const noEvidence = achievements.filter((a) => !a.evidenceUrl).length;
  if (noEvidence) {
    gaps.push({
      id: "evidence",
      text: t(
        `${noEvidence} of ${achievements.length} entries have no evidence link (certificate, repository, article). Applications often ask for proof.`,
        `У ${noEvidence} из ${achievements.length} записей нет ссылки на подтверждение (сертификат, репозиторий, статья). В заявках часто просят подтверждения.`, `${achievements.length} ta yozuvdan ${noEvidence} tasida dalil havolasi yo‘q (sertifikat, repozitoriy, maqola). Arizalarda ko‘pincha dalil so‘raladi.`,
      ),
    });
  }
  return { skills, byKind, interestCoverage, gaps };
}
