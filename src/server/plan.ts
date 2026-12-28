import type { ApplicationRecord, Lang, Opportunity } from "../shared/schema";
import * as db from "./db";

type Step = Record<Lang, string>;
const step = (en: string, ru: string, uz: string): Step => ({ en, ru, uz });
function prep(o: Opportunity): Step[] {
  if (o.category === "hackathon")
    return [
      step("Register and find a team", "Зарегистрироваться и найти команду", "Ro‘yxatdan o‘tib, jamoa toping"),
      step("Pick one problem and one idea", "Выбрать одну проблему и одну идею", "Bitta muammo va bitta g‘oya tanlang"),
      step("Build a working prototype", "Собрать рабочий прототип", "Ishlaydigan prototip yarating"),
      step("Prepare a short demo", "Подготовить короткое демо", "Qisqa demo tayyorlang"),
    ];
  if (o.category === "competition")
    return [
      step("Register on the platform", "Зарегистрироваться на площадке", "Platformada ro‘yxatdan o‘ting"),
      step("Solve past tasks or play practice games", "Решить прошлые задания или сыграть тренировочные партии", "O‘tgan masalalarni yeching yoki mashq o‘ynang"),
    ];
  return [step("Collect what the application asks for", "Собрать всё, что просит заявка", "Arizada so‘ralgan narsalarni yig‘ing")];
}

/**
 * Builds a starter plan for an application from the opportunity record only:
 * tasks and documents come from published requirements; where none are published, only general
 * preparation steps are added.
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
  // Nothing published to copy: offer general preparation steps. They are advice, not rules of the event.
  if (!opp.requirements.length) for (const s of prep(opp)) tasks.push({ title: s[lang] });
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
