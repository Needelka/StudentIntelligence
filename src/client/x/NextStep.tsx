import { useState } from "react";
import { Link } from "react-router-dom";
import type { ApplicationRecord, OpportunityListItem } from "../../shared/schema";
import { Spinner, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, patch } from "../lib";

const OPEN = ["planning", "drafting"];

/** The one thing to do now: the closest open task, or else the first programme to add. */
export function NextStep({ apps, items, top, reload, add, busy }: { apps: ApplicationRecord[]; items: OpportunityListItem[]; top?: OpportunityListItem; reload: () => void; add: (i: OpportunityListItem) => Promise<void>; busy: boolean }) {
  const { t, date } = useI18n();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const open = apps
    .filter((a) => OPEN.includes(a.status))
    .flatMap((a) => a.tasks.filter((k) => !k.done).map((k) => ({ a, k })))
    // earliest date first; within a date the plan's own order
    .sort((x, y) => (x.k.due ?? "9999").localeCompare(y.k.due ?? "9999") || x.k.id - y.k.id);
  const next = open[0];
  const name = (id: string) => items.find((i) => i.opportunity.id === id)?.opportunity.name ?? id;

  const done = async () => {
    if (!next) return;
    setSaving(true);
    try {
      await patch(`/applications/${next.a.id}/tasks/${next.k.id}`, { done: true });
      reload();
    } catch (e) {
      toast((e as ApiError).message, true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="x-card x-nextstep">
      <div>
        <p>{t("nx.h")}</p>
        {next ? (
          <>
            <h2>{next.k.title}</h2>
            <small>
              {name(next.a.opportunityId)}
              {next.k.due ? ` · ${t("nx.due", { d: date(next.k.due, { day: "numeric", month: "short" }) })}` : ""}
            </small>
          </>
        ) : apps.length ? (
          <h2>{t("nx.none")}</h2>
        ) : (
          <>
            <h2>{t("nx.pick")}</h2>
            <small>{top ? top.opportunity.name : t("nx.pickB")}</small>
          </>
        )}
      </div>
      <div className="x-acts">
        {next ? (
          <>
            <button type="button" className="x-btn" disabled={saving} onClick={() => void done()}>
              {saving && <Spinner />} {t("nx.done")}
            </button>
            <Link to="/plan" className="x-ghost">{t("nx.open")}</Link>
          </>
        ) : !apps.length && top ? (
          <button type="button" className="x-btn" disabled={busy} onClick={() => void add(top)}>
            {t("iv2.add")}
          </button>
        ) : (
          <Link to="/opportunities" className="x-btn">{t("sr.allTab")}</Link>
        )}
      </div>
    </section>
  );
}
