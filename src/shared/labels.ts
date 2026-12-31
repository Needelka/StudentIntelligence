import type { Interest, Lang } from "./schema";

export const INTEREST_LABELS: Record<Interest, { en: string; ru: string; uz: string }> = {
  tech: { en: "Technology & coding", ru: "Технологии и программирование", uz: "Texnologiya va dasturlash" },
  space: { en: "Space & astronomy", ru: "Космос и астрономия", uz: "Kosmos va astronomiya" },
  science: { en: "Science & research", ru: "Наука и исследования", uz: "Fan va tadqiqot" },
  math: { en: "Mathematics", ru: "Математика", uz: "Matematika" },
  entrepreneurship: { en: "Entrepreneurship", ru: "Предпринимательство", uz: "Tadbirkorlik" },
  leadership: { en: "Leadership", ru: "Лидерство", uz: "Yetakchilik" },
  social_impact: { en: "Social impact", ru: "Социальное влияние", uz: "Ijtimoiy ta’sir" },
  writing: { en: "Writing & humanities", ru: "Тексты и гуманитарные науки", uz: "Yozuv va gumanitar fanlar" },
  arts: { en: "Arts & media", ru: "Искусство и медиа", uz: "San’at va media" },
  study_abroad: { en: "Studying abroad", ru: "Учёба за рубежом", uz: "Chet elda o‘qish" },
  chess: { en: "Chess", ru: "Шахматы", uz: "Shaxmat" },
  music: { en: "Music", ru: "Музыка", uz: "Musiqa" },
  environment: { en: "Ecology & nature", ru: "Экология и природа", uz: "Ekologiya va tabiat" },
  languages: { en: "English & languages", ru: "Английский и языки", uz: "Ingliz tili va tillar" },
  debate: { en: "Debate & speaking", ru: "Дебаты и выступления", uz: "Debat va notiqlik" },
};

export const interestLabel = (i: Interest, lang: Lang) => INTEREST_LABELS[i]?.[lang] ?? i;

export const ISO_COUNTRIES =
  "AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI KH CM CA CV CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KP KR XK KW KG LA LV LB LS LR LY LI LT LU MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG MK NO OM PK PW PS PA PG PY PE PH PL PT QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW".split(
    " ",
  );

/* browsers ship patchy Uzbek region names */
const UZ_REGIONS: Record<string, string> = { UZ: "O‘zbekiston", KZ: "Qozog‘iston", KG: "Qirg‘iziston", TJ: "Tojikiston", TM: "Turkmaniston", RU: "Rossiya", TR: "Turkiya", US: "AQSh", GB: "Buyuk Britaniya", DE: "Germaniya", KR: "Janubiy Koreya", CN: "Xitoy", AF: "Afg‘oniston", AZ: "Ozarbayjon", IN: "Hindiston" };

/** Region name in the given language, falling back to the code. */
export function countryName(code: string | null | undefined, lang: Lang): string {
  if (!code) return "";
  if (lang === "uz" && UZ_REGIONS[code]) return UZ_REGIONS[code]!;
  try {
    return new Intl.DisplayNames([lang], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}
