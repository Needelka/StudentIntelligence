import { doWhat, howTo } from "../x/doWhat";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ErrorNote, LoadingBlock, Spinner } from "../components/ui";
import { useI18n } from "../i18n";
import { useProfile } from "../session";
import { deadlineTime, forMe, usable, useEvents } from "../useEvents";
import { EvLogo, useFacts } from "../x/ev";
import { usePlan } from "../x/usePlan";

const L = {
  en: { hi: "Hi", h: "Choose one", none: "Nothing fits yet", all: "All events", prev: "Previous", next: "Next" },
  ru: { hi: "Привет", h: "Выбери одно", none: "Пока ничего не подходит", all: "Все события", prev: "Назад", next: "Дальше" },
  uz: { hi: "Salom", h: "Bittasini tanla", none: "Hozircha mos tadbir yo‘q", all: "Hamma tadbirlar", prev: "Oldingi", next: "Keyingi" },
};

export function Home() {
  const { lang } = useI18n();
  const nav = useNavigate();
  const profile = useProfile();
  const { list, all } = useEvents();
  const plan = usePlan();
  const facts = useFacts();
  const [at, setAt] = useState(0);
  const from = useRef<number | null>(null);
  const l = L[lang];
  // what can be done from home comes first, then by deadline
  const far = (i: (typeof all)[number]) => (i.opportunity.format === "online" ? 0 : 1);
  // hand-checked first; nothing that closes before a beginner could get ready
  const checked = (i: (typeof all)[number]) => (i.opportunity.verification.status === "verified" || i.opportunity.verification.status === "partial" ? 0 : 1);
  const soon = Date.now() + 2 * 86_400_000;
  const strict = all.filter((i) => forMe(i) && deadlineTime(i) > soon);
  // never an empty home while something fits: fall back to everything that fits
  const items = (strict.length ? strict : all.filter((i) => i.fits && usable(i))).sort((a, b) => checked(a) - checked(b) || far(a) - far(b) || deadlineTime(a) - deadlineTime(b));
  const n = items.length;
  const go = useCallback((d: number) => setAt((v) => Math.max(0, Math.min(n - 1, v + d))), [n]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [go]);

  if (list.error) return <ErrorNote error={list.error} retry={list.reload} />;
  if (!list.data) return <LoadingBlock rows={4} />;

  const choose = async (i: (typeof items)[number]) => {
    if (plan.inPlan(i) || (await plan.add(i))) nav(`/steps/${i.opportunity.id}`);
  };
  const up = (e: PointerEvent) => {
    if (from.current == null) return;
    const d = e.clientX - from.current;
    from.current = null;
    if (Math.abs(d) > 60) go(d < 0 ? 1 : -1);
  };

  return (
    <div className="d-home">
      <header>
        {profile.displayName && <p>{l.hi}, {profile.displayName}</p>}
        <h1>{n ? l.h : l.none}</h1>
      </header>
      {n > 0 && (
        <>
          <div className="d-deck" onPointerDown={(e) => (from.current = e.clientX)} onPointerUp={up}>
            {items.map((i, k) => {
              const d = k - at;
              if (Math.abs(d) > 2) return null;
              const f = facts(i);
              return (
                <article key={i.opportunity.id} className="d-card" style={{ "--d": d, "--a": Math.abs(d) } as CSSProperties} inert={d !== 0} aria-hidden={d !== 0}>
                  <div className="d-card-top">
                    <EvLogo item={i} />
                    {f.days != null && <span className={f.days <= 14 ? "d-days hot" : "d-days"}><b>{f.days}</b>{f.l.days}</span>}
                  </div>
                  <h2>{i.opportunity.name}</h2>
                  <p className="d-do">{doWhat(i.opportunity, lang)}</p>
                  <p className="d-how">{howTo(i.opportunity, lang)}</p>
                  <ul className="d-tags">
                    <li>{f.age}</li>
                    <li>{f.team}</li>
                    <li className={f.online ? "on" : ""}>{f.place}</li>
                    {i.opportunity.prize && <li className="prize">{i.opportunity.prize}</li>}
                  </ul>
                  <div className="d-actions">
                    <button type="button" className="d-btn main" disabled={plan.busy} onClick={() => void choose(i)}>{plan.busy && d === 0 ? <Spinner /> : plan.inPlan(i) ? f.l.picked : f.l.pick}</button>
                    <Link className="d-btn" to={`/opportunities/${i.opportunity.id}`}>{f.l.more}</Link>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="d-swap">
            <button type="button" onClick={() => go(-1)} disabled={at === 0} aria-label={l.prev}>←</button>
            <span><b>{at + 1}</b> / {n}</span>
            <button type="button" onClick={() => go(1)} disabled={at >= n - 1} aria-label={l.next}>→</button>
          </div>
        </>
      )}
      <Link className="d-link" to="/opportunities">{l.all}</Link>
    </div>
  );
}
