import { readFileSync } from "node:fs";
import { config } from "./config";
import { opportunityFileSchema, type Opportunity } from "../shared/schema";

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

export const allOpportunities = () => loadOpportunities().items;
export const getOpportunity = (id: string) => allOpportunities().find((o) => o.id === id) ?? null;
