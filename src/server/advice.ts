import type { Feedback, Opportunity, OpportunityListItem } from "../shared/schema";

/**
 * Reorders suggestions by what the student said about earlier ones. Plain rules, no model:
 * every adjustment can be traced to one answer.
 */
export function rankByFeedback(items: OpportunityListItem[], feedback: Feedback[], find: (id: string) => Opportunity | null): OpportunityListItem[] {
  const rated = new Set(feedback.map((f) => f.opportunityId));
  const learned = feedback.map((f) => ({ f, o: find(f.opportunityId) }));
  const score = (i: OpportunityListItem) => {
    const o = i.opportunity;
    let s = i.matchScore;
    for (const { f, o: was } of learned) {
      const same = !!was && was.field === o.field;
      if (f.good && same) s += 12;
      if (!f.good && same) s -= f.reasons.includes("boring") ? 40 : 8;
      if (f.reasons.includes("prize") && o.prize) s += 8;
      if (f.reasons.includes("hard") && was && o.category === was.category) s -= 15;
      if (f.reasons.includes("dates") && i.daysLeft != null && i.daysLeft < 14) s -= 10;
      if (f.reasons.includes("far") && o.format === "in_person") s -= 20;
    }
    return s;
  };
  return items.filter((i) => !rated.has(i.opportunity.id)).sort((a, b) => score(b) - score(a));
}
