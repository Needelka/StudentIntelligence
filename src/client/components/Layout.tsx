import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useI18n } from "../i18n";
import { LangSwitch } from "./LangSwitch";
import { BrandMark, Icon } from "./ui";
import { CommandPalette } from "./CommandPalette";
import { Avatar } from "./Avatar";
import { Art } from "../x/art";

const DOCK = [
  ["/", "iv2.forYou", "1f3af"],
  ["/opportunities", "sr.allTab", "1f5fa-fe0f"],
  ["/plan", "sr.mine", "1f4dd"],
  ["/advisor", "sr.ai", "1f916"],
  ["/growth", "db.grow", "1f3c6"],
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
      <header className="x-top">
        <Link to="/" className="x-brand" aria-label="StudentRise">
          <BrandMark />
          <span>
            Student<i>Rise</i>
          </span>
        </Link>
        <div>
          <button type="button" className="x-find" onClick={() => setCmd(true)} aria-label={t("cmd.open")}>
            <Icon name="search" size={20} />
          </button>
          <LangSwitch />
          <Link to="/profile" className="x-me" aria-label={t("sr.me")}>
            <Avatar />
          </Link>
        </div>
      </header>
      <main className="main x-main" key={loc.pathname} data-page={loc.pathname.split("/")[1] || "home"}>
        <Outlet />
      </main>
      <nav className="x-dock" aria-label="Main">
        {DOCK.map(([to, k, art]) => (
          <Link key={to} to={to} className={here(to) ? "on" : ""} aria-current={here(to) ? "page" : undefined}>
            <Art id={art} size={34} />
            <span>{t(k)}</span>
          </Link>
        ))}
      </nav>
      {cmd && <CommandPalette onClose={() => setCmd(false)} />}
    </div>
  );
}
