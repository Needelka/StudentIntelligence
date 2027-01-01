import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react";
import type { Lang, Localized } from "../shared/schema";
import { setApiLang } from "./lib";

interface I18n {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  /** pick the right language from a {en, ru} pair coming from the data files */
  L: (x: Localized) => string;
  date: (iso: string | null | undefined, opts?: Intl.DateTimeFormatOptions) => string;
  dateTime: (iso: string | null | undefined) => string;
  /** wall-clock time in the organiser's own offset, e.g. "6 Jan, 23:59 (UTC−05:00)" — never converted to the viewer's zone */
  orgTime: (iso: string | null | undefined) => string;
}
const Ctx = createContext<I18n | null>(null);

const SAVED = "sr.lang";
export const LANGS: Lang[] = ["en", "ru", "uz"];
const known = (x: string | null | undefined): x is Lang => !!x && (LANGS as string[]).includes(x);

const isLang = (x: string | null | undefined): x is Lang => !!x && (LANGS as string[]).includes(x);

/** Each language has its own address: /en, /ru, /uz. */
export const pathLang = (): Lang | null => {
  const first = location.pathname.split("/")[1];
  return isLang(first) ? first : null;
};

/** For an address without a language: the visitor's own choice, then the browser's language, then English. */
export function preferredLang(): Lang {
  try {
    const saved = localStorage.getItem(SAVED);
    if (isLang(saved)) return saved;
  } catch {
    /* storage blocked */
  }
  const code = (navigator.language || navigator.languages?.[0] || "").toLowerCase().split("-")[0];
  return isLang(code) ? code : "en";
}

let words: Record<string, string> = {};
/** Downloads only the strings of one language. */
export async function loadDict(lang: Lang) {
  words = lang === "ru" ? (await import("./dict.ru")).ru : lang === "uz" ? (await import("./dict.uz")).uz : (await import("./dict.en")).en;
}

/* Browsers ship patchy Uzbek date data, so month names are written out here. */
const UZ_MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
export function formatDate(lang: Lang, d: Date, opts: Intl.DateTimeFormatOptions): string {
  if (lang !== "uz") return new Intl.DateTimeFormat(lang === "ru" ? "ru-RU" : "en-GB", opts).format(d);
  const utc = opts.timeZone === "UTC";
  const day = utc ? d.getUTCDate() : d.getDate();
  const month = UZ_MONTHS[utc ? d.getUTCMonth() : d.getMonth()];
  const year = utc ? d.getUTCFullYear() : d.getFullYear();
  let out = opts.day ? `${day}-${month}` : month;
  if (opts.year) out += ` ${year}`;
  if (opts.hour) out += `, ${String(utc ? d.getUTCHours() : d.getHours()).padStart(2, "0")}:${String(utc ? d.getUTCMinutes() : d.getMinutes()).padStart(2, "0")}`;
  return out;
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const lang: Lang = pathLang() ?? "en";
  setApiLang(lang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // switching language opens that language's own page
  const setLang = useCallback(
    (l: Lang) => {
      if (l === lang) return;
      try {
        localStorage.setItem(SAVED, l);
      } catch {
        /* storage blocked */
      }
      const rest = location.pathname.replace(/^\/(en|ru|uz)(?=\/|$)/, "");
      location.assign(`/${l}${rest}${location.search}${location.hash}`);
    },
    [lang],
  );

  const value = useMemo<I18n>(() => {
    const t: I18n["t"] = (key, vars) => {
      let s = words[key] ?? key;
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
      return s;
    };
    const parse = (iso: string) => (iso.length <= 10 ? new Date(`${iso}T12:00:00`) : new Date(iso));
    return {
      lang,
      setLang,
      t,
      L: (x) => (lang === "ru" ? x.ru : lang === "uz" ? (x.uz ?? x.en) : x.en),
      date: (iso, opts) => (iso ? formatDate(lang, parse(iso), opts ?? { day: "numeric", month: "short", year: "numeric" }) : "—"),
      orgTime: (iso) => {
        const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2}):\d{2}([+-]\d{2}:\d{2})$/);
        if (!m) return "—";
        const d = formatDate(lang, new Date(`${m[1]}-${m[2]}-${m[3]}T12:00:00Z`), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
        return `${d}, ${m[4]} (UTC${m[5].replace("-", "−")})`;
      },
      dateTime: (iso) => (iso ? formatDate(lang, parse(iso), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"),
    };
  }, [lang, setLang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useI18n outside provider");
  return c;
}
