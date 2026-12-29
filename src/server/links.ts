/**
 * Daily link check. A link is broken when the site says so (404/410), shows a "not found" page with code 200,
 * or sends a deep link to the home page. One bad answer is not proof: a record is hidden after FAILS in a row.
 */
export const FAILS = 3;

const NOT_FOUND = /page (was )?not found|404 (error|not found)|error 404|^\s*404\b|страница не найдена|sahifa topilmadi/i;

export function judge(url: string, status: number, finalUrl: string, html: string): "ok" | "bad" | "unknown" {
  if (status === 404 || status === 410) return "bad";
  // bot walls and server hiccups say nothing about the page
  if (status >= 400) return "unknown";
  const title = /<title[^>]*>([\s\S]{0,300}?)<\/title>/i.exec(html)?.[1] ?? "";
  const heading = /<h1[^>]*>([\s\S]{0,300}?)<\/h1>/i.exec(html)?.[1]?.replace(/<[^>]*>/g, " ") ?? "";
  if (NOT_FOUND.test(title.trim()) || NOT_FOUND.test(heading.trim())) return "bad";
  try {
    const from = new URL(url);
    const to = new URL(finalUrl || url);
    if (from.pathname.length > 1 && to.pathname === "/" && !to.search) return "bad";
  } catch {
    return "unknown";
  }
  return "ok";
}

export async function probe(url: string): Promise<"ok" | "bad" | "unknown"> {
  try {
    const res = await fetch(url, { redirect: "follow", headers: { "user-agent": "Mozilla/5.0 (StudentRise link check)", accept: "text/html,*/*" }, signal: AbortSignal.timeout(12_000) });
    const html = res.headers.get("content-type")?.includes("html") ? (await res.text()).slice(0, 200_000) : (await res.body?.cancel(), "");
    return judge(url, res.status, res.url, html);
  } catch {
    return "unknown";
  }
}

/** New failure counts from the previous ones. "unknown" keeps the count as it was. */
export async function checkLinks(urls: string[], before: Record<string, number>, ask = probe): Promise<Record<string, number>> {
  const after: Record<string, number> = {};
  const list = [...new Set(urls)];
  for (let i = 0; i < list.length; i += 6) {
    await Promise.all(
      list.slice(i, i + 6).map(async (u) => {
        const v = await ask(u);
        const n = v === "ok" ? 0 : (before[u] ?? 0) + (v === "bad" ? 1 : 0);
        if (n) after[u] = n;
      }),
    );
  }
  return after;
}
export const broken = (fails: Record<string, number>) => Object.keys(fails).filter((u) => fails[u]! >= FAILS);
