import { useI18n, LANGS } from "../i18n";
import type { Lang } from "../../shared/schema";
import { BrandMark } from "../components/ui";
import { Lines } from "./Lines";
import { Orb } from "./Orb";

export const ASKED = "sr.langAsked";
const CHOICE: Record<Lang, [name: string, sub: string]> = {
  en: ["English", "Continue in English"],
  ru: ["Русский", "Продолжить на русском"],
  uz: ["O‘zbekcha", "O‘zbek tilida davom etish"],
};

/** Asked once after signing in; the whole app, Ustoz included, follows the answer. */
export function LangGate({ onDone }: { onDone: () => void }) {
  const { lang, setLang } = useI18n();
  const pick = (l: Lang) => {
    try {
      sessionStorage.setItem(ASKED, "1");
    } catch {
      /* it will simply ask again */
    }
    if (l === lang) onDone();
    else setLang(l);
  };
  return (
    <main className="shell dz x x-gate">
      <Lines />
      <Orb />
      <span className="x-gate-logo">
        <BrandMark />
      </span>
      <h1>
        <span lang="uz">Qaysi tilda davom etamiz?</span>
        <small>
          <span lang="ru">На каком языке продолжим?</span> · <span lang="en">Which language shall we use?</span>
        </small>
      </h1>
      <div>
        {[...LANGS].reverse().map((l) => (
          <button key={l} type="button" lang={l} onClick={() => pick(l)}>
            <b>{CHOICE[l][0]}</b>
            <span>{CHOICE[l][1]}</span>
            <i aria-hidden>→</i>
          </button>
        ))}
      </div>
    </main>
  );
}
