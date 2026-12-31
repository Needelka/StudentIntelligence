import { Link, useNavigate } from "react-router-dom";
import { ErrorNote, LoadingBlock, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, post } from "../lib";
import { useSession } from "../session";
import { deadlineTime, forMe, useEvents } from "../useEvents";
import { Mark } from "../x/brand";
import "../styles/home2.css";

const T = {
  en: { hi: "Hi", online: "Online", offline: "Offline", age: "Age", days: "days left", go: "Add to plan", mine: "My steps", more: "All events", empty: "Complete your profile" },
  ru: { hi: "Привет", online: "Онлайн", offline: "Офлайн", age: "Возраст", days: "дн. осталось", go: "Добавить в план", mine: "Мои шаги", more: "Все события", empty: "Дополни профиль" },
  uz: { hi: "Salom", online: "Onlayn", offline: "Oflayn", age: "Yosh", days: "kun qoldi", go: "Rejaga qo‘shish", mine: "Qadamlarim", more: "Barcha tadbirlar", empty: "Profilni to‘ldir" },
};

export function Home() {
  const { lang } = useI18n();
  const t = T[lang];
  const { profile } = useSession();
  const toast = useToast();
  const nav = useNavigate();
  const { list, all } = useEvents();
  if (list.error) return <ErrorNote error={list.error} retry={list.reload} />;
  if (!list.data) return <LoadingBlock rows={6} />;
  const items = all.filter(forMe).sort((a, b) => deadlineTime(a) - deadlineTime(b)).slice(0, 9);
  const add = (id: string) => void post("/applications", { opportunityId: id }).then(() => nav(`/steps/${id}`), (e: ApiError) => toast(e.message, true));

  return (
    <div className="h2">
      <h1>{t.hi}, {profile?.displayName}</h1>
      {!items.length && <Link to="/profile">{t.empty}</Link>}
      <ul>
        {items.map((i) => {
          const o = i.opportunity;
          const min = o.audience?.min ?? o.eligibility.age?.min;
          const max = o.audience?.max ?? o.eligibility.age?.max;
          const where = o.format === "online" ? t.online : (o.info?.where?.[lang] ?? (o.format === "in_person" ? t.offline : null));
          const prize = o.info?.prize?.[lang] ?? o.prize;
          const left = o.cycle.deadline ? Math.ceil((Date.parse(o.cycle.deadline.slice(0, 10)) - Date.now()) / 86_400_000) : -1;
          return (
            <li key={o.id}>
              <header>
                <Mark item={i} />
                <Link to={`/opportunities/${o.id}`}>{o.name}</Link>
              </header>
              <p>{o.summary[lang]}</p>
              <div>
                {where && <span>{where}</span>}
                {(min != null || max != null) && <span>{t.age} {min ?? ""}{max != null ? `–${max}` : "+"}</span>}
                {prize && <span>🏆 {prize}</span>}
                {left >= 0 && <span>{left} {t.days}</span>}
              </div>
              {i.applicationId != null ? <Link className="h2-go" to={`/steps/${o.id}`}>{t.mine}</Link> : <button type="button" className="h2-go" onClick={() => add(o.id)}>{t.go}</button>}
            </li>
          );
        })}
      </ul>
      <Link to="/opportunities">{t.more} →</Link>
    </div>
  );
}
