import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { FIELDS, type ApplicationRecord, type Field, type OpportunityListItem } from "../../shared/schema";
import { ErrorNote, Icon, LoadingBlock, useToast } from "../components/ui";
import { Art, Logo, FIELD_ART, brandOf } from "../x/art";
import { useI18n } from "../i18n";
import { ApiError, cx, post } from "../lib";
import { deadlineTime, matches, usable, useEvents } from "../useEvents";

/** The capsules picked on the start screen, kept for this visit only: the next visit asks again. */
export const START_KEY = "sr.start";
function readStart(): Field[] | null {
  try {
    const v: unknown = JSON.parse(sessionStorage.getItem(START_KEY) ?? "null");
    return Array.isArray(v) && v.length ? (v as Field[]) : null;
  } catch {
    return null;
  }
}

const PAGE = 12;
type Tab = "main" | "soon" | "saved";
const fieldOf = (i: OpportunityListItem) => i.opportunity.field ?? "social";
const soon = (i: OpportunityListItem) => i.daysLeft != null && i.daysLeft >= 0;

/** One from each area in turn, so the first page is not five maths contests in a row. */
function mix(rows: OpportunityListItem[]) {
  const groups = new Map<string, OpportunityListItem[]>();
  for (const r of rows) groups.set(fieldOf(r), [...(groups.get(fieldOf(r)) ?? []), r]);
  const out: OpportunityListItem[] = [];
  for (let i = 0; out.length < rows.length; i++) for (const g of groups.values()) if (g[i]) out.push(g[i]!);
  return out;
}

/** `mine`: events that suit this student. Without it: the whole catalogue. */
export function Explore({ mine = false }: { mine?: boolean }) {
  const { t, date, lang } = useI18n();
  const toast = useToast();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const { list, all, toggle } = useEvents();
  const [picked, setPicked] = useState<Field[] | null>(readStart);
  const [draft, setDraft] = useState<Field[]>(picked ?? []);
  const [picking, setPicking] = useState(false);
  const [tab, setTab] = useState<Tab>(sp.get("tab") === "soon" || sp.get("tab") === "saved" ? (sp.get("tab") as Tab) : "main");
  const [field, setFieldRaw] = useState(sp.get("field") ?? "");
  const [format, setFormatRaw] = useState("");
  const [when, setWhenRaw] = useState("");
  const [q, setQRaw] = useState(sp.get("q") ?? "");
  const [page, setPage] = useState(0);
  const [planned, setPlanned] = useState<string[]>([]);
  const first = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(0);
  };
  const setField = first(setFieldRaw);
  const setFormat = first(setFormatRaw);
  const setWhen = first(setWhenRaw);
  const setQ = first(setQRaw);

  if (!list.data) return <div>{list.error ? <ErrorNote error={list.error} retry={list.reload} /> : <LoadingBlock rows={5} />}</div>;

  const counts: Partial<Record<Field, number>> = {};
  for (const i of all) if (mine ? i.fits : usable(i)) counts[fieldOf(i)] = (counts[fieldOf(i)] ?? 0) + 1;
  const available = FIELDS.filter((f) => counts[f]);
  const chosen = mine && picked ? available.filter((f) => picked.includes(f)) : [];

  const start = () => {
    try {
      sessionStorage.setItem(START_KEY, JSON.stringify(draft));
    } catch {
      /* the choice just lasts until reload */
    }
    setPicked(draft);
    setPicking(false);
    setField("");
  };
  const repick = () => {
    setDraft(chosen);
    setPicking(true);
  };

  // first one big question; the wall of events comes after "Start"
  if (mine && available.length && (picking || !chosen.length))
    return (
      <div className="x-pick">
        <h1>{t("sr.begin")}</h1>
        <div role="group" aria-label={t("sr.fields")}>
          {available.map((f) => {
            const on = draft.includes(f);
            return (
              <button key={f} type="button" className={cx("x-tile", on && "on")} data-f={f} aria-pressed={on} onClick={() => setDraft(on ? draft.filter((x) => x !== f) : [...draft, f])}>
                <Art id={FIELD_ART[f]} size={96} />
                <b>{t(`field.${f}`)}</b>
              </button>
            );
          })}
        </div>
        <button type="button" className="x-btn x-go" disabled={!draft.some((f) => available.includes(f))} onClick={start}>
          {t("sr.go")}
        </button>
      </div>
    );

  const base = mine ? mix(all.filter((i) => i.fits && (!chosen.length || chosen.includes(fieldOf(i))))) : all.filter(usable);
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
  const rail = (mine && chosen.length ? chosen : available).filter((f) => base.some((i) => fieldOf(i) === f));

  const inPlan = (i: OpportunityListItem) => i.applicationId != null || planned.includes(i.opportunity.id);
  const addToPlan = async (i: OpportunityListItem) => {
    if (inPlan(i)) return nav("/plan");
    try {
      await post<{ application: ApplicationRecord }>("/applications", { opportunityId: i.opportunity.id });
      setPlanned([...planned, i.opportunity.id]);
      toast(t("iv2.added"));
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  };

  return (
    <div className="x-wall">
      <div className="x-head">
        <h1>{t(mine ? "iv2.forYou" : "sr.allTitle")}</h1>
        {mine && (
          <button type="button" className="x-ghost" onClick={repick}>
            {t("sr.change")}
          </button>
        )}
      </div>

      <div className="x-rail">
        {rail.map((f) => (
          <button key={f} type="button" className={cx(field === f && "on")} data-f={f} aria-pressed={field === f} onClick={() => setField(field === f ? "" : f)}>
            <Art id={FIELD_ART[f]} size={52} />
            <span>{t(`field.${f}`)}</span>
            <em>{base.filter((i) => fieldOf(i) === f).length}</em>
          </button>
        ))}
      </div>

      <div className="x-bar">
        <div role="tablist">
          {(["main", "soon", "saved"] as const).map((v) => (
            <button key={v} type="button" role="tab" aria-selected={tab === v} className={cx(tab === v && "on")} onClick={() => first(setTab)(v)}>
              {t(v === "main" ? (mine ? "sr.view.fit" : "sr.view.all") : `sr.view.${v}`)}
              <em>{v === "main" ? base.length : v === "soon" ? dated.length : saved.length}</em>
            </button>
          ))}
        </div>
        <select value={format} onChange={(e) => setFormat(e.target.value)} aria-label={t("iv2.format")}>
          <option value="">{t("iv2.format")}</option>
          {["online", "in_person", "hybrid"].map((f) => (
            <option key={f} value={f}>
              {t(`iv2.f.${f}`)}
            </option>
          ))}
        </select>
        <select value={when} onChange={(e) => setWhen(e.target.value)} aria-label={t("iv2.when")}>
          <option value="">{t("iv2.when")}</option>
          {[7, 30, 90].map((n) => (
            <option key={n} value={n}>
              {t("iv2.within", { n })}
            </option>
          ))}
        </select>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("common.search")} aria-label={t("common.search")} />
      </div>

      <ul className="x-grid">
        {shown.map((i) => {
          const o = i.opportunity;
          const brand = brandOf(i);
          return (
            <li key={o.id} className="x-card" data-f={fieldOf(i)}>
              <Link to={`/opportunities/${o.id}`} className="x-cover">
                <Art id={FIELD_ART[fieldOf(i)]} size={130} />
                {brand && (
                  <span className="x-brandmark">
                    <Logo id={brand} size={40} />
                  </span>
                )}
                <em>{t(`field.${fieldOf(i)}`)}</em>
              </Link>
              <button type="button" className={cx("x-star", i.saved && "on")} aria-pressed={i.saved} aria-label={t(i.saved ? "opp.unsave" : "opp.save")} onClick={() => void toggle(i)}>
                <Icon name="star" size={20} fill={i.saved} />
              </button>
              <div className="x-body">
                <h2>
                  <Link to={`/opportunities/${o.id}`}>{o.name}</Link>
                </h2>
                <p>{o.summary[lang] ?? o.summary.en}</p>
                <dl>
                  <dt>{t("iv2.deadline")}</dt>
                  <dd>{o.cycle.deadline ? date(o.cycle.deadline.slice(0, 10), { day: "numeric", month: "short" }) : t("sr.datesOnSite")}</dd>
                  <dt>{t("iv2.format")}</dt>
                  <dd>{t(`iv2.f.${o.format}`)}</dd>
                </dl>
                <div>
                  <button type="button" className={cx("x-btn", inPlan(i) && "done")} onClick={() => void addToPlan(i)}>
                    {t(inPlan(i) ? "sr.mine" : "iv2.add")}
                  </button>
                  {o.officialUrl && (
                    <a className="x-ghost" href={o.officialUrl} target="_blank" rel="noreferrer noopener">
                      {t("iv2.site")} ↗
                    </a>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {!shown.length && (
        <div className="x-none">
          <Art id="1f5fa-fe0f" size={110} />
          <p>{t("opp.empty.t")}</p>
        </div>
      )}
      {shown.length < rows.length && (
        <button type="button" className="x-ghost x-more" onClick={() => setPage(page + 1)}>
          {t("x.more")} ({rows.length - shown.length})
        </button>
      )}
    </div>
  );
}
