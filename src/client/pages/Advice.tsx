import { useState } from "react";
import { Link } from "react-router-dom";
import type { ApplicationRecord, OpportunityListItem, Reason } from "../../shared/schema";
import { ErrorNote, LoadingBlock, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, cx, del, get, put, useAsync } from "../lib";
import { useSession } from "../session";
import { interestLabel } from "../../shared/labels";
import { Mark } from "../x/brand";
import { prizeOf, todo } from "../x/facts";
import { usePlan } from "../x/usePlan";

const GOOD: Reason[] = ["interesting", "level", "prize"];
const BAD: Reason[] = ["hard", "boring", "dates", "far"];

/** Ustoz proposes one event at a time: accept it and get a plan, or say what is wrong with it. */
export function Advice() {
  const { t, date, lang } = useI18n();
  const toast = useToast();
  const { profile } = useSession();
  const res = useAsync(() => get<{ items: OpportunityListItem[]; rated: number }>("/advice"), []);
  const plan = usePlan();
  const [pickedId, setPickedId] = useState<string | null>(null);
  /** the card being answered stays put until the student moves on */
  const [held, setHeld] = useState<{ item: OpportunityListItem; step: "plan" | "no"; app?: ApplicationRecord } | null>(null);
  const [reasons, setReasons] = useState<Reason[]>([]);
  const [saving, setSaving] = useState(false);

  if (res.error) return <ErrorNote error={res.error} retry={res.reload} />;
  if (!res.data) return <LoadingBlock rows={5} />;
  const items = res.data.items;
  const item = held?.item ?? items.find((i) => i.opportunity.id === pickedId) ?? items[0];

  const leave = () => {
    setHeld(null);
    setReasons([]);
    setPickedId(null);
    res.reload();
  };
  const rate = async (good: boolean) => {
    setSaving(true);
    try {
      await put(`/feedback/${item!.opportunity.id}`, { good, reasons });
      toast(t("u.learned"));
      leave();
    } catch (e) {
      toast((e as ApiError).message, true);
    } finally {
      setSaving(false);
    }
  };
  const accept = async () => {
    const app = await plan.add(item!);
    if (app) {
      setReasons([]);
      setHeld({ item: item!, step: "plan", app });
    }
  };
  const reset = async () => {
    try {
      await del("/feedback");
      leave();
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  };

  const chips = (from: Reason[]) => (
    <div className="x-why">
      {from.map((r) => {
        const on = reasons.includes(r);
        return (
          <button key={r} type="button" className={cx("x-chip", on && "on")} aria-pressed={on} onClick={() => setReasons(on ? reasons.filter((x) => x !== r) : [...reasons, r])}>
            {t(`u.r.${r}`)}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="x-advice">
      <header>
        <h1 className="x-hello">{t("u.advice")}</h1>
        {res.data.rated > 0 && (
          <button type="button" className="x-link" onClick={() => void reset()}>
            {t("u.reset")}
          </button>
        )}
      </header>

      {!item ? (
        <div className="x-card x-empty">
          <p>{t("u.none")}</p>
          <Link to="/opportunities" className="x-btn">
            {t("sr.allTab")}
          </Link>
        </div>
      ) : (
        <div className="x-deck">
          <article className="x-card x-offer">
            <div className="x-offer-top">
              <Mark item={item} />
              <div>
                <h2>
                  <Link to={`/opportunities/${item.opportunity.id}`}>{item.opportunity.name}</Link>
                </h2>
                <small>{item.opportunity.organization}</small>
              </div>
            </div>
            <dl>
              {prizeOf(item, lang) && (
                <div>
                  <dt>{t("u.prizeH")}</dt>
                  <dd>{prizeOf(item, lang)}</dd>
                </div>
              )}
              {item.opportunity.cost.kind !== "unknown" && (
                <div>
                  <dt>{t("x.cost")}</dt>
                  <dd>{t(`cost.${item.opportunity.cost.kind}`)}</dd>
                </div>
              )}
              <div>
                <dt>{t("iv2.deadline")}</dt>
                <dd>{item.opportunity.cycle.deadline ? date(item.opportunity.cycle.deadline.slice(0, 10), { day: "numeric", month: "short" }) : t("u.onSite")}</dd>
              </div>
              <div>
                <dt>{t("iv2.format")}</dt>
                <dd>{item.opportunity.format === "unknown" ? t("u.onSite") : t(`iv2.f.${item.opportunity.format}`)}</dd>
              </div>
            </dl>

            {held?.step === "plan" ? (
              <>
                <h3>{t("u.plan")}</h3>
                <ol>
                  {held.app!.tasks.map((x) => (
                    <li key={x.id}>
                      <span>{x.title}</span>
                      {x.due && <time>{date(x.due, { day: "numeric", month: "short" })}</time>}
                    </li>
                  ))}
                </ol>
                <p className="x-note">{t("u.planNote")}</p>
                <h3>{t("u.good")}</h3>
                {chips(GOOD)}
                <div className="x-acts">
                  <button type="button" className="x-btn" disabled={saving} onClick={() => void rate(true)}>
                    {t("u.next")}
                  </button>
                  <Link to="/plan" className="x-ghost">
                    {t("sr.mine")}
                  </Link>
                </div>
              </>
            ) : held?.step === "no" ? (
              <>
                <h3>{t("u.bad")}</h3>
                {chips(BAD)}
                <div className="x-acts">
                  <button type="button" className="x-btn" disabled={saving || !reasons.length} onClick={() => void rate(false)}>
                    {t("u.next")}
                  </button>
                  <button type="button" className="x-ghost" onClick={() => (setHeld(null), setReasons([]))}>
                    {t("common.back")}
                  </button>
                </div>
              </>
            ) : (
              <>
                <h3>{t("u.todo")}</h3>
                <p className="x-do">{todo(item.opportunity, t, lang)}</p>
                {!!profile && item.opportunity.tags.some((x) => profile.interests.includes(x)) && (
                  <p className="x-note">
                    {t("u.because", {
                      v: item.opportunity.tags
                        .filter((x) => profile.interests.includes(x))
                        .map((x) => interestLabel(x, lang))
                        .join(", "),
                    })}
                  </p>
                )}
                <div className="x-acts">
                  <button type="button" className="x-btn" disabled={plan.busy} onClick={() => void accept()}>
                    {t("u.accept")}
                  </button>
                  <button type="button" className="x-ghost" onClick={() => (setReasons([]), setHeld({ item, step: "no" }))}>
                    {t("u.no")}
                  </button>
                  {item.opportunity.officialUrl && (
                    <a className="x-link" href={item.opportunity.officialUrl} target="_blank" rel="noreferrer noopener">
                      {t("iv2.site")} ↗
                    </a>
                  )}
                </div>
              </>
            )}
          </article>

          <ul className="x-queue">
            {items
              .filter((i) => i.opportunity.id !== item.opportunity.id)
              .map((i) => (
                <li key={i.opportunity.id}>
                  <button type="button" disabled={!!held} onClick={() => setPickedId(i.opportunity.id)}>
                    <Mark item={i} />
                    <span>
                      <b>{i.opportunity.name}</b>
                      <small>{prizeOf(i, lang) ?? i.opportunity.organization}</small>
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        </div>
      )}
    </div>
  );
}
