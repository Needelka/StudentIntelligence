import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useI18n } from "../i18n";
import { LangSwitch } from "./LangSwitch";
import { useSession } from "../session";
import { BrandMark, Icon } from "./ui";
import { CommandPalette } from "./CommandPalette";
import { HeroLines } from "./HeroLines";
import type { ApplicationRecord } from "../../shared/schema";
import { get, useAsync } from "../lib";

type Item = { to: string; key: string; icon: string; count?: number };

export function Layout() {
  const { t } = useI18n();
  const { profile } = useSession();
  const [cmd, setCmd] = useState(false);
  const loc = useLocation();
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), [loc.pathname], "apps");
  const list = apps.data?.applications ?? [];
  const nav: Item[] = [
    { to: "/", key: "sr.explore", icon: "compass" },
    { to: "/plan", key: "sr.mine", icon: "flag", count: list.length },
    { to: "/advisor", key: "sr.ai", icon: "chat" },
    { to: "/profile", key: "sr.me", icon: "gear" },
  ];
  const here = (to: string) => (to === "/" ? loc.pathname === "/" || loc.pathname.startsWith("/opportunities") : to === "/profile" ? loc.pathname.startsWith("/profile") || loc.pathname.startsWith("/growth") : loc.pathname.startsWith(to));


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
          <Link to="/profile" className="dz-me">
            <span>{initials}</span>
            <b>{profile?.displayName}</b>
          </Link>
        </div>
      </header>
      <main className="main sr-main" key={loc.pathname}>
        <Outlet />
      </main>
      <nav className="sr-dock" aria-label="Main">
        {nav.map((n) => (
          <Link key={n.to} to={n.to} aria-current={here(n.to) ? "page" : undefined} className={here(n.to) ? "on" : ""}>
            <Icon name={n.icon} size={20} />
            <span>{t(n.key)}</span>
            {!!n.count && <em>{n.count}</em>}
          </Link>
        ))}
      </nav>
      {cmd && <CommandPalette onClose={() => setCmd(false)} />}
    </div>
  );
}
