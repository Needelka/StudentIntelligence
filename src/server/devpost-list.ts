/**
 * Hackathons from a copy of the Devpost listing (data/devpost-list.json). They are shown until the live
 * feed delivers the same event, which replaces them with its own page link and logo.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { config } from "./config";
import { record } from "./sync";
import type { Opportunity } from "../shared/schema";

type Row = { name: string; where: string; prize: string | null; org: string; dates: string; end: string; themes: string; upcoming: boolean };
let cache: Opportunity[] | null = null;

export function devpostList(): Opportunity[] {
  if (cache) return cache;
  const file = path.join(config.root, "data", "devpost-list.json");
  const rows: Row[] = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
  cache = rows.flatMap((h) => {
    const online = /online/i.test(h.where) && !/\+|hybrid/i.test(h.where);
    const r = record({
      id: "dl-" + h.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60),
      name: h.name,
      org: h.org,
      url: `https://devpost.com/hackathons?search=${encodeURIComponent(h.name)}`,
      field: "hackathon",
      tags: ["tech"],
      category: "hackathon",
      format: online ? "online" : /online|hybrid/i.test(h.where) ? "hybrid" : "in_person",
      deadline: new Date(`${h.end}T23:59:00Z`),
      deadlineText: h.dates,
      status: h.upcoming ? "upcoming" : "open",
      platform: "Devpost",
      audience: { min: 13, ...(online ? {} : { place: h.where }) },
      prize: h.prize ?? undefined,
      en: `Hackathon on Devpost. ${h.where}. ${h.themes}`,
      ru: `Хакатон на Devpost. ${h.where}. ${h.themes}`,
      uz: `Devpostdagi xakaton. ${h.where}. ${h.themes}`,
    });
    return r ? [r] : [];
  });
  return cache;
}
