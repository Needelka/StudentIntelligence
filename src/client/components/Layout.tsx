import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useI18n } from "../i18n";
import { LangSwitch } from "./LangSwitch";
import { useSession } from "../session";
import { BrandMark, Icon } from "./ui";
import { CommandPalette } from "./CommandPalette";
import { HeroLines } from "./HeroLines";
import type { ApplicationRecord, Essay } from "../../shared/schema";
import { get, useAsync } from "../lib";

type Item = { to: string; key: string; icon: string; count?: number; subs?: { to: string; key: string }[] };

export function Layout() {
  const { t, date } = useI18n();
  const { profile, status, logout } = useSession();
  const [cmd, setCmd] = useState(false);
  const loc = useLocation();
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), [loc.pathname], "apps");
  const essays = useAsync(() => get<{ essays: Essay[] }>("/essays"), [loc.pathname], "essays");
  const list = apps.data?.applications ?? [];
  const soon = list.some((a) => {
    const d = a.deadline ? Math.ceil((Date.parse(`${a.deadline}T23:59:00`) - Date.now()) / 86_400_000) : -1;
    return d >= 0 && d <= 14 && !["submitted", "interview", "accepted", "rejected", "withdrawn"].includes(a.status);
  });
  const nav: Item[] = [
    { to: "/", key: "dz.home", icon: "home" },
    { to: "/advisor", key: "nav.advisor", icon: "chat" },
    {
      to: "/opportunities",
      key: "nav.opportunities",
      icon: "compass",
      subs: [
        { to: "/opportunities", key: "dz.sub.all" },
        { to: "/opportunities?tab=saved", key: "opp.saved" },
      ],
    },
    { to: "/plan", key: "nav.plan", icon: "flag", count: list.length },
    { to: "/essays", key: "nav.essays", icon: "pen", count: essays.data?.essays.length },
    { to: "/growth", key: "nav.growth", icon: "chart" },
  ];
  const here = (to: string) => (to === "/" ? loc.pathname === "/" : loc.pathname.startsWith(to));
  const subOn = (to: string) => (to.includes("tab=saved") ? loc.search.includes("tab=saved") : !loc.search.includes("tab=saved"));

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
      <div className="dz-bg" aria-hidden>
        <HeroLines />
      </div>
      <header className="dz-top">
        <svg className="dz-lines" viewBox="0 0 1200 70" preserveAspectRatio="none" aria-hidden>
          <path d="M-20 58C220 10 420 80 660 34S1040 8 1220 46" />
          <path d="M-20 30C260 74 480 0 720 46s360 24 500-22" />
        </svg>
        <Link to="/" className="dz-brand" aria-label="StudentRise">
          <BrandMark />
          <span>
            Student<i>Rise</i>
          </span>
        </Link>
        <button className="dz-search" onClick={() => setCmd(true)} aria-label={t("cmd.open")}>
          <Icon name="search" size={18} />
          <span>{t("cmd.short")}</span>
          <kbd>{mac ? "⌘" : "Ctrl"}</kbd>
          <kbd>K</kbd>
        </button>
        <div className="dz-acts">
          <LangSwitch />
          <Link to="/plan" className="dz-bell" aria-label={t("dz.deadlines")} title={t("dz.deadlines")}>
            <Icon name="bell" size={20} />
            {soon && <i />}
          </Link>
          <Link to="/profile" className="dz-me">
            <span>{initials}</span>
            <b>{profile?.displayName}</b>
          </Link>
        </div>
      </header>
      <div className="dz-body">
        <aside className="dz-side">
          <nav className="dz-nav" aria-label="Main">
            {nav.map((n) => (
              <div key={n.to} className="dz-group">
                <Link to={n.to} title={t(n.key)} aria-current={here(n.to) ? "page" : undefined} className={`dz-link${here(n.to) ? (n.subs ? " open" : " active") : ""}`}>
                  <Icon name={n.icon} size={21} />
                  <span>{t(n.key)}</span>
                  {!!n.count && <em>{n.count}</em>}
                </Link>
                {n.subs && (
                  <div className="dz-subs">
                    {n.subs.map((x) => (
                      <Link key={x.to} to={x.to} className={`dz-subl${loc.pathname === "/opportunities" && subOn(x.to) ? " active" : ""}`}>
                        {t(x.key)}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <p className="dz-label">{t("dz.more")}</p>
            <Link to="/roadmap" className={`dz-link dz-extra${here("/roadmap") ? " active" : ""}`}>
              <Icon name="map" size={21} />
              <span>{t("nav.roadmap")}</span>
            </Link>
            <Link to="/profile" className={`dz-link dz-last${here("/profile") ? " active" : ""}`} title={t("nav.profile")}>
              <Icon name="gear" size={21} />
              <span>{t("nav.profile")}</span>
            </Link>
          </nav>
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
      </div>
      {cmd && <CommandPalette onClose={() => setCmd(false)} />}
    </div>
  );
}
