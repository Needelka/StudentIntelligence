import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FIELDS, type Field, type OpportunityListItem } from "../../shared/schema";
import { Empty, ErrorNote, Icon, LoadingBlock, StarButton, useToast } from "../components/ui";
import { FieldGlyph } from "../components/FieldGlyph";
import { useI18n } from "../i18n";
import { ApiError, cx, del, get, put, useAsync } from "../lib";
import { useProfile } from "../session";

const VIEWS = ["fit", "soon", "all", "saved"] as const;
type View = (typeof VIEWS)[number];
const PAGE = 24;

const time = (i: OpportunityListItem) => (i.opportunity.cycle.deadline ? new Date(i.opportunity.cycle.deadline).getTime() : Infinity);
const usable = (i: OpportunityListItem) => i.eligibility.availability !== "closed" && i.eligibility.verdict !== "not_eligible";

export function Explore() {
  const { t, date } = useI18n();
  const profile = useProfile();
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const view: View = (VIEWS as readonly string[]).includes(sp.get("tab") ?? "") ? (sp.get("tab") as View) : "fit";
  const field = sp.get("field") ?? "";
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [shown, setShown] = useState(PAGE);
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp);
    if (v) n.set(k, v);
    else n.delete(k);
    setSp(n, { replace: true });
    setShown(PAGE);
  };

  const list = useAsync(() => get<{ items: OpportunityListItem[] }>("/opportunities?status=all&sort=match"), [], "explore");
  const all = list.data?.items ?? [];

  const counts = useMemo(() => {
    const c: Partial<Record<Field, number>> = {};
    for (const i of all) if (usable(i) && i.opportunity.field) c[i.opportunity.field] = (c[i.opportunity.field] ?? 0) + 1;
    return c;
  }, [all]);

  const items = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    let rows = all.filter((i) => {
      const o = i.opportunity;
      if (view === "saved") {
        if (!i.saved) return false;
      } else if (!usable(i)) return false;
      if (field && o.field !== field) return false;
      // a chosen field or a search looks through everything, not just the profile's interests
      if (view === "fit" && !field && !words.length && !o.tags.some((x) => profile.interests.includes(x))) return false;
      if (view === "soon" && !(i.daysLeft != null && i.daysLeft >= 0)) return false;
      if (words.length) {
        const hay = `${o.name} ${o.organization} ${Object.values(o.summary).join(" ")} ${t(`field.${o.field}`)}`.toLowerCase();
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    });
    if (view === "soon") rows = [...rows].sort((a, b) => time(a) - time(b));
    else if (!field && !words.length) {
      // take one from each area in turn, so the first screen is not ten maths contests in a row
      const groups = new Map<string, OpportunityListItem[]>();
      for (const r of rows) groups.set(r.opportunity.field ?? "", [...(groups.get(r.opportunity.field ?? "") ?? []), r]);
      const mixed: OpportunityListItem[] = [];
      for (let i = 0; mixed.length < rows.length; i++) for (const g of groups.values()) if (g[i]) mixed.push(g[i]!);
      rows = mixed;
    }
    return rows;
  }, [all, view, field, q, profile.interests, t]);

  const toggle = async (it: OpportunityListItem) => {
    try {
      const id = it.opportunity.id;
      await (it.saved ? del(`/saved/${id}`) : put(`/saved/${id}`));
      list.setData({ items: all.map((x) => (x.opportunity.id === id ? { ...x, saved: !it.saved } : x)) });
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  };

  return (
    <div className="sr-page">
      <header className="sr-hero">
        <h1>
          {t("sr.hero")} <span>{t("sr.hero2")}</span>
        </h1>
        <label className="sr-search">
          <Icon name="search" size={20} />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setShown(PAGE);
            }}
            placeholder={t("sr.search")}
            aria-label={t("sr.search")}
          />
        </label>
      </header>

      <div className="sr-fields" role="group" aria-label={t("sr.fields")}>
        {FIELDS.filter((f) => counts[f]).map((f) => (
          <button key={f} className={cx("sr-field", field === f && "on")} aria-pressed={field === f} onClick={() => set("field", field === f ? "" : f)}>
            <FieldGlyph field={f} size={26} />
            <b>{t(`field.${f}`)}</b>
            <small>{counts[f]}</small>
          </button>
        ))}
      </div>

      <div className="sr-bar">
        <div className="sr-views" role="tablist">
          {VIEWS.map((v) => (
            <button key={v} role="tab" aria-selected={view === v} className={cx(view === v && "on")} onClick={() => set("tab", v === "fit" ? "" : v)}>
              {t(`sr.view.${v}`)}
            </button>
          ))}
        </div>
        {list.data && <span className="sr-count">{t("sr.count", { n: items.length })}</span>}
      </div>

      {list.error && <ErrorNote error={list.error} retry={list.reload} />}
      {list.loading && !list.data && <LoadingBlock rows={5} />}
      {list.data && items.length === 0 && <Empty title={t("opp.empty.t")} />}

      <ul className="sr-grid">
        {items.slice(0, shown).map((it) => {
          const o = it.opportunity;
          const f = o.field ?? "social";
          const left = it.daysLeft != null && it.daysLeft >= 0 ? it.daysLeft : null;
          return (
            <li key={o.id} className="sr-card">
              <div className="sr-art">
                <FieldGlyph field={f} size={92} />
                <span>{t(`field.${f}`)}</span>
                <StarButton on={it.saved} onClick={() => void toggle(it)} label={it.saved ? t("opp.unsave") : t("opp.save")} />
              </div>
              <div className="sr-body">
                <Link to={`/opportunities/${o.id}`} className="sr-name">
                  {o.name}
                </Link>
                <small>{o.organization}</small>
                <p>{o.summary[document.documentElement.lang as "en"] ?? o.summary.en}</p>
                <div className="sr-foot">
                  <span className={cx("sr-when", left != null && left <= 14 && "hot")}>
                    {o.cycle.deadline ? `${date(o.cycle.deadline.slice(0, 10), { day: "numeric", month: "short" })}${left != null ? ` · ${t("ov.daysLeft", { n: left })}` : ""}` : t("sr.datesOnSite")}
                  </span>
                  {o.officialUrl && (
                    <a href={o.officialUrl} target="_blank" rel="noreferrer noopener" aria-label={`${t("common.official")}: ${o.name}`}>
                      <Icon name="external" size={16} />
                    </a>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {items.length > shown && (
        <button className="btn sr-more" onClick={() => setShown(shown + PAGE)}>
          {t("sr.more")}
        </button>
      )}
    </div>
  );
}
