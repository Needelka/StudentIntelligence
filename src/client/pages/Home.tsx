import { Link, useNavigate } from "react-router-dom";
import type { ApplicationRecord, OpportunityListItem } from "../../shared/schema";
import { ErrorNote, LoadingBlock } from "../components/ui";
import { useI18n } from "../i18n";
import { cx, get, useAsync } from "../lib";
import { useSession } from "../session";
import { deadlineTime, dueIn, forMe, regular, SOON_DAYS, usable, useEvents } from "../useEvents";
import { activityOf } from "../../shared/activity";
import { gapsOf } from "../../shared/prep";
import { optionLabel, SKILL_OPTIONS } from "../../shared/options";
import { Mark } from "../x/brand";
import { prizeOf, todo } from "../x/facts";
import { usePlan } from "../x/usePlan";
import { NextStep } from "../x/NextStep";

export function Home() {
  const { t, date, lang } = useI18n();
  const { profile } = useSession();
  const nav = useNavigate();
  const { list, all } = useEvents();
  const advice = useAsync(() => get<{ items: OpportunityListItem[] }>("/advice"), []);
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), []);
  const plan = usePlan();

  const failed = list.error ?? advice.error ?? apps.error;
  if (failed) return <ErrorNote error={failed} retry={() => (list.reload(), advice.reload(), apps.reload())} />;
  if (!list.data || !advice.data || !apps.data) return <LoadingBlock rows={6} />;

  const mine = apps.data.applications;
  const fits = all.filter(forMe);
  const total = all.filter((i) => usable(i) && !regular(i)).length;
  const dated = fits.filter((i) => i.daysLeft != null && i.daysLeft >= 0).sort((a, b) => deadlineTime(a) - deadlineTime(b));
  const steps = mine.reduce((n, a) => n + a.tasks.filter((x) => x.done).length, 0);
  const sent = mine.filter((a) => ["submitted", "interview", "accepted"].includes(a.status)).length;
  const goals = [
    ["u.g1", mine.length, 3, "/advice"],
    ["u.g2", steps, 5, "/plan"],
    ["u.g3", sent, 1, "/plan"],
  ] as const;
  const level = goals.filter(([, have, need]) => have >= need).length;
  const top = advice.data.items.find((i) => !regular(i));
  const skillName = (id: string) => {
    const o = SKILL_OPTIONS.find((x) => x[0] === id);
    return o ? optionLabel(o, lang) : id;
  };
  const gaps = top ? gapsOf(activityOf(top.opportunity), profile?.skills ?? []).map(skillName) : [];
  // no published dates among the matches: show the matches themselves rather than an empty block
  const listed = (dated.length ? dated : fits.filter((i) => i.opportunity.id !== top?.opportunity.id)).slice(0, 4);
  const day = (i: OpportunityListItem) => (i.opportunity.cycle.deadline ? date(i.opportunity.cycle.deadline.slice(0, 10), { day: "numeric", month: "short" }) : t("sr.datesOnSite"));

  return (
    <div className="x-home">
      <h1 className="x-hello">
        {profile?.displayName ? <>{t("u.hello")} <span>{profile.displayName}</span></> : t("u.hello").replace(/[,،]\s*$/, "")}
      </h1>

      <NextStep apps={mine} items={all} top={top} reload={apps.reload} add={async (i) => void (await plan.add(i).then((a) => a && apps.reload()))} busy={plan.busy} />

      {!profile?.skills.length && !profile?.currentProjects && (
        <Link to="/ustoz" className="x-card x-tell">
          <b>{t("x.tell")}</b>
          <span>→</span>
        </Link>
      )}

      <aside className="x-card x-level">
        <div className="x-ring" style={{ ["--p" as string]: `${(level / goals.length) * 100}%` }}>
          <b>{level + 1}</b>
        </div>
        <p>{t(`u.l${level + 1}`)}</p>
        <ul>
          {goals.map(([k, have, need, to]) => (
            <li key={k}>
              <Link to={to} style={{ ["--p" as string]: `${Math.min(100, (have / need) * 100)}%` }}>
                <span>{t(k)}</span>
                <em>
                  {Math.min(have, need)}/{need}
                </em>
              </Link>
            </li>
          ))}
        </ul>
      </aside>

      <div className="x-stats">
        {(
          [
            [t("u.s1", { total }), fits.length, "/opportunities?match=me"],
            [t("u.s2", { n: SOON_DAYS }), dated.filter((i) => dueIn(i, SOON_DAYS)).length, `/opportunities?tab=soon&match=me&days=${SOON_DAYS}`],
            [t("u.s3"), mine.length, "/plan"],
          ] as const
        ).map(([k, n, to]) => (
          <Link key={k} to={to} className="x-card">
            <span>{k}</span>
            <b>{n}</b>
          </Link>
        ))}
      </div>

      <section className="x-banner">
        {top ? (
          <>
            <Mark item={top} />
            <p className="x-kicker">{t("u.advice")}</p>
            <h2>{top.opportunity.name}</h2>
            <p className="x-do">{todo(top.opportunity, t, lang)}</p>
            {!!gaps.length && <p className="x-gap">{t("x.gap", { v: gaps.join(", ") })}</p>}
            <p className="x-meta">
              {prizeOf(top, lang) && <b>{t("u.prize", { v: prizeOf(top, lang)! })}</b>}
              <span>
                {t("iv2.deadline")}: {day(top)}
              </span>
            </p>
            <div className="x-acts">
              <button type="button" className={cx("x-btn", plan.inPlan(top) && "done")} disabled={plan.busy} onClick={() => (plan.inPlan(top) ? nav("/plan") : void plan.add(top).then((a) => a && apps.reload()))}>
                {t(plan.inPlan(top) ? "sr.mine" : "u.accept")}
              </button>
              <Link to="/advice" className="x-ghost">
                {t("u.more")}
              </Link>
            </div>
          </>
        ) : (
          <>
            <h2>{t("u.none")}</h2>
            <div className="x-acts">
              <Link to="/opportunities" className="x-btn">
                {t("sr.allTab")}
              </Link>
            </div>
          </>
        )}
      </section>

      <section className="x-card x-next">
        <h2>{dated.length ? t("u.next3") : t("x.forYou")}</h2>
        <ul>
          {listed.map((i) => (
            <li key={i.opportunity.id}>
              <Mark item={i} />
              <Link to={`/opportunities/${i.opportunity.id}`}>
                <b>{i.opportunity.name}</b>
                <small>{todo(i.opportunity, t, lang)}</small>
              </Link>
              <span className="x-prize">{prizeOf(i, lang) ?? ""}</span>
              <time>{day(i)}</time>
            </li>
          ))}
        </ul>
        {!listed.length && <p className="x-none">{t("u.none")}</p>}
      </section>
    </div>
  );
}
