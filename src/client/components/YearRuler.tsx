import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { OpportunityListItem } from "../../shared/schema";
import { formatDate, useI18n } from "../i18n";
import { Icon, Stamp, Verdict } from "./ui";

const DAY = 86_400_000;

/**
 * The year ruler: every record that is still possible, laid on one line of time.
 * Position is computed from the record's own dates; nothing here is invented.
 * A solid bar runs from today to the published deadline. A dashed bar means the
 * organiser has published no deadline (it fades out: we do not know where it ends).
 */
export function YearRuler({ items, showFit = false, linkRecords = false, limit }: { items: OpportunityListItem[]; showFit?: boolean; linkRecords?: boolean; limit?: number }) {
  const { t, lang, date, L } = useI18n();
  const [sel, setSel] = useState<string | null>(null);

  const model = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = today.getTime() - 10 * DAY;
    // window fits the data: last published date plus a month, between 3 and 13 months
    const dates = items
      .filter((i) => i.eligibility.availability !== "closed")
      .map((i) => (i.opportunity.cycle.deadline ? Date.parse(i.opportunity.cycle.deadline) : i.opportunity.cycle.eventStart ? Date.parse(i.opportunity.cycle.eventStart) : 0))
      .filter(Boolean);
    const last = dates.length ? Math.max(...dates) : start;
    const end = start + Math.min(400 * DAY, Math.max(100 * DAY, last + 35 * DAY - start));
    const span = end - start;
    const pct = (ms: number) => Math.min(100, Math.max(0, ((ms - start) / span) * 100));
    const todayPct = pct(today.getTime());

    const rows = items
      .filter((i) => i.eligibility.availability !== "closed")
      .map((i) => {
        const c = i.opportunity.cycle;
        const dl = c.deadline ? Date.parse(c.deadline) : null;
        let kind: "bar" | "open" | "event";
        let from = todayPct;
        let to = todayPct;
        let label = "";
        if (dl) {
          kind = "bar";
          to = pct(dl);
          label = date(c.deadline!.slice(0, 10), { day: "numeric", month: "short" });
        } else if (c.eventStart) {
          kind = "event";
          from = pct(Date.parse(c.eventStart));
          to = pct(Date.parse(c.eventEnd ?? c.eventStart) + DAY);
          label = date(c.eventStart, { day: "numeric", month: "short" });
        } else {
          kind = "open";
          to = 100;
          label = t("ruler.noDeadline");
        }
        const sortKey = dl ?? (c.eventStart ? Date.parse(c.eventStart) : Infinity);
        return { item: i, kind, from, to, label, sortKey };
      })
      .sort((a, b) => a.sortKey - b.sortKey);

    const months: { label: string; left: number }[] = [];
    const d = new Date(start);
    d.setDate(1);
    d.setMonth(d.getMonth() + 1);
    while (d.getTime() < end) {
      months.push({ label: formatDate(lang, d, { month: "short", year: d.getMonth() === 0 ? "numeric" : undefined }), left: pct(d.getTime()) });
      d.setMonth(d.getMonth() + 1);
    }
    return { rows: limit ? rows.slice(0, limit) : rows, months, todayPct };
  }, [items, lang, limit]);

  const current = model.rows.find((r) => r.item.opportunity.id === sel) ?? null;

  if (!model.rows.length) return <p className="muted">{t("ruler.empty")}</p>;

  return (
    <div className="ruler">
      <div className="ruler-axis" aria-hidden>
        {model.months.map((m) => (
          <span key={m.left} style={{ left: `${m.left}%` }}>
            {m.label}
          </span>
        ))}
      </div>
      <div className="ruler-rows">
        <div className="ruler-grid" aria-hidden>
          {model.months.map((m) => (
            <i key={m.left} style={{ left: `${m.left}%` }} />
          ))}
          <div className="ruler-today" style={{ left: `${model.todayPct}%` }}>
            <b>{t("ruler.today")}</b>
          </div>
        </div>
        {model.rows.map((r, idx) => {
          const o = r.item.opportunity;
          const w = Math.max(r.to - r.from, 0.6);
          const labelInside = r.kind === "bar" && w > 16;
          const labelLeft = r.kind === "bar" ? (labelInside ? r.from : r.to > 82 ? undefined : r.to) : r.kind === "event" ? (r.to > 82 ? undefined : r.to) : r.from;
          return (
            <button key={o.id} type="button" className={`ruler-row${sel === o.id ? " sel" : ""}`} onClick={() => setSel(sel === o.id ? null : o.id)} onMouseEnter={() => setSel(o.id)} onFocus={() => setSel(o.id)} aria-pressed={sel === o.id}>
              <span className="ruler-name">
                {o.name}
                <small>{o.organization}</small>
              </span>
              <span className="ruler-track">
                <span className={`ruler-bar ${r.kind === "open" ? "open-end" : r.kind === "event" ? "event" : ""}`} style={{ left: `${r.from}%`, width: `${w}%`, ["--i" as string]: idx }} />
                <span
                  className={`ruler-lab${labelInside ? " in" : ""}`}
                  style={labelLeft === undefined ? { right: `${100 - r.to + 1}%` } : { left: labelInside ? `${r.from}%` : `${labelLeft}%` }}
                >
                  {r.label}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {current && (
        <div className="ruler-detail" aria-live="polite">
          <div className="stack">
            <h3>{current.item.opportunity.name}</h3>
            <p className="muted">{L(current.item.opportunity.summary)}</p>
          </div>
          <div className="stack">
            <p>
              <b>{t("d.deadline")}:</b> {current.item.opportunity.cycle.deadlineText ?? t("ov.noDeadline")}
            </p>
            <p>
              <Stamp status={current.item.opportunity.verification.status} date={current.item.opportunity.verification.lastVerified} />
            </p>
            {showFit && (
              <p>
                <Verdict v={current.item.eligibility.verdict} />
              </p>
            )}
            {linkRecords && (
              <p>
                <Link className="link" to={`/opportunities/${current.item.opportunity.id}`}>
                  {t("common.details")}
                </Link>
              </p>
            )}
            {current.item.opportunity.officialUrl && (
              <p>
                <a className="link" href={current.item.opportunity.officialUrl} target="_blank" rel="noreferrer noopener">
                  {t("common.official")}
                  <Icon name="external" size={13} />
                </a>
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
