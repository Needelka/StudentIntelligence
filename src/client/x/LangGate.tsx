import { useI18n, LANGS } from "../i18n";
import type { Lang } from "../../shared/schema";
import { Art } from "./art";

export const ASKED = "sr.langAsked";
const CHOICE: Record<Lang, [flag: string, name: string, sub: string]> = {
  en: ["1f1ec-1f1e7", "English", "Continue in English"],
  ru: ["1f1f7-1f1fa", "Русский", "Продолжить на русском"],
  uz: ["1f1fa-1f1ff", "O‘zbekcha", "O‘zbek tilida davom etish"],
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
      <Art id="1f44b" size={130} />
      <h1>
        <span lang="uz">Qaysi tilda davom etamiz?</span>
        <small>
          <span lang="ru">На каком языке продолжим?</span> · <span lang="en">Which language shall we use?</span>
        </small>
      </h1>
      <div>
        {[...LANGS].reverse().map((l) => (
          <button key={l} type="button" lang={l} onClick={() => pick(l)}>
            <Art id={CHOICE[l][0]} size={110} />
            <b>{CHOICE[l][1]}</b>
            <span>{CHOICE[l][2]}</span>
          </button>
        ))}
      </div>
    </main>
  );
}
