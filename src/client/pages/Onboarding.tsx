import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { INTERESTS, type Interest, type Profile } from "../../shared/schema";
import { ISO_COUNTRIES, countryName, interestLabel } from "../../shared/labels";
import { Spinner, BrandMark, ErrorNote } from "../components/ui";
import { LangSwitch } from "../components/LangSwitch";
import { Pick } from "../x/Pick";
import { useI18n } from "../i18n";
import { put, get, useAsync } from "../lib";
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
const L = {
  en: { h: "Your profile", sub: "Four answers. The list of programmes updates as you type.", interests: "Interests", pickGrade: "Choose", open: "programmes meet the published rules", check: "to check", wait: "Add birth date, grade and country to see them.", go: "Show my programmes" },
  ru: { h: "Твой профиль", sub: "Четыре ответа. Список программ меняется по мере заполнения.", interests: "Интересы", pickGrade: "Выбери", open: "программ подходят по опубликованным правилам", check: "нужно проверить", wait: "Укажи дату рождения, класс и страну, чтобы увидеть их.", go: "Показать мои программы" },
  uz: { h: "Profiling", sub: "To\u2018rtta javob. Dasturlar ro\u2018yxati to\u2018ldirishing bilan yangilanadi.", interests: "Qiziqishlar", pickGrade: "Tanla", open: "ta dastur e\u2019lon qilingan qoidalarga mos", check: "tasi tekshirilishi kerak", wait: "Ko\u2018rish uchun tug\u2018ilgan sana, sinf va davlatni kirit.", go: "Dasturlarimni ko\u2018rsatish" },
};

export function Onboarding() {
  const { t, lang } = useI18n();
  const { profile, setProfile } = useSession();
  const nav = useNavigate();
  const p = profile as Profile;
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [birth, setBirth] = useState(p.birthDate ?? "");
  const [country, setCountry] = useState(p.country ?? "");
  const [grade, setGrade] = useState(p.grade ? String(p.grade) : "");
  const [gradYear, setGradYear] = useState<number | null>(p.graduationYear ?? null);
  const [interests, setInterests] = useState<Interest[]>(p.interests);
  const [consent, setConsent] = useState(false);
  const { central, rest } = useCountryOptions();
  const l = L[lang];

  const birthErr = validateBirth(birth, t);
  const years = birth && !birthErr ? (Date.now() - new Date(birth).getTime()) / 31_557_600_000 : 0;
  const young = years > 0 && years < 16;
  const age = Math.floor(years);
  const ready = age >= 10 && age <= 25 && !!grade && !!country;
  const live = useAsync(async () => (ready ? get<{ passList: { id: string; name: string; closed: boolean }[]; unclearList: { closed: boolean }[] }>(`/check?grade=${grade}&age=${age}&country=${country}`) : null), [ready, age, grade, country]);
  const open = (live.data?.passList ?? []).filter((o) => !o.closed);
  const unclear = (live.data?.unclearList ?? []).filter((o) => !o.closed).length;
  const thisYear = new Date().getFullYear();
  const bad = {
    birth: birthErr ?? (!birth ? t("sr.required") : young && !consent ? t("x.needConsent") : ""),
    grade: grade ? "" : t("sr.required"),
    country: country ? "" : t("sr.required"),
    interests: interests.length ? "" : t("sr.pickOne"),
  };
  const err = (k: keyof typeof bad) => ((tried || (k === "birth" && birthErr)) && bad[k] ? <p className="ob-err" role="alert">{bad[k]}</p> : null);

  const save = async () => {
    setError(null);
    if (Object.values(bad).some(Boolean)) return setTried(true);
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

  return (
    <div className="ob">
      <header><span className="ob-brand"><BrandMark /> StudentRise</span><div className="shell dz x ob-lang"><LangSwitch /></div></header>
      <form noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <h1>{l.h}</h1>
        <p className="ob-sub">{l.sub}</p>

        <div className="ob-line">
          <label htmlFor="ob-birth">{t("x.q2", { name: p.displayName })}</label>
          <div>
            <input id="ob-birth" type="date" value={birth} min={`${thisYear - 25}-01-01`} max={`${thisYear - 8}-12-31`} onChange={(e) => setBirth(e.target.value)} />
            {young && (
              <label className="ob-check"><input type="checkbox" checked={consent} onChange={() => setConsent(!consent)} /> <span>{t("x.consent")}</span></label>
            )}
            {err("birth")}
          </div>
        </div>

        <div className="ob-line">
          <label htmlFor="ob-grade">{t("x.q3", { name: p.displayName })}</label>
          <div className="ob-two">
            <select id="ob-grade" value={grade} onChange={(e) => (setGrade(e.target.value), setGradYear(null))}>
              <option value="">{l.pickGrade}</option>
              {Array.from({ length: 12 }, (_, i) => String(i + 1)).map((g) => <option key={g}>{g}</option>)}
              <option value="none">{t("sr.noSchool")}</option>
            </select>
            {grade && grade !== "none" && (
              <select value={gradYear ?? ""} aria-label={t("x.gradYear")} onChange={(e) => setGradYear(Number(e.target.value) || null)}>
                <option value="">{t("x.gradYear")}</option>
                {Array.from({ length: 12 }, (_, i) => thisYear + i).map((y) => <option key={y}>{y}</option>)}
              </select>
            )}
            {err("grade")}
          </div>
        </div>

        <div className="ob-line">
          <label htmlFor="ob-country">{t("f.country")}</label>
          <div>
            <select id="ob-country" value={country} onChange={(e) => setCountry(e.target.value)}>
              <option value="">{l.pickGrade}</option>
              {[...central, ...rest].map((c) => <option key={c} value={c}>{countryName(c, lang)}</option>)}
            </select>
            {err("country")}
          </div>
        </div>

        <div className="ob-line">
          <span>{l.interests}</span>
          <div>
            <div className="ob-chips" role="group" aria-label={l.interests}>
              {INTERESTS.map((i) => (
                <button key={i} type="button" aria-pressed={interests.includes(i)} onClick={() => setInterests(interests.includes(i) ? interests.filter((x) => x !== i) : [...interests, i])}>
                  {interestLabel(i, lang)}
                </button>
              ))}
            </div>
            {err("interests")}
          </div>
        </div>

        <p className="ob-sub">{!p.email && t("x.guestNote") + " "}<Link to="/privacy">{t("x.privacy.read")}</Link></p>
        {error && <ErrorNote error={error} />}

        <footer>
          <div aria-live="polite">
            {ready && live.data ? <><b>{open.length}</b> {l.open}<small>+{unclear} {l.check} · {open.slice(0, 3).map((o) => o.name).join(" · ")}</small></> : <small>{l.wait}</small>}
          </div>
          <button className="ob-go" disabled={busy}>{busy ? <Spinner /> : l.go} →</button>
        </footer>
      </form>
    </div>
  );
}
