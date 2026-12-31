import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ErrorNote, Icon, LoadingBlock, Spinner } from "../components/ui";
import { useI18n } from "../i18n";
import { cx } from "../lib";
import { deadlineTime, forMe, matches, usable, useEvents } from "../useEvents";
import { EvLogo, useFacts } from "../x/ev";
import { usePlan } from "../x/usePlan";

const L = {
  en: { h: "Events", mine: "For me", all: "All", saved: "Saved", q: "Search", none: "Nothing here", more: "Show more" },
  ru: { h: "События", mine: "Для меня", all: "Все", saved: "Сохранённые", q: "Поиск", none: "Здесь пусто", more: "Показать ещё" },
  uz: { h: "Tadbirlar", mine: "Menga", all: "Hammasi", saved: "Saqlangan", q: "Qidirish", none: "Bu yerda hozircha yo‘q", more: "Yana ko‘rsatish" },
};
const PAGE = 20;

export function Explore() {
  const { lang, t } = useI18n();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const { list, all, toggle } = useEvents();
  const plan = usePlan();
  const facts = useFacts();
  const [tab, setTab] = useState<"mine" | "all" | "saved">(sp.get("tab") === "saved" ? "saved" : sp.get("q") || sp.get("field") || sp.get("match") === "all" ? "all" : "mine");
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState("");
  const l = L[lang];

  if (list.error) return <ErrorNote error={list.error} retry={list.reload} />;
  if (!list.data) return <LoadingBlock rows={6} />;

  const sets = { mine: all.filter(forMe), all: q.trim() ? all : all.filter(usable), saved: all.filter((i) => i.saved) };
  const field = sp.get("field");
  const rows = sets[tab]
    .filter((i) => (!field || (i.opportunity.field ?? "social") === field) && matches(i, q, t(`field.${i.opportunity.field ?? "social"}`)))
    .sort((a, b) => deadlineTime(a) - deadlineTime(b));

  return (
    <div className="d-page">
      <h1>{l.h}</h1>
      <div className="d-tools">
        <div className="d-seg" role="tablist">
          {(["mine", "all", "saved"] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className={cx(tab === k && "on")} onClick={() => (setTab(k), setPage(1))}>
              {l[k]} <em>{sets[k].length}</em>
            </button>
          ))}
        </div>
        <input className="d-search" value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} placeholder={l.q} aria-label={l.q} />
      </div>
      {rows.length ? (
        <ul className="d-list">
          {rows.slice(0, page * PAGE).map((i) => {
            const f = facts(i);
            const id = i.opportunity.id;
            return (
              <li key={id}>
                <EvLogo item={i} />
                <Link className="d-name" to={`/opportunities/${id}`}>
                  <b>{i.opportunity.name}</b>
                  <span>{f.age} · {f.place}</span>
                </Link>
                <span className={f.days != null && f.days <= 14 ? "d-left hot" : "d-left"}>{f.days != null ? `${f.days} ${f.l.days}` : ""}</span>
                <button type="button" className={cx("d-star", i.saved && "on")} aria-pressed={i.saved} aria-label={t(i.saved ? "opp.unsave" : "opp.save")} onClick={() => void toggle(i)}>
                  <Icon name="star" size={17} fill={i.saved} />
                </button>
                <button type="button" className={cx("d-btn", !plan.inPlan(i) && "main")} disabled={plan.busy} onClick={() => void (async () => (setAdding(id), plan.inPlan(i) || (await plan.add(i))) && nav(`/steps/${id}`))()}>
                  {plan.busy && adding === id ? <Spinner /> : plan.inPlan(i) ? f.l.picked : f.l.pick}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="d-empty">{l.none}</p>
      )}
      {rows.length > page * PAGE && <button type="button" className="d-btn" onClick={() => setPage(page + 1)}>{l.more}</button>}
    </div>
  );
}
