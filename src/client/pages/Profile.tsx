import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { INTERESTS, type Interest, type Profile as ProfileT } from "../../shared/schema";
import { countryName, interestLabel } from "../../shared/labels";
import { Avatar } from "../components/Avatar";
import { Art, INTEREST_ART } from "../x/art";
import { ConfirmModal, Field, Spinner, useToast } from "../components/ui";
import { PickInput } from "../components/PickInput";
import { LANGUAGE_OPTIONS, SKILL_OPTIONS } from "../../shared/options";
import { useI18n } from "../i18n";
import { ApiError, cx, get, put } from "../lib";
import { useProfile, useSession } from "../session";
import { CountrySelect, validateBirth } from "./Onboarding";

const TABS = [
  ["me", "ob.about"],
  ["like", "ob.interests"],
  ["goal", "f.goals"],
  ["data", "pf.yourdata"],
] as const;

export function Profile() {
  const { t, lang } = useI18n();
  const p = useProfile();
  const { setProfile, logout, deleteAccount } = useSession();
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
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("me");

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
    // open the tab that holds the missing answer
    if (!name.trim() || birthErr) return setTab("me");
    if (!birth || !country || !interests.length) {
      setTab(!interests.length && birth && country ? "like" : "me");
      return toast(t("sr.required"), true);
    }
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

  const where = p.country ? countryName(p.country, lang) : null;

  return (
    <div className="x-profile">
      <header className="x-hero">
        <Avatar />
        <div>
          <h1>{p.displayName}</h1>
          <p>{[p.grade ? `${t("f.grade")} ${p.grade}` : null, where].filter(Boolean).join(" · ")}</p>
        </div>
        <ul>
          {p.interests.slice(0, 5).map((i) => (
            <li key={i} title={interestLabel(i, lang)}>
              <Art id={INTEREST_ART[i]} size={56} />
            </li>
          ))}
        </ul>
        <nav>
          <Link className="x-btn" to="/ustoz">
            {t("iv.again")}
          </Link>
          <Link className="x-ghost" to="/growth">
            {t("nav.growth")}
          </Link>
        </nav>
      </header>

      <div className="x-settings">
        <form
          className="pr-sheet"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="x-tabs" role="tablist">
            {TABS.map(([id, key]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} className={cx(tab === id && "on")} onClick={() => setTab(id)}>
                {t(key)}
              </button>
            ))}
          </div>

          {tab === "me" && (
            <div className="form-grid">
              <Field label={t("f.name")} error={showErr && !name.trim() ? t("err.name") : null}>
                <input className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label={t("f.birth")} error={showErr ? birthErr : null}>
                <input type="date" className="input" value={birth} onChange={(e) => setBirth(e.target.value)} />
              </Field>
              <Field label={t("f.grade")}>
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
              <div>
                <span className="label">{t("f.languages")}</span>
                <PickInput options={LANGUAGE_OPTIONS} value={languages} onChange={setLanguages} label={t("f.languages")} max={10} />
              </div>
            </div>
          )}

          {tab === "like" && (
            <>
              <div className="x-chips">
                {INTERESTS.map((i) => {
                  const on = interests.includes(i);
                  return (
                    <button type="button" key={i} className={cx("x-opt", on && "on")} aria-pressed={on} onClick={() => setInterests(on ? interests.filter((x) => x !== i) : interests.length < 10 ? [...interests, i] : interests)}>
                      <Art id={INTEREST_ART[i]} size={28} />
                      {interestLabel(i, lang)}
                    </button>
                  );
                })}
              </div>
              <div>
                <span className="label">{t("f.skills")}</span>
                <PickInput options={SKILL_OPTIONS} value={skills} onChange={setSkills} label={t("f.skills")} max={30} />
              </div>
            </>
          )}

          {tab === "goal" && (
            <>
              <Field label={t("f.goals")} hint={t("f.goals.hint")}>
                <textarea className="textarea" rows={4} maxLength={800} value={goals} onChange={(e) => setGoals(e.target.value)} />
              </Field>
              <Field label={t("f.projects")}>
                <textarea className="textarea" rows={4} maxLength={800} value={projects} onChange={(e) => setProjects(e.target.value)} />
              </Field>
            </>
          )}

          {tab === "data" ? (
            <>
              <div className="pr-acts">
                <button type="button" onClick={exportData}>
                  {t("pf.export")}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    nav("/");
                  }}
                >
                  {t("pf.signout")}
                </button>
                <button type="button" className="danger" onClick={() => setConfirmDel(true)}>
                  {t("pf.delete")}
                </button>
              </div>
              <p className="pr-note">{t("pf.signout.hint")}</p>
            </>
          ) : (
            <div className="pr-save">
              {dirty && <span>{t("ed.dirty")}</span>}
              <button className="btn btn-accent" disabled={busy || !dirty}>
                {busy ? <Spinner /> : t("common.save")}
              </button>
            </div>
          )}
        </form>
      </div>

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
