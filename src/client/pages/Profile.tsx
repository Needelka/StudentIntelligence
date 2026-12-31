import { forMe } from "../useEvents";
import type { OpportunityListItem } from "../../shared/schema";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { INTERESTS, type Interest, type Profile as ProfileT } from "../../shared/schema";
import { countryName, interestLabel } from "../../shared/labels";
import { Growth } from "./Growth";
import { Avatar } from "../components/Avatar";
import { ConfirmModal, Field, Spinner, useToast } from "../components/ui";
import { PickInput } from "../components/PickInput";
import { LANGUAGE_OPTIONS, SKILL_OPTIONS } from "../../shared/options";
import { useI18n } from "../i18n";
import { ApiError, cx, get, put } from "../lib";
import { useProfile, useSession } from "../session";
import { CountrySelect, validateBirth } from "./Onboarding";
import { BirthPick } from "../x/Dates";
import { Pick } from "../x/Pick";

const TABS = [
  ["me", "ob.about"],
  ["like", "ob.interests"],
  ["goal", "f.goals"],
  ["growth", "db.grow"],
  ["data", "pf.yourdata"],
] as const;

export function Profile() {
  const { t, lang } = useI18n();
  const p = useProfile();
  const { setProfile, logout, deleteAccount } = useSession();
  const [out, setOut] = useState(false);
  const toast = useToast();
  const nav = useNavigate();

  const [name, setName] = useState(p.displayName);
  const [birth, setBirth] = useState(p.birthDate ?? "");
  const [country, setCountry] = useState(p.country ?? "");
  const [citizenship, setCitizenship] = useState(p.citizenship ?? "");
  const [grade, setGrade] = useState(p.grade ? String(p.grade) : "");
  const [gradYear, setGradYear] = useState(p.graduationYear ? String(p.graduationYear) : "");
  const [languages, setLanguages] = useState(p.languages);
  const [interests, setInterests] = useState<Interest[]>(p.interests);
  const [skills, setSkills] = useState(p.skills);
  const [goals, setGoals] = useState(p.goals);
  const [projects, setProjects] = useState(p.currentProjects);
  const [busy, setBusy] = useState(false);
  const [diff, setDiff] = useState<{ a: number; b: number; added: string[]; removed: string[] } | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [showErr, setShowErr] = useState(false);
  const [sp] = useSearchParams();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>(sp.get("tab") === "growth" ? "growth" : "me");
  useEffect(() => {
    if (sp.get("tab") === "growth") setTab("growth");
  }, [sp]);

  const birthErr = validateBirth(birth, t);

  const dirty =
    name !== p.displayName ||
    (birth || null) !== p.birthDate ||
    (country || null) !== p.country ||
    (citizenship || null) !== p.citizenship ||
    (grade ? Number(grade) : null) !== p.grade ||
    (gradYear ? Number(gradYear) : null) !== (p.graduationYear ?? null) ||
    JSON.stringify(languages) !== JSON.stringify(p.languages) ||
    JSON.stringify(interests) !== JSON.stringify(p.interests) ||
    JSON.stringify(skills) !== JSON.stringify(p.skills) ||
    goals !== p.goals ||
    projects !== p.currentProjects;

  const save = async () => {
    setShowErr(true);
    // open the tab that holds the missing answer
    if (birthErr) return setTab("me");
    if (!birth || !country || !interests.length) {
      setTab(!interests.length && birth && country ? "like" : "me");
      return toast(t("sr.required"), true);
    }
    setBusy(true);
    try {
      // the list before and after, so the student sees what this change did
      const mine = () => get<{ items: OpportunityListItem[] }>("/opportunities?status=all&sort=match").then((r) => r.items.filter(forMe));
      const before = await mine().catch(() => null);
      const r = await put<{ profile: ProfileT }>("/profile", {
        displayName: name.trim() || undefined,
        birthDate: birth || null,
        graduationYear: gradYear ? Number(gradYear) : null,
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
      const after = before && (await mine().catch(() => null));
      if (before && after) {
        const names = (a: OpportunityListItem[], b: OpportunityListItem[]) => a.filter((x) => !b.some((y) => y.opportunity.id === x.opportunity.id)).map((x) => x.opportunity.name);
        setDiff({ a: before.length, b: after.length, added: names(after, before), removed: names(before, after) });
      }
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
      a.download = "studentrise-export.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  };

  const where = p.country ? countryName(p.country, lang) : null;

  return (
    <div className="x-profile d-page d-narrow">
      <header className="d-head">
        <span className="d-ava"><Avatar /></span>
        <div>
          <h1>{p.displayName || t("x.t.profile")}</h1>
          <p>{[p.grade ? `${t("f.grade")} ${p.grade}` : null, where].filter(Boolean).join(" · ")}</p>
        </div>
        <button type="button" className="d-out" onClick={() => setOut(true)}>{t("pf.signout")}</button>
        {out && <ConfirmModal title={t("pf.signout")} body={{ ru: "Точно выйти из аккаунта?", en: "Log out of your account?", uz: "Hisobdan chiqasizmi?" }[lang]} confirmLabel={t("pf.signout")} onCancel={() => setOut(false)} onConfirm={async () => { await logout(); sessionStorage.removeItem("sr.langAsked"); nav("/"); }} />}
      </header>
      <div className="d-seg" role="tablist">
        {TABS.map(([id, key]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={cx(tab === id && "on")} onClick={() => setTab(id)}>
            {t(key)}
          </button>
        ))}
      </div>
      {tab === "growth" && <Growth />}
      {diff && (
        <div className="x-card x-diff" role="status">
          <b>{t("diff.h")}</b>
          <p>{t("diff.n", { a: diff.a, b: diff.b })}</p>
          {([["diff.add", diff.added], ["diff.del", diff.removed]] as const).map(
            ([k, v]) =>
              !!v.length && (
                <p key={k}>
                  {t(k)}: {v.slice(0, 4).join(", ")}
                  {v.length > 4 ? ` +${v.length - 4}` : ""}
                </p>
              ),
          )}
          {!diff.added.length && !diff.removed.length && <p>{t("diff.same")}</p>}
          <Link to="/opportunities?match=me">{t("sr.allTab")} →</Link>
        </div>
      )}

      <div className="x-settings" hidden={tab === "growth"}>
        <form
          className="pr-sheet"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          {tab === "me" && (
            <div className="form-grid">
              <Field label={t("f.name")}>
                <input className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label={t("f.birth")} error={showErr ? birthErr : null}>
                <BirthPick value={birth} onChange={setBirth} />
              </Field>
              <Field label={t("f.grade")}>
                <Pick value={grade} onChange={setGrade} label={t("f.grade")} options={[{ v: "", label: "—" }, ...["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"].map((g) => ({ v: g, label: g })), { v: "none", label: t("sr.noSchool") }]} />
              </Field>
              <Field label={t("x.gradYear")}>
                <Pick value={gradYear} onChange={setGradYear} label={t("x.gradYear")} options={[{ v: "", label: "—" }, ...Array.from({ length: 12 }, (_, i) => String(new Date().getFullYear() + i)).map((y) => ({ v: y, label: y }))]} />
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
                  onClick={() => setOut(true)}
                >
                  {t("pf.signout")}
                </button>
                <button type="button" className="danger" onClick={() => setConfirmDel(true)}>
                  {t("pf.delete")}
                </button>
              </div>
              <p className="pr-note">{t("pf.signout.hint")}</p>
              <p className="pr-note">
                <Link to="/privacy">{t("x.privacy")}</Link>
              </p>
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
