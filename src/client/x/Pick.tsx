import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "../lib";

/** Closes a popover on an outside click or Escape. */
export function useDismiss(open: boolean, close: () => void) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && close();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("keydown", esc);
    };
  }, [open, close]);
  return box;
}

export interface Choice {
  v: string;
  label: string;
  note?: ReactNode;
}

/** Our own drop-down in place of the browser's: large rows, one click, optional search. */
export function Pick({ value, onChange, options, label, search }: { value: string; onChange: (v: string) => void; options: Choice[]; label: string; search?: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const box = useDismiss(open, () => setOpen(false));
  const current = options.find((o) => o.v === value);
  const shown = q ? options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase())) : options;
  return (
    <div className="x-dd" ref={box}>
      <button type="button" className={cx("x-dd-btn", open && "open", value && "set")} aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={() => (setQ(""), setOpen(!open))}>
        <span>{current?.label ?? label}</span>
        <svg viewBox="0 0 10 6" width="10" height="6" aria-hidden>
          <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <div className="x-dd-pop">
          {search && <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={search} aria-label={search} />}
          <ul role="listbox" aria-label={label}>
            {shown.map((o) => (
              <li key={o.v}>
                <button type="button" role="option" aria-selected={o.v === value} className={cx(o.v === value && "on")} onClick={() => (onChange(o.v), setOpen(false))}>
                  <span>{o.label}</span>
                  {o.note}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
