import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useI18n } from "../i18n";
import { useSession } from "../session";
import { LangSwitch } from "./LangSwitch";
import { BrandMark, Icon } from "./ui";
import { CommandPalette } from "./CommandPalette";

const NAV = [
  ["/", "u.home", "M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10"],
  ["/advice", "u.advice", "M9 18h6M10 21h4M12 3a6 6 0 00-4 10.5c.6.6 1 1.4 1 2.5h6c0-1.1.4-1.9 1-2.5A6 6 0 0012 3z"],
  ["/opportunities", "sr.allTab", "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"],
  ["/plan", "sr.mine", "M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"],
  ["/advisor", "u.chat", "M4 5h16v11H9l-5 4z"],
  ["/growth", "db.grow", "M4 19l5-6 4 3 7-9M15 7h5v5"],
] as const;

export function Layout() {
  const { t, lang } = useI18n();
  const { profile, logout } = useSession();
  const [cmd, setCmd] = useState(false);
  const loc = useLocation();
  const here = (to: string) => (to === "/" ? loc.pathname === "/" : loc.pathname === to || loc.pathname.startsWith(to + "/"));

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
    <div className="cx">
      <aside className="cx-side">
        <Link to="/" className="cx-logo"><BrandMark /><span>Student<i>Rise</i></span></Link>
        <nav aria-label={t("x.aria.main")}>
          {NAV.map(([to, k, d]) => (
            <Link key={to} to={to} aria-current={here(to) ? "page" : undefined}>
              <svg viewBox="0 0 24 24" aria-hidden><path d={d} /></svg><span>{t(k)}</span>
            </Link>
          ))}
        </nav>
        <Link to="/profile" className="cx-me">{profile?.displayName || t("sr.me")}</Link>
        <button type="button" className="cx-out" onClick={() => void logout().then(() => (sessionStorage.removeItem("sr.langAsked"), location.assign("/signin")))}>
          {{ uz: "Chiqish", ru: "Выйти", en: "Log out" }[lang]}
        </button>
      </aside>
      <div className="cx-body">
        <header className="cx-top">
          <button type="button" onClick={() => setCmd(true)}>{t("common.search")} <kbd>Ctrl K</kbd></button>
          <LangSwitch />
        </header>
        <div className="cx-main">
          {loc.pathname === "/" ? (
            <Outlet />
          ) : (
            <div className="shell dz x x-app a-old">
              <main className="main x-main" key={loc.pathname} data-page={loc.pathname.split("/")[1]}><Outlet /></main>
            </div>
          )}
        </div>
      </div>
      {cmd && <CommandPalette onClose={() => setCmd(false)} />}
    </div>
  );
}
