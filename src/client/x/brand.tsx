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

/** A square tile: the platform's mark, or the organiser's initials. */
export function Mark({ item }: { item: OpportunityListItem }) {
  const brand = brandOf(item);
  const words = item.opportunity.organization.replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/).filter(Boolean);
  const initials = (words.length > 1 ? words[0]![0]! + words[1]![0]! : (words[0] ?? "?").slice(0, 2)).toUpperCase();
  return (
    <span className={brand ? "x-mark logo" : "x-mark"} aria-hidden>
      {brand ? <Logo id={brand} size={30} /> : initials}
    </span>
  );
}
