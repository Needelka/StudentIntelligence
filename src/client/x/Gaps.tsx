import { Link } from "react-router-dom";
import { activityOf } from "../../shared/activity";
import { optionLabel, SKILL_OPTIONS } from "../../shared/options";
import { gapsOf, pickText, prepOf, PROOF } from "../../shared/prep";
import type { Criterion, OpportunityListItem } from "../../shared/schema";
import { useI18n } from "../i18n";
import { useSession } from "../session";

type State = "ok" | "free" | "silent" | "ask" | "no" | "self" | "do" | "skill";
interface Row {
  key: string;
  title: string;
  state: State;
  why: string;
  proof?: string;
  next: string;
  profile?: boolean;
  /** true when the row rests on the organiser's sources, false for our general advice */
  sourced: boolean;
}

export const stateOf = (c: Criterion): State =>
  c.basis === "not_published" ? "silent" : c.basis === "not_required" ? "free" : c.status === "met" ? "ok" : c.status === "not_met" ? "no" : "ask";

/** Every requirement with its status, the reason, an example of proof and what to do next. */
export function Gaps({ item }: { item: OpportunityListItem }) {
  const { t, L, date, lang } = useI18n();
  const { profile } = useSession();
  const o = item.opportunity;
  const el = item.eligibility;
  const unread = o.verification.status === "listed" || o.verification.status === "auto";
  const hasRule = (id: string) => (id === "age" ? !!o.eligibility.age : true);

  const rows: Row[] = el.criteria.map((c) => {
    const state = stateOf(c);
    // "unknown" is either a gap in the profile or a rule the source never published
    const profileGap = state === "ask" && hasRule(c.id);
    return {
      key: c.id,
      title: c.label,
      state: state === "ask" && !hasRule(c.id) ? "silent" : state,
      why: c.detail,
      proof: state === "ok" || state === "ask" ? t(`fit.proof.${c.id}`) : undefined,
      next: profileGap ? t("fit.next.profile") : t(`fit.next.${state === "ask" ? "silent" : state}`),
      profile: profileGap,
      sourced: true,
    };
  });
  if (!unread) {
    o.eligibility.checks.forEach((c) => rows.push({ key: `c-${c.id}`, title: t("fit.selfL"), state: "self", why: L(c.text), proof: t("fit.proof.self"), next: t("fit.next.self"), sourced: true }));
    o.requirements.forEach((r, i) => rows.push({ key: `r-${i}`, title: t("fit.req"), state: "do", why: L(r), proof: t("fit.proof.do"), next: t("fit.next.do"), sourced: true }));
  }
  const weeks = prepOf(activityOf(o)).weeks;
  if (el.availability !== "closed")
    gapsOf(activityOf(o), profile?.skills ?? []).forEach((id) => {
      const s = SKILL_OPTIONS.find((x) => x[0] === id);
      rows.push({ key: `s-${id}`, title: s ? optionLabel(s, lang) : id, state: "skill", why: t("fit.skillD"), proof: PROOF[id] && pickText(PROOF[id], lang), next: pickText(weeks[0], lang), sourced: false });
    });

  const silent = [
    !o.eligibility.age && "age",
    !o.eligibility.grades && !o.eligibility.graduationYears && "grade",
    o.cost.kind === "unknown" && "cost",
    !o.cycle.deadline && "deadline",
    o.format === "unknown" && "format",
    !o.requirements.length && "req",
  ].filter((x): x is string => !!x);

  const source = o.sources.find((s) => s.type === "official") ?? o.sources[0];
  const count = (...s: State[]) => rows.filter((r) => s.includes(r.state)).length;

  return (
    <section className="x-fit" aria-labelledby="fit-h">
      <h2 id="fit-h">{t("fit.h")}</h2>
      {unread ? <p className="x-fit-note">{t("fit.unread")}</p> : <p className="x-fit-note">{t("fit.sum", { a: count("ok", "free"), b: count("ask", "silent", "self"), c: count("no") })}</p>}
      {el.caveats.map((c, i) => (
        <p key={i} className="x-fit-note warn">{c}</p>
      ))}
      <ul>
        {rows.map((r) => (
          <li key={r.key} className={`s-${r.state}`}>
            <div className="x-fit-top">
              <b>{r.title}</b>
              <span className="x-st">{t(`fit.s.${r.state}`)}</span>
            </div>
            <p>{r.why}</p>
            <dl>
              {r.proof && (
                <div>
                  <dt>{t("fit.proofH")}</dt>
                  <dd>{r.proof}</dd>
                </div>
              )}
              <div>
                <dt>{t("fit.nextH")}</dt>
                <dd>{r.profile ? <Link to="/profile">{r.next}</Link> : r.next}</dd>
              </div>
            </dl>
            {r.sourced && source && (
              <p className="x-src">
                {t("fit.src")}: <a href={source.url} target="_blank" rel="noreferrer noopener">{source.title} ↗</a> · {t("fit.checked", { d: date(o.verification.lastVerified) })}
              </p>
            )}
          </li>
        ))}
      </ul>
      {!!silent.length && <p className="x-fit-note">{t("fit.silentList", { v: silent.map((x) => t(`fit.f.${x}`)).join(", ") })}</p>}
    </section>
  );
}
