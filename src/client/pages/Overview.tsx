import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { Achievement, ApplicationRecord, NextMoveItem, NextMoveResponse, OpportunityListItem } from "../../shared/schema";
import { YearRuler } from "../components/YearRuler";
import { Empty, ErrorNote, Icon, LoadingBlock, Section, Spinner, Stamp, Verdict, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, get, post, useAsync } from "../lib";
import { useProfile, useSession } from "../session";

const daysLeft = (iso: string | null) => (iso ? Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000) : null);

export function Overview() {
  const { t, date } = useI18n();
  const profile = useProfile();
  const { status } = useSession();
  const toast = useToast();

  const next = useAsync(() => get<NextMoveResponse>("/next-move"), []);
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), []);
  const growth = useAsync(() => get<{ achievements: Achievement[] }>("/growth"), []);
  const opps = useAsync(() => get<{ items: OpportunityListItem[] }>("/opportunities?status=all"), []);

  const byId = useMemo(() => Object.fromEntries((opps.data?.items ?? []).map((i) => [i.opportunity.id, i])), [opps.data]);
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
  const todayLabel = date(new Date().toISOString(), { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <>
      <div className="band on-accent">
        <div className="band-in">
          <p className="nm-kicker">
            {t("ov.hello")} {profile.displayName}. {t("ov.nextMove")}
          </p>
          {next.loading && !next.data && <LoadingBlock rows={4} />}
          {next.error && <ErrorNote error={next.error} retry={next.reload} />}
          {next.data && !top && (
            <Empty
              title={t("ov.none.t")}
              action={
                <Link className="btn" to="/opportunities">
                  {t("ov.none.cta")}
                </Link>
              }
            >
              {t("ov.none.b")}
            </Empty>
          )}
          {next.data && top && <Hero item={top} opp={byId[top.opportunityId]} adding={adding === top.opportunityId} onAdd={() => addToPlan(top.opportunityId)} />}
          {next.data && !next.data.ai.configured && top && (
            <p className="hint" style={{ marginTop: 22, maxWidth: "70ch" }}>
              {t("ov.aiOff")}
            </p>
          )}
          {next.data?.ai.error && (
            <div className="banner" style={{ marginTop: 18 }}>
              <div>
                <b>{t("ov.aiErr")}</b> {next.data.ai.error}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="page">
        <Section label={t("ov.year")}>
          <p className="muted" style={{ maxWidth: "62ch", marginBottom: 30 }}>
            {t("ov.year.b")}
          </p>
          <div className="frame brk">
            <div className="panel">
              {opps.loading && !opps.data ? <LoadingBlock rows={4} /> : <YearRuler items={opps.data?.items ?? []} showFit linkRecords />}
            </div>
          </div>
        </Section>

        {rest.length > 0 && (
          <Section label={t("ov.alsoWorth")}>
            <div className="mini-ix">
              {rest.map((it) => {
                const o = byId[it.opportunityId]?.opportunity;
                return (
                  <Link key={it.opportunityId} to={`/opportunities/${it.opportunityId}`}>
                    <span>
                      <span className="ix-name">{o?.name ?? it.opportunityId}</span>
                      <span className="ix-org" style={{ display: "block" }}>
                        {it.deadlineText ?? t("ov.noDeadline")}
                      </span>
                    </span>
                    <Verdict v={it.verdict} />
                  </Link>
                );
              })}
            </div>
          </Section>
        )}

      <Section label={t("ov.deadlines")}>
        {apps.loading && !apps.data ? (
          <LoadingBlock rows={2} />
        ) : deadlines.length === 0 ? (
          <p className="muted" style={{ maxWidth: "60ch" }}>
            {t("ov.deadlines.empty")}{" "}
            <Link to="/plan" className="link">
              {t("nav.plan")}
            </Link>
          </p>
        ) : (
          <ul className="deadline-list">
            {deadlines.map((d, i) => {
              const n = daysLeft(`${d.when}T23:59:00`);
              return (
                <li key={i}>
                  <span className={`when ${n != null && n < 0 ? "late" : n != null && n <= 14 ? "soon" : ""}`}>{date(d.when, { day: "2-digit", month: "short" })}</span>
                  <span>
                    <Link to={`/opportunities/${d.id}`} style={{ fontWeight: 550 }}>
                      {d.opp}
                    </Link>
                    <span className="muted"> — {d.label}</span>
                    {n != null && <span className="muted"> ({n < 0 ? t("ov.overdue") : t("ov.daysLeft", { n })})</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      {(next.data?.watch.length ?? 0) > 0 && (
        <Section label={t("ov.watch")}>
          <p className="muted" style={{ maxWidth: "62ch", marginBottom: 18 }}>
            {t("ov.watch.b")}
          </p>
          <ul className="lines">
            {next.data!.watch.map((w) => (
              <li key={w.opportunityId}>
                <span className="tick" aria-hidden />
                <span>
                  <Link to={`/opportunities/${w.opportunityId}`} style={{ fontWeight: 550 }}>
                    {byId[w.opportunityId]?.opportunity.name ?? w.opportunityId}
                  </Link>
                  <span className="muted small" style={{ display: "block", marginTop: 3 }}>
                    {w.reason}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section label={t("ov.you")}>
        <div className="stack-lg">
          {(next.data?.profileGaps.length ?? 0) > 0 ? (
            <div className="banner">
              <div className="stack" style={{ gap: 6 }}>
                <b>{t("ov.gaps")}</b>
                <ul className="lines" style={{ marginTop: 6 }}>
                  {next.data!.profileGaps.map((g) => (
                    <li key={g} style={{ padding: "4px 0", border: 0 }}>
                      <span className="tick" aria-hidden />
                      <span>{g}</span>
                    </li>
                  ))}
                </ul>
                <Link to="/profile" className="link">
                  {t("ov.gaps.cta")}
                </Link>
              </div>
            </div>
          ) : (
            next.data && <p className="muted">{t("ov.gaps.none")}</p>
          )}
          {growth.data && (
            <div>
              <p className="eyebrow" style={{ marginBottom: 12 }}>
                {t("ov.recent")}
              </p>
              {growth.data.achievements.length === 0 ? (
                <p className="muted">
                  {t("ov.recent.empty")}{" "}
                  <Link to="/growth" className="link">
                    {t("nav.growth")}
                  </Link>
                </p>
              ) : (
                <ul className="lines">
                  {growth.data.achievements.slice(0, 3).map((a) => (
                    <li key={a.id}>
                      <span className="tick">{a.kind.slice(0, 3).toUpperCase()}</span>
                      <span>
                        {a.title}
                        <span className="muted small"> {a.date ? date(a.date) : t("g.noDate")}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {status && !status.ai.configured && (
            <p className="hint">
              <Link to="/advisor" className="link">
                {t("ov.setupAi")}
              </Link>
            </p>
          )}
        </div>
      </Section>
      </div>
    </>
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
