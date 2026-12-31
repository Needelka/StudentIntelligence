import { interestLabel } from "../../shared/labels";
import type { OpportunityListItem } from "../../shared/schema";
import { useI18n } from "../i18n";
import { useSession } from "../session";
import { stateOf } from "./Gaps";

/** The factors behind a suggestion, one by one. There is deliberately no overall score. */
export function Why({ item }: { item: OpportunityListItem }) {
  const { t, lang } = useI18n();
  const { profile } = useSession();
  if (!profile) return null;
  const o = item.opportunity;
  const shared = o.tags.filter((x) => profile.interests.includes(x));
  const chips: [string, string][] = [];
  if (shared.length) chips.push(["ok", t("why.interest", { v: shared.map((i) => interestLabel(i, lang)).join(", ") })]);
  for (const c of item.eligibility.criteria) {
    const s = stateOf(c);
    const kind = s === "ok" || s === "free" ? "ok" : s;
    chips.push([kind, t(`why.${kind}`, { v: c.label })]);
  }
  if (!item.eligibility.criteria.length) chips.push(["ask", t("why.unread")]);
  return (
    <ul className="x-whyrow" aria-label={t("why.h")}>
      {chips.map(([kind, text]) => (
        <li key={text} className={`s-${kind}`}>{text}</li>
      ))}
    </ul>
  );
}
