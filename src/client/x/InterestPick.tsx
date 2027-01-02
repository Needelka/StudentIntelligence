import { INTERESTS, type Interest, type Lang } from "../../shared/schema";
import { interestLabel } from "../../shared/labels";

/** A plain list of words: quick to scan, nothing to decode. */
export function InterestPick({ value, onChange, lang }: { value: Interest[]; onChange: (v: Interest[]) => void; lang: Lang }) {
  return (
    <div className="f-tiles wrap">
      {INTERESTS.map((k) => {
        const on = value.includes(k);
        return (
          <button key={k} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((y) => y !== k) : value.length < 10 ? [...value, k] : value)}>
            {interestLabel(k, lang)}
          </button>
        );
      })}
    </div>
  );
}
