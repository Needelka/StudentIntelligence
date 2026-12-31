import { useState } from "react";
import { Link } from "react-router-dom";
import { ErrorNote, LoadingBlock, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, get, patch, post, useAsync } from "../lib";
import { useSession } from "../session";
import { deadlineTime, forMe, useEvents } from "../useEvents";
import type { ApplicationRecord } from "../../shared/schema";
import "../styles/deck.css";

const L = {
  en: { fit: "programmes", soon: "within 30 days", done: "tasks done", filled: "profile", add: "Add to plan", open: "Rules", met: "met", check: "to confirm", no: "not met", days: "days", site: "date on site", empty: "Add interests to your profile", none: "No tasks yet", line: "Deadlines", tasks: "Tasks", prev: "Previous", next: "Next", unread: "rules not read yet" },
  ru: { fit: "программ", soon: "за 30 дней", done: "задач сделано", filled: "профиль", add: "В план", open: "Правила", met: "выполнено", check: "подтвердить", no: "не выполнено", days: "дн.", site: "дата на сайте", empty: "Добавь интересы в профиль", none: "Задач пока нет", line: "Дедлайны", tasks: "Задачи", prev: "Назад", next: "Вперёд", unread: "правила не прочитаны" },
  uz: { fit: "dastur", soon: "30 kun ichida", done: "vazifa bajarildi", filled: "profil", add: "Rejaga", open: "Qoidalar", met: "bajarilgan", check: "tasdiqlash", no: "bajarilmagan", days: "kun", site: "sana saytda", empty: "Profilga qiziqish qo\u2018sh", none: "Hozircha vazifa yo\u2018q", line: "Muddatlar", tasks: "Vazifalar", prev: "Oldingi", next: "Keyingi", unread: "qoidalar o\u2018qilmagan" },
};

export function Home() {
  const { t, date, lang } = useI18n();
  const { profile } = useSession();
  const toast = useToast();
  const { list, all } = useEvents();
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), []);
  const [at, setAt] = useState(0);
  const failed = list.error ?? apps.error;
  if (failed) return <ErrorNote error={failed} retry={() => (list.reload(), apps.reload())} />;
  if (!list.data || !apps.data) return <LoadingBlock rows={6} />;
  const l = L[lang];
  // the student's matches lead; programmes with rules already read join them, so the map has something real to show
  const mineFirst = all.filter(forMe).sort((a, b) => deadlineTime(a) - deadlineTime(b));
  const read = all.filter((i) => i.eligibility.criteria.length && i.eligibility.verdict !== "not_eligible" && i.eligibility.availability !== "closed").sort((a, b) => deadlineTime(a) - deadlineTime(b));
  const fits = [...new Set([...mineFirst.filter((i) => i.eligibility.criteria.length), ...read.slice(0, 4), ...mineFirst])].slice(0, 8);
  const cur = Math.min(at, Math.max(fits.length - 1, 0));
  const left = (d: string) => Math.ceil((Date.parse(d.slice(0, 10)) - Date.now()) / 86_400_000);
  const has = (id: string) => apps.data!.applications.some((a) => a.opportunityId === id);
  const tasks = apps.data.applications.flatMap((a) => a.tasks.map((k) => ({ ...k, app: a.id }))).sort((a, b) => Number(a.done) - Number(b.done) || (a.due ?? "9").localeCompare(b.due ?? "9"));
  const p = profile;
  const filled = p ? [p.displayName, p.birthDate, p.country, p.grade, p.graduationYear, p.interests.length, p.skills.length].filter(Boolean).length : 0;
  const run = (job: Promise<unknown>) => job.then(apps.reload, (e: ApiError) => toast(e.message, true));
  const when = (d: string | null) => (d ? date(d.slice(0, 10), { day: "numeric", month: "short" }) : l.site);

  const dated = fits.filter((i) => i.opportunity.cycle.deadline && left(i.opportunity.cycle.deadline) >= 0);
  const span = Math.max(30, ...dated.map((i) => left(i.opportunity.cycle.deadline!)));
  const done = tasks.filter((k) => k.done).length;
  const kpi: [string | number, string, number][] = [
    [fits.length, l.fit, 1],
    [dated.filter((i) => left(i.opportunity.cycle.deadline!) <= 30).length, l.soon, 1],
    [`${done}/${tasks.length}`, l.done, tasks.length ? done / tasks.length : 0],
    [`${filled}/7`, l.filled, filled / 7],
  ];

  return (
    <div className="vq">
      <header className="vq-head">
        <h1>{p?.displayName || t("u.hello")}</h1>
        <dl>{kpi.map(([v, k, share]) => <div key={k}><dt>{v}</dt><dd>{k}</dd><i style={{ width: `${share * 100}%` }} /></div>)}</dl>
      </header>

      <section
        className="vq-deck"
        tabIndex={0}
        aria-roledescription="carousel"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") setAt((cur + 1) % fits.length);
          if (e.key === "ArrowLeft") setAt((cur - 1 + fits.length) % fits.length);
        }}
      >
        {fits.map((i, n) => {
          const o = i.opportunity;
          // the deck is a ring, so there are cards on both sides of the front one
          const half = Math.floor(fits.length / 2);
          const off = ((n - cur + half + fits.length) % fits.length) - half;
          const d = o.cycle.deadline ? left(o.cycle.deadline) : null;
          const conds = [
            ...i.eligibility.criteria.map((c) => ({ label: c.label, s: c.status === "met" ? "met" : c.status === "not_met" ? "no" : "check" })),
            ...i.eligibility.confirm.map((c) => ({ label: c, s: "check" })),
          ];
          return (
            <article
              key={o.id}
              aria-hidden={off !== 0}
              className={off ? "vq-card" : "vq-card front"}
              style={{ ["--o" as string]: off, ["--a" as string]: Math.abs(off), visibility: Math.abs(off) > 2 ? "hidden" : "visible", zIndex: 9 - Math.abs(off) }}
              onClick={() => setAt(n)}
            >
              <small>{o.organization}</small>
              <h2>{o.name}</h2>
              <p className={d !== null && d >= 0 && d <= 7 ? "hot" : ""}>{d === null || d < 0 ? l.site : <><b>{d}</b> {l.days}</>}</p>
              <ul>
                {conds.slice(0, 4).map((c, k) => <li key={k} className={c.s} title={`${c.label}: ${l[c.s as "met" | "check" | "no"]}`}><i>{c.s === "met" ? "✓" : c.s === "no" ? "×" : "?"}</i><span>{c.label}</span></li>)}
                {!conds.length && <li className="check"><i>?</i><span>{l.unread}</span></li>}
              </ul>
              {off === 0 && (
                <footer>
                  {has(o.id) ? <Link to="/plan">{t("sr.mine")}</Link> : <button type="button" onClick={() => void run(post("/applications", { opportunityId: o.id }))}>{l.add}</button>}
                  <Link to={`/opportunities/${o.id}`}>{l.open} →</Link>
                </footer>
              )}
            </article>
          );
        })}
        {!fits.length && <Link to="/profile" className="vq-empty">{l.empty}</Link>}
      </section>
      {fits.length > 1 && (
        <div className="vq-nav">
          <button type="button" aria-label={l.prev} onClick={() => setAt((cur - 1 + fits.length) % fits.length)}>←</button>
          <span>{cur + 1} / {fits.length}</span>
          <button type="button" aria-label={l.next} onClick={() => setAt((cur + 1) % fits.length)}>→</button>
        </div>
      )}

      <section className="vq-panel">
        <h3>{l.line}</h3>
        <div className="vq-time">
          {dated.map((i, n) => {
            const d = left(i.opportunity.cycle.deadline!);
            return (
              <button key={i.opportunity.id} type="button" className={d <= 7 ? "hot" : ""} style={{ left: `${(d / span) * 94 + 3}%`, height: 34 + (n % 3) * 26 }} title={`${i.opportunity.name}, ${when(i.opportunity.cycle.deadline)}`} aria-label={`${i.opportunity.name}, ${when(i.opportunity.cycle.deadline)}`} onClick={() => setAt(fits.indexOf(i))}>
                <span>{when(i.opportunity.cycle.deadline)}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="vq-panel">
        <h3>{l.tasks}</h3>
        {tasks.slice(0, 5).map((k) => (
          <label key={k.id} className={k.done ? "done" : ""}>
            <input type="checkbox" checked={k.done} onChange={() => void run(patch(`/applications/${k.app}/tasks/${k.id}`, { done: !k.done }))} />
            <span>{k.title}</span>
            <small>{k.due ? when(k.due) : ""}</small>
          </label>
        ))}
        {!tasks.length && <p>{l.none}</p>}
      </section>
    </div>
  );
}
