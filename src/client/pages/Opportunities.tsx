import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CATEGORIES, INTERESTS, type OpportunityListItem } from "../../shared/schema";
import { interestLabel } from "../../shared/labels";
import { Avail, Empty, ErrorNote, Icon, LoadingBlock, Stamp, StarButton, Verdict, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, cx, del, get, put, useAsync, useDebounced } from "../lib";
import { useProfile } from "../session";

export function Opportunities() {
  const { t, lang, date } = useI18n();
  const profile = useProfile();
  const toast = useToast();
  const [sp, setSp] = useSearchParams();

  const q = sp.get("q") ?? "";
  const status = sp.get("status") ?? "open";
  const category = sp.get("category") ?? "";
  const interest = sp.get("interest") ?? "";
  const verification = sp.get("verification") ?? "";
  const verdict = sp.get("verdict") ?? "";
  const sort = sp.get("sort") ?? "match";
  const saved = sp.get("saved") === "1";
  const within = sp.get("within") ?? "";

  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp);
    if (v) n.set(k, v);
    else n.delete(k);
    setSp(n, { replace: true });
  };

  const [qDraft, setQDraft] = useState(q);
  const dq = useDebounced(qDraft, 220);
  const query = useMemo(() => {
    const p = new URLSearchParams();
    if (dq) p.set("q", dq);
    p.set("status", status);
    if (category) p.set("category", category);
    if (interest) p.set("interest", interest);
    if (verification) p.set("verification", verification);
    if (verdict) p.set("verdict", verdict);
    if (saved) p.set("saved", "1");
    if (within) p.set("deadlineWithin", within);
    p.set("sort", sort);
    return p.toString();
  }, [dq, status, category, interest, verification, verdict, saved, within, sort]);

  const list = useAsync(() => get<{ items: OpportunityListItem[]; total: number }>(`/opportunities?${query}`), [query]);
  const items = list.data?.items ?? [];

  const toggleSave = async (it: OpportunityListItem) => {
    const id = it.opportunity.id;
    const next = !it.saved;
    // optimistic, rolled back on failure
    if (list.data) list.setData({ ...list.data, items: list.data.items.map((x) => (x.opportunity.id === id ? { ...x, saved: next } : x)) });
    try {
      if (next) await put(`/saved/${id}`);
      else await del(`/saved/${id}`);
    } catch (e) {
      toast((e as ApiError).message, true);
      list.reload();
    }
  };

  const active = [category, interest, verification, verdict, within, saved ? "1" : "", q].filter(Boolean).length;
  const reset = () => {
    setQDraft("");
    setSp(new URLSearchParams(status !== "open" ? { status } : {}), { replace: true });
  };

  return (
    <div className="page">
      <div className="page-head">
        <p className="eyebrow">{t("nav.opportunities")}</p>
        <h1 className="h1">{t("opp.h")}</h1>
        <p className="lede">{t("opp.lede", { n: list.data?.total ?? "…" })}</p>
      </div>

      <div className="filters">
        <div className="search">
          <Icon name="search" />
          <input className="input" value={qDraft} onChange={(e) => setQDraft(e.target.value)} placeholder={t("opp.search")} aria-label={t("opp.search")} />
        </div>
        <div className="filter-row">
          <div className="seg" role="group" aria-label={t("opp.status")}>
            {(["open", "all", "closed"] as const).map((s) => (
              <button key={s} className={cx(status === s && "on")} onClick={() => set("status", s === "open" ? "" : s)}>
                {t(`opp.status.${s}`)}
              </button>
            ))}
          </div>
          <select className="select" value={category} onChange={(e) => set("category", e.target.value)} aria-label={t("opp.category")}>
            <option value="">{t("opp.category")}</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`cat.${c}`)}
              </option>
            ))}
          </select>
          <select className="select" value={interest} onChange={(e) => set("interest", e.target.value)} aria-label={t("f.interests")}>
            <option value="">{t("f.interests")}</option>
            {INTERESTS.map((c) => (
              <option key={c} value={c}>
                {interestLabel(c, lang)}
              </option>
            ))}
          </select>
          <select className="select" value={verdict} onChange={(e) => set("verdict", e.target.value)} aria-label={t("opp.verdict")}>
            <option value="">{t("opp.verdict")}</option>
            {(["meets_published", "cannot_verify", "not_eligible"] as const).map((c) => (
              <option key={c} value={c}>
                {t(`verdict.${c}`)}
              </option>
            ))}
          </select>
          <select className="select" value={verification} onChange={(e) => set("verification", e.target.value)} aria-label={t("opp.verification")}>
            <option value="">{t("opp.verification")}</option>
            {(["verified", "partial", "unverified"] as const).map((c) => (
              <option key={c} value={c}>
                {t(`ver.${c}`)}
              </option>
            ))}
          </select>
          <select className="select" value={within} onChange={(e) => set("within", e.target.value)} aria-label={t("opp.within")}>
            <option value="">{t("opp.within")}</option>
            {[14, 30, 60].map((d) => (
              <option key={d} value={d}>
                {t("opp.withinN", { n: d })}
              </option>
            ))}
          </select>
          <button className={cx("chip", saved && "on")} aria-pressed={saved} onClick={() => set("saved", saved ? "" : "1")}>
            <Icon name="star" size={14} fill={saved} /> {t("opp.saved")}
          </button>
          <span className="grow" />
          <select className="select" value={sort} onChange={(e) => set("sort", e.target.value === "match" ? "" : e.target.value)} aria-label={t("opp.sort")}>
            {["match", "deadline", "verified", "name"].map((s) => (
              <option key={s} value={s}>
                {t("opp.sort")}: {t(`opp.sort.${s}`)}
              </option>
            ))}
          </select>
          {active > 0 && (
            <button className="btn btn-sm btn-quiet" onClick={reset}>
              {t("opp.reset")}
            </button>
          )}
        </div>
      </div>

      {sort === "match" && !profile.isDemo && (
        <p className="hint" style={{ marginBottom: 16 }}>
          {t("opp.matchNote")}
        </p>
      )}

      {list.error && <ErrorNote error={list.error} retry={list.reload} />}
      {list.loading && !list.data && <LoadingBlock rows={5} />}

      {list.data && items.length === 0 && (
        <Empty
          title={t("opp.empty.t")}
          action={
            active > 0 || status !== "all" ? (
              <button
                className="btn"
                onClick={() => {
                  setQDraft("");
                  setSp(new URLSearchParams({ status: "all" }), { replace: true });
                }}
              >
                {t("opp.empty.cta")}
              </button>
            ) : undefined
          }
        >
          {t("opp.empty.b")}
        </Empty>
      )}

      {items.length > 0 && (
        <div className="ix" style={{ opacity: list.loading ? 0.6 : 1, transition: "opacity .15s" }}>
          <div className="ix-head" aria-hidden>
            <span>№</span>
            <span>{t("opp.col.name")}</span>
            <span>{t("opp.col.status")}</span>
            <span>{t("opp.col.deadline")}</span>
            <span>{t("opp.col.fit")}</span>
            <span />
          </div>
          {items.map((it, i) => {
            const o = it.opportunity;
            return (
              <Link key={o.id} to={`/opportunities/${o.id}`} className="ix-row">
                
                <span style={{ minWidth: 0 }}>
                  <span className="ix-name">{o.name}</span>
                  <span className="ix-org" style={{ display: "block" }}>
                    {o.organization}, {t(`cat.${o.category}`).toLowerCase()}
                  </span>
                </span>
                <span className="ix-cell">
                  <Avail a={it.eligibility.availability} />
                  <span className="sub">
                    <Stamp status={o.verification.status} />
                  </span>
                </span>
                <span className="ix-cell">
                  {o.cycle.deadline ? date(o.cycle.deadline.slice(0, 10), { day: "numeric", month: "short", year: "numeric" }) : t("ov.noDeadline")}
                  {it.daysLeft != null && it.daysLeft >= 0 && <span className="sub mono">{t("ov.daysLeft", { n: it.daysLeft })}</span>}
                </span>
                <span className="ix-cell">
                  <Verdict v={it.eligibility.verdict} />
                </span>
                <span className="ix-cell" style={{ textAlign: "right" }}>
                  <StarButton on={it.saved} onClick={() => toggleSave(it)} label={it.saved ? t("opp.unsave") : t("opp.save")} />
                </span>
              </Link>
            );
          })}
        </div>
      )}

      <p className="hint" style={{ marginTop: 28, maxWidth: "70ch" }}>
        {t("opp.footnote")}
      </p>
    </div>
  );
}
