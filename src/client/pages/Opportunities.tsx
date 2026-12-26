import { useMemo, useState, type CSSProperties } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { APPLICATION_STATUSES, CATEGORIES, INTERESTS, type ApplicationRecord, type OpportunityListItem } from "../../shared/schema";
import { interestLabel } from "../../shared/labels";
import { Empty, ErrorNote, Icon, LoadingBlock, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, cx, del, get, patch, post, put, useAsync, useDebounced } from "../lib";

const TABS = ["open", "all", "saved", "plan", "closed"] as const;
type Tab = (typeof TABS)[number];
const inTab: Record<Tab, (i: OpportunityListItem) => boolean> = {
  open: (i) => i.eligibility.availability !== "closed",
  all: () => true,
  saved: (i) => i.saved,
  plan: (i) => i.applicationId != null,
  closed: (i) => i.eligibility.availability === "closed",
};
const canPlan = (i: OpportunityListItem) => i.applicationId == null && i.eligibility.availability !== "closed" && i.opportunity.verification.status !== "unverified";

export function Opportunities() {
  const { t, lang, date } = useI18n();
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const tab: Tab = (TABS as readonly string[]).includes(sp.get("tab") ?? "") ? (sp.get("tab") as Tab) : "open";
  const q = sp.get("q") ?? "";
  const category = sp.get("category") ?? "";
  const interest = sp.get("interest") ?? "";
  const verification = sp.get("verification") ?? "";
  const verdict = sp.get("verdict") ?? "";
  const sort = sp.get("sort") ?? "match";

  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp);
    if (v) n.set(k, v);
    else n.delete(k);
    setSp(n, { replace: true });
  };

  const [qDraft, setQDraft] = useState(q);
  const dq = useDebounced(qDraft, 220);
  const query = useMemo(() => {
    const p = new URLSearchParams({ status: "all", sort });
    if (dq) p.set("q", dq);
    if (category) p.set("category", category);
    if (interest) p.set("interest", interest);
    if (verification) p.set("verification", verification);
    if (verdict) p.set("verdict", verdict);
    return p.toString();
  }, [dq, category, interest, verification, verdict, sort]);

  const list = useAsync(() => get<{ items: OpportunityListItem[] }>(`/opportunities?${query}`), [query], `list:${query}`);
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), [], "apps");
  const all = list.data?.items ?? [];
  const items = all.filter(inTab[tab]);

  const [picked, setPicked] = useState<string[]>([]);
  const chosen = items.filter((i) => picked.includes(i.opportunity.id));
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

  const addChosen = () =>
    run(async () => {
      for (const i of chosen.filter(canPlan)) await post("/applications", { opportunityId: i.opportunity.id });
      toast(t("ov.added"));
      setPicked([]);
    });

  const exportCsv = () => {
    const cell = (v: string) => `"${v.replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const rows = (chosen.length ? chosen : items).map(({ opportunity: o }) =>
      [o.name, o.organization, o.cycle.deadlineText ?? t("ov.noDeadline"), t(`ver.${o.verification.status}`), o.verification.lastVerified, o.officialUrl ?? ""].map(cell).join(","),
    );
    const head = [t("opp.col.name"), t("dz.org"), t("opp.col.deadline"), t("opp.verification"), t("dz.checked"), t("common.official")].map(cell).join(",");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + [head, ...rows].join("\r\n")], { type: "text/csv;charset=utf-8" }));
    a.download = "studentrise-opportunities.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const filtered = [category, interest, verification, verdict, q].some(Boolean);
  const select = (k: string, value: string, label: string, options: [string, string][]) => (
    <select className="select" value={value} onChange={(e) => set(k, e.target.value)} aria-label={label}>
      <option value="">{label}</option>
      {options.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );

  return (
    <div className="page">
      <div className="page-head">
        <h1 className="h1">{t("nav.opportunities")}</h1>
        <p className="lede">{t("opp.lede", { n: list.data ? all.length : "…" })}</p>
      </div>

      <div className="rb">
        <div className="rb-tabs" role="tablist">
          {TABS.map((k) => (
            <button key={k} role="tab" aria-selected={tab === k} className={cx(tab === k && "on")} onClick={() => (setPicked([]), set("tab", k === "open" ? "" : k))}>
              {t(`dz.tab.${k}`)} <em>{all.filter(inTab[k]).length}</em>
            </button>
          ))}
        </div>

        <div className="rb-filters">
          <div className="rb-search">
            <Icon name="search" />
            <input className="input" value={qDraft} onChange={(e) => setQDraft(e.target.value)} placeholder={t("opp.search")} aria-label={t("opp.search")} />
          </div>
          {select("category", category, t("opp.category"), CATEGORIES.map((c) => [c, t(`cat.${c}`)]))}
          {select("interest", interest, t("f.interests"), INTERESTS.map((c) => [c, interestLabel(c, lang)]))}
          {select("verdict", verdict, t("opp.verdict"), (["meets_published", "cannot_verify", "not_eligible"] as const).map((c) => [c, t(`verdict.${c}`)]))}
          {select("verification", verification, t("opp.verification"), (["verified", "partial", "unverified"] as const).map((c) => [c, t(`ver.${c}`)]))}
          <select className="select" value={sort} onChange={(e) => set("sort", e.target.value === "match" ? "" : e.target.value)} aria-label={t("opp.sort")}>
            {["match", "deadline", "verified", "name"].map((s) => (
              <option key={s} value={s}>
                {t("opp.sort")}: {t(`opp.sort.${s}`)}
              </option>
            ))}
          </select>
          {filtered && (
            <button className="btn btn-quiet" onClick={() => (setQDraft(""), setSp(new URLSearchParams(tab === "open" ? {} : { tab }), { replace: true }))}>
              {t("opp.reset")}
            </button>
          )}
        </div>

        <div className="rb-bar">
          <label>
            <input type="checkbox" checked={items.length > 0 && chosen.length === items.length} onChange={(e) => setPicked(e.target.checked ? items.map((i) => i.opportunity.id) : [])} />
            <b>{chosen.length ? t("dz.picked", { n: chosen.length }) : t("dz.count", { n: items.length })}</b>
          </label>
          <span className="grow" />
          {chosen.some(canPlan) && (
            <button className="btn btn-accent" disabled={busy} onClick={addChosen}>
              <Icon name="plus" size={15} /> {t("det.addPlan")}
            </button>
          )}
          <button className="btn btn-quiet" disabled={!items.length} onClick={exportCsv}>
            <Icon name="download" size={15} /> {t("dz.export")}
          </button>
        </div>

        {list.error && <ErrorNote error={list.error} retry={list.reload} />}
        {list.loading && !list.data && (
          <div style={{ padding: 20 }}>
            <LoadingBlock rows={5} />
          </div>
        )}
        {list.data && items.length === 0 && <Empty title={t("opp.empty.t")}>{t("opp.empty.b")}</Empty>}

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
              <input type="checkbox" aria-label={o.name} checked={picked.includes(id)} onChange={(e) => setPicked(e.target.checked ? [...picked, id] : picked.filter((x) => x !== id))} />
              <span className="rb-ava" aria-hidden>
                {o.name.slice(0, 1)}
              </span>
              <div className="rb-name">
                <Link to={`/opportunities/${id}`}>{o.name}</Link>
                <small>
                  {o.organization} · {t(`cat.${o.category}`)}
                </small>
              </div>
              <div className={"rb-sig " + tone}>
                <span>
                  <Icon name={tone === "grey" ? "x" : tone === "blue" ? "star" : "clock"} size={17} />
                </span>
                <p>
                  <b>{o.cycle.deadline ? date(o.cycle.deadline.slice(0, 10), { day: "numeric", month: "long", year: "numeric" }) : t("ov.noDeadline")}</b>
                  <small>{left ?? t(`avail.${it.eligibility.availability}`)} · {t(`ver.${o.verification.status}`)}</small>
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

      <p className="hint" style={{ marginTop: 18, maxWidth: "80ch" }}>
        {t("opp.footnote")}
      </p>
    </div>
  );
}
