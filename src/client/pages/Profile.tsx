import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { INTERESTS, type Interest, type Profile as ProfileT } from "../../shared/schema";
import { interestLabel } from "../../shared/labels";
import { ConfirmModal, Field, Section, Spinner, TagInput, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, cx, get, put } from "../lib";
import { useProfile, useSession } from "../session";
import { CountrySelect, validateBirth } from "./Onboarding";

export function Profile() {
  const { t, lang } = useI18n();
  const p = useProfile();
  const { setProfile, logout, deleteAccount, status } = useSession();
  const toast = useToast();
  const nav = useNavigate();

  const [name, setName] = useState(p.displayName);
  const [birth, setBirth] = useState(p.birthDate ?? "");
  const [country, setCountry] = useState(p.country ?? "");
  const [citizenship, setCitizenship] = useState(p.citizenship ?? "");
  const [grade, setGrade] = useState(p.grade ? String(p.grade) : "");
  const [languages, setLanguages] = useState(p.languages);
  const [interests, setInterests] = useState<Interest[]>(p.interests);
  const [skills, setSkills] = useState(p.skills);
  const [goals, setGoals] = useState(p.goals);
  const [projects, setProjects] = useState(p.currentProjects);
  const [busy, setBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [showErr, setShowErr] = useState(false);

  const birthErr = validateBirth(birth, t);

  const dirty =
    name !== p.displayName ||
    (birth || null) !== p.birthDate ||
    (country || null) !== p.country ||
    (citizenship || null) !== p.citizenship ||
    (grade ? Number(grade) : null) !== p.grade ||
    JSON.stringify(languages) !== JSON.stringify(p.languages) ||
    JSON.stringify(interests) !== JSON.stringify(p.interests) ||
    JSON.stringify(skills) !== JSON.stringify(p.skills) ||
    goals !== p.goals ||
    projects !== p.currentProjects;

  const save = async () => {
    setShowErr(true);
    if (!name.trim() || birthErr) return;
    setBusy(true);
    try {
      const r = await put<{ profile: ProfileT }>("/profile", {
        displayName: name.trim(),
        birthDate: birth || null,
        country: country || null,
        citizenship: citizenship || null,
        grade: grade ? Number(grade) : null,
        languages,
        interests,
        skills,
        goals,
        currentProjects: projects,
      });
      setProfile(r.profile);
      toast(t("pf.saved"));
    } catch (e) {
      toast((e as ApiError).message, true);
    } finally {
      setBusy(false);
    }
  };

  const exportData = async () => {
    try {
      const [profile, growth, apps, essays] = await Promise.all([
        get("/profile"),
        get("/growth"),
        get("/applications"),
        get<{ essays: { id: number }[] }>("/essays"),
      ]);
      const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), ...(profile as object), ...(growth as object), ...(apps as object), ...(essays as object) }, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "student-intelligence-export.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <p className="eyebrow">{t("nav.profile")}</p>
        <h1 className="h1">{t("pf.h")}</h1>
        <p className="lede">{t("pf.lede")}</p>
      </div>

      {p.isDemo && (
        <div className="banner warn" style={{ marginBottom: 28 }}>
          <div>{t("pf.demo")}</div>
        </div>
      )}

      <Section n="01" label={t("pf.basics")}>
        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <Field label={t("f.name")} error={showErr && !name.trim() ? t("err.name") : null}>
            <input className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label={t("f.birth")} hint={t("f.birth.hint")} error={showErr ? birthErr : null}>
            <input type="date" className="input" value={birth} onChange={(e) => setBirth(e.target.value)} />
          </Field>
          <Field label={t("f.grade")} hint={t("f.grade.hint")}>
            <select className="select" value={grade} onChange={(e) => setGrade(e.target.value)}>
              <option value="">—</option>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("f.country")}>
            <CountrySelect value={country} onChange={setCountry} allowEmpty emptyLabel="—" />
          </Field>
          <Field label={t("f.citizenship")} hint={t("f.citizenship.hint")}>
            <CountrySelect value={citizenship} onChange={setCitizenship} allowEmpty emptyLabel="—" />
          </Field>
          <Field label={t("f.languages")}>
            <TagInput value={languages} onChange={setLanguages} placeholder={t("f.languages.ph")} max={10} />
          </Field>
          <div className="span2">
            <span className="label">{t("f.interests")}</span>
            <div className="chips" style={{ marginTop: 8 }}>
              {INTERESTS.map((i) => {
                const on = interests.includes(i);
                return (
                  <button type="button" key={i} className={cx("chip", on && "on")} aria-pressed={on} onClick={() => setInterests(on ? interests.filter((x) => x !== i) : interests.length < 10 ? [...interests, i] : interests)}>
                    {interestLabel(i, lang)}
                  </button>
                );
              })}
            </div>
          </div>
          <Field label={t("f.skills")} className="span2">
            <TagInput value={skills} onChange={setSkills} placeholder={t("f.skills.ph")} max={30} />
          </Field>
          <Field label={t("f.projects")} className="span2">
            <textarea className="textarea" rows={3} maxLength={800} value={projects} onChange={(e) => setProjects(e.target.value)} />
          </Field>
          <Field label={t("f.goals")} hint={t("f.goals.hint")} className="span2">
            <textarea className="textarea" rows={3} maxLength={800} value={goals} onChange={(e) => setGoals(e.target.value)} />
          </Field>
          <div className="row span2">
            <button className="btn btn-accent" disabled={busy || !dirty}>
              {busy ? <Spinner /> : t("common.save")}
            </button>
            {dirty && <span className="mono muted small">{t("ed.dirty")}</span>}
          </div>
        </form>
      </Section>

      <Section n="02" label={t("pf.system")}>
        <dl className="kv">
          <dt>{t("pf.ai")}</dt>
          <dd>{status?.ai.configured ? `${t("pf.ai.on")}, ${status.ai.model}` : t("pf.ai.off")}</dd>
          <dt>{t("pf.data")}</dt>
          <dd>{status ? t("foot.data", { n: status.opportunityCount, date: status.dataVerifiedOn }) : "—"}</dd>
          <dt>{t("pf.account")}</dt>
          <dd>{p.isDemo ? t("pf.account.demo") : t("pf.account.guest")}</dd>
        </dl>
        <p className="hint" style={{ marginTop: 14, maxWidth: "64ch" }}>
          {t("pf.storage")}
        </p>
      </Section>

      <Section n="03" label={t("pf.yourdata")}>
        <div className="row">
          <button className="btn" onClick={exportData}>
            {t("pf.export")}
          </button>
          <button
            className="btn btn-quiet"
            onClick={async () => {
              await logout();
              nav("/");
            }}
          >
            {t("pf.signout")}
          </button>
          <button className="btn btn-danger" onClick={() => setConfirmDel(true)}>
            {t("pf.delete")}
          </button>
        </div>
        <p className="hint" style={{ marginTop: 12, maxWidth: "64ch" }}>
          {t("pf.signout.hint")}
        </p>
      </Section>

      {confirmDel && (
        <ConfirmModal
          title={t("pf.delete.t")}
          body={t("pf.delete.b")}
          confirmLabel={t("pf.delete")}
          danger
          onConfirm={async () => {
            await deleteAccount();
            nav("/");
          }}
          onCancel={() => setConfirmDel(false)}
        />
      )}
    </div>
  );
}
