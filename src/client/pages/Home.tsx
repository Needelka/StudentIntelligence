import type { PointerEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { ApplicationRecord } from "../../shared/schema";
import { ErrorNote, LoadingBlock, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, get, patch, post, useAsync } from "../lib";
import { deadlineTime, forMe, useEvents } from "../useEvents";
import { useAnswers } from "../x/Facts";
import "../styles/m3.css";
import "../styles/yz.css";

const L = {
  en: { go: "Start", quick: "Quick start", links: ["All events", "My plan", "Ustoz picks", "Ask Ustoz", "Achievements"], list: "Programmes for you", today: "Today", days: "days", tasks: "My tasks", none: "Add a programme to get tasks", empty: "Add interests to your profile" },
  ru: { go: "Начать", quick: "Быстрый старт", links: ["Все события", "Мой план", "Советы Ustoz", "Чат с Ustoz", "Достижения"], list: "Программы для тебя", today: "Сегодня", days: "дн.", tasks: "Мои задачи", none: "Добавь программу, и появятся задачи", empty: "Добавь интересы в профиль" },
  uz: { go: "Boshlash", quick: "Tezkor boshlash", links: ["Barcha tadbirlar", "Rejam", "Ustoz tavsiyasi", "Ustoz bilan chat", "Yutuqlar"], list: "Senga mos dasturlar", today: "Bugun", days: "kun", tasks: "Vazifalarim", none: "Dastur qo\u2018shsang, vazifalar chiqadi", empty: "Profilga qiziqish qo\u2018sh" },
};
const QUICK = [
  ["/opportunities", "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"],
  ["/plan", "M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2"],
  ["/advice", "M9 18h6M10 21h4M12 3a6 6 0 00-4 10c1 1 1 2 1 2h6s0-1 1-2a6 6 0 00-4-10z"],
  ["/advisor", "M4 5h16v11H9l-5 4z"],
  ["/growth", "M7 4h10v5a5 5 0 01-10 0zM12 14v4M8 20h8"],
] as const;

/** One icon per kind of programme, so a card is recognised before it is read. */
const KIND: Record<string, string> = {
  hackathon: "M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16",
  competition: "M7 4h10v5a5 5 0 01-10 0zM7 6H4c0 3 1 4 3 4M17 6h3c0 3-1 4-3 4M12 14v5M8 20h8",
  research: "M9 3h6M10 3v6l-5 10a1 1 0 001 2h12a1 1 0 001-2L14 9V3M7 15h10",
  summer_school: "M2 9l10-5 10 5-10 5zM6 11v5c4 3 8 3 12 0v-5",
  exchange: "M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  scholarship: "M2 9l10-5 10 5-10 5zM6 11v5c4 3 8 3 12 0v-5",
  grant: "M12 3v18M16 7c-1-3-9-2-8 2s9 2 8 7-8 4-9 1",
  leadership: "M12 3l3 6 6 1-4.500 4.500 1 6.500-5.500-3-5.500 3 1-6.500L3 10l6-1z",
};

/** Parallax and tilt: elements read --x and --y (-0.5..0.5) from the hovered box. */
const move = (e: PointerEvent<HTMLElement>) => {
  if (e.pointerType !== "mouse") return;
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--x", String((e.clientX - r.left) / r.width - 0.5));
  e.currentTarget.style.setProperty("--y", String((e.clientY - r.top) / r.height - 0.5));
};
const rest = (e: PointerEvent<HTMLElement>) => (e.currentTarget.style.setProperty("--x", "0"), e.currentTarget.style.setProperty("--y", "0"));

export function Home() {
  const { lang } = useI18n();
  const toast = useToast();
  const nav = useNavigate();
  const answers = useAnswers();
  const { list, all } = useEvents();
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), []);
  const failed = list.error ?? apps.error;
  if (failed) return <ErrorNote error={failed} retry={() => (list.reload(), apps.reload())} />;
  if (!list.data || !apps.data) return <LoadingBlock rows={6} />;
  const l = L[lang];
  const items = all.filter(forMe).sort((a, b) => deadlineTime(a) - deadlineTime(b));
  const cur = items[0];
  const left = (d?: string | null) => (d ? Math.ceil((Date.parse(d.slice(0, 10)) - Date.now()) / 86_400_000) : -1);
  const days = left(cur?.opportunity.cycle.deadline);
  const tasks = apps.data.applications.flatMap((x) => x.tasks.map((k) => ({ ...k, app: x.id })));
  const done = tasks.filter((k) => k.done).length;
  const fail = (e: ApiError) => toast(e.message, true);
  const start = () => {
    if (!cur) return nav("/profile");
    const id = cur.opportunity.id;
    if (apps.data!.applications.some((x) => x.opportunityId === id)) return nav(`/steps/${id}`);
    void post("/applications", { opportunityId: id }).then(() => nav(`/steps/${id}`), fail);
  };

  return (
    <div className="yz">
      <section className="yz-hero" onPointerMove={move} onPointerLeave={rest}>
        <div className="yz-scene" aria-hidden>
          <div className="yz-ring">{Array.from({ length: 36 }, (_, i) => <i key={i} style={{ ["--i" as string]: i }} />)}</div>
          <svg viewBox="0 0 120 240" className="yz-rocket">
            <path className="flame" d="M48 170c2 30 8 48 12 68 4-20 10-38 12-68z" />
            <path d="M60 6c22 22 28 56 28 92v66H32V98c0-36 6-70 28-92z" fill="#eef0ff" />
            <path d="M32 118L8 170v18l24-14zM88 118l24 52v18l-24-14z" fill="#7c5cff" />
            <path d="M42 164h36l-4 12H46z" fill="#2a1d63" />
            <circle cx="60" cy="82" r="15" fill="#2a1d63" stroke="#b7a5ff" strokeWidth="5" />
          </svg>
          <div className="yz-floor" />
          {Array.from({ length: 22 }, (_, i) => <b key={i} style={{ left: `${(i * 47) % 100}%`, top: `${(i * 29) % 90}%`, animationDelay: `${(i % 7) * -0.6}s` }} />)}
        </div>
        <span className="yz-word" aria-hidden>PLAN</span>
        <div className="yz-copy">
          <h1>Start your plan</h1>
          {cur ? (
            <>
              <h2>{cur.opportunity.name}</h2>
              <p>{answers(cur).what}</p>
              <ul>
                <li>{answers(cur).format}</li>
                <li>{answers(cur).due}</li>
                {days >= 0 && <li className="hot">{days} {l.days}</li>}
              </ul>
            </>
          ) : <p>{l.empty}</p>}
          <button type="button" onClick={start}>{l.go} →</button>
        </div>
      </section>

      <div className="yz-main">
        <h3>{l.quick}</h3>
        <nav className="yz-quick">
          {QUICK.map(([to, d], n) => (
            <Link key={to} to={to}><svg viewBox="0 0 24 24" aria-hidden><path d={d} /></svg>{l.links[n]}</Link>
          ))}
        </nav>
        <h3>{l.list} <em>{items.length}</em></h3>
        <div className="yz-grid">
          {items.slice(0, 9).map((i, n) => {
            const a = answers(i);
            return (
              <Link key={i.opportunity.id} to={`/opportunities/${i.opportunity.id}`} className={`c${n % 6}`} style={{ animationDelay: `${n * 0.06}s` }} onPointerMove={move} onPointerLeave={rest}>
                <span className="yz-logo"><svg viewBox="0 0 24 24" aria-hidden><path d={KIND[i.opportunity.category] ?? KIND.competition} /></svg></span>
                <i className="yz-play" aria-hidden>▶</i>
                <strong>{i.opportunity.name}</strong>
                <span className="yz-what">{a.what}</span>
                <small><em>{a.format}</em><em>{a.due}</em></small>
              </Link>
            );
          })}
        </div>
      </div>

      <aside className="yz-side">
        <h3>{l.today}</h3>
        <div className="yz-ringbox" style={{ ["--p" as string]: tasks.length ? done / tasks.length : 0 }}>
          <b>{done}/{tasks.length}</b>
        </div>
        <h4>{l.tasks}</h4>
        {tasks.slice(0, 6).map((k) => (
          <label key={k.id} className={k.done ? "done" : ""}>
            <input type="checkbox" checked={k.done} onChange={() => void patch(`/applications/${k.app}/tasks/${k.id}`, { done: !k.done }).then(apps.reload, fail)} />
            <span>{k.title}</span>
          </label>
        ))}
        {!tasks.length && <p>{l.none}</p>}
      </aside>
    </div>
  );
}
