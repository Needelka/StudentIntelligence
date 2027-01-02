import { useState } from "react";
import { Link } from "react-router-dom";
import type { ApplicationRecord, OpportunityListItem } from "../../shared/schema";
import { ConfirmModal, ErrorNote, LoadingBlock, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, del, get, patch, useAsync } from "../lib";
import { EvLogo, T } from "../x/ev";

const L = {
  en: { h: "My plan", ok: "Done", del: "Remove", undo: "Back", none: "No events chosen yet", pick: "Choose an event", done: "All done" },
  ru: { h: "Мой план", ok: "Готово", del: "Убрать", undo: "Назад", none: "Ты ещё не выбрал событие", pick: "Выбрать событие", done: "Всё сделано" },
  uz: { h: "Rejam", ok: "Bajardim", del: "Olib tashlash", undo: "Orqaga", none: "Hali tadbir tanlanmagan", pick: "Tadbir tanlash", done: "Hammasi bajarildi" },
};

export function Plan() {
  const { lang, date } = useI18n();
  const toast = useToast();
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), []);
  const opps = useAsync(() => get<{ items: OpportunityListItem[] }>("/opportunities?status=all"), []);
  const [drop, setDrop] = useState<number | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const l = L[lang];
  const failed = apps.error ?? opps.error;
  if (failed) return <ErrorNote error={failed} retry={() => (apps.reload(), opps.reload())} />;
  if (!apps.data || !opps.data) return <LoadingBlock rows={4} />;
  const list = apps.data.applications;
  const app = list.find((a) => a.id === sel) ?? list[0];
  const item = (id: string) => opps.data!.items.find((i) => i.opportunity.id === id);
  if (!app) return (
    <div className="pl">
      <p>{l.none}</p>
      <Link className="pl-ok" to="/">{l.pick}</Link>
    </div>
  );

  const at = app.tasks.findIndex((k) => !k.done);
  const cur = app.tasks[at];
  const done = app.tasks.filter((k) => k.done);
  const share = app.tasks.length ? done.length / app.tasks.length : 0;
  const toggle = (id: number, value: boolean) => {
    setBusy(true);
    void patch(`/applications/${app.id}/tasks/${id}`, { done: value })
      .then(apps.reload, (e: ApiError) => toast(e.message, true))
      .finally(() => setBusy(false));
  };
  const it = item(app.opportunityId);

  return (
    <div className="pl">
      <nav aria-label={l.h}>
        {list.map((a) => {
          const i = item(a.opportunityId);
          return i && (
            <button type="button" key={a.id} aria-pressed={a === app} onClick={() => setSel(a.id)}>
              <EvLogo item={i} />
              <span>{i.opportunity.name}</span>
            </button>
          );
        })}
      </nav>
      <div className="pl-ring" style={{ background: `conic-gradient(#4566d6 ${share * 360}deg, rgba(255,255,255,.08) 0)` }}>
        <b>{done.length}<small>/{app.tasks.length}</small></b>
      </div>
      {cur ? (
        <section key={cur.id}>
          <h1>{cur.title}</h1>
          {cur.due && <time>{date(cur.due.slice(0, 10), { day: "numeric", month: "long" })}</time>}
          <div>
            <button type="button" className="pl-ok" disabled={busy} onClick={() => toggle(cur.id, true)}>{l.ok} ✓</button>
            {it && <a href={it.opportunity.officialUrl ?? undefined} target="_blank" rel="noreferrer">↗ {it.opportunity.name}</a>}
          </div>
        </section>
      ) : (
        <section><h1>{l.done}</h1></section>
      )}
      <ol>
        {app.tasks.map((k, n) => (
          <li key={k.id} className={k.done ? "done" : n === at ? "now" : ""} title={k.title}>{k.done ? "✓" : n + 1}</li>
        ))}
      </ol>
      <footer>
        {done.length > 0 && <button type="button" disabled={busy} onClick={() => toggle(done[done.length - 1]!.id, false)}>← {l.undo}</button>}
        <button type="button" onClick={() => setDrop(app.id)}>{l.del}</button>
      </footer>
      {drop != null && (
        <ConfirmModal title={l.del} confirmLabel={l.del} danger onCancel={() => setDrop(null)} onConfirm={() => void del(`/applications/${drop}`).then(() => (setDrop(null), setSel(null), apps.reload()), (e: ApiError) => toast(e.message, true))} />
      )}
    </div>
  );
}
