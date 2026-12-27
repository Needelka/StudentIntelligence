import { Art } from "../x/art";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { interestLabel } from "../../shared/labels";
import type { Profile } from "../../shared/schema";
import { BrandMark, ErrorNote, Spinner } from "../components/ui";
import { useI18n } from "../i18n";
import { put } from "../lib";
import { START_KEY } from "./Explore";
import { useProfile, useSession } from "../session";

type Q = { id: string; text: string; quick: string[] };
type Line = { from: "bot" | "me"; text: string };

/** A short interview after the questionnaire. Questions follow the chosen interests; answers go into the profile, where the AI mentor reads them. */
export function Ustoz() {
  const { t, lang } = useI18n();
  const profile = useProfile();
  const { setProfile } = useSession();
  const nav = useNavigate();

  const questions = useMemo<Q[]>(() => {
    const levels = [t("iv.lv1"), t("iv.lv2"), t("iv.lv3"), t("iv.lv4")];
    const byInterest = profile.interests
      .filter((i) => i !== "study_abroad")
      .slice(0, 4)
      .map((i) => (i === "languages" ? { id: "English", text: t("iv.english"), quick: ["A1", "A2", "B1", "B2", "C1"] } : { id: interestLabel(i, lang), text: t("iv.level", { x: interestLabel(i, lang) }), quick: levels }));
    return [
      ...byInterest,
      { id: "goal", text: t("iv.goal"), quick: [] },
      { id: "plan", text: t("iv.plan"), quick: [] },
      { id: "study", text: t("iv.study"), quick: [t("iv.s1"), t("iv.s2"), t("iv.s3")] },
    ];
  }, [profile.interests, lang, t]);

  const [log, setLog] = useState<Line[]>(() => [
    { from: "bot", text: t("iv.hi", { name: profile.displayName }) },
    { from: "bot", text: questions[0]!.text },
  ]);
  const [n, setN] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [extra, setExtra] = useState<string[]>([]);
  const [telling, setTelling] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // braces matter: newer browsers return a promise from scrollTo, which React would call as a cleanup
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [log]);

  const asking = n < questions.length;
  const offer = !asking && !telling; // "anything else?"

  const answer = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    setDraft("");
    if (asking) {
      const q = questions[n]!;
      setAnswers((a) => ({ ...a, [q.id]: text }));
      setLog((l) => [...l, { from: "me", text }, { from: "bot", text: questions[n + 1]?.text ?? t("iv.more") }]);
      setN(n + 1);
    } else {
      setExtra((e) => [...e, text]);
      setTelling(false);
      setLog((l) => [...l, { from: "me", text }, { from: "bot", text: t("iv.more") }]);
    }
  };

  const finish = async () => {
    setBusy(true);
    setError(null);
    const { goal, plan, study, ...levels } = answers;
    try {
      const r = await put<{ profile: Profile }>("/profile", {
        goals: [goal, plan].filter(Boolean).join("\n").slice(0, 800),
        currentProjects: [study, ...Object.entries(levels).map(([k, v]) => `${k}: ${v}`), ...extra].filter(Boolean).join("\n").slice(0, 800),
      });
      setProfile(r.profile);
      try {
        sessionStorage.removeItem(START_KEY);
      } catch {
        /* nothing to clear */
      }
      nav("/");
    } catch (e) {
      setError(e as Error);
      setBusy(false);
    }
  };

  return (
    <div className="shell dz x x-talk">
      <aside>
        <Art id="1f916" size={300} />
        <h1>{t("iv.who")}</h1>
        <p>
          {Math.min(n + 1, questions.length)} / {questions.length}
        </p>
      </aside>
      <div className="iv">
        <header className="iv-top">
          <BrandMark />
          <b>{t("iv.who")}</b>
          <button type="button" onClick={() => nav("/")}>
            {t("iv.later")}
          </button>
        </header>
        <div className="iv-log" ref={logRef} aria-live="polite">
          {log.map((m, i) => (
            <p key={i} className={m.from}>
              {m.text}
            </p>
          ))}
        </div>
        <div className="iv-foot">
          {error && <ErrorNote error={error} />}
          {offer ? (
            <div className="iv-quick">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setTelling(true);
                  setLog((l) => [...l, { from: "me", text: t("iv.yes") }, { from: "bot", text: t("iv.tell") }]);
                }}
              >
                {t("iv.yes")}
              </button>
              <button type="button" className="main" disabled={busy} onClick={() => void finish()}>
                {busy ? <Spinner /> : t("iv.no")}
              </button>
            </div>
          ) : (
            <>
              {asking && questions[n]!.quick.length > 0 && (
                <div className="iv-quick">
                  {questions[n]!.quick.map((x) => (
                    <button type="button" key={x} onClick={() => answer(x)}>
                      {x}
                    </button>
                  ))}
                </div>
              )}
              <form
                className="iv-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  answer(draft);
                }}
              >
                <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={200} placeholder={t("iv.ph")} aria-label={t("iv.ph")} />
                <button className="btn btn-accent" disabled={!draft.trim()}>
                  {t("iv.send")}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
