import type { Field, Interest, OpportunityListItem } from "../../shared/schema";

/** 3D pictures (Fluent Emoji, MIT) and brand marks (Simple Icons), all served from /public. */
export const FIELD_ART: Record<Field, string> = {
  hackathon: "26a1", coding: "1f4bb", math: "1f9ee", science: "1f52c", space: "1f680", robotics: "1f916",
  chess: "265f-fe0f", art: "1f3a8", music: "1f3b5", film: "1f3ac", writing: "1f4dd", debate: "1f3a4",
  business: "1f4bc", environment: "1f331", social: "1f91d", languages: "1f30d", study: "1f393",
};
export const INTEREST_ART: Record<Interest, string> = {
  tech: "1f4bb", space: "1f680", science: "1f52c", math: "1f9ee", entrepreneurship: "1f4bc", leadership: "1f451",
  social_impact: "1f91d", writing: "1f4dd", arts: "1f3a8", study_abroad: "1f393", chess: "265f-fe0f",
  music: "1f3b5", environment: "1f331", debate: "1f3a4", languages: "1f30d",
};
export const FLAGS: Record<string, string> = { UZ: "1f1fa-1f1ff", KZ: "1f1f0-1f1ff", KG: "1f1f0-1f1ec", TJ: "1f1f9-1f1ef", TM: "1f1f9-1f1f2" };

export const Art = ({ id, size = 64 }: { id: string; size?: number }) => <img className="x-art" src={`/art/${id}.webp`} width={size} height={size} alt="" loading="lazy" draggable={false} />;
export const Logo = ({ id, size = 24 }: { id: string; size?: number }) => <img className="x-logo" src={`/logos/${id}.svg`} width={size} height={size} alt="" draggable={false} />;

export const SKILL_LOGOS: Record<string, string[]> = {
  Python: ["python"], JavaScript: ["javascript"], TypeScript: ["typescript"], "C++": ["cplusplus"], Java: ["openjdk"], Swift: ["swift"],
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
