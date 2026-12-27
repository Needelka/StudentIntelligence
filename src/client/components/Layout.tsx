import { useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useI18n } from "../i18n";
import { LangSwitch } from "./LangSwitch";
import { useSession } from "../session";
import { BrandMark, Icon } from "./ui";
import { CommandPalette } from "./CommandPalette";
import { Avatar } from "./Avatar";
import type { ApplicationRecord } from "../../shared/schema";
import { get, useAsync } from "../lib";

type Item = { to: string; key: string; icon: string; count?: number };

export function Layout() {
  const { t } = useI18n();
  const { profile } = useSession();
  const [cmd, setCmd] = useState(false);
  const [ask, setAsk] = useState("");
  const loc = useLocation();
  const go = useNavigate();
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), [loc.pathname], "apps");
  const list = apps.data?.applications ?? [];
  const nav: Item[] = [
    { to: "/", key: "sr.home", icon: "home" },
    { to: "/opportunities", key: "sr.allTab", icon: "compass" },
    { to: "/plan", key: "sr.mine", icon: "flag", count: list.length },
    { to: "/advisor", key: "sr.ai", icon: "chat" },
    { to: "/profile", key: "sr.me", icon: "gear" },
  ];
  const here = (to: string) => (to === "/" ? loc.pathname === "/" : to === "/profile" ? loc.pathname.startsWith("/profile") : loc.pathname.startsWith(to));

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
    <div className="shell dz db">
      <aside className="db-side">
        <Link to="/" className="db-brand" aria-label="StudentRise">
          <BrandMark />
          <span>
            Student<i>Rise</i>
          </span>
        </Link>
        <nav className="db-nav" aria-label="Main">
          {nav.map((n) => (
            <Link key={n.to} to={n.to} aria-current={here(n.to) ? "page" : undefined} className={here(n.to) ? "on" : ""}>
              <Icon name={n.icon} size={20} />
              <span>{t(n.key)}</span>
              {!!n.count && <em>{n.count}</em>}
            </Link>
          ))}
        </nav>
        <Link to="/growth" className={here("/growth") ? "db-grow on" : "db-grow"}>
          <Icon name="trophy" size={20} />
          <span>{t("db.grow")}</span>
        </Link>
      </aside>

      <div className="db-body">
        <header className="db-top">
          <div className="db-hello">
            {loc.pathname === "/" && (
              <>
                <h1>
                  {t("db.hello")} <i>{profile?.displayName}</i>
                </h1>
                <p>{t("db.helloSub")}</p>
              </>
            )}
          </div>
          <form
            className="db-ask"
            onSubmit={(e) => {
              e.preventDefault();
              go(ask.trim() ? `/advisor?ask=${encodeURIComponent(ask.trim())}` : "/advisor");
              setAsk("");
            }}
          >
            <Icon name="chat" size={18} />
            <input value={ask} onChange={(e) => setAsk(e.target.value)} placeholder={t("db.ask")} aria-label={t("db.ask")} maxLength={300} />
          </form>
          <LangSwitch />
          <Link to="/profile" className="db-me">
            <Avatar />
            <span>
              <b>{profile?.displayName}</b>
              {profile?.email && <small>{profile.email}</small>}
            </span>
          </Link>
        </header>
        <main className="main db-main" key={loc.pathname}>
          <Outlet />
        </main>
      </div>
      {cmd && <CommandPalette onClose={() => setCmd(false)} />}
    </div>
  );
}
