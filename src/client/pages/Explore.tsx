import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { FIELDS, type OpportunityListItem } from "../../shared/schema";
import { ErrorNote, Icon, LoadingBlock } from "../components/ui";
import { Mark } from "../x/brand";
import { useI18n } from "../i18n";
import { Pick } from "../x/Pick";
import { prizeOf, todo } from "../x/facts";
import { usePlan } from "../x/usePlan";
import { cx } from "../lib";
import { deadlineTime, matches, usable, useEvents } from "../useEvents";

const PAGE = 12;
type Tab = "main" | "soon" | "saved";
const fieldOf = (i: OpportunityListItem) => i.opportunity.field ?? "social";
const soon = (i: OpportunityListItem) => i.daysLeft != null && i.daysLeft >= 0;

export function Explore() {
  const { t, date, lang } = useI18n();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const { list, all, toggle } = useEvents();
  const plan = usePlan();
  const [tab, setTab] = useState<Tab>(sp.get("tab") === "soon" || sp.get("tab") === "saved" ? (sp.get("tab") as Tab) : "main");
  const [field, setFieldRaw] = useState(sp.get("field") ?? "");
  const [format, setFormatRaw] = useState("");
  const [when, setWhenRaw] = useState("");
  const [q, setQRaw] = useState(sp.get("q") ?? "");
  const [page, setPage] = useState(0);
  const first = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(0);
  };
  const setField = first(setFieldRaw);
  const setFormat = first(setFormatRaw);
  const setWhen = first(setWhenRaw);
  const setQ = first(setQRaw);

  if (!list.data) return <div>{list.error ? <ErrorNote error={list.error} retry={list.reload} /> : <LoadingBlock rows={5} />}</div>;

  const base = all.filter(usable);
  const available = FIELDS.filter((f) => base.some((i) => fieldOf(i) === f));
  const saved = all.filter((i) => i.saved);
  const dated = base.filter(soon).sort((a, b) => deadlineTime(a) - deadlineTime(b));
  const source = tab === "saved" ? saved : tab === "soon" ? dated : base;
  const rows = source.filter(
    (i) =>
      (!field || fieldOf(i) === field) &&
      (!format || i.opportunity.format === format) &&
      (!when || (soon(i) && i.daysLeft! <= Number(when))) &&
      matches(i, q, t(`field.${fieldOf(i)}`)),
  );
  const shown = rows.slice(0, (page + 1) * PAGE);
  return (
    <div className="x-wall">
      <h1 className="x-hello">{t("sr.allTitle")}</h1>

      <div className="x-frame">
        <div className="x-tabs2" role="tablist">
          {(["main", "soon", "saved"] as const).map((v) => (
            <button key={v} type="button" role="tab" aria-selected={tab === v} className={cx(tab === v && "on")} onClick={() => first(setTab)(v)}>
              {t(v === "main" ? "sr.view.all" : `sr.view.${v}`)}
              <em>{v === "main" ? base.length : v === "soon" ? dated.length : saved.length}</em>
            </button>
          ))}
        </div>

        <div className="x-bar">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("common.search")} aria-label={t("common.search")} />
          <Pick value={field} onChange={setField} label={t("sr.fields")} options={[{ v: "", label: t("sr.fields") }, ...available.map((f) => ({ v: f, label: t(`field.${f}`), note: <em>{base.filter((i) => fieldOf(i) === f).length}</em> }))]} />
          <Pick value={format} onChange={setFormat} label={t("iv2.format")} options={[{ v: "", label: t("iv2.format") }, ...["online", "in_person", "hybrid"].map((f) => ({ v: f, label: t(`iv2.f.${f}`) }))]} />
          <Pick value={when} onChange={setWhen} label={t("iv2.when")} options={[{ v: "", label: t("iv2.when") }, ...[7, 30, 90].map((n) => ({ v: String(n), label: t("iv2.within", { n }) }))]} />
        </div>

        <ul className="x-list">
          {shown.map((i) => {
            const o = i.opportunity;
            return (
              <li key={o.id}>
                <Mark item={i} />
                <div className="x-info">
                  <h2>
                    <Link to={`/opportunities/${o.id}`}>{o.name}</Link>
                  </h2>
                  <small>
                    {o.organization} · {t(`field.${fieldOf(i)}`)}
                  </small>
                  <p>
                    {prizeOf(i) && <b>{t("u.prize", { v: prizeOf(i)! })} · </b>}
                    {todo(o, t, lang)}
                  </p>
                </div>
                <dl>
                  <dt>{t("iv2.deadline")}</dt>
                  <dd>{o.cycle.deadline ? date(o.cycle.deadline.slice(0, 10), { day: "numeric", month: "short" }) : t("sr.datesOnSite")}</dd>
                </dl>
                <div className="x-acts">
                  <button type="button" className={cx("x-btn", "sm", plan.inPlan(i) && "done")} disabled={plan.busy} onClick={() => (plan.inPlan(i) ? nav("/plan") : void plan.add(i))}>
                    {t(plan.inPlan(i) ? "sr.mine" : "iv2.add")}
                  </button>
                  {o.officialUrl && (
                    <a className="x-ghost sm" href={o.officialUrl} target="_blank" rel="noreferrer noopener">
                      {t("iv2.site")} ↗
                    </a>
                  )}
                  <button type="button" className={cx("x-star", i.saved && "on")} aria-pressed={i.saved} aria-label={t(i.saved ? "opp.unsave" : "opp.save")} onClick={() => void toggle(i)}>
                    <Icon name="star" size={18} fill={i.saved} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        {!shown.length && <p className="x-none">{t("opp.empty.t")}</p>}
        {shown.length < rows.length && (
          <button type="button" className="x-ghost x-more" onClick={() => setPage(page + 1)}>
            {t("x.more")} ({rows.length - shown.length})
          </button>
        )}
      </div>
    </div>
  );
}
