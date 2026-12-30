import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { INTERESTS, type Interest, type Profile } from "../../shared/schema";
import { ISO_COUNTRIES, countryName, interestLabel } from "../../shared/labels";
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

export function Onboarding() {
  const { t, lang } = useI18n();
  const { profile, setProfile } = useSession();
  const nav = useNavigate();
  const p = profile as Profile;
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const [birth, setBirth] = useState(p.birthDate ?? "");
  const [country, setCountry] = useState(p.country ?? "");
  const [grade, setGrade] = useState(p.grade ? String(p.grade) : "");
  const [gradYear, setGradYear] = useState<number | null>(p.graduationYear ?? null);
  const [interests, setInterests] = useState<Interest[]>(p.interests);
  const [consent, setConsent] = useState(false);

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

  const flip = <T,>(list: T[], set: (v: T[]) => void, v: T) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const places = (value: string, set: (v: string) => void, label: string) => (
    <fieldset className="x-places">
      <legend>{label}</legend>
      <div>
        {central.map((c) => (
          <button key={c} type="button" className={cx("x-opt", value === c && "on")} aria-pressed={value === c} onClick={() => set(c)}>
            {countryName(c, lang)}
          </button>
        ))}
        <CountrySelect value={central.includes(value) ? "" : value} onChange={set} allowEmpty emptyLabel={t("country.other")} />
      </div>
    </fieldset>
  );

  return (
    <div className="shell dz x x-onb">
      <aside className="n-rail">
        <p>{{ uz: "Hozir ochiq dasturlar", ru: "Программ открыто сейчас", en: "Programs open right now" }[lang]}</p>
        <b aria-live="polite">{ready && live.data ? live.data.open.length : "—"}</b>
        <p>{{ uz: "Yosh, sinf va davlatni kiriting: son o‘zgaradi.", ru: "Укажи возраст, класс и страну, и число появится.", en: "Add age, grade and country to see the number." }[lang]}</p>
      </aside>
      <header className="x-top">
        <span className="x-brand">
          <BrandMark />
          <span>
            Student<i>Rise</i>
          </span>
        </span>
        <div className="x-tools">
          <LangSwitch />
        </div>
      </header>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void next();
        }}
      >
        <p className="x-count">
          {step + 1} / {STEPS.length}
        </p>
        <h1 className="x-title">{t(STEPS[step]!, { name: p.displayName })}</h1>
        <section className="x-frame">
          <div className="x-progress" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1}>
            {STEPS.map((k, i) => (
              <i key={k} className={cx(i <= step && "on")} />
            ))}
          </div>

          {step === 0 && (
            <>
              <BirthPick value={birth} onChange={setBirth} />
              {young && (
                <label className="x-consent">
                  <input type="checkbox" checked={consent} onChange={() => setConsent(!consent)} />
                  <span>{t("x.consent")}</span>
                </label>
              )}
              <p className="x-hint">
                {!p.email && t("x.guestNote") + " "}
                <Link to="/privacy">{t("x.privacy.read")}</Link>
              </p>
            </>
          )}
          {step === 1 && (
            <>
              <div className="x-numbers">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"].map((g) => (
                  <button key={g} type="button" className={cx("x-opt", grade === g && "on")} aria-pressed={grade === g} onClick={() => setGrade(g)}>
                    {g}
                  </button>
                ))}
                <button type="button" className={cx("x-opt", "wide", grade === "none" && "on")} aria-pressed={grade === "none"} onClick={() => setGrade("none")}>
                  {t("sr.noSchool")}
                </button>
              </div>
              {grade && grade !== "none" && (
                <fieldset className="x-places">
                  <legend>{t("x.gradYear")}</legend>
                  <div>
                    {Array.from({ length: 12 }, (_, i) => thisYear + 1 + i).slice(Math.max(0, 11 - Number(grade) - 1), Math.max(0, 11 - Number(grade) - 1) + 4).map((y) => (
                      <button key={y} type="button" className={cx("x-opt", gradYear === y && "on")} aria-pressed={gradYear === y} onClick={() => setGradYear(gradYear === y ? null : y)}>
                        {y}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
            </>
          )}
          {step === 2 && places(country, setCountry, t("f.country"))}
          {step === 3 && (
            <div className="x-options" role="group" aria-label={t("f.interests")}>
              {INTERESTS.map((i) => {
                const on = interests.includes(i);
                return (
                  <button key={i} type="button" className={cx("x-opt", on && "on")} aria-pressed={on} onClick={() => flip(interests, setInterests, i)}>
                    {interestLabel(i, lang)}
                  </button>
                );
              })}
            </div>
          )}

          {(tried && !ok) || (step === 0 && birthErr) ? (
            <p className="x-err" role="alert">
              {step === 0 && birthErr ? birthErr : t(step === 3 ? "sr.pickOne" : step === 0 && young ? "x.needConsent" : "sr.required")}
            </p>
          ) : null}
          {error && <ErrorNote error={error} />}

          <div className="x-foot">
            {step > 0 && (
              <button type="button" className="x-ghost" disabled={busy} onClick={() => (setTried(false), setStep(step - 1))}>
                ← {t("common.back")}
              </button>
            )}
            <button className="x-btn x-go" disabled={busy}>
              {busy ? <Spinner /> : `${t("common.next")} →`}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
