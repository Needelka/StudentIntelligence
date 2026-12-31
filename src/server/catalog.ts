/**
 * Link catalog: well-known recurring contests and programmes, one line each.
 * Only the name, organiser, official link and a one-line description are stored.
 * Dates, age limits and prices are NOT stored — the app says so and sends the student to the official page.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { config } from "./config";
import { ageRules } from "./rules";
import type { Field, Interest, Opportunity } from "../shared/schema";

export const TAGS: Record<Field, Interest[]> = {
  hackathon: ["tech"], coding: ["tech"], math: ["math"], science: ["science"], space: ["space", "science"], robotics: ["tech", "science"],
  chess: ["chess"], art: ["arts"], music: ["music", "arts"], film: ["arts"], writing: ["writing"], debate: ["debate", "leadership"],
  business: ["entrepreneurship"], environment: ["environment", "social_impact"], social: ["social_impact", "leadership"], languages: ["languages"], study: ["study_abroad"],
};

/* Only used to hide events from students they are clearly not meant for. */
const AUDIENCE: Record<string, Opportunity["audience"]> = {
  "Google Summer of Code": { min: 18 }, "Imagine Cup": { min: 18 }, "Chevening Scholarships": { min: 18 }, "UN Volunteers": { min: 18 },
  "Youth4Climate": { min: 18 }, "Hult Prize": { min: 18 }, "Global Student Entrepreneur Awards": { min: 18 },
  "China Scholarship Council": { min: 17 }, "MEXT Japan Scholarships": { min: 16 }, "Global Korea Scholarship": { min: 17 },
  "Türkiye Scholarships": { min: 16 }, "Stipendium Hungaricum": { min: 17 }, "DAAD Scholarship Database": { min: 17 },
  "Lester B. Pearson Scholarship": { min: 16, max: 19 }, "NYU Abu Dhabi": { min: 16 }, "El-Yurt Umidi Scholarships": { min: 17 },
  "Congressional App Challenge": { countries: ["US"] }, "The Scholastic Art and Writing Awards": { countries: ["US"] },
  "FBLA": { countries: ["US"] }, "International Junior Science Olympiad": { max: 15 },
  "International Children's Art Exhibition": { min: 4, max: 16 }, "Peace Poster Contest": { min: 11, max: 13 },
  "UPU International Letter-Writing Competition": { min: 9, max: 15 }, "The Earth Prize": { min: 13, max: 19 },
  "Adobe Certified Professional World Championship": { min: 13, max: 22 }, "FLEX Exchange Program": { min: 15, max: 18 },
};
const SCHOOL_ONLY = /olympiad|olimpiad|girls' mathematical/i;

let cache: Opportunity[] | null = null;

export function catalog(): Opportunity[] {
  const auto = ageRules();
  return listed().map((o) => {
    const r = auto[o.id];
    if (!r || r.min === undefined || (r.min === null && r.max === null) || o.eligibility.age) return o;
    const note = { en: r.quote, ru: r.quote, uz: r.quote };
    return { ...o, eligibility: { ...o.eligibility, age: { min: r.min, max: r.max, at: null, note } } } as Opportunity;
  });
}

function listed(): Opportunity[] {
  if (cache) return cache;
  const rows = JSON.parse(readFileSync(path.join(config.root, "data", "catalog.json"), "utf8")) as [Field, string, string, string, string, string, string][];
  cache = rows.map(([field, name, org, url, en, ru, uz]) => ({
    id: "c-" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60),
    name,
    organization: org,
    category: field === "hackathon" ? "hackathon" : field === "study" ? (/scholar|fellow/i.test(name + en) ? "scholarship" : "exchange") : "competition",
    field,
    tags: TAGS[field],
    format: "unknown",
    summary: { en, ru, uz },
    officialUrl: url,
    audience: AUDIENCE[name] ?? (SCHOOL_ONLY.test(name) ? { max: 19 } : undefined),
    cost: { kind: "unknown", note: { en: "See the official page.", ru: "Смотрите на официальном сайте.", uz: "Rasmiy saytga qarang." } },
    cycle: { label: "—", status: "unknown", deadline: null, deadlineText: null, milestones: [] },
    eligibility: { age: null, grades: null, countries: { mode: "none_stated" }, citizenship: { mode: "none_stated" }, checks: [] },
    requirements: [],
    documents: [],
    verification: { status: "listed", lastVerified: "2026-12-26", gaps: [], conflicts: [] },
    sources: [{ url, title: name, type: "official", used: "link" }],
  }));
  return cache;
}
