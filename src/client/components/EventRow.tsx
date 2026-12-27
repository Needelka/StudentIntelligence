import { Link } from "react-router-dom";
import type { OpportunityListItem } from "../../shared/schema";
import { useI18n } from "../i18n";
import { cx } from "../lib";
import { FieldGlyph } from "./FieldGlyph";
import { Icon, StarButton } from "./ui";

/** One event: area, name, date, save, official site. Dates are shown only when the source publishes one. */
export function EventRow({ it, onSave }: { it: OpportunityListItem; onSave: (it: OpportunityListItem) => void }) {
  const { t, date } = useI18n();
  const o = it.opportunity;
  const left = it.daysLeft != null && it.daysLeft >= 0 ? it.daysLeft : null;
  return (
    <li className="ev-row">
      <i aria-hidden>
        <FieldGlyph field={o.field ?? "social"} size={20} />
      </i>
      <div>
        <Link to={`/opportunities/${o.id}`}>{o.name}</Link>
        <p>
          {o.organization} · {o.summary[document.documentElement.lang as "en"] ?? o.summary.en}
        </p>
      </div>
      <span className={cx("ev-when", left != null && left <= 14 && "hot")}>
        {o.cycle.deadline ? `${date(o.cycle.deadline.slice(0, 10), { day: "numeric", month: "short" })}${left != null ? ` · ${t("ov.daysLeft", { n: left })}` : ""}` : t("sr.datesOnSite")}
      </span>
      <StarButton on={it.saved} onClick={() => onSave(it)} label={it.saved ? t("opp.unsave") : t("opp.save")} />
      {o.officialUrl ? (
        <a className="ev-go" href={o.officialUrl} target="_blank" rel="noreferrer noopener" aria-label={`${t("common.official")}: ${o.name}`}>
          <Icon name="external" size={16} />
        </a>
      ) : (
        <span />
      )}
    </li>
  );
}
