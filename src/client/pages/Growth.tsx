import { useState } from "react";
import { ACHIEVEMENT_KINDS, INTERESTS, type Achievement, type AchievementKind, type Goal, type GrowthInsights, type Interest } from "../../shared/schema";
import { interestLabel } from "../../shared/labels";
import { ConfirmModal, Empty, ErrorNote, Field, Icon, LoadingBlock, Section, Spinner, TagInput, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, cx, del, get, patch, post, put, todayIso, useAsync } from "../lib";

interface Draft {
  kind: AchievementKind;
  title: string;
  organization: string;
  date: string;
  description: string;
  evidenceUrl: string;
  skills: string[];
  tags: Interest[];
}
const blank = (): Draft => ({ kind: "project", title: "", organization: "", date: "", description: "", evidenceUrl: "", skills: [], tags: [] });

export function Growth() {
  const { t, lang, date } = useI18n();
  const toast = useToast();
  const res = useAsync(() => get<{ achievements: Achievement[]; goals: Goal[]; insights: GrowthInsights }>("/growth"), [], "growth");
  const [editing, setEditing] = useState<{ id: number | null; d: Draft } | null>(null);
  const [filter, setFilter] = useState<AchievementKind | "all">("all");
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [delId, setDelId] = useState<number | null>(null);
  const [goalTitle, setGoalTitle] = useState("");
  const [goalDate, setGoalDate] = useState("");

  const data = res.data;

  const open = (a?: Achievement) => {
    setErrs({});
    setEditing(
      a
        ? { id: a.id, d: { kind: a.kind, title: a.title, organization: a.organization, date: a.date ?? "", description: a.description, evidenceUrl: a.evidenceUrl ?? "", skills: a.skills, tags: a.tags as Interest[] } }
        : { id: null, d: blank() },
    );
    setTimeout(() => document.getElementById("ach-form")?.scrollIntoView({ behavior: "smooth", block: "center" }), 30);
  };

  const submit = async () => {
    if (!editing) return;
    const d = editing.d;
    const e: Record<string, string> = {};
    if (!d.title.trim()) e.title = t("err.required");
    if (d.date && d.date > todayIso()) e.date = t("err.future");
    if (d.evidenceUrl && !/^https?:\/\/\S+\.\S+/.test(d.evidenceUrl)) e.url = t("err.url");
    setErrs(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    const body = { ...d, date: d.date || null, evidenceUrl: d.evidenceUrl || null };
    try {
      if (editing.id) await put(`/achievements/${editing.id}`, body);
      else await post("/achievements", body);
      toast(t("g.saved"));
      setEditing(null);
      res.reload();
    } catch (er) {
      toast((er as ApiError).message, true);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (delId == null) return;
    try {
      await del(`/achievements/${delId}`);
      setDelId(null);
      res.reload();
    } catch (er) {
      toast((er as ApiError).message, true);
    }
  };

  const addGoal = async () => {
    if (!goalTitle.trim()) return;
    try {
      await post("/goals", { title: goalTitle.trim(), targetDate: goalDate || null });
      setGoalTitle("");
      setGoalDate("");
      res.reload();
    } catch (er) {
      toast((er as ApiError).message, true);
    }
  };
  const toggleGoal = async (g: Goal) => {
    try {
      await patch(`/goals/${g.id}`, { done: !g.done });
      res.reload();
    } catch (er) {
      toast((er as ApiError).message, true);
    }
  };
  const removeGoal = async (g: Goal) => {
    try {
      await del(`/goals/${g.id}`);
      res.reload();
    } catch (er) {
      toast((er as ApiError).message, true);
    }
  };

  const list = (data?.achievements ?? []).filter((a) => filter === "all" || a.kind === filter);
  const maxCover = Math.max(1, ...(data?.insights.interestCoverage.map((c) => c.count) ?? [1]));

  return (
    <div className="page">
      <div className="page-head">
        <p className="eyebrow">{t("nav.growth")}</p>
        <h1 className="h1">{t("g.h")}</h1>
        <p className="lede">{t("g.lede")}</p>
      </div>

      {res.loading && !data && <LoadingBlock rows={4} />}
      {res.error && <ErrorNote error={res.error} retry={res.reload} />}

      {data && (
        <>
          <Section n="01" label={t("g.record")}>
            <div className="counts" style={{ marginBottom: 28 }}>
              {ACHIEVEMENT_KINDS.map((k) => (
                <div key={k}>
                  <b className="num">{data.insights.byKind[k] ?? 0}</b>
                  <span className="mono muted small">{t(`kind.${k}`)}</span>
                </div>
              ))}
            </div>

            <div className="row" style={{ marginBottom: 6 }}>
              <button className="btn btn-accent" onClick={() => open()}>
                <Icon name="plus" /> {t("g.add")}
              </button>
              <span className="grow" />
              <select className="select" style={{ width: "auto", minHeight: 34 }} value={filter} onChange={(e) => setFilter(e.target.value as AchievementKind | "all")} aria-label={t("g.kind")}>
                <option value="all">{t("g.allKinds")}</option>
                {ACHIEVEMENT_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {t(`kind.${k}`)}
                  </option>
                ))}
              </select>
            </div>

            {editing && (
              <form
                id="ach-form"
                className="form-grid"
                style={{ margin: "22px 0 30px", padding: "24px 0", borderTop: "1px solid var(--ink)", borderBottom: "1px solid var(--line-strong)" }}
                onSubmit={(e) => {
                  e.preventDefault();
                  submit();
                }}
              >
                <Field label={t("g.kind")}>
                  <select className="select" value={editing.d.kind} onChange={(e) => setEditing({ ...editing, d: { ...editing.d, kind: e.target.value as AchievementKind } })}>
                    {ACHIEVEMENT_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {t(`kind.${k}`)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={t("g.date")} error={errs.date} hint={t("g.date.hint")}>
                  <input type="date" className="input" max={todayIso()} value={editing.d.date} onChange={(e) => setEditing({ ...editing, d: { ...editing.d, date: e.target.value } })} />
                </Field>
                <Field label={t("g.title")} error={errs.title} className="span2">
                  <input className="input" autoFocus maxLength={120} value={editing.d.title} onChange={(e) => setEditing({ ...editing, d: { ...editing.d, title: e.target.value } })} />
                </Field>
                <Field label={t("g.org")}>
                  <input className="input" maxLength={120} value={editing.d.organization} onChange={(e) => setEditing({ ...editing, d: { ...editing.d, organization: e.target.value } })} />
                </Field>
                <Field label={t("g.evidence")} error={errs.url} hint={t("g.evidence.hint")}>
                  <input className="input" inputMode="url" placeholder="https://" value={editing.d.evidenceUrl} onChange={(e) => setEditing({ ...editing, d: { ...editing.d, evidenceUrl: e.target.value } })} />
                </Field>
                <Field label={t("g.desc")} className="span2">
                  <textarea className="textarea" rows={3} maxLength={1000} value={editing.d.description} onChange={(e) => setEditing({ ...editing, d: { ...editing.d, description: e.target.value } })} />
                </Field>
                <Field label={t("f.skills")} className="span2" hint={t("g.skills.hint")}>
                  <TagInput value={editing.d.skills} onChange={(skills) => setEditing({ ...editing, d: { ...editing.d, skills } })} placeholder={t("f.skills.ph")} max={12} />
                </Field>
                <div className="span2">
                  <span className="label">{t("f.interests")}</span>
                  <div className="chips" style={{ marginTop: 8 }}>
                    {INTERESTS.map((i) => {
                      const on = editing.d.tags.includes(i);
                      return (
                        <button
                          type="button"
                          key={i}
                          className={cx("chip", on && "on")}
                          aria-pressed={on}
                          onClick={() => setEditing({ ...editing, d: { ...editing.d, tags: on ? editing.d.tags.filter((x) => x !== i) : editing.d.tags.length < 6 ? [...editing.d.tags, i] : editing.d.tags } })}
                        >
                          {interestLabel(i, lang)}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="row span2">
                  <button className="btn" disabled={busy}>
                    {busy ? <Spinner /> : t("common.save")}
                  </button>
                  <button type="button" className="btn btn-quiet" onClick={() => setEditing(null)}>
                    {t("common.cancel")}
                  </button>
                </div>
              </form>
            )}

            {data.achievements.length === 0 && !editing && (
              <div style={{ marginTop: 20 }}>
                <Empty title={t("g.empty.t")}>{t("g.empty.b")}</Empty>
              </div>
            )}
            {list.length > 0 && (
              <ul className="timeline" style={{ marginTop: 14 }}>
                {list.map((a) => (
                  <li key={a.id}>
                    <span className="when">{a.date ? date(a.date, { month: "short", year: "numeric" }) : t("g.noDate")}</span>
                    <div>
                      <span className="kindmark">{t(`kind.${a.kind}`)}</span>
                      <div className="serif" style={{ fontSize: 21, lineHeight: 1.2, margin: "4px 0" }}>
                        {a.title}
                      </div>
                      {a.organization && <div className="muted small">{a.organization}</div>}
                      {a.description && <p className="small" style={{ marginTop: 8, maxWidth: "64ch" }}>{a.description}</p>}
                      <div className="row small" style={{ marginTop: 8, gap: 10 }}>
                        {a.skills.map((s) => (
                          <span key={s} className="mono muted">#{s}</span>
                        ))}
                        {a.evidenceUrl ? (
                          <a className="link" href={a.evidenceUrl} target="_blank" rel="noreferrer noopener">
                            {t("g.evidenceLink")} <Icon name="external" size={12} />
                          </a>
                        ) : (
                          <span className="muted">{t("g.noEvidence")}</span>
                        )}
                      </div>
                    </div>
                    <div className="row" style={{ alignSelf: "start" }}>
                      <button className="btn btn-icon btn-ghost" aria-label={t("common.edit")} onClick={() => open(a)}>
                        <Icon name="edit" size={15} />
                      </button>
                      <button className="btn btn-icon btn-ghost" aria-label={t("common.delete")} onClick={() => setDelId(a.id)}>
                        <Icon name="trash" size={15} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section n="02" label={t("g.insights")}>
            <p className="muted" style={{ maxWidth: "62ch", marginBottom: 26 }}>{t("g.insights.b")}</p>

            <p className="eyebrow" style={{ marginBottom: 12 }}>{t("g.coverage")}</p>
            <div className="stack" style={{ marginBottom: 34 }}>
              {data.insights.interestCoverage.length === 0 ? (
                <p className="muted">{t("g.coverage.none")}</p>
              ) : (
                data.insights.interestCoverage.map((c) => (
                  <div className="bar-row" key={c.interest}>
                    <span>{interestLabel(c.interest, lang)}</span>
                    <span className={cx("bar", c.count === 0 && "zero")}>
                      <i style={{ width: `${(c.count / maxCover) * 100}%` }} />
                    </span>
                    <span className="mono num">{c.count}</span>
                  </div>
                ))
              )}
            </div>

            <p className="eyebrow" style={{ marginBottom: 12 }}>{t("g.skills")}</p>
            {data.insights.skills.length === 0 ? (
              <p className="muted" style={{ marginBottom: 34 }}>{t("g.skills.none")}</p>
            ) : (
              <div className="chips" style={{ marginBottom: 34 }}>
                {data.insights.skills.map((s) => (
                  <span key={s.skill} className="tag" style={{ paddingRight: 10 }} title={s.selfReportedOnly ? t("g.skill.self") : t("g.skill.evidence", { n: s.count })}>
                    {s.skill}
                    <span className="mono muted small">{s.selfReportedOnly ? t("g.self") : `×${s.count}`}</span>
                  </span>
                ))}
              </div>
            )}

            <p className="eyebrow" style={{ marginBottom: 12 }}>{t("g.gaps")}</p>
            {data.insights.gaps.length === 0 ? (
              <p className="muted">{t("g.gaps.none")}</p>
            ) : (
              <ul className="lines">
                {data.insights.gaps.map((g) => (
                  <li key={g.id}>
                    <span className="tick" aria-hidden />
                    <span>{g.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section n="03" label={t("g.goals")}>
            {data.goals.length === 0 && <p className="muted" style={{ marginBottom: 14 }}>{t("g.goals.none")}</p>}
            <ul className="lines" style={{ marginBottom: 14 }}>
              {data.goals.map((g) => (
                <li key={g.id} style={{ alignItems: "center" }}>
                  <label className={cx("check", g.done && "done")} style={{ flex: 1 }}>
                    <input type="checkbox" checked={g.done} onChange={() => toggleGoal(g)} />
                    <span>
                      {g.title}
                      {g.targetDate && <span className="muted small"> {date(g.targetDate)}</span>}
                    </span>
                  </label>
                  <button className="btn btn-icon btn-ghost" aria-label={t("common.delete")} onClick={() => removeGoal(g)}>
                    <Icon name="x" size={14} />
                  </button>
                </li>
              ))}
            </ul>
            <form
              className="addrow"
              onSubmit={(e) => {
                e.preventDefault();
                addGoal();
              }}
            >
              <input className="input" value={goalTitle} maxLength={160} onChange={(e) => setGoalTitle(e.target.value)} placeholder={t("g.goals.ph")} aria-label={t("g.goals.ph")} />
              <input type="date" className="input" style={{ maxWidth: 160, flex: "none" }} min={todayIso()} value={goalDate} onChange={(e) => setGoalDate(e.target.value)} aria-label={t("g.goals.date")} />
              <button className="btn" disabled={!goalTitle.trim()}>{t("common.add")}</button>
            </form>
          </Section>
        </>
      )}

      {delId != null && <ConfirmModal title={t("g.del.t")} body={t("g.del.b")} confirmLabel={t("common.delete")} danger onConfirm={remove} onCancel={() => setDelId(null)} />}
    </div>
  );
}
