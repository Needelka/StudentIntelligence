import { Link } from "react-router-dom";
import type { ApplicationRecord, OpportunityListItem } from "../../shared/schema";
import { ErrorNote, LoadingBlock } from "../components/ui";
import { useI18n } from "../i18n";
import { get, useAsync } from "../lib";
import { useSession } from "../session";
import { deadlineTime, usable, useEvents } from "../useEvents";
import { todo } from "../x/facts";
import { usePlan } from "../x/usePlan";

const T = {
  ru: { route: "Твой маршрут к", left: "дней до дедлайна", nodate: "даты на официальном сайте", gap: "Что проверить: каких навыков и опыта тебе не хватает", prep: "Подготовка", w: ["Разобрать требования и найти пробелы", "Сделать небольшой проект", "Написать черновик эссе", "Доработать по отзывам"], d: "Дни", late: "До дедлайна меньше недели. Готовься к следующему набору.", app: "Подача заявок", none: "Пока нет подходящей программы. Дополни профиль.", add: "Взять в план", open: "Открыть план", note: "Этапы типовые, свои задачи смотри в плане." },
  en: { route: "Your route to", left: "days to the deadline", nodate: "dates on the official site", gap: "To check: which skills and experience you are missing", prep: "Preparation", w: ["Read the requirements and find gaps", "Build a small project", "Draft the essay", "Improve using feedback"], d: "Days", late: "Less than a week left. Prepare for the next intake.", app: "Applications", none: "No matching program yet. Complete your profile.", add: "Add to plan", open: "Open plan", note: "These stages are typical. Your own tasks are in the plan." },
  uz: { route: "Yo‘ling:", left: "kun qoldi", nodate: "sanalar rasmiy saytda", gap: "Tekshir: qaysi ko‘nikma va tajriba yetishmaydi", prep: "Tayyorgarlik", w: ["Talablarni o‘qib, kamchiliklarni topish", "Kichik loyiha qilish", "Esse qoralamasini yozish", "Fikrlar asosida yaxshilash"], d: "Kunlar", late: "Bir haftadan kam qoldi. Keyingi qabulga tayyorlan.", app: "Ariza topshirish", none: "Mos dastur hali yo‘q. Profilni to‘ldir.", add: "Rejaga qo‘shish", open: "Rejani ochish", note: "Bosqichlar namunaviy. O‘z vazifalaring rejada." },
};

export function Home() {
  const { t, date, lang } = useI18n();
  const { profile } = useSession();
  const { list, all } = useEvents();
  const advice = useAsync(() => get<{ items: OpportunityListItem[] }>("/advice"), []);
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), []);
  const plan = usePlan();

  const failed = list.error ?? advice.error ?? apps.error;
  if (failed) return <ErrorNote error={failed} retry={() => (list.reload(), advice.reload(), apps.reload())} />;
  if (!list.data || !advice.data || !apps.data) return <LoadingBlock rows={6} />;

  const x = T[lang];
  const top = advice.data.items[0];
  const rows = all.filter((i) => i.fits && usable(i)).sort((a, b) => deadlineTime(a) - deadlineTime(b)).slice(0, 8);
  const left = top?.daysLeft;
  const span = left != null && left >= 0 && left < 30 ? left : 30;
  const added = top ? plan.inPlan(top) : false;

  return (
    <div className="w-home">
      <p>{t("u.hello")} {profile?.displayName}</p>
      {top ? (
        <>
          <h1>{x.route} {top.opportunity.name}</h1>
          <p><b>{left != null && left >= 0 ? `${left} ${x.left}` : x.nodate}</b>. {todo(top.opportunity, t, lang)}</p>
          <p>{x.gap}</p>
          <h2>{x.prep}</h2>
          {span < 7 ? <p>{x.late}</p> : (
            <ol className="w-route">
              {x.w.map((w, i) => (
                <li key={w}><span>{x.d} {Math.floor((i * span) / 4) + 1}–{Math.floor(((i + 1) * span) / 4)}</span>{w}</li>
              ))}
            </ol>
          )}
          <p>{x.note}</p>
          {added
            ? <Link to="/plan" className="x-btn">{x.open}</Link>
            : <button type="button" className="x-btn" disabled={plan.busy} onClick={() => void plan.add(top).then((a) => a && apps.reload())}>{x.add}</button>}
        </>
      ) : <h1><Link to="/profile">{x.none}</Link></h1>}
      <h2>{x.app}</h2>
      <ul className="w-ledger">
        {rows.map((i) => (
          <li key={i.opportunity.id}>
            <Link to={`/opportunities/${i.opportunity.id}`}>{i.opportunity.name}</Link>
            <span>{i.opportunity.cycle.deadline ? date(i.opportunity.cycle.deadline.slice(0, 10), { day: "numeric", month: "short" }) : x.nodate}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
