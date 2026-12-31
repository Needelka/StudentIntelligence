/** Fixed lists for languages and skills. Students search and pick; free text is not accepted. */
import type { Lang } from "./schema";

export type Option = readonly [id: string, ru: string, uz: string];

export const LANGUAGE_OPTIONS: readonly Option[] = [
  ["Uzbek", "Узбекский", "O‘zbek tili"], ["Russian", "Русский", "Rus tili"], ["English", "Английский", "Ingliz tili"],
  ["Karakalpak", "Каракалпакский", "Qoraqalpoq tili"], ["Tajik", "Таджикский", "Tojik tili"], ["Kazakh", "Казахский", "Qozoq tili"],
  ["Kyrgyz", "Киргизский", "Qirg‘iz tili"], ["Turkmen", "Туркменский", "Turkman tili"], ["Turkish", "Турецкий", "Turk tili"],
  ["Azerbaijani", "Азербайджанский", "Ozarbayjon tili"], ["Tatar", "Татарский", "Tatar tili"], ["German", "Немецкий", "Nemis tili"],
  ["French", "Французский", "Fransuz tili"], ["Spanish", "Испанский", "Ispan tili"], ["Italian", "Итальянский", "Italyan tili"],
  ["Portuguese", "Португальский", "Portugal tili"], ["Chinese", "Китайский", "Xitoy tili"], ["Japanese", "Японский", "Yapon tili"],
  ["Korean", "Корейский", "Koreys tili"], ["Arabic", "Арабский", "Arab tili"], ["Persian", "Персидский", "Fors tili"],
  ["Hindi", "Хинди", "Hind tili"], ["Urdu", "Урду", "Urdu tili"], ["Polish", "Польский", "Polyak tili"],
  ["Ukrainian", "Украинский", "Ukrain tili"], ["Dutch", "Нидерландский", "Golland tili"], ["Sign language", "Жестовый язык", "Imo-ishora tili"],
];

export const SKILL_OPTIONS: readonly Option[] = [
  // tech
  ["Python", "Python", "Python"], ["JavaScript", "JavaScript", "JavaScript"], ["TypeScript", "TypeScript", "TypeScript"],
  ["C++", "C++", "C++"], ["C#", "C#", "C#"], ["Java", "Java", "Java"], ["Swift", "Swift", "Swift"], ["Kotlin", "Kotlin", "Kotlin"],
  ["HTML & CSS", "HTML и CSS", "HTML va CSS"], ["React", "React", "React"], ["SQL", "SQL", "SQL"], ["Scratch", "Scratch", "Scratch"],
  ["Web development", "Веб-разработка", "Veb dasturlash"], ["Mobile apps", "Мобильные приложения", "Mobil ilovalar"],
  ["Game development", "Разработка игр", "O‘yin yaratish"], ["Machine learning", "Машинное обучение", "Mashinali o‘qitish"],
  ["Data analysis", "Анализ данных", "Ma’lumotlar tahlili"], ["Cybersecurity", "Кибербезопасность", "Kiberxavfsizlik"],
  ["Arduino", "Arduino", "Arduino"], ["Robotics", "Робототехника", "Robototexnika"], ["Electronics", "Электроника", "Elektronika"],
  ["3D modelling", "3D-моделирование", "3D modellashtirish"], ["Data logging", "Сбор данных с датчиков", "Datchikdan ma’lumot yig‘ish"],
  // study
  ["Mathematics", "Математика", "Matematika"], ["Physics", "Физика", "Fizika"], ["Chemistry", "Химия", "Kimyo"],
  ["Biology", "Биология", "Biologiya"], ["Astronomy", "Астрономия", "Astronomiya"], ["Economics", "Экономика", "Iqtisodiyot"],
  ["History", "История", "Tarix"], ["Research", "Исследования", "Tadqiqot"], ["Lab work", "Лабораторные опыты", "Laboratoriya ishlari"],
  ["Essay writing", "Эссе", "Esse yozish"],
  // creative
  ["Drawing", "Рисование", "Rasm chizish"], ["Graphic design", "Графический дизайн", "Grafik dizayn"], ["UI/UX design", "UI/UX-дизайн", "UI/UX dizayn"],
  ["Figma", "Figma", "Figma"], ["Photography", "Фотография", "Fotografiya"], ["Video editing", "Видеомонтаж", "Video montaj"],
  ["Music", "Музыка", "Musiqa"], ["Writing", "Писательство", "Yozuvchilik"], ["Journalism", "Журналистика", "Jurnalistika"],
  // people
  ["Public speaking", "Публичные выступления", "Notiqlik"], ["Debate", "Дебаты", "Debat"], ["Teamwork", "Работа в команде", "Jamoada ishlash"],
  ["Leadership", "Лидерство", "Yetakchilik"], ["Project management", "Управление проектами", "Loyiha boshqaruvi"],
  ["Time management", "Планирование времени", "Vaqtni boshqarish"], ["Problem solving", "Решение задач", "Muammo yechish"],
  ["Teaching", "Преподавание", "O‘qitish"], ["Volunteering", "Волонтёрство", "Ko‘ngillilik"], ["Marketing", "Маркетинг", "Marketing"],
  ["Entrepreneurship", "Предпринимательство", "Tadbirkorlik"], ["Chess", "Шахматы", "Shaxmat"], ["Sports", "Спорт", "Sport"],
];

export const optionLabel = ([id, ru, uz]: Option, lang: Lang) => (lang === "ru" ? ru : lang === "uz" ? uz : id);

/** The list id for any spelling in any of the three languages, or null. */
export function findOption(list: readonly Option[], value: string): string | null {
  const v = value.trim().toLowerCase();
  return list.find((o) => o.some((x) => x.toLowerCase() === v))?.[0] ?? null;
}
export const knownOnly = (list: readonly Option[], values: string[]) => [...new Set(values.map((v) => findOption(list, v)).filter((v): v is string => !!v))];
