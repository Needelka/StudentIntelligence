import { useMemo, useState, type CSSProperties } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { APPLICATION_STATUSES, CATEGORIES, type ApplicationRecord, type OpportunityListItem } from "../../shared/schema";
import { Empty, ErrorNote, Icon, LoadingBlock, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, cx, del, get, patch, post, put, useAsync, useDebounced } from "../lib";

const TABS = ["fit", "saved", "plan", "all"] as const;
type Tab = (typeof TABS)[number];
const inTab: Record<Tab, (i: OpportunityListItem) => boolean> = {
  fit: (i) => i.eligibility.availability !== "closed" && i.eligibility.verdict !== "not_eligible",
  saved: (i) => i.saved,
  plan: (i) => i.applicationId != null,
  all: () => true,
};
const canPlan = (i: OpportunityListItem) => i.applicationId == null && i.eligibility.availability !== "closed" && i.opportunity.verification.status !== "unverified";

export function Opportunities() {
  const { t, date } = useI18n();
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const tab: Tab = (TABS as readonly string[]).includes(sp.get("tab") ?? "") ? (sp.get("tab") as Tab) : "fit";
  const q = sp.get("q") ?? "";
  const category = sp.get("category") ?? "";
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp);
    if (v) n.set(k, v);
    else n.delete(k);
    setSp(n, { replace: true });
  };

  const [qDraft, setQDraft] = useState(q);
  const dq = useDebounced(qDraft, 220);
  const query = useMemo(() => {
    const p = new URLSearchParams({ status: "all", sort: "match" });
    if (dq) p.set("q", dq);
    if (category) p.set("category", category);
    return p.toString();
  }, [dq, category]);

  const list = useAsync(() => get<{ items: OpportunityListItem[] }>(`/opportunities?${query}`), [query], `list:${query}`);
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), [], "apps");
  const all = list.data?.items ?? [];
  const items = all.filter(inTab[tab]);

  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast((e as ApiError).message, true);
    } finally {
      list.reload();
      apps.reload();
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <h1 className="h1">{t("nav.opportunities")}</h1>
      </div>

      <div className="rb">
        <div className="rb-tabs" role="tablist">
          {TABS.map((k) => (
            <button key={k} role="tab" aria-selected={tab === k} className={cx(tab === k && "on")} onClick={() => (set("tab", k === "fit" ? "" : k))}>
              {t(`dz.tab.${k}`)} <em>{all.filter(inTab[k]).length}</em>
            </button>
          ))}
        </div>

        <div className="rb-filters">
          <div className="rb-search">
            <Icon name="search" />
            <input className="input" value={qDraft} onChange={(e) => setQDraft(e.target.value)} placeholder={t("opp.search")} aria-label={t("opp.search")} />
          </div>
          <select className="select" value={category} onChange={(e) => set("category", e.target.value)} aria-label={t("opp.category")}>
            <option value="">{t("opp.category")}</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`cat.${c}`)}
              </option>
            ))}
          </select>
        </div>

        {list.error && <ErrorNote error={list.error} retry={list.reload} />}
        {list.loading && !list.data && (
          <div style={{ padding: 20 }}>
            <LoadingBlock rows={5} />
          </div>
        )}
        {list.data && items.length === 0 && <Empty title={t("opp.empty.t")} />}

        {items.map((it) => {
          const o = it.opportunity;
          const id = o.id;
          const crit = it.eligibility.criteria;
          const met = crit.filter((c) => c.status === "met").length;
          const app = apps.data?.applications.find((a) => a.id === it.applicationId);
          const left = it.daysLeft != null && it.daysLeft >= 0 ? t("ov.daysLeft", { n: it.daysLeft }) : null;
          const tone = it.eligibility.availability === "closed" ? "grey" : it.daysLeft != null && it.daysLeft <= 20 ? "amber" : it.saved ? "blue" : "violet";
          return (
            <div key={id} className="rb-row">
              <span className="rb-ava" aria-hidden>
                {o.name.slice(0, 1)}
              </span>
              <div className="rb-name">
                <Link to={`/opportunities/${id}`}>{o.name}</Link>
                <small>{o.organization}</small>
              </div>
              <div className={"rb-sig " + tone}>
                <span>
                  <Icon name={tone === "grey" ? "x" : tone === "blue" ? "star" : "clock"} size={17} />
                </span>
                <p>
                  <b>{o.cycle.deadline ? date(o.cycle.deadline.slice(0, 10), { day: "numeric", month: "long", year: "numeric" }) : t("ov.noDeadline")}</b>
                  <small>
                    {left ?? t(`avail.${it.eligibility.availability}`)} · {t(`ver.${o.verification.status}`)}
                  </small>
                </p>
              </div>
              <div className={"rb-fit " + it.eligibility.verdict}>
                <i style={{ "--p": crit.length ? (met / crit.length) * 100 : 0 } as CSSProperties} />
                <p>
                  <b>{crit.length ? `${met}/${crit.length}` : "—"}</b>
                  <small>{t(`verdict.${it.eligibility.verdict}`)}</small>
                </p>
              </div>
              <select
                className={cx("select", "rb-state", app && "in")}
                disabled={busy}
                aria-label={t("pl.status")}
                value={app ? app.status : ""}
                onChange={(e) => {
                  const v = e.target.value;
                  if (app) void run(() => patch(`/applications/${app.id}`, { status: v }));
                  else if (v === "plan") void run(async () => (await post("/applications", { opportunityId: id }), toast(t("ov.added"))));
                  else if (v === "save") void run(() => (it.saved ? del(`/saved/${id}`) : put(`/saved/${id}`)));
                }}
              >
                {app ? (
                  APPLICATION_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {t(`status.${s}`)}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="">{it.saved ? `★ ${t("opp.saved")}` : t("dz.what")}</option>
                    {canPlan(it) && <option value="plan">{t("det.addPlan")}</option>}
                    <option value="save">{it.saved ? t("opp.unsave") : t("opp.save")}</option>
                  </>
                )}
              </select>
              <Link className="btn btn-quiet rb-view" to={`/opportunities/${id}`}>
                {t("common.details")} →
              </Link>
            </div>
          );
        })}
      </div>

    </div>
  );
}
