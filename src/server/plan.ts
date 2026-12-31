import type { ApplicationRecord, Lang, Opportunity } from "../shared/schema";
import { activityOf } from "../shared/activity";
import { pickText, prepOf, SHORT_DAYS } from "../shared/prep";
import * as db from "./db";

export interface PlanTask {
  title: string;
  due?: string | null;
  kind: "prep" | "apply";
  stage?: number;
}

const DAY = 86_400_000;
const L = (x: { en: string; ru: string; uz?: string }, lang: Lang) => (lang === "ru" ? x.ru : lang === "uz" ? (x.uz ?? x.en) : x.en);
const T = (lang: Lang, en: string, ru: string, uz: string) => (lang === "ru" ? ru : lang === "uz" ? uz : en);

/** Up to four weeks of preparation, squeezed to fit when the deadline is closer than that. */
export function preparation(opp: Opportunity, lang: Lang, now: Date): PlanTask[] {
  const weeks = prepOf(activityOf(opp)).weeks;
  const end = opp.cycle.deadline ? new Date(opp.cycle.deadline).getTime() : null;
  const left = end == null ? null : Math.floor((end - now.getTime()) / DAY);
  if (left != null && left < 2) return [];
  const short = left != null && left <= SHORT_DAYS;
  const picked = short ? [weeks[0], weeks[2], weeks[3]] : weeks;
  const span = left == null ? 28 : Math.min(28, left - 1);
  return picked.map((w, i) => ({
    kind: "prep" as const,
    title: pickText(w, lang),
    stage: weeks.indexOf(w),
    due: new Date(now.getTime() + Math.max(1, Math.floor(((i + 1) * span) / picked.length)) * DAY).toISOString().slice(0, 10),
  }));
}

/**
 * A starter plan: preparation (general advice for this kind of event) kept apart from the application itself,
 * whose tasks and documents come only from what the organiser published.
 */
export function starterPlan(opp: Opportunity, lang: Lang, now: Date = new Date()) {
  const apply = (title: string, due?: string | null): PlanTask => ({ kind: "apply", title, due });
  // registration comes first: the other steps only matter once the student is in
  const tasks: PlanTask[] = [apply(T(lang, "Go to the official site and register", "Зайди на официальный сайт и зарегистрируйся", "Rasmiy saytga kirib ro‘yxatdan o‘ting")), ...preparation(opp, lang, now)];
  tasks.push(apply(T(lang, "Open the official page and re-check dates and requirements", "Открыть официальную страницу и перепроверить даты и требования", "Rasmiy sahifani ochib, sanalar va talablarni qayta tekshiring")));
  for (const r of opp.requirements) tasks.push(apply(L(r, lang)));
  for (const c of opp.eligibility.checks) tasks.push(apply(T(lang, "Confirm: ", "Подтвердить: ", "Tasdiqlang: ") + L(c.text, lang)));
  const deadline = opp.cycle.deadline ? opp.cycle.deadline.slice(0, 10) : null;
  if (deadline) tasks.push(apply(T(lang, "Submit before the deadline", "Подать заявку до дедлайна", "Muddatdan oldin ariza topshiring"), deadline));
  return { tasks, docs: opp.documents.map((d) => L(d, lang)), deadline };
}

export function addToPlan(userId: string, opp: Opportunity, lang: Lang, now: Date = new Date()): { application: ApplicationRecord; created: boolean } {
  const existing = db.applicationForOpportunity(userId, opp.id);
  if (existing) return { application: existing, created: false };
  const plan = starterPlan(opp, lang, now);
  const application = db.createApplication(userId, opp.id, plan.deadline, plan.tasks, plan.docs);
  db.saveOpportunity(userId, opp.id);
  return { application, created: true };
}
