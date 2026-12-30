import { useState } from "react";
import { Link } from "react-router-dom";
import { ErrorNote, LoadingBlock, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, get, patch, post, useAsync } from "../lib";
import { useSession } from "../session";
import { deadlineTime, forMe, useEvents } from "../useEvents";
import type { ApplicationRecord } from "../../shared/schema";
import "../styles/cockpit.css";

const L = {
  en: { map: "Readiness map", hint: "Each point is one published condition of the chosen programme.", list: "Your programmes", road: "Roadmap", none: "Add a programme to the plan and its tasks appear here.", add: "Add to plan", open: "Full rules", filled: "Profile filled", met: "met", check: "to confirm", no: "not met", site: "Date on official site", empty: "No programmes fit yet. Add interests to your profile.", unread: "Rules not read yet" },
  ru: { map: "Карта готовности", hint: "Каждая точка — одно опубликованное условие выбранной программы.", list: "Твои программы", road: "Маршрут", none: "Добавь программу в план, и здесь появятся задачи.", add: "Добавить в план", open: "Все правила", filled: "Профиль заполнен", met: "выполнено", check: "подтвердить", no: "не выполнено", site: "Дата на офиц. сайте", empty: "Пока ничего не подходит. Добавь интересы в профиль.", unread: "Правила ещё не прочитаны" },
  uz: { map: "Tayyorlik xaritasi", hint: "Har bir nuqta tanlangan dasturning bitta e\u2019lon qilingan sharti.", list: "Sening dasturlaring", road: "Yo\u2018l xaritasi", none: "Rejaga dastur qo\u2018shsang, vazifalar shu yerda chiqadi.", add: "Rejaga qo\u2018shish", open: "Barcha qoidalar", filled: "Profil to\u2018ldirilgan", met: "bajarilgan", check: "tasdiqlash", no: "bajarilmagan", site: "Sana rasmiy saytda", empty: "Hozircha mos dastur yo\u2018q. Profilga qiziqish qo\u2018sh.", unread: "Qoidalar hali o\u2018qilmagan" },
};

export function Home() {
  const { t, date, lang } = useI18n();
  const { profile } = useSession();
  const toast = useToast();
  const { list, all } = useEvents();
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), []);
  const [pick, setPick] = useState("");
  const failed = list.error ?? apps.error;
  if (failed) return <ErrorNote error={failed} retry={() => (list.reload(), apps.reload())} />;
  if (!list.data || !apps.data) return <LoadingBlock rows={6} />;
  const l = L[lang];
  // the student's matches lead; programmes with rules already read join them, so the map has something real to show
  const mineFirst = all.filter(forMe).sort((a, b) => deadlineTime(a) - deadlineTime(b));
  const read = all.filter((i) => i.eligibility.criteria.length && i.eligibility.verdict !== "not_eligible" && i.eligibility.availability !== "closed").sort((a, b) => deadlineTime(a) - deadlineTime(b));
  const fits = [...new Set([...mineFirst.filter((i) => i.eligibility.criteria.length), ...read.slice(0, 4), ...mineFirst])].slice(0, 8);
  const sel = fits.find((i) => i.opportunity.id === pick) ?? fits[0];
  const points = sel
    ? [...sel.eligibility.criteria.map((c) => ({ label: c.label, s: c.status === "met" ? "met" : c.status === "not_met" ? "no" : "check" })), ...sel.eligibility.confirm.map((c) => ({ label: c, s: "check" }))].slice(0, 6)
    : [];
  const at = (n: number, r: number) => {
    const a = (n / Math.max(points.length, 1)) * 2 * Math.PI - Math.PI / 2;
    return [200 + r * Math.cos(a), 150 + r * Math.sin(a)] as const;
  };
  const apply = sel && apps.data.applications.some((a) => a.opportunityId === sel.opportunity.id);
  const tasks = apps.data.applications.flatMap((a) => a.tasks.map((k) => ({ ...k, app: a.id }))).sort((a, b) => Number(a.done) - Number(b.done) || (a.due ?? "9").localeCompare(b.due ?? "9"));
  const p = profile;
  const filled = p ? [p.displayName, p.birthDate, p.country, p.grade, p.graduationYear, p.interests.length, p.skills.length].filter(Boolean).length : 0;
  const run = (job: Promise<unknown>) => job.then(apps.reload, (e: ApiError) => toast(e.message, true));
  const when = (d: string | null) => (d ? date(d.slice(0, 10), { day: "numeric", month: "short" }) : l.site);

  return (
    <div className="ck">
      <header className="ck-head">
        <h1>{t("u.hello").replace(/[,]\s*$/, "")}{p?.displayName ? `, ${p.displayName}` : ""}</h1>
        <Link to="/profile">{l.filled}: {filled}/7<progress value={filled} max={7} /></Link>
      </header>

      <section className="ck-card ck-map">
        <h2>{l.map}</h2>
        <p>{l.hint}</p>
        {points.length ? (
          <>
            <svg viewBox="0 0 400 300" role="img" aria-label={l.map} key={sel!.opportunity.id}>
              {[110, 70, 34].map((r) => <polygon key={r} className="web" points={points.map((_, n) => at(n, r).join(",")).join(" ")} />)}
              {points.map((q, n) => <line key={n} x1="200" y1="150" x2={at(n, 110)[0]} y2={at(n, 110)[1]} />)}
              <polygon className="shape" points={points.map((q, n) => at(n, q.s === "met" ? 110 : q.s === "check" ? 62 : 22).join(",")).join(" ")} />
              {points.map((q, n) => (
                <g key={n} className={q.s}>
                  <circle cx={at(n, 110)[0]} cy={at(n, 110)[1]} r="13" />
                  <text x={at(n, 110)[0]} y={at(n, 110)[1] + 4}>{n + 1}</text>
                </g>
              ))}
              <text className="mid" x="200" y="158">{points.filter((q) => q.s === "met").length}/{points.length}</text>
            </svg>
            <ol>{points.map((q, n) => <li key={n} className={q.s}><b>{n + 1}</b><span>{q.label}</span><em>{l[q.s as "met" | "check" | "no"]}</em></li>)}</ol>
          </>
        ) : <p className="ck-empty">{sel ? l.unread : l.empty}</p>}
      </section>

      <section className="ck-card ck-list">
        <h2>{l.list}</h2>
        {fits.map((i) => (
          <button key={i.opportunity.id} type="button" aria-pressed={sel === i} onClick={() => setPick(i.opportunity.id)}>
            <b>{i.opportunity.name}</b>
            <small>{when(i.opportunity.cycle.deadline)}</small>
          </button>
        ))}
        {!fits.length && <p>{l.empty}</p>}
        {sel && (
          <div className="ck-act">
            {apply ? <Link to="/plan">{t("sr.mine")}</Link> : <button type="button" onClick={() => void run(post("/applications", { opportunityId: sel.opportunity.id }))}>{l.add}</button>}
            <Link to={`/opportunities/${sel.opportunity.id}`}>{l.open} →</Link>
          </div>
        )}
      </section>

      <section className="ck-card ck-road">
        <h2>{l.road}</h2>
        {tasks.length ? (
          <ol>
            {tasks.slice(0, 8).map((k) => (
              <li key={k.id} className={k.done ? "done" : ""}>
                <label><input type="checkbox" checked={k.done} onChange={() => void run(patch(`/applications/${k.app}/tasks/${k.id}`, { done: !k.done }))} /><span>{k.title}</span></label>
                <small>{k.due ? when(k.due) : ""}</small>
              </li>
            ))}
          </ol>
        ) : <p className="ck-empty">{l.none}</p>}
      </section>
    </div>
  );
}
