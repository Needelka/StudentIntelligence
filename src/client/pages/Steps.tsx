import "../styles/home2.css";
import { Link, useParams } from "react-router-dom";
import type { ApplicationRecord } from "../../shared/schema";
import { ErrorNote, LoadingBlock } from "../components/ui";
import { useI18n } from "../i18n";
import { get, patch, useAsync } from "../lib";
import { useEvents } from "../useEvents";

const T = {
  en: { first: "Open the site and register", go: "Open site", done: "Done", all: "All steps done", back: "Home" },
  ru: { first: "Зайди на сайт и зарегистрируйся", go: "Открыть сайт", done: "Готово", all: "Все шаги пройдены", back: "На главную" },
  uz: { first: "Saytga kirib ro‘yxatdan o‘t", go: "Saytni ochish", done: "Bajardim", all: "Hamma qadam bajarildi", back: "Bosh sahifa" },
};

export function Steps() {
  const { id = "" } = useParams();
  const { lang } = useI18n();
  const t = T[lang];
  const { all } = useEvents();
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), []);
  if (apps.error) return <ErrorNote error={apps.error} retry={apps.reload} />;
  const app = apps.data?.applications.find((a) => a.opportunityId === id);
  const o = all.find((i) => i.opportunity.id === id)?.opportunity;
  if (!app || !o) return <LoadingBlock rows={4} />;
  const at = app.tasks.findIndex((k) => !k.done);
  const steps = [t.first, ...app.tasks.map((k) => k.title)];
  // the registration step counts as passed once any later task is ticked
  const now = app.tasks.some((k) => k.done) || sessionStorage.getItem("reg:" + id) ? (at < 0 ? steps.length : at + 1) : 0;
  const finish = () => {
    if (now === 0) {
      sessionStorage.setItem("reg:" + id, "1");
      apps.reload();
    } else void patch(`/applications/${app.id}/tasks/${app.tasks[now - 1]!.id}`, { done: true }).then(apps.reload);
  };
  return (
    <div className="sp">
      <h1>{o.name}</h1>
      <ol>
        {steps.map((s, n) => (
          <li key={n} className={n < now ? "done" : n === now ? "now" : "later"}>
            <i>{n < now ? "✓" : n + 1}</i>
            <div>
              <p>{s}</p>
              {n === now && (
                <>
                  {n === 0 && <a href={o.officialUrl ?? undefined} target="_blank" rel="noreferrer">{t.go} ↗</a>}
                  <button type="button" onClick={finish}>{t.done}</button>
                </>
              )}
            </div>
          </li>
        ))}
      </ol>
      {now >= steps.length && <div className="coin" role="img" aria-label={t.all}><b>✓</b><b>★</b></div>}
      <Link to="/">{t.back}</Link>
    </div>
  );
}
