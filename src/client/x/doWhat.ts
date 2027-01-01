import devpost from "../../../data/devpost-list.json";
import type { Lang, Opportunity } from "../../shared/schema";

type T = Record<Lang, string>;
const w = (ru: string, en: string, uz: string): T => ({ ru, en, uz });

/** Written by hand from each record's own description. */
const BY_ID: Record<string, T> = {
  "cosmo-hacks-2026": w("Создать проект, который решает проблему школьников или их сообщества. Сдать код на GitHub и видео 2–3 минуты", "Build a project that solves a problem of students or their community. Submit code on GitHub and a 2–3 minute video", "O‘quvchilar yoki ularning jamoasi muammosini hal qiladigan loyiha yaratish. GitHub’da kod va 2–3 daqiqalik video topshirish"),
  "yygs-2027": w("Подать заявку на 2 недели учёбы в Йельском университете летом", "Apply for a two-week summer program at Yale", "Yel universitetida yozgi 2 haftalik o‘qishga ariza berish"),
  "diamond-challenge-2027": w("Придумать бизнес или социальный проект командой и отправить его концепцию", "Invent a business or social venture as a team and submit the concept", "Jamoa bilan biznes yoki ijtimoiy loyiha o‘ylab, konsepsiyasini yuborish"),
  "conrad-challenge-2027": w("Командой придумать решение реальной проблемы и написать бизнес-план", "As a team, solve a real-world problem and write a business plan", "Jamoa bilan real muammoga yechim topib, biznes-reja yozish"),
  "technovation-girls-2027": w("Командой девочек сделать приложение против проблемы своего района, снять питч и написать бизнес-план", "As a girls’ team, build an app for a community problem, film a pitch and write a business plan", "Qizlar jamoasi bilan mahalla muammosi uchun ilova qilib, pitch video va biznes-reja tayyorlash"),
  "flex-uzbekistan": w("Пройти 3 тура отбора, чтобы год учиться в школе США и жить в семье", "Pass three selection rounds to study one year at a US school with a host family", "AQSh maktabida bir yil o‘qish uchun 3 bosqichli saralashdan o‘tish"),
  "uwc-uzbekistan": w("Пройти отбор на двухлетний диплом IB в школе UWC за границей", "Get selected for the two-year IB Diploma at a UWC school abroad", "Chet eldagi UWC maktabida 2 yillik IB diplomi uchun saralashdan o‘tish"),
  "nasa-space-apps": w("За 2 дня решить задачу на открытых данных NASA вместе с командой", "Solve a challenge with NASA open data in two days with a team", "NASA ochiq ma’lumotlari bilan 2 kunda jamoaviy masala yechish"),
  "breakthrough-junior-challenge": w("Снять видео до 2 минут и объяснить идею из физики, биологии или математики", "Film a video under two minutes explaining a physics, biology or maths idea", "Fizika, biologiya yoki matematikadagi g‘oyani 2 daqiqagacha videoda tushuntirish"),
  "rise-global-winners": w("Программа поддержки талантов 15–17 лет; новый набор не объявлен", "Talent support program for ages 15–17; no new intake announced", "15–17 yoshli iqtidorlar dasturi; yangi qabul e’lon qilinmagan"),
  "uzspace-hackathon-2026": w("За 24 часа в Ташкенте сделать решение на спутниковых данных", "Build a solution on satellite data in 24 hours in Tashkent", "Toshkentda 24 soatda sun’iy yo‘ldosh ma’lumotlari asosida yechim yaratish"),
};

const key = (s: string) => s.trim().toLowerCase();
const THEMES = new Map((devpost as { name: string; themes: string }[]).map((d) => [key(d.name), d.themes]));
const THEME: [string, T][] = [
  ["Machine Learning/AI", w("с искусственным интеллектом", "using AI", "sun’iy intellekt bilan")],
  ["AR/VR", w("в дополненной или виртуальной реальности", "in AR or VR", "AR yoki VR’da")],
  ["Blockchain", w("на блокчейне", "on blockchain", "blokcheynda")],
  ["Cybersecurity", w("для защиты от взломов", "for cybersecurity", "kiberhimoya uchun")],
  ["Gaming", w("в виде игры", "as a game", "o‘yin shaklida")],
  ["Health", w("про здоровье людей", "about health", "salomatlik haqida")],
  ["Education", w("помогающий учиться", "that helps people learn", "o‘qishga yordam beradigan")],
  ["Social Good", w("решающий проблему общества", "solving a social problem", "jamiyat muammosini hal qiladigan")],
  ["Fintech", w("про деньги и платежи", "about money and payments", "pul va to‘lovlar haqida")],
  ["IoT", w("с умными устройствами", "with smart devices", "aqlli qurilmalar bilan")],
  ["Mobile", w("как мобильное приложение", "as a mobile app", "mobil ilova sifatida")],
  ["Web", w("как сайт или веб-сервис", "as a website or web service", "sayt yoki veb-xizmat sifatida")],
  ["Design", w("с упором на дизайн", "with a focus on design", "dizaynga urg‘u berib")],
];
const BUILD = w("Сделать проект", "Build a project", "Loyiha qilish");

/** One line about what the participant does in this very event. */
export function doWhat(o: Opportunity, lang: Lang): string {
  if (BY_ID[o.id]) return BY_ID[o.id]![lang];
  const themes = THEMES.get(key(o.name));
  if (themes) {
    const parts = THEME.filter(([k]) => themes.includes(k)).slice(0, 2).map(([, t]) => t[lang]);
    if (parts.length) return `${BUILD[lang]} ${parts.join(", ")}: «${o.name}»`;
  }
  return o.summary[lang];
}
