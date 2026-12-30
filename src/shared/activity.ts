/**
 * What the student actually does in an event. Set per record: a subject ("science") says nothing about the format,
 * since one subject holds olympiads, research fairs and video contests. Unknown stays unknown.
 */
export const ACTIVITIES = ["olympiad", "research", "video", "project", "pitch", "hackathon", "essay", "application", "debate", "art", "music", "robots", "game", "coding", "platform"] as const;
export type Activity = (typeof ACTIVITIES)[number];

const BY_NAME: Record<Activity, string[]> = {
  olympiad: ["International Mathematical Olympiad (IMO)", "European Girls' Mathematical Olympiad", "Math Kangaroo", "American Mathematics Competitions (AMC)", "Tournament of the Towns", "Purple Comet! Math Meet", "Iranian Geometry Olympiad", "International Physics Olympiad", "International Chemistry Olympiad", "International Biology Olympiad", "International Junior Science Olympiad", "International Brain Bee", "International Economics Olympiad", "International Geography Olympiad", "International Earth Science Olympiad", "International History Olympiad", "International Olympiad on Astronomy and Astrophysics", "International Astronomy and Astrophysics Competition", "International Olympiad in Informatics", "International Olympiad in Artificial Intelligence", "International Linguistics Olympiad", "Green Olympiad", "Bebras Challenge"],
  research: ["Regeneron ISEF", "International Conference of Young Scientists", "International Young Physicists' Tournament", "Stockholm Junior Water Prize", "Research Science Institute"],
  video: ["Breakthrough Junior Challenge (video)", "Plural+ Youth Video Festival", "My Rode Reel", "All American High School Film Festival", "BFI Future Film Festival"],
  project: ["International Mathematical Modeling Challenge", "HiMCM Modeling Contest", "iGEM", "NASA Human Exploration Rover Challenge", "CanSat Competition", "NSS Space Settlement Contest", "European Astro Pi Challenge", "Congressional App Challenge", "Technovation Girls", "Conrad Challenge", "The Earth Prize", "Zayed Sustainability Prize (High Schools)"],
  pitch: ["Diamond Challenge", "Blue Ocean Entrepreneurship Competition", "Hult Prize", "JA Company Programme", "Global Student Entrepreneur Awards"],
  hackathon: ["NASA Space Apps Challenge", "Devpost Hackathons", "Major League Hacking Events", "Hack Club Events", "Global Game Jam", "Ludum Dare", "itch.io Game Jams", "Devfolio Hackathons", "DoraHacks"],
  essay: ["The Queen's Commonwealth Essay Competition", "John Locke Essay Competition", "UPU International Letter-Writing Competition", "Goi Peace Essay Contest", "Immerse Education Essay Competition", "Harvard Crimson Global Essay Competition", "International Philosophy Olympiad"],
  application: ["FLEX Exchange Program", "Yale Young Global Scholars", "UWC Scholarships", "El-Yurt Umidi Scholarships", "Chevening Scholarships", "MEXT Japan Scholarships", "Global Korea Scholarship", "Türkiye Scholarships", "Stipendium Hungaricum", "China Scholarship Council", "Lester B. Pearson Scholarship", "KAUST Gifted Student Program", "NYU Abu Dhabi"],
  debate: ["World Schools Debating Championships", "The Harvard Model UN", "THIMUN The Hague", "International Public Speaking Competition", "Junior Speaker and Youth Parliament"],
  art: ["International Children's Art Exhibition", "Toyota Dream Car Art Contest", "Doodle for Google", "Peace Poster Contest", "Celebrating Art Contest", "ArtStation Challenges", "Young Architects Competitions", "iF Design Student Award", "World Press Photo", "Sony World Photography Awards", "Wiki Loves Monuments"],
  music: ["Eurovision Young Musicians", "International Chopin Competition for Young Pianists", "John Lennon Songwriting Contest", "International Songwriting Competition"],
  robots: ["FIRST LEGO League", "FIRST Tech Challenge", "FIRST Robotics Competition", "FIRST Global Challenge", "World Robot Olympiad", "VEX Robotics Competition", "RoboCupJunior", "MATE ROV Competition"],
  game: ["Lichess Tournaments", "Chess.com Tournaments", "World Youth Chess Championships", "World Schools Chess Championships", "Asian Chess Federation Events"],
  coding: ["Codeforces Rounds", "AtCoder Contests", "LeetCode Contests", "USA Computing Olympiad (USACO)", "Kaggle Competitions", "picoCTF"],
  platform: ["Project Euler", "Zooniverse", "Khan Academy", "Coursera Financial Aid", "EducationUSA Advising", "DAAD Scholarship Database", "Scratch Studios", "MuseScore Community", "BandLab", "Behance"],
};
const BY_ID: Record<string, Activity> = {
  "yygs-2027": "application", "diamond-challenge-2027": "pitch", "conrad-challenge-2027": "project", "technovation-girls-2027": "project",
  "flex-uzbekistan": "application", "uwc-uzbekistan": "application", "nasa-space-apps": "hackathon", "breakthrough-junior-challenge": "video",
  "rise-global-winners": "application", "uzspace-hackathon-2026": "hackathon", "cosmo-hacks-2026": "hackathon",
};
const names = new Map<string, Activity>(ACTIVITIES.flatMap((a) => BY_NAME[a].map((n) => [n, a] as const)));

export function activityOf(o: { id: string; name: string }): Activity | null {
  if (o.id.startsWith("lichess-")) return "game";
  if (o.id.startsWith("codeforces-") || o.id.startsWith("ctf-")) return "coding";
  if (o.id.startsWith("devpost-")) return "hackathon";
  return BY_ID[o.id] ?? names.get(o.name) ?? null;
}

/** Tournaments that repeat every few days: listed apart so they do not bury real deadlines. */
export const isRegular = (o: { id: string }) => o.id.startsWith("lichess-") || o.id.startsWith("codeforces-");
