import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import type { OpportunityListItem, Profile } from "../../shared/schema";
import { Spinner } from "../components/ui";
import { ApiError, get, post, useAsync } from "../lib";
import { useSession } from "../session";
import { useI18n } from "../i18n";
import { LangSwitch } from "../components/LangSwitch";
import { Wave } from "../components/Wave";

export type AuthMode = "in" | "up" | "forgot" | "reset" | "verify";

const GOOGLE_ERRORS: Record<string, string> = {
  google_denied: "au.0",
  google_state: "au.1",
  google_exchange: "au.2",
  google_token: "au.3",
  google_unverified: "au.4",
  google_not_configured: "au.5",
};

const G = (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.3 5.7c4.3-4 6.8-9.9 6.8-17.1z" />
    <path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-2.9-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.100 0 24s.9 7.600 2.600 10.800l7.900-6.100z" />
    <path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.300-5.700c-2 1.400-4.600 2.200-8.600 2.200-6.300 0-11.600-4.100-13.500-9.800l-7.900 6.100C6.500 42.600 14.600 48 24 48z" />
  </svg>
);

function useAuthConfig() {
  const r = useAsync(() => get<{ google: boolean; email: boolean; production: boolean }>("/auth/config"), []);
  return r.data;
}

/* ───────────── right-hand panel: real records from the database, nothing invented ───────────── */
function Showcase() {
  const list = useAsync(() => get<{ items: OpportunityListItem[] }>("/opportunities?sort=deadline"), []);
  const status = useSession().status;
  const { t, date } = useI18n();
  const items = useMemo(() => (list.data?.items ?? []).filter((i) => i.eligibility.availability === "open" && i.opportunity.officialUrl).slice(0, 4), [list.data]);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (items.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setN((v) => v + 1), 5200);
    return () => clearInterval(id);
  }, [items.length]);
  const it = items.length ? items[n % items.length]! : null;
  return (
    <aside className="au-show">
      <Wave />
      <h2>
        {t("au.59")} <span>{t("au.60")}</span>
      </h2>
      <div className="au-bottom">
        {it && (
          <article className="au-rec" key={it.opportunity.id}>
            <p>{it.opportunity.name}</p>
            <div>
              <span>
                <b>{it.opportunity.organization}</b>
                <small>{it.opportunity.cycle.deadline ? date(it.opportunity.cycle.deadline.slice(0, 10)) : t(`avail.${it.eligibility.availability}`)}</small>
              </span>
              <a href={it.opportunity.officialUrl!} target="_blank" rel="noreferrer">
                {t("common.official")} ↗
              </a>
            </div>
          </article>
        )}
        {status && <p className="au-checked">{t("au.8", { n: status.opportunityCount, d: date(status.dataVerifiedOn) })}</p>}
      </div>
    </aside>
  );
}

function Field(props: { label: string; right?: ReactNode; children: ReactNode }) {
  return (
    <label className="au-field">
      <span className="au-lab">
        {props.label}
        {props.right}
      </span>
      {props.children}
    </label>
  );
}

function Password({ value, onChange, autoComplete, minLength }: { value: string; onChange: (v: string) => void; autoComplete: string; minLength?: number }) {
  const [show, setShow] = useState(false);
  const { t } = useI18n();
  return (
    <div className="au-pw">
      <input className="au-in" type={show ? "text" : "password"} required minLength={minLength} maxLength={200} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} />
      <button type="button" className="au-eye" onClick={() => setShow(!show)} aria-label={show ? t("au.9") : t("au.10")} aria-pressed={show}>
        {show ? t("au.11") : t("au.12")}
      </button>
    </div>
  );
}

function strength(p: string): number {
  if (p.length < 8) return p.length ? 1 : 0;
  let s = 2;
  if (p.length >= 12) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p)) s++;
  return Math.min(s, 4);
}

function Cooldown({ email, onSend }: { email: string; onSend: () => Promise<void> }) {
  const { t } = useI18n();
  const [wait, setWait] = useState(30);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);
  const go = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await onSend();
      setMsg(t("au.13", { email }));
      setWait(30);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="au-resend">
      <button className="au-ghost" onClick={go} disabled={wait > 0 || busy}>
        {busy ? <Spinner /> : wait > 0 ? t("au.14", { s: wait }) : t("au.15")}
      </button>
      {msg && <p className="au-msg" role="status">{msg}</p>}
    </div>
  );
}

export function Auth({ mode }: { mode: AuthMode }) {
  const nav = useNavigate();
  const { t } = useI18n();
  const [sp] = useSearchParams();
  const { setProfile, startGuest } = useSession();
  const cfg = useAuthConfig();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | Error | null>(null);
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [sent, setSent] = useState<null | { kind: "verify" | "reset"; email: string; devLink?: string }>(null);
  const urlError = sp.get("error");
  const token = sp.get("token") ?? "";
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));

  useEffect(() => {
    setError(null);
    setSent(null);
  }, [mode]);

  /* /verify?token=… confirms on arrival */
  const ran = useRef(false);
  const [verifyState, setVerifyState] = useState<"working" | "failed">("working");
  useEffect(() => {
    if (mode !== "verify" || ran.current) return;
    ran.current = true;
    if (!token) {
      setVerifyState("failed");
      setError(new Error(t("au.16")));
      return;
    }
    post<{ profile: Profile }>("/auth/verify", { token })
      .then((r) => {
        setProfile(r.profile);
        nav(r.profile.onboarded ? "/" : "/onboarding", { replace: true });
      })
      .catch((e) => {
        setVerifyState("failed");
        setError(e);
      });
  }, [mode, token, nav, setProfile]);

  const resendVerification = async (email: string) => {
    await post("/auth/resend", { email });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === "up") {
        const r = await post<{ pending: boolean; email: string; devLink?: string }>("/auth/signup", { name: f.name, email: f.email, password: f.password });
        setSent({ kind: "verify", email: r.email, devLink: r.devLink });
      } else if (mode === "in") {
        const r = await post<{ profile: Profile }>("/auth/signin", { email: f.email, password: f.password });
        setProfile(r.profile);
        nav(r.profile.onboarded || r.profile.isDemo ? "/" : "/onboarding");
      } else if (mode === "forgot") {
        await post("/auth/forgot", { email: f.email });
        setSent({ kind: "reset", email: f.email });
      } else if (mode === "reset") {
        const r = await post<{ profile: Profile }>("/auth/reset", { token, password: f.password });
        setProfile(r.profile);
        nav(r.profile.onboarded ? "/" : "/onboarding");
      }
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  };

  const unverified = error instanceof ApiError && error.code === "email_unverified";
  const title = {
    in: t("au.17"),
    up: t("au.18"),
    forgot: t("au.19"),
    reset: t("au.20"),
    verify: verifyState === "working" ? t("au.21") : t("au.22"),
  }[mode];
  const sub = {
    in: t("au.23"),
    up: t("au.24"),
    forgot: t("au.25"),
    reset: t("au.26"),
    verify: verifyState === "working" ? t("au.27") : "",
  }[mode];

  const googleOn = cfg?.google && (mode === "in" || mode === "up");

  return (
    <div className="au">
      <main className="au-main">
        <header className="au-top">
          <Link to="/" className="au-brand" aria-label={t("au.28")}>
            <img src="/logo-mark.png" alt="" width="22" height="28" />
            <span>
              Student<i>Rise</i>
            </span>
          </Link>
          <LangSwitch />
          <Link to="/" className="au-back">
            {t("au.29")}
          </Link>
        </header>

        <div className="au-card">
          {sent ? (
            <div className="au-sent">
              <div className="au-seal" aria-hidden>
                <svg viewBox="0 0 48 48" width="48" height="48">
                  <rect x="5" y="11" width="38" height="26" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path d="M7 14l17 13 17-13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <h1>{t("au.30")}</h1>
              <p className="au-sub">
                {t(sent.kind === "verify" ? "au.31" : "au.32", { email: sent.email })}
              </p>
              {sent.devLink && (
                <div className="au-dev">
                  <b>{t("au.33")}</b> {t("au.34")}
                  <a href={sent.devLink}>{t("au.35")}</a>
                </div>
              )}
              {!sent.devLink && <Cooldown email={sent.email} onSend={() => (sent.kind === "verify" ? resendVerification(sent.email) : post("/auth/forgot", { email: sent.email }).then(() => {}))} />}
              <button className="au-link" onClick={() => setSent(null)}>
                {t("au.36")}
              </button>
            </div>
          ) : mode === "verify" ? (
            <div className="au-sent">
              {verifyState === "working" ? (
                <>
                  <div className="au-seal spin" aria-hidden />
                  <h1>{title}</h1>
                  <p className="au-sub">{sub}</p>
                </>
              ) : (
                <>
                  <h1>{title}</h1>
                  {error && <p className="au-err" role="alert">{error.message}</p>}
                  <p className="au-sub">{t("au.37")}</p>
                  <ResendForm onSend={async (email) => { await resendVerification(email); setSent({ kind: "verify", email }); }} />
                </>
              )}
            </div>
          ) : (
            <form onSubmit={submit} noValidate={false}>
              <h1>{title}</h1>
              <p className="au-sub">{sub}</p>

              {urlError && GOOGLE_ERRORS[urlError] && mode === "in" && !error && <p className="au-err" role="alert">{t(GOOGLE_ERRORS[urlError])}</p>}

              {googleOn && (
                <>
                  <a className="au-google" href="/api/auth/google/start">
                    {G}
                    {t("au.38")}
                  </a>
                  <div className="au-or"><span>{t("au.39")}</span></div>
                </>
              )}

              {mode === "up" && (
                <Field label={t("au.40")}>
                  <input className="au-in" autoComplete="name" maxLength={80} value={f.name} onChange={(e) => set("name")(e.target.value)} placeholder={t("au.41")} />
                </Field>
              )}
              {mode !== "reset" && (
                <Field label={t("au.42")}>
                  <input className="au-in" type="email" required autoComplete="email" maxLength={200} value={f.email} onChange={(e) => set("email")(e.target.value)} placeholder="you@example.com" />
                </Field>
              )}
              {(mode === "in" || mode === "up" || mode === "reset") && (
                <Field label={mode === "reset" ? t("au.43") : t("au.44")} right={mode === "in" ? <Link to="/forgot" className="au-forgot">{t("au.45")}</Link> : undefined}>
                  <Password value={f.password} onChange={set("password")} autoComplete={mode === "in" ? "current-password" : "new-password"} minLength={mode === "in" ? 1 : 8} />
                  {mode !== "in" && (
                    <span className="au-meter" data-s={strength(f.password)} aria-hidden>
                      <i /><i /><i /><i />
                    </span>
                  )}
                </Field>
              )}

              {error && (
                <div className="au-err" role="alert">
                  {error.message}
                  {unverified && (
                    <button type="button" className="au-link" onClick={async () => {
                      try { await resendVerification(f.email); setSent({ kind: "verify", email: f.email }); } catch (e) { setError(e as Error); }
                    }}>
                      {t("au.46")}
                    </button>
                  )}
                </div>
              )}

              {mode === "reset" && !token && <p className="au-err" role="alert">{t("au.16")}</p>}
              {cfg && !cfg.email && !cfg.production && (mode === "up" || mode === "forgot") && (
                <p className="au-dev">
                  <b>{t("au.47")}</b> {t("au.48")}
                </p>
              )}

              {(mode === "up" || mode === "in") && (
                <p className="au-policy">
                  <Link to="/privacy">{t("x.privacy.read")}</Link>
                </p>
              )}

              <button className="au-primary" type="submit" disabled={busy || (mode === "reset" && !token)}>
                {busy ? <Spinner /> : { in: t("au.49"), up: t("au.50"), forgot: t("au.51"), reset: t("au.52"), verify: "" }[mode]}
              </button>

              {(mode === "in" || mode === "up") && (
                <button type="button" className="au-ghost au-guest" disabled={busy} onClick={async () => {
                  setBusy(true);
                  try { await startGuest(); nav("/onboarding"); } catch (e) { setError(e as Error); } finally { setBusy(false); }
                }}>
                  {t("sr.guest")}
                </button>
              )}

              <p className="au-alt">
                {mode === "in" && (<>{t("au.53")} <Link to="/signup">{t("au.54")}</Link></>)}
                {mode === "up" && (<>{t("au.55")} <Link to="/signin">{t("au.49")}</Link></>)}
                {(mode === "forgot" || mode === "reset") && <Link to="/signin">{t("au.56")}</Link>}
              </p>
            </form>
          )}
        </div>
        <footer className="au-legal">StudentRise · {t("au.59")}</footer>
      </main>
      <Showcase />
    </div>
  );
}

function ResendForm({ onSend }: { onSend: (email: string) => Promise<void> }) {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr(null);
        try {
          await onSend(email);
        } catch (x) {
          setErr((x as Error).message);
          setBusy(false);
        }
      }}
    >
      <Field label={t("au.42")}>
        <input className="au-in" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
      </Field>
      {err && <p className="au-err" role="alert">{err}</p>}
      <button className="au-primary" disabled={busy}>{busy ? <Spinner /> : t("au.58")}</button>
    </form>
  );
}
