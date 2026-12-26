import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useI18n } from "../i18n";
import { LangSwitch } from "./LangSwitch";
import { useSession } from "../session";
import { BrandMark, Icon } from "./ui";
import { CommandPalette } from "./CommandPalette";

const NAV = [
<<<<<<< HEAD
  { to: "/", key: "dz.home", icon: "home", end: true },
  { to: "/advisor", key: "nav.advisor", icon: "chat" },
  { to: "/opportunities", key: "nav.opportunities", icon: "compass" },
  { to: "/essays", key: "nav.essays", icon: "pen" },
  { to: "/growth", key: "nav.growth", icon: "chart" },
  { to: "/plan", key: "nav.plan", icon: "flag" },
=======
  { to: "/", key: "nav.overview", end: true },
  { to: "/advisor", key: "nav.advisor" },
  { to: "/opportunities", key: "nav.opportunities" },
  { to: "/essays", key: "nav.essays" },
  { to: "/growth", key: "nav.growth" },
  { to: "/plan", key: "nav.plan" },
>>>>>>> 321ce1c77ad05757258fb48ebdc2b66e2f583a13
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
<<<<<<< HEAD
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
=======
    <div className="shell">
>>>>>>> 321ce1c77ad05757258fb48ebdc2b66e2f583a13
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
<<<<<<< HEAD
=======
      <header className="topbar">
        <div className="topbar-in">
          <Link to="/" className="brand" aria-label="StudentRise">
            <BrandMark />
            <span className="brand-word">
              Student<i>Rise</i>
            </span>
          </Link>
          <nav className="navlinks" aria-label="Main">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `navlink${isActive ? " active" : ""}`}>
                {t(n.key)}
              </NavLink>
            ))}
          </nav>
          <div className="top-actions">
            <LangSwitch />
            <button className="kbdbtn" onClick={() => setCmd(true)} aria-label={t("cmd.open")}>
              <Icon name="search" size={15} />
              <span className="lbl">{t("cmd.short")}</span>
              <span className="kbd">{mac ? "⌘" : "Ctrl"} K</span>
            </button>
            <Link to="/profile" className="avatar" aria-label={t("nav.profile")} title={profile?.displayName}>
              {initials}
            </Link>
          </div>
        </div>
      </header>
>>>>>>> 321ce1c77ad05757258fb48ebdc2b66e2f583a13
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
<<<<<<< HEAD
      </div>
=======
>>>>>>> 321ce1c77ad05757258fb48ebdc2b66e2f583a13
      {cmd && <CommandPalette onClose={() => setCmd(false)} />}
    </div>
  );
}
