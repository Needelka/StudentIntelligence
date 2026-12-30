import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useI18n } from "../i18n";
import { useSession } from "../session";
import { LangSwitch } from "./LangSwitch";
import { BrandMark, Icon } from "./ui";
import { CommandPalette } from "./CommandPalette";
import { Avatar } from "./Avatar";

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
    <div className="app2">
      <header className="a-bar">
        <Link to="/" className="a-logo">Student<i>Rise</i></Link>
        <nav aria-label={t("x.aria.main")}>
          {NAV.map(([to, k]) => (
            <Link key={to} to={to} className={here(to) ? "on" : ""} aria-current={here(to) ? "page" : undefined}>{t(k)}</Link>
          ))}
        </nav>
        <button type="button" onClick={() => setCmd(true)}>{t("common.search")} <kbd>Ctrl K</kbd></button>
        <LangSwitch />
        <Link to="/profile">{profile?.displayName || t("sr.me")}</Link>
        <button type="button" onClick={() => void logout().then(() => (sessionStorage.removeItem("sr.langAsked"), location.assign("/signin")))}>
          {{ uz: "Chiqish", ru: "Выйти", en: "Log out" }[lang]}
        </button>
      </header>
      {loc.pathname === "/" ? (
        <main><Outlet /></main>
      ) : (
        <div className="shell dz x x-app a-old">
          <main className="main x-main" key={loc.pathname} data-page={loc.pathname.split("/")[1]}>
            <Outlet />
          </main>
        </div>
      )}
      {cmd && <CommandPalette onClose={() => setCmd(false)} />}
    </div>
  );
}
