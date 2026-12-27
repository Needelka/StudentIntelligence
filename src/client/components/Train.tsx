import { useState, type CSSProperties } from "react";
import type { Field } from "../../shared/schema";
import { useI18n } from "../i18n";
import { cx } from "../lib";
import { FieldGlyph } from "./FieldGlyph";
import { Icon } from "./ui";

/** Categories going round in an endless loop. It only stops when the student presses pause. */
export function Train({ fields, counts, active, onPick }: { fields: Field[]; counts: Partial<Record<Field, number>>; active: string; onPick: (f: string) => void }) {
  const { t } = useI18n();
  const [paused, setPaused] = useState(false);
  if (!fields.length) return null;
  // one or two categories going round would just repeat themselves, so they stand still
  if (fields.length < 3)
    return (
      <div className="sr-few" role="group" aria-label={t("sr.fields")}>
        {fields.map((f) => (
          <button key={f} type="button" className={cx("sr-field", active === f && "on")} aria-pressed={active === f} onClick={() => onPick(active === f ? "" : f)}>
            <FieldGlyph field={f} size={24} />
            <b>{t(`field.${f}`)}</b>
            <small>{counts[f]}</small>
          </button>
        ))}
      </div>
    );
  // one half has to be wider than any screen, otherwise a hole shows before the loop comes round
  const half = Array.from({ length: Math.ceil(18 / fields.length) }, () => fields).flat();
  return (
    <div className="sr-train-wrap">
      <div className={cx("sr-train", paused && "paused")} role="group" aria-label={t("sr.fields")}>
        <div style={{ "--loop": `${half.length * 3.2}s` } as CSSProperties}>
          {[0, 1].map((h) => (
            <span key={h}>
              {half.map((f, i) => {
                const copy = h === 1 || i >= fields.length;
                return (
                  <button key={i} type="button" className={cx("sr-field", active === f && "on")} aria-pressed={active === f} aria-hidden={copy || undefined} tabIndex={copy ? -1 : 0} onClick={() => onPick(active === f ? "" : f)}>
                    <FieldGlyph field={f} size={24} />
                    <b>{t(`field.${f}`)}</b>
                    <small>{counts[f]}</small>
                  </button>
                );
              })}
            </span>
          ))}
        </div>
      </div>
      <button type="button" className="sr-pause" aria-pressed={paused} onClick={() => setPaused(!paused)}>
        <Icon name={paused ? "play" : "pause"} size={14} />
        {t(paused ? "sr.play" : "sr.pause")}
      </button>
    </div>
  );
}
