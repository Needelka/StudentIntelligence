import { useState } from "react";
import { brandOf, Logo } from "./brand";
import type { OpportunityListItem } from "../../shared/schema";
import { useI18n } from "../i18n";

/** The organiser's mark; when it cannot be had, the event's own first letter, never our logo. */
export function EvLogo({ item }: { item: OpportunityListItem }) {
  const brand = brandOf(item);
  const [failed, setFailed] = useState(false);
  const own = !!item.opportunity.logo;
  const icon = (own || !brand) && !failed && item.opportunity.officialUrl ? `/api/logo/${item.opportunity.id}` : null;
  return (
    <span className="d-logo" aria-hidden>
      {icon ? <img className={own ? "full" : ""} src={icon} alt="" loading="lazy" draggable={false} onError={() => setFailed(true)} /> : brand ? <Logo id={brand} size={34} /> : <b>{item.opportunity.name[0]}</b>}
    </span>
  );
}

export const T = {
  en: { online: "Online", place: "Place on the official site", age: "Age", any: "Age on the official site", years: "years", team: "Team", solo: "Solo", noTeam: "Team: see rules", days: "days left", pick: "Choose", picked: "In plan", more: "Details" },
  ru: { online: "Онлайн", place: "Место на сайте", age: "Возраст", any: "Возраст на сайте", years: "лет", team: "Команда", solo: "Соло", noTeam: "Команда: в правилах", days: "дн. осталось", pick: "Выбрать", picked: "В плане", more: "Подробнее" },
  uz: { online: "Onlayn", place: "Joyi saytda", age: "Yosh", any: "Yosh saytda", years: "yosh", team: "Jamoa", solo: "Yakka", noTeam: "Jamoa: qoidada", days: "kun qoldi", pick: "Tanlash", picked: "Rejada", more: "Batafsil" },
};

/** Only the city and country: no "offline", no street address, no notes after the first sentence. */
const city = (where: string) => {
  const head = where.replace(/^(offline|in person|on site|офлайн|очно|oflayn|yuzma-yuz)\s*[·:,–-]?\s*/i, "").split(/(?<=\p{L}{3})\.\s/u)[0]!.replace(/\s*\([^)]*\)/g, "").replace(/\.$/, "");
  const parts = head.split(", ");
  return parts.length > 2 ? parts.slice(-2).join(", ") : head;
};

/** The two facts a student checks first, plus the days left when a date is published. */
export function useFacts() {
  const { lang } = useI18n();
  const l = T[lang];
  return (i: OpportunityListItem) => {
    const o = i.opportunity;
    const rule = o.eligibility.age ?? o.audience;
    const min = rule?.min, max = rule?.max;
    const age = min != null && max != null ? `${min}–${max} ${l.years}` : min != null ? `${min}+ ${l.years}` : max != null ? `≤ ${max} ${l.years}` : l.any;
    const where = o.info?.where?.[lang] ?? o.info?.where?.en ?? o.audience?.place;
    // an online event is just "Online"; an offline one is just its city and country
    const place = o.format === "online" ? l.online : where ? city(where) : l.place;
    const days = o.cycle.deadline ? Math.ceil((Date.parse(o.cycle.deadline.slice(0, 10)) - Date.now()) / 86_400_000) : -1;
    // codeforces rounds are entered alone; otherwise only a size that was actually read
    const t = o.team ?? (o.id.startsWith("codeforces-") ? { min: 1, max: 1 } : null);
    const team = !t ? l.noTeam : t.max === 1 ? l.solo : `${l.team} ${t.min}/${t.max}`;
    return { l, team, age, place, online: o.format === "online", days: days >= 0 ? days : null };
  };
}
