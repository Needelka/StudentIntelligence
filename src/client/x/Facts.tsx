import type { Localized, OpportunityListItem } from "../../shared/schema";
import { useI18n } from "../i18n";
import { prizeOf, todo } from "./factText";
import { Why } from "./Why";
import { Stamp } from "../components/ui";

/** Everything a student needs about an event, on the card itself. Nothing is filled in that no source states. */
export function Facts({ item }: { item: OpportunityListItem }) {
  const { t, date, lang } = useI18n();
  const o = item.opportunity;
  const say = (x?: Localized) => (x ? (x[lang] ?? x.en) : null);
  const day = (iso: string) => date(iso.slice(0, 10), { day: "numeric", month: "long", year: "numeric" });

  const when =
    say(o.info?.when) ??
    (o.cycle.eventStart
      ? `${day(o.cycle.eventStart)}${o.cycle.eventEnd && o.cycle.eventEnd !== o.cycle.eventStart ? ` – ${day(o.cycle.eventEnd)}` : ""}`
      : o.cycle.deadline
        ? `${t("iv2.deadline")}: ${day(o.cycle.deadline)}`
        : null);
  const format = o.format === "unknown" ? null : t(`iv2.f.${o.format}`);
  const where = say(o.info?.where) ?? [format, o.audience?.place].filter(Boolean).join(" · ");
  const prize = prizeOf(item, lang);
  const known = when || where || prize;
  // "todo" falls back to the summary; only a real instruction belongs in this cell
  const summary = o.summary[lang] ?? o.summary.en;
  const action = todo(o, t, lang);
  const cost = o.cost.kind === "unknown" ? null : t(`cost.${o.cost.kind}`);
  // the conditions a student needs before opening the card; a missing one says so
  const rule = o.eligibility.age ?? o.audience;
  const age = rule && (rule.min != null || rule.max != null) ? (rule.min != null && rule.max != null ? `${rule.min}–${rule.max}` : rule.min != null ? `${rule.min}+` : `≤ ${rule.max}`) : null;
  const places = o.eligibility.countries;
  const countries = places.mode === "any" ? t("card.any") : places.mode === "list" ? (places.list ?? []).join(", ") : null;
  const limits = [
    ["card.age", age],
    ["card.countries", countries],
    ["card.deadline", o.cycle.deadline ? day(o.cycle.deadline) : null],
  ] as const;

  return (
    <div className="x-facts">
      <p className="x-about">{summary}</p>
      {o.linkDown && <p className="x-warn">{t("x.linkDown")}</p>}
      {known ? (
        <dl>
          {([["x.when", when], ["x.where", where], ["x.prize", prize], ["x.cost", cost], ["x.todo", action === summary ? null : action]] as const).map(
            ([k, v]) =>
              v && (
                <div key={k} className={k === "x.prize" ? "gold" : undefined}>
                  <dt>{t(k)}</dt>
                  <dd>{v}</dd>
                </div>
              ),
          )}
        </dl>
      ) : (
        <p className="x-unknown">{t("x.unchecked")}</p>
      )}
      <p className="x-limits">
        {limits.map(([k, v]) => (
          <span key={k} className={v ? undefined : "none"}>
            {t(k)}: {v ?? t("card.none")}
          </span>
        ))}
        <Stamp status={o.verification.status} date={o.verification.lastVerified} />
      </p>
      <Why item={item} />
    </div>
  );
}
