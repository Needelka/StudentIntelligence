import "../styles/d.css";
import { useEffect } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useI18n } from "../i18n";
import { get, useAsync } from "../lib";
import { useSession } from "../session";
import { Sand } from "../x/Sand";
import { LangSwitch } from "./LangSwitch";
import { BrandMark } from "./ui";

const NAV = [
  ["/", "M3 11l9-7 9 7M5 10v10h14V10"],
  ["/opportunities", "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"],
  ["/plan", "M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"],
  ["/advisor", "M4 5h16v11H9l-5 4z"],
] as const;
const NAMES = {
  en: ["Home", "Events", "Plan", "Ustoz chat"],
  ru: ["Главная", "События", "План", "Чат с Устозом"],
  uz: ["Bosh sahifa", "Tadbirlar", "Reja", "Ustoz chati"],
};
const ADD = { en: "Add an achievement", ru: "Добавь достижение", uz: "Yutuq qo‘shing" };

export function Layout() {
  const { t, lang } = useI18n();
  const { profile } = useSession();
  const { pathname } = useLocation();
  const here = (to: string) => (to === "/" ? pathname === "/" : pathname.startsWith(to) || (to === "/plan" && pathname.startsWith("/steps")));
  // the dot on the avatar stays until there is at least one achievement
  const growth = useAsync(() => get<{ achievements: unknown[] }>("/growth"), [pathname === "/profile"]);
  const todo = growth.data && !growth.data.achievements.length;

  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector(".d-main")?.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="d">
      {pathname === "/" && <Sand />}
      <header className="d-top">
        <Link to="/" className="d-brand"><BrandMark /><span>Student<i>Rise</i></span></Link>
        <nav className="d-nav" aria-label={t("x.aria.main")}>
          {NAV.map(([to, d], n) => (
            <Link key={to} to={to} aria-current={here(to) ? "page" : undefined}>
              <svg viewBox="0 0 24 24" aria-hidden><path d={d} /></svg>
              <span>{NAMES[lang][n]}</span>
            </Link>
          ))}
        </nav>
        <div className="d-user">
          <LangSwitch />
          <Link to={todo ? "/profile?tab=growth" : "/profile"} className="d-me" aria-label={todo ? ADD[lang] : t("x.t.profile")} title={todo ? ADD[lang] : undefined} aria-current={pathname === "/profile" ? "page" : undefined}>
            {(profile?.displayName || "·")[0]!.toUpperCase()}
            {todo && <i />}
          </Link>
        </div>
      </header>
      <main className="d-main" data-page={pathname.split("/")[1] || "home"}>
        <div className="d-view" key={pathname}><Outlet /></div>
      </main>
    </div>
  );
}
