import { Link, useSearchParams } from "react-router-dom";
import type { OpportunityListItem } from "../../shared/schema";
import { ErrorNote, LoadingBlock, Stamp } from "../components/ui";
import { useI18n } from "../i18n";
import { useEvents } from "../useEvents";
import { stateOf } from "../x/Gaps";
import { prizeOf } from "../x/factText";
import { usePlan } from "../x/usePlan";

/** Two or three programmes side by side, on the conditions that decide whether to apply. */
export function Compare() {
  const { t, L, date, lang } = useI18n();
  const [sp] = useSearchParams();
  const { list, all } = useEvents();
  const plan = usePlan();
  if (!list.data) return list.error ? <ErrorNote error={list.error} retry={list.reload} /> : <LoadingBlock rows={5} />;

  const items = (sp.get("ids") ?? "")
    .split(",")
    .slice(0, 3)
    .map((id) => all.find((i) => i.opportunity.id === id))
    .filter((i): i is OpportunityListItem => !!i);

  const none = t("card.none");
  const range = (min?: number, max?: number) => (min != null && max != null ? `${min}–${max}` : min != null ? `${min}+` : max != null ? `≤ ${max}` : null);
  const rows: [string, (i: OpportunityListItem) => React.ReactNode][] = [
    [t("card.deadline"), (i) => (i.opportunity.cycle.deadline ? date(i.opportunity.cycle.deadline.slice(0, 10)) : none)],
    [t("card.age"), (i) => range(i.opportunity.eligibility.age?.min, i.opportunity.eligibility.age?.max) ?? none],
    [t("cmp.grade"), (i) => (i.opportunity.eligibility.grades ? range(i.opportunity.eligibility.grades.min, i.opportunity.eligibility.grades.max) : (i.opportunity.eligibility.graduationYears ? t("cmp.gradYear", { v: i.opportunity.eligibility.graduationYears.join(", ") }) : none))],
    [t("card.countries"), (i) => (i.opportunity.eligibility.countries.mode === "any" ? t("card.any") : i.opportunity.eligibility.countries.mode === "list" ? i.opportunity.eligibility.countries.list?.join(", ") : none)],
    [t("iv2.format"), (i) => (i.opportunity.format === "unknown" ? none : t(`iv2.f.${i.opportunity.format}`))],
    [t("x.cost"), (i) => (i.opportunity.cost.kind === "unknown" ? none : t(`cost.${i.opportunity.cost.kind}`))],
    [t("x.prize"), (i) => prizeOf(i, lang) ?? none],
    [t("cmp.materials"), (i) => (i.opportunity.documents.length ? i.opportunity.documents.map((d) => L(d)).join("; ") : none)],
    [
      t("cmp.status"),
      (i) => {
        const c = i.eligibility.criteria;
        if (!c.length) return t("why.unread");
        return c.map((x) => {
          const s = stateOf(x);
          return (
            <span key={x.id} className={`x-st s-${s}`}>
              {x.label}: {t(`fit.s.${s}`)}
            </span>
          );
        });
      },
    ],
    [t("cmp.check"), (i) => <Stamp status={i.opportunity.verification.status} date={i.opportunity.verification.lastVerified} />],
  ];

  return (
    <div className="x-wall">
      <h1 className="x-hello">{t("cmp.h")}</h1>
      {items.length < 2 ? (
        <div className="x-card x-empty">
          <p>{t("cmp.need")}</p>
          <Link to="/opportunities" className="x-btn">
            {t("sr.allTab")}
          </Link>
        </div>
      ) : (
        <div className="x-frame x-cmp" style={{ ["--n" as string]: items.length }}>
          <div className="x-cmp-row head">
            {items.map((i) => (
              <div key={i.opportunity.id}>
                <Link to={`/opportunities/${i.opportunity.id}`}>
                  <b>{i.opportunity.name}</b>
                </Link>
                {i.opportunity.officialUrl && (
                  <a href={i.opportunity.officialUrl} target="_blank" rel="noreferrer noopener">
                    {t("iv2.site")} ↗
                  </a>
                )}
                {i.eligibility.availability !== "closed" && (
                  <button type="button" className="x-ghost sm" disabled={plan.busy || plan.inPlan(i)} onClick={() => void plan.add(i)}>
                    {t(plan.inPlan(i) ? "sr.mine" : "iv2.add")}
                  </button>
                )}
              </div>
            ))}
          </div>
          {rows.map(([label, cell]) => (
            <section key={label}>
              <h2>{label}</h2>
              <div className="x-cmp-row">
                {items.map((i) => (
                  <div key={i.opportunity.id}>{cell(i)}</div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
