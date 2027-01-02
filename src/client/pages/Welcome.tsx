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
import { Bento } from "../landing/Bento";
import { Demo } from "../landing/Demo";
import { SiteFooter } from "../components/SiteFooter";

const NODES: [number, number][] = [
  [20, 90],
  [260, 52],
  [500, 76],
  [740, 44],
  [980, 30],
];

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
            {[8, 9, 10, 11].map((g) => (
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

function Faq() {
  const { t } = useI18n();
  const [open, setOpen] = useState(-1);
  return (
    <section className="z-sec z-faq" id="faq">
      <div className="z-wrap z-faq-in">
        <h2>
          {t("z.f.h1")}
          <br />
          <b>{t("z.f.h2")}</b>
        </h2>
        <ul>
          {[1, 7, 4, 2, 3, 8, 9, 11, 12].map((q, i) => (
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
            {[["devpost", "Devpost"], ["codeforces", "Codeforces"], ["lichess", "Lichess"], ["chessdotcom", "Chess.com"], ["nasa", "NASA"]].map(([id, name]) => (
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
          <p id="ow-h">{{ en: "Our partner", ru: "Наш партнёр", uz: "Hamkorimiz" }[lang]}</p>
          <div>
            <span role="img" aria-label="Open Web Academy" />
          </div>
        </section>

      <Steps />
        <Bento />

        <Faq />

        <section className="z-wrap fin" id="check">
          <h2>{t("z.fin.h")}</h2>
          <p className="fin-sub">{t("z.fin.sub")}</p>
          <Lock />
        </section>

        <Partners />
      </main>

      <SiteFooter />
    </div>
  );
}
