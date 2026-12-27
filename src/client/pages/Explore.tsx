import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FIELDS, type Field } from "../../shared/schema";
import { Empty, ErrorNote, Icon, LoadingBlock } from "../components/ui";
import { EventRow } from "../components/EventRow";
import { Train } from "../components/Train";
import { useI18n } from "../i18n";
import { cx } from "../lib";
import { deadlineTime, matches, usable, useEvents } from "../useEvents";

const VIEWS = ["all", "soon", "saved"] as const;
type View = (typeof VIEWS)[number];
const PAGE = 24;

/** The whole catalogue. */
export function Explore() {
  const { t } = useI18n();
  const [sp, setSp] = useSearchParams();
  const view: View = (VIEWS as readonly string[]).includes(sp.get("tab") ?? "") ? (sp.get("tab") as View) : "all";
  const field = sp.get("field") ?? "";
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [shown, setShown] = useState(PAGE);
  const { list, all, toggle } = useEvents();
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp);
    if (v) n.set(k, v);
    else n.delete(k);
    setSp(n, { replace: true });
    setShown(PAGE);
  };

  const counts: Partial<Record<Field, number>> = {};
  for (const i of all) if (usable(i) && i.opportunity.field) counts[i.opportunity.field] = (counts[i.opportunity.field] ?? 0) + 1;

  let items = all.filter((i) => (view === "saved" ? i.saved : usable(i)) && (!field || i.opportunity.field === field) && matches(i, q, t(`field.${i.opportunity.field}`)));
  if (view === "soon") items = items.filter((i) => i.daysLeft != null && i.daysLeft >= 0).sort((a, b) => deadlineTime(a) - deadlineTime(b));

  return (
    <div className="db-page">
      <header className="db-head">
        <h1>{t("sr.allTitle")}</h1>
        <p>{t("sr.allSub")}</p>
      </header>
      <Train fields={FIELDS.filter((f) => counts[f])} counts={counts} active={field} onPick={(f) => set("field", f)} />
      <section className="db-card">
        <div className="db-tools">
          <div className="db-tabs" role="tablist">
            {VIEWS.map((v) => (
              <button key={v} role="tab" aria-selected={view === v} className={cx(view === v && "on")} onClick={() => set("tab", v === "all" ? "" : v)}>
                {t(`sr.view.${v}`)}
              </button>
            ))}
          </div>
          <label className="db-search">
            <Icon name="search" size={16} />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setShown(PAGE);
              }}
              placeholder={t("sr.search")}
              aria-label={t("sr.search")}
            />
          </label>
        </div>
        {list.error && <ErrorNote error={list.error} retry={list.reload} />}
        {list.loading && !list.data && <LoadingBlock rows={5} />}
        {list.data && items.length === 0 && <Empty title={t("opp.empty.t")} />}
        <ul className="ev-list">
          {items.slice(0, shown).map((it) => (
            <EventRow key={it.opportunity.id} it={it} onSave={toggle} />
          ))}
        </ul>
        {items.length > shown && (
          <button className="btn sr-more" onClick={() => setShown(shown + PAGE)}>
            {t("sr.more")}
          </button>
        )}
      </section>
    </div>
  );
}
