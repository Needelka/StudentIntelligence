import { Link } from "react-router-dom";
import type { ApplicationRecord, OpportunityListItem } from "../../shared/schema";
import { ErrorNote, LoadingBlock } from "../components/ui";
import { useI18n } from "../i18n";
import { get, useAsync } from "../lib";
import { useSession } from "../session";
import { deadlineTime, dueIn, forMe, regular, SOON_DAYS, usable, useEvents } from "../useEvents";
import { activityOf } from "../../shared/activity";
import { gapsOf } from "../../shared/prep";
import { optionLabel, SKILL_OPTIONS } from "../../shared/options";
import { todo } from "../x/facts";
import { usePlan } from "../x/usePlan";

const L = {
  en: { next: "Next step", tasks: "Open tasks", progress: "Plan progress", gaps: "Skills to build", advice: "General advice, not an official requirement.", none: "No tasks yet. Add a programme to your plan to get dated tasks.", why: "Part of your plan for", open: "Open plan", view: "Check requirements" },
  ru: { next: "Следующий шаг", tasks: "Открытые задачи", progress: "Прогресс плана", gaps: "Навыки, которые стоит развить", advice: "Общий совет, а не официальное требование.", none: "Задач пока нет. Добавь программу в план, и появятся задачи со сроками.", why: "Часть твоего плана по программе", open: "Открыть план", view: "Проверить требования" },
  uz: { next: "Keyingi qadam", tasks: "Ochiq vazifalar", progress: "Reja bajarilishi", gaps: "Rivojlantirish kerak bo‘lgan ko‘nikmalar", advice: "Umumiy maslahat, rasmiy talab emas.", none: "Hozircha vazifa yo‘q. Rejaga dastur qo‘shsang, muddatli vazifalar paydo bo‘ladi.", why: "Quyidagi dastur rejangdan", open: "Rejani ochish", view: "Talablarni tekshirish" },
};

export function Home() {
  const { t, date, lang } = useI18n();
  const { profile } = useSession();
  const { list, all } = useEvents();
  const advice = useAsync(() => get<{ items: OpportunityListItem[] }>("/advice"), []);
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), []);
  const failed = list.error ?? advice.error ?? apps.error;
  if (failed) return <ErrorNote error={failed} retry={() => (list.reload(), advice.reload(), apps.reload())} />;
  if (!list.data || !advice.data || !apps.data) return <LoadingBlock rows={6} />;

  const l = L[lang];
  const short = (d: string) => date(d.slice(0, 10), { day: "numeric", month: "short" });
  const mine = apps.data.applications;
  const nameOf = (id: string) => all.find((i) => i.opportunity.id === id)?.opportunity.name ?? "";
  const tasks = mine.flatMap((a) => a.tasks.map((x) => ({ ...x, opp: a.opportunityId })));
  const open = tasks.filter((x) => !x.done).sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999"));
  const next = open[0];
  const top = advice.data.items.find((i) => !regular(i));
  const fits = all.filter(forMe);
  const soon = fits.filter((i) => dueIn(i, SOON_DAYS)).sort((a, b) => deadlineTime(a) - deadlineTime(b));
  const listed = (soon.length ? soon : fits).slice(0, 5);
  const skill = (id: string) => { const o = SKILL_OPTIONS.find((x) => x[0] === id); return o ? optionLabel(o, lang) : id; };
  const gaps = top ? gapsOf(activityOf(top.opportunity), profile?.skills ?? []).map(skill) : [];

  return (
    <div className="nx-dash">
      <h1>{t("u.hello").replace(/[,]\s*$/, "")}{profile?.displayName ? `, ${profile.displayName}` : ""}</h1>

      <section className="nx-panel nx-next">
        <small>{l.next}</small>
        {next ? (
          <>
            <h2>{next.title}</h2>
            <p>{l.why} «{nameOf(next.opp)}»{next.due ? ` · ${short(next.due)}` : ""}</p>
            <Link to="/plan" className="nx-btn">{l.open}</Link>
          </>
        ) : top ? (
          <>
            <h2>{top.opportunity.name}</h2>
            <p>{todo(top.opportunity, t, lang)}</p>
            <Link to={`/opportunities/${top.opportunity.id}`} className="nx-btn">{l.view}</Link>
          </>
        ) : (
          <>
            <h2>{t("u.none")}</h2>
            <Link to="/opportunities" className="nx-btn">{t("sr.allTab")}</Link>
          </>
        )}
      </section>

      <section className="nx-panel nx-events">
        <h2>{soon.length ? t("u.s2", { n: SOON_DAYS }) : t("x.forYou")}</h2>
        {listed.map((i) => (
          <Link key={i.opportunity.id} to={`/opportunities/${i.opportunity.id}`} className="nx-row">
            <span><b>{i.opportunity.name}</b><small>{i.opportunity.organization}</small></span>
            <em data-v={i.eligibility.verdict}>{t(`verdict.${i.eligibility.verdict}`)}</em>
            <time>{i.opportunity.cycle.deadline ? short(i.opportunity.cycle.deadline) : t("sr.datesOnSite")}</time>
          </Link>
        ))}
        {!listed.length && <p>{t("u.none")}</p>}
      </section>

      <div className="nx-col">
        <section className="nx-panel">
          <h2>{l.tasks}</h2>
          {tasks.length > 0 && (
            <label className="nx-progress">{l.progress}: {tasks.length - open.length}/{tasks.length}<progress value={tasks.length - open.length} max={tasks.length} /></label>
          )}
          {open.slice(0, 4).map((x) => (
            <Link key={`${x.opp}-${x.id}`} to="/plan" className="nx-row"><span>{x.title}</span><time>{x.due ? short(x.due) : ""}</time></Link>
          ))}
          {!tasks.length && <p>{l.none}</p>}
        </section>
        {!!gaps.length && (
          <section className="nx-panel">
            <h2>{l.gaps}</h2>
            <ul>{gaps.map((g) => <li key={g}>{g}</li>)}</ul>
            <p>{l.advice}</p>
          </section>
        )}
      </div>
    </div>
  );
}
