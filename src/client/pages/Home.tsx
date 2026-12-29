import { Path } from "../x/Path";
import { Link, useNavigate } from "react-router-dom";
import type { ApplicationRecord, OpportunityListItem } from "../../shared/schema";
import { ErrorNote, LoadingBlock } from "../components/ui";
import { useI18n } from "../i18n";
import { cx, get, useAsync } from "../lib";
import { useSession } from "../session";
import { deadlineTime, usable, useEvents } from "../useEvents";
import { Mark } from "../x/brand";
import { prizeOf, todo } from "../x/facts";
import { usePlan } from "../x/usePlan";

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
  const fits = all.filter((i) => i.fits && usable(i));
  const dated = fits.filter((i) => i.daysLeft != null && i.daysLeft >= 0).sort((a, b) => deadlineTime(a) - deadlineTime(b));
  const steps = mine.reduce((n, a) => n + a.tasks.filter((x) => x.done).length, 0);
  const sent = mine.filter((a) => ["submitted", "interview", "accepted"].includes(a.status)).length;
  const goals = [
    ["u.g1", mine.length, 3, "/advice"],
    ["u.g2", steps, 5, "/plan"],
    ["u.g3", sent, 1, "/plan"],
  ] as const;
  const level = goals.filter(([, have, need]) => have >= need).length;
  const top = advice.data.items[0];
  // no published dates among the matches: show the matches themselves rather than an empty block
  const listed = (dated.length ? dated : fits.filter((i) => i.opportunity.id !== top?.opportunity.id)).slice(0, 4);
  const day = (i: OpportunityListItem) => (i.opportunity.cycle.deadline ? date(i.opportunity.cycle.deadline.slice(0, 10), { day: "numeric", month: "short" }) : t("sr.datesOnSite"));

  return (
    <div className="x-home">
      <h1 className="x-hello">
        {t("u.hello")} <span>{profile?.displayName}</span>
      </h1>

      <Path name={top?.opportunity.name} daysLeft={top?.daysLeft} />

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
            ["u.s1", fits.length, "/opportunities?match=1"],
            ["u.s2", dated.filter((i) => i.daysLeft! <= 7).length, "/opportunities?tab=soon&days=7&match=1"],
            ["u.s3", mine.length, "/plan"],
          ] as const
        ).map(([k, n, to]) => (
          <Link key={k} to={to} className="x-card">
            <span>{t(k)}</span>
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
        <h2>{t(dated.length ? "u.next3" : "u.s1")}</h2>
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
