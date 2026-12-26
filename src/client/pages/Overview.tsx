import { Link } from "react-router-dom";
import type { ApplicationRecord, NextMoveResponse, OpportunityListItem } from "../../shared/schema";
import { ErrorNote, Icon, LoadingBlock } from "../components/ui";
import { useI18n } from "../i18n";
import { cx, get, useAsync } from "../lib";
import { useProfile } from "../session";

const FINAL = ["submitted", "interview", "accepted", "rejected", "withdrawn"];

export function Overview() {
  const { t } = useI18n();
  const profile = useProfile();
  const next = useAsync(() => get<NextMoveResponse>("/next-move"), [], "next");
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), [], "apps");
  const opps = useAsync(() => get<{ items: OpportunityListItem[] }>("/opportunities?status=all"), [], "opps");

  const error = next.error ?? apps.error ?? opps.error;
  const ready = next.data && apps.data && opps.data;

  const list = apps.data?.applications ?? [];
  const fit = (opps.data?.items ?? []).filter((i) => i.eligibility.availability !== "closed" && i.eligibility.verdict !== "not_eligible").length;
  const profileDone = next.data?.profileGaps.length === 0;
  const days = list
    .filter((a) => a.deadline && !FINAL.includes(a.status))
    .map((a) => Math.ceil((Date.parse(`${a.deadline}T23:59:00`) - Date.now()) / 86_400_000))
    .filter((n) => n >= 0)
    .sort((a, b) => a - b)[0];

  const steps = [
    { to: "/profile", icon: "user", title: t("nav.profile"), value: profileDone ? t("dz.done") : t("dz.todo"), done: profileDone, cta: profileDone ? t("common.edit") : t("dz.fill") },
    { to: "/opportunities", icon: "compass", title: t("nav.opportunities"), value: t("dz.fits", { n: fit }), done: list.length > 0, cta: t("dz.choose") },
    { to: "/plan", icon: "flag", title: t("nav.plan"), value: days != null ? t("ov.daysLeft", { n: days }) : t("dz.inplan", { n: list.length }), done: list.some((a) => FINAL.includes(a.status)), cta: t("dz.open") },
  ];
  const current = !profileDone ? 0 : list.length === 0 ? 1 : 2;

  return (
    <div className="page dz-start">
      <h1 className="h1">
        {t("ov.hello")} {profile.displayName}
      </h1>
      {error && <ErrorNote error={error} retry={() => (next.reload(), apps.reload(), opps.reload())} />}
      {!ready ? (
        !error && <LoadingBlock rows={3} />
      ) : (
        <ol className="dz-steps">
          {steps.map((s, i) => (
            <li key={s.to}>
              <Link to={s.to} className={cx("dz-step", i === current && "now", s.done && "done")}>
                <span className="dz-num">{s.done ? <Icon name="check" size={20} /> : i + 1}</span>
                <Icon name={s.icon} size={30} />
                <b>{s.title}</b>
                <strong>{s.value}</strong>
                <span className={cx("btn", i !== current && "btn-quiet")}>{s.cta}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
