import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useI18n } from "../i18n";
import { useSession } from "../session";
import { LangSwitch } from "./LangSwitch";
import { BrandMark, Icon } from "./ui";
import { CommandPalette } from "./CommandPalette";

const NAV = [
  ["/", "u.home", "M3 11l9-7 9 7M5 10v10h14V10"],
  ["/opportunities", "sr.allTab", "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"],
  ["/plan", "sr.mine", "M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"],
  ["/advisor", "u.chat", "M4 5h16v11H9l-5 4z"],
  ["/growth", "db.grow", "M4 19l5-6 4 3 7-9M15 7h5v5"],
  ["/profile", "sr.me", "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-4 4-6 8-6s7 2 8 6"],
] as const;

export function Layout() {
  const { t, lang } = useI18n();
  const { profile, logout } = useSession();
  const [cmd, setCmd] = useState(false);
  const { pathname } = useLocation();
  const here = (to: string) => (to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(to + "/"));
  useEffect(() => window.scrollTo(0, 0), [pathname]);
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
    <div className="nx-app">
      <aside className="nx-side">
        <Link to="/" className="nx-brand"><BrandMark /> StudentRise</Link>
        <nav aria-label={t("x.aria.main")}>
          {NAV.map(([to, k, d]) => (
            <Link key={to} to={to} aria-current={here(to) ? "page" : undefined}>
              <svg viewBox="0 0 24 24" aria-hidden><path d={d} /></svg>
              <span>{t(k)}</span>
            </Link>
          ))}
        </nav>
        <button type="button" className="d-out" onClick={() => void logout().then(() => (sessionStorage.removeItem("sr.langAsked"), location.assign("/signin")))}>
          {{ uz: "Chiqish", ru: "Выйти", en: "Log out" }[lang]}
        </button>
      </aside>
      <div className="nx-body">
        <header className="nx-top">
          <button type="button" className="nx-search" onClick={() => setCmd(true)}>
            <Icon name="search" size={16} /> {t("common.search")}
          </button>
          <div className="shell dz x nx-lang"><LangSwitch /></div>
          <Link to="/profile" className="nx-me">{profile?.displayName || t("sr.me")}</Link>
        </header>
        <main className="nx-main">
          {/* pages not rebuilt yet keep their own dark styling inside a panel */}
          {pathname === "/" || here("/opportunities") ? <Outlet /> : <div className="shell dz x nx-legacy main x-main"><Outlet /></div>}
        </main>
      </div>
      {cmd && <div className="shell dz x nx-cmd"><CommandPalette onClose={() => setCmd(false)} /></div>}
    </div>
  );
}
