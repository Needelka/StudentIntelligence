/**
 * Live feeds: real events pulled from public APIs, refreshed every 6 hours and cached on disk.
 * Only what the feed publishes is kept. Nothing is guessed; rules are left to the organiser's page.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { config } from "./config";
import { catalog } from "./catalog";
import { broken, checkLinks } from "./links";
import { startRules } from "./rules";
import { opportunitySchema, type Field, type Interest, type Opportunity } from "../shared/schema";

const curatedLinks = () => (JSON.parse(readFileSync(config.dataFile, "utf8")).opportunities as { officialUrl: string | null }[]).flatMap((o) => (o.officialUrl ? [o.officialUrl] : []));
const cacheFile = () => path.join(path.dirname(config.dbPath), "live.json");
const EVERY = 6 * 60 * 60_000;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

type Cache = { sources: Record<string, Opportunity[]>; fails: Record<string, number>; linksAt: string; at: string };
let cache: Cache | null = null;

function load(): Cache {
  if (cache) return cache;
  try {
    if (existsSync(cacheFile())) cache = JSON.parse(readFileSync(cacheFile(), "utf8")) as Cache;
  } catch {
    /* a broken cache is simply rebuilt */
  }
  cache ??= { sources: {}, fails: {}, linksAt: "", at: "" };
  cache.fails ??= {};
  cache.linksAt ??= "";
  return cache;
}

export const liveItems = () => Object.values(load().sources).flat();
export const deadLinks = () => new Set(broken(load().fails));
export const linkReport = () => ({ checkedAt: load().linksAt || null, broken: broken(load().fails), failing: load().fails });

const json = async (url: string) => {
  const res = await fetch(url, { headers: { accept: "application/json", "user-agent": "StudentRise/1.0 (student opportunity finder)" }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json() as Promise<any>;
};

const day = (d: Date) => d.toISOString().slice(0, 10);
const stamp = (d: Date) => d.toISOString().slice(0, 19) + "+00:00";

interface Raw {
  id: string;
  name: string;
  org: string;
  url: string;
  field: Field;
  tags: Interest[];
  category: Opportunity["category"];
  format: Opportunity["format"];
  deadline: Date | null;
  deadlineText: string | null;
  status: "open" | "upcoming";
  platform: string;
  audience?: Opportunity["audience"];
  prize?: string;
  logo?: string;
  en: string;
  ru: string;
  uz: string;
}

export function record(r: Raw): Opportunity | null {
  const parsed = opportunitySchema.safeParse({
    id: r.id,
    name: r.name.slice(0, 140),
    organization: r.org || r.platform,
    category: r.category,
    field: r.field,
    tags: r.tags,
    format: r.format,
    audience: r.audience,
    summary: { en: r.en, ru: r.ru, uz: r.uz },
    officialUrl: r.url,
    prize: r.prize,
    logo: r.logo,
    cost: { kind: "unknown", note: { en: "See the event page.", ru: "Смотрите на странице события.", uz: "Tadbir sahifasiga qarang." } },
    cycle: { label: r.platform, status: r.status, deadline: r.deadline ? stamp(r.deadline) : null, deadlineText: r.deadlineText, milestones: [] },
    eligibility: { age: null, grades: null, countries: { mode: "none_stated" }, citizenship: { mode: "none_stated" }, checks: [] },
    requirements: [],
    verification: { status: "auto", lastVerified: day(new Date()), gaps: [], conflicts: [] },
    sources: [{ url: r.url, title: `${r.platform}: ${r.name}`.slice(0, 160), type: "official", used: "feed" }],
  });
  return parsed.success ? parsed.data : null;
}

/** "Nov 05 - Dec 09, 2026" or "Dec 10, 2026 - Jan 05, 2027" → the closing day. */
export function endOfPeriod(text: string): Date | null {
  const year = /(\d{4})\s*$/.exec(text)?.[1];
  const parts = text.split(" - ");
  const last = parts[parts.length - 1].replace(/,?\s*\d{4}\s*$/, "").trim();
  const d = /(\d{1,2})$/.exec(last)?.[1];
  const m = /[A-Za-z]{3}/.exec(last)?.[0] ?? /[A-Za-z]{3}/.exec(parts[0])?.[0];
  const mi = m ? MONTHS.indexOf(m.toLowerCase()) : -1;
  if (!year || !d || mi < 0) return null;
  return new Date(Date.UTC(Number(year), mi, Number(d), 23, 59));
}

/** Devpost sends the amount as HTML, e.g. `$<span data-currency-value>25,000</span>`. Zero means no money prize. */
export function prizeText(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const text = raw.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
  return /[1-9]/.test(text) && text.length <= 40 ? text : undefined;
}

async function devpost(): Promise<Opportunity[]> {
  const out: Opportunity[] = [];
  for (let page = 1; page <= 40; page++) {
    const j = await json(`https://devpost.com/api/hackathons?status[]=open&status[]=upcoming&page=${page}`);
    const rows: any[] = j?.hackathons ?? [];
    if (!rows.length) break;
    for (const h of rows) {
      if (h.invite_only || !h.url || !h.title) continue;
      const online = /online/i.test(h.displayed_location?.location ?? "");
      const themes = (h.themes ?? []).map((t: any) => t.name).slice(0, 3).join(", ");
      const where = h.displayed_location?.location || "—";
      const r = record({
        id: `devpost-${h.id}`,
        name: String(h.title).trim(),
        org: String(h.organization_name ?? "").trim(),
        url: h.url,
        field: "hackathon",
        tags: ["tech", ...(/social|health|education/i.test(themes) ? (["social_impact"] as Interest[]) : []), ...(/environment/i.test(themes) ? (["environment"] as Interest[]) : [])],
        category: "hackathon",
        format: online ? "online" : "in_person",
        deadline: endOfPeriod(String(h.submission_period_dates ?? "")),
        deadlineText: h.submission_period_dates ?? null,
        status: h.open_state === "upcoming" ? "upcoming" : "open",
        platform: "Devpost",
        audience: { min: 13, ...(online ? {} : { place: where }) },
        prize: prizeText(h.prize_amount),
        logo: typeof h.thumbnail_url === "string" && h.thumbnail_url ? h.thumbnail_url.replace(/^\/\//, "https://") : undefined,
        en: `Hackathon on Devpost. ${where}${themes ? `. Themes: ${themes}` : ""}.`,
        ru: `Хакатон на Devpost. ${where}${themes ? `. Темы: ${themes}` : ""}.`,
        uz: `Devpostdagi xakaton. ${where}${themes ? `. Mavzular: ${themes}` : ""}.`,
      });
      if (r) out.push(r);
    }
  }
  return out;
}

async function codeforces(): Promise<Opportunity[]> {
  const j = await json("https://codeforces.com/api/contest.list?gym=false");
  return (j?.result ?? [])
    .filter((c: any) => c.phase === "BEFORE" && c.startTimeSeconds)
    .slice(0, 40)
    .map((c: any) =>
      record({
        id: `codeforces-${c.id}`,
        name: c.name,
        org: "Codeforces",
        url: "https://codeforces.com/contests",
        field: "coding",
        tags: ["tech", "math"],
        category: "competition",
        format: "online",
        deadline: new Date(c.startTimeSeconds * 1000),
        deadlineText: `Starts ${day(new Date(c.startTimeSeconds * 1000))}`,
        status: "upcoming",
        platform: "Codeforces",
        en: "Online programming round. Free to join with a Codeforces account.",
        ru: "Онлайн-раунд по программированию. Бесплатно с аккаунтом Codeforces.",
        uz: "Onlayn dasturlash raundi. Codeforces akkaunti bilan bepul.",
      }),
    )
    .filter(Boolean) as Opportunity[];
}

async function ctftime(): Promise<Opportunity[]> {
  const from = Math.floor(Date.now() / 1000);
  const rows = await json(`https://ctftime.org/api/v1/events/?limit=200&start=${from}&finish=${from + 365 * 86_400}`);
  return (rows ?? [])
    .map((e: any) =>
      record({
        id: `ctf-${e.id}`,
        name: e.title,
        org: e.organizers?.[0]?.name ?? "CTFtime",
        url: e.ctftime_url || e.url,
        field: "coding",
        tags: ["tech"],
        category: "competition",
        format: e.onsite ? "in_person" : "online",
        audience: e.onsite ? { place: String(e.location ?? "") } : undefined,
        deadline: new Date(e.start),
        deadlineText: `Starts ${String(e.start).slice(0, 10)}`,
        status: "upcoming",
        platform: "CTFtime",
        en: `Cybersecurity capture-the-flag (${e.format || "CTF"}).`,
        ru: `Соревнование по кибербезопасности CTF (${e.format || "CTF"}).`,
        uz: `Kiberxavfsizlik bo‘yicha CTF musobaqasi (${e.format || "CTF"}).`,
      }),
    )
    .filter(Boolean) as Opportunity[];
}

async function lichess(): Promise<Opportunity[]> {
  const j = await json("https://lichess.org/api/tournament");
  const big = new Set(["weekly", "weekend", "monthly", "shield", "marathon", "yearly", "unique"]);
  return (j?.created ?? [])
    .filter((t: any) => big.has(t.schedule?.freq) && t.startsAt)
    .slice(0, 40)
    .map((t: any) => {
      const start = new Date(t.startsAt);
      return record({
        id: `lichess-${String(t.id).toLowerCase()}`,
        name: `${t.fullName} · ${day(start)}`,
        org: "Lichess",
        url: `https://lichess.org/tournament/${t.id}`,
        field: "chess",
        tags: ["chess"],
        category: "competition",
        format: "online",
        deadline: start,
        deadlineText: `Starts ${day(start)}`,
        status: "upcoming",
        platform: "Lichess",
        en: "Free online chess arena. Join with a Lichess account.",
        ru: "Бесплатный онлайн-турнир по шахматам. Нужен аккаунт Lichess.",
        uz: "Bepul onlayn shaxmat turniri. Lichess akkaunti kerak.",
      });
    })
    .filter(Boolean) as Opportunity[];
}

/** Once a day: every official link, curated records included. */
async function dailyLinks(c: Cache) {
  if (c.linksAt && Date.now() - Date.parse(c.linksAt) < 23 * 60 * 60_000) return;
  const urls = [...catalog().map((o) => o.officialUrl!), ...curatedLinks()];
  c.fails = await checkLinks(urls, c.fails);
  c.linksAt = new Date().toISOString();
  const bad = broken(c.fails);
  if (bad.length) console.warn(`[links] needs manual review (${bad.length}):\n  ${bad.join("\n  ")}`);
}

export async function syncNow() {
  const c = load();
  for (const [name, fn] of Object.entries({ devpost, codeforces, ctftime, lichess })) {
    try {
      const items = await fn();
      if (items.length) c.sources[name] = items; // an empty or failed answer keeps the last good copy
      console.log(`[sync] ${name}: ${items.length}`);
    } catch (e) {
      console.warn(`[sync] ${name} failed: ${(e as Error).message}`);
    }
  }
  await dailyLinks(c);
  c.at = new Date().toISOString();
  try {
    writeFileSync(cacheFile(), JSON.stringify(c));
  } catch {
    /* read-only disk: keep it in memory */
  }
}

export function startSync() {
  if (process.env.SYNC === "0") return;
  void syncNow();
  // ages are checked on catalogue pages and on each hackathon's rules page
  startRules(() => [...catalog(), ...liveItems().filter((o) => o.id.startsWith("devpost-")).map((o) => ({ id: o.id, name: o.name, officialUrl: `${o.officialUrl!.replace(/\/?$/, "/")}rules` }))]);
  setInterval(() => void syncNow(), EVERY).unref();
}
