import { activityOf } from "../../shared/activity";
import type { Lang, Opportunity, OpportunityListItem } from "../../shared/schema";

/** What the student actually does: the published requirement first, else the format of this very event. */
export function todo(o: Opportunity, t: (k: string) => string, lang: Lang): string {
  const first = o.requirements[0];
  if (first) return first[lang] ?? first.en;
  return t(`act.${activityOf(o) ?? "unknown"}`);
}

export const prizeOf = (i: OpportunityListItem, lang: Lang = "en") => {
  const p = i.opportunity.info?.prize;
  return (p ? (p[lang] ?? p.en) : i.opportunity.prize) ?? null;
};
