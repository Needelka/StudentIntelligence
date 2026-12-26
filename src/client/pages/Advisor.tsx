import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { ChatMessage, OpportunityListItem } from "../../shared/schema";
import { interestLabel, countryName } from "../../shared/labels";
import { Rich } from "../components/Rich";
import { ConfirmModal, ErrorNote, Icon, LoadingBlock, Spinner, Verdict, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, del, get, post, useAsync } from "../lib";
import { useProfile, useSession } from "../session";

export function Advisor() {
  const { t, lang } = useI18n();
  const profile = useProfile();
  const { status } = useSession();
  const toast = useToast();
  const [params, setParams] = useSearchParams();

  const hist = useAsync(() => get<{ messages: ChatMessage[] }>("/advisor/history"), []);
  const opps = useAsync(() => get<{ items: OpportunityListItem[] }>("/opportunities?status=all"), []);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (hist.data) setMessages(hist.data.messages);
  }, [hist.data]);

  useEffect(() => {
    const ask = params.get("ask");
    if (ask) {
      setDraft(ask);
      setParams({}, { replace: true });
      setTimeout(() => taRef.current?.focus(), 50);
    }
  }, [params, setParams]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, pending]);

  const items = opps.data?.items ?? [];
  const byId = useMemo(() => Object.fromEntries(items.map((i) => [i.opportunity.id, i])), [items]);
  const names = useMemo(() => Object.fromEntries(items.map((i) => [i.opportunity.id, i.opportunity.name])), [items]);

  const aiOff = status && !status.ai.configured;

  const send = async (text: string) => {
    const msg = text.trim();
    if (!msg || pending) return;
    setError(null);
    setPending(msg);
    setDraft("");
    try {
      const r = await post<{ user: ChatMessage; assistant: ChatMessage }>("/advisor/chat", { message: msg });
      setMessages((m) => [...m, r.user, r.assistant]);
    } catch (e) {
      setError(e as ApiError);
      setDraft(msg); // nothing was saved server-side: give the text back
    } finally {
      setPending(null);
    }
  };

  const clear = async () => {
    try {
      await del("/advisor/history");
      setMessages([]);
      setConfirmClear(false);
      toast(t("adv.cleared"));
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  };

  const suggestions = [t("adv.s1"), t("adv.s2"), t("adv.s3"), t("adv.s4")];

  if (aiOff) {
    return (
      <div className="page">
        <div className="page-head">
          <p className="eyebrow">{t("nav.advisor")}</p>
          <h1 className="h1">{t("adv.setup.h")}</h1>
        </div>
        <div className="setup">
          <p className="serif" style={{ fontSize: 20, lineHeight: 1.45, maxWidth: "52ch" }}>
            {t("adv.setup.b")}
          </p>
          <pre className="mono" style={{ margin: "22px 0" }}>{`cp .env.example .env
# ${t("adv.setup.edit")}
GROQ_API_KEY=gsk_...        # or ANTHROPIC_API_KEY=sk-ant-...
npm run dev`}</pre>
          <p className="hint">{t("adv.setup.fallback")}</p>
          <div className="row" style={{ marginTop: 18 }}>
            <Link className="btn" to="/opportunities">
              {t("nav.opportunities")}
            </Link>
            <Link className="btn btn-quiet" to="/">
              {t("nav.overview")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-head">
        <p className="eyebrow">{t("nav.advisor")}</p>
        <h1 className="h1">{t("adv.h")}</h1>
        <p className="lede">{t("adv.lede")}</p>
      </div>

      <div className="advisor">
        <div>
          {hist.loading && !hist.data && <LoadingBlock rows={3} />}
          {hist.error && <ErrorNote error={hist.error} retry={hist.reload} />}

          {hist.data && messages.length === 0 && !pending && (
            <div>
              <p className="eyebrow" style={{ marginBottom: 14 }}>
                {t("adv.try")}
              </p>
              <div className="suggest">
                {suggestions.map((s) => (
                  <button key={s} onClick={() => send(s)}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="thread">
            {messages.map((m) => (
              <div key={m.id} className={`msg ${m.role}`}>
                <div className="msg-who">{m.role === "user" ? t("adv.you") : t("adv.advisor")}</div>
                <div className="msg-body">
                  {m.role === "assistant" ? <Rich text={m.content} names={names} /> : m.content}
                  {m.opportunityIds.length > 0 && (
                    <div className="refcards">
                      {m.opportunityIds.map((id) => {
                        const it = byId[id];
                        if (!it) return null;
                        const o = it.opportunity;
                        return (
                          <Link key={id} to={`/opportunities/${id}`} className="refcard">
                            <div>
                              <div className="name">{o.name}</div>
                              <div className="meta">
                                <span>{o.organization}</span>
                                <span className="mono">{o.cycle.deadlineText ?? t("ov.noDeadline")}</span>
                              </div>
                            </div>
                            <Verdict v={it.eligibility.verdict} />
                          </Link>
                        );
                      })}
                    </div>
                  )}
                  {m.profileUpdates.length > 0 && (
                    <div className="saved-note">
                      {t("adv.saved")}: {m.profileUpdates.join(", ")}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {pending && (
              <>
                <div className="msg user">
                  <div className="msg-who">{t("adv.you")}</div>
                  <div className="msg-body">{pending}</div>
                </div>
                <div className="msg assistant">
                  <div className="msg-who">{t("adv.advisor")}</div>
                  <div className="msg-body">
                    <span className="typing" aria-label={t("adv.thinking")}>
                      <i />
                      <i />
                      <i />
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>

          {error && (
            <div style={{ marginTop: 18 }}>
              <ErrorNote error={error.code === "rate_limited" ? t("adv.rate") : error.message} retry={() => send(draft)} />
              <p className="hint" style={{ marginTop: 8 }}>
                {t("adv.notSent")}
              </p>
            </div>
          )}

          <div ref={endRef} />
          <form
            className="composer"
            onSubmit={(e) => {
              e.preventDefault();
              send(draft);
            }}
          >
            <div className="composer-box">
              <textarea
                ref={taRef}
                rows={2}
                maxLength={2000}
                value={draft}
                disabled={!!pending}
                placeholder={t("adv.ph")}
                aria-label={t("adv.ph")}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey || (!e.shiftKey && !e.nativeEvent.isComposing))) {
                    e.preventDefault();
                    send(draft);
                  }
                }}
              />
              <button className="btn btn-accent" disabled={!draft.trim() || !!pending} aria-label={t("adv.send")}>
                {pending ? <Spinner /> : <Icon name="send" />}
                {t("adv.send")}
              </button>
            </div>
            <p className="hint" style={{ marginTop: 8 }}>
              {t("adv.disclaimer")}
            </p>
          </form>
        </div>

        <aside className="ctx-panel" aria-label={t("adv.ctx")}>
          <div>
            <p className="eyebrow" style={{ marginBottom: 10 }}>
              {t("adv.ctx")}
            </p>
            <p className="hint" style={{ marginBottom: 12 }}>
              {t("adv.ctx.b")}
            </p>
            <dl className="kv">
              <dt>{t("f.grade")}</dt>
              <dd>{profile.grade ?? "—"}</dd>
              <dt>{t("f.country")}</dt>
              <dd>{profile.country ? countryName(profile.country, lang) : "—"}</dd>
              <dt>{t("f.interests")}</dt>
              <dd>{profile.interests.length ? profile.interests.map((i) => interestLabel(i, lang)).join(", ") : "—"}</dd>
              <dt>{t("f.skills")}</dt>
              <dd>{profile.skills.length ? profile.skills.slice(0, 6).join(", ") : "—"}</dd>
            </dl>
            <Link className="link small" to="/profile" style={{ display: "inline-block", marginTop: 12 }}>
              {t("adv.ctx.edit")}
            </Link>
          </div>
          {status?.ai.model && (
            <p className="mono muted small">
              {t("adv.model")}: {status.ai.model}
            </p>
          )}
          {messages.length > 0 && (
            <button className="btn btn-sm btn-quiet" onClick={() => setConfirmClear(true)}>
              {t("adv.clear")}
            </button>
          )}
        </aside>
      </div>

      {confirmClear && <ConfirmModal title={t("adv.clear.t")} body={t("adv.clear.b")} confirmLabel={t("adv.clear")} danger onConfirm={clear} onCancel={() => setConfirmClear(false)} />}
    </div>
  );
}
