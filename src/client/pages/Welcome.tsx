import { useEffect, useMemo, useRef, useState, useContext } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { OpportunityListItem } from "../../shared/schema";
import { ErrorNote, Spinner } from "../components/ui";
import { Booted } from "../components/Boot";
import { LandNav, goTo } from "../components/LandNav";
import { useI18n } from "../i18n";
import { get, useAsync } from "../lib";
import { useSession } from "../session";
import { Logo } from "../x/brand";
import { HeroLines } from "../x/HeroLines";
import { useLine, useSeen } from "../landing/hooks";
import { Lock } from "../landing/Lock";
import { Demo } from "../landing/Demo";

const NODES: [number, number][] = [
  [20, 90],
  [260, 52],
  [500, 76],
  [740, 44],
  [980, 30],
];

/** Big tagline: every word goes from muted to full colour as it crosses a trigger line while scrolling. */
function Tagline() {
  const { t } = useI18n();
  const ref = useRef<HTMLElement>(null);
  const words = useMemo(() => [...t("z.tag.1").split(" "), "|", ...t("z.tag.2").split(" ")], [t]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const spans = Array.from(el.querySelectorAll<HTMLElement>("[data-w]"));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      spans.forEach((s) => s.classList.add("on"));
      return;
    }
    let raf = 0;
    const run = () => {
      raf = 0;
      const line = window.innerHeight * 0.68;
      spans.forEach((s) => s.classList.toggle("on", s.getBoundingClientRect().top < line));
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(run);
    };
    run();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [words]);
  return (
    <section className="z-tag" ref={ref} aria-label={t("z.tag.1")}>
      <p>
        {words.map((w, i) =>
          w === "|" ? (
            <br key={i} />
          ) : (
            <span key={i} data-w className={i > words.indexOf("|") ? "sub" : ""}>
              {w}{" "}
            </span>
          ),
        )}
      </p>
    </section>
  );
}

function Plus({ className = "" }: { className?: string }) {
  return <span className={"z-plus " + className} aria-hidden />;
}

/** Dashed lines in the blue of the mark, running into the product window. */
function Reveal({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const [ref, seen] = useSeen<HTMLDivElement>(0.15);
  return (
    <div ref={ref} className={className + (seen ? " in" : "")}>
      {children}
    </div>
  );
}


/** A dotted board with corner marks that holds the product cards of one step. */
function Board({ n }: { n: number }) {
  const { t } = useI18n();
  return (
    <div className="rh-cards">
      {n === 1 && (
        <div className="rh-card">
          <p className="rh-k">{t("z.d.profile")}</p>
          <h4>{t("z.s.1h")}</h4>
          <p className="rh-l">{t("z.d.grade")}</p>
          <div className="rh-chips">
            {[9, 10, 11, 12].map((g) => (
              <span key={g} className={g === 10 ? "on" : ""}>
                {g}
              </span>
            ))}
          </div>
          <p className="rh-l">{t("z.d.country")}</p>
          <div className="rh-input">{t("z.d.country.v")}</div>
          <p className="rh-l">{t("z.d.int")}</p>
          <div className="rh-chips">
            {[1, 2, 3, 4].map((x) => (
              <span key={x} className={x < 3 ? "on" : ""}>
                {t(`z.d.i${x}`)}
              </span>
            ))}
          </div>
          <div className="rh-btn">{t("z.rh.save")}</div>
        </div>
      )}
      {n === 2 && (
        <>
          <div className="rh-card">
            <p className="rh-h">{t("z.d.fit")}</p>
            {([["z.d.age", "met"], ["z.d.grade", "met"], ["z.d.country", "unknown"]] as const).map(([k, v]) => (
              <div key={k} className="rh-row">
                <span>{t(k)}</span>
                <em className={v}>{t(`crit.${v}`)}</em>
              </div>
            ))}
          </div>
          <div className="rh-card">
            {[1, 2, 3].map((k) => (
              <div key={k} className="rh-item">
                <i className={"c" + k} />
                <p>
                  <b>{t(`z.g.kind${k}`)}</b>
                  <small>{t(`z.rh.v${k}`)}</small>
                </p>
              </div>
            ))}
          </div>
        </>
      )}
      {n === 3 && (
        <>
          <div className="rh-card">
            <p className="rh-h">{t("z.rh.plan")}</p>
            {[1, 2, 3].map((k) => (
              <div key={k} className="rh-item line">
                <i className={"c" + k} />
                <p>
                  <b>{t(`z.rh.t${k}`)}</b>
                  <small>{t(`z.rh.t${k}s`)}</small>
                </p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="rh-board">
      <i className="cn a" />
      <i className="cn b" />
      <i className="cn c" />
      <i className="cn d" />
      {children}
    </div>
  );
}

/** One worked example of the whole idea: who, what, what is missing, what to do for four weeks. */
function Chain() {
  const { t } = useI18n();
  return (
    <section className="ch z-wrap" aria-labelledby="ch-h">
      <h2 id="ch-h">{t("ch.h")}</h2>
      <p className="ch-sub">{t("ch.sub")}</p>
      <ol className="ch-row">
        {[1, 2, 3].map((n) => (
          <li key={n}>
            <span>{t(`ch.${n}k`)}</span>
            <b>{t(`ch.${n}h`)}</b>
            <p>{t(`ch.${n}p`)}</p>
          </li>
        ))}
      </ol>
      <ol className="ch-weeks">
        {[1, 2, 3, 4].map((n) => (
          <li key={n}>
            <span>{t("ch.week", { n })}</span>
            <p>{t(`ch.w${n}`)}</p>
          </li>
        ))}
      </ol>
      <div className="ch-two">
        <p>
          <b>{t("x.part.prep")}</b>
          {t("ch.prep")}
        </p>
        <p>
          <b>{t("x.part.apply")}</b>
          {t("ch.apply")}
        </p>
      </div>
    </section>
  );
}

/** Who we want to work with. Names go here only after an organisation agrees. */
function Partners() {
  const { t } = useI18n();
  return (
    <section className="pt" aria-labelledby="pt-h">
      <div className="z-wrap">
        <p className="pt-h" id="pt-h">
          {t("z.pt.h")}
        </p>
        <ul>
          {[1, 2, 3, 4].map((n) => (
            <li key={n}>{t(`z.pt.${n}`)}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Steps() {
  const { t } = useI18n();
  const [active, setActive] = useState(0);
  const blocks = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
        }),
      { rootMargin: "-45% 0px -45% 0px" },
    );
    blocks.current.forEach((b) => b && io.observe(b));
    return () => io.disconnect();
  }, []);
  const lineRef = useLine<HTMLDivElement>();
  const jump = (i: number) => blocks.current[i]?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });

  return (
    <section className="z-sec rh" id="how">
      <div className="z-wrap">
        <header className="rh-head">
          <h2>
            <b>{t("z.s.h1").replace(/\.$/, "")}</b> {t("z.rh.h1")}
            <br />
            {t("z.s.h2")}
          </h2>
          <p>{t("z.rh.sub")}</p>
        </header>
        <div className="rh-grid">
          <nav className="rh-tabs">
            {[1, 2, 3].map((n, i) => (
              <button key={n} className={active === i ? "on" : ""} onClick={() => jump(i)}>
                {t(`z.s.t${n}`)}
              </button>
            ))}
          </nav>
          <div className="rh-blocks" ref={lineRef}>
            {[1, 2, 3].map((n, i) => (
              <div key={n} className={"rh-blk" + (active === i ? " on" : "")} data-i={i} ref={(el) => { blocks.current[i] = el; }}>
                <span className="rh-n">{n}/3</span>
                <h3>{t(`z.s.${n}h`)}</h3>
                <p>{t(`z.s.${n}b`)}</p>
                <p className="rh-note">{t(`z.rh.n${n}`)}</p>
                {n === 3 && (
                  <Link to="/signup" className="btn z-go">
                    {t("z.nav.start")}
                  </Link>
                )}
                <Frame>
                  <Board n={n} />
                </Frame>
              </div>
            ))}
          </div>
          <div className="rh-side" aria-hidden>
            <Frame>
              {[1, 2, 3].map((n, i) => (
                <div key={n} className={"rh-layer" + (active === i ? " on" : "")}>
                  <Board n={n} />
                </div>
              ))}
            </Frame>
          </div>
        </div>
      </div>
    </section>
  );
}

/** The three rules a student is checked against, with no programme attached. */
function Criteria() {
  const { t } = useI18n();
  return (
    <>
      {([["z.d.age", "met"], ["z.d.grade", "met"], ["z.d.country", "unknown"]] as const).map(([k, v]) => (
        <div key={k} className="dm-crit show">
          <span>{t(k)}</span>
          <em className={"c-" + v}>{t(`crit.${v}`)}</em>
        </div>
      ))}
    </>
  );
}

/** A page, its link and a check mark: thin lines only, so it stays in the background. */
function SourceArt() {
  return (
    <svg className="z-art" viewBox="0 0 320 180" aria-hidden>
      <g fill="none" stroke="#fff" strokeOpacity="0.16" strokeWidth="1.2">
        <rect x="62" y="22" width="150" height="150" rx="10" />
        <path d="M80 48h70M80 66h112M80 80h96M80 94h108M80 116h60" />
      </g>
      <path d="M80 138h84" fill="none" stroke="#5b8dff" strokeOpacity="0.75" strokeWidth="1.4" />
      <path d="M164 138C200 138 196 96 226 92" fill="none" stroke="#5b8dff" strokeOpacity="0.5" strokeWidth="1.2" strokeDasharray="4 5" />
      <g fill="#0b0b0f" stroke="#f5b84a" strokeOpacity="0.7" strokeWidth="1.3">
        <circle cx="246" cy="86" r="24" />
        <path d="m236 86 7 7 13-14" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

/** Steps that rise as entries are logged; the last one is still empty. */
function GrowthArt() {
  return (
    <svg className="z-art" viewBox="0 0 320 180" aria-hidden>
      <path d="M36 160h250" stroke="#fff" strokeOpacity="0.14" strokeWidth="1.2" />
      <g fill="#5b8dff" fillOpacity="0.07" stroke="#5b8dff" strokeOpacity="0.45" strokeWidth="1.2">
        <rect x="52" y="124" width="40" height="36" rx="6" />
        <rect x="108" y="98" width="40" height="62" rx="6" />
        <rect x="164" y="76" width="40" height="84" rx="6" />
      </g>
      <rect x="220" y="46" width="40" height="114" rx="6" fill="none" stroke="#f5b84a" strokeOpacity="0.55" strokeWidth="1.2" strokeDasharray="4 5" />
      <path d="M72 108 128 82 184 60 240 30" fill="none" stroke="#fff" strokeOpacity="0.3" strokeWidth="1.2" />
      <circle cx="240" cy="30" r="4" fill="#f5b84a" />
    </svg>
  );
}

function Features() {
  const { t } = useI18n();
  return (
    <section className="z-sec z-feat" id="features">
      <div className="z-wrap">
        <div className="z-head z-head2">
          <h2>{t("z.b.h")}</h2>
        </div>
        <div className="z-bento">
          <Reveal className="z-bx wide dark">
            <h3>{t("z.b1h")}</h3>
            <div className="z-mini">
              {[1, 2, 3].map((n) => (
                <div key={n}>
                  <b>{t(`z.g.kind${n}`)}</b>
                  <em className="z-by">{t(`z.g.by${n}`)}</em>
                </div>
              ))}
            </div>
          </Reveal>
          <Reveal className="z-bx">
            <h3>{t("z.b2h")}</h3>
            <div className="z-mini light">
              <Criteria />
            </div>
          </Reveal>
          <Reveal className="z-bx">
            <h3>{t("z.b3h")}</h3>
            <SourceArt />
            <p className="z-say">{t("z.g.src")}</p>
          </Reveal>
          <Reveal className="z-bx dark">
            <h3>{t("z.b4h")}</h3>
            <div className="z-chat">
              <p className="q">{t("z.v.q")}</p>
              <div className="a">
                <p>{t("z.v.a")}</p>
                <p>
                  <b>{t("z.g.a1")}</b>
                  <small>{t("z.g.a1s")}</small>
                </p>
                <p>
                  <b>{t("z.g.a2")}</b>
                  <small>{t("z.g.a2s")}</small>
                </p>
              </div>
              <span className="in">{t("z.v.ask")}</span>
            </div>
          </Reveal>
          <Reveal className="z-bx">
            <h3>{t("z.b5h")}</h3>
            <GrowthArt />
            <p className="z-say">{t("z.g.grow")}</p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function Faq() {
  const { t } = useI18n();
  const [open, setOpen] = useState(0);
  return (
    <section className="z-sec z-faq" id="faq">
      <div className="z-wrap z-faq-in">
        <h2>
          {t("z.f.h1")}
          <br />
          <b>{t("z.f.h2")}</b>
        </h2>
        <ul>
          {[1, 2, 3, 7].map((q, i) => (
            <li key={q} className={open === i ? "open" : ""}>
              <button aria-expanded={open === i} aria-controls={`fa-${q}`} onClick={() => setOpen(open === i ? -1 : i)}>
                <span>{t(`z.f.q${q}`)}</span>
                <i aria-hidden />
              </button>
              <div className="z-ans" id={`fa-${q}`} role="region">
                <p>{t(`z.f.a${q}`)}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Welcome() {
  const { t, lang } = useI18n();
  const all = useAsync(() => get<{ items: OpportunityListItem[] }>("/opportunities?status=all"), []);
  const started = useContext(Booted);

  return (
    <div className={"sl zl" + (started ? " go" : "")}>
      <LandNav />
      <main>
        <section className="hx" id="top">
          <HeroLines target="#tour" />
          <div className="hr">
            <p className="g-pill"><span className="g-av">{["lichess", "devpost", "codeforces", "python", "nasa"].map((id) => <i key={id}><Logo id={id} size={20} /></i>)}</span> <span>{t("hr.pill")}</span></p>
            <h1>
              <span style={{ display: "block" }}>{t("z.h1a")}</span><span className="b" style={{ display: "block" }}>{t("z.h1m")}</span><span className="b" style={{ display: "block" }}>{t("z.h1b")}</span>
            </h1>
            <p className="g-sub">{t("z.sub")}</p>
            <div className="hr-cta">
              <Link to="/signup" className="hr-main">
                {t("z.cta")} <i aria-hidden>→</i>
              </Link>
              <a href="#tour" className="g-ghost">{t("g.how")}</a>
            </div>
            <p className="g-note">{t("g.note")}</p>
          </div>
          <div className="hx-win" id="tour">
            <div className="hx-card z-demo">
              <Demo />
            </div>
          </div>
          <ul className="hr-logos" aria-label={t("hr.pill")}>
            {[["devpost", "Devpost"], ["codeforces", "Codeforces"], ["lichess", "Lichess"], ["chessdotcom", "Chess.com"], ["nasa", "NASA"], ["html5", "HTML"], ["css", "CSS"], ["python", "Python"], ["javascript", "JavaScript"]].map(([id, name]) => (
              <li key={id}>
                <i>
                  <Logo id={id!} size={30} />
                </i>
                {name}
              </li>
            ))}
          </ul>
        </section>

        <section className="ow" aria-labelledby="ow-h">
          <p id="ow-h">{{ en: "Trusted by", ru: "Нам доверяют", uz: "Bizga ishonishadi" }[lang]}</p>
          <div>
            <span role="img" aria-label="Open Web Academy" />
          </div>
        </section>

        <Chain />
        <Partners />
      <Steps />
        <Tagline />
        <Features />

        <Faq />

        <section className="z-wrap fin" id="check">
          <h2>{t("z.fin.h")}</h2>
          <p className="fin-sub">{t("z.fin.sub")}</p>
          <Lock records={(all.data?.items ?? []).filter((i) => !i.opportunity.linkDown && i.eligibility.availability !== "closed" && (i.opportunity.verification.status === "verified" || i.opportunity.verification.status === "partial"))} />
          <p className="fin-after">{t("z.fin.after")}</p>
          <Link to="/signup" className="btn z-go btn-lg">
            {t("z.cta")}
          </Link>
        </section>
      </main>

      <footer className="z-foot">
        <nav aria-label={t("x.aria.foot")}>
          <a href="#how" onClick={(e) => (e.preventDefault(), goTo("how"))}>
            {t("z.nav.how")}
          </a>
          <a href="#features" onClick={(e) => (e.preventDefault(), goTo("features"))}>
            {t("z.nav.feat")}
          </a>
          <a href="#faq" onClick={(e) => (e.preventDefault(), goTo("faq"))}>
            {t("z.nav.faq")}
          </a>
          <Link to="/signin">{t("z.nav.login")}</Link>
          <Link to="/signup">{t("z.nav.start")}</Link>
          <Link to="/privacy">{t("x.privacy")}</Link>
        </nav>
        <p className="z-copy">{t("z.foot.copy")}</p>
        <div className="z-fog" aria-hidden>
          <span className="a">{t("z.foot.s")}</span>
          <span className="b">{t("z.foot.i")}</span>
        </div>
      </footer>
    </div>
  );
}
