import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useI18n } from "../i18n";
import { LangSwitch } from "./LangSwitch";
import { BrandMark, Icon } from "./ui";
import { CommandPalette } from "./CommandPalette";
import { Avatar } from "./Avatar";
import { Lines } from "../x/Lines";

const NAV = [
  ["/", "iv2.forYou"],
  ["/opportunities", "sr.allTab"],
  ["/plan", "sr.mine"],
  ["/advisor", "sr.ai"],
  ["/growth", "db.grow"],
] as const;

export function Layout() {
  const { t } = useI18n();
  const [cmd, setCmd] = useState(false);
  const loc = useLocation();
  const here = (to: string) => (to === "/" ? loc.pathname === "/" : loc.pathname.startsWith(to));

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmd((v) => !v);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  return (
    <div className="shell dz x">
      <Lines />
      <header className="x-top">
        <Link to="/" className="x-brand" aria-label="StudentRise">
          <BrandMark />
          <span>
            Student<i>Rise</i>
          </span>
        </Link>
        <nav className="x-nav" aria-label="Main">
          {NAV.map(([to, k]) => (
            <Link key={to} to={to} className={here(to) ? "on" : ""} aria-current={here(to) ? "page" : undefined}>
              {t(k)}
            </Link>
          ))}
        </nav>
        <div className="x-tools">
          <button type="button" className="x-find" onClick={() => setCmd(true)} aria-label={t("cmd.open")}>
            <Icon name="search" size={18} />
          </button>
          <LangSwitch />
          <Link to="/profile" className={here("/profile") ? "x-me on" : "x-me"}>
            <Avatar />
            <span>{t("sr.me")}</span>
          </Link>
        </div>
      </header>
      <main className="main x-main" key={loc.pathname} data-page={loc.pathname.split("/")[1] || "home"}>
        <Outlet />
      </main>
      {cmd && <CommandPalette onClose={() => setCmd(false)} />}
    </div>
  );
}
