/* All three together, for scripts only. The app loads just the language of the current address (see i18n.tsx). */
import { en } from "./dict.en";
import { ru } from "./dict.ru";
import { uz } from "./dict.uz";

export const dict: Record<"en" | "ru" | "uz", Record<string, string>> = { en, ru, uz };
