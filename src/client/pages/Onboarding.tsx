import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ACHIEVEMENT_KINDS, INTERESTS, type AchievementKind, type Interest, type Profile } from "../../shared/schema";
import { ISO_COUNTRIES, countryName, interestLabel } from "../../shared/labels";
<<<<<<< HEAD
import { Field, Icon, Spinner, TagInput, BrandMark, ErrorNote } from "../components/ui";
=======
import { Field, Icon, Spinner, TagInput, ErrorNote } from "../components/ui";
>>>>>>> 321ce1c77ad05757258fb48ebdc2b66e2f583a13
import { useI18n } from "../i18n";
import { post, put, cx } from "../lib";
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
  const [error, setError] = useState<Error | null>(null);

  const [name, setName] = useState(p.displayName);
  const [birth, setBirth] = useState(p.birthDate ?? "");
  const [country, setCountry] = useState(p.country ?? "UZ");
  const [citizenship, setCitizenship] = useState(p.citizenship ?? "");
  const [grade, setGrade] = useState(p.grade ? String(p.grade) : "");
  const [languages, setLanguages] = useState<string[]>(p.languages);
  const [interests, setInterests] = useState<Interest[]>(p.interests);
  const [skills, setSkills] = useState<string[]>(p.skills);
  const [goals, setGoals] = useState(p.goals);
  const [projects, setProjects] = useState(p.currentProjects);
  const [aTitle, setATitle] = useState("");
  const [aKind, setAKind] = useState<AchievementKind>("competition");

  const birthErr = validateBirth(birth, t);
<<<<<<< HEAD
=======
  const steps = [t("onb.s1"), t("onb.s2"), t("onb.s3")];
>>>>>>> 321ce1c77ad05757258fb48ebdc2b66e2f583a13

  const save = async (final: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const body = {
        displayName: name.trim() || t("onb.defaultName"),
        birthDate: birth && !birthErr ? birth : null,
        country: country || null,
        citizenship: citizenship || country || null,
        grade: grade ? Number(grade) : null,
        languages,
        interests,
        skills,
        goals,
        currentProjects: projects,
        onboarded: final ? true : p.onboarded,
      };
      const r = await put<{ profile: Profile }>("/profile", body);
      setProfile(r.profile);
      if (final && aTitle.trim()) {
        await post("/achievements", { kind: aKind, title: aTitle.trim(), tags: interests.slice(0, 3) });
      }
      return true;
    } catch (e) {
      setError(e as Error);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const next = async () => {
    if (step === 0 && !name.trim()) return setError(new Error(t("err.name")));
    if (step === 0 && birthErr) return setError(new Error(birthErr));
    if (step < 2) {
      if (await save(false)) setStep(step + 1);
    } else if (await save(true)) nav("/");
  };
  const skip = async () => {
    if (step < 2) setStep(step + 1);
    else if (await save(true)) nav("/");
  };

  return (
<<<<<<< HEAD
    <div className="shell dz dz-solo">
    <div className="page" style={{ maxWidth: 760 }}>
      <div className="dz-meter">
        <BrandMark />
        <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={3} aria-valuenow={step + 1}>
          <i style={{ width: `${((step + 1) / 3) * 100}%` }} />
        </div>
        <b>{step + 1}/3</b>
      </div>
      <div className="page-head">
                <h1 className="h1">{t(`onb.h${step + 1}`)}</h1>
        <p className="lede">{t(`onb.l${step + 1}`)}</p>
=======
    <div className="page" style={{ maxWidth: 860 }}>
      <div className="page-head">
                <h1 className="h1">{t(`onb.h${step + 1}`)}</h1>
        <p className="lede">{t(`onb.l${step + 1}`)}</p>
        <ol className="row" style={{ gap: 8 }} aria-label="steps">
          {steps.map((s, i) => (
            <li key={s} className={i === step ? "chip on" : "chip"} aria-current={i === step ? "step" : undefined} style={{ cursor: "default" }}>
              {s}
            </li>
          ))}
        </ol>
>>>>>>> 321ce1c77ad05757258fb48ebdc2b66e2f583a13
      </div>

      <div className="stack-lg" >
        {step === 0 && (
          <div className="form-grid">
            <Field label={t("f.name")} className="span2">
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus />
            </Field>
            <Field label={t("f.birth")} hint={t("f.birth.hint")} error={birthErr}>
              <input className="input" type="date" value={birth} onChange={(e) => setBirth(e.target.value)} aria-invalid={!!birthErr} max={new Date().toISOString().slice(0, 10)} />
            </Field>
            <Field label={t("f.grade")} hint={t("f.grade.hint")}>
              <select className="select" value={grade} onChange={(e) => setGrade(e.target.value)}>
                <option value="">—</option>
                {[6, 7, 8, 9, 10, 11, 12].map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("f.country")}>
              <CountrySelect value={country} onChange={setCountry} />
            </Field>
            <Field label={t("f.citizenship")} hint={t("f.citizenship.hint")}>
              <CountrySelect value={citizenship} onChange={setCitizenship} allowEmpty emptyLabel={t("f.sameAsCountry")} />
            </Field>
            <Field label={t("f.languages")} className="span2" hint={t("f.tags.hint")}>
              <TagInput value={languages} onChange={setLanguages} placeholder={t("f.languages.ph")} max={10} />
            </Field>
          </div>
        )}

        {step === 1 && (
          <div className="stack-lg">
            <div className="stack">
              <span className="label">{t("f.interests")}</span>
              <div className="chips" role="group" aria-label={t("f.interests")}>
                {INTERESTS.map((i) => (
                  <button key={i} type="button" className={cx("chip", interests.includes(i) && "on")} aria-pressed={interests.includes(i)} onClick={() => setInterests(interests.includes(i) ? interests.filter((x) => x !== i) : [...interests, i])}>
                    {interests.includes(i) && <Icon name="check" size={13} />}
                    {interestLabel(i, lang)}
                  </button>
                ))}
              </div>
            </div>
            <Field label={t("f.skills")} hint={t("f.tags.hint")}>
              <TagInput value={skills} onChange={setSkills} placeholder={t("f.skills.ph")} max={30} />
            </Field>
          </div>
        )}

        {step === 2 && (
          <div className="form-grid">
            <Field label={t("f.achievement")} hint={t("f.achievement.hint")} className="span2">
              <div className="row" style={{ flexWrap: "nowrap" }}>
                <select className="select" style={{ width: 170, flex: "none" }} value={aKind} onChange={(e) => setAKind(e.target.value as AchievementKind)} aria-label={t("g.kind")}>
                  {ACHIEVEMENT_KINDS.map((k) => (
                    <option key={k} value={k}>
                      {t(`kind.${k}`)}
                    </option>
                  ))}
                </select>
                <input className="input" value={aTitle} onChange={(e) => setATitle(e.target.value)} maxLength={120} placeholder={t("f.achievement.ph")} />
              </div>
            </Field>
            <Field label={t("f.projects")} className="span2">
              <textarea className="textarea" rows={2} value={projects} onChange={(e) => setProjects(e.target.value)} maxLength={800} />
            </Field>
            <Field label={t("f.goals")} className="span2" hint={t("f.goals.hint")}>
              <textarea className="textarea" rows={3} value={goals} onChange={(e) => setGoals(e.target.value)} maxLength={800} />
            </Field>
          </div>
        )}

        {error && <ErrorNote error={error} />}

        <div className="row between" style={{ paddingTop: 12 }}>
          <button className="btn btn-ghost" disabled={step === 0 || busy} onClick={() => setStep(step - 1)}>
            <Icon name="back" /> {t("common.back")}
          </button>
          <div className="row">
            {step > 0 && (
              <button className="btn btn-quiet" disabled={busy} onClick={skip}>
                {t("onb.skip")}
              </button>
            )}
            <button className="btn btn-accent" disabled={busy} onClick={next}>
              {busy ? <Spinner /> : step < 2 ? t("common.next") : t("onb.finish")}
             
            </button>
          </div>
        </div>
        <p className="hint">{t("onb.privacy")}</p>
      </div>
    </div>
<<<<<<< HEAD
    </div>
=======
>>>>>>> 321ce1c77ad05757258fb48ebdc2b66e2f583a13
  );
}
