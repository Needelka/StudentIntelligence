import { useState } from "react";
import { BrandMark } from "../components/ui";
import type { OpportunityListItem } from "../../shared/schema";

/** Brand marks (Simple Icons), served from /public/logos. */
export const Logo = ({ id, size = 24 }: { id: string; size?: number }) => <img className="x-logo" src={`/logos/${id}.svg`} width={size} height={size} alt="" draggable={false} />;

export const SKILL_LOGOS: Record<string, string[]> = {
  Python: ["python"], JavaScript: ["javascript"], TypeScript: ["typescript"], "C++": ["cplusplus"], Swift: ["swift"],
  Kotlin: ["kotlin"], "HTML & CSS": ["html5", "css"], React: ["react"], Scratch: ["scratch"], Arduino: ["arduino"], Figma: ["figma"], Chess: ["lichess"],
};

const BRANDS: [RegExp, string][] = [
  [/devpost/i, "devpost"], [/codeforces/i, "codeforces"], [/lichess/i, "lichess"], [/chess\.com/i, "chessdotcom"], [/\bnasa\b|spaceappschallenge/i, "nasa"],
  [/kaggle/i, "kaggle"], [/\bgoogle\b/i, "google"], [/github/i, "github"], [/\bieee\b/i, "ieee"], [/youtube/i, "youtube"], [/\bscratch\b/i, "scratch"],
  [/arduino/i, "arduino"], [/raspberry/i, "raspberrypi"], [/\bpython\b/i, "python"], [/duolingo/i, "duolingo"], [/khan academy/i, "khanacademy"], [/coursera/i, "coursera"],
];
/** The mark of the platform or organiser, when the event is clearly theirs. */
export function brandOf(i: OpportunityListItem): string | null {
  const o = i.opportunity;
  const hay = `${o.name} ${o.organization} ${o.officialUrl ?? ""}`;
  return BRANDS.find(([re]) => re.test(hay))?.[1] ?? null;
}

/** A square tile: the platform's mark, else the icon of the organiser's own site, else our field-neutral star. */
export function Mark({ item }: { item: OpportunityListItem }) {
  const brand = brandOf(item);
  const [failed, setFailed] = useState(false);
  const icon = !brand && !failed && item.opportunity.officialUrl ? `/api/logo/${item.opportunity.id}` : null;
  return (
    <span className={brand || icon ? "x-mark logo" : "x-mark"} aria-hidden>
      {brand ? (
        <Logo id={brand} size={30} />
      ) : icon ? (
        <img className="x-logo" src={icon} width={32} height={32} alt="" loading="lazy" draggable={false} onError={() => setFailed(true)} />
      ) : (
        <BrandMark />
      )}
    </span>
  );
}
