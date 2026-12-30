import { Link } from "react-router-dom";
import type { ApplicationRecord, OpportunityListItem } from "../../shared/schema";
import { ErrorNote, LoadingBlock } from "../components/ui";
import { useI18n } from "../i18n";
import { get, patch, useAsync } from "../lib";
import { useSession } from "../session";
import { usePlan } from "../x/usePlan";
import "../styles/command.css";

const T = {
  en: { next: "Next move", days: "days left", nodate: "Date not published: check the official site", add: "Add to my plan", open: "Open requirements", fit: "Fits", gap: "Gap", check: "Check on site", list: "Programs open to you", tasks: "Tasks to do", notask: "Add a program to your plan and its tasks appear here.", none: "No program passes your age and country yet.", edit: "Update profile", all: "All events" },
  ru: { next: "Следующий шаг", days: "дн. до дедлайна", nodate: "Дата не опубликована: проверь на официальном сайте", add: "Взять в план", open: "Открыть требования", fit: "Подходит", gap: "Пробел", check: "Нужно проверить", list: "Программы, открытые тебе", tasks: "Что сделать", notask: "Добавь программу в план, и здесь появятся задачи.", none: "Пока ни одна программа не проходит по возрасту и стране.", edit: "Обновить профиль", all: "Все события" },
  uz: { next: "Keyingi qadam", days: "kun qoldi", nodate: "Sana e’lon qilinmagan: rasmiy saytda tekshir", add: "Rejaga qo‘shish", open: "Talablarni ochish", fit: "Mos", gap: "Kamchilik", check: "Saytda tekshir", list: "Senga ochiq dasturlar", tasks: "Bajarish kerak", notask: "Dasturni rejaga qo‘sh, vazifalar shu yerda chiqadi.", none: "Yosh va davlatga mos dastur hali yo‘q.", edit: "Profilni yangilash", all: "Barcha tadbirlar" },
};

export function Home() {
  const { lang, date } = useI18n();
  const { profile } = useSession();
  const advice = useAsync(() => get<{ items: OpportunityListItem[] }>("/advice"), []);
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), []);
  const plan = usePlan();
  const t = T[lang];

  const failed = advice.error ?? apps.error;
  if (failed) return <ErrorNote error={failed} retry={() => (advice.reload(), apps.reload())} />;
  if (!advice.data || !apps.data) return <LoadingBlock rows={6} />;

  const [top, ...rest] = advice.data.items;
  const tasks = apps.data.applications.flatMap((a) => a.tasks.filter((k) => !k.done).map((k) => ({ a, k }))).slice(0, 6);
  const badge = (i: OpportunityListItem) => {
    const c = i.eligibility.criteria;
    const miss = c.find((x) => x.status === "not_met");
    const unknown = c.find((x) => x.status === "unknown");
    if (miss) return <span className="d-tag bad">{t.gap}: {miss.label}</span>;
    if (unknown || i.eligibility.verdict === "cannot_verify") return <span className="d-tag warn">{t.check}{unknown ? `: ${unknown.label}` : ""}</span>;
    return <span className="d-tag ok">{t.fit}</span>;
  };
  const due = (i: OpportunityListItem) => (i.opportunity.cycle.deadline ? date(i.opportunity.cycle.deadline.slice(0, 10), { day: "numeric", month: "long" }) : "—");

  return (
    <div className="d">
      {top ? (
        <section className="d-hero">
          <div>
            <p>{t.next} · {profile?.displayName}</p>
            <h1>{top.opportunity.name}</h1>
            {badge(top)}
            <div className="d-actions">
              {!plan.inPlan(top) && <button type="button" className="d-main" disabled={plan.busy} onClick={() => void plan.add(top).then((a) => a && apps.reload())}>{t.add}</button>}
              <Link to={`/opportunities/${top.opportunity.id}`}>{t.open}</Link>
            </div>
          </div>
          <div className="d-count">
            {top.daysLeft != null && top.daysLeft >= 0 ? <><b>{top.daysLeft}</b><span>{t.days} · {due(top)}</span></> : <span>{t.nodate}</span>}
          </div>
        </section>
      ) : (
        <section className="d-hero"><div><h1>{t.none}</h1><Link to="/profile">{t.edit}</Link></div></section>
      )}
      <section className="d-box d-list">
        <header><h2>{t.list}</h2><Link to="/opportunities">{t.all}</Link></header>
        {rest.map((i) => (
          <Link key={i.opportunity.id} to={`/opportunities/${i.opportunity.id}`} className="d-row">
            <b>{i.opportunity.name}</b>
            {badge(i)}
            <time>{due(i)}</time>
          </Link>
        ))}
      </section>
      <section className="d-box">
        <header><h2>{t.tasks}</h2></header>
        {tasks.length === 0 && <p>{t.notask}</p>}
        {tasks.map(({ a, k }) => (
          <label key={k.id} className="d-task">
            <input type="checkbox" checked={false} onChange={() => void patch(`/applications/${a.id}/tasks/${k.id}`, { done: true }).then(apps.reload)} />
            <span>{k.title}</span>
          </label>
        ))}
      </section>
    </div>
  );
}
