/**
 * Link catalog: well-known recurring contests and programmes, one line each.
 * Only the name, organiser, official link and a one-line description are stored.
 * Dates, age limits and prices are NOT stored — the app says so and sends the student to the official page.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { config } from "./config";
import type { Field, Interest, Opportunity } from "../shared/schema";

const TAGS: Record<Field, Interest[]> = {
  hackathon: ["tech"], coding: ["tech"], math: ["math"], science: ["science"], space: ["space", "science"], robotics: ["tech", "science"],
  chess: ["chess"], art: ["arts"], music: ["music", "arts"], film: ["arts"], writing: ["writing"], debate: ["debate", "leadership"],
  business: ["entrepreneurship"], environment: ["environment", "social_impact"], social: ["social_impact", "leadership"], languages: ["writing"], study: ["study_abroad"],
};

let cache: Opportunity[] | null = null;

export function catalog(): Opportunity[] {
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
