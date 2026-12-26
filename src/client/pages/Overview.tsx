import { useMemo, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import type { Achievement, ApplicationRecord, Essay, NextMoveItem, NextMoveResponse, OpportunityListItem } from "../../shared/schema";
import { YearRuler } from "../components/YearRuler";
import { Empty, ErrorNote, Icon, LoadingBlock, Spinner, Stamp, Verdict, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, get, post, useAsync } from "../lib";
import { useProfile, useSession } from "../session";

const daysLeft = (iso: string | null) => (iso ? Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000) : null);

export function Overview() {
  const { t, date } = useI18n();
  const profile = useProfile();
  const { status } = useSession();
  const toast = useToast();

  const next = useAsync(() => get<NextMoveResponse>("/next-move"), [], "next");
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), [], "apps");
  const growth = useAsync(() => get<{ achievements: Achievement[] }>("/growth"), [], "growth");
  const opps = useAsync(() => get<{ items: OpportunityListItem[] }>("/opportunities?status=all"), [], "opps");

  const byId = useMemo(() => Object.fromEntries((opps.data?.items ?? []).map((i) => [i.opportunity.id, i])), [opps.data]);
  const essays = useAsync(() => get<{ essays: Essay[] }>("/essays"), [], "essays");
  const [adding, setAdding] = useState<string | null>(null);

  const addToPlan = async (id: string) => {
    setAdding(id);
    try {
      await post("/applications", { opportunityId: id });
      toast(t("ov.added"));
      apps.reload();
      next.reload();
    } catch (e) {
      toast((e as ApiError).message, true);
    } finally {
      setAdding(null);
    }
  };

  const deadlines = useMemo(() => {
    const rows: { when: string; label: string; opp: string; id: string }[] = [];
    for (const a of apps.data?.applications ?? []) {
      const name = byId[a.opportunityId]?.opportunity.name ?? a.opportunityId;
      if (a.deadline) rows.push({ when: a.deadline, label: t("ov.deadlineOf"), opp: name, id: a.opportunityId });
      for (const task of a.tasks) if (task.due && !task.done && task.due !== a.deadline) rows.push({ when: task.due, label: task.title, opp: name, id: a.opportunityId });
    }
    return rows.sort((x, y) => x.when.localeCompare(y.when)).slice(0, 8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apps.data, byId]);

  const top = next.data?.items[0];
  const rest = next.data?.items.slice(1) ?? [];

  // Every step is read from the student's own records; nothing is awarded or invented.
  const list = apps.data?.applications ?? [];
  const checks = list.flatMap((a) => [...a.tasks.map((k) => k.done), ...a.docs.map((d) => d.have)]);
  const checked = checks.filter(Boolean).length;
  const achievements = growth.data?.achievements.length ?? 0;
  const saved = (opps.data?.items ?? []).some((i) => i.saved);
  const ready = !!(next.data && apps.data && growth.data && opps.data && essays.data);
  const steps = [
    { key: "dz.n.profile", icon: "user", to: "/profile", done: next.data?.profileGaps.length === 0 },
    { key: "dz.n.save", icon: "star", to: "/opportunities", done: saved },
    { key: "dz.n.plan", icon: "flag", to: "/plan", done: list.length > 0 },
    { key: "dz.n.record", icon: "trophy", to: "/growth", done: achievements > 0 },
    { key: "dz.n.essay", icon: "pen", to: "/essays", done: (essays.data?.essays.length ?? 0) > 0 },
    { key: "dz.n.check", icon: "doc", to: "/plan", done: checks.length > 0 && checked === checks.length },
    { key: "dz.n.send", icon: "send", to: "/plan", done: list.some((a) => ["submitted", "interview", "accepted", "rejected"].includes(a.status)) },
  ];
  const current = steps.findIndex((s) => !s.done);
  const nearest = deadlines.map((d) => daysLeft(`${d.when}T23:59:00`)).find((n) => n != null && n >= 0);
  const stats = [
    { icon: "clock", value: nearest ?? "—", key: "dz.s.near", tone: "amber" },
    { icon: "flag", value: list.length, key: "dz.s.plan", tone: "blue" },
    { icon: "check", value: `${checked}/${checks.length}`, key: "dz.s.tasks", tone: "green" },
    { icon: "trophy", value: achievements, key: "dz.s.ach", tone: "violet" },
  ];

  return (
    <div className="dz-home">
      <div className="dz-main">
        <p className="dz-hello">
          {t("ov.hello")} {profile.displayName}
        </p>
        <section className="dz-unit">
          <p className="dz-kicker">{t("dz.next")}</p>
          {next.loading && !next.data && <LoadingBlock rows={3} />}
          {next.error && <ErrorNote error={next.error} retry={next.reload} />}
          {next.data && !top && (
            <Empty title={t("ov.none.t")} action={<Link className="btn" to="/opportunities">{t("ov.none.cta")}</Link>}>
              {t("ov.none.b")}
            </Empty>
          )}
          {next.data && top && <Hero item={top} opp={byId[top.opportunityId]} adding={adding === top.opportunityId} onAdd={() => addToPlan(top.opportunityId)} />}
        </section>
        {next.data?.ai.error && (
          <div className="banner">
            <div>
              <b>{t("ov.aiErr")}</b> {next.data.ai.error}
            </div>
          </div>
        )}

        <section className="dz-pathsec">
          <h2 className="dz-h">{t("dz.path")}</h2>
          <p className="muted">{t("dz.path.b")}</p>
          {!ready ? (
            <LoadingBlock rows={4} />
          ) : (
            <ol className="dz-path">
              {steps.map((st, i) => {
                const state = st.done ? "done" : i === current ? "now" : "todo";
                return (
                  <li key={st.key} className={state} style={{ "--x": [0, 1, 1.6, 1, 0, -1, -1.6][i % 7] } as CSSProperties}>
                    <Link to={st.to} className="dz-node">
                      {state === "now" && <span className="dz-bubble">{t("dz.start")}</span>}
                      <span className="dz-disc">
                        <Icon name={st.done ? "check" : st.icon} size={30} fill={st.icon === "star" && !st.done} />
                      </span>
                      <span className="dz-cap">
                        <b>{t(st.key)}</b>
                        <small>{st.done ? t("dz.done") : state === "now" ? t("dz.start") : t("dz.later")}</small>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {rest.length > 0 && (
          <section>
            <h2 className="dz-h">{t("ov.alsoWorth")}</h2>
            <div className="dz-cards">
              {rest.map((it) => (
                <Link key={it.opportunityId} to={`/opportunities/${it.opportunityId}`} className="dz-card dz-row">
                  <span>
                    <b>{byId[it.opportunityId]?.opportunity.name ?? it.opportunityId}</b>
                    <small>{it.deadlineText ?? t("ov.noDeadline")}</small>
                  </span>
                  <Verdict v={it.verdict} />
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>

      <aside className="dz-rail">
        <div className="dz-stats">
          {stats.map((x) => (
            <div key={x.key} className={"dz-stat " + x.tone}>
              <Icon name={x.icon} size={22} />
              <b>{x.value}</b>
              <small>{t(x.key)}</small>
            </div>
          ))}
        </div>

        <div className="dz-card">
          <h3>{t("dz.deadlines")}</h3>
          {apps.loading && !apps.data ? (
            <LoadingBlock rows={2} />
          ) : deadlines.length === 0 ? (
            <p className="muted small">
              {t("ov.deadlines.empty")} <Link to="/plan" className="link">{t("nav.plan")}</Link>
            </p>
          ) : (
            <ul className="dz-dl">
              {deadlines.slice(0, 5).map((d, i) => {
                const n = daysLeft(`${d.when}T23:59:00`);
                return (
                  <li key={i}>
                    <span className={"dz-date" + (n != null && n <= 14 ? " soon" : "")}>{date(d.when, { day: "2-digit", month: "short" })}</span>
                    <span>
                      <Link to={`/opportunities/${d.id}`}>{d.opp}</Link>
                      <small>
                        {d.label}
                        {n != null && ` · ${n < 0 ? t("ov.overdue") : t("ov.daysLeft", { n })}`}
                      </small>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {(next.data?.profileGaps.length ?? 0) > 0 && (
          <div className="dz-card">
            <h3>{t("ov.gaps")}</h3>
            <ul className="dz-gaps">
              {next.data!.profileGaps.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
            <Link to="/profile" className="btn btn-quiet btn-sm">{t("ov.gaps.cta")}</Link>
          </div>
        )}

        {(next.data?.watch.length ?? 0) > 0 && (
          <details className="dz-card dz-more">
            <summary>
              {t("ov.watch")} <span>{next.data!.watch.length}</span>
            </summary>
            <p className="muted small">{t("ov.watch.b")}</p>
            <ul className="dz-gaps">
              {next.data!.watch.map((w) => (
                <li key={w.opportunityId}>
                  <Link to={`/opportunities/${w.opportunityId}`}>{byId[w.opportunityId]?.opportunity.name ?? w.opportunityId}</Link>
                  <small>{w.reason}</small>
                </li>
              ))}
            </ul>
          </details>
        )}

        {next.data && !next.data.ai.configured && top && <p className="hint">{t("ov.aiOff")}</p>}
        {status && !status.ai.configured && (
          <Link to="/advisor" className="link small">{t("ov.setupAi")}</Link>
        )}
      </aside>

      <section className="dz-year">
        <h2 className="dz-h">{t("ov.year")}</h2>
        <p className="muted">{t("ov.year.b")}</p>
        <div className="dz-card">{opps.loading && !opps.data ? <LoadingBlock rows={4} /> : <YearRuler items={opps.data?.items ?? []} showFit linkRecords />}</div>
      </section>
    </div>
  );
}

function Hero({ item, opp, adding, onAdd }: { item: NextMoveItem; opp?: OpportunityListItem; adding: boolean; onAdd: () => void }) {
  const { t } = useI18n();
  const o = opp?.opportunity;
  const n = daysLeft(item.deadline);
  const canAdd = item.action.kind !== "prepare" && item.verificationStatus !== "unverified";
  return (
    <article>
      <h2 className="nm-title">{o?.name ?? item.opportunityId}</h2>
      <div className="row" style={{ marginTop: 16, gap: 18 }}>
        <span className="muted">{o?.organization}</span>
        <Verdict v={item.verdict} />
        <Stamp status={item.verificationStatus} date={o?.verification.lastVerified} />
      </div>

      {item.aiNote && (
        <div className="ainote" style={{ marginTop: 26, maxWidth: "62ch" }}>
          <span className="tagline">{t("ov.aiNote")}</span>
          <p className="serif" style={{ fontSize: 20, lineHeight: 1.45 }}>
            {item.aiNote.whyItMatters}
          </p>
          <p>
            <b>{t("ov.firstStep")}:</b> {item.aiNote.firstStep}
          </p>
        </div>
      )}

      <details className="dz-why">
        <summary>{t("dz.why")}</summary>
      <div className="nm-grid">
        <div>
          <h3 className="h3" style={{ marginBottom: 14 }}>
            {t("ov.why")}
          </h3>
          <ul className="lines">
            {item.whyMatches.map((w, i) => (
              <li key={i}>
                <span className="tick" aria-hidden />
                <span>{w}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="h3" style={{ marginBottom: 14 }}>
            {t("ov.req")}
          </h3>
          {item.requirements.length ? (
            <ul className="lines">
              {item.requirements.map((r, i) => (
                <li key={i}>
                  <span className="tick" aria-hidden />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">{t("ov.req.none")}</p>
          )}
        </div>
      </div>

      </details>

      <div className="nm-foot">
        <div className="row" style={{ gap: 28, alignItems: "flex-end" }}>
          {n != null && n >= 0 ? (
            <div>
              <div className="nm-days num">{n}</div>
              <div className="mono muted" style={{ marginTop: 6 }}>
                {t("ov.daysLabel")}
              </div>
            </div>
          ) : null}
          <div className="small" style={{ maxWidth: "36ch" }}>
            <div className="mono muted" style={{ marginBottom: 4 }}>
              {t("d.deadline")}
            </div>
            {item.deadlineText ?? t("ov.noDeadline")}
          </div>
        </div>
        <div className="row">
          {item.sourceUrl && (
            <a className="btn btn-quiet" href={item.sourceUrl} target="_blank" rel="noreferrer noopener">
              {t("common.official")} <Icon name="external" size={14} />
            </a>
          )}
          <Link className="btn btn-quiet" to={`/opportunities/${item.opportunityId}`}>
            {t("common.details")}
          </Link>
          {item.action.kind === "prepare" ? (
            <Link className="btn btn-accent" to="/plan">
              {t("ov.openPlan")}
            </Link>
          ) : canAdd ? (
            <button className="btn btn-accent" disabled={adding} onClick={onAdd}>
              {adding ? <Spinner /> : t("ov.addPlan")}
            </button>
          ) : null}
        </div>
      </div>
      <p className="hint" style={{ marginTop: 14 }}>
        {item.action.label}
      </p>
    </article>
  );
}
