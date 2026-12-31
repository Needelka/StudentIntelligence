import { interestLabel } from "../../shared/labels";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { ChatMessage, OpportunityListItem } from "../../shared/schema";
import { Advice } from "./Advice";
import { Rich } from "../components/Rich";
import { ConfirmModal, ErrorNote, Icon, LoadingBlock, Spinner, Verdict, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { AttachButton, FileChips, splitFiles, useAttach } from "../x/Attach";
import { ApiError, del, get, post, useAsync } from "../lib";
import { useSession } from "../session";

const TAB = { en: ["Chat", "Advice"], ru: ["Чат", "Советы"], uz: ["Chat", "Maslahatlar"] };

/** One section for the mentor: the conversation and the events the mentor proposes. */
export function Advisor() {
  const { lang } = useI18n();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "advice" ? 1 : 0;
  return (
    <div className="d-page d-narrow">
      <div className="d-seg" role="tablist">
        {TAB[lang].map((name, n) => (
          <button key={name} type="button" role="tab" aria-selected={tab === n} className={tab === n ? "on" : ""} onClick={() => setParams(n ? { tab: "advice" } : {}, { replace: true })}>{name}</button>
        ))}
      </div>
      {tab ? <Advice /> : <Chat />}
    </div>
  );
}

function Chat() {
  const { profile } = useSession();
  const { t, lang } = useI18n();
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
  const attach = useAttach();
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
    const files = attach.files;
    if ((!msg && !files.length) || pending) return;
    setError(null);
    setPending(msg + files.map((f) => `\n[[file:${f.name}]]`).join(""));
    setDraft("");
    try {
      const r = await post<{ user: ChatMessage; assistant: ChatMessage }>("/advisor/chat", { message: msg, files });
      attach.setFiles([]);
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

  const suggestions = [t("adv.s1"), t("adv.s2"), ...(profile?.interests.length ? [t("adv.s3", { x: profile.interests.slice(0, 2).map((i) => interestLabel(i, lang)).join(", ") })] : []), t("adv.s4")];

  if (aiOff) {
    return (
      <div className="page">
        <div className="page-head">
          <h1 className="h1">{t("adv.setup.h")}</h1>
        </div>
        <div className="setup">
          <p>{t("adv.setup.b")}</p>
          <div className="row" style={{ marginTop: 18 }}>
            <Link className="btn" to="/opportunities">
              {t("nav.opportunities")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page">

      <div className="sr-chat">
        <div>
          {hist.loading && !hist.data && <LoadingBlock rows={3} />}
          {hist.error && <ErrorNote error={hist.error} retry={hist.reload} />}

          <div className="thread">
            {messages.map((m) => (
              <div key={m.id} className={`msg ${m.role}`}>
                <div className="msg-who">{m.role === "user" ? t("adv.you") : t("adv.advisor")}</div>
                <div className="msg-body">
                  {m.role === "assistant" ? <Rich text={m.content} names={names} /> : <Mine content={m.content} />}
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
                            {(o.verification.status === "verified" || o.verification.status === "partial") && <Verdict v={it.eligibility.verdict} />}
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
                  <div className="msg-body">
                    <Mine content={pending} />
                  </div>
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
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void attach.add(e.dataTransfer.files);
            }}
            className="composer"
            onSubmit={(e) => {
              e.preventDefault();
              send(draft);
            }}
          >
            <FileChips names={attach.files.map((f) => f.name)} remove={(i) => attach.setFiles(attach.files.filter((_, n) => n !== i))} />
            {attach.problem && <p className="hint">{attach.problem}</p>}
            {messages.length === 0 && !pending && (
            <div className="chips-s">
              {suggestions.map((v) => (
                <button type="button" key={v} onClick={() => send(v)}>{v}</button>
              ))}
            </div>
          )}
          <div className="composer-box">
              <AttachButton add={(f) => void attach.add(f)} disabled={!!pending} />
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
              <button className="btn btn-accent" disabled={(!draft.trim() && !attach.files.length) || !!pending} aria-label={t("adv.send")}>
                {pending ? <Spinner /> : <Icon name="send" />}
                {t("adv.send")}
              </button>
            </div>
            <div className="row between" style={{ marginTop: 8 }}>
              <p className="hint">{t("u.check")}</p>
              {messages.length > 0 && (
                <button type="button" className="btn btn-sm btn-quiet" onClick={() => setConfirmClear(true)}>
                  {t("adv.clear")}
                </button>
              )}
            </div>
          </form>
        </div>

      </div>

      {confirmClear && <ConfirmModal title={t("adv.clear.t")} body={t("adv.clear.b")} confirmLabel={t("adv.clear")} danger onConfirm={clear} onCancel={() => setConfirmClear(false)} />}
    </div>
  );
}

function Mine({ content }: { content: string }) {
  const s = splitFiles(content);
  return (
    <>
      {s.text}
      <FileChips names={s.files} />
    </>
  );
}
