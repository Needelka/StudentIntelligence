import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ErrorNote, LoadingBlock, Spinner } from "../components/ui";
import { useI18n } from "../i18n";
import { useProfile } from "../session";
import { deadlineTime, forMe, usable, useEvents } from "../useEvents";
import { doWhat } from "../x/doWhat";
import { EvLogo, useFacts } from "../x/ev";
import { usePlan } from "../x/usePlan";

const L = {
  en: { hi: "Hi", h: "Your next step", mine: "In your plan", go: "Continue", fit: "Fits you", none: "Nothing fits yet", all: "All events" },
  ru: { hi: "Привет", h: "Твой следующий шаг", mine: "В твоём плане", go: "Продолжить", fit: "Тебе подходит", none: "Пока ничего не подходит", all: "Все события" },
  uz: { hi: "Salom", h: "Keyingi qadaming", mine: "Rejangda", go: "Davom etish", fit: "Senga mos", none: "Hozircha mos tadbir yo‘q", all: "Hamma tadbirlar" },
};

/** One thing to carry on with, then a short list of what fits. */
export function Home() {
  const { lang } = useI18n();
  const nav = useNavigate();
  const profile = useProfile();
  const { list, all } = useEvents();
  const plan = usePlan();
  const facts = useFacts();
  const [picking, setPicking] = useState("");
  const l = L[lang];

  if (list.error) return <ErrorNote error={list.error} retry={list.reload} />;
  if (!list.data) return <LoadingBlock rows={4} />;

  const checked = (i: (typeof all)[number]) => (i.opportunity.verification.status === "verified" || i.opportunity.verification.status === "partial" ? 0 : 1);
  const soon = Date.now() + 2 * 86_400_000;
  const mine = all.filter((i) => plan.inPlan(i)).sort((a, b) => deadlineTime(a) - deadlineTime(b));
  const strict = all.filter((i) => forMe(i) && deadlineTime(i) > soon);
  const fits = (strict.length ? strict : all.filter((i) => i.fits && usable(i)))
    .filter((i) => !plan.inPlan(i))
    .sort((a, b) => checked(a) - checked(b) || deadlineTime(a) - deadlineTime(b));

  const choose = async (i: (typeof all)[number]) => {
    setPicking(i.opportunity.id);
    if (await plan.add(i)) nav(`/steps/${i.opportunity.id}`);
  };
  const next = mine[0];
  const days = (i: (typeof all)[number]) => {
    const f = facts(i);
    return f.days == null ? null : (
      <span className={f.days <= 14 ? "hm-days hot" : "hm-days"}>
        {f.days} {f.l.days}
      </span>
    );
  };

  return (
    <div className="hm">
      <header>
        {profile.displayName && <p>{l.hi}, {profile.displayName}</p>}
        <h1>{next ? l.h : fits.length ? l.fit : l.none}</h1>
      </header>
      {next && (
        <section className="hm-next">
          <EvLogo item={next} />
          <div>
            <h2>{next.opportunity.name}</h2>
            <p>{doWhat(next.opportunity, lang)}</p>
            {days(next)}
          </div>
          <Link className="hm-go" to={`/steps/${next.opportunity.id}`}>{l.go}</Link>
        </section>
      )}
      {mine.length > 1 && (
        <section>
          <h3>{l.mine}</h3>
          <ul>
            {mine.slice(1, 4).map((i) => (
              <li key={i.opportunity.id}>
                <EvLogo item={i} />
                <Link to={`/steps/${i.opportunity.id}`}><b>{i.opportunity.name}</b></Link>
                {days(i)}
              </li>
            ))}
          </ul>
        </section>
      )}
      {fits.length > 0 && (
        <section>
          {next && <h3>{l.fit}</h3>}
          <ul>
            {fits.slice(0, 6).map((i) => {
              const f = facts(i);
              return (
                <li key={i.opportunity.id}>
                  <EvLogo item={i} />
                  <Link to={`/opportunities/${i.opportunity.id}`}>
                    <b>{i.opportunity.name}</b>
                    <small>{f.age} · {f.place}</small>
                  </Link>
                  {days(i)}
                  <button type="button" disabled={plan.busy} onClick={() => void choose(i)}>
                    {plan.busy && picking === i.opportunity.id ? <Spinner /> : f.l.pick}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <Link className="d-link" to="/opportunities">{l.all}</Link>
    </div>
  );
}
