import type { Lang } from "../../shared/schema";
import { formatDate } from "../i18n";

const LABEL = { en: "Tashkent", ru: "по Ташкенту", uz: "Toshkent vaqti" };

/** A published moment in Tashkent time; null when the source gives a day without a time. */
export function tashkent(iso: string, lang: Lang): string | null {
  if (!/T\d\d:\d\d.*(Z|[+-]\d\d:\d\d)$/.test(iso)) return null;
  const when = formatDate(lang, new Date(Date.parse(iso) + 5 * 3_600_000), { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" });
  return `${when} ${LABEL[lang]}`;
}
