import { TAGS } from "./catalog";
import type {
  Availability,
  Criterion,
  EligibilityResult,
  Lang,
  Localized,
  Opportunity,
  Profile,
  Verdict,
} from "../shared/schema";

/**
 * Deterministic eligibility engine.
 *
 * Principles
 *  - It only compares a student's profile with rules that a source actually published.
 *  - A rule the source did not publish is "unknown", never "met".
 *  - Anything that needs the student's own confirmation is listed separately and never counts as "met".
 *  - Unverified (non-official) records can never produce a verdict stronger than "cannot_verify".
 *  - The AI never decides eligibility; it only explains what this module returns.
 */

const t = (lang: Lang, en: string, ru: string, uz: string) => (lang === "ru" ? ru : lang === "uz" ? uz : en);
const L = (lang: Lang, x: Localized) => (lang === "ru" ? x.ru : lang === "uz" ? (x.uz ?? x.en) : x.en);

export function ageOn(birthDate: string, on: Date): number {
  const [y, m, d] = birthDate.split("-").map(Number);
  let age = on.getUTCFullYear() - y;
  const beforeBirthday =
    on.getUTCMonth() + 1 < m || (on.getUTCMonth() + 1 === m && on.getUTCDate() < d);
  if (beforeBirthday) age -= 1;
  return age;
}

const dateOnly = (s: string) => new Date(`${s.slice(0, 10)}T00:00:00Z`);

export function availabilityOf(opp: Opportunity, now: Date): Availability {
  const { cycle } = opp;
  if (cycle.status === "closed") return "closed";
  if (cycle.deadline && now.getTime() > new Date(cycle.deadline).getTime()) return "closed";
  if (cycle.eventEnd && now.getTime() > dateOnly(cycle.eventEnd).getTime() + 86_400_000) return "closed";
  return cycle.status;
}

export function daysUntil(iso: string | null, now: Date): number | null {
  if (!iso) return null;
  return Math.ceil((new Date(iso).getTime() - now.getTime()) / 86_400_000);
}

function ageCriterion(opp: Opportunity, p: Profile | null, now: Date, lang: Lang): Criterion | null {
  const rule = opp.eligibility.age;
  const label = t(lang, "Age", "Возраст", "Yosh");
  if (!rule) {
    return {
      id: "age",
      label,
      status: "unknown",
      detail: t(lang, "The source does not publish an age rule, so age cannot be checked.", "Источник не публикует правило по возрасту, поэтому проверить возраст нельзя.", "Manbada yosh qoidasi e’lon qilinmagan, shuning uchun yoshni tekshirib bo‘lmaydi."),
    };
  }
  const range = `${rule.min ?? "…"}–${rule.max ?? "…"}`;
  if (rule.min == null && rule.max == null) {
    return {
      id: "age",
      label,
      status: "met",
      detail: rule.note ? L(lang, rule.note) : t(lang, "No age limit is published.", "Возрастных ограничений не опубликовано.", "Yosh chegarasi e’lon qilinmagan."),
    };
  }
  if (!p?.birthDate) {
    return {
      id: "age",
      label,
      status: "unknown",
      detail: t(lang, `Rule: ${range}. Add your date of birth to check it.`, `Правило: ${range}. Укажите дату рождения, чтобы проверить.`, `Qoida: ${range}. Tekshirish uchun tug‘ilgan sanangizni kiriting.`),
    };
  }

  const deadlineDate = opp.cycle.deadline ? new Date(opp.cycle.deadline) : null;
  const resolveAt = (v: string | null | undefined): Date | null => {
    if (v === "deadline") return deadlineDate ?? (opp.cycle.eventStart ? dateOnly(opp.cycle.eventStart) : null);
    if (v) return dateOnly(v);
    return null;
  };

  // Rules like Breakthrough Junior Challenge measure min and max on different dates.
  if (rule.minAt || rule.maxAt) {
    const atMin = rule.minAt ? dateOnly(rule.minAt) : now;
    const atMax = rule.maxAt ? dateOnly(rule.maxAt) : now;
    const okMin = rule.min == null || ageOn(p.birthDate, atMin) >= rule.min;
    const okMax = rule.max == null || ageOn(p.birthDate, atMax) <= rule.max;
    return {
      id: "age",
      label,
      status: okMin && okMax ? "met" : "not_met",
      detail: t(
        lang,
        `${(rule.note?.en ?? `Rule: ${range}`).replace(/\.$/, "")}. ${okMin && okMax ? "You satisfy both dates." : "You do not satisfy this rule for the published dates."}`,
        `${(rule.note?.ru ?? `Правило: ${range}`).replace(/\.$/, "")}. ${okMin && okMax ? "Вы подходите по обеим датам." : "По опубликованным датам вы не подходите."}`, `${(rule.note?.uz ?? `Qoida: ${range}`).replace(/\.$/, "")}. ${okMin && okMax ? "Siz ikkala sana bo‘yicha ham mossiz." : "E’lon qilingan sanalar bo‘yicha siz mos emassiz."}`,
      ),
    };
  }

  const at = resolveAt(rule.at ?? null);
  const note = rule.note ? L(lang, rule.note) : `${range}`;
  if (at) {
    const age = ageOn(p.birthDate, at);
    const ok = (rule.min == null || age >= rule.min) && (rule.max == null || age <= rule.max);
    const atText = at.toISOString().slice(0, 10);
    return {
      id: "age",
      label,
      status: ok ? "met" : "not_met",
      detail: t(
        lang,
        `${note} You will be ${age} on ${atText}.`,
        `${note} На ${atText} тебе будет ${age}.`, `${note} ${atText} sanasida yoshingiz ${age} bo‘ladi.`,
      ),
    };
  }

  // The source did not publish the date on which age is measured: be conservative.
  const age = ageOn(p.birthDate, now);
  const lo = age - 1;
  const hi = age + 1;
  const min = rule.min ?? -Infinity;
  const max = rule.max ?? Infinity;
  let status: Criterion["status"];
  if (lo >= min && hi <= max) status = "met";
  else if (hi < min || lo > max) status = "not_met";
  else status = "unknown";
  const suffix =
    status === "met"
      ? t(lang, `You are ${age}; the cut-off date is not published, but you are clearly inside the range.`, `Вам ${age}; дата отсечения не опубликована, но вы уверенно попадаете в диапазон.`, `Yoshingiz ${age}; hisoblash sanasi e’lon qilinmagan, lekin siz oraliqqa aniq tushasiz.`)
      : status === "not_met"
        ? t(lang, `You are ${age}, outside the range.`, `Вам ${age}, это вне диапазона.`, `Yoshingiz ${age}, bu oraliqdan tashqarida.`)
        : t(lang, `You are ${age}; the cut-off date is not published and you are near the edge of the range.`, `Вам ${age}; дата отсечения не опубликована, а вы на границе диапазона.`, `Yoshingiz ${age}; hisoblash sanasi e’lon qilinmagan, siz esa oraliq chegarasidasiz.`);
  return { id: "age", label, status, detail: `${note} ${suffix}` };
}

function gradeCriterion(opp: Opportunity, p: Profile | null, lang: Lang): Criterion | null {
  const rule = opp.eligibility.grades;
  if (!rule) return null;
  const label = t(lang, "Grade", "Класс", "Sinf");
  const range = `${rule.min}–${rule.max}`;
  if (p?.grade == null) {
    return {
      id: "grade",
      label,
      status: "unknown",
      detail: t(lang, `Rule: grades ${range}. Add your grade to check it.`, `Правило: классы ${range}. Укажите свой класс, чтобы проверить.`, `Qoida: ${range}-sinflar. Tekshirish uchun sinfingizni kiriting.`),
    };
  }
  const ok = p.grade >= rule.min && p.grade <= rule.max;
  return {
    id: "grade",
    label,
    status: ok ? "met" : "not_met",
    detail: t(
      lang,
      `Rule: grades ${range}. You are in grade ${p.grade}.`,
      `Правило: классы ${range}. Вы учитесь в ${p.grade}-м классе.`, `Qoida: ${range}-sinflar. Siz ${p.grade}-sinfdasiz.`,
    ),
  };
}

function placeCriterion(
  kind: "country" | "citizenship",
  opp: Opportunity,
  p: Profile | null,
  lang: Lang,
): Criterion | null {
  const rule = opp.eligibility[kind === "country" ? "countries" : "citizenship"];
  const label =
    kind === "country" ? t(lang, "Country", "Страна", "Davlat") : t(lang, "Citizenship", "Гражданство", "Fuqarolik");
  if (rule.mode === "none_stated") {
    // Only show a row for country: it is the question every student asks first.
    if (kind === "citizenship") return null;
    return {
      id: kind,
      label,
      status: "met",
      detail: t(lang, "No country restriction is published.", "Ограничений по странам не опубликовано.", "Davlat bo‘yicha cheklov e’lon qilinmagan."),
    };
  }
  if (rule.mode === "any") {
    if (kind === "citizenship") return null;
    return {
      id: kind,
      label,
      status: "met",
      detail: t(lang, "The source says applicants from any country are accepted.", "Источник сообщает, что принимаются заявки из любой страны.", "Manbaga ko‘ra, istalgan davlatdan ariza qabul qilinadi."),
    };
  }
  const list = rule.list ?? [];
  const value = kind === "country" ? p?.country : p?.citizenship ?? null;
  if (!value) {
    return {
      id: kind,
      label,
      status: "unknown",
      detail: t(
        lang,
        `Limited to: ${list.join(", ")}. Add your ${kind === "country" ? "country" : "citizenship"} to check.`,
        `Ограничено: ${list.join(", ")}. Укажите ${kind === "country" ? "страну" : "гражданство"}, чтобы проверить.`, `Faqat: ${list.join(", ")}. Tekshirish uchun ${kind === "country" ? "davlatingizni" : "fuqaroligingizni"} kiriting.`,
      ),
    };
  }
  const ok = list.includes(value);
  return {
    id: kind,
    label,
    status: ok ? "met" : "not_met",
    detail: t(
      lang,
      `Limited to: ${list.join(", ")}. Yours: ${value}.`,
      `Ограничено: ${list.join(", ")}. У вас: ${value}.`, `Faqat: ${list.join(", ")}. Sizniki: ${value}.`,
    ),
  };
}

export function evaluate(opp: Opportunity, profile: Profile | null, now: Date, lang: Lang): EligibilityResult {
  // Only the link is known for these records: no rule has been read, so nothing is checked.
  if (opp.verification.status === "listed" || opp.verification.status === "auto") {
    return { verdict: "cannot_verify", availability: availabilityOf(opp, now), criteria: [], confirm: [], caveats: [] };
  }
  const criteria = [
    ageCriterion(opp, profile, now, lang),
    gradeCriterion(opp, profile, lang),
    placeCriterion("country", opp, profile, lang),
    placeCriterion("citizenship", opp, profile, lang),
  ].filter((c): c is Criterion => c !== null);

  const availability = availabilityOf(opp, now);
  const confirm = opp.eligibility.checks.map((c) => L(lang, c.text));
  const caveats: string[] = [];

  let verdict: Verdict;
  if (criteria.some((c) => c.status === "not_met")) verdict = "not_eligible";
  else if (criteria.some((c) => c.status === "unknown")) verdict = "cannot_verify";
  else verdict = "meets_published";

  if (opp.verification.status === "unverified") {
    verdict = "cannot_verify";
    caveats.push(
      t(
        lang,
        "This record comes from a non-official source only, so eligibility cannot be confirmed. Check the organizer's own page.",
        "Эта запись основана только на неофициальном источнике, поэтому соответствие подтвердить нельзя. Проверьте страницу организатора.", "Bu yozuv faqat norasmiy manbaga asoslangan, shuning uchun moslikni tasdiqlab bo‘lmaydi. Tashkilotchining o‘z sahifasini tekshiring.",
      ),
    );
  }
  if (opp.verification.status === "partial") {
    caveats.push(
      t(
        lang,
        "Some requirements are not published by the source; see the gaps listed on this record.",
        "Часть требований источник не публикует; см. список пробелов в этой записи.", "Ba’zi talablar manbada e’lon qilinmagan; shu yozuvdagi bo‘shliqlar ro‘yxatiga qarang.",
      ),
    );
  }
  if (availability === "closed") {
    caveats.push(
      t(
        lang,
        "This cycle is closed. The result uses the criteria published for that cycle, which may change.",
        "Этот цикл закрыт. Результат основан на критериях, опубликованных для того цикла; они могут измениться.", "Bu mavsum yopilgan. Natija o‘sha mavsum mezonlariga asoslangan, ular o‘zgarishi mumkin.",
      ),
    );
  }
  if (!profile) {
    caveats.push(t(lang, "Create a profile to check this against your details.", "Создайте профиль, чтобы проверить по вашим данным.", "O‘z ma’lumotlaringiz bilan tekshirish uchun profil yarating."));
  }

  return { verdict, availability, criteria, confirm, caveats };
}

/** Should this appear under "For you"? Interests, age and country, using only what is known. */
export function fitsProfile(opp: Opportunity, profile: Profile | null, now: Date, el: EligibilityResult): boolean {
  if (!profile || el.availability === "closed" || el.verdict === "not_eligible") return false;
  if (!opp.tags.some((tag) => profile.interests.includes(tag))) return false;
  // the category shown on the card must itself be one the student chose
  if (opp.field && !TAGS[opp.field].some((i) => profile.interests.includes(i))) return false;
  // gender is never asked, so girls-only programmes are not suggested; they stay under "All events"
  if (/\bgirls\b/i.test(opp.name)) return false;
  const a = opp.audience;
  if (!a) return true;
  if (profile.birthDate) {
    const age = ageOn(profile.birthDate, now);
    if ((a.min != null && age < a.min) || (a.max != null && age > a.max)) return false;
  }
  if (a.countries && profile.country && !a.countries.includes(profile.country)) return false;
  // an on-site event is only suggested when it is in the student's own country
  if (a.place !== undefined) {
    const home = profile.country ? new Intl.DisplayNames(["en"], { type: "region" }).of(profile.country) : null;
    if (!home || !a.place.toLowerCase().includes(home.toLowerCase())) return false;
  }
  return true;
}
