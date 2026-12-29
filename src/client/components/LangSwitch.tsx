import { useEffect, useRef, useState } from "react";
import { LANGS, useI18n } from "../i18n";

const NAMES = { en: "English", ru: "Русский", uz: "O‘zbekcha" } as const;

/** One button showing the current language; the list opens on click. */
export function LangSwitch() {
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div className="lsw" ref={box}>
      <button type="button" className="lsw-btn" aria-expanded={open} aria-label={`${t("cmd.lang")}: ${NAMES[lang]}`} onClick={() => setOpen(!open)}>
        {lang.toUpperCase()}
        <svg viewBox="0 0 10 6" width="9" height="6" aria-hidden>
          <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <ul className="lsw-menu">
          {LANGS.map((l) => (
            <li key={l}>
              <button type="button" className={l === lang ? "on" : ""} aria-current={l === lang} lang={l} onClick={() => (setOpen(false), setLang(l))}>
                {NAMES[l]}
                <small>{l.toUpperCase()}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
