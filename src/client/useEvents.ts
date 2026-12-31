import { isRegular } from "../shared/activity";
import type { OpportunityListItem } from "../shared/schema";
import { useToast } from "./components/ui";
import { ApiError, del, get, put, useAsync } from "./lib";

/** The event list with a working save button. */
export function useEvents() {
  const toast = useToast();
  const list = useAsync(() => get<{ items: OpportunityListItem[] }>("/opportunities?status=all&sort=match"), [], "explore");
  const all = list.data?.items ?? [];
  const toggle = async (it: OpportunityListItem) => {
    try {
      const id = it.opportunity.id;
      await (it.saved ? del(`/saved/${id}`) : put(`/saved/${id}`));
      list.setData({ items: all.map((x) => (x.opportunity.id === id ? { ...x, saved: !it.saved } : x)) });
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  };
  return { list, all, toggle };
}

export const usable = (i: OpportunityListItem) => i.eligibility.availability !== "closed" && i.eligibility.verdict !== "not_eligible";
/** "Soon" means this many days everywhere: the dashboard number, the tab it opens and the label. */
export const SOON_DAYS = 14;
export const regular = (i: OpportunityListItem) => isRegular(i.opportunity);
export const dueIn = (i: OpportunityListItem, days: number) => i.daysLeft != null && i.daysLeft >= 0 && i.daysLeft <= days;
/** The student's own list: one definition for the dashboard and the event list. */
export const forMe = (i: OpportunityListItem) => i.fits && usable(i) && !regular(i);

export const deadlineTime = (i: OpportunityListItem) => (i.opportunity.cycle.deadline ? new Date(i.opportunity.cycle.deadline).getTime() : Infinity);

export function matches(i: OpportunityListItem, q: string, fieldName: string) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const o = i.opportunity;
  const hay = `${o.name} ${o.organization} ${Object.values(o.summary).join(" ")} ${fieldName}`.toLowerCase();
  return words.every((w) => hay.includes(w));
}
