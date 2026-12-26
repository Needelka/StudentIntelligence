import type { ApplicationRecord, Lang, Opportunity } from "../shared/schema";
import * as db from "./db";

/**
 * Builds a starter plan for an application from the opportunity record only:
 * every task and document is taken verbatim from published requirements, never invented.
 */
export function starterPlan(opp: Opportunity, lang: Lang) {
  const L = (x: { en: string; ru: string; uz?: string }) => (lang === "ru" ? x.ru : lang === "uz" ? (x.uz ?? x.en) : x.en);
  const tasks: { title: string; due?: string | null }[] = [
    {
      title:
        lang === "ru"
          ? "Открыть официальную страницу и перепроверить даты и требования"
          : lang === "uz"
            ? "Rasmiy sahifani ochib, sanalar va talablarni qayta tekshiring"
            : "Open the official page and re-check dates and requirements",
    },
  ];
  for (const r of opp.requirements) tasks.push({ title: L(r) });
  for (const c of opp.eligibility.checks) {
    tasks.push({ title: (lang === "ru" ? "Подтвердить: " : lang === "uz" ? "Tasdiqlang: " : "Confirm: ") + L(c.text) });
  }
  const deadlineDate = opp.cycle.deadline ? opp.cycle.deadline.slice(0, 10) : null;
  if (deadlineDate) {
    tasks.push({
      title: lang === "ru" ? "Подать заявку до дедлайна" : lang === "uz" ? "Muddatdan oldin ariza topshiring" : "Submit before the deadline",
      due: deadlineDate,
    });
  }
  const docs = opp.documents.map(L);
  return { tasks, docs, deadline: deadlineDate };
}

export function addToPlan(userId: string, opp: Opportunity, lang: Lang): { application: ApplicationRecord; created: boolean } {
  const existing = db.applicationForOpportunity(userId, opp.id);
  if (existing) return { application: existing, created: false };
  const plan = starterPlan(opp, lang);
  const application = db.createApplication(userId, opp.id, plan.deadline, plan.tasks, plan.docs);
  db.saveOpportunity(userId, opp.id);
  return { application, created: true };
}
