import { Link } from "react-router-dom";
import { ErrorNote, LoadingBlock } from "../components/ui";
import { useI18n } from "../i18n";
import { get, useAsync } from "../lib";
import { useSession } from "../session";
import { deadlineTime, forMe, useEvents } from "../useEvents";
import type { ApplicationRecord } from "../../shared/schema";

const L = {
  en: { path: "Your path", done: "tasks done", fit: "programmes for you", plan: "in your plan", near: "Nearest programmes", start: "Pick a programme", steps: ["Choose a programme", "Check its rules", "Add it to your plan", "Do the first task"], go: "Continue", site: "Dates on official site" },
  ru: { path: "Твой путь", done: "задач сделано", fit: "программ для тебя", plan: "в плане", near: "Ближайшие программы", start: "Выбери программу", steps: ["Выбери программу", "Проверь правила", "Добавь в план", "Сделай первую задачу"], go: "Продолжить", site: "Даты на офиц. сайте" },
  uz: { path: "Sening yo\u2018ling", done: "vazifa bajarildi", fit: "senga mos dastur", plan: "rejada", near: "Yaqin dasturlar", start: "Dastur tanla", steps: ["Dastur tanla", "Qoidalarini tekshir", "Rejaga qo\u2018sh", "Birinchi vazifani bajar"], go: "Davom etish", site: "Sanalar rasmiy saytda" },
};

export function Home() {
  const { t, date, lang } = useI18n();
  const { profile } = useSession();
  const { list, all } = useEvents();
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), []);
  const failed = list.error ?? apps.error;
  if (failed) return <ErrorNote error={failed} retry={() => (list.reload(), apps.reload())} />;
  if (!list.data || !apps.data) return <LoadingBlock rows={6} />;
  const l = L[lang];
  const mine = apps.data.applications;
  const tasks = mine.flatMap((a) => a.tasks);
  const done = tasks.filter((x) => x.done).length;
  const fits = all.filter(forMe).sort((a, b) => deadlineTime(a) - deadlineTime(b));
  // the path shows real tasks once there are any, and the four first moves before that
  const nodes = tasks.length
    ? [...tasks].sort((a, b) => Number(b.done) - Number(a.done) || (a.due ?? "9").localeCompare(b.due ?? "9")).slice(Math.max(0, done - 2), Math.max(0, done - 2) + 6).map((x) => ({ key: x.id, label: x.title, done: x.done, to: "/plan" }))
    : l.steps.map((label, n) => ({ key: n, label, done: false, to: "/opportunities" }));
  const now = nodes.findIndex((n) => !n.done);

  return (
    <div className="hm">
      <section className="hm-path">
        <div className="hm-unit">
          <div>
            <small>{l.path}</small>
            <h1>{t("u.hello").replace(/[,]\s*$/, "")}{profile?.displayName ? `, ${profile.displayName}` : ""}</h1>
          </div>
          <Link to={nodes[Math.max(0, now)]?.to ?? "/plan"}>{l.go} →</Link>
        </div>
        <ol>
          {nodes.map((n, i) => (
            <li key={n.key} className={n.done ? "done" : i === now ? "now" : ""} style={{ ["--x" as string]: `${[0, 70, 110, 40, -50, -90][i % 6]}px` }}>
              <Link to={n.to} aria-label={n.label}>{n.done ? "✓" : "★"}</Link>
              <span>{n.label}</span>
            </li>
          ))}
        </ol>
      </section>
      <aside className="hm-right">
        <dl>
          {[[`${done}/${tasks.length}`, l.done], [fits.length, l.fit], [mine.length, l.plan]].map(([v, k]) => (
            <div key={String(k)}><dt>{v}</dt><dd>{k}</dd></div>
          ))}
        </dl>
        <section>
          <h2>{l.near}</h2>
          {fits.slice(0, 5).map((i) => (
            <Link key={i.opportunity.id} to={`/opportunities/${i.opportunity.id}`}>
              <b>{i.opportunity.name}</b>
              <small>{i.opportunity.cycle.deadline ? date(i.opportunity.cycle.deadline.slice(0, 10), { day: "numeric", month: "long" }) : l.site} · {t(`verdict.${i.eligibility.verdict}`)}</small>
            </Link>
          ))}
          {!fits.length && <Link to="/opportunities">{t("u.none")}</Link>}
        </section>
      </aside>
    </div>
  );
}
