import { createHash } from "node:crypto";
import { z } from "zod";
import { aiConfigured } from "./config";
import { allOpportunities } from "./opportunities";
import { availabilityOf, daysUntil, evaluate, suggestible } from "./eligibility";
import * as db from "./db";
import { complete, AiError } from "./ai/anthropic";
import { interestLabel } from "../shared/labels";
import type {
  EligibilityResult,
  Lang,
  NextMoveItem,
  NextMoveResponse,
  Opportunity,
  Profile,
} from "../shared/schema";

const t = (lang: Lang, en: string, ru: string, uz: string) => (lang === "ru" ? ru : lang === "uz" ? uz : en);
const L = (lang: Lang, x: { en: string; ru: string; uz?: string }) => (lang === "ru" ? x.ru : lang === "uz" ? (x.uz ?? x.en) : x.en);

export interface MatchContext {
  profile: Profile | null;
  saved: Set<string>;
  applied: Set<string>;
  achievementTags: Set<string>;
}

export function matchContext(userId: string | null): MatchContext {
  if (!userId) return { profile: null, saved: new Set(), applied: new Set(), achievementTags: new Set() };
  const profile = db.getProfile(userId);
  const achievements = db.listAchievements(userId);
  return {
    profile,
    saved: new Set(db.listSaved(userId)),
    applied: new Set(db.listApplications(userId).map((a) => a.opportunityId)),
    achievementTags: new Set(achievements.flatMap((a) => a.tags)),
  };
}

/** Transparent scoring: every point can be traced to a profile fact or a record field. */
export function scoreOpportunity(opp: Opportunity, ctx: MatchContext, el: EligibilityResult, now: Date): number {
  let s = 0;
  const interests = new Set(ctx.profile?.interests ?? []);
  const overlap = opp.tags.filter((tag) => interests.has(tag)).length;
  s += overlap * 20;
  s += opp.tags.filter((tag) => ctx.achievementTags.has(tag)).length * 10;
  if (el.verdict === "meets_published") s += 25;
  else if (el.verdict === "cannot_verify") s += 5;
  else s -= 100;
  s += { verified: 10, partial: 5, unverified: -15, listed: 0, auto: 0 }[opp.verification.status];
  const days = daysUntil(opp.cycle.deadline, now);
  if (days != null && days >= 0) s += days <= 60 ? 15 : days <= 120 ? 8 : 3;
  if (ctx.saved.has(opp.id)) s += 10;
  if (el.availability === "closed") s -= 200;
  return s;
}

function actionFor(opp: Opportunity, el: EligibilityResult, applied: boolean, lang: Lang): NextMoveItem["action"] {
  if (applied) {
    return { kind: "prepare", label: t(lang, "Continue your application in My plan", "Продолжить заявку в «Мой план»", "«Mening rejam»da arizani davom ettiring") };
  }
  if (opp.verification.status === "unverified") {
    return {
      kind: "review",
      label: t(lang, "Find the organizer's official page and confirm the rules before committing", "Найти официальную страницу организатора и подтвердить правила, прежде чем участвовать", "Qatnashishdan oldin tashkilotchining rasmiy sahifasini topib, qoidalarni tasdiqlang"),
    };
  }
  if (el.availability === "upcoming") {
    return { kind: "register", label: t(lang, "Check registration on the official page, then add it to your plan", "Проверить регистрацию на официальной странице, затем добавить в план", "Rasmiy sahifada ro‘yxatdan o‘tishni tekshiring, keyin rejaga qo‘shing") };
  }
  if (el.verdict === "meets_published") {
    return { kind: "apply", label: t(lang, "Add to your plan and start preparing", "Добавить в план и начать подготовку", "Rejaga qo‘shib, tayyorgarlikni boshlang") };
  }
  return {
    kind: "review",
    label: t(lang, "Resolve the unknown requirements on the official page, then add to your plan", "Выяснить неизвестные требования на официальной странице, затем добавить в план", "Noma’lum talablarni rasmiy sahifadan aniqlang, keyin rejaga qo‘shing"),
  };
}

function whyMatches(opp: Opportunity, ctx: MatchContext, el: EligibilityResult, achievements: ReturnType<typeof db.listAchievements>, now: Date, lang: Lang): string[] {
  const out: string[] = [];
  const interests = new Set(ctx.profile?.interests ?? []);
  const shared = opp.tags.filter((tag) => interests.has(tag));
  if (shared.length) {
    out.push(
      t(
        lang,
        `Matches your interests: ${shared.map((i) => interestLabel(i, "en")).join(", ")}.`,
        `Совпадает с вашими интересами: ${shared.map((i) => interestLabel(i, "ru")).join(", ")}.`, `Qiziqishlaringizga mos: ${shared.map((i) => interestLabel(i, "uz")).join(", ")}.`,
      ),
    );
  }
  const builds = achievements.find((a) => a.tags.some((tag) => opp.tags.includes(tag)));
  if (builds) {
    out.push(t(lang, `Builds on your entry “${builds.title}”.`, `Продолжает вашу запись «${builds.title}».`, `«${builds.title}» yozuvingizni davom ettiradi.`));
  }
  for (const c of el.criteria) {
    if (c.status === "met" && (c.id === "age" || c.id === "grade" || c.id === "citizenship")) out.push(c.detail);
    if (c.status === "unknown") out.push(`${c.label}: ${c.detail}`);
  }
  const days = daysUntil(opp.cycle.deadline, now);
  if (days != null && days >= 0 && opp.cycle.deadlineText) {
    out.push(t(lang, `${opp.cycle.deadlineText} — ${days} days left.`, `${opp.cycle.deadlineText} — осталось ${days} дн.`, `${opp.cycle.deadlineText} — ${days} kun qoldi.`));
  }
  out.push(
    {
      verified: t(lang, `Checked against official sources on ${opp.verification.lastVerified}.`, `Сверено с официальными источниками ${opp.verification.lastVerified}.`, `Rasmiy manbalar bilan ${opp.verification.lastVerified} da solishtirilgan.`),
      partial: t(lang, `Partly verified on ${opp.verification.lastVerified}; some details are not published.`, `Проверено частично ${opp.verification.lastVerified}; часть данных не опубликована.`, `${opp.verification.lastVerified} da qisman tekshirilgan; ba’zi ma’lumotlar e’lon qilinmagan.`),
      unverified: t(lang, "Not verified: no official source found.", "Не проверено: официальный источник не найден.", "Tekshirilmagan: rasmiy manba topilmadi."),
      listed: t(lang, "Official link only: check dates and rules there.", "Только официальная ссылка: даты и правила проверьте там.", "Faqat rasmiy havola: sana va qoidalarni o‘sha yerda tekshiring."),
      auto: t(lang, "Imported from the organiser's platform.", "Загружено с площадки организатора.", "Tashkilotchi platformasidan olingan."),
    }[opp.verification.status],
  );
  if (ctx.saved.has(opp.id)) out.push(t(lang, "You saved this.", "Вы сохранили это.", "Siz buni saqlagansiz."));
  return out;
}

export function profileGaps(profile: Profile | null, achievementCount: number, lang: Lang): string[] {
  if (!profile) return [];
  const gaps: string[] = [];
  if (!profile.birthDate) gaps.push(t(lang, "Add your date of birth so age rules can be checked.", "Укажите дату рождения, чтобы можно было проверить возрастные правила.", "Yosh qoidalarini tekshirish uchun tug‘ilgan sanangizni kiriting."));
  if (!profile.country) gaps.push(t(lang, "Add your country so country rules can be checked.", "Укажите страну, чтобы можно было проверить правила по странам.", "Davlat qoidalarini tekshirish uchun davlatingizni kiriting."));
  if (profile.grade == null) gaps.push(t(lang, "Add your grade so grade rules can be checked.", "Укажите класс, чтобы можно было проверить правила по классам.", "Sinf qoidalarini tekshirish uchun sinfingizni kiriting."));
  if (!profile.interests.length) gaps.push(t(lang, "Pick at least one interest so recommendations can match you.", "Выберите хотя бы один интерес, чтобы рекомендации могли учитывать вас.", "Tavsiyalar sizga moslashishi uchun kamida bitta qiziqish tanlang."));
  if (!achievementCount) gaps.push(t(lang, "Log an achievement or project so recommendations can build on it.", "Добавьте достижение или проект, чтобы рекомендации могли опираться на них.", "Tavsiyalar tayanishi uchun yutuq yoki loyiha qo‘shing."));
  return gaps;
}

/* ───────────── deterministic core ───────────── */

export function computeNextMove(userId: string, lang: Lang, now: Date) {
  const ctx = matchContext(userId);
  const achievements = db.listAchievements(userId);
  const scored = allOpportunities().map((opp) => {
    const el = evaluate(opp, ctx.profile, now, lang);
    return { opp, el, score: scoreOpportunity(opp, ctx, el, now) };
  });

  const items: NextMoveItem[] = scored
    .filter((x) => x.el.availability !== "closed" && suggestible(x.opp, ctx.profile, now, x.el))
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map(({ opp, el, score }) => ({
      opportunityId: opp.id,
      action: actionFor(opp, el, ctx.applied.has(opp.id), lang),
      whyMatches: whyMatches(opp, ctx, el, achievements, now, lang),
      requirements: [...opp.requirements.map((r) => L(lang, r)), ...el.confirm.map((c) => t(lang, `Confirm: ${c}`, `Подтвердить: ${c}`, `Tasdiqlang: ${c}`))].slice(0, 6),
      deadline: opp.cycle.deadline,
      deadlineText: opp.cycle.deadlineText,
      sourceUrl: opp.officialUrl ?? opp.sources[0]?.url ?? null,
      verificationStatus: opp.verification.status,
      verdict: el.verdict,
      score,
      aiNote: null,
    }));

  const interests = new Set(ctx.profile?.interests ?? []);
  const watch = scored
    .filter((x) => x.el.availability === "closed" && x.el.verdict !== "not_eligible" && x.opp.tags.some((tag) => interests.has(tag) || ctx.achievementTags.has(tag)))
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map(({ opp }) => ({
      opportunityId: opp.id,
      reason: [
        t(lang, `Closed: ${opp.cycle.label}.`, `Закрыто: ${opp.cycle.label}.`, `Yopilgan: ${opp.cycle.label}.`),
        opp.cycle.note ? L(lang, opp.cycle.note) : "",
      ]
        .filter(Boolean)
        .join(" "),
    }));

  return { items, watch, profileGaps: profileGaps(ctx.profile, achievements.length, lang) };
}

/* ───────────── optional AI framing (never changes facts) ───────────── */

const aiOut = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      whyItMatters: z.string().min(1).max(500),
      firstStep: z.string().min(1).max(300),
    }),
  ),
});

function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("no JSON object in model output");
  return JSON.parse(text.slice(start, end + 1));
}

async function addAiNotes(items: NextMoveItem[], userId: string, lang: Lang, now: Date): Promise<void> {
  if (!items.length) return;
  const profile = db.getProfile(userId)!;
  const achievements = db.listAchievements(userId).slice(0, 8);
  const facts = items.map((it) => {
    const opp = allOpportunities().find((o) => o.id === it.opportunityId)!;
    return {
      id: opp.id,
      name: opp.name,
      organization: opp.organization,
      category: opp.category,
      published_facts: it.whyMatches,
      requirements: it.requirements,
      deadline: it.deadlineText,
      verification: opp.verification.status,
    };
  });
  const system = [
    "You write short, honest framing for a student's recommended next steps.",
    "You may ONLY use the facts provided. Never add deadlines, eligibility rules, prizes, costs or any other fact that is not in the input.",
    "Do not predict the student's chances. Do not say the student is eligible unless the facts say they meet the published criteria.",
    `Write in ${lang === "ru" ? "Russian" : lang === "uz" ? "Uzbek (Latin script)" : "English"}. Address the student as 'you'. Be concrete and calm; no hype.`,
    'Return ONLY JSON: {"items":[{"id":"<id>","whyItMatters":"<max 45 words>","firstStep":"<one concrete action, max 25 words>"}]}',
  ].join("\n");
  const user = JSON.stringify({
    today: now.toISOString().slice(0, 10),
    student: {
      interests: profile.interests,
      goals: profile.goals,
      current_projects: profile.currentProjects,
      achievements: achievements.map((a) => ({ kind: a.kind, title: a.title, organization: a.organization, skills: a.skills })),
    },
    recommendations: facts,
  });
  const res = await complete({ system, messages: [{ role: "user", content: user }], maxTokens: 1200 });
  const parsed = aiOut.parse(extractJson(res.text));
  for (const note of parsed.items) {
    const target = items.find((i) => i.opportunityId === note.id);
    if (target) target.aiNote = { whyItMatters: note.whyItMatters.trim(), firstStep: note.firstStep.trim() };
  }
}

const cache = new Map<string, { at: number; value: NextMoveResponse }>();
const TTL_MS = 30 * 60_000;

export async function getNextMove(userId: string, lang: Lang, now: Date, refresh = false): Promise<NextMoveResponse> {
  const core = computeNextMove(userId, lang, now);
  const profile = db.getProfile(userId)!;
  const fingerprint = createHash("sha1")
    .update(
      JSON.stringify([
        lang,
        now.toISOString().slice(0, 10),
        profile,
        db.listAchievements(userId),
        db.listSaved(userId),
        core.items.map((i) => i.opportunityId + i.score),
      ]),
    )
    .digest("hex");
  const key = `${userId}:${fingerprint}`;
  const hit = cache.get(key);
  if (hit && !refresh && Date.now() - hit.at < TTL_MS) return hit.value;

  const base: NextMoveResponse = {
    generatedAt: now.toISOString(),
    items: core.items,
    watch: core.watch,
    profileGaps: core.profileGaps,
    ai: { configured: aiConfigured(), used: false, error: null },
  };
  if (aiConfigured() && core.items.length) {
    try {
      await addAiNotes(base.items, userId, lang, now);
      base.ai.used = base.items.some((i) => i.aiNote);
    } catch (e) {
      base.ai.error = e instanceof AiError ? e.message : "AI framing could not be generated.";
      for (const i of base.items) i.aiNote = null;
    }
  }
  // Only cache successful AI results (or the no-AI case) so a transient failure is retried.
  if (!base.ai.error) cache.set(key, { at: Date.now(), value: base });
  return base;
}
