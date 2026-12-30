import { Link, useSearchParams } from "react-router-dom";
import { ErrorNote, LoadingBlock } from "../components/ui";
import { useI18n } from "../i18n";
import { deadlineTime, dueIn, forMe, regular, SOON_DAYS, usable, useEvents } from "../useEvents";

const L = {
  en: { compare: "Compare saved", all: "All", me: "For you", saved: "Saved", soon: "Closing soon", any: "Any format", field: "Any field", save: "Save", unsave: "Saved", empty: "Nothing matches these filters.", reset: "Reset filters", n: "shown" },
  ru: { compare: "Сравнить сохранённые", all: "Все", me: "Подходят тебе", saved: "Сохранённые", soon: "Скоро дедлайн", any: "Любой формат", field: "Любое направление", save: "Сохранить", unsave: "Сохранено", empty: "По этим фильтрам ничего нет.", reset: "Сбросить фильтры", n: "показано" },
  uz: { compare: "Saqlanganlarni solishtirish", all: "Barchasi", me: "Senga mos", saved: "Saqlangan", soon: "Muddati yaqin", any: "Har qanday format", field: "Har qanday yo\u2018nalish", save: "Saqlash", unsave: "Saqlandi", empty: "Bu filtrlar bo\u2018yicha hech narsa yo\u2018q.", reset: "Filtrlarni tozalash", n: "ko\u2018rsatildi" },
};

export function Explore() {
  const { t, date, lang } = useI18n();
  const { list, all, toggle } = useEvents();
  const [p, setP] = useSearchParams();
  if (list.error) return <ErrorNote error={list.error} retry={list.reload} />;
  if (!list.data) return <LoadingBlock rows={8} />;
  const l = L[lang];
  const q = (p.get("q") ?? "").toLowerCase();
  const tab = p.get("tab") ?? (p.get("match") === "me" ? "me" : "all");
  const days = Number(p.get("days")) || SOON_DAYS;
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(p);
    if (v) n.set(k, v);
    else n.delete(k);
    if (k === "tab") n.delete("match");
    setP(n, { replace: true });
  };
  const fields = [...new Set(all.flatMap((i) => (i.opportunity.field ? [i.opportunity.field] : [])))];
  const rows = all
    .filter((i) => (tab === "saved" ? i.saved : usable(i)))
    .filter((i) => (tab === "me" ? forMe(i) && !regular(i) : tab === "soon" ? dueIn(i, days) && (p.get("match") !== "me" || forMe(i)) : true))
    .filter((i) => !p.get("field") || i.opportunity.field === p.get("field"))
    .filter((i) => !p.get("format") || i.opportunity.format === p.get("format"))
    .filter((i) => !q || `${i.opportunity.name} ${i.opportunity.organization}`.toLowerCase().includes(q))
    .sort((a, b) => (tab === "soon" ? deadlineTime(a) - deadlineTime(b) : Number(regular(a)) - Number(regular(b))));

  return (
    <div className="nx-page">
      <h1>{t("sr.allTab")}</h1>
      <div className="nx-tabs" role="group">
        {(["all", "me", "soon", "saved"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={tab === k} onClick={() => set("tab", k)}>{l[k]}</button>
        ))}
      </div>
      <div className="nx-filters">
        <input type="search" value={p.get("q") ?? ""} onChange={(e) => set("q", e.target.value)} placeholder={t("common.search")} aria-label={t("common.search")} />
        <select value={p.get("field") ?? ""} onChange={(e) => set("field", e.target.value)} aria-label={l.field}>
          <option value="">{l.field}</option>
          {fields.map((f) => <option key={f} value={f}>{t(`field.${f}`)}</option>)}
        </select>
        <select value={p.get("format") ?? ""} onChange={(e) => set("format", e.target.value)} aria-label={l.any}>
          <option value="">{l.any}</option>
          {(["online", "in_person", "hybrid"] as const).map((f) => <option key={f} value={f}>{t(`iv2.f.${f}`)}</option>)}
        </select>
      </div>
      {tab === "saved" && rows.length > 1 && (
        <p><Link className="nx-ghost" to={`/compare?ids=${rows.slice(0, 3).map((i) => i.opportunity.id).join(",")}`}>{l.compare}</Link></p>
      )}
      <p className="nx-muted" aria-live="polite">{rows.length} {l.n}</p>
      <div className="nx-panel">
        {rows.slice(0, 100).map((i) => {
          const o = i.opportunity;
          return (
            <div key={o.id} className="nx-row">
              <Link to={`/opportunities/${o.id}`}>
                <b>{o.name}</b>
                <small>{o.organization} · {t(`iv2.f.${o.format}`)} · {t(`ver.${o.verification.status}`)}</small>
              </Link>
              <em data-v={i.eligibility.verdict}>{t(`verdict.${i.eligibility.verdict}`)}</em>
              <time>{o.cycle.deadline ? date(o.cycle.deadline.slice(0, 10), { day: "numeric", month: "short" }) : t("sr.datesOnSite")}</time>
              <button type="button" className="nx-ghost" aria-pressed={i.saved} onClick={() => toggle(i)}>{i.saved ? l.unsave : l.save}</button>
            </div>
          );
        })}
        {!rows.length && (
          <p>{l.empty} <button type="button" className="nx-ghost" onClick={() => setP({})}>{l.reset}</button></p>
        )}
      </div>
    </div>
  );
}
