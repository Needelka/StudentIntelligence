import { useState } from "react";
import { Link } from "react-router-dom";
import { FIELDS, type Field, type OpportunityListItem } from "../../shared/schema";
import { Empty, ErrorNote, Icon, LoadingBlock } from "../components/ui";
import { EventRow } from "../components/EventRow";
import { FieldGlyph } from "../components/FieldGlyph";
import { Train } from "../components/Train";
import { useI18n } from "../i18n";
import { cx } from "../lib";
import { useProfile } from "../session";
import { deadlineTime, matches, useEvents } from "../useEvents";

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

const VIEWS = ["fit", "soon", "saved"] as const;
type View = (typeof VIEWS)[number];
const PAGE = 8;

/** One from each area in turn, so the first screen is not eight maths contests in a row. */
function mix(rows: OpportunityListItem[]) {
  const groups = new Map<string, OpportunityListItem[]>();
  for (const r of rows) groups.set(r.opportunity.field ?? "", [...(groups.get(r.opportunity.field ?? "") ?? []), r]);
  const out: OpportunityListItem[] = [];
  for (let i = 0; out.length < rows.length; i++) for (const g of groups.values()) if (g[i]) out.push(g[i]!);
  return out;
}

export function Dashboard() {
  const { t, date } = useI18n();
  const profile = useProfile();
  const { list, all, toggle } = useEvents();
  const [picked, setPicked] = useState<Field[] | null>(readStart);
  const [draft, setDraft] = useState<Field[]>(picked ?? []);
  const [picking, setPicking] = useState(false);
  const [field, setField] = useState("");
  const [view, setView] = useState<View>("fit");
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(PAGE);

  if (!list.data) return <div className="db-page">{list.error ? <ErrorNote error={list.error} retry={list.reload} /> : <LoadingBlock rows={5} />}</div>;

  const counts: Partial<Record<Field, number>> = {};
  for (const i of all) if (i.fits && i.opportunity.field) counts[i.opportunity.field] = (counts[i.opportunity.field] ?? 0) + 1;
  const available = FIELDS.filter((f) => counts[f]);
  const chosen = picked ? available.filter((f) => picked.includes(f)) : [];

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

  // first the question in the middle of the screen; the dashboard comes after "Start"
  if (available.length && (picking || !chosen.length))
    return (
      <div className="db-page sr-start">
        <h1>{t("sr.begin")}</h1>
        <p>{t("sr.startHint")}</p>
        <div role="group" aria-label={t("sr.fields")}>
          {available.map((f) => {
            const on = draft.includes(f);
            return (
              <button key={f} type="button" className={cx(on && "on")} aria-pressed={on} onClick={() => setDraft(on ? draft.filter((x) => x !== f) : [...draft, f])}>
                <FieldGlyph field={f} size={18} />
                {t(`field.${f}`)}
              </button>
            );
          })}
        </div>
        <button type="button" className="btn btn-accent sr-go" disabled={!draft.some((f) => available.includes(f))} onClick={start}>
          {t("sr.go")}
        </button>
      </div>
    );

  const mine = mix(all.filter((i) => i.fits && (!chosen.length || chosen.includes(i.opportunity.field!))));
  const dated = mine.filter((i) => i.daysLeft != null && i.daysLeft >= 0).sort((a, b) => deadlineTime(a) - deadlineTime(b));
  const saved = all.filter((i) => i.saved);
  const watch = (dated.length ? dated : mine).slice(0, 4);

  const source = view === "saved" ? saved : view === "soon" ? dated : mine;
  const rows = source.filter((i) => (!field || i.opportunity.field === field) && matches(i, q, t(`field.${i.opportunity.field}`)));

  const filled = [profile.displayName, profile.birthDate, profile.country, profile.interests.length, profile.languages.length, profile.skills.length, profile.goals, profile.currentProjects];
  const percent = Math.round((filled.filter(Boolean).length / filled.length) * 100);
  const max = Math.max(1, ...available.map((f) => counts[f]!));

  const when = (it: OpportunityListItem) => (it.opportunity.cycle.deadline ? date(it.opportunity.cycle.deadline.slice(0, 10), { day: "numeric", month: "short" }) : t("sr.datesOnSite"));

  return (
    <div className="db-page">
      <div className="db-pills">
        <Train fields={chosen.length ? chosen : available} counts={counts} active={field} onPick={setField} />
        <button
          type="button"
          className="db-link"
          onClick={() => {
            setDraft(chosen);
            setPicking(true);
          }}
        >
          {t("sr.change")}
        </button>
      </div>

      <div className="db-grid">
        <div className="db-col">
          <section className="db-card db-total">
            <h2>{t("db.fit")}</h2>
            <b>{mine.length}</b>
            <p>{t("db.fitSub", { n: chosen.length || available.length })}</p>
          </section>
          <section className="db-card db-ai">
            <h2>{t("db.aiH")}</h2>
            <p>{t("db.aiP")}</p>
            <Link to="/advisor" className="btn btn-accent">
              {t("db.aiGo")}
            </Link>
          </section>
        </div>

        <section className="db-card">
          <header>
            <h2>{t(dated.length ? "sr.view.soon" : "db.picked")}</h2>
          </header>
          {watch.length ? (
            <ul className="db-watch">
              {watch.map((it) => (
                <li key={it.opportunity.id}>
                  <i aria-hidden>
                    <FieldGlyph field={it.opportunity.field ?? "social"} size={18} />
                  </i>
                  <div>
                    <Link to={`/opportunities/${it.opportunity.id}`}>{it.opportunity.name}</Link>
                    <small>{it.opportunity.organization}</small>
                  </div>
                  <span>
                    {when(it)}
                    {it.daysLeft != null && it.daysLeft >= 0 && <em>{t("ov.daysLeft", { n: it.daysLeft })}</em>}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title={t("opp.empty.t")} />
          )}
        </section>

        <section className="db-card">
          <header>
            <h2>{t("sr.view.saved")}</h2>
            <Link to="/plan" className="db-chip">
              {t("sr.mine")}
            </Link>
          </header>
          {saved.length ? (
            <ul className="db-saved">
              {saved.slice(0, 4).map((it) => (
                <li key={it.opportunity.id}>
                  <FieldGlyph field={it.opportunity.field ?? "social"} size={22} />
                  <Link to={`/opportunities/${it.opportunity.id}`}>{it.opportunity.name}</Link>
                  <small>{when(it)}</small>
                </li>
              ))}
            </ul>
          ) : (
            <p className="db-hint">{t("db.savedHint")}</p>
          )}
        </section>

        <section className="db-card db-wide">
          <header>
            <h2>{t("db.chart")}</h2>
          </header>
          <div className="db-bars">
            {available.map((f) => (
              <button key={f} type="button" className={cx(field === f && "on", !chosen.includes(f) && "dim")} disabled={!chosen.includes(f)} onClick={() => setField(field === f ? "" : f)} aria-pressed={field === f}>
                <b>{counts[f]}</b>
                <i style={{ height: `${Math.max(8, (counts[f]! / max) * 100)}%` }} />
                <span>{t(`field.${f}`)}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="db-card db-ring">
          <header>
            <h2>{t("db.profile")}</h2>
          </header>
          <div role="img" aria-label={`${percent}%`} style={{ background: `conic-gradient(#6f97ff ${percent}%, rgba(255,255,255,.08) 0)` }}>
            <b>{percent}%</b>
          </div>
          <Link to="/profile" className="db-chip">
            {t("db.fill")}
          </Link>
        </section>

        <section className="db-card db-all">
          <div className="db-tools">
            <div className="db-tabs" role="tablist">
              {VIEWS.map((v) => (
                <button
                  key={v}
                  role="tab"
                  aria-selected={view === v}
                  className={cx(view === v && "on")}
                  onClick={() => {
                    setView(v);
                    setShown(PAGE);
                  }}
                >
                  {t(`sr.view.${v}`)}
                </button>
              ))}
            </div>
            <label className="db-search">
              <Icon name="search" size={16} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("sr.search")} aria-label={t("sr.search")} />
            </label>
          </div>
          {rows.length === 0 && <Empty title={t("opp.empty.t")} />}
          <ul className="ev-list">
            {rows.slice(0, shown).map((it) => (
              <EventRow key={it.opportunity.id} it={it} onSave={toggle} />
            ))}
          </ul>
          {rows.length > shown && (
            <button className="btn sr-more" onClick={() => setShown(shown + PAGE)}>
              {t("sr.more")}
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
