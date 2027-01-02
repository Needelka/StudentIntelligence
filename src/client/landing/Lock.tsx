import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { countryName } from "../../shared/labels";
import { useI18n } from "../i18n";

const GRADES = [5, 6, 7, 8, 9, 10, 11, 12];
const COUNTRIES = ["UZ", "KZ", "KG", "TJ", "TM", "AZ", "TR", "IN", "CN", "KR", "GB", "US"];
export const PICK_KEY = "sr-pick";

const W = {
  en: { grade: "Grade", country: "Country", note: "Your grade and country will be filled into the questionnaire.", go: "Create account", up: "Up", down: "Down" },
  ru: { grade: "Класс", country: "Страна", note: "Класс и страна сами подставятся в анкету.", go: "Создать аккаунт", up: "Выше", down: "Ниже" },
  uz: { grade: "Sinf", country: "Davlat", note: "Sinf va davlat anketaga o‘zi qo‘yiladi.", go: "Akkaunt ochish", up: "Yuqoriga", down: "Pastga" },
};

/** One column of the lock: five values in view, the middle one chosen. Click, arrows, wheel or keys turn it. */
function Reel({ label, items, index, onPick, up, down }: { label: string; items: string[]; index: number; onPick: (i: number) => void; up: string; down: string }) {
  const last = useRef(0);
  const turn = (by: number) => onPick(Math.min(items.length - 1, Math.max(0, index + by)));
  return (
    <div className="rl">
      <b>{label}</b>
      <button type="button" className="rl-step up" aria-label={`${label}: ${up}`} onClick={() => turn(-1)} disabled={index === 0} />
      <ul
        role="listbox"
        aria-label={label}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" || e.key === "ArrowDown") (e.preventDefault(), turn(e.key === "ArrowUp" ? -1 : 1));
        }}
        onWheel={(e) => {
          if (Math.abs(e.deltaY) < 4 || e.timeStamp - last.current < 140) return;
          last.current = e.timeStamp;
          turn(Math.sign(e.deltaY));
        }}
      >
        <div style={{ transform: `translateY(${(2 - index) * 52}px)` }}>
          {items.map((v, i) => (
            <li key={v} role="option" aria-selected={i === index} data-d={Math.min(3, Math.abs(i - index))} onClick={() => onPick(i)}>
              {v}
            </li>
          ))}
        </div>
      </ul>
      <button type="button" className="rl-step down" aria-label={`${label}: ${down}`} onClick={() => turn(1)} disabled={index === items.length - 1} />
    </div>
  );
}

export function Lock() {
  const { lang } = useI18n();
  const w = W[lang];
  const [grade, setGrade] = useState(5);
  const [country, setCountry] = useState(0);
  const keep = () => {
    try {
      localStorage.setItem(PICK_KEY, JSON.stringify({ grade: GRADES[grade], country: COUNTRIES[country] }));
    } catch {
      /* storage blocked: the questionnaire simply starts empty */
    }
  };
  return (
    <div className="rl-card">
      <div className="rl-box">
        <Reel label={w.grade} items={GRADES.map(String)} index={grade} onPick={setGrade} up={w.up} down={w.down} />
        <Reel label={w.country} items={COUNTRIES.map((c) => countryName(c, lang))} index={country} onPick={setCountry} up={w.up} down={w.down} />
      </div>
      <p>{w.note}</p>
      <Link to="/signup" className="btn z-go btn-lg" onClick={keep}>
        {w.go}
      </Link>
    </div>
  );
}
