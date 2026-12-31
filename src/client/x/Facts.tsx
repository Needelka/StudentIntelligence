import type { OpportunityListItem } from "../../shared/schema";
import { useI18n } from "../i18n";
import { todo } from "./factText";

export const ASK = {
  en: { what: "What to do", format: "Format", where: "Where", due: "Deadline", age: "Age", site: "See official site", online: "Online", in_person: "Offline", hybrid: "Online + offline" },
  ru: { what: "Что делать", format: "Формат", where: "Где", due: "Дедлайн", age: "Возраст", site: "Смотри на сайте", online: "Онлайн", in_person: "Офлайн", hybrid: "Онлайн + офлайн" },
  uz: { what: "Nima qilish", format: "Format", where: "Qayerda", due: "Muddat", age: "Yosh", site: "Rasmiy saytda", online: "Onlayn", in_person: "Oflayn", hybrid: "Onlayn + oflayn" },
};

/** The answers a student looks for first. A missing one says where to find it instead of guessing. */
export function useAnswers() {
  const { t, date, lang } = useI18n();
  const l = ASK[lang];
  return (item: OpportunityListItem) => {
    const o = item.opportunity;
    const rule = o.eligibility.age ?? o.audience;
    const min = rule?.min, max = rule?.max;
    return {
      l,
      what: todo(o, t, lang) || l.site,
      format: o.format === "unknown" ? l.site : l[o.format],
      where: o.info?.where?.[lang] ?? o.info?.where?.en ?? o.audience?.place ?? (o.format === "online" ? l.online : l.site),
      due: o.cycle.deadline ? date(o.cycle.deadline.slice(0, 10), { day: "numeric", month: "long", year: "numeric" }) : l.site,
      age: min != null && max != null ? `${min}–${max}` : min != null ? `${min}+` : max != null ? `≤ ${max}` : l.site,
    };
  };
}

export function Facts({ item }: { item: OpportunityListItem }) {
  const { t } = useI18n();
  const a = useAnswers()(item);
  return (
    <div className="m3-facts">
      {item.opportunity.linkDown && <p className="x-warn">{t("x.linkDown")}</p>}
      <dl>
        {(["what", "format", "where", "due", "age"] as const).map((k) => (
          <div key={k} className={k}>
            <dt>{a.l[k]}</dt>
            <dd>{a[k]}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
