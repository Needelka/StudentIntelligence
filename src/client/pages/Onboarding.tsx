import { PICK_KEY } from "../landing/Lock";
import { Orb } from "../x/Orb";
import { Stage } from "../x/Stage";
import { InterestPick } from "../x/InterestPick";
import "../styles/flow.css";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { type Interest, type Profile, type OpportunityListItem } from "../../shared/schema";
import { ISO_COUNTRIES, countryName } from "../../shared/labels";
import { Spinner, BrandMark, ErrorNote } from "../components/ui";
import { LangSwitch } from "../components/LangSwitch";
import { BirthPick } from "../x/Dates";
import { Pick } from "../x/Pick";
import { Lines } from "../x/Lines";
import { useI18n } from "../i18n";
import { put, cx, get, useAsync } from "../lib";
import { useSession } from "../session";

const CENTRAL_ASIA = ["UZ", "KZ", "KG", "TJ", "TM"];

export function useCountryOptions() {
  const { lang } = useI18n();
  return useMemo(() => {
    const rest = ISO_COUNTRIES.filter((c) => !CENTRAL_ASIA.includes(c)).sort((a, b) => countryName(a, lang).localeCompare(countryName(b, lang), lang));
    return { central: CENTRAL_ASIA, rest };
  }, [lang]);
}

export function CountrySelect({ value, onChange, allowEmpty, emptyLabel }: { value: string; onChange: (v: string) => void; allowEmpty?: boolean; emptyLabel?: string }) {
  const { lang, t } = useI18n();
  const { central, rest } = useCountryOptions();
  const options = [...(allowEmpty ? [{ v: "", label: emptyLabel ?? "—" }] : []), ...[...central, ...rest].map((c) => ({ v: c, label: countryName(c, lang) }))];
  return <Pick value={value} onChange={onChange} options={options} label={emptyLabel ?? "—"} search={t("common.search")} />;
}

export function validateBirth(iso: string, t: (k: string) => string): string | null {
  if (!iso) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return t("err.date");
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return t("err.date");
  const age = (Date.now() - d.getTime()) / 31_557_600_000;
  if (age < 8 || age > 26) return t("err.age");
  return null;
}

// only what the first results need; the rest is asked later, by Ustoz or on the profile page
const STEPS = ["x.q2", "x.q3", "x.q4", "x.q5"] as const;

/** Grade and country chosen on the home page before signing up. */
function picked(): { grade: string; country: string } {
  try {
    const v = JSON.parse(localStorage.getItem(PICK_KEY) ?? "{}") as { grade?: number; country?: string };
    return { grade: v.grade ? String(v.grade) : "", country: v.country ?? "" };
  } catch {
    return { grade: "", country: "" };
  }
}

export function Onboarding() {
  const { t, lang } = useI18n();
  const { profile, setProfile } = useSession();
  const nav = useNavigate();
  const p = profile as Profile;
  const [step, setStep] = useState(0);
  const [gender, setGender] = useState<"female" | "male" | "unspecified" | "">("");
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const [birth, setBirth] = useState(p.birthDate ?? "");
  const [country, setCountry] = useState(p.country ?? picked().country);
  const [grade, setGrade] = useState(p.grade ? String(p.grade) : picked().grade);
  const [gradYear, setGradYear] = useState<number | null>(p.graduationYear ?? null);
  const [interests, setInterests] = useState<Interest[]>(p.interests);
  const [consent, setConsent] = useState(false);
  const all = useAsync(() => get<{ items: OpportunityListItem[] }>("/opportunities"), []);
  const [find, setFind] = useState<string | null>(null);
  const [dmy, setDmy] = useState(() => (p.birthDate ? p.birthDate.split("-").reverse() : ["", "", ""]));

  const birthErr = validateBirth(birth, t);
  const young = !!birth && !birthErr && (Date.now() - new Date(birth).getTime()) / 31_557_600_000 < 16;
  const age = birth && !birthErr ? Math.floor((Date.now() - new Date(birth).getTime()) / 31_557_600_000) : 0;
  const ready = age >= 10 && age <= 25 && !!grade && !!country;
  const live = useAsync(async () => (ready ? get<{ open: unknown[] }>(`/check?grade=${grade}&age=${age}&country=${country}`) : null), [ready, age, grade, country]);
  const { central } = useCountryOptions();
  const ok = [!!birth && !birthErr && (!young || consent), !!grade, !!country, !!interests.length][step];
  const last = STEPS.length - 1;
  const thisYear = new Date().getFullYear();

  const next = async () => {
    setError(null);
    if (!ok) return setTried(true);
    setTried(false);
    if (step < last) return setStep(step + 1);
    setBusy(true);
    try {
      const r = await put<{ profile: Profile }>("/profile", {
        birthDate: birth,
        country,
        grade: grade === "none" ? null : Number(grade),
        graduationYear: grade === "none" ? null : gradYear,
        interests,
        onboarded: true,
      });
      setProfile(r.profile);
      nav("/");
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };

  const w = {
    ru: { h: "Твоя карточка ученика", birth: "Дата рождения", grade: "Класс", no: "Не в школе", year: "Год окончания", country: "Страна", int: "Интересы", consent: "Мне разрешил родитель или опекун", go: "Сохранить и открыть кабинет", open: "Открыто для тебя", wait: "Заполни дату рождения, класс и страну: список появится здесь.", miss: "Заполни все строки." },
    en: { h: "Your student card", birth: "Birth date", grade: "Grade", no: "Not at school", year: "Graduation year", country: "Country", int: "Interests", consent: "A parent or guardian agreed", go: "Save and open dashboard", open: "Open to you", wait: "Add birth date, grade and country to see the list.", miss: "Fill in every row." },
    uz: { h: "O‘quvchi kartang", birth: "Tug‘ilgan sana", grade: "Sinf", no: "Maktabda emas", year: "Bitirish yili", country: "Davlat", int: "Qiziqishlar", consent: "Ota-onam rozi", go: "Saqlash va kabinetni ochish", open: "Senga ochiq", wait: "Sana, sinf va davlatni kiriting: ro‘yxat shu yerda chiqadi.", miss: "Barcha qatorlarni to‘ldiring." },
  }[lang];
  const valid = !!birth && !birthErr && (!young || consent) && !!grade && !!country && interests.length > 0;
  const open = (ready && (live.data?.open as { id: string; short: string; deadline?: string | null }[] | undefined)) || null;
  const save = async () => {
    setError(null);
    if (!valid) return setTried(true);
    setBusy(true);
    try {
      const r = await put<{ profile: Profile }>("/profile", { gender: gender || null, birthDate: birth, country, grade: grade === "none" ? null : Number(grade), graduationYear: grade === "none" ? null : gradYear, interests, onboarded: true });
      setProfile(r.profile);
      nav("/");
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  const chip = (on: boolean, text: string, click: () => void, key: string) => (
    <button type="button" key={key} aria-pressed={on} onClick={click}>{text}</button>
  );

  const x = {
    ru: { q: ["Когда у тебя день рождения?", "В каком ты классе?", "Где ты живёшь?", "Что тебе интересно?"], last: "Вот что открыто для тебя", next: "Продолжить", back: "Назад", dmy: ["День", "Месяц", "Год"], card: "Карточка ученика" },
    en: { q: ["When were you born?", "What grade are you in?", "Where do you live?", "What are you into?"], last: "Here is what is open to you", next: "Continue", back: "Back", dmy: ["Day", "Month", "Year"], card: "Student card" },
    uz: { q: ["Qachon tug‘ilgansan?", "Nechanchi sinfdasan?", "Qayerda yashaysan?", "Nimaga qiziqasan?"], last: "Senga ochiq dasturlar", next: "Davom etish", back: "Orqaga", dmy: ["Kun", "Oy", "Yil"], card: "O‘quvchi kartasi" },
  }[lang];
  const okStep = [!!birth && !birthErr && (!young || consent), !!grade, !!country, interests.length > 0, !!gender, true][step];
  const part = (n: number, v: string) => {
    const next = dmy.map((old, k) => (k === n ? v.replace(/\D/g, "") : old));
    let [dd, mm, yy] = next;
    if (mm.length && (+mm > 12 || mm === "00")) mm = +mm > 12 ? "12" : "01";
    if (yy.length && !"20".startsWith(yy.slice(0, 2))) yy = "20";
    const max = mm ? new Date(yy.length === 4 ? +yy : 2012, +mm, 0).getDate() : 31;
    if (dd && +dd > max) dd = String(max);
    if (dd === "00") dd = "01";
    setDmy([dd, mm, yy]);
    setBirth(dd && mm && yy.length === 4 ? `${yy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}` : "");
  };

  /* the real catalogue, struck through as answers rule programmes out */
  const years = birth && !birthErr ? age : null;
  const g = grade && grade !== "none" ? Number(grade) : null;
  const wall = (all.data?.items ?? []).map(({ opportunity: o }) => {
    const a = o.eligibility.age;
    const gr = o.eligibility.grades as { min?: number | null; max?: number | null } | null | undefined;
    let ok = true;
    if (years != null) {
      const min = o.audience?.min ?? a?.min;
      const max = o.audience?.max ?? a?.max;
      if ((min != null && years < min) || (max != null && years > max)) ok = false;
      if (years < 14 && min == null && !gr) ok = false;
    }
    if (g != null && gr && ((gr.min != null && g < gr.min) || (gr.max != null && g > gr.max))) ok = false;
    if (birth && ((a?.bornFrom && birth < a.bornFrom) || (a?.bornTo && birth > a.bornTo))) ok = false;
    if (country && o.audience?.countries && !o.audience.countries.includes(country)) ok = false;
    return { id: o.id, name: o.name, ok };
  });

  return (
    <div className="flow">
      <Orb />
      <Stage extra={step === 3 ? Math.max(0, interests.length - 3) : 0} text={[years != null ? String(years) : "?", g ? String(g) : "?", country || "?", interests.length ? "★".repeat(Math.min(interests.length, 3)) : "?", gender === "female" ? "@f" : gender === "male" ? "@m" : gender ? "@x" : "?", String(wall.filter((o) => o.ok).length)][step]} />
      <header>
        <b><Link to="/" state={{ home: true }} className="f-home"><BrandMark />Student<i>Rise</i></Link></b>
        <ol aria-label={`${step + 1} / 6`}>{[0, 1, 2, 3, 4, 5].map((n) => <li key={n} className={n <= step ? "on" : ""} />)}</ol>
        <LangSwitch />
      </header>
      <form key={step} onSubmit={(e) => (e.preventDefault(), okStep && (step < 5 ? setStep(step + 1) : void save()))}>
        <h1>{step === 4 ? { ru: "Твой пол?", en: "Your gender?", uz: "Jinsing?" }[lang] : (x.q[step] ?? x.last)}</h1>
        {step === 0 && (
          <div className="f-date">
            {x.dmy.map((label, n) => (
              <label key={label}>
                <input inputMode="numeric" enterKeyHint={n < 2 ? "next" : "done"} autoFocus={n === 0} maxLength={n === 2 ? 4 : 2} value={dmy[n]} placeholder={["14", "05", "2010"][n]} onChange={(e) => part(n, e.target.value)}
                  onKeyDown={(e) => {
                    // Enter walks day → month → year; on the year it submits the form
                    if (e.key !== "Enter" || n === 2) return;
                    e.preventDefault();
                    if (dmy[n]) e.currentTarget.closest(".f-date")?.querySelectorAll("input")[n + 1]?.focus();
                  }} />
                <span>{label}</span>
              </label>
            ))}
          </div>
        )}
        {step === 0 && birth && birthErr && <p role="alert">{birthErr}</p>}
        {step === 0 && young && <label className="f-consent"><input type="checkbox" checked={consent} onChange={() => setConsent(!consent)} /> {w.consent}</label>}
        {step === 1 && <div className="f-tiles five">{["5", "6", "7", "8", "9", "10", "11", "12", "none"].map((g) => chip(grade === g, g === "none" ? w.no : g, () => setGrade(g), g))}</div>}
        {step === 2 && (
          <div className="f-tiles four">
            {["UZ", "KZ", "KG", "TJ", "TM", "TR", "AZ", "RU"].map((c) => chip(country === c, countryName(c, lang), () => setCountry(c), c))}
          </div>
        )}
        {step === 2 && (
          <div className="f-search">
            <input type="search" value={find ?? ""} onFocus={() => setFind(find ?? "")} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setFind(null)}
              placeholder={country && !["UZ", "KZ", "KG", "TJ", "TM", "TR", "AZ", "RU"].includes(country) ? countryName(country, lang) : t("country.other")} aria-label={t("country.other")} />
            {find !== null && (
              <div>
                {ISO_COUNTRIES.filter((c) => countryName(c, lang).toLowerCase().includes(find.toLowerCase()))
                  .sort((a, b) => countryName(a, lang).localeCompare(countryName(b, lang), lang))
                  .map((c) => chip(country === c, countryName(c, lang), () => (setCountry(c), setFind(null)), c))}
              </div>
            )}
          </div>
        )}
        {step === 3 && <InterestPick value={interests} onChange={setInterests} lang={lang} />}
        {step === 4 && (
          <div className="f-tiles">
            {(["female", "male", "unspecified"] as const).map((v) => chip(gender === v, { female: { ru: "Женский", en: "Female", uz: "Ayol" }, male: { ru: "Мужской", en: "Male", uz: "Erkak" }, unspecified: { ru: "Не хочу указывать", en: "Prefer not to say", uz: "Aytishni istamayman" } }[v][lang], () => setGender(v), v))}
          </div>
        )}
        {step === 5 && <ul className="f-list">{wall.filter((o) => o.ok).map((o) => <li key={o.id}>{o.name}</li>)}</ul>}
        {error && <p role="alert">{error.message}</p>}
        <div className="f-nav">
          {step > 0 && <button type="button" onClick={() => setStep(step - 1)}>{x.back}</button>}
          <button type="submit" className="f-go" disabled={!okStep || busy}>{step < 5 ? x.next : w.go}</button>
        </div>
      </form>
      <Link className="f-privacy" to="/privacy" target="_blank" rel="noreferrer">{t("x.privacy")}</Link>
    </div>
  );
}
