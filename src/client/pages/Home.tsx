import { useState, type PointerEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { ApplicationRecord } from "../../shared/schema";
import { ErrorNote, LoadingBlock, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, get, post, useAsync } from "../lib";
import { deadlineTime, forMe, useEvents } from "../useEvents";
import { useAnswers } from "../x/Facts";
import { Mark } from "../x/brand";
import "../styles/m3.css";

const L = {
  en: { next: "Next step", more: "More for you", start: "Start", open: "Details", days: "days left", none: "Nothing fits yet", edit: "Add interests" },
  ru: { next: "Следующий шаг", more: "Ещё для тебя", start: "Начать", open: "Подробнее", days: "дней осталось", none: "Пока ничего", edit: "Добавить интересы" },
  uz: { next: "Keyingi qadam", more: "Senga yana", start: "Boshlash", open: "Batafsil", days: "kun qoldi", none: "Hozircha yo\u2018q", edit: "Qiziqish qo\u2018shish" },
};

/** The card leans toward the cursor. */
const tilt = (e: PointerEvent<HTMLElement>) => {
  if (e.pointerType !== "mouse") return;
  const r = e.currentTarget.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
  e.currentTarget.style.transform = `perspective(1100px) rotateX(${-y * 7}deg) rotateY(${x * 9}deg)`;
};
const rest = (e: PointerEvent<HTMLElement>) => (e.currentTarget.style.transform = "");

export function Home() {
  const { lang } = useI18n();
  const toast = useToast();
  const nav = useNavigate();
  const answers = useAnswers();
  const { list, all } = useEvents();
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), []);
  const [sel, setSel] = useState("");
  const failed = list.error ?? apps.error;
  if (failed) return <ErrorNote error={failed} retry={() => (list.reload(), apps.reload())} />;
  if (!list.data || !apps.data) return <LoadingBlock rows={6} />;
  const l = L[lang];
  const items = all.filter(forMe).sort((a, b) => deadlineTime(a) - deadlineTime(b));
  const cur = items.find((i) => i.opportunity.id === sel) ?? items[0];
  if (!cur) return <div className="m3 m3-none"><h1>{l.none}</h1><Link to="/profile" className="m3-go">{l.edit}</Link></div>;

  const o = cur.opportunity;
  const a = answers(cur);
  const days = o.cycle.deadline ? Math.ceil((Date.parse(o.cycle.deadline.slice(0, 10)) - Date.now()) / 86_400_000) : -1;
  const added = apps.data.applications.some((x) => x.opportunityId === o.id);
  const start = () => (added ? nav(`/steps/${o.id}`) : void post("/applications", { opportunityId: o.id }).then(() => nav(`/steps/${o.id}`), (e: ApiError) => toast(e.message, true)));

  return (
    <div className="m3">
      <section className="m3-hero" key={o.id} onPointerMove={tilt} onPointerLeave={rest}>
        <div className="m3-top">
          <small>{l.next}</small>
          {days >= 0 && <p className={days <= 7 ? "m3-days hot" : "m3-days"}><b>{days}</b>{l.days}</p>}
        </div>
        <div className="m3-title"><Mark item={cur} /><h1>{o.name}</h1></div>
        <h2>{a.what}</h2>
        <dl>
          {(["format", "where", "due", "age"] as const).map((k) => <div key={k}><dt>{a.l[k]}</dt><dd>{a[k]}</dd></div>)}
        </dl>
        <div className="m3-act">
          <button type="button" className="m3-go" onClick={start}>{l.start} →</button>
          <Link to={`/opportunities/${o.id}`}>{l.open}</Link>
        </div>
      </section>

      {items.length > 1 && (
        <>
          <h3>{l.more}</h3>
          <div className="m3-grid">
            {items.filter((i) => i !== cur).slice(0, 6).map((i) => {
              const b = answers(i);
              return (
                <button key={i.opportunity.id} type="button" onClick={() => (setSel(i.opportunity.id), document.querySelector(".m3-hero")?.scrollIntoView({ behavior: "smooth", block: "center" }))} onPointerMove={tilt} onPointerLeave={rest}>
                  <Mark item={i} />
                  <b>{i.opportunity.name}</b>
                  <span>{b.what}</span>
                  <small><em>{b.format}</em>{b.due}</small>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
