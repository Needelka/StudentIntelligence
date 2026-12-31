import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { ApplicationRecord, OpportunityListItem } from "../../shared/schema";
import { ErrorNote, LoadingBlock, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, get, patch, post, useAsync } from "../lib";
import { useSession } from "../session";
import { deadlineTime, forMe, useEvents } from "../useEvents";
import { Mark } from "../x/brand";
import "../styles/nx.css";

const T = {
  en: { nav: ["Home", "Events", "My plan", "Mentor", "Achievements", "Profile"], out: "Log out", hi: "Hi", stats: ["open to you", "days to next deadline", "tasks done", "profile filled"], next: "Your next step", add: "Add to plan", steps: "Continue", more: "Details", cal: "Deadlines", list: "Programmes for you", cols: ["Programme", "Format", "Age", "Deadline"], tasks: "Tasks", empty: "Add a programme to get tasks", none: "Complete your profile to see programmes", on: "Online", off: "Offline", hy: "Hybrid", ok: "met", ask: "check", no: "missing" },
  ru: { nav: ["Главная", "События", "Мой план", "Ментор", "Достижения", "Профиль"], out: "Выйти", hi: "Привет", stats: ["открыто тебе", "дней до дедлайна", "задач сделано", "профиль заполнен"], next: "Твой следующий шаг", add: "Добавить в план", steps: "Продолжить", more: "Подробнее", cal: "Дедлайны", list: "Программы для тебя", cols: ["Программа", "Формат", "Возраст", "Дедлайн"], tasks: "Задачи", empty: "Добавь программу, и появятся задачи", none: "Дополни профиль, чтобы увидеть программы", on: "Онлайн", off: "Офлайн", hy: "Смешанный", ok: "есть", ask: "проверить", no: "не хватает" },
  uz: { nav: ["Bosh sahifa", "Tadbirlar", "Rejam", "Ustoz", "Yutuqlar", "Profil"], out: "Chiqish", hi: "Salom", stats: ["senga ochiq", "kun muddatgacha", "vazifa bajarildi", "profil to‘ldirilgan"], next: "Keyingi qadaming", add: "Rejaga qo‘shish", steps: "Davom etish", more: "Batafsil", cal: "Muddatlar", list: "Sen uchun dasturlar", cols: ["Dastur", "Format", "Yosh", "Muddat"], tasks: "Vazifalar", empty: "Dastur qo‘shsang, vazifalar chiqadi", none: "Dasturlarni ko‘rish uchun profilni to‘ldir", on: "Onlayn", off: "Oflayn", hy: "Aralash", ok: "bor", ask: "tekshir", no: "yetishmaydi" },
};

export function Home() {
  const { lang, date } = useI18n();
  const t = T[lang];
  const { profile: p } = useSession();
  const toast = useToast();
  const nav = useNavigate();
  const { list, all } = useEvents();
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), []);
  const [sel, setSel] = useState("");
  const failed = list.error ?? apps.error;
  if (failed) return <ErrorNote error={failed} retry={() => (list.reload(), apps.reload())} />;
  if (!list.data || !apps.data) return <LoadingBlock rows={6} />;

  const items = all.filter(forMe).sort((a, b) => deadlineTime(a) - deadlineTime(b));
  const cur = items.find((i) => i.opportunity.id === sel) ?? items[0];
  const left = (d?: string | null) => (d ? Math.ceil((Date.parse(d.slice(0, 10)) - Date.now()) / 86_400_000) : -1);
  const when = (d?: string | null) => (d ? date(d.slice(0, 10), { day: "numeric", month: "short" }) : "—");
  const tasks = apps.data.applications.flatMap((a) => a.tasks.map((k) => ({ ...k, app: a.id })));
  const done = tasks.filter((k) => k.done).length;
  const near = items.map((i) => left(i.opportunity.cycle.deadline)).find((d) => d >= 0);
  const filled = p ? Math.round(([p.displayName, p.birthDate, p.country, p.grade, p.interests.length, p.skills.length].filter(Boolean).length / 6) * 100) : 0;
  const stats: [string | number, number][] = [[items.length, 100], [near ?? "—", near != null ? Math.max(6, 100 - near) : 0], [`${done}/${tasks.length}`, tasks.length ? (done / tasks.length) * 100 : 0], [`${filled}%`, filled]];
  const format = (i: OpportunityListItem) => {
    const o = i.opportunity;
    return o.info?.where?.[lang] ?? { online: t.on, in_person: t.off, hybrid: t.hy, unknown: "—" }[o.format];
  };
  const age = (i: OpportunityListItem) => {
    const o = i.opportunity, min = o.audience?.min ?? o.eligibility.age?.min, max = o.audience?.max ?? o.eligibility.age?.max;
    return min == null && max == null ? "—" : max == null ? `${min}+` : `${min ?? ""}–${max}`;
  };
  const added = (id: string) => apps.data!.applications.some((a) => a.opportunityId === id);
  const open = (id: string) => (added(id) ? nav(`/steps/${id}`) : void post("/applications", { opportunityId: id }).then(() => nav(`/steps/${id}`), (e: ApiError) => toast(e.message, true)));

  const today = new Date();
  const [y, m] = [today.getFullYear(), today.getMonth()];
  const month = [0, 1].map((k) => new Date(y, m + k, 1));
  const marks = new Set(items.map((i) => i.opportunity.cycle.deadline?.slice(0, 10)));
  const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  return (
    <div className="nx">
      <div className="nx-in">
        <header>
          <h1>{t.hi}{p?.displayName ? `, ${p.displayName}` : ""}</h1>
          <p>{date(key(today), { weekday: "long", day: "numeric", month: "long" })}</p>
        </header>
        <dl>
          {stats.map(([v, share], n) => (
            <div key={n}>
              <dt>{v}</dt>
              <dd>{t.stats[n]}</dd>
              <i style={{ width: `${share}%` }} />
            </div>
          ))}
        </dl>
        {!cur && <Link to="/profile" className="nx-card">{t.none} →</Link>}
        {cur && (
          <div className="nx-two">
            <section className="nx-card nx-hero">
              <small>{t.next}</small>
              <div className="nx-title">
                <Mark item={cur} />
                <h2>{cur.opportunity.name}</h2>
              </div>
              <p>{cur.opportunity.summary[lang]}</p>
              <ul>
                {cur.eligibility.criteria.slice(0, 4).map((c, n) => (
                  <li key={n} className={c.status}>
                    <i>{c.status === "met" ? "✓" : c.status === "not_met" ? "✕" : "?"}</i>
                    {c.label}
                    <span>{c.status === "met" ? t.ok : c.status === "not_met" ? t.no : t.ask}</span>
                  </li>
                ))}
              </ul>
              <footer>
                <button type="button" onClick={() => open(cur.opportunity.id)}>{added(cur.opportunity.id) ? t.steps : t.add} →</button>
                <Link to={`/opportunities/${cur.opportunity.id}`}>{t.more}</Link>
              </footer>
            </section>
            <section className="nx-card">
              <h3>{t.cal}</h3>
              {month.map((first) => (
                <div key={first.getMonth()} className="nx-month">
                  <b>{date(key(first), { month: "long", year: "numeric" })}</b>
                  <div>
                    {Array.from({ length: (first.getDay() + 6) % 7 }, (_, n) => <span key={"b" + n} />)}
                    {Array.from({ length: new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate() }, (_, n) => {
                      const k = key(new Date(first.getFullYear(), first.getMonth(), n + 1));
                      return <span key={k} className={marks.has(k) ? "due" : k === key(today) ? "now" : ""}>{n + 1}</span>;
                    })}
                  </div>
                </div>
              ))}
            </section>
          </div>
        )}
        <div className="nx-two">
          <section className="nx-card">
            <h3>{t.list}<Link to="/opportunities">→</Link></h3>
            <table>
              <thead><tr>{t.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
              <tbody>
                {items.slice(0, 8).map((i) => (
                  <tr key={i.opportunity.id} className={i === cur ? "sel" : ""} onClick={() => setSel(i.opportunity.id)}>
                    <td><Mark item={i} /><button type="button">{i.opportunity.name}</button></td>
                    <td>{format(i)}</td>
                    <td>{age(i)}</td>
                    <td>{when(i.opportunity.cycle.deadline)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="nx-card">
            <h3>{t.tasks}<span>{done}/{tasks.length}</span></h3>
            {!tasks.length && <p>{t.empty}</p>}
            {tasks.slice(0, 7).map((k) => (
              <label key={k.id} className={k.done ? "done" : ""}>
                <input type="checkbox" checked={k.done} onChange={() => void patch(`/applications/${k.app}/tasks/${k.id}`, { done: !k.done }).then(apps.reload)} />
                <span>{k.title}</span>
                <small>{k.due ? when(k.due) : ""}</small>
              </label>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}
