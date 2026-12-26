import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { APPLICATION_STATUSES, type ApplicationRecord, type ApplicationStatus, type OpportunityListItem } from "../../shared/schema";
import { ConfirmModal, Empty, ErrorNote, Icon, LoadingBlock, Section, Spinner, Stamp, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, cx, del, get, patch, post, useAsync } from "../lib";

const FINAL: ApplicationStatus[] = ["submitted", "interview", "accepted", "rejected", "withdrawn"];

export function Plan() {
  const { t, date } = useI18n();
  const toast = useToast();
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), [], "apps");
  const opps = useAsync(() => get<{ items: OpportunityListItem[] }>("/opportunities?status=all"), [], "opps");
  const [removeId, setRemoveId] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);

  const byId = useMemo(() => Object.fromEntries((opps.data?.items ?? []).map((i) => [i.opportunity.id, i])), [opps.data]);
  const list = apps.data?.applications ?? [];
  const inPlan = new Set(list.map((a) => a.opportunityId));
  const addable = (opps.data?.items ?? []).filter((i) => i.eligibility.availability !== "closed" && !inPlan.has(i.opportunity.id));

  const run = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      apps.reload();
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  };

  const add = async (id: string) => {
    setAdding(true);
    await run(() => post("/applications", { opportunityId: id }));
    setAdding(false);
  };

  const upcoming = useMemo(() => {
    const rows: { when: string; text: string; app: string; id: string }[] = [];
    for (const a of list) {
      const name = byId[a.opportunityId]?.opportunity.name ?? a.opportunityId;
      if (a.deadline && !FINAL.includes(a.status)) rows.push({ when: a.deadline, text: t("ov.deadlineOf"), app: name, id: a.opportunityId });
      for (const k of a.tasks) if (k.due && !k.done && k.due !== a.deadline) rows.push({ when: k.due, text: k.title, app: name, id: a.opportunityId });
    }
    return rows.sort((x, y) => x.when.localeCompare(y.when)).slice(0, 6);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, byId]);

  return (
    <div className="page">
      <div className="page-head">
        <p className="eyebrow">{t("nav.plan")}</p>
        <h1 className="h1">{t("pl.h")}</h1>
        <p className="lede">{t("pl.lede")}</p>
      </div>

      {apps.loading && !apps.data && <LoadingBlock rows={4} />}
      {apps.error && <ErrorNote error={apps.error} retry={apps.reload} />}

      {apps.data && (
        <>
          {upcoming.length > 0 && (
            <Section n="00" label={t("pl.upcoming")}>
              <ul className="deadline-list">
                {upcoming.map((u, i) => {
                  const n = Math.ceil((Date.parse(`${u.when}T23:59:00`) - Date.now()) / 86_400_000);
                  return (
                    <li key={i}>
                      <span className={cx("when", n < 0 ? "late" : n <= 14 ? "soon" : "")}>{date(u.when, { day: "2-digit", month: "short" })}</span>
                      <span>
                        <Link to={`/opportunities/${u.id}`} style={{ fontWeight: 550 }}>{u.app}</Link>
                        <span className="muted"> — {u.text}</span>
                        <span className="muted"> ({n < 0 ? t("ov.overdue") : t("ov.daysLeft", { n })})</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Section>
          )}

          <Section n="01" label={t("pl.apps")}>
            {list.length === 0 && (
              <Empty title={t("pl.empty.t")} action={<Link className="btn" to="/opportunities">{t("nav.opportunities")}</Link>}>
                {t("pl.empty.b")}
              </Empty>
            )}
            {list.map((a) => (
              <AppItem key={a.id} a={a} item={byId[a.opportunityId]} run={run} onRemove={() => setRemoveId(a.id)} />
            ))}
          </Section>

          <Section n="02" label={t("pl.add")}>
            {addable.length === 0 ? (
              <p className="muted">{t("pl.add.none")}</p>
            ) : (
              <ul className="lines">
                {addable.map((i) => (
                  <li key={i.opportunity.id} style={{ alignItems: "center", justifyContent: "space-between" }}>
                    <span>
                      <Link to={`/opportunities/${i.opportunity.id}`} style={{ fontWeight: 550 }}>{i.opportunity.name}</Link>
                      <span className="muted small" style={{ display: "block" }}>{i.opportunity.cycle.deadlineText ?? t("ov.noDeadline")}</span>
                    </span>
                    <button className="btn btn-sm" disabled={adding} onClick={() => add(i.opportunity.id)}>
                      {adding ? <Spinner /> : <Icon name="plus" size={14} />} {t("det.addPlan")}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </>
      )}

      {removeId != null && (
        <ConfirmModal
          title={t("pl.remove.t")}
          body={t("pl.remove.b")}
          confirmLabel={t("common.delete")}
          danger
          onConfirm={async () => {
            await run(() => del(`/applications/${removeId}`));
            setRemoveId(null);
          }}
          onCancel={() => setRemoveId(null)}
        />
      )}
    </div>
  );
}

function AppItem({ a, item, run, onRemove }: { a: ApplicationRecord; item?: OpportunityListItem; run: (fn: () => Promise<unknown>) => Promise<void>; onRemove: () => void }) {
  const { t } = useI18n();
  const o = item?.opportunity;
  const [task, setTask] = useState("");
  const [taskDue, setTaskDue] = useState("");
  const [doc, setDoc] = useState("");
  const [notes, setNotes] = useState(a.notes);

  const doneTasks = a.tasks.filter((x) => x.done).length;
  const haveDocs = a.docs.filter((x) => x.have).length;
  const total = a.tasks.length + a.docs.length;
  const pct = total ? Math.round(((doneTasks + haveDocs) / total) * 100) : 0;

  return (
    <article className="app-item">
      <div className="app-head">
        <div>
          <Link to={`/opportunities/${a.opportunityId}`} className="ix-name" style={{ textDecoration: "none" }}>
            {o?.name ?? a.opportunityId}
          </Link>
          <div className="row small muted" style={{ marginTop: 6, gap: 14 }}>
            <span>{o?.organization}</span>
            {o && <Stamp status={o.verification.status} date={o.verification.lastVerified} />}
            {o?.officialUrl && (
              <a className="link" href={o.officialUrl} target="_blank" rel="noreferrer noopener">
                {t("common.official")} <Icon name="external" size={12} />
              </a>
            )}
          </div>
        </div>
        <div className="row">
          <select className="select" style={{ width: "auto", minHeight: 34 }} value={a.status} aria-label={t("pl.status")} onChange={(e) => run(() => patch(`/applications/${a.id}`, { status: e.target.value }))}>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>{t(`status.${s}`)}</option>
            ))}
          </select>
          <button className="btn btn-icon btn-ghost" aria-label={t("common.delete")} onClick={onRemove}>
            <Icon name="trash" size={15} />
          </button>
        </div>
      </div>

      <div style={{ marginBottom: 18 }}>
        <div className="row small muted" style={{ justifyContent: "space-between", marginBottom: 6 }}>
          <span className="mono">{t("pl.progress")}</span>
          <span className="mono">{total ? `${doneTasks + haveDocs}/${total}` : t("pl.progress.none")}</span>
        </div>
        <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="app-body">
        <div>
          <p className="eyebrow" style={{ marginBottom: 8 }}>{t("pl.tasks")}</p>
          <ul className="lines">
            {a.tasks.map((k) => (
              <li key={k.id} style={{ alignItems: "center" }}>
                <label className={cx("check", k.done && "done")} style={{ flex: 1 }}>
                  <input type="checkbox" checked={k.done} onChange={() => run(() => patch(`/applications/${a.id}/tasks/${k.id}`, { done: !k.done }))} />
                  <span>
                    {k.title}
                    {k.due && <span className="muted small"> {k.due}</span>}
                  </span>
                </label>
                <button className="btn btn-icon btn-ghost" aria-label={t("common.delete")} onClick={() => run(() => del(`/applications/${a.id}/tasks/${k.id}`))}>
                  <Icon name="x" size={13} />
                </button>
              </li>
            ))}
          </ul>
          <form
            className="addrow"
            onSubmit={(e) => {
              e.preventDefault();
              if (!task.trim()) return;
              void run(() => post(`/applications/${a.id}/tasks`, { title: task.trim(), due: taskDue || null })).then(() => {
                setTask("");
                setTaskDue("");
              });
            }}
          >
            <input className="input" value={task} maxLength={160} placeholder={t("pl.task.ph")} aria-label={t("pl.task.ph")} onChange={(e) => setTask(e.target.value)} />
            <input type="date" className="input" style={{ maxWidth: 150, flex: "none" }} value={taskDue} onChange={(e) => setTaskDue(e.target.value)} aria-label={t("g.goals.date")} />
            <button className="btn btn-sm" disabled={!task.trim()}>{t("common.add")}</button>
          </form>
        </div>

        <div>
          <p className="eyebrow" style={{ marginBottom: 8 }}>{t("pl.docs")}</p>
          <ul className="lines">
            {a.docs.map((d) => (
              <li key={d.id} style={{ alignItems: "center" }}>
                <label className={cx("check", d.have && "done")} style={{ flex: 1 }}>
                  <input type="checkbox" checked={d.have} onChange={() => run(() => patch(`/applications/${a.id}/docs/${d.id}`, { have: !d.have }))} />
                  <span>{d.name}</span>
                </label>
                <button className="btn btn-icon btn-ghost" aria-label={t("common.delete")} onClick={() => run(() => del(`/applications/${a.id}/docs/${d.id}`))}>
                  <Icon name="x" size={13} />
                </button>
              </li>
            ))}
          </ul>
          <form
            className="addrow"
            onSubmit={(e) => {
              e.preventDefault();
              if (!doc.trim()) return;
              void run(() => post(`/applications/${a.id}/docs`, { name: doc.trim() })).then(() => setDoc(""));
            }}
          >
            <input className="input" value={doc} maxLength={120} placeholder={t("pl.doc.ph")} aria-label={t("pl.doc.ph")} onChange={(e) => setDoc(e.target.value)} />
            <button className="btn btn-sm" disabled={!doc.trim()}>{t("common.add")}</button>
          </form>

          <div className="stack" style={{ marginTop: 22 }}>
            <label className="field">
              <span className="label">{t("d.deadline")}</span>
              <input type="date" className="input" value={a.deadline ?? ""} onChange={(e) => run(() => patch(`/applications/${a.id}`, { deadline: e.target.value || null }))} />
              <span className="hint">{o?.cycle.deadlineText ? `${t("pl.official")}: ${o.cycle.deadlineText}` : t("pl.noOfficial")}</span>
            </label>
            <label className="field">
              <span className="label">{t("pl.notes")}</span>
              <textarea className="textarea" rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== a.notes && run(() => patch(`/applications/${a.id}`, { notes }))} />
            </label>
          </div>
        </div>
      </div>
    </article>
  );
}
