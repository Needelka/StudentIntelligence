import { Link as PickLink } from "react-router-dom";
import type { OpportunityListItem } from "../../shared/schema";
import { useAsync as usePicks, get as getPicks } from "../lib";
import { useI18n as usePickLang } from "../i18n";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { interestLabel } from "../../shared/labels";
import type { Profile } from "../../shared/schema";
import { BrandMark, ErrorNote, Spinner } from "../components/ui";
import { useI18n } from "../i18n";
import { get, post, put } from "../lib";
import { useProfile, useSession } from "../session";
import { AttachButton, FileChips, splitFiles, useAttach, type Picked } from "../x/Attach";
import { Lines } from "../x/Lines";

type Turn = { from: "bot" | "me"; text: string };
type Ask = { options: string[]; multi: boolean; done: boolean };
type Reply = Ask & { say: string; attached: string };

/**
 * The first talk with Ustoz. With an AI key the model leads it and digs into the real level;
 * without one a short fixed questionnaire runs instead, and says so.
 */
export function Ustoz() {
  const { t } = useI18n();
  const nav = useNavigate();
  const { status, setProfile } = useSession();
  const [plain, setPlain] = useState(false);
  const ai = !!status?.ai.configured && !plain;

  return (
    <div className="shell dz x x-talk">
      <Picks />
      <h1 className="x-title">{t("iv.who")}</h1>
      {!ai && <p className="x-count">{t("x.iv.noai")}</p>}
      {ai ? <AiTalk onPlain={() => setPlain(true)} onDone={async () => setProfile((await get<{ profile: Profile }>("/profile")).profile)} later={() => nav("/")} /> : <PlainTalk later={() => nav("/")} />}
    </div>
  );
}

function Frame({ turns, busy, later, children }: { turns: Turn[]; busy?: boolean; later: () => void; children: React.ReactNode }) {
  const { t } = useI18n();
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" });
  }, [turns.length, busy]);
  return (
    <div className="iv">
      <header className="iv-top">
        <BrandMark />
        <b>{t("iv.who")}</b>
        <button type="button" onClick={later}>
          {t("iv.later")}
        </button>
      </header>
      <div className="iv-log" ref={log} aria-live="polite">
        {turns.map((m, i) => {
          const s = splitFiles(m.text);
          return (
            <p key={i} className={m.from}>
              {s.text}
              <FileChips names={s.files} />
            </p>
          );
        })}
        {busy && (
          <p className="bot">
            <span className="typing" aria-label={t("adv.thinking")}>
              <i />
              <i />
              <i />
            </span>
          </p>
        )}
      </div>
      <div className="iv-foot">{children}</div>
    </div>
  );
}

/** Tap answers and a text box. With multi, several chips can be picked and sent together. */
function Answer({ options, multi, busy, send, files }: { options: string[]; multi: boolean; busy: boolean; send: (text: string) => void; files?: ReturnType<typeof useAttach> }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => setPicked([]), [options.join("|")]);
  const text = [picked.join(", "), draft.trim()].filter(Boolean).join(". ");
  const submit = (v: string) => {
    send(v);
    setDraft("");
    setPicked([]);
  };
  return (
    <>
      {options.length > 0 && (
        <div className="iv-quick">
          {options.map((o) => (
            <button
              type="button"
              key={o}
              disabled={busy}
              aria-pressed={multi ? picked.includes(o) : undefined}
              className={picked.includes(o) ? "main" : undefined}
              onClick={() => (multi ? setPicked((p) => (p.includes(o) ? p.filter((x) => x !== o) : [...p, o])) : submit(o))}
            >
              {o}
            </button>
          ))}
        </div>
      )}
      {files && <FileChips names={files.files.map((f) => f.name)} remove={(i) => files.setFiles(files.files.filter((_, n) => n !== i))} />}
      {files?.problem && <p className="hint">{files.problem}</p>}
      <form
        className="iv-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && (text || files?.files.length)) submit(text);
        }}
      >
        {files && <AttachButton add={(f) => void files.add(f)} disabled={busy} />}
        <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={1500} placeholder={t("iv.ph")} aria-label={t("iv.ph")} />
        <button className="btn btn-accent" disabled={busy || (!text && !files?.files.length)}>
          {busy ? <Spinner /> : t("iv.send")}
        </button>
      </form>
    </>
  );
}

function AiTalk({ onPlain, onDone, later }: { onPlain: () => void; onDone: () => Promise<void>; later: () => void }) {
  const { t } = useI18n();
  const nav = useNavigate();
  const attach = useAttach();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [ask, setAsk] = useState<Ask>({ options: [], multi: false, done: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const failed = useRef<{ turns: Turn[]; files: Picked[] } | null>(null);
  const started = useRef(false);

  const run = async (next: Turn[], files: Picked[]) => {
    setBusy(true);
    setError(null);
    setTurns(next);
    try {
      const r = await post<Reply>("/interview", { turns: next, files });
      const full = next.map((m, i) => (r.attached && i === next.length - 1 ? { ...m, text: m.text + r.attached } : m));
      setTurns([...full, { from: "bot", text: r.say }]);
      setAsk(r);
      attach.setFiles([]);
      if (r.done) await onDone();
    } catch (e) {
      failed.current = { turns: next, files };
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!started.current) {
      started.current = true;
      void run([], []);
    }
  });

  return (
    <Frame turns={turns} busy={busy} later={later}>
      {error && (
        <>
          <ErrorNote error={error.message} retry={() => failed.current && void run(failed.current.turns, failed.current.files)} />
          <div className="iv-quick">
            <button type="button" onClick={onPlain}>
              {t("x.iv.plain")}
            </button>
          </div>
        </>
      )}
      {ask.done ? (
        <div className="iv-quick">
          <button type="button" className="main" onClick={() => nav("/advice")}>
            {t("x.iv.go")}
          </button>
        </div>
      ) : (
        !error && <Answer options={ask.options} multi={ask.multi} busy={busy} files={attach} send={(v) => void run([...turns, { from: "me", text: v || t("x.file.sent") }], attach.files)} />
      )}
    </Frame>
  );
}

/** Fixed questions: level per interest, then "what exactly", then one example and a goal. */
function PlainTalk({ later }: { later: () => void }) {
  const { t, lang } = useI18n();
  const profile = useProfile();
  const { setProfile } = useSession();
  const nav = useNavigate();
  const [areas] = useState(() => profile.interests.filter((i) => i !== "study_abroad").slice(0, 3));
  const topics: Record<string, string[]> = {
    tech: ["HTML", "CSS", "JavaScript", "Python", "C++", "React", "Scratch", "Arduino"],
    math: t("x.iv.math").split(", "),
    science: t("x.iv.science").split(", "),
    languages: ["English", "Русский", "Deutsch", "中文"],
    chess: t("x.iv.chess").split(", "),
    arts: t("x.iv.arts").split(", "),
  };
  const levels = [t("x.iv.l0"), t("x.iv.l1"), t("x.iv.l2"), t("x.iv.l3")];
  const steps = [
    ...areas.flatMap((a) => {
      const x = interestLabel(a, lang);
      return [
        { key: x, q: t("iv.level", { x }), options: levels, multi: false },
        { key: x, q: t("x.iv.what", { x }), options: topics[a] ?? [], multi: true },
      ];
    }),
    { key: "example", q: t("x.iv.example"), options: [], multi: false },
    { key: "goal", q: t("iv.goal"), options: [1, 2, 3, 4].map((n) => t(`iv.goal${n}`)), multi: false },
  ];
  const [turns, setTurns] = useState<Turn[]>(() => [{ from: "bot", text: `${t("iv.hi", { name: profile.displayName })} ${steps[0]!.q}` }]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const n = answers.length;
  const end = n >= steps.length;

  const send = (text: string) => {
    const next = steps[n + 1];
    setAnswers([...answers, text]);
    setTurns((l) => [...l, { from: "me", text }, { from: "bot", text: next?.q ?? t("x.iv.end") }]);
  };
  const finish = async () => {
    setBusy(true);
    setError(null);
    const by = (key: string) => steps.flatMap((s, i) => (s.key === key ? [answers[i]] : [])).filter(Boolean).join("; ");
    const levelsText = [...new Set(steps.map((s) => s.key))].filter((k) => k !== "goal").map((k) => `${k}: ${by(k)}`);
    try {
      const r = await put<{ profile: Profile }>("/profile", { goals: by("goal").slice(0, 800), currentProjects: levelsText.join("\n").slice(0, 800) });
      setProfile(r.profile);
      nav("/advice");
    } catch (e) {
      setError(e as Error);
      setBusy(false);
    }
  };

  return (
    <Frame turns={turns} later={later}>
      {error && <ErrorNote error={error} />}
      {end ? (
        <div className="iv-quick">
          <button type="button" className="main" disabled={busy} onClick={() => void finish()}>
            {busy ? <Spinner /> : t("x.iv.go")}
          </button>
        </div>
      ) : (
        <Answer key={n} options={steps[n]!.options} multi={steps[n]!.multi} busy={busy} send={send} />
      )}
    </Frame>
  );
}

/** Left rail: only programmes that passed the server's age and country gate. */
function Picks() {
  const { lang } = usePickLang();
  const advice = usePicks(() => getPicks<{ items: OpportunityListItem[] }>("/advice"), []);
  return (
    <aside className="n-rail">
      <PickLink to="/">← StudentRise</PickLink>
      <h2>Ustoz AI</h2>
      <p>{{ uz: "Yoshingga mos dasturlar", ru: "Подходят по возрасту и стране", en: "Passing your age and country" }[lang]}</p>
      {advice.data?.items.slice(0, 4).map((i) => (
        <PickLink key={i.opportunity.id} to={`/opportunities/${i.opportunity.id}`} className="n-pick">
          {i.opportunity.name}
        </PickLink>
      ))}
    </aside>
  );
}
