import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ErrorNote, LoadingBlock, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, del, get, post, put, useAsync } from "../lib";
import type { ApplicationRecord, OpportunityListItem } from "../../shared/schema";

const L = {
  en: { check: "needs checking", req: "Requirements", confirm: "Confirm these yourself", needs: "Application requirements", docs: "Documents", src: "Official sources", checked: "Checked", gaps: "Not verified", conf: "Sources disagree", save: "Save", saved: "Saved", add: "Add to plan", site: "Official page", note: "Meeting published rules does not guarantee selection.", none: "The rules have not been read yet. Check the official page." },
  ru: { check: "нужно проверить", req: "Требования", confirm: "Подтверди самостоятельно", needs: "Что нужно для заявки", docs: "Документы", src: "Официальные источники", checked: "Проверено", gaps: "Не проверено", conf: "Источники расходятся", save: "Сохранить", saved: "Сохранено", add: "Добавить в план", site: "Официальная страница", note: "Соответствие правилам не гарантирует отбор.", none: "Правила ещё не прочитаны. Проверь на официальной странице." },
  uz: { check: "tekshirish kerak", req: "Talablar", confirm: "O\u2018zing tasdiqla", needs: "Ariza talablari", docs: "Hujjatlar", src: "Rasmiy manbalar", checked: "Tekshirilgan", gaps: "Tekshirilmagan", conf: "Manbalar bir-biriga zid", save: "Saqlash", saved: "Saqlandi", add: "Rejaga qo\u2018shish", site: "Rasmiy sahifa", note: "Qoidalarga moslik tanlovdan o\u2018tishni kafolatlamaydi.", none: "Qoidalar hali o\u2018qilmagan. Rasmiy sahifadan tekshir." },
};

export function OpportunityDetail() {
  const { id } = useParams();
  const { t, date, lang } = useI18n();
  const toast = useToast();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const res = useAsync(() => get<{ item: OpportunityListItem }>(`/opportunities/${id}`), [id]);
  if (res.error) return <ErrorNote error={res.error} retry={res.reload} />;
  if (!res.data || res.data.item.opportunity.id !== id) return <LoadingBlock rows={8} />;
  const it = res.data.item;
  const o = it.opportunity;
  const el = it.eligibility;
  const l = L[lang];
  const run = async (f: () => Promise<void>) => {
    setBusy(true);
    try { await f(); } catch (e) { toast((e as ApiError).message, true); } finally { setBusy(false); }
  };
  const save = () => run(async () => {
    await (it.saved ? del(`/saved/${o.id}`) : put(`/saved/${o.id}`));
    res.setData({ item: { ...it, saved: !it.saved } });
  });
  const add = () => run(async () => {
    const r = await post<{ application: ApplicationRecord; created: boolean }>("/applications", { opportunityId: o.id });
    toast(r.created ? t("det.added") : t("det.already"));
    nav("/plan");
  });
  const section = (title: string, items: string[]) =>
    !!items.length && (
      <section className="nx-panel"><h2>{title}</h2><ul>{items.map((x, n) => <li key={n}>{x}</li>)}</ul></section>
    );

  return (
    <div className="nx-page">
      <Link to="/opportunities" className="nx-muted">← {t("sr.allTab")}</Link>
      <h1>{o.name}</h1>
      <p className="nx-muted">{o.organization} · {t(`avail.${el.availability}`)} · {t(`ver.${o.verification.status}`)}</p>
      <p>{o.summary[lang]}</p>
      <dl className="nx-facts">
        <div><dt>{t("iv2.deadline")}</dt><dd>{o.cycle.deadline ? date(o.cycle.deadline.slice(0, 10), { day: "numeric", month: "long", year: "numeric" }) : (o.cycle.deadlineText ?? t("sr.datesOnSite"))}</dd></div>
        <div><dt>{t(`cost.${o.cost.kind}`)}</dt><dd>{o.cost.note[lang]}</dd></div>
        <div><dt>{t(`verdict.${el.verdict}`)}</dt><dd>{l.note}</dd></div>
      </dl>
      <div className="nx-actions">
        {it.applicationId ? <Link to="/plan" className="nx-btn">{t("sr.mine")}</Link> : <button type="button" className="nx-btn" disabled={busy || el.availability === "closed"} onClick={add}>{l.add}</button>}
        <button type="button" className="nx-ghost" disabled={busy} aria-pressed={it.saved} onClick={save}>{it.saved ? l.saved : l.save}</button>
        <Link className="nx-ghost" to={`/advisor?ask=${encodeURIComponent(`${t("det.askPrefix")} ${o.name}`)}`}>{t("u.chat")}</Link>
        {o.officialUrl && <a className="nx-ghost" href={o.officialUrl} target="_blank" rel="noreferrer">{l.site}</a>}
      </div>
      <section className="nx-panel">
        <h2>{l.req}</h2>
        {el.criteria.map((c) => (
          <div key={c.id} className="nx-row">
            <span><b>{c.label}</b><small>{c.detail}</small></span>
            <em data-s={c.status}>{c.status === "unknown" && c.basis !== "not_published" ? l.check : t(`crit.${c.status}`)}</em>
          </div>
        ))}
        {!el.criteria.length && <p>{l.none}</p>}
      </section>
      {section(l.confirm, el.confirm)}
      {section(l.needs, o.requirements.map((x) => x[lang] ?? x.en))}
      {section(l.docs, o.documents.map((x) => x[lang] ?? x.en))}
      {section(l.gaps, o.verification.gaps.map((x) => (typeof x === "string" ? x : (x as Record<string, string>)[lang])))}
      {section(l.conf, o.verification.conflicts.map((x) => (typeof x === "string" ? x : (x as Record<string, string>)[lang])))}
      {section("⚠", el.caveats)}
      <section className="nx-panel">
        <h2>{l.src}</h2>
        {o.sources.map((s) => (
          <p key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.title} ↗</a></p>
        ))}
        <p className="nx-muted">{l.checked}: {date(o.verification.lastVerified, { day: "numeric", month: "long", year: "numeric" })}</p>
      </section>
    </div>
  );
}
