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
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"all" | "ok" | "warn" | "bad">("all");

  const failed = advice.error ?? apps.error;
  if (failed) return <ErrorNote error={failed} retry={() => (advice.reload(), apps.reload())} />;
  if (!advice.data || !apps.data) return <LoadingBlock rows={6} />;

  const items = advice.data.items;
  const kind = (i: OpportunityListItem) =>
    i.eligibility.criteria.some((c) => c.status === "not_met") ? "bad" : i.eligibility.verdict === "cannot_verify" || i.eligibility.criteria.some((c) => c.status === "unknown") ? "warn" : "ok";
  const label = { ok: t.fit, warn: t.check, bad: t.gap };
  const shown = items.filter((i) => (tab === "all" || kind(i) === tab) && i.opportunity.name.toLowerCase().includes(q.toLowerCase()));
  const cur = shown.find((i) => i.opportunity.id === sel) ?? shown[0];
  const due = (i: OpportunityListItem) => (i.opportunity.cycle.deadline ? date(i.opportunity.cycle.deadline.slice(0, 10), { day: "numeric", month: "long" }) : "—");
  const timeline = items.filter((i) => i.daysLeft != null && i.daysLeft >= 0).sort((a, b) => a.daysLeft! - b.daysLeft!).slice(0, 7);
  const app = cur && apps.data.applications.find((a) => a.opportunity.id === cur.opportunity.id);

  return (
    <div className="w">
      <section className="w-list" aria-label={t.list}>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.list} aria-label={t.list} />
        <div className="w-tabs">
          {(["all", "ok", "warn", "bad"] as const).map((k) => (
            <button type="button" key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>
              {k === "all" ? t.all : label[k]} {k === "all" ? items.length : items.filter((i) => kind(i) === k).length}
            </button>
          ))}
        </div>
        {shown.length === 0 && <p>{t.none} <Link to="/profile">{t.edit}</Link></p>}
        {shown.map((i) => (
          <button type="button" key={i.opportunity.id} className="w-item" aria-current={cur === i} onClick={() => setSel(i.opportunity.id)}>
            <i className={kind(i)} />
            <b>{i.opportunity.name}</b>
            <small>{due(i)}</small>
          </button>
        ))}
      </section>

      {cur && (
        <article className="w-main">
          <p className={"w-status " + kind(cur)}>{label[kind(cur)]}</p>
          <h1>{cur.opportunity.name}</h1>
          <div className="w-facts">
            <div><b>{cur.daysLeft != null && cur.daysLeft >= 0 ? cur.daysLeft : "—"}</b><span>{cur.daysLeft != null && cur.daysLeft >= 0 ? t.days : t.nodate}</span></div>
            <div><b>{cur.eligibility.criteria.filter((c) => c.status === "met").length}/{cur.eligibility.criteria.length}</b><span>{t.met}</span></div>
          </div>
          <table>
            <tbody>
              {cur.eligibility.criteria.map((c, n) => (
                <tr key={n}>
                  <th scope="row">{c.label}</th>
                  <td className={c.status === "met" ? "ok" : c.status === "not_met" ? "bad" : "warn"}>{c.status === "met" ? t.fit : c.status === "not_met" ? t.gap : t.check}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="w-actions">
            {!plan.inPlan(cur) && <button type="button" disabled={plan.busy} onClick={() => void plan.add(cur).then((a) => a && apps.reload())}>{t.add}</button>}
            <Link to={`/opportunities/${cur.opportunity.id}`}>{t.open}</Link>
          </div>
          <h2>{t.tasks}</h2>
          {!app && <p>{t.notask}</p>}
          {app?.tasks.map((k) => (
            <label key={k.id}>
              <input type="checkbox" checked={k.done} onChange={() => void patch(`/applications/${app.id}/tasks/${k.id}`, { done: !k.done }).then(apps.reload)} />
              <span>{k.title}</span>
            </label>
          ))}
        </article>
      )}

      <aside className="w-time">
        <h2>{t.soon}</h2>
        <ol>
          {timeline.map((i) => (
            <li key={i.opportunity.id}>
              <time>{due(i)}</time>
              <button type="button" onClick={() => (setTab("all"), setQ(""), setSel(i.opportunity.id))}>{i.opportunity.name}</button>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
