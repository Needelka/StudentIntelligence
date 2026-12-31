import { useState } from "react";
import { useI18n } from "../i18n";
import { cx } from "../lib";
import { useDismiss } from "./Pick";

const pad = (n: number) => String(n).padStart(2, "0");
const isoOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();

/**
 * Date of birth without a calendar: year, month and day are all on screen, one click each.
 * A calendar that has to be paged back through years is the wrong tool for this question.
 */
export function BirthPick({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t, date } = useI18n();
  const now = new Date().getFullYear();
  const m0 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const [y, setY] = useState<number | null>(m0 ? Number(m0[1]) : null);
  const [m, setM] = useState<number | null>(m0 ? Number(m0[2]) - 1 : null);
  const [d, setD] = useState<number | null>(m0 ? Number(m0[3]) : null);
  const [older, setOlder] = useState(!!m0 && now - Number(m0[1]) > 21);
  const [step, setStep] = useState<0 | 1 | 2>(y == null ? 0 : m == null ? 1 : 2);
  const years = Array.from({ length: older ? 56 : 16 }, (_, i) => now - 6 - i);
  const days = daysIn(y ?? 2000, m ?? 0);

  const set = (ny: number | null, nm: number | null, nd: number | null) => {
    const fit = nd != null && nd > daysIn(ny ?? 2000, nm ?? 0) ? null : nd;
    setY(ny);
    setM(nm);
    setD(fit);
    onChange(ny != null && nm != null && fit != null ? isoOf(ny, nm, fit) : "");
  };
  const age = () => {
    const n = new Date();
    return now - y! - (n.getMonth() < m! || (n.getMonth() === m! && n.getDate() < d!) ? 1 : 0);
  };
  const chip = (on: boolean, text: string | number, click: () => void) => (
    <button key={text} type="button" className={cx("x-chip", on && "on")} aria-pressed={on} onClick={click}>
      {text}
    </button>
  );
  const month = (i: number) => date(isoOf(2021, i, 1), { month: "long" });
  const parts = [
    [t("u.year"), y],
    [t("u.month"), m == null ? null : month(m)],
    [t("u.day"), d],
  ] as const;

  return (
    <div className="x-birth">
      <div className="x-caps" role="tablist">
        {parts.map(([label, v], i) => (
          <button key={label} type="button" role="tab" aria-selected={step === i} className={cx("x-cap", step === i && "on")} onClick={() => setStep(i as 0 | 1 | 2)}>
            <small>{label}</small>
            <b>{v ?? "—"}</b>
          </button>
        ))}
      </div>
      {step === 0 && (
        <div className="x-pills x-years">
          {years.map((v) =>
            chip(y === v, v, () => {
              set(v, m, d);
              setStep(1);
            }),
          )}
          {!older && chip(false, t("u.older"), () => setOlder(true))}
        </div>
      )}
      {step === 1 && (
        <div className="x-pills x-months">
          {Array.from({ length: 12 }, (_, i) =>
            chip(m === i, month(i), () => {
              set(y, i, d);
              setStep(2);
            }),
          )}
        </div>
      )}
      {step === 2 && <div className="x-pills x-days">{Array.from({ length: days }, (_, i) => chip(d === i + 1, i + 1, () => set(y, m, i + 1)))}</div>}
      <p className="x-picked" aria-live="polite">
        {y != null && m != null && d != null ? `${date(value, { day: "numeric", month: "long", year: "numeric" })} · ${t("u.age", { n: age() })}` : " "}
      </p>
    </div>
  );
}

/** A small calendar for dates near today (tasks, goals, deadlines): shortcuts first, then the month. */
export function DateField({ value, onChange, label, min, max }: { value: string; onChange: (v: string) => void; label: string; min?: string; max?: string }) {
  const { t, date } = useI18n();
  const [open, setOpen] = useState(false);
  const box = useDismiss(open, () => setOpen(false));
  const [at, setAt] = useState(() => new Date(value ? `${value}T12:00:00` : Date.now()));
  const y = at.getFullYear();
  const m = at.getMonth();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const today = new Date();
  const todayIso = isoOf(today.getFullYear(), today.getMonth(), today.getDate());
  const off = (v: string) => (!!min && v < min) || (!!max && v > max);
  const plus = (n: number) => {
    const x = new Date(today.getFullYear(), today.getMonth(), today.getDate() + n);
    return isoOf(x.getFullYear(), x.getMonth(), x.getDate());
  };
  const take = (v: string) => {
    onChange(v);
    setOpen(false);
  };
  const quick = (
    [
      [t("u.today"), plus(0)],
      [t("u.week"), plus(7)],
      [t("u.month1"), plus(30)],
    ] as const
  ).filter(([, v]) => !off(v));

  return (
    <div className="x-dd x-date" ref={box}>
      <button type="button" className={cx("x-dd-btn", open && "open", value && "set")} aria-expanded={open} aria-label={label} onClick={() => setOpen(!open)}>
        <span>{value ? date(value, { day: "numeric", month: "short", year: "numeric" }) : label}</span>
        <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.4">
          <rect x="2" y="3" width="12" height="11" rx="2" />
          <path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" />
        </svg>
      </button>
      {open && (
        <div className="x-dd-pop x-cal">
          <div className="x-quick">
            {quick.map(([name, v]) => (
              <button key={name} type="button" className="x-chip" onClick={() => take(v)}>
                {name}
              </button>
            ))}
          </div>
          <header>
            <button type="button" aria-label={t("u.prev")} onClick={() => setAt(new Date(y, m - 1, 1))}>
              ‹
            </button>
            <b>{date(isoOf(y, m, 1), { month: "long", year: "numeric" })}</b>
            <button type="button" aria-label={t("u.next_m")} onClick={() => setAt(new Date(y, m + 1, 1))}>
              ›
            </button>
          </header>
          <div className="x-cal-grid">
            {Array.from({ length: lead }, (_, i) => (
              <span key={"e" + i} />
            ))}
            {Array.from({ length: daysIn(y, m) }, (_, i) => {
              const v = isoOf(y, m, i + 1);
              return (
                <button key={v} type="button" disabled={off(v)} className={cx(v === value && "on", v === todayIso && "now")} onClick={() => take(v)}>
                  {i + 1}
                </button>
              );
            })}
          </div>
          {value && (
            <button type="button" className="x-clear" onClick={() => take("")}>
              {t("u.clear")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
