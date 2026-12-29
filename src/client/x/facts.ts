import type { Lang, Opportunity, OpportunityListItem } from "../../shared/schema";

/** What the student actually does, in one line. Published requirements first; otherwise the kind of event. */
export function todo(o: Opportunity, t: (k: string) => string, lang: Lang): string {
  const first = o.requirements[0];
  if (first) return first[lang] ?? first.en;
  if (o.id.startsWith("lichess-")) return t("u.do.chess");
  if (o.id.startsWith("codeforces-")) return t("u.do.round");
  if (o.id.startsWith("ctf-")) return t("u.do.ctf");
  if (o.category === "hackathon") return t("u.do.hack");
  if (/isef/i.test(o.id + o.name)) return t("u.do.research");
  if (/breakthrough-junior/.test(o.id)) return t("u.do.video");
  if (/\b(iypt|icys)\b/i.test(o.id + " " + o.name)) return t("u.do.team");
  if (o.category === "competition") return t("u.do.compete");
  if (o.category === "scholarship" || o.category === "summer_school" || o.category === "exchange") return t("u.do.apply");
  return o.summary[lang] ?? o.summary.en;
}

export const prizeOf = (i: OpportunityListItem, lang: Lang = "en") => {
  const p = i.opportunity.info?.prize;
  return (p ? (p[lang] ?? p.en) : i.opportunity.prize) ?? null;
};
