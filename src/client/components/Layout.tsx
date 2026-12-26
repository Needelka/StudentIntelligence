import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useI18n } from "../i18n";
import { LangSwitch } from "./LangSwitch";
import { useSession } from "../session";
import { BrandMark, Icon } from "./ui";
import { CommandPalette } from "./CommandPalette";

const NAV = [
  { to: "/", key: "dz.home", icon: "home", end: true },
  { to: "/advisor", key: "nav.advisor", icon: "chat" },
  { to: "/opportunities", key: "nav.opportunities", icon: "compass" },
  { to: "/essays", key: "nav.essays", icon: "pen" },
  { to: "/growth", key: "nav.growth", icon: "chart" },
  { to: "/plan", key: "nav.plan", icon: "flag" },
];

export function Layout() {
  const { t, date } = useI18n();
  const { profile, status, logout } = useSession();
  const [cmd, setCmd] = useState(false);
  const loc = useLocation();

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

  const initials = (profile?.displayName || "·").trim().slice(0, 1).toUpperCase();
  const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

  return (
    <div className="shell dz">
      <aside className="dz-side">
        <Link to="/" className="dz-brand" aria-label="StudentRise">
          <BrandMark />
          <span>
            Student<i>Rise</i>
          </span>
        </Link>
        <nav className="dz-nav" aria-label="Main">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} title={t(n.key)} className={({ isActive }) => `dz-link${isActive ? " active" : ""}`}>
              <Icon name={n.icon} size={26} />
              <span>{t(n.key)}</span>
            </NavLink>
          ))}
          <NavLink to="/profile" title={t("nav.profile")} className={({ isActive }) => `dz-link dz-prof${isActive ? " active" : ""}`}>
            <span className="dz-ava">{initials}</span>
            <span>{t("nav.profile")}</span>
          </NavLink>
        </nav>
        <div className="dz-tools">
          <button className="dz-search" onClick={() => setCmd(true)} aria-label={t("cmd.open")}>
            <Icon name="search" size={18} />
            <span>{t("cmd.short")}</span>
            <kbd>{mac ? "⌘" : "Ctrl"} K</kbd>
          </button>
          <LangSwitch />
        </div>
      </aside>
      <div className="dz-col">
      {profile?.isDemo && (
        <div className="banner-bar">
          <div className="banner-bar-in">
            <b>{t("demo.bar")}</b>
            <span>{t("demo.bar2")}</span>
            <button
              className="link"
              onClick={async () => {
                await logout();
              }}
            >
              {t("demo.leave")}
            </button>
          </div>
        </div>
      )}
      <main className="main" key={loc.pathname}>
        <Outlet />
      </main>
      <footer className="footer mono">
        <span>
          {status ? t("foot.data", { n: status.opportunityCount, date: date(status.dataVerifiedOn) }) : ""}
        </span>
        <Link to="/roadmap" style={{ textDecorationColor: "var(--line-strong)" }}>
          {t("nav.roadmap")}
        </Link>
        <span>CosmoHack 2026</span>
      </footer>
      </div>
      {cmd && <CommandPalette onClose={() => setCmd(false)} />}
    </div>
  );
}
