import { Orb } from "../x/Orb";
import { useState } from "react";
import { Link } from "react-router-dom";
import type { ApplicationRecord, OpportunityListItem } from "../../shared/schema";
import { ErrorNote, LoadingBlock } from "../components/ui";
import { useI18n } from "../i18n";
import { get, patch, useAsync } from "../lib";
import { usePlan } from "../x/usePlan";
import "../styles/command.css";

const T = {
  en: { met: "rules confirmed", soon: "Deadlines", next: "Next move", days: "days left", nodate: "Date not published: check the official site", add: "Add to my plan", open: "Open requirements", fit: "Fits", gap: "Gap", check: "Check on site", list: "Programs open to you", tasks: "Tasks to do", notask: "Add a program to your plan and its tasks appear here.", none: "No program passes your age and country yet.", edit: "Update profile", all: "All events" },
  ru: { met: "условий подтверждено", soon: "Дедлайны", next: "Следующий шаг", days: "дн. до дедлайна", nodate: "Дата не опубликована: проверь на официальном сайте", add: "Взять в план", open: "Открыть требования", fit: "Подходит", gap: "Пробел", check: "Нужно проверить", list: "Программы, открытые тебе", tasks: "Что сделать", notask: "Добавь программу в план, и здесь появятся задачи.", none: "Пока ни одна программа не проходит по возрасту и стране.", edit: "Обновить профиль", all: "Все события" },
  uz: { met: "shart tasdiqlangan", soon: "Muddatlar", next: "Keyingi qadam", days: "kun qoldi", nodate: "Sana e’lon qilinmagan: rasmiy saytda tekshir", add: "Rejaga qo‘shish", open: "Talablarni ochish", fit: "Mos", gap: "Kamchilik", check: "Saytda tekshir", list: "Senga ochiq dasturlar", tasks: "Bajarish kerak", notask: "Dasturni rejaga qo‘sh, vazifalar shu yerda chiqadi.", none: "Yosh va davlatga mos dastur hali yo‘q.", edit: "Profilni yangilash", all: "Barcha tadbirlar" },
};

export function Home() {
  const { lang, date } = useI18n();
  const advice = useAsync(() => get<{ items: OpportunityListItem[] }>("/advice"), []);
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), []);
  const plan = usePlan();
  const t = T[lang];
  const [sel, setSel] = useState("");

  const failed = advice.error ?? apps.error;
  if (failed) return <ErrorNote error={failed} retry={() => (advice.reload(), apps.reload())} />;
  if (!advice.data || !apps.data) return <LoadingBlock rows={6} />;

  const items = advice.data.items;
  const kind = (i: OpportunityListItem) =>
    i.eligibility.criteria.some((c) => c.status === "not_met") ? "bad" : i.eligibility.verdict === "cannot_verify" || i.eligibility.criteria.some((c) => c.status === "unknown") ? "warn" : "ok";
  const label = { ok: t.fit, warn: t.check, bad: t.gap };
  const cur = items[0];
  const tasks = apps.data.applications.flatMap((a) => a.tasks.filter((k) => !k.done).map((k) => ({ a, k }))).slice(0, 5);
  const due = (i: OpportunityListItem) => (i.opportunity.cycle.deadline ? date(i.opportunity.cycle.deadline.slice(0, 10), { day: "numeric", month: "long" }) : "—");

  const dated = items.filter((i) => i.daysLeft != null && i.daysLeft >= 0).sort((a, b) => a.daysLeft! - b.daysLeft!);
  const span = Math.max(1, dated[dated.length - 1]?.daysLeft ?? 1);
  const pt = (d: number, n: number) => [20 + (d / span) * 960, 200 - (n / Math.max(1, dated.length)) * 170] as const;
  const line = [pt(0, 0), ...dated.map((i, n) => pt(i.daysLeft!, n + 1))].map((p) => p.join(",")).join(" ");
  const focus = dated.find((i) => i.opportunity.id === sel) ?? dated[0] ?? cur;

  return (
    <div className="g">
      <Orb />
      {focus && (
        <section className="g-board">
          <div>
            <p>{t.next}</p>
            <strong>{focus.daysLeft ?? "—"}</strong>
            <p>{focus.daysLeft != null ? t.days : t.nodate}</p>
            <h1>{focus.opportunity.name}</h1>
            <div className="g-actions">
              {!plan.inPlan(focus) && <button type="button" disabled={plan.busy} onClick={() => void plan.add(focus).then((a) => a && apps.reload())}>{t.add}</button>}
              <Link to={`/opportunities/${focus.opportunity.id}`}>{t.open}</Link>
            </div>
          </div>
          <figure>
            <figcaption>{t.soon}</figcaption>
            <svg viewBox="0 0 1000 220">
              <polygon points={`20,200 ${line} 980,200`} fill="rgba(255,255,255,.14)" />
              <polyline points={line} fill="none" stroke="#fff" strokeWidth="3" />
              {dated.map((i, n) => {
                const [x, y] = pt(i.daysLeft!, n + 1);
                return (
                  <circle key={i.opportunity.id} cx={x} cy={y} r={i === focus ? 12 : 7} fill={i === focus ? "#f1d27c" : "#fff"} tabIndex={0} role="button" aria-label={i.opportunity.name} onPointerEnter={() => setSel(i.opportunity.id)} onFocus={() => setSel(i.opportunity.id)}>
                    <title>{`${i.opportunity.name} · ${due(i)}`}</title>
                  </circle>
                );
              })}
            </svg>
          </figure>
        </section>
      )}
      {tasks.length > 0 && (
        <section className="g-tasks">
          <h2>{t.tasks}</h2>
          {tasks.map(({ a, k }) => (
            <label key={k.id}>
              <input type="checkbox" checked={false} onChange={() => void patch(`/applications/${a.id}/tasks/${k.id}`, { done: true }).then(apps.reload)} />
              <span>{k.title}</span>
            </label>
          ))}
        </section>
      )}
      <h2>{t.list}</h2>
      {items.length === 0 && <p>{t.none} <Link to="/profile">{t.edit}</Link></p>}
      <ul className="g-wall">
        {items.map((i, n) => (
          <li key={i.opportunity.id}>
            <Link to={`/opportunities/${i.opportunity.id}`}>
              <div className={"g-poster c" + (n % 4)}>{i.opportunity.name}</div>
              <span>{due(i)}</span>
              <em className={kind(i)}>{label[kind(i)]}</em>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
