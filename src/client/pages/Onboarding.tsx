import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { INTERESTS, type Interest, type Profile } from "../../shared/schema";
import { ISO_COUNTRIES, countryName, interestLabel } from "../../shared/labels";
import { Spinner, BrandMark, ErrorNote } from "../components/ui";
import { PickInput } from "../components/PickInput";
import { LangSwitch } from "../components/LangSwitch";
import { Logo, SKILL_LOGOS } from "../x/brand";
import { BirthPick } from "../x/Dates";
import { Pick } from "../x/Pick";
import { Lines } from "../x/Lines";
import { LANGUAGE_OPTIONS, SKILL_OPTIONS, optionLabel, type Option } from "../../shared/options";
import { useI18n } from "../i18n";
import { put, cx } from "../lib";
import { useSession } from "../session";

const CENTRAL_ASIA = ["UZ", "KZ", "KG", "TJ", "TM"];

const BY_INTEREST: Record<string, string[]> = {
  science: ["Research", "Physics", "Chemistry", "Biology", "Data analysis", "Writing"],
  space: ["Astronomy", "Physics", "Mathematics", "Research"],
  math: ["Mathematics", "Problem solving", "Physics"],
  entrepreneurship: ["Entrepreneurship", "Public speaking", "Marketing", "Project management"],
  leadership: ["Leadership", "Teamwork", "Volunteering", "Debate"],
};
/** Skills that match the chosen interests come first. */
function byInterest(list: readonly Option[], interests: string[]): readonly Option[] {
  if (list !== SKILL_OPTIONS) return list;
  const first = interests.flatMap((i) => BY_INTEREST[i] ?? []);
  const rank = (o: Option) => (first.includes(o[0]) ? 0 : 1);
  return [...list].sort((a, b) => rank(a) - rank(b));
}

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

const STEPS = ["x.q1", "x.q2", "x.q3", "x.q4", "x.q5", "x.q6", "x.q7"] as const;

export function Onboarding() {
  const { t, lang } = useI18n();
  const { profile, setProfile } = useSession();
  const nav = useNavigate();
  const p = profile as Profile;
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const [name, setName] = useState(p.displayName);
  const [birth, setBirth] = useState(p.birthDate ?? "");
  const [country, setCountry] = useState(p.country ?? "");
  const [citizenship, setCitizenship] = useState(p.citizenship ?? "");
  const [grade, setGrade] = useState(p.grade ? String(p.grade) : "");
  const [interests, setInterests] = useState<Interest[]>(p.interests);
  const [languages, setLanguages] = useState<string[]>(p.languages);
  const [skills, setSkills] = useState<string[]>(p.skills);

  const birthErr = validateBirth(birth, t);
  const { central } = useCountryOptions();
  const ok = [!!name.trim(), !!birth && !birthErr, !!grade, !!country && !!citizenship, !!interests.length, !!languages.length, true][step];
  const last = STEPS.length - 1;

  const next = async () => {
    setError(null);
    if (!ok) return setTried(true);
    setTried(false);
    if (step < last) return setStep(step + 1);
    setBusy(true);
    try {
      const r = await put<{ profile: Profile }>("/profile", {
        displayName: name.trim(),
        birthDate: birth,
        country,
        citizenship,
        grade: grade === "none" ? null : Number(grade),
        interests,
        languages,
        skills,
        onboarded: true,
      });
      setProfile(r.profile);
      nav("/ustoz");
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

  const picks = (options: readonly Option[], value: string[], set: (v: string[]) => void, label: string, max: number) => (
    <>
      <div className="x-chips">
        {[...byInterest(options, interests).slice(0, options === SKILL_OPTIONS ? 12 : 8), ...byInterest(options, interests).slice(options === SKILL_OPTIONS ? 12 : 8).filter((o) => value.includes(o[0]))].map((o) => {
          const on = value.includes(o[0]);
          return (
            <button key={o[0]} type="button" className={cx("x-opt", on && "on")} aria-pressed={on} disabled={!on && value.length >= max} onClick={() => flip(value, set, o[0])}>
              {options === SKILL_OPTIONS && SKILL_LOGOS[o[0]]?.map((l) => <Logo key={l} id={l} size={24} />)}
              {optionLabel(o, lang)}
            </button>
          );
        })}
      </div>
      <PickInput options={options} value={value} onChange={set} label={label} max={max} />
    </>
  );

  return (
    <div className="shell dz x x-onb">
      <Lines />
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
      <a href="/privacy" target="_blank" rel="noreferrer">{t("p.link")}</a>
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
        <h1 className="x-title">{t(STEPS[step]!, { name: name.trim() })}</h1>
        <section className="x-frame">
          <div className="x-progress" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1}>
            {STEPS.map((k, i) => (
              <i key={k} className={cx(i <= step && "on")} />
            ))}
          </div>

          {step === 0 && <input className="x-huge" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus aria-label={t("f.name")} />}
          {step === 1 && <BirthPick value={birth} onChange={setBirth} />}
          {step === 2 && (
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
          )}
          {step === 3 && (
            <>
              {places(country, setCountry, t("f.country"))}
              {places(citizenship, setCitizenship, t("f.citizenship"))}
            </>
          )}
          {step === 4 && (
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
          {step === 5 && picks(LANGUAGE_OPTIONS, languages, setLanguages, t("f.languages"), 10)}
          {step === 6 && (
            <>
              {picks(SKILL_OPTIONS, skills, setSkills, t("f.skills"), 20)}
              <p className="x-hint">{t("sr.skillsLater")}</p>
            </>
          )}

          {(tried && !ok) || (step === 1 && birthErr) ? (
            <p className="x-err" role="alert">
              {step === 1 && birthErr ? birthErr : t(step >= 4 ? "sr.pickOne" : "sr.required")}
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
