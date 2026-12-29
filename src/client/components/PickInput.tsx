import { useId, useState, type KeyboardEvent } from "react";
import { optionLabel, type Option } from "../../shared/options";
import { useI18n } from "../i18n";
import { Icon } from "./ui";

/** Search a fixed list and pick from it. Text that is not on the list is never added. */
export function PickInput({ options, value, onChange, label, max }: { options: readonly Option[]; value: string[]; onChange: (v: string[]) => void; label: string; max: number }) {
  const { t, lang } = useI18n();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const id = useId();
  const needle = q.trim().toLowerCase();
  // the search understands all three languages
  const found = options.filter((o) => !value.includes(o[0]) && (!needle || o.some((x) => x.toLowerCase().includes(needle))));
  const full = value.length >= max;

  const pick = (o: Option) => {
    if (full) return;
    onChange([...value, o[0]]);
    setQ("");
    setAt(0);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      setAt((n) => Math.max(0, Math.min(found.length - 1, n + (e.key === "ArrowDown" ? 1 : -1))));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (open && found[at]) pick(found[at]!);
    } else if (e.key === "Escape") setOpen(false);
    else if (e.key === "Backspace" && !q && value.length) onChange(value.slice(0, -1));
  };

  return (
    <div
      className="pick"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setOpen(false);
          setQ("");
        }
      }}
    >
      {value.length > 0 && (
        <div className="pick-chips">
          {value.map((v) => {
            const o = options.find((x) => x[0] === v);
            const name = o ? optionLabel(o, lang) : v;
            return (
              <button type="button" key={v} onClick={() => onChange(value.filter((x) => x !== v))} aria-label={`${name} ×`}>
                {name}
                <Icon name="x" size={12} />
              </button>
            );
          })}
        </div>
      )}
      <div className="pick-box">
        <Icon name="search" size={16} />
        <input
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-controls={id}
          value={q}
          disabled={full}
          placeholder={t("pick.search")}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setAt(0);
          }}
          onKeyDown={onKey}
        />
      </div>
      {open && !full && (
        <ul className="pick-list" id={id} role="listbox">
          {found.map((o, i) => (
            <li key={o[0]} role="option" aria-selected={i === at}>
              <button type="button" tabIndex={-1} className={i === at ? "on" : ""} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)}>
                {optionLabel(o, lang)}
              </button>
            </li>
          ))}
          {!found.length && <li className="pick-none">{t("pick.none")}</li>}
        </ul>
      )}
    </div>
  );
}
