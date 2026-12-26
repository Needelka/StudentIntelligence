import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { INTERESTS, type Interest, type Profile } from "../../shared/schema";
import { ISO_COUNTRIES, countryName, interestLabel } from "../../shared/labels";
import { Field, Icon, Spinner, BrandMark, ErrorNote } from "../components/ui";
import { HeroLines } from "../components/HeroLines";
import { useI18n } from "../i18n";
import { put, cx } from "../lib";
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
  return (
    <select className="select" value={value} onChange={(e) => onChange(e.target.value)}>
      {allowEmpty && <option value="">{emptyLabel ?? "—"}</option>}
      <optgroup label={t("country.central")}>
        {central.map((c) => (
          <option key={c} value={c}>
            {countryName(c, lang)}
          </option>
        ))}
      </optgroup>
      <optgroup label={t("country.other")}>
        {rest.map((c) => (
          <option key={c} value={c}>
            {countryName(c, lang)}
          </option>
        ))}
      </optgroup>
    </select>
  );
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

  const birthErr = validateBirth(birth, t);
  const need = t("sr.required");
  const aboutOk = !!name.trim() && !!birth && !birthErr && !!country && !!citizenship && !!grade;

  const next = async () => {
    setTried(true);
    setError(null);
    if (step === 0) {
      if (!aboutOk) return;
      setTried(false);
      return setStep(1);
    }
    if (!interests.length) return;
    setBusy(true);
    try {
      const r = await put<{ profile: Profile }>("/profile", {
        displayName: name.trim(),
        birthDate: birth,
        country,
        citizenship,
        grade: grade === "none" ? null : Number(grade),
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
    <div className="shell dz dz-solo">
      <div className="dz-bg" aria-hidden>
        <HeroLines />
      </div>
      <form
        className="sr-onb"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void next();
        }}
      >
        <div className="dz-meter">
          <BrandMark />
          <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={2} aria-valuenow={step + 1}>
            <i style={{ width: `${((step + 1) / 2) * 100}%` }} />
          </div>
          <b>{step + 1}/2</b>
        </div>
        <h1>{t(step === 0 ? "sr.onb1" : "sr.onb2")}</h1>

        {step === 0 ? (
          <div className="form-grid">
            <Field label={t("f.name")} className="span2" error={tried && !name.trim() ? need : null}>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus />
            </Field>
            <Field label={t("f.birth")} error={birthErr ?? (tried && !birth ? need : null)}>
              <input className="input" type="date" value={birth} onChange={(e) => setBirth(e.target.value)} max={new Date().toISOString().slice(0, 10)} />
            </Field>
            <Field label={t("f.grade")} error={tried && !grade ? need : null}>
              <select className="select" value={grade} onChange={(e) => setGrade(e.target.value)}>
                <option value="">{t("sr.choose")}</option>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
                <option value="none">{t("sr.noSchool")}</option>
              </select>
            </Field>
            <Field label={t("f.country")} error={tried && !country ? need : null}>
              <CountrySelect value={country} onChange={setCountry} allowEmpty emptyLabel={t("sr.choose")} />
            </Field>
            <Field label={t("f.citizenship")} error={tried && !citizenship ? need : null}>
              <CountrySelect value={citizenship} onChange={setCitizenship} allowEmpty emptyLabel={t("sr.choose")} />
            </Field>
          </div>
        ) : (
          <>
            <div className="sr-picks" role="group" aria-label={t("f.interests")}>
              {INTERESTS.map((i) => {
                const on = interests.includes(i);
                return (
                  <button key={i} type="button" className={cx("sr-pick", on && "on")} aria-pressed={on} onClick={() => setInterests(on ? interests.filter((x) => x !== i) : [...interests, i])}>
                    {on && <Icon name="check" size={14} />}
                    {interestLabel(i, lang)}
                  </button>
                );
              })}
            </div>
            {tried && !interests.length && <p className="sr-err" role="alert">{t("sr.pickOne")}</p>}
          </>
        )}

        {error && <ErrorNote error={error} />}

        <div className="sr-onb-foot">
          {step === 1 && (
            <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => setStep(0)}>
              <Icon name="back" /> {t("common.back")}
            </button>
          )}
          <button className="btn btn-accent" disabled={busy}>
            {busy ? <Spinner /> : step === 0 ? t("common.next") : t("sr.start")}
          </button>
        </div>
      </form>
    </div>
  );
}
