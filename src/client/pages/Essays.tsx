import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { Essay, EssayFeedback, EssayVersion, OpportunityListItem } from "../../shared/schema";
import { ConfirmModal, Empty, ErrorNote, Field, Icon, LoadingBlock, Spinner, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, cx, del, diffWords, get, post, put, useAsync, useDebounced, wordCount } from "../lib";
import { useSession } from "../session";

/* ───────────────────────── list ───────────────────────── */

export function Essays() {
  const { t, date } = useI18n();
  const nav = useNavigate();
  const toast = useToast();
  const list = useAsync(() => get<{ essays: Essay[] }>("/essays"), [], "essays");
  const opps = useAsync(() => get<{ items: OpportunityListItem[] }>("/opportunities?status=all"), [], "opps");
  const [sp] = useSearchParams();
  const [creating, setCreating] = useState(sp.get("new") === "1");
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [oppId, setOppId] = useState("");
  const [busy, setBusy] = useState(false);

  const names = useMemo(() => Object.fromEntries((opps.data?.items ?? []).map((i) => [i.opportunity.id, i.opportunity.name])), [opps.data]);

  const create = async () => {
    if (!title.trim()) return;
    setBusy(true);
    try {
      const r = await post<{ essay: Essay }>("/essays", { title: title.trim(), prompt: prompt.trim(), opportunityId: oppId || null });
      nav(`/essays/${r.essay.id}`);
    } catch (e) {
      toast((e as ApiError).message, true);
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <p className="eyebrow">{t("nav.essays")}</p>
        <h1 className="h1">{t("es.h")}</h1>
        <p className="lede">{t("es.lede")}</p>
      </div>

      <div className="row" style={{ marginBottom: 28 }}>
        <button className="btn btn-accent" onClick={() => setCreating((v) => !v)}>
          <Icon name="plus" /> {t("es.new")}
        </button>
      </div>

      {creating && (
        <form
          className="form-grid"
          style={{ marginBottom: 40, paddingBottom: 32, borderBottom: "1px solid var(--line-strong)" }}
          onSubmit={(e) => {
            e.preventDefault();
            create();
          }}
        >
          <Field label={t("es.title")} className="span2">
            <input className="input" autoFocus value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label={t("es.prompt")} hint={t("es.prompt.hint")} className="span2">
            <textarea className="textarea" rows={3} maxLength={1500} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
          </Field>
          <Field label={t("es.linked")}>
            <select className="select" value={oppId} onChange={(e) => setOppId(e.target.value)}>
              <option value="">{t("es.linked.none")}</option>
              {(opps.data?.items ?? []).map((i) => (
                <option key={i.opportunity.id} value={i.opportunity.id}>
                  {i.opportunity.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="row span2">
            <button className="btn" disabled={busy || !title.trim()}>
              {busy ? <Spinner /> : t("es.create")}
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => setCreating(false)}>
              {t("common.cancel")}
            </button>
          </div>
        </form>
      )}

      {list.loading && !list.data && <LoadingBlock rows={3} />}
      {list.error && <ErrorNote error={list.error} retry={list.reload} />}
      {list.data && list.data.essays.length === 0 && (
        <Empty title={t("es.empty.t")}>{t("es.empty.b")}</Empty>
      )}
      {list.data && list.data.essays.length > 0 && (
        <div className="essay-list" style={{ borderBottom: "1px solid var(--line)" }}>
          {list.data.essays.map((e) => (
            <Link key={e.id} to={`/essays/${e.id}`}>
              <span>
                <span className="ix-name">{e.title}</span>
                <span className="ix-org" style={{ display: "block" }}>
                  {e.opportunityId ? (names[e.opportunityId] ?? e.opportunityId) : t("es.linked.none")} · {t("es.words", { n: wordCount(e.content) })}
                </span>
              </span>
              <span className="mono muted small">{e.versionCount === 1 ? t("es.version1") : t("es.versions", { n: e.versionCount })}</span>
              <span className="mono muted small">{date(e.updatedAt, { day: "numeric", month: "short" })}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── editor ───────────────────────── */

type SaveState = "saved" | "dirty" | "saving" | "error";

export function EssayEditor() {
  const { id = "" } = useParams();
  const { t, date, dateTime } = useI18n();
  const { status } = useSession();
  const nav = useNavigate();
  const toast = useToast();

  const res = useAsync(() => get<{ essay: Essay; versions: EssayVersion[] }>(`/essays/${id}`), [id]);
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [content, setContent] = useState("");
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [versions, setVersions] = useState<EssayVersion[]>([]);
  const [save, setSave] = useState<SaveState>("saved");
  const [tab, setTab] = useState<"feedback" | "versions" | "brief">("feedback");
  const [fbBusy, setFbBusy] = useState(false);
  const [fbError, setFbError] = useState<ApiError | null>(null);
  const [activeVer, setActiveVer] = useState<number | null>(null);
  const [compare, setCompare] = useState<EssayVersion | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState<EssayVersion | null>(null);
  const ta = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (res.data && loadedId !== id) {
      setTitle(res.data.essay.title);
      setPrompt(res.data.essay.prompt);
      setContent(res.data.essay.content);
      setVersions(res.data.versions);
      setActiveVer(res.data.versions.find((v) => v.feedback)?.id ?? null);
      setLoadedId(id);
      setSave("saved");
    }
  }, [res.data, id, loadedId]);

  const dTitle = useDebounced(title, 900);
  const dPrompt = useDebounced(prompt, 900);
  const dContent = useDebounced(content, 900);
  const lastSaved = useRef({ title: "", prompt: "", content: "" });
  useEffect(() => {
    if (res.data && loadedId === id) lastSaved.current = { title: res.data.essay.title, prompt: res.data.essay.prompt, content: res.data.essay.content };
  }, [res.data, loadedId, id]);

  const flush = async (patch?: Partial<{ title: string; prompt: string; content: string }>) => {
    const next = { title, prompt, content, ...patch };
    if (!next.title.trim()) return true;
    setSave("saving");
    try {
      await put(`/essays/${id}`, next);
      lastSaved.current = next;
      setSave("saved");
      return true;
    } catch (e) {
      setSave("error");
      toast((e as ApiError).message, true);
      return false;
    }
  };

  useEffect(() => {
    if (loadedId !== id) return;
    const l = lastSaved.current;
    if (dTitle === l.title && dPrompt === l.prompt && dContent === l.content) return;
    if (dTitle !== title || dPrompt !== prompt || dContent !== content) return; // still typing
    void flush({ title: dTitle, prompt: dPrompt, content: dContent });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dTitle, dPrompt, dContent]);

  useEffect(() => {
    if (loadedId !== id) return;
    const l = lastSaved.current;
    if (title !== l.title || prompt !== l.prompt || content !== l.content) setSave((s) => (s === "saving" ? s : "dirty"));
  }, [title, prompt, content, loadedId, id]);

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (save === "dirty" || save === "error") e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [save]);

  useEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, 0.62 * window.innerHeight)}px`;
  }, [content, loadedId]);

  if (res.loading && !res.data) return <div className="page"><LoadingBlock rows={4} /></div>;
  if (res.error || !res.data) {
    return (
      <div className="page">
        <Link to="/essays" className="link"><Icon name="back" /> {t("nav.essays")}</Link>
        <div style={{ marginTop: 24 }}><ErrorNote error={res.error ?? "—"} retry={res.reload} /></div>
      </div>
    );
  }

  const words = wordCount(content);
  const latestHere = versions[0];
  const unchangedSinceVersion = latestHere && latestHere.content === content;
  const fbVersion = versions.find((v) => v.id === activeVer && v.feedback) ?? null;
  const feedbackStale = fbVersion ? fbVersion.content !== content : false;

  const snapshot = async () => {
    if (!(await flush())) return;
    try {
      const r = await post<{ version: EssayVersion }>(`/essays/${id}/versions`, {});
      setVersions((v) => [r.version, ...v]);
      toast(t("ed.versionSaved"));
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  };

  const askFeedback = async () => {
    setFbError(null);
    if (!(await flush())) return;
    setFbBusy(true);
    try {
      const r = await post<{ version: EssayVersion }>(`/essays/${id}/feedback`, {});
      setVersions((vs) => [r.version, ...vs.filter((v) => v.id !== r.version.id)]);
      setActiveVer(r.version.id);
      setTab("feedback");
    } catch (e) {
      setFbError(e as ApiError);
    } finally {
      setFbBusy(false);
    }
  };

  const selectQuote = (q: string) => {
    const el = ta.current;
    if (!el) return;
    const i = content.indexOf(q);
    if (i < 0) return toast(t("ed.quoteGone"), true);
    el.focus();
    el.setSelectionRange(i, i + q.length);
    const lineH = 36;
    const approxLine = content.slice(0, i).split("\n").length;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + approxLine * lineH - 220, behavior: "smooth" });
  };

  const applyGrammar = (orig: string, sug: string) => {
    if (!content.includes(orig)) return toast(t("ed.quoteGone"), true);
    setContent(content.replace(orig, sug));
    toast(t("ed.applied"));
  };

  const restore = async (v: EssayVersion) => {
    // keep what we have: snapshot current text first if it isn't already a version
    try {
      if (!unchangedSinceVersion && content.trim()) {
        await flush();
        const r = await post<{ version: EssayVersion }>(`/essays/${id}/versions`, { note: "Before restore" });
        setVersions((x) => [r.version, ...x]);
      }
    } catch {
      /* unchanged is fine */
    }
    setContent(v.content);
    setConfirmRestore(null);
    setCompare(null);
    toast(t("ed.restored"));
  };

  const remove = async () => {
    try {
      await del(`/essays/${id}`);
      nav("/essays", { replace: true });
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  };

  const saveLabel = { saved: t("ed.saved"), dirty: t("ed.dirty"), saving: t("ed.saving"), error: t("ed.saveError") }[save];

  return (
    <div className="page" style={{ maxWidth: 1360 }}>
      <Link to="/essays" className="link small"><Icon name="back" /> {t("nav.essays")}</Link>
      <div className="ed-wrap" style={{ marginTop: 16 }}>
        <div>
          <input className="ed-title" value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} aria-label={t("es.title")} placeholder={t("es.title")} />
          {prompt && (
            <p className="muted small" style={{ margin: "2px 0 10px", maxWidth: "70ch" }}>
              <span className="mono">{t("es.prompt")}:</span> {prompt}
            </p>
          )}
          <div className="ed-bar">
            <span className="mono small">{t("es.words", { n: words })}</span>
            <span className={cx("mono small", save === "error" ? "" : "muted")} style={save === "error" ? { color: "var(--bad)" } : undefined} aria-live="polite">
              {saveLabel}
            </span>
            <span className="grow" />
            <button className="btn btn-sm btn-quiet" onClick={snapshot} disabled={!content.trim() || !!unchangedSinceVersion}>
              {t("ed.snapshot")}
            </button>
            <button className="btn btn-sm btn-quiet" onClick={() => setConfirmDel(true)} aria-label={t("common.delete")}>
              <Icon name="trash" size={14} />
            </button>
          </div>
          <textarea ref={ta} className="ed-area" value={content} onChange={(e) => setContent(e.target.value)} placeholder={t("ed.ph")} spellCheck lang="" aria-label={t("ed.area")} />
        </div>

        <aside className="ed-side">
          <div className="tabs" role="tablist">
            {(["feedback", "versions", "brief"] as const).map((k) => (
              <button key={k} role="tab" aria-selected={tab === k} className={cx("tab", tab === k && "on")} onClick={() => setTab(k)}>
                {t(`ed.tab.${k}`)}
                {k === "versions" && versions.length > 0 ? ` (${versions.length})` : ""}
              </button>
            ))}
          </div>

          {tab === "feedback" && (
            <div>
              <p className="muted small" style={{ marginBottom: 14 }}>{t("ed.fb.intro")}</p>
              {status && !status.ai.configured ? (
                <div className="banner warn"><div>{t("ed.fb.off")}</div></div>
              ) : (
                <button className="btn btn-accent" onClick={askFeedback} disabled={fbBusy || words < 30}>
                  {fbBusy ? <Spinner /> : null} {fbBusy ? t("ed.fb.busy") : t("ed.fb.ask")}
                </button>
              )}
              {words < 30 && <p className="hint" style={{ marginTop: 8 }}>{t("ed.fb.min")}</p>}
              {fbError && <div style={{ marginTop: 14 }}><ErrorNote error={fbError.message} retry={askFeedback} /></div>}
              {fbVersion?.feedback && (
                <FeedbackView fb={fbVersion.feedback} stale={feedbackStale} when={dateTime(fbVersion.createdAt)} onQuote={selectQuote} onApply={applyGrammar} />
              )}
            </div>
          )}

          {tab === "versions" && (
            <div>
              {versions.length === 0 ? (
                <p className="muted small">{t("ed.v.none")}</p>
              ) : (
                versions.map((v, i) => (
                  <div className="ver" key={v.id}>
                    <div className="row" style={{ justifyContent: "space-between" }}>
                      <b className="small">{t("ed.v.n", { n: versions.length - i })}</b>
                      <span className="mono muted small">{dateTime(v.createdAt)}</span>
                    </div>
                    <div className="muted small">
                      {t("es.words", { n: wordCount(v.content) })}
                      {v.note ? `, ${v.note}` : ""}
                      {v.feedback ? `, ${t("ed.v.hasFb")}` : ""}
                    </div>
                    <div className="row">
                      <button className="btn btn-sm btn-quiet" onClick={() => setCompare(compare?.id === v.id ? null : v)}>
                        {compare?.id === v.id ? t("ed.v.hide") : t("ed.v.compare")}
                      </button>
                      {v.feedback && (
                        <button className="btn btn-sm btn-quiet" onClick={() => { setActiveVer(v.id); setTab("feedback"); }}>
                          {t("ed.v.fb")}
                        </button>
                      )}
                      <button className="btn btn-sm btn-quiet" disabled={v.content === content} onClick={() => setConfirmRestore(v)}>
                        {t("ed.v.restore")}
                      </button>
                    </div>
                    {compare?.id === v.id && <Diff from={v.content} to={content} />}
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "brief" && (
            <div className="stack">
              <Field label={t("es.prompt")} hint={t("es.prompt.hint")}>
                <textarea className="textarea" rows={5} maxLength={1500} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
              </Field>
              {res.data.essay.opportunityId && (
                <Link className="link" to={`/opportunities/${res.data.essay.opportunityId}`}>{t("ed.brief.opp")}</Link>
              )}
              <p className="hint">{t("ed.brief.created", { d: date(res.data.essay.createdAt) })}</p>
            </div>
          )}
        </aside>
      </div>

      {confirmDel && <ConfirmModal title={t("ed.del.t")} body={t("ed.del.b")} confirmLabel={t("common.delete")} danger onConfirm={remove} onCancel={() => setConfirmDel(false)} />}
      {confirmRestore && <ConfirmModal title={t("ed.restore.t")} body={t("ed.restore.b")} confirmLabel={t("ed.v.restore")} onConfirm={() => restore(confirmRestore)} onCancel={() => setConfirmRestore(null)} />}
    </div>
  );
}

function Diff({ from, to }: { from: string; to: string }) {
  const { t } = useI18n();
  const d = useMemo(() => diffWords(from, to), [from, to]);
  if (!d) return <p className="muted small">{t("ed.v.tooBig")}</p>;
  if (d.every((x) => x.t === "same")) return <p className="muted small">{t("ed.v.same")}</p>;
  return (
    <div>
      <p className="hint" style={{ marginBottom: 6 }}>{t("ed.v.legend")}</p>
      <div className="diff">
        {d.map((x, i) => (x.t === "same" ? <span key={i}>{x.v}</span> : x.t === "add" ? <ins key={i}>{x.v}</ins> : <del key={i}>{x.v}</del>))}
      </div>
    </div>
  );
}

function FeedbackView({ fb, stale, when, onQuote, onApply }: { fb: EssayFeedback; stale: boolean; when: string; onQuote: (q: string) => void; onApply: (o: string, s: string) => void }) {
  const { t } = useI18n();
  return (
    <div style={{ marginTop: 22 }}>
      <p className="mono muted small" style={{ marginBottom: 10 }}>{t("ed.fb.when", { d: when })}</p>
      {stale && <div className="banner warn" style={{ marginBottom: 14 }}><div>{t("ed.fb.stale")}</div></div>}
      <p className="serif" style={{ fontSize: 18, lineHeight: 1.45, marginBottom: 16 }}>{fb.summary}</p>
      {fb.dimensions.map((d) => (
        <div className="fb-dim" key={d.id}>
          <h4 className="h3">{t(`ed.dim.${d.id}`)}</h4>
          <p className="small">{d.assessment}</p>
          {d.strengths.length > 0 && (
            <ul className="lines">
              {d.strengths.map((s, i) => (<li key={i} style={{ padding: "4px 0", border: 0 }}><span className="tick" style={{ color: "var(--ok)" }}>+</span><span className="small">{s}</span></li>))}
            </ul>
          )}
          {d.suggestions.map((s, i) => (
            <div key={i} className="stack" style={{ gap: 6 }}>
              {s.quote && <button className="quote" onClick={() => onQuote(s.quote!)} title={t("ed.fb.find")}>{s.quote}</button>}
              <span className="small">{s.advice}</span>
            </div>
          ))}
        </div>
      ))}
      {fb.grammar.length > 0 && (
        <div className="fb-dim">
          <h4 className="h3">{t("ed.fb.grammar")}</h4>
          {fb.grammar.map((g, i) => (
            <div key={i} className="stack" style={{ gap: 4 }}>
              <div className="small"><del style={{ color: "var(--bad)" }}>{g.original}</del> → <b>{g.suggestion}</b></div>
              <div className="muted small">{g.reason}</div>
              <div><button className="btn btn-sm btn-quiet" onClick={() => onApply(g.original, g.suggestion)}>{t("ed.fb.apply")}</button></div>
            </div>
          ))}
        </div>
      )}
      {fb.questions.length > 0 && (
        <div className="fb-dim">
          <h4 className="h3">{t("ed.fb.questions")}</h4>
          <ul className="lines">
            {fb.questions.map((q, i) => (<li key={i} style={{ padding: "6px 0" }}><span className="tick">?</span><span className="serif" style={{ fontSize: 17 }}>{q}</span></li>))}
          </ul>
        </div>
      )}
      <p className="hint" style={{ marginTop: 14 }}>{t("ed.fb.note")}</p>
    </div>
  );
}
