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
import { How } from "../landing/How";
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
                <div>
                  <p>{t(`z.f.a${q}`)}</p>
                </div>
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
          <div className="hx-orbs" aria-hidden>
            <i />
            <i />
          </div>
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

        </section>


        <section className="ow" aria-labelledby="ow-h">
          <p id="ow-h">{{ en: "Our partner", ru: "Наш партнёр", uz: "Hamkorimiz" }[lang]}</p>
          <div>
            <span role="img" aria-label="Open Web Academy" />
          </div>
        </section>

        <How />

        <Faq />



        <Partners />
      </main>

      <SiteFooter />
    </div>
  );
}
