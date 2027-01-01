import { doWhat, howTo } from "../x/doWhat";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { ApplicationRecord } from "../../shared/schema";
import { ErrorNote, LoadingBlock, Spinner, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, get, patch, post, useAsync } from "../lib";
import { useEvents } from "../useEvents";
import { EvLogo, useFacts } from "../x/ev";

const T = {
  en: { site: "Open site", done: "Done", undo: "Not done yet", all: "You made it", back: "My plan", step: "Step", of: "of", ai: "Plan written by Ustoz", make: "Plan for this event", making: "Ustoz is writing…", first: "Open the site and press Register or Join. Confirm your e-mail. Under 18? Read the age rule with a parent first." },
  ru: { site: "Открыть сайт", done: "Готово", undo: "Ещё не сделано", all: "Ты дошёл до конца", back: "Мой план", step: "Шаг", of: "из", ai: "План составил Ustoz", make: "План под это событие", making: "Ustoz пишет…", first: "Открой сайт и нажми Register или Join. Подтверди почту. Если тебе нет 18, сначала прочитай правило о возрасте вместе с родителями." },
  uz: { site: "Saytni ochish", done: "Bajardim", undo: "Hali bajarilmadi", all: "Marraga yetding", back: "Rejam", step: "Qadam", of: "/", ai: "Rejani Ustoz tuzdi", make: "Shu tadbirga mos reja", making: "Ustoz yozyapti…", first: "Saytni ochib, Register yoki Join tugmasini bos. Pochtangni tasdiqla. 18 ga to‘lmagan bo‘lsang, avval yosh qoidasini ota-onang bilan o‘qi." },
};

export function Steps() {
  const { id = "" } = useParams();
  const { lang } = useI18n();
  const toast = useToast();
  const t = T[lang];
  const { list, all } = useEvents();
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), []);
  const [picked, setPicked] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const facts = useFacts();
  const failed = apps.error ?? list.error;
  if (failed) return <ErrorNote error={failed} retry={() => (apps.reload(), list.reload())} />;
  const app = apps.data?.applications.find((a) => a.opportunityId === id);
  const item = all.find((i) => i.opportunity.id === id);
  if (!apps.data || !item) return <LoadingBlock rows={4} />;
  if (!app?.tasks.length) return <Link className="d-link" to="/plan">{t.back}</Link>;

  const tasks = app.tasks;
  const at = tasks.findIndex((k) => !k.done);
  const now = at < 0 ? tasks.length : at;
  const view = Math.min(picked ?? now, tasks.length - 1);
  const task = tasks[view]!;
  const url = item.opportunity.officialUrl;
  const mentor = tasks.some((k) => k.ai);

  const call = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
      setPicked(null);
      apps.reload();
    } catch (e) {
      toast((e as ApiError).message, true);
    } finally {
      setBusy(false);
    }
  };
  const set = (done: boolean) => void call(() => patch(`/applications/${app.id}/tasks/${task.id}`, { done }));

  return (
    <div className="d-page d-narrow d-journey">
      <Link className="d-back" to="/plan">← {t.back}</Link>
      <div className="d-head">
        <EvLogo item={item} />
        <h1>{item.opportunity.name}</h1>
      </div>
      <p className="st-about"><b>{doWhat(item.opportunity, lang)}</b>
        {item.opportunity.prize && <span> · {item.opportunity.prize}</span>}</p>
      <p className="st-how">{howTo(item.opportunity, lang)}</p>
      <ul className="d-tags">
        <li>{facts(item).age}</li>
        <li>{facts(item).team}</li>
        <li>{facts(item).place}</li>
      </ul>
      <div className="st-bar" aria-label={`${now}/${tasks.length}`}>{tasks.map((k) => <i key={k.id} className={k.done ? "on" : ""} />)}</div>
      {now >= tasks.length && <p className="d-win">{t.all}</p>}
      <ol className="st-list">
        {tasks.map((k, n) => (
          <li key={k.id} className={n === view ? "open" : k.done ? "done" : ""}>
            <button type="button" aria-expanded={n === view} onClick={() => setPicked(n)}><i>{k.done ? "✓" : n + 1}</i>{k.title}</button>
            {n === view && (
              <div>
                {(k.how || n === 0) && <p>{k.how || t.first}</p>}
                <div className="d-actions">
                  {url && <a className="d-btn" href={url} target="_blank" rel="noreferrer noopener">{t.site} ↗</a>}
                  <button type="button" className={k.done ? "d-btn" : "d-btn main"} disabled={busy} onClick={() => set(!k.done)}>{k.done ? t.undo : t.done}</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ol>
      {mentor ? (
        <p className="d-by">{t.ai}</p>
      ) : (
        <button type="button" className="d-btn d-ask" disabled={busy} onClick={() => void call(() => post(`/applications/${app.id}/mentor`, {}))}>
          {busy ? <><Spinner /> {t.making}</> : t.make}
        </button>
      )}
    </div>
  );
}
