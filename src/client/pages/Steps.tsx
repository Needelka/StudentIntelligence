import { Link, useParams } from "react-router-dom";
import type { ApplicationRecord } from "../../shared/schema";
import { ErrorNote, LoadingBlock, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, get, patch, useAsync } from "../lib";
import { useEvents } from "../useEvents";
import { EvLogo } from "../x/ev";

const T = {
  en: { site: "Open site", done: "Done", undo: "Undo", all: "All steps done", back: "My plan", step: "Step" },
  ru: { site: "Открыть сайт", done: "Готово", undo: "Отменить", all: "Все шаги пройдены", back: "Мой план", step: "Шаг" },
  uz: { site: "Saytni ochish", done: "Bajardim", undo: "Qaytarish", all: "Hamma qadam bajarildi", back: "Rejam", step: "Qadam" },
};

export function Steps() {
  const { id = "" } = useParams();
  const { lang } = useI18n();
  const toast = useToast();
  const t = T[lang];
  const { list, all } = useEvents();
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), []);
  const failed = apps.error ?? list.error;
  if (failed) return <ErrorNote error={failed} retry={() => (apps.reload(), list.reload())} />;
  const app = apps.data?.applications.find((a) => a.opportunityId === id);
  const item = all.find((i) => i.opportunity.id === id);
  if (!apps.data || !item) return <LoadingBlock rows={4} />;
  if (!app) return <Link className="d-link" to="/plan">{t.back}</Link>;
  const at = app.tasks.findIndex((k) => !k.done);
  const now = at < 0 ? app.tasks.length : at;
  const set = (taskId: number, done: boolean) =>
    void patch(`/applications/${app.id}/tasks/${taskId}`, { done }).then(apps.reload, (e: ApiError) => toast(e.message, true));
  const url = item.opportunity.officialUrl;

  return (
    <div className="d-page d-narrow">
      <Link className="d-back" to="/plan">← {t.back}</Link>
      <div className="d-head">
        <EvLogo item={item} />
        <h1>{item.opportunity.name}</h1>
      </div>
      <div className="d-progress" role="progressbar" aria-valuenow={now} aria-valuemin={0} aria-valuemax={app.tasks.length}>
        {app.tasks.map((k) => <i key={k.id} className={k.done ? "on" : ""} />)}
      </div>
      <ol className="d-steps">
        {app.tasks.map((k, n) => (
          <li key={k.id} className={k.done ? "done" : n === now ? "now" : "later"}>
            <i>{k.done ? "✓" : n + 1}</i>
            <div>
              <p>{k.title}</p>
              {n === now && (
                <div className="d-actions">
                  {url && <a className="d-btn" href={url} target="_blank" rel="noreferrer noopener">{t.site} ↗</a>}
                  <button type="button" className="d-btn main" onClick={() => set(k.id, true)}>{t.done}</button>
                </div>
              )}
              {k.done && <button type="button" className="d-undo" onClick={() => set(k.id, false)}>{t.undo}</button>}
            </div>
          </li>
        ))}
      </ol>
      {now >= app.tasks.length && <p className="d-empty">{t.all}</p>}
    </div>
  );
}
