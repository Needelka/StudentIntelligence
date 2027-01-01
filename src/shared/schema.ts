import { findOption, LANGUAGE_OPTIONS, SKILL_OPTIONS, type Option } from "./options";
import { z } from "zod";

/* ───────────────────────── shared vocabulary ───────────────────────── */

export const INTERESTS = [
  "tech",
  "space",
  "science",
  "math",
  "entrepreneurship",
  "leadership",
  "social_impact",
  "writing",
  "arts",
  "study_abroad",
  "chess",
  "music",
  "environment",
  "debate",
  "languages",
] as const;
export type Interest = (typeof INTERESTS)[number];

export const CATEGORIES = [
  "competition",
  "hackathon",
  "scholarship",
  "grant",
  "exchange",
  "summer_school",
  "research",
  "leadership",
] as const;
export type Category = (typeof CATEGORIES)[number];

/** What an opportunity is about. Drives the Explore filter. */
export const FIELDS = ["hackathon", "coding", "math", "science", "space", "robotics", "chess", "art", "music", "film", "writing", "debate", "business", "environment", "social", "languages", "study"] as const;
export type Field = (typeof FIELDS)[number];

export const ACHIEVEMENT_KINDS = [
  "project",
  "competition",
  "award",
  "certificate",
  "activity",
  "research",
] as const;
export type AchievementKind = (typeof ACHIEVEMENT_KINDS)[number];

export const APPLICATION_STATUSES = [
  "planning",
  "preparing",
  "submitted",
  "interview",
  "accepted",
  "rejected",
  "withdrawn",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export type Lang = "en" | "ru" | "uz";

/* ───────────────────────── opportunity records ───────────────────────── */

const localized = z.object({ en: z.string(), ru: z.string(), uz: z.string().optional() });
export type Localized = z.infer<typeof localized>;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const isoDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/);

const ageRule = z.object({
  min: z.number().int().optional(),
  max: z.number().int().optional(),
  /** date the age is measured on; "deadline"; or null when the source does not say */
  at: z.union([isoDate, z.literal("deadline"), z.null()]).optional(),
  minAt: isoDate.optional(),
  maxAt: isoDate.optional(),
  /** birth dates the source accepts, when it publishes dates instead of ages */
  bornFrom: isoDate.optional(),
  bornTo: isoDate.optional(),
  note: localized.optional(),
});

const gradeRule = z.object({
  min: z.number().int(),
  max: z.number().int(),
  note: localized.optional(),
});

const placeRule = z.object({
  /** any = source says every country; list = only listed; none_stated = no restriction published */
  mode: z.enum(["any", "list", "none_stated"]),
  list: z.array(z.string().length(2)).optional(),
  note: localized.optional(),
});

export const opportunitySchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  organization: z.string(),
  category: z.enum(CATEGORIES),
  field: z.enum(FIELDS).optional(),
  /** Widely known limits, used only to keep unsuitable events out of "For you". Not an eligibility check. */
  audience: z.object({ min: z.number().int().optional(), max: z.number().int().optional(), countries: z.array(z.string()).optional(), place: z.string().optional() }).optional(),
  tags: z.array(z.enum(INTERESTS)),
  format: z.enum(["online", "in_person", "hybrid", "unknown"]),
  summary: localized,
  officialUrl: z.string().url().nullable(),
  /** set when the official link stopped opening: the record is not recommended until someone reviews it */
  linkDown: z.boolean().optional(),
  /** how many people may enter together, as the organiser publishes it; absent when not read */
  team: z.object({ min: z.number().int().min(1), max: z.number().int().min(1) }).optional(),
  /** prize as published by the organiser or its platform; absent when not published */
  prize: z.string().max(80).optional(),
  /** when, where and prize as read from the source named here; shown on the event card itself */
  /** the event's own picture, as published by the feed it came from */
  logo: z.string().url().optional(),
  info: z.object({ when: localized.optional(), where: localized.optional(), prize: localized.optional(), source: z.string().url().optional(), checked: isoDate }).optional(),
  cost: z.object({
    kind: z.enum(["free", "paid", "paid_with_aid", "unknown"]),
    note: localized,
  }),
  cycle: z.object({
    label: z.string(),
    labelText: localized.optional(),
    deadlineTextL: localized.optional(),
    status: z.enum(["open", "closed", "upcoming", "unknown"]),
    deadline: isoDateTime.nullable(),
    deadlineText: z.string().nullable(),
    eventStart: isoDate.optional(),
    eventEnd: isoDate.optional(),
    milestones: z.array(z.object({ label: localized, date: isoDateTime })),
    note: localized.optional(),
  }),
  eligibility: z.object({
    age: ageRule.nullable(),
    grades: gradeRule.nullable(),
    /** school leaving years the source accepts (school systems differ, so this beats a US grade number) */
    graduationYears: z.array(z.number().int()).optional(),
    countries: placeRule,
    citizenship: placeRule,
    checks: z.array(z.object({ id: z.string(), text: localized })),
  }),
  requirements: z.array(localized),
  documents: z.array(localized).default([]),
  verification: z.object({
    /** listed: official link only, dates/rules not read yet. auto: imported from the organising platform's feed. */
    status: z.enum(["verified", "partial", "unverified", "listed", "auto"]),
    lastVerified: isoDate,
    gaps: z.array(localized),
    conflicts: z.array(localized),
  }),
  sources: z.array(
    z.object({
      url: z.string().url(),
      title: z.string(),
      type: z.enum(["official", "third_party"]),
      used: z.string(),
    }),
  ),
});
export type Opportunity = z.infer<typeof opportunitySchema>;

export const opportunityFileSchema = z.object({
  _meta: z.any().optional(),
  opportunities: z.array(opportunitySchema),
});

/* ───────────────────────── eligibility results ───────────────────────── */

export type CriterionStatus = "met" | "not_met" | "unknown" | "confirm";
export interface Criterion {
  id: string;
  /** not_published: the source states no rule; not_required: the source says there is no limit */
  basis?: "not_published" | "not_required";
  label: string;
  status: CriterionStatus;
  detail: string;
}
export type Verdict = "meets_published" | "not_eligible" | "cannot_verify";
export type Availability = "open" | "closed" | "upcoming" | "unknown";

export interface EligibilityResult {
  verdict: Verdict;
  availability: Availability;
  criteria: Criterion[];
  /** requirements the student must confirm themselves */
  confirm: string[];
  /** why the verdict is capped, e.g. unofficial source */
  caveats: string[];
}

/* ───────────────────────── profile & records ───────────────────────── */

/** A value from a fixed list, in any of the three languages; stored as its English id. */
const fromList = (list: readonly Option[]) =>
  z.string().trim().max(60).transform((v, ctx) => {
    const id = findOption(list, v);
    if (id) return id;
    ctx.addIssue({ code: "custom", message: `"${v}" is not on the list` });
    return z.NEVER;
  });

export const profileInputSchema = z.object({
  displayName: z.string().trim().min(1).max(60),
  birthDate: isoDate.nullable().optional(),
  country: z.string().length(2).nullable().optional(),
  citizenship: z.string().length(2).nullable().optional(),
  grade: z.number().int().min(1).max(12).nullable().optional(),
  gender: z.enum(["female", "male", "unspecified"]).nullable().optional(),
  ielts: z.number().min(0).max(9).multipleOf(0.5).nullable().optional(),
  sat: z.number().int().min(400).max(1600).nullable().optional(),
  graduationYear: z.number().int().min(2025).max(2045).nullable().optional(),
  languages: z.array(fromList(LANGUAGE_OPTIONS)).max(10).optional(),
  interests: z.array(z.enum(INTERESTS)).max(14).optional(),
  skills: z.array(fromList(SKILL_OPTIONS)).max(30).optional(),
  goals: z.string().trim().max(800).optional(),
  currentProjects: z.string().trim().max(800).optional(),
  onboarded: z.boolean().optional(),
});
export type ProfileInput = z.infer<typeof profileInputSchema>;

export interface Profile {
  gender?: string | null;
  ielts?: number | null;
  sat?: number | null;
  /** Google account photo, when the student signed in with Google */
  picture?: string | null;
  id: string;
  displayName: string;
  birthDate: string | null;
  country: string | null;
  citizenship: string | null;
  grade: number | null;
  graduationYear: number | null;
  languages: string[];
  interests: Interest[];
  skills: string[];
  goals: string;
  currentProjects: string;
  onboarded: boolean;
  isDemo: boolean;
  /** null for guests and the demo student */
  email: string | null;
  createdAt: string;
}

export const achievementInputSchema = z.object({
  kind: z.enum(ACHIEVEMENT_KINDS),
  title: z.string().trim().min(1).max(120),
  organization: z.string().trim().max(120).optional().default(""),
  date: isoDate.nullable().optional(),
  description: z.string().trim().max(1000).optional().default(""),
  evidenceUrl: z.string().url().max(300).nullable().optional(),
  skills: z.array(fromList(SKILL_OPTIONS)).max(12).optional().default([]),
  tags: z.array(z.enum(INTERESTS)).max(6).optional().default([]),
});
export type AchievementInput = z.infer<typeof achievementInputSchema>;
export interface Achievement extends Omit<AchievementInput, "date" | "evidenceUrl"> {
  id: number;
  date: string | null;
  evidenceUrl: string | null;
  createdAt: string;
}

export const goalInputSchema = z.object({
  title: z.string().trim().min(1).max(160),
  targetDate: isoDate.nullable().optional(),
});
export interface Goal {
  id: number;
  title: string;
  targetDate: string | null;
  done: boolean;
  createdAt: string;
}

export interface TaskItem {
  id: number;
  title: string;
  due: string | null;
  done: boolean;
  /** prep = getting ready (general advice); apply = the application itself */
  kind?: "prep" | "apply";
  /** week of the preparation outline (0–3), for prep tasks */
  stage?: number | null;
  /** how to do it, when the mentor wrote this step */
  how?: string | null;
  ai?: boolean;
}
export interface DocItem {
  id: number;
  name: string;
  have: boolean;
}
export interface ApplicationRecord {
  id: number;
  opportunityId: string;
  status: ApplicationStatus;
  deadline: string | null;
  notes: string;
  createdAt: string;
  planUpdated?: string | null;
  tasks: TaskItem[];
  docs: DocItem[];
}

export const applicationPatchSchema = z.object({
  status: z.enum(APPLICATION_STATUSES).optional(),
  deadline: isoDate.nullable().optional(),
  notes: z.string().max(2000).optional(),
});

export interface Essay {
  id: number;
  title: string;
  prompt: string;
  opportunityId: string | null;
  content: string;
  updatedAt: string;
  createdAt: string;
  versionCount: number;
}
export interface EssayVersion {
  id: number;
  essayId: number;
  content: string;
  note: string;
  createdAt: string;
  feedback: EssayFeedback | null;
}

export const essayFeedbackSchema = z.object({
  summary: z.string(),
  dimensions: z.array(
    z.object({
      id: z.enum(["structure", "clarity", "voice", "language"]),
      assessment: z.string(),
      strengths: z.array(z.string()).max(4),
      suggestions: z
        .array(z.object({ quote: z.string().nullable(), advice: z.string() }))
        .max(5),
    }),
  ),
  grammar: z
    .array(z.object({ original: z.string(), suggestion: z.string(), reason: z.string() }))
    .max(12),
  questions: z.array(z.string()).max(5),
});
export type EssayFeedback = z.infer<typeof essayFeedbackSchema>;

/* ───────────────────────── next move ───────────────────────── */

export interface NextMoveItem {
  opportunityId: string;
  /** concrete action the student can take now */
  action: { kind: "apply" | "prepare" | "watch" | "register" | "review"; label: string };
  /** facts only, each one traceable to the opportunity record or profile */
  whyMatches: string[];
  requirements: string[];
  deadline: string | null;
  deadlineText: string | null;
  sourceUrl: string | null;
  verificationStatus: Opportunity["verification"]["status"];
  verdict: Verdict;
  score: number;
  /** AI-written framing; absent when AI is not configured or failed */
  aiNote: { whyItMatters: string; firstStep: string } | null;
}
export interface NextMoveResponse {
  generatedAt: string;
  items: NextMoveItem[];
  watch: { opportunityId: string; reason: string }[];
  ai: { configured: boolean; used: boolean; error: string | null };
  profileGaps: string[];
}

/* ───────────────────────── advisor ───────────────────────── */

export interface ChatMessage {
  id: number;
  role: "user" | "assistant";
  content: string;
  /** opportunity ids the assistant surfaced via tools (rendered from the database, not model text) */
  opportunityIds: string[];
  /** profile facts the assistant saved this turn */
  profileUpdates: string[];
  createdAt: string;
}

export interface SystemStatus {
  ai: { configured: boolean; model: string | null; provider: "anthropic" | "groq" };
  opportunityCount: number;
  dataVerifiedOn: string;
  now: string;
}

/* ───────────────────────── list/detail views ───────────────────────── */

export interface OpportunityListItem {
  /** matches the profile's interests, age and country as far as is known */
  fits: boolean;
  opportunity: Opportunity;
  eligibility: EligibilityResult;
  matchScore: number;
  saved: boolean;
  applicationId: number | null;
  daysLeft: number | null;
}

export interface GrowthInsights {
  skills: { skill: string; count: number; sources: string[]; selfReportedOnly: boolean }[];
  byKind: Record<AchievementKind, number>;
  interestCoverage: { interest: Interest; count: number }[];
  gaps: { id: string; text: string }[];
}

/** Anonymous first-screen check: published age, grade and country rules only. */
export interface LockLine {
  id: string;
  name: string;
  url: string;
  deadline: string | null;
  closed: boolean;
  why: string | null;
}
export interface LockCheck {
  total: number;
  pass: number;
  unpublished: number;
  locked: number;
  passList: LockLine[];
  unclearList: LockLine[];
  lockedList: LockLine[];}

/** What the student thought of a suggestion; used to reorder the next ones. */
export const REASONS = ["interesting", "level", "prize", "hard", "boring", "dates", "far"] as const;
export type Reason = (typeof REASONS)[number];
export const feedbackSchema = z.object({ good: z.boolean(), reasons: z.array(z.enum(REASONS)).max(REASONS.length).default([]) });
export interface Feedback {
  opportunityId: string;
  good: boolean;
  reasons: Reason[];
}
