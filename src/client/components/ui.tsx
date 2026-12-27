import { createContext, useCallback, useContext, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { Availability, Verdict } from "../../shared/schema";
import { useI18n } from "../i18n";
import { ApiError, cx } from "../lib";

/* ───────────── icons (hand-drawn set, 1.6 stroke) ───────────── */

const PATHS: Record<string, string> = {
  home: "M4 4h7v7H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 13h7v7H4z",
  bell: "M6 17v-6a6 6 0 0112 0v6l2 1H4zM10 21h4",
  gear: "M12 9a3 3 0 100 6 3 3 0 000-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M5.6 18.4l2.2-2.2M16.2 7.8l2.2-2.2",
  map: "M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  chat: "M4 5h16v11H11l-5 4v-4H4zM8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01",
  compass: "M12 3a9 9 0 100 18 9 9 0 000-18zM15.5 8.5l-2 5-5 2 2-5z",
  pen: "M4 20l1-5L16 4l4 4L9 19zM13 7l4 4",
  chart: "M4 20h16M7 20v-6M12 20V6M17 20v-10",
  flag: "M6 21V4h12l-2.5 4.5L18 13H6",
  user: "M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c1-4.5 4-6 8-6s7 1.500 8 6",
  trophy: "M8 4h8v6a4 4 0 01-8 0zM8 6H4c0 3 1.5 4 4 4M16 6h4c0 3-1.5 4-4 4M12 14v4M8 20h8",
  target: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 8a4 4 0 100 8 4 4 0 000-8z",
  check: "M5 12.5l4.5 4.5L19 7.5",
  x: "M6 6l12 12M18 6L6 18",
  arrow: "M4 12h15M13 6l6 6-6 6",
  external: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5",
  plus: "M12 5v14M5 12h14",
  trash: "M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12",
  search: "M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4",
  send: "M4 12l16-8-6 16-2.5-6.5z",
  star: "M12 3.8l2.5 5.1 5.6.8-4 3.9.9 5.6L12 16.6 7 19.2l1-5.6-4-3.9 5.5-.8z",
  back: "M20 12H5M11 6l-6 6 6 6",
  edit: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3",
  clock: "M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z",
  doc: "M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5",
};

export function Icon({ name, size = 16, fill = false }: { name: keyof typeof PATHS | string; size?: number; fill?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" strokeLinejoin="miter" aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}

export function BrandMark() {
  // the supplied "S" ribbon mark (transparent PNG); the wordmark is always set in live text next to it
  return <img className="brand-mark" src="/logo-mark.png" alt="" width="20" height="25" aria-hidden />;
}

export function Verdict({ v }: { v: Verdict }) {
  const { t } = useI18n();
  const cls = v === "meets_published" ? "meets" : v === "cannot_verify" ? "cannot" : "not";
  return (
    <span className={cx("verdict", cls)}>
      <VerdictGlyph v={v} />
      {t(`verdict.${v}`)}
    </span>
  );
}

export function VerdictGlyph({ v, size = 16 }: { v: "meets_published" | "cannot_verify" | "not_eligible" | "met" | "not_met" | "unknown" | "confirm"; size?: number }) {
  const kind = v === "meets_published" || v === "met" ? "meets" : v === "not_eligible" || v === "not_met" ? "not" : v === "confirm" ? "confirm" : "cannot";
  const c = kind === "meets" ? "var(--accent)" : kind === "not" ? "var(--ink-3)" : "var(--ink)";
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden>
      {kind === "meets" && (
        <>
          <rect x="0.75" y="0.75" width="14.5" height="14.5" rx="4.5" fill={c} stroke={c} strokeWidth="1.5" />
          <path d="M4 8.3l2.7 2.7L12 5.3" fill="none" stroke="#fff" strokeWidth="1.9" />
        </>
      )}
      {kind === "not" && (
        <>
          <rect x="0.75" y="0.75" width="14.5" height="14.5" rx="4.5" fill="none" stroke={c} strokeWidth="1.5" />
          <path d="M3.5 12.5l9-9" stroke={c} strokeWidth="1.8" />
        </>
      )}
      {kind === "cannot" && (
        <>
          <rect x="0.75" y="0.75" width="14.5" height="14.5" rx="4.5" fill="none" stroke={c} strokeWidth="1.5" />
          <path d="M2 8h12v4.2a2.6 2.6 0 01-2.6 2.6H4.6A2.6 2.6 0 012 12.2z" fill={c} />
        </>
      )}
      {kind === "confirm" && (
        <>
          <rect x="0.75" y="0.75" width="14.5" height="14.5" rx="4.5" fill="none" stroke="var(--ink-3)" strokeWidth="1.5" strokeDasharray="2.5 2" />
        </>
      )}
    </svg>
  );
}

export function Stamp({ status, date }: { status: "verified" | "partial" | "unverified" | "listed" | "auto"; date?: string }) {
  const { t, date: fmt } = useI18n();
  return (
    <span className={cx("stamp", status)} title={t(`ver.${status}.hint`)}>
      {t(`ver.${status}`)}
      {date && (status === "verified" || status === "partial") ? ` ${fmt(date, { day: "2-digit", month: "short", year: "numeric" })}` : ""}
    </span>
  );
}

export function Avail({ a }: { a: Availability }) {
  const { t } = useI18n();
  return <span className={cx("avail", a)}>{t(`avail.${a}`)}</span>;
}

export function StarButton({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      className={cx("star", on && "on")}
      aria-pressed={on}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick();
      }}
    >
      <Icon name="star" size={18} fill={on} />
    </button>
  );
}

/* ───────────── layout pieces ───────────── */

export function Section({ label, children, id }: { n?: string; label: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section className="sec" id={id}>
      <h2 className="sec-label">{label}</h2>
      <div className="sec-body">{children}</div>
    </section>
  );
}

export function Spinner() {
  return <span className="spinner" role="status" aria-label="loading" />;
}

export function LoadingBlock({ rows = 3 }: { rows?: number }) {
  return (
    <div className="stack" aria-busy="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton" style={{ height: i === 0 ? 38 : 18, width: `${92 - i * 14}%` }} />
      ))}
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <svg className="glyph" viewBox="0 0 44 44" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
        <path d="M6 34h10v-10h10v-10h12" strokeLinecap="square" />
        <circle cx="38" cy="14" r="3.2" fill="var(--accent)" stroke="none" />
      </svg>
      <h3 className="h2">{title}</h3>
      {children && <p className="muted">{children}</p>}
      {action}
    </div>
  );
}

export function ErrorNote({ error, retry }: { error: ApiError | Error | string; retry?: () => void }) {
  const { t } = useI18n();
  const msg = typeof error === "string" ? error : error.message;
  return (
    <div className="banner error" role="alert">
      <div className="grow">
        <b>{t("common.error")}</b> {msg}
      </div>
      {retry && (
        <button className="btn btn-sm btn-quiet" onClick={retry}>
          {t("common.retry")}
        </button>
      )}
    </div>
  );
}

export function Field({ label, hint, error, children, className }: { label: string; hint?: string; error?: string | null; children: ReactNode; className?: string }) {
  return (
    <label className={cx("field", className)}>
      <span className="label">{label}</span>
      {children}
      {error ? <span className="err">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </label>
  );
}

export function TagInput({ value, onChange, placeholder, max = 20 }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string; max?: number }) {
  const [draft, setDraft] = useState("");
  const add = (raw: string) => {
    const v = raw.trim().replace(/,$/, "").trim();
    if (!v || value.some((x) => x.toLowerCase() === v.toLowerCase()) || value.length >= max) return setDraft("");
    onChange([...value, v.slice(0, 40)]);
    setDraft("");
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      add(draft);
    } else if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
  };
  return (
    <div className="taginput">
      {value.map((v) => (
        <span className="tag" key={v}>
          {v}
          <button type="button" aria-label={`remove ${v}`} onClick={() => onChange(value.filter((x) => x !== v))}>
            <Icon name="x" size={12} />
          </button>
        </span>
      ))}
      <input value={draft} placeholder={value.length ? "" : placeholder} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKey} onBlur={() => draft && add(draft)} />
    </div>
  );
}

/* ───────────── toasts ───────────── */

interface Toast {
  id: number;
  text: string;
  error?: boolean;
}
const ToastCtx = createContext<(text: string, error?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const seq = useRef(0);
  const push = useCallback((text: string, error?: boolean) => {
    const id = ++seq.current;
    setItems((x) => [...x, { id, text, error }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), error ? 6000 : 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={cx("toast", t.error && "error")}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ───────────── modal ───────────── */

export function ConfirmModal({
  title,
  body,
  confirmLabel,
  danger,
  onConfirm,
  onCancel,
}: {
  title: string;
  body?: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const h = (e: globalThis.KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onCancel]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <h3 className="h2">{title}</h3>
        {body && <p className="muted">{body}</p>}
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button className="btn btn-quiet" onClick={onCancel}>
            {t("common.cancel")}
          </button>
          <button
            className={cx("btn", danger && "btn-danger")}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? <Spinner /> : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
