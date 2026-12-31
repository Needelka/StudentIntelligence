import "../styles/deck.css";
import { useEffect, useRef, useState } from "react";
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

  const root = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = dockRef.current;
    if (!nav) return;
    const place = () => {
      const on = nav.querySelector<HTMLElement>("[aria-current]");
      nav.style.setProperty("--x", `${on?.offsetLeft ?? 0}px`);
      nav.style.setProperty("--w", `${on?.offsetWidth ?? 0}px`);
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(nav);
    nav.querySelectorAll("a").forEach((a) => watch.observe(a));
    return () => watch.disconnect();
  }, [loc.pathname, lang]);
  // the background eases toward the pointer; the loop stops once it has arrived
  useEffect(() => {
    const el = root.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let x = innerWidth / 2, y = innerHeight / 3, tx = x, ty = y, raf = 0;
    const tick = () => {
      x += (tx - x) * 0.06;
      y += (ty - y) * 0.06;
      el.style.setProperty("--mx", `${x}px`);
      el.style.setProperty("--my", `${y}px`);
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(tick) : 0;
    };
    const move = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    addEventListener("pointermove", move);
    return () => (removeEventListener("pointermove", move), cancelAnimationFrame(raf));
  }, []);
  return (
    <div className="rzx" ref={root}>
      <div className="rzx-bg" aria-hidden />
      <header className="rzx-top">
        <Link to="/" className="rzx-logo"><BrandMark /><span>Student<i>Rise</i></span></Link>
  <nav className="rzx-dock" ref={dockRef} aria-label={t("x.aria.main")}>
            <i className="rzx-pill" aria-hidden />
          {NAV.map(([to, k, d]) => (
            <Link key={to} to={to} aria-current={here(to) ? "page" : undefined} aria-label={t(k)}>
              <svg viewBox="0 0 24 24" aria-hidden><path d={d} /></svg><span>{t(k)}</span>
            </Link>
          ))}
        </nav>
        <LangSwitch />
        <Link to="/profile" className="rzx-me">{(profile?.displayName || t("sr.me"))[0]}</Link>
        <button type="button" className="rzx-out" onClick={() => void logout().then(() => (sessionStorage.removeItem("sr.langAsked"), location.assign("/signin")))}>
          {{ uz: "Chiqish", ru: "Выйти", en: "Log out" }[lang]}
        </button>
      </header>
      <div className="rzx-body">
        <div className="rzx-main">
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
