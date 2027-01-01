/**
 * API journey tests. Spawns the real server on throwaway ports/DBs.
 *   Phase A: no AI key  → AI routes must say so (503), everything else must work.
 *   Phase B: AI wired to the local stub (scripts/stub-anthropic.ts) → verifies plumbing and guards.
 * Run: npm test
 */
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:http";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { startGroqStub, startStub } from "./stub-anthropic";

let failed = 0;
let passed = 0;
const ok = (cond: unknown, name: string, extra?: unknown) => {
  if (cond) passed++;
  else {
    failed++;
    console.error(`  ✗ ${name}`, extra ?? "");
  }
};

async function boot(port: number, env: Record<string, string>): Promise<ChildProcess> {
  const db = `/tmp/si-test-${port}.db`;
  for (const s of ["", "-wal", "-shm"]) rmSync(db + s, { force: true });
  const child = spawn("npx", ["tsx", "src/server/index.ts"], {
    env: { ...process.env, PORT: String(port), DB_PATH: db, NODE_ENV: "production", ANTHROPIC_API_KEY: "", AUTH_RATE_MAX: "1000", ENABLE_DEMO: "1", ENABLE_GUEST: "1", CATALOG: "0", SYNC: "0", SIGNIN_RATE_MAX: "1000", ...env },
    stdio: "ignore",
  });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`http://localhost:${port}/api/system/status`)).ok) return child;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  child.kill();
  throw new Error("server did not start");
}

class Client {
  cookie = "";
  constructor(public base: string) {}
  async req(method: string, path: string, body?: unknown, lang = "en") {
    const res = await fetch(this.base + "/api" + path, {
      method,
      headers: { "content-type": "application/json", cookie: this.cookie, "x-lang": lang },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0];
    let json: any = null;
    try {
      json = await res.json();
    } catch {
      /* empty */
    }
    return { status: res.status, json };
  }
}

async function phaseA() {
  console.log("Phase A — no AI key");
  const MAIL = "/tmp/si-mail-3201.jsonl";
  writeFileSync(MAIL, "");
  const mails = () => readFileSync(MAIL, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l) as { to: string; subject: string; text: string });
  const tokenIn = (m: { text: string }) => decodeURIComponent(/token=([^\s]+)/.exec(m.text)![1]);
  // a stand-in for Google's token endpoint
  let gClaims: Record<string, unknown> = {};
  const google = createServer((req, res) => {
    let b = "";
    req.on("data", (d) => (b += d));
    req.on("end", () => {
      const ok = new URLSearchParams(b).get("client_secret") === "gsecret";
      res.setHeader("content-type", "application/json");
      if (!ok) return void res.writeHead(400).end("{}");
      const payload = Buffer.from(JSON.stringify(gClaims)).toString("base64url");
      res.end(JSON.stringify({ id_token: `x.${payload}.y` }));
    });
  }).listen(3297);
  const child = await boot(3201, { MAIL_CAPTURE_FILE: MAIL, APP_URL: "http://localhost:3201", GOOGLE_CLIENT_ID: "gid", GOOGLE_CLIENT_SECRET: "gsecret", GOOGLE_TOKEN_URL: "http://localhost:3297/token" });
  try {
    const c = new Client("http://localhost:3201");
    const st = await c.req("GET", "/system/status");
    ok(st.json.ai.configured === false, "status reports AI not configured");
    ok(st.json.opportunityCount === 11, "11 curated records loaded", st.json.opportunityCount);

    ok((await c.req("GET", "/profile")).status === 401, "profile requires a session");
    ok((await c.req("GET", "/opportunities")).status === 200, "opportunities browsable without session");


    const g = await c.req("POST", "/session/guest");
    ok(g.status === 201 && g.json.profile.isDemo === false, "guest session");

    const bad = await c.req("PUT", "/profile", { grade: 99 });
    ok(bad.status === 400, "invalid grade rejected", bad.status);
    const upd = await c.req("PUT", "/profile", { displayName: "Test", birthDate: "2010-03-14", country: "UZ", citizenship: "UZ", graduationYear: 2028, grade: 10, interests: ["space", "tech"], languages: ["Uzbek", "English"], onboarded: true });
    ok(upd.status === 200 && upd.json.profile.grade === 10, "profile update");

    const all = await c.req("GET", "/opportunities?status=all");
    const byId = Object.fromEntries(all.json.items.map((i: any) => [i.opportunity.id, i]));
    ok(byId["yygs-2027"].eligibility.verdict === "meets_published", "YYGS: student aged 17 on the cut-off date meets published rules", byId["yygs-2027"].eligibility);
    ok(byId["flex-uzbekistan"].eligibility.verdict === "not_eligible", "FLEX: born outside the published 2027-28 birth-date range → not_eligible");
    ok(byId["cosmo-hacks-2026"].opportunity.officialUrl === "https://www.cosmohacks.com/", "CosmoHack links to the official site");
    ok(byId["cosmo-hacks-2026"].opportunity.sources.every((s: any) => s.type === "official"), "CosmoHack facts come from the official source");
    ok(byId["conrad-challenge-2027"].eligibility.availability === "closed", "closed cycle detected");
    ok(all.json.items.every((i: any) => i.opportunity.sources.length > 0), "every record keeps sources");

    const open = await c.req("GET", "/opportunities");
    ok(open.json.items.every((i: any) => i.eligibility.availability !== "closed"), "default list hides closed cycles");
    const ru = await c.req("GET", "/opportunities/yygs-2027", undefined, "ru");
    ok(/[а-яё]/i.test(ru.json.item.eligibility.criteria[0].label), "RU eligibility strings are localised");

    ok((await c.req("PUT", "/saved/yygs-2027")).json.ids.includes("yygs-2027"), "save");
    ok((await c.req("GET", "/opportunities?saved=1")).json.items.length === 1, "saved filter");
    ok((await c.req("PUT", "/saved/nope")).status === 404, "saving unknown id → 404");
    ok((await c.req("POST", "/interview", { turns: [] })).status === 503, "interview without a key says AI is not configured");

    const nm = await c.req("GET", "/next-move");
    ok(nm.status === 200 && nm.json.items.length > 0 && nm.json.ai.configured === false, "next move works without AI", nm.json.ai);
    ok(nm.json.items.every((i: any) => i.verdict !== "not_eligible"), "next move never recommends not_eligible");
    ok(nm.json.items.every((i: any) => i.aiNote === null), "no AI note is fabricated without AI");

    const closedAdd = await c.req("POST", "/applications", { opportunityId: "conrad-challenge-2027" });
    ok(closedAdd.status === 409, "cannot plan a closed cycle", closedAdd.status);
    const add = await c.req("POST", "/applications", { opportunityId: "yygs-2027" });
    ok(add.status === 201 && add.json.application.tasks.length > 0, "add to plan creates tasks from published requirements");
    const appId = add.json.application.id;
    ok((await c.req("POST", "/applications", { opportunityId: "yygs-2027" })).status === 200, "adding twice is idempotent");
    const task = await c.req("POST", `/applications/${appId}/tasks`, { title: "Ask teacher", due: "2026-12-20" });
    ok(task.status === 201, "add task");
    const tid = task.json.application.tasks.at(-1).id;
    ok((await c.req("PATCH", `/applications/${appId}/tasks/${tid}`, { done: true })).json.application.tasks.find((t: any) => t.id === tid).done, "complete task");
    ok((await c.req("PATCH", `/applications/${appId}`, { status: "preparing" })).json.application.status === "preparing", "status change");
    const prep = add.json.application.tasks.find((t: any) => t.kind === "prep");
    await c.req("PATCH", `/applications/${appId}/tasks/${prep.id}`, { done: true });
    await c.req("PATCH", `/applications/${appId}`, { deadline: "2099-01-01" });
    const re = await c.req("POST", `/applications/${appId}/rebuild`);
    const after = re.json.application;
    ok(re.status === 200 && !!after.planUpdated, "plan dates rebuilt and the update date kept", re.status);
    ok(after.tasks.some((t: any) => t.id === prep.id && t.done) && after.tasks.some((t: any) => t.id === tid && t.done), "finished tasks survive a rebuild");
    ok(after.tasks.filter((t: any) => t.kind === "prep" && t.stage === prep.stage).length === 1, "a finished week is not added twice");
    await c.req("PATCH", `/applications/${appId}`, { deadline: "2000-01-01" });
    ok((await c.req("POST", `/applications/${appId}/rebuild`)).status === 409, "no time left: the plan is not wiped");
    ok((await c.req("PATCH", `/applications/${appId}`, { status: "hacked" })).status === 400, "invalid status rejected");

    const a = await c.req("POST", "/achievements", { kind: "project", title: "Robot", skills: ["Python"], tags: ["tech"] });
    ok(a.status === 201, "add achievement");
    const gr = await c.req("GET", "/growth");
    ok(gr.json.insights.byKind.project === 1 && gr.json.insights.skills[0].skill === "Python", "growth insights computed from record");

    const e = await c.req("POST", "/essays", { title: "Draft" });
    const eid = e.json.essay.id;
    const long = "I like building small things and I learned a lot from every failure along the way, especially when a sensor gave me wrong readings. ".repeat(3);
    ok((await c.req("PUT", `/essays/${eid}`, { content: long })).status === 200, "save essay");
    ok((await c.req("POST", `/essays/${eid}/versions`, { note: "v1" })).status === 201, "create version");
    ok((await c.req("POST", `/essays/${eid}/versions`, {})).status === 409, "duplicate snapshot rejected");
    const fb = await c.req("POST", `/essays/${eid}/feedback`, {});
    ok(fb.status === 503 && fb.json.error === "ai_not_configured", "essay feedback: honest 503 without key", fb);
    const ch = await c.req("POST", "/advisor/chat", { message: "hi" });
    ok(ch.status === 503 && ch.json.error === "ai_not_configured", "advisor: honest 503 without key");
    ok((await c.req("GET", "/advisor/history")).json.messages.length === 0, "failed chat leaves no history");

    const other = new Client("http://localhost:3201");
    await other.req("POST", "/session/guest");
    ok((await other.req("GET", `/essays/${eid}`)).status === 404, "another user cannot read my essay");
    ok((await other.req("GET", "/applications")).json.applications.length === 0, "another user sees no plan");
    ok((await other.req("POST", `/applications/${appId}/rebuild`)).status !== 200, "another user cannot rebuild my plan");

    const acc = new Client("http://localhost:3201");
    ok((await acc.req("POST", "/auth/signup", { email: "a@b.co", password: "short" })).status === 400, "short password rejected");
    ok((await acc.req("POST", "/auth/signup", { email: "nope", password: "longenough1" })).status === 400, "bad email rejected");
    const cfg = await acc.req("GET", "/auth/config");
    ok(cfg.json.google === true && cfg.json.email === true, "auth config reports Google and email as set up");
    const su = await acc.req("POST", "/auth/signup", { email: "Kid@Example.com", password: "longenough1", name: "Kid" });
    ok(su.status === 201 && su.json.pending === true && !su.json.profile, "sign up is pending: no session before the email is confirmed");
    ok((await acc.req("GET", "/profile")).status === 401, "no session after sign up");
    ok(mails().length === 1 && mails()[0].to === "kid@example.com" && /confirm/i.test(mails()[0].subject), "a confirmation email was sent to the address");
    const unv = await new Client("http://localhost:3201").req("POST", "/auth/signin", { email: "kid@example.com", password: "longenough1" });
    ok(unv.status === 403 && unv.json.error === "email_unverified", "cannot sign in before confirming");
    ok((await new Client("http://localhost:3201").req("POST", "/auth/signin", { email: "kid@example.com", password: "nope-nope-1" })).status === 401, "wrong password is 401 even while unverified");
    ok((await acc.req("POST", "/auth/verify", { token: "x".repeat(40) })).status === 400, "unknown confirmation token rejected");
    const v = await acc.req("POST", "/auth/verify", { token: tokenIn(mails()[0]) });
    ok(v.status === 200 && v.json.profile.email === "kid@example.com" && v.json.profile.displayName === "Kid", "confirmation link signs the user in");
    ok((await new Client("http://localhost:3201").req("POST", "/auth/verify", { token: tokenIn(mails()[0]) })).status === 400, "confirmation link is single-use");
    ok((await new Client("http://localhost:3201").req("POST", "/auth/signup", { email: "kid@example.com", password: "longenough1" })).status === 409, "duplicate verified email rejected");
    await acc.req("PUT", "/profile", { grade: 9 });
    const back = new Client("http://localhost:3201");
    ok((await back.req("POST", "/auth/signin", { email: "kid@example.com", password: "wrongpass1" })).status === 401, "wrong password rejected");
    const si = await back.req("POST", "/auth/signin", { email: "kid@example.com", password: "longenough1" });
    ok(si.status === 200 && si.json.profile.grade === 9, "sign in returns the same account and data");

    // unverified squatter does not lock the real owner out
    const sq = new Client("http://localhost:3201");
    await sq.req("POST", "/auth/signup", { email: "owner@example.com", password: "squatter-pass1" });
    const real = new Client("http://localhost:3201");
    ok((await real.req("POST", "/auth/signup", { email: "owner@example.com", password: "owners-pass-2" })).status === 201, "unverified signup can be re-claimed by the real owner");
    const ownerMail = mails().filter((m) => m.to === "owner@example.com").at(-1)!;
    await real.req("POST", "/auth/verify", { token: tokenIn(ownerMail) });
    ok((await new Client("http://localhost:3201").req("POST", "/auth/signin", { email: "owner@example.com", password: "squatter-pass1" })).status === 401, "squatter's password no longer works");
    ok((await new Client("http://localhost:3201").req("POST", "/auth/signin", { email: "owner@example.com", password: "owners-pass-2" })).status === 200, "real owner's password works");

    // resend + forgot never reveal whether an address exists
    const before = mails().length;
    ok((await new Client("http://localhost:3201").req("POST", "/auth/resend", { email: "ghost@example.com" })).status === 200 && mails().length === before, "resend for unknown address: 200, no mail");
    ok((await new Client("http://localhost:3201").req("POST", "/auth/forgot", { email: "ghost@example.com" })).status === 200 && mails().length === before, "forgot for unknown address: 200, no mail");

    // password reset
    ok((await new Client("http://localhost:3201").req("POST", "/auth/forgot", { email: "kid@example.com" })).status === 200, "forgot password accepted");
    const rm = mails().at(-1)!;
    ok(rm.to === "kid@example.com" && /reset/i.test(rm.subject), "reset email sent");
    const rc = new Client("http://localhost:3201");
    ok((await rc.req("POST", "/auth/reset", { token: tokenIn(rm), password: "short" })).status === 400, "reset enforces password length");
    const rs = await rc.req("POST", "/auth/reset", { token: tokenIn(rm), password: "brand-new-pass-3" });
    ok(rs.status === 200 && rs.json.profile.grade === 9, "reset link sets the password and signs in to the same account");
    ok((await new Client("http://localhost:3201").req("POST", "/auth/reset", { token: tokenIn(rm), password: "another-pass-44" })).status === 400, "reset link is single-use");
    ok((await new Client("http://localhost:3201").req("POST", "/auth/signin", { email: "kid@example.com", password: "longenough1" })).status === 401, "old password stops working after reset");

    // Google (token endpoint stubbed)
    const base = "http://localhost:3201/api/auth/google";
    const startRes = await fetch(base + "/start", { redirect: "manual" });
    const loc = new URL(startRes.headers.get("location")!);
    ok(startRes.status === 302 && loc.searchParams.get("client_id") === "gid" && loc.searchParams.get("redirect_uri") === "http://localhost:3201/api/auth/google/callback" && loc.searchParams.get("scope") === "openid email profile", "google start redirects with the right parameters");
    const gstate = loc.searchParams.get("state")!;
    const gcookie = startRes.headers.get("set-cookie")!.split(";")[0];
    const claims = (over: object = {}) => (gClaims = { iss: "https://accounts.google.com", aud: "gid", sub: "g-123", email: "gkid@example.com", email_verified: true, name: "G Kid", picture: "https://lh3.googleusercontent.com/a/test", exp: Math.floor(Date.now() / 1000) + 600, ...over });
    const cb = (state: string, cookie: string, code = "abc") => fetch(`${base}/callback?code=${code}&state=${state}`, { redirect: "manual", headers: { cookie } });
    claims();
    const okRes = await cb(gstate, gcookie);
    ok(okRes.status === 302 && okRes.headers.get("location") === "/" && /si_sid=/.test(okRes.headers.get("set-cookie") ?? ""), "google callback signs in and redirects home");
    const gSession = (okRes.headers.get("set-cookie") ?? "").split(";")[0];
    const gp = await new Client("http://localhost:3201");
    gp.cookie = gSession;
    const me = await gp.req("GET", "/session");
    ok(me.json.profile?.email === "gkid@example.com" && me.json.profile.displayName === "G Kid", "google account created, email verified");
    ok(me.json.profile?.picture === "https://lh3.googleusercontent.com/a/test", "google account photo is kept for the avatar", me.json.profile);
    ok((await cb("wrong", gcookie)).headers.get("location")?.includes("google_state") === true, "google callback rejects a wrong state");
    ok((await cb(gstate, "")).headers.get("location")?.includes("google_state") === true, "google callback rejects a missing state cookie");
    claims({ aud: "someone-else" });
    ok((await cb(gstate, gcookie)).headers.get("location")?.includes("google_token") === true, "google callback rejects a token for another client id");
    claims({ email_verified: false });
    ok((await cb(gstate, gcookie)).headers.get("location")?.includes("google_unverified") === true, "google callback rejects an unverified google email");
    // the same Google user returns to the same account; an existing e-mail account gets linked
    claims({ email: "kid@example.com", sub: "g-999" });
    const linked = await cb(gstate, gcookie);
    const lc = new Client("http://localhost:3201");
    lc.cookie = (linked.headers.get("set-cookie") ?? "").split(";")[0];
    ok((await lc.req("GET", "/session")).json.profile?.grade === 9, "google sign-in with a known email links to the existing account");

    const demo = new Client("http://localhost:3201");
    const d = await demo.req("POST", "/session/demo");
    ok(d.json.profile.isDemo === true, "demo account is flagged isDemo");
    ok((await demo.req("GET", "/growth")).json.achievements.every((x: any) => /Demo data|Демо/.test(x.description)), "demo achievements are labelled as demo data");

    ok((await c.req("DELETE", "/account")).status === 200, "delete account");
    ok((await c.req("GET", "/profile")).status === 401, "session gone after delete");
  } finally {
    child.kill();
    google.close();
  }
}

async function phaseB() {
  console.log("Phase B — AI plumbing against local stub");
  const stub = await startStub(3299);
  const child = await boot(3202, { ANTHROPIC_API_KEY: "test-key", ANTHROPIC_BASE_URL: "http://localhost:3299" });
  try {
    const c = new Client("http://localhost:3202");
    await c.req("POST", "/session/guest");
    await c.req("PUT", "/profile", { displayName: "T", birthDate: "2010-03-14", country: "UZ", grade: 10, interests: ["space"], onboarded: true });

    const ch = await c.req("POST", "/advisor/chat", { message: "What is open?" });
    ok(ch.status === 200, "advisor chat succeeds", ch);
    ok(stub.calls.includes("advisor:tool_use") && stub.calls.includes("advisor:final"), "advisor ran the tool loop");
    ok(ch.json.assistant.opportunityIds.includes("yygs-2027"), "opportunity ids come from tools/DB");
    ok(!ch.json.assistant.content.includes("made-up-999"), "unknown [[opp:id]] stripped from model text", ch.json.assistant.content);
    ok((await c.req("GET", "/advisor/history")).json.messages.length === 2, "history persisted after success");

    const e = await c.req("POST", "/essays", { title: "E" });
    const text = "Technology is very important in the modern world and I am passionate about it. After two weeks I saw the sensor was sitting in direct sunlight, and moving it fixed the numbers. I kept a log every hour for a month.";
    await c.req("PUT", `/essays/${e.json.essay.id}`, { content: text });
    const fb = await c.req("POST", `/essays/${e.json.essay.id}/feedback`, {});
    ok(fb.status === 200, "essay feedback succeeds", fb);
    const dims = fb.json.version.feedback.dimensions;
    ok(dims.find((d: any) => d.id === "voice").suggestions[0].quote !== null, "verbatim quote kept");
    ok(dims.find((d: any) => d.id === "structure").suggestions[0].quote === null, "non-verbatim quote dropped (model cannot misquote the student)");
    ok(fb.json.version.feedback.grammar.length === 0, "grammar item not found in text dropped");
    ok(fb.json.version.content === text, "feedback attached to the exact snapshot");

    const nm = await c.req("GET", "/next-move");
    ok(nm.json.ai.used === true && nm.json.items[0].aiNote?.whyItMatters === "stub why", "next move AI framing attached", nm.json.ai);
    ok(nm.json.items.every((i: any) => i.verdict !== "not_eligible"), "AI cannot change verdicts");
  } finally {
    child.kill();
    stub.close();
  }

  console.log("Phase C — provider error is surfaced, not hidden");
  const stub2 = await startStub(3298, { fail: true });
  const child2 = await boot(3203, { ANTHROPIC_API_KEY: "bad", ANTHROPIC_BASE_URL: "http://localhost:3298" });
  try {
    const c = new Client("http://localhost:3203");
    await c.req("POST", "/session/guest");
    const ch = await c.req("POST", "/advisor/chat", { message: "hello" });
    ok(ch.status >= 400 && /API key/i.test(ch.json.message), "bad key → clear error", ch);
    ok((await c.req("GET", "/advisor/history")).json.messages.length === 0, "no history after provider failure");
    const nm = await c.req("GET", "/next-move");
    ok(nm.status === 200 && nm.json.ai.error && nm.json.items.length > 0, "next move degrades gracefully and reports the AI error");
  } finally {
    child2.kill();
    stub2.close();
  }
}

async function phaseD() {
  console.log("Phase D — Groq provider (OpenAI-format wire, translated)");
  const gstub = await startGroqStub(3299); // 3299 is taken by phase B, which has been closed
  const child3 = await boot(3204, { GROQ_MODEL: "llama-3.3-70b-versatile", GROQ_API_KEY: "gsk-test", GROQ_BASE_URL: "http://localhost:3299" });
  try {
    const c = new Client("http://localhost:3204");
    await c.req("POST", "/session/guest");
    await c.req("PUT", "/profile", { displayName: "T", birthDate: "2010-03-14", country: "UZ", grade: 10, interests: ["space"], onboarded: true });
    const st = await c.req("GET", "/system/status");
    ok(st.json.ai.configured === true && st.json.ai.provider === "groq" && st.json.ai.model === null, "Groq selected by GROQ_API_KEY, model name not exposed", st.json.ai);
    const ch = await c.req("POST", "/advisor/chat", { message: "What is open?" });
    ok(ch.status === 200 && ch.json.assistant.opportunityIds.includes("yygs-2027"), "advisor tool loop works through Groq", ch);
    ok(gstub.calls.filter((x) => x === "retired").length === 1, "a retired model is replaced once and the chat still works", gstub.calls);
    ok(gstub.calls.includes("advisor:tool_calls") && gstub.calls.includes("advisor:final"), "Groq stub saw the tool call and the tool result");
    ok(gstub.problems.length === 0, "request translated to OpenAI format correctly", gstub.problems);
    const e = await c.req("POST", "/essays", { title: "E" });
    await c.req("PUT", `/essays/${e.json.essay.id}`, { content: "After two weeks I saw the sensor was sitting in direct sunlight, and moving it fixed the numbers. I kept a log every hour for a month and learned that careful measurement matters more than a clever idea. I want to study engineering to build tools that other people can trust." });
    const fb = await c.req("POST", `/essays/${e.json.essay.id}/feedback`, {});
    ok(fb.status === 200 && fb.json.version.feedback.summary === "groq", "essay feedback works through Groq", fb);
  } finally {
    child3.kill();
    gstub.close();
  }
}

async function phaseFiles() {
  console.log("Phase F — Ustoz interview and attached files");
  const seen: any[] = [];
  const stub = createServer((req, res) => {
    let raw = "";
    req.on("data", (d) => (raw += d));
    req.on("end", () => {
      const body = JSON.parse(raw);
      seen.push(body);
      const picture = Array.isArray(body.messages.at(-1).content);
      const done = JSON.stringify(body.messages).includes("finish now");
      const content = picture
        ? "A certificate reading ROBOTICS 2026"
        : JSON.stringify(done ? { say: "Thanks", done: true, summary: "tech: knows HTML", goals: "build a site", skills: ["Python", "made-up"] } : { say: "What exactly?", options: ["HTML", "CSS"], multi: true });
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ choices: [{ message: { content } }] }));
    });
  });
  await new Promise<void>((r) => stub.listen(3298, r));
  const child = await boot(3205, { GROQ_API_KEY: "gsk-test", GROQ_BASE_URL: "http://localhost:3298" });
  try {
    const c = new Client("http://localhost:3205");
    await c.req("POST", "/session/guest");
    await c.req("PUT", "/profile", { displayName: "T", birthDate: "2010-03-14", country: "UZ", grade: 10, interests: ["tech"], onboarded: true });
    const file = (name: string, text: string) => ({ name, data: Buffer.from(text).toString("base64") });
    const a = await c.req("POST", "/interview", { turns: [{ from: "bot", text: "Level?" }, { from: "me", text: "Basics" }], files: [file("page.html", "<h1>My page</h1>")] });
    ok(a.status === 200 && a.json.multi === true && a.json.options.length === 2 && a.json.attached.includes("<h1>My page</h1>"), "interview asks a follow-up and reads the file", a);
    ok(JSON.stringify(seen.at(-1)).includes("<h1>My page</h1>") && seen.at(-1).response_format?.type === "json_object", "file text reaches the model, JSON requested");
    const pic = await c.req("POST", "/interview", { turns: [], files: [file("cert.png", "not-really-a-png")] });
    ok(pic.status === 200 && pic.json.attached.includes("ROBOTICS 2026") && seen.at(-2).model === "qwen/qwen3.8-27b", "pictures are read by the vision model", pic);
    ok((await c.req("POST", "/interview", { turns: [], files: [file("x.exe", "MZ")] })).status === 415, "unsupported file type is refused");
    ok((await c.req("POST", "/interview", { turns: [], files: [file("broken.pdf", "nope")] })).status === 415, "unreadable PDF is refused, not guessed");
    const end = await c.req("POST", "/interview", { turns: [{ from: "me", text: "finish now" }] });
    const p = (await c.req("GET", "/profile")).json.profile;
    ok(end.json.done === true && p.skills.includes("Python") && !p.skills.includes("made-up") && p.currentProjects === "tech: knows HTML", "a finished interview saves only known skills", p);
    const chat = await c.req("POST", "/advisor/chat", { message: "", files: [file("notes.txt", "chapter one")] });
    ok(chat.status === 200 && chat.json.user.content.includes("[[file:notes.txt]]\nchapter one"), "chat accepts a file without a message", chat);
  } finally {
    child.kill();
    stub.close();
  }
}

async function phaseCheck() {
  const child = await boot(3377, {});
  try {
    const get = async (q: string) => {
      const r = await fetch("http://127.0.0.1:3377/api/check?" + q);
      return { status: r.status, json: (await r.json()) as any };
    };
    const a = await get("grade=10&age=16&country=UZ");
    const b = await get("grade=10&age=13&country=KZ");
    ok(a.status === 200 && a.json.pass + a.json.unpublished + a.json.locked === a.json.total, "lock check accounts for every programme", a);
    ok(b.json.locked > a.json.locked, "lock check locks more programmes for a 13-year-old outside Uzbekistan", [a.json, b.json]);
    ok((await get("grade=99&age=16&country=UZ")).status === 400, "lock check validates input");
  } finally {
    child.kill();
  }
}

async function phaseCatalog() {
  console.log("Phase E — catalog and required questionnaire");
  const child = await boot(3388, { CATALOG: "1" });
  try {
    const c = new Client("http://localhost:3388");
    await c.req("POST", "/session/guest");
    const skip = await c.req("PUT", "/profile", { displayName: "T", onboarded: true });
    ok(skip.status === 400 && skip.json.error === "profile_incomplete", "questionnaire cannot be skipped", skip);
    const all = await c.req("GET", "/opportunities?status=all");
    const items = all.json.items as any[];
    const junk = await c.req("PUT", "/profile", { skills: ["gsdf"] });
    ok(junk.status === 400, "made-up skills are rejected", junk);
    const real = await c.req("PUT", "/profile", { skills: ["Шахматы", "python"], languages: ["Ingliz tili"] });
    ok(real.status === 200 && real.json.profile.languages[0] === "English", "names in any language map to the list", real.json);
    await c.req("PUT", "/profile", { displayName: "T", birthDate: "2011-03-10", country: "UZ", interests: ["chess"], languages: ["Uzbek"], onboarded: true });
    const fit = (await c.req("GET", "/opportunities?status=all")).json.items.filter((i: any) => i.fits);
    ok(fit.length > 0 && fit.every((i: any) => i.opportunity.tags.includes("chess")), "For you holds only the chosen interest", fit.map((i: any) => i.opportunity.name));
    await c.req("PUT", "/profile", { interests: ["tech", "social_impact"] });
    const kid = (await c.req("GET", "/opportunities?status=all")).json.items.filter((i: any) => i.fits).map((i: any) => i.opportunity.name);
    ok(!kid.includes("Google Summer of Code") && !kid.includes("Congressional App Challenge"), "adult-only and other-country events are not suggested to a 12-year-old in Uzbekistan", kid);
    const first = (await c.req("GET", "/advice")).json.items as any[];
    ok(first.length > 0 && first.every((i) => i.fits), "Ustoz suggests only events that fit", first.length);
    const top = first[0].opportunity.id;
    const bad = await c.req("PUT", `/feedback/${top}`, { good: false, reasons: ["boring"] });
    ok(bad.status === 200 && bad.json.feedback.length === 1, "feedback is saved", bad.json);
    const after = (await c.req("GET", "/advice")).json.items as any[];
    ok(!after.some((i) => i.opportunity.id === top), "a rejected suggestion does not come back");
    ok((await c.req("PUT", `/feedback/${top}`, { good: false, reasons: ["nonsense"] })).status === 400, "unknown reasons are rejected");
    ok((await c.req("DELETE", "/feedback")).status === 200 && (await c.req("GET", "/advice")).json.rated === 0, "feedback can be reset");
    ok(items.length >= 150, "at least 150 events", items.length);
    ok(new Set(items.map((i) => i.opportunity.field)).size >= 15, "many different fields");
    ok(items.every((i) => i.opportunity.sources.length && i.opportunity.field), "every event has a source and a field");
    ok(items.filter((i) => i.opportunity.verification.status === "listed").every((i) => (!i.opportunity.cycle.deadline || !!i.opportunity.info?.source) && i.eligibility.verdict === "cannot_verify"), "link-only records claim dates only with a source, and no eligibility");
  } finally {
    child.kill();
  }
}

await phaseA();
await phaseCheck();
await phaseB();
await phaseD();
await phaseCatalog();
await phaseFiles();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
