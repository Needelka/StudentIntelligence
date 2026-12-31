import { getOpportunity } from "./opportunities";

type Icon = { type: string; body: Buffer };
const cache = new Map<string, Promise<Icon | null>>();

async function fetchIcon(url: string): Promise<Icon | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/") || type.includes("svg")) return null;
    const body = Buffer.from(await res.arrayBuffer());
    return body.length && body.length < 1_500_000 ? { type, body } : null;
  } catch {
    return null;
  }
}

/** Favicon of the event's official site, via public icon services. */
export async function logoFor(oppId: string): Promise<Icon | null> {
  const opp = getOpportunity(oppId);
  if (opp?.logo?.startsWith("https://")) {
    let own = cache.get(opp.logo);
    if (!own) cache.set(opp.logo, (own = fetchIcon(opp.logo)));
    const icon = await own;
    if (icon) return icon;
    cache.delete(opp.logo);
  }
  // an entry from the copied listing has no site of its own, so no site icon to borrow
  if (oppId.startsWith("dl-")) return null;
  const url = opp?.officialUrl;
  if (!url) return null;
  const host = new URL(url).hostname;
  let hit = cache.get(host);
  if (!hit) {
    hit = fetchIcon(`https://${host}/apple-touch-icon.png`).then((i) => i ?? fetchIcon(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`)).then((i) => i ?? fetchIcon(`https://icons.duckduckgo.com/ip3/${encodeURIComponent(host)}.ico`));
    cache.set(host, hit);
    void hit.then((i) => i ?? setTimeout(() => cache.delete(host), 600_000).unref());
  }
  return hit;
}
