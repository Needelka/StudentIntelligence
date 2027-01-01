import type { Lang, Opportunity } from "../../shared/schema";

type T = Record<Lang, string>;
const w = (ru: string, en: string, uz: string): T => ({ ru, en, uz });

const BY_ID: Record<string, T> = {
  "cosmo-hacks-2026": w("Сделать проект для учеников или сообщества: код на GitHub и видео 2–3 минуты", "Build a project for students or your community: code on GitHub and a 2–3 minute video", "O‘quvchilar yoki jamoa uchun loyiha qilish: GitHub’da kod va 2–3 daqiqalik video"),
};
const BY_CATEGORY: Record<Opportunity["category"], T> = {
  competition: w("Выполнить задание конкурса и отправить работу", "Complete the contest task and submit your work", "Tanlov topshirig‘ini bajarib, ishingni yuborish"),
  hackathon: w("Создать проект и показать, как он работает", "Build a project and show how it works", "Loyiha yaratib, qanday ishlashini ko‘rsatish"),
  scholarship: w("Подать заявку на стипендию: анкета и документы", "Apply for a scholarship: form and documents", "Stipendiyaga ariza topshirish: anketa va hujjatlar"),
  grant: w("Описать свою идею и подать заявку на грант", "Describe your idea and apply for the grant", "G‘oyangni yozib, grantga ariza berish"),
  exchange: w("Пройти отбор на учёбу по обмену: анкета и эссе", "Apply for an exchange: form and essays", "Almashinuv dasturiga tanlovdan o‘tish: anketa va esse"),
  summer_school: w("Подать заявку в летнюю школу и пройти отбор", "Apply to the summer school and get selected", "Yozgi maktabga ariza berib, tanlovdan o‘tish"),
  research: w("Провести исследование и представить результат", "Do research and present the result", "Tadqiqot qilib, natijasini taqdim etish"),
  leadership: w("Подать заявку и участвовать в программе лидерства", "Apply and take part in a leadership programme", "Ariza berib, yetakchilik dasturida qatnashish"),
};
const CTF = w("Решать задачи по кибербезопасности: находить уязвимости и флаги", "Solve cybersecurity tasks: find vulnerabilities and flags", "Kiberxavfsizlik masalalarini yechish: zaifliklar va bayroqlarni topish");

/** One plain line: what the participant actually does. */
export function doWhat(o: Opportunity, lang: Lang): string {
  if (BY_ID[o.id]) return BY_ID[o.id]![lang];
  if (o.id.startsWith("ctf-")) return CTF[lang];
  return BY_CATEGORY[o.category][lang];
}
