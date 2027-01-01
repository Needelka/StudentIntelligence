import { readFileSync } from "node:fs";
import path from "node:path";
import { config } from "./config";
import { opportunityFileSchema, type Field, type Opportunity } from "../shared/schema";
import { catalog } from "./catalog";
import { liveItems, deadLinks } from "./sync";
import { devpostList } from "./devpost-list";
import { ageRules } from "./rules";

let cache: { items: Opportunity[]; verifiedOn: string } | null = null;

function addUz(node: unknown, uz: Record<string, string>): void {
  if (!node || typeof node !== "object") return;
  const o = node as Record<string, unknown>;
  if (typeof o.en === "string" && typeof o.ru === "string") {
    const hit = uz[o.en];
    if (hit) o.uz = hit;
    return;
  }
  for (const v of Object.values(o)) addUz(v, uz);
}

/** Loads and validates the curated dataset. Fails loudly: bad data must never reach students. */
export function loadOpportunities() {
  if (cache) return cache;
  const raw = JSON.parse(readFileSync(config.dataFile, "utf8"));
  // Uzbek texts live in a side file keyed by the English string; anything missing falls back to English.
  const uz: Record<string, string> = JSON.parse(readFileSync(config.dataFile.replace(/\.json$/, ".uz.json"), "utf8"));
  addUz(raw, uz);
  const parsed = opportunityFileSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .slice(0, 8)
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`data/opportunities.json failed validation:\n${issues}`);
  }
  const ids = new Set<string>();
  for (const o of parsed.data.opportunities) {
    if (ids.has(o.id)) throw new Error(`Duplicate opportunity id: ${o.id}`);
    ids.add(o.id);
    // Trust rule: a record with a non-official-only source set can never be "verified".
    const hasOfficial = o.sources.some((s) => s.type === "official");
    if (o.verification.status !== "unverified" && !hasOfficial) {
      throw new Error(`${o.id}: verification "${o.verification.status}" requires at least one official source`);
    }
  }
  cache = {
    items: parsed.data.opportunities,
    verifiedOn: String(raw?._meta?.verifiedOn ?? ""),
  };
  return cache;
}

const fieldOf = (o: Opportunity): Field =>
  o.category === "hackathon" ? "hackathon"
  : o.category === "exchange" || o.category === "scholarship" || o.category === "summer_school" ? "study"
  : o.tags.includes("space") ? "space"
  : o.tags.includes("entrepreneurship") ? "business"
  : o.tags.includes("writing") ? "writing"
  : o.tags.includes("tech") ? "coding"
  : o.tags.includes("science") ? "science"
  : "social";

const nameKey = (s: string) => s.toLowerCase().replace(/\b20\d\d\b|\(.*?\)|[^a-zа-я0-9]+/g, "");

type Fact = NonNullable<Opportunity["info"]> & { eventStart?: string; eventEnd?: string; deadline?: string; deadlineText?: string; format?: Opportunity["format"] };
let facts: Record<string, Fact> | null = null;

/** data/facts.json: dates, places and prizes read by hand, keyed by record id or (for the link catalogue) by name. */
function withFacts(o: Opportunity): Opportunity {
  facts ??= JSON.parse(readFileSync(path.join(config.root, "data", "facts.json"), "utf8")) as Record<string, Fact>;
  const f = facts[o.id] ?? facts[o.name];
  if (!f) return o;
  const { eventStart, eventEnd, deadline, deadlineText, format, ...info } = f;
  const listed = o.verification.status === "listed";
  return {
    ...o,
    info,
    format: listed && format ? format : o.format,
    cycle: listed ? { ...o.cycle, eventStart, eventEnd, deadline: deadline ?? o.cycle.deadline, deadlineText: deadlineText ?? o.cycle.deadlineText, status: deadline ? "open" : o.cycle.status } : o.cycle,
  };
}

/** Hand-checked records first, then the link catalog, then the live feeds. Duplicates by name are dropped. */
export function allOpportunities(): Opportunity[] {
  const seen = new Map<string, number>();
  const out: Opportunity[] = [];
  const down = deadLinks();
  const curated = loadOpportunities().items.map((o) => (o.field ? o : { ...o, field: fieldOf(o) }));
  const extra = process.env.CATALOG === "0" ? [] : [...catalog().filter((o) => !down.has(o.officialUrl!)), ...liveItems(), ...devpostList()];
  const ages = ageRules();
  for (const o of [...curated, ...extra]) {
    const k = nameKey(o.name) || o.id;
    const site = /\/\/([a-z0-9-]+)\.devpost\.com/i.exec(o.officialUrl ?? "")?.[1];
    const keys = [k, o.id, ...(site ? [`site:${site}`] : [])];
    const first = keys.map((x) => seen.get(x)).find((x) => x !== undefined);
    if (first !== undefined) {
      // the hand-checked record stays; it only borrows the event's own picture
      if (o.logo && !out[first]!.logo) out[first] = { ...out[first]!, logo: o.logo };
      continue;
    }
    for (const x of keys) seen.set(x, out.length);
    let item = withFacts(o);
    const rule = o.id.startsWith("devpost-") ? ages[o.id] : undefined;
    if (rule && (rule.min !== null || rule.max !== null)) {
      const note = { en: rule.quote, ru: rule.quote, uz: rule.quote };
      item = { ...item, eligibility: { ...item.eligibility, age: { min: rule.min, max: rule.max, at: null, note } } } as Opportunity;
    }
    const team = ages[o.id]?.team;
    if (team && !item.team) item = { ...item, team };
    out.push(o.officialUrl && down.has(o.officialUrl) ? { ...item, linkDown: true } : item);
  }
  return out;
}
export const getOpportunity = (id: string) => allOpportunities().find((o) => o.id === id) ?? null;
