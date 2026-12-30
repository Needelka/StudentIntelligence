import { useState } from "react";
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
  en: { road: "Next 30 days", quiet: "No published deadlines or dated tasks in the next 30 days.", next: "Next step", tasks: "Open tasks", progress: "Plan progress", gaps: "Skills to build", advice: "General advice, not an official requirement.", none: "No tasks yet. Add a programme to your plan to get dated tasks.", why: "Part of your plan for", open: "Open plan", view: "Check requirements" },
  ru: { road: "Ближайшие 30 дней", quiet: "В ближайшие 30 дней нет опубликованных дедлайнов и задач со сроком.", next: "Следующий шаг", tasks: "Открытые задачи", progress: "Прогресс плана", gaps: "Навыки, которые стоит развить", advice: "Общий совет, а не официальное требование.", none: "Задач пока нет. Добавь программу в план, и появятся задачи со сроками.", why: "Часть твоего плана по программе", open: "Открыть план", view: "Проверить требования" },
  uz: { road: "Keyingi 30 kun", quiet: "Keyingi 30 kunda e\u2019lon qilingan muddat yoki sanali vazifa yo\u2018q.", next: "Keyingi qadam", tasks: "Ochiq vazifalar", progress: "Reja bajarilishi", gaps: "Rivojlantirish kerak bo‘lgan ko‘nikmalar", advice: "Umumiy maslahat, rasmiy talab emas.", none: "Hozircha vazifa yo‘q. Rejaga dastur qo‘shsang, muddatli vazifalar paydo bo‘ladi.", why: "Quyidagi dastur rejangdan", open: "Rejani ochish", view: "Talablarni tekshirish" },
};

export function Home() {
  const { t, date, lang } = useI18n();
  const { profile } = useSession();
  const { list, all } = useEvents();
  const advice = useAsync(() => get<{ items: OpportunityListItem[] }>("/advice"), []);
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), []);
  const [pick, setPick] = useState("");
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

  const sel = listed.find((x) => x.opportunity.id === pick) ?? listed[0];
  const inDays = (d: string) => Math.ceil((new Date(d.slice(0, 10)).getTime() - Date.now()) / 86_400_000);
  const marks = [
    ...open.flatMap((x) => (x.due ? [{ key: `t${x.opp}${x.id}`, d: x.due, label: x.title, to: "/plan" }] : [])),
    ...fits.flatMap((x) => (x.opportunity.cycle.deadline ? [{ key: x.opportunity.id, d: x.opportunity.cycle.deadline, label: x.opportunity.name, to: `/opportunities/${x.opportunity.id}` }] : [])),
  ].filter((m) => inDays(m.d) >= 0 && inDays(m.d) <= 30).sort((a, b) => a.d.localeCompare(b.d)).slice(0, 6);

  return (
    <div className="nx-dash">
      <section className="nx-next">
        <div>
          <small>{l.next}{profile?.displayName ? ` · ${profile.displayName}` : ""}</small>
          <h1>{next ? next.title : top ? top.opportunity.name : t("u.none")}</h1>
          <p>{next ? `${l.why} «${nameOf(next.opp)}»` : top ? todo(top.opportunity, t, lang) : ""}</p>
          <Link className="nx-btn" to={next ? "/plan" : top ? `/opportunities/${top.opportunity.id}` : "/opportunities"}>{next ? l.open : top ? l.view : t("sr.allTab")}</Link>
        </div>
        {tasks.length > 0 && <div className="nx-count">
          <b>{tasks.length - open.length}/{tasks.length}</b>
          <span>{l.progress}</span>
        </div>}
      </section>

      <section className="nx-road">
        <h2>{l.road}</h2>
        {marks.length ? (
          <ol>{marks.map((m) => (
            <li key={m.key}><Link to={m.to}><b>{short(m.d)}</b><span>{m.label}</span></Link></li>
          ))}</ol>
        ) : <p>{l.quiet}</p>}
      </section>

      <section className="nx-work">
        <div className="nx-pick">
          <h2>{t("x.forYou")}</h2>
          {listed.map((i) => (
            <button key={i.opportunity.id} type="button" aria-pressed={sel === i} onClick={() => setPick(i.opportunity.id)}>
              <b>{i.opportunity.name}</b>
              <small>{i.opportunity.cycle.deadline ? short(i.opportunity.cycle.deadline) : t("sr.datesOnSite")}</small>
            </button>
          ))}
          {!listed.length && <p>{t("u.none")}</p>}
        </div>
        {sel && (
          <article className="nx-view">
            <em data-v={sel.eligibility.verdict}>{t(`verdict.${sel.eligibility.verdict}`)}</em>
            <h2>{sel.opportunity.name}</h2>
            <p>{sel.opportunity.summary[lang]}</p>
            {sel.eligibility.criteria.map((c) => (
              <div key={c.id} className="nx-crit" data-s={c.status}><b>{c.label}</b><span>{c.detail}</span></div>
            ))}
            {!!gaps.length && sel.opportunity.id === top?.opportunity.id && <p>{l.gaps}: {gaps.join(", ")}. {l.advice}</p>}
            <Link className="nx-btn" to={`/opportunities/${sel.opportunity.id}`}>{l.view}</Link>
          </article>
        )}
      </section>
    </div>
  );
}
