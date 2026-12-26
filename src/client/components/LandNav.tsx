import { useEffect, useState } from "react";
<<<<<<< HEAD
import { Link } from "react-router-dom";
=======
import { Link, useNavigate } from "react-router-dom";
import { useSession } from "../session";
>>>>>>> 321ce1c77ad05757258fb48ebdc2b66e2f583a13
import { BrandMark } from "./ui";
import { useI18n } from "../i18n";
import { LangSwitch } from "./LangSwitch";

const STOPS = [
  ["how", "z.nav.how"],
  ["features", "z.nav.feat"],
  ["community", "z.nav.comm"],
  ["faq", "z.nav.faq"],
] as const;

const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function goTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: reduce() ? "auto" : "smooth", block: "start" });
}

/** Top bar: brand, three section links, language, Sign in, Get started. Below 900px the links move into a sheet. */
export function LandNav({ links = true }: { links?: boolean }) {
  const { t } = useI18n();
<<<<<<< HEAD
=======
  const { startDemo } = useSession();
  const nav = useNavigate();
  const demo = async () => {
    setOpen(false);
    try {
      await startDemo();
      nav("/");
    } catch {
      nav("/signin");
    }
  };
>>>>>>> 321ce1c77ad05757258fb48ebdc2b66e2f583a13
  const [active, setActive] = useState("");
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const on = () => {
      setSolid(window.scrollY > 8);
      if (!links) return;
      const mid = window.innerHeight * 0.4;
      let cur = "";
      let best = -Infinity;
      for (const [id] of STOPS) {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        if (top !== undefined && top <= mid && top > best) {
          best = top;
          cur = id;
        }
      }
      setActive(cur);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, [links]);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", k);
      document.body.style.overflow = "";
    };
  }, [open]);

  const jump = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    setOpen(false);
    document.body.style.overflow = "";
    goTo(id);
  };

  return (
    <header className={"sn" + (solid || open ? " solid" : "") + (open ? " open" : "")}>
      <div className="sn-in">
        <Link to="/" className="sn-brand" aria-label="StudentRise" onClick={() => setOpen(false)}>
          <BrandMark />
          <span>
            Student<i>Rise</i>
          </span>
        </Link>
        {links && (
          <nav className="sn-links" aria-label={t("s.nav.page")}>
            {STOPS.map(([id, k]) => (
              <a key={id} href={`#${id}`} className={active === id ? "on" : ""} aria-current={active === id ? "true" : undefined} onClick={jump(id)}>
                {t(k)}
              </a>
            ))}
          </nav>
        )}
        <div className="sn-act">
          <LangSwitch />
          <Link to="/signin" className="sn-login">
            {t("z.nav.login")}
          </Link>
          <Link to="/signup" className="btn z-go">
            {t("z.nav.start")}
          </Link>
          {links && (
            <button className="sn-burger" aria-label={t(open ? "s.nav.close" : "s.nav.menu")} aria-expanded={open} aria-controls="sn-sheet" onClick={() => setOpen(!open)}>
              <i />
              <i />
            </button>
          )}
        </div>
      </div>
      {links && (
        <div id="sn-sheet" className={"sn-sheet" + (open ? " open" : "")} hidden={!open}>
          <nav aria-label={t("s.nav.page")}>
            {STOPS.map(([id, k]) => (
              <a key={id} href={`#${id}`} onClick={jump(id)}>
                {t(k)}
              </a>
            ))}
            <Link to="/signin" onClick={() => setOpen(false)}>
              {t("z.nav.login")}
            </Link>
          </nav>
<<<<<<< HEAD
          <a className="btn btn-quiet" href="#tour" onClick={jump("tour")}>
            {t("z.cta2")}
          </a>
=======
          <button className="btn btn-quiet" onClick={demo}>
            {t("z.nav.demo")}
          </button>
>>>>>>> 321ce1c77ad05757258fb48ebdc2b66e2f583a13
          <Link to="/signup" className="btn btn-accent" onClick={() => setOpen(false)}>
            {t("z.nav.start")}
          </Link>
        </div>
      )}
    </header>
  );
}
