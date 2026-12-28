import { useState } from "react";
import type { ApplicationRecord, OpportunityListItem } from "../../shared/schema";
import { useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, post } from "../lib";

/** "Add to plan" with a real answer from the server: it only counts once the server has made the plan. */
export function usePlan() {
  const toast = useToast();
  const { t } = useI18n();
  const [added, setAdded] = useState<Record<string, ApplicationRecord>>({});
  const [busy, setBusy] = useState(false);
  const inPlan = (i: OpportunityListItem) => i.applicationId != null || !!added[i.opportunity.id];
  const add = async (i: OpportunityListItem) => {
    setBusy(true);
    try {
      const r = await post<{ application: ApplicationRecord }>("/applications", { opportunityId: i.opportunity.id });
      setAdded((a) => ({ ...a, [i.opportunity.id]: r.application }));
      toast(t("iv2.added"));
      return r.application;
    } catch (e) {
      toast((e as ApiError).message, true);
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { added, inPlan, add, busy };
}
