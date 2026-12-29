import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { ApplicationRecord, OpportunityListItem } from "../../shared/schema";
import { Avail, ErrorNote, Icon, LoadingBlock, Section, Spinner, Stamp, StarButton, Verdict, VerdictGlyph, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, del, get, post, put, useAsync } from "../lib";
import { todo } from "../x/facts";

export function OpportunityDetail() {
  const { id = "" } = useParams();
  const { t, L, date, orgTime, lang } = useI18n();
  const nav = useNavigate();
  const toast = useToast();
  const res = useAsync(() => get<{ item: OpportunityListItem }>(`/opportunities/${id}`), [id]);
  const [busy, setBusy] = useState<string | null>(null);

  const title = res.data?.item.opportunity.name;
  useEffect(() => {
    if (title) document.title = `${title} — StudentRise`;
  }, [title]);

  if (res.loading && !res.data) {
    return (
      <div className="page">
        <LoadingBlock rows={5} />
      </div>
    );
  }
  if (res.error || !res.data) {
    return (
      <div className="page">
        <Link to="/opportunities" className="link">
          <Icon name="back" /> {t("nav.opportunities")}
        </Link>
        <div style={{ marginTop: 24 }}>
          <ErrorNote error={res.error ?? "—"} retry={res.reload} />
        </div>
      </div>
    );
  }

  const it = res.data.item;
  const o = it.opportunity;
  const el = it.eligibility;
  const closed = el.availability === "closed";
  const linkOnly = o.verification.status === "listed" || o.verification.status === "auto";

  const toggleSave = async () => {
    setBusy("save");
    try {
      if (it.saved) await del(`/saved/${o.id}`);
      else await put(`/saved/${o.id}`);
      res.setData({ item: { ...it, saved: !it.saved } });
    } catch (e) {
      toast((e as ApiError).message, true);
    } finally {
      setBusy(null);
    }
  };

  const addPlan = async () => {
    setBusy("plan");
    try {
      const r = await post<{ application: ApplicationRecord; created: boolean }>("/applications", { opportunityId: o.id });
      toast(r.created ? t("det.added") : t("det.already"));
      nav("/plan");
    } catch (e) {
      toast((e as ApiError).message, true);
    } finally {
      setBusy(null);
    }
  };

  const ask = `${t("det.askPrefix")} ${o.name}`;

  return (
    <div className="page">
      <Link to="/opportunities" className="link small">
        <Icon name="back" /> {t("nav.opportunities")}
      </Link>

      <div className="detail-top">
        <div>
          <p className="eyebrow">
            {o.organization}, {t(`field.${o.field ?? "social"}`)}
          </p>
          <h1 className="h1" style={{ marginTop: 14, fontSize: "clamp(32px, 5.2vw, 68px)" }}>
            {o.name}
          </h1>
          <p className="lede" style={{ marginTop: 18 }}>
            {L(o.summary)}
          </p>
          <div className="row" style={{ marginTop: 22, gap: 18 }}>
            {el.availability !== "unknown" && <Avail a={el.availability} />}
            {!linkOnly && (el.verdict === "meets_published" && el.confirm.length ? <span className="verdict cannot">{t("x.pre", { n: el.confirm.length })}</span> : <Verdict v={el.verdict} />)}
            {o.cost.kind !== "unknown" && <span className="x-costtag">{t(`cost.${o.cost.kind}`)}</span>}
            <Stamp status={o.verification.status} date={o.verification.lastVerified} />
          </div>
        </div>
        <div className="stack" style={{ alignItems: "stretch", minWidth: 220 }}>
          {o.officialUrl ? (
            <a className="btn btn-accent" href={o.officialUrl} target="_blank" rel="noreferrer noopener">
              {t("common.official")} <Icon name="external" size={14} />
            </a>
          ) : (
            <p className="hint">{t("det.noOfficial")}</p>
          )}
          <button className="btn" disabled={busy === "plan" || closed} onClick={addPlan} title={closed ? t("det.closedPlan") : undefined}>
            {busy === "plan" ? <Spinner /> : <Icon name="plus" />} {t("det.addPlan")}
          </button>
          <Link className="btn btn-quiet" to={`/advisor?ask=${encodeURIComponent(ask)}`}>
            {t("det.ask")}
          </Link>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="small muted">{it.saved ? t("opp.unsave") : t("opp.save")}</span>
            <StarButton on={it.saved} onClick={toggleSave} label={it.saved ? t("opp.unsave") : t("opp.save")} />
          </div>
        </div>
      </div>

      {!linkOnly && (o.verification.status !== "verified" || o.verification.conflicts.length > 0) && (
        <div className="banner warn" style={{ marginTop: 28 }}>
          <div className="stack" style={{ gap: 6 }}>
            <b>{t(`ver.${o.verification.status}.hint`)}</b>
            {o.verification.conflicts.map((c, i) => (
              <span key={i}>{L(c)}</span>
            ))}
          </div>
        </div>
      )}

      {linkOnly && <p className="sr-note">{t("sr.check")}</p>}
      {o.linkDown && <p className="sr-note x-warn">{t("x.linkDown")}</p>}
      <p className="sr-note">
        <b>{t("x.todo")}:</b> {todo(o, t, lang).replace(/\.$/, "")}. {!linkOnly && t("x.noGuarantee")}
      </p>

      {!linkOnly && <Section n="01" label={t("det.eligibility")}>
        <div className="row" style={{ marginBottom: 18 }}>
          {el.verdict === "meets_published" && el.confirm.length ? <span className="verdict cannot">{t("x.pre", { n: el.confirm.length })}</span> : <Verdict v={el.verdict} />}
        </div>
        {el.caveats.length > 0 && (
          <ul className="lines" style={{ marginBottom: 20 }}>
            {el.caveats.map((c, i) => (
              <li key={i}>
                <span className="tick">!</span>
                <span>{c}</span>
              </li>
            ))}
          </ul>
        )}
        <ul className="crit">
          {el.criteria.map((c) => (
            <li key={c.id}>
              <VerdictGlyph v={c.status} />
              <span className="cname">{c.label}</span>
              <span className="cdetail">
                {c.detail} <span className="muted small">({t(`crit.${c.status}`)})</span>
              </span>
            </li>
          ))}
        </ul>
        {el.confirm.length > 0 && (
          <div style={{ marginTop: 24 }}>
            <p className="eyebrow" style={{ marginBottom: 10 }}>
              {t("det.confirm")}
            </p>
            <ul className="lines">
              {el.confirm.map((c, i) => (
                <li key={i}>
                  <span className="tick">□</span>
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Section>}

      <details className="fold">
        <summary>{t("det.dates")}</summary>
        <dl className="kv">
          <dt>{t("det.cycle")}</dt>
          <dd>{o.cycle.labelText ? L(o.cycle.labelText) : o.cycle.label}</dd>
          <dt>{t("d.deadline")}</dt>
          <dd>
            {o.cycle.deadlineTextL ? L(o.cycle.deadlineTextL) : (o.cycle.deadlineText ?? t("det.noDeadline"))}
            {o.cycle.deadline && <span className="muted small"> ({orgTime(o.cycle.deadline)})</span>}
          </dd>
          {(o.cycle.eventStart || o.cycle.eventEnd) && (
            <>
              <dt>{t("det.event")}</dt>
              <dd>
                {o.cycle.eventStart ? date(o.cycle.eventStart) : "—"}
                {o.cycle.eventEnd && o.cycle.eventEnd !== o.cycle.eventStart ? ` – ${date(o.cycle.eventEnd)}` : ""}
              </dd>
            </>
          )}
          {o.cycle.milestones.map((m, i) => (
            <div key={i} style={{ display: "contents" }}>
              <dt>{L(m.label)}</dt>
              <dd>{orgTime(m.date)}</dd>
            </div>
          ))}
          {o.cycle.note && (
            <>
              <dt>{t("det.note")}</dt>
              <dd>{L(o.cycle.note)}</dd>
            </>
          )}
          <dt>{t("det.cost")}</dt>
          <dd>
            {t(`cost.${o.cost.kind}`)} — {L(o.cost.note)}
          </dd>
          <dt>{t("det.format")}</dt>
          <dd>{t(`format.${o.format}`)}</dd>
        </dl>
      </details>

      {!linkOnly && <details className="fold">
        <summary>{t("det.requirements")}</summary>
        {o.requirements.length ? (
          <ol className="lines">
            {o.requirements.map((r, i) => (
              <li key={i}>
                <span className="tick" aria-hidden />
                <span>{L(r)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">{t("det.req.none")}</p>
        )}
        {o.documents.length > 0 && (
          <div style={{ marginTop: 26 }}>
            <p className="eyebrow" style={{ marginBottom: 10 }}>
              {t("det.documents")}
            </p>
            <ul className="lines">
              {o.documents.map((d, i) => (
                <li key={i}>
                  <span className="tick">
                    <Icon name="doc" size={14} />
                  </span>
                  <span>{L(d)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </details>}

      <details className="fold">
        <summary>{t("det.provenance")}</summary>
        <dl className="kv" style={{ marginBottom: 22 }}>
          <dt>{t("det.status")}</dt>
          <dd>
            <Stamp status={o.verification.status} date={o.verification.lastVerified} />
          </dd>
          <dt>{t("d.gaps")}</dt>
          <dd>
            {o.verification.gaps.length ? (
              <ul className="lines">
                {o.verification.gaps.map((g, i) => (
                  <li key={i} style={{ padding: "4px 0", border: 0 }}>
                    <span className="tick">?</span>
                    <span>{L(g)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <span className="muted">{t("det.noGaps")}</span>
            )}
          </dd>
        </dl>
        <ul className="sources">
          {o.sources.map((s) => (
            <li key={s.url}>
              <span>
                <span className={`stamp ${s.type === "official" ? "verified" : "unverified"}`}>{t(`src.${s.type}`)}</span>{" "}
                <a href={s.url} target="_blank" rel="noreferrer noopener" className="link">
                  {s.title} <Icon name="external" size={12} />
                </a>
              </span>
              <span className="muted small">{s.used}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
