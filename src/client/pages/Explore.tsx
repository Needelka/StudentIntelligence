import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { FIELDS, type OpportunityListItem } from "../../shared/schema";
import { ErrorNote, Icon, LoadingBlock } from "../components/ui";
import { Mark } from "../x/brand";
import { useI18n } from "../i18n";
import { Pick } from "../x/Pick";
import { Facts } from "../x/Facts";
import { usePlan } from "../x/usePlan";
import { cx } from "../lib";
import { deadlineTime, dueIn, matches, regular, SOON_DAYS, usable, useEvents } from "../useEvents";

const PAGE = 12;
type Tab = "main" | "soon" | "regular" | "saved";
const TABS = ["main", "soon", "regular", "saved"] as const;
const fieldOf = (i: OpportunityListItem) => i.opportunity.field ?? "social";
const dated = (i: OpportunityListItem) => i.daysLeft != null && i.daysLeft >= 0;

export function Explore() {
  const { t } = useI18n();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const { list, all, toggle } = useEvents();
  const plan = usePlan();
  const [tab, setTab] = useState<Tab>(TABS.find((x) => x === sp.get("tab")) ?? "main");
  // on by default; a search or a subject link means the student is looking wider
  const [mine, setMine] = useState(sp.get("match") === "me" || (sp.get("match") !== "all" && !sp.get("q") && !sp.get("field")));
  const days = Number(sp.get("days")) || SOON_DAYS;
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

  const every = all.filter(usable);
  // a profile with no matches at all still needs a list to look at
  const narrowed = mine && every.some((i) => i.fits);
  const base = narrowed ? every.filter((i) => i.fits) : every;
  const available = FIELDS.filter((f) => base.some((i) => fieldOf(i) === f));
  const saved = all.filter((i) => i.saved);
  const oneOff = base.filter((i) => !regular(i));
  const lists: Record<Tab, OpportunityListItem[]> = {
    // records with a checked date come first
    main: [...oneOff].sort((a, b) => Number(dated(b)) - Number(dated(a))),
    soon: oneOff.filter((i) => dueIn(i, days)).sort((a, b) => deadlineTime(a) - deadlineTime(b)),
    regular: base.filter(regular).sort((a, b) => deadlineTime(a) - deadlineTime(b)),
    saved,
  };
  const source = lists[tab];
  const rows = source.filter(
    (i) =>
      (!field || fieldOf(i) === field) &&
      (!format || i.opportunity.format === format) &&
      (!when || dueIn(i, Number(when))) &&
      matches(i, q, t(`field.${fieldOf(i)}`)),
  );
  const shown = rows.slice(0, (page + 1) * PAGE);
  return (
    <div className="x-wall">
      <h1 className="x-hello">{t("sr.allTitle")}</h1>

      <div className="x-frame">
        <div className="x-tabs2" role="tablist">
          {TABS.map((v) => (
            <button key={v} type="button" role="tab" aria-selected={tab === v} className={cx(tab === v && "on")} onClick={() => first(setTab)(v)}>
              {t(v === "main" ? "sr.view.all" : `sr.view.${v}`, { n: days })}
              <em>{lists[v].length}</em>
            </button>
          ))}
        </div>

        <label className="x-mine">
          <input type="checkbox" checked={mine} onChange={() => first(setMine)(!mine)} />
          <span>{t("x.onlyMine")}</span>
          <small>{t("x.ofAll", { n: every.filter((i) => i.fits && !regular(i)).length, total: every.filter((i) => !regular(i)).length })}</small>
        </label>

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
                </div>
                <Facts item={i} />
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
