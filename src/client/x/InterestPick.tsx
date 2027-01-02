import type { ReactNode } from "react";
import { INTERESTS, type Interest, type Lang } from "../../shared/schema";
import { interestLabel } from "../../shared/labels";

/** One word under each picture. */
const SHORT: Record<string, [en: string, ru: string, uz: string]> = {
  tech: ["Code", "Код", "Kod"],
  space: ["Space", "Космос", "Kosmos"],
  science: ["Science", "Наука", "Fan"],
  math: ["Math", "Математика", "Matematika"],
  entrepreneurship: ["Business", "Бизнес", "Biznes"],
  leadership: ["Leader", "Лидер", "Lider"],
  social_impact: ["Volunteer", "Помощь", "Yordam"],
  writing: ["Writing", "Тексты", "Yozuv"],
  arts: ["Art", "Арт", "San’at"],
  study_abroad: ["Abroad", "За границу", "Chet el"],
  chess: ["Chess", "Шахматы", "Shaxmat"],
  music: ["Music", "Музыка", "Musiqa"],
  environment: ["Nature", "Природа", "Tabiat"],
  debate: ["Debate", "Дебаты", "Debat"],
  languages: ["Languages", "Языки", "Tillar"],
};

const B = "#4566d6", Y = "#4566d6", W = "#f5f7fc";
const line = { fill: "none", strokeWidth: 2.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const ART: Record<string, ReactNode> = {
  tech: <><rect x="4" y="8" width="40" height="30" rx="5" fill={B} /><path {...line} stroke={W} d="M18 17l-6 6 6 6M30 17l6 6-6 6" /><path {...line} stroke={Y} d="M26 16l-4 14" /></>,
  space: <><circle cx="24" cy="24" r="12" fill={B} /><ellipse {...line} stroke={Y} cx="24" cy="24" rx="21" ry="7" transform="rotate(-20 24 24)" /><circle cx="40" cy="8" r="2" fill={W} /><circle cx="8" cy="39" r="1.6" fill={W} /></>,
  science: <><path d="M19 6h10v12l11 19a4 4 0 01-3.500 6h-25a4 4 0 01-3.500-6l11-19z" fill={W} opacity=".18" /><path d="M13 30h22l5 8a3.500 3.500 0 01-3 5H11a3.500 3.500 0 01-3-5z" fill={B} /><path {...line} stroke={W} d="M19 6v12L8 37a4 4 0 003.500 6h25a4 4 0 003.500-6L29 18V6M16 6h16" /><circle cx="22" cy="35" r="2.500" fill={Y} /><circle cx="29" cy="38" r="1.600" fill={Y} /></>,
  math: <><rect x="6" y="6" width="36" height="36" rx="8" fill={B} /><path {...line} stroke={W} d="M12 17h10M17 12v10M27 17h9M12 33l8 8M20 33l-8 8" transform="translate(0 -2)" /><path {...line} stroke={Y} d="M27 30h9M27 36h9" /></>,
  entrepreneurship: <><path d="M25 32l-9-9c4-10 12-17 26-18-1 14-8 23-17 27z" fill={W} /><circle cx="31" cy="17" r="4.500" fill={B} /><path d="M16 23l-9 2 5-8 8-1zM25 32l-2 9 8-5 1-8z" fill={B} /><path {...line} stroke={Y} d="M13 35l-7 7M9 32l-3 3M16 40l-2 2" /></>,
  leadership: <><path {...line} stroke={W} d="M12 44V6" /><path d="M13 8c9-5 15 5 26 0v19c-11 5-17-5-26 0z" fill={B} /><path d="M26 11.500l2.200 4.500 5 .700-3.600 3.500.900 5-4.500-2.400-4.500 2.400.900-5-3.600-3.500 5-.7z" fill={Y} /></>,
  social_impact: <><path d="M24 42C10 33 5 25 5 17.500 5 11 10 7 15 7c4 0 7 2 9 5.500C26 9 29 7 33 7c5 0 10 4 10 10.500C43 25 38 33 24 42z" fill={B} /><path {...line} stroke={Y} d="M12 23h7l3-6 5 12 3-6h6" /></>,
  writing: <><rect x="7" y="5" width="28" height="38" rx="4" fill={W} /><path {...line} stroke={B} d="M13 15h16M13 22h16M13 29h9" /><path d="M42 16l-16 20-7 3 1-8 16-20z" fill={Y} /></>,
  arts: <><path d="M24 5C12 5 4 13 4 24s9 19 19 19c5 0 5-4 4-7-1-4 2-6 6-6h4c5 0 7-4 7-8C44 12 35 5 24 5z" fill={B} /><circle cx="14" cy="22" r="4" fill={Y} /><circle cx="23" cy="14" r="4" fill={W} /><circle cx="34" cy="18" r="4" fill="#ff7a70" /><circle cx="15" cy="33" r="4" fill="#5fd39a" /></>,
  study_abroad: <><circle cx="24" cy="24" r="19" fill={B} /><path {...line} stroke={W} strokeWidth={1.800} d="M5 24h38M24 5c-13 12-13 26 0 38M24 5c13 12 13 26 0 38" /><path d="M34 3a8 8 0 018 8c0 6-8 13-8 13s-8-7-8-13a8 8 0 018-8z" fill={Y} /><circle cx="34" cy="11" r="3" fill="#0a1236" /></>,
  chess: <><path d="M14 38c0-9 9-10 9-17l-7 4-5-5 9-10 3-6 4 5c9 3 12 11 12 18 0 5-2 8-2 11z" fill={W} /><circle cx="23" cy="15" r="2" fill="#0a1236" /><rect x="10" y="38" width="30" height="6" rx="2" fill={Y} /></>,
  music: <><path d="M18 11l22-6v8l-22 6z" fill={Y} /><path {...line} stroke={W} d="M18 36V13M40 30V7" /><ellipse cx="12" cy="36" rx="7" ry="6" fill={B} /><ellipse cx="34" cy="31" rx="7" ry="6" fill={B} /></>,
  environment: <><path d="M9 34C5 17 19 6 42 6c1 22-9 35-24 33-4-1-8-2-9-5z" fill="#3fbf7f" /><path {...line} stroke={W} d="M6 43c7-14 16-21 26-27M18 30l-1-9M25 23h9" /></>,
  debate: <><path d="M4 8h28v20H17l-8 7v-7H4z" fill={B} /><path d="M20 20h24v18h-5v7l-8-7H20z" fill={Y} /><path {...line} stroke="#0a1236" d="M27 29h.100M33 29h.100M39 29h.100" /></>,
  languages: <><path d="M4 6h26v22H15l-7 6v-6H4z" fill={W} /><path d="M20 22h24v19h-4v5l-7-5H20z" fill={B} /><text x="17" y="23" textAnchor="middle" fontSize="17" fontWeight="800" fill="#0a1236">A</text><text x="32" y="37" textAnchor="middle" fontSize="15" fontWeight="800" fill={Y}>あ</text></>,
};

/** Interests as pictures: the student recognises instead of reading. */
export function InterestPick({ value, onChange, lang }: { value: Interest[]; onChange: (v: Interest[]) => void; lang: Lang }) {
  const n = lang === "en" ? 0 : lang === "ru" ? 1 : 2;
  return (
    <div className="f-icons">
      {INTERESTS.map((k) => {
        const on = value.includes(k);
        return (
          <button key={k} type="button" aria-pressed={on} title={interestLabel(k, lang)} onClick={() => onChange(on ? value.filter((y) => y !== k) : value.length < 10 ? [...value, k] : value)}>
            <svg viewBox="0 0 48 48" aria-hidden>{ART[k]}</svg>
            <span>{SHORT[k]?.[n] ?? interestLabel(k, lang)}</span>
          </button>
        );
      })}
    </div>
  );
}
