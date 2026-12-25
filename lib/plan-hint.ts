/**
 * Whether this phone last saw a plan on this account. Settings, Plan draws its first
 * frame from it: a subscriber's page starts with "Premium", and somebody on the free plan
 * never sees that word go by. It is under an `ethos` key, so deleting the account clears
 * it with the rest, and every touch of storage is guarded: a store that cannot be read is
 * no hint.
 */
import { hasPlan, type PlanView } from "./plan-view";
import { phoneStore } from "./store";

export const PLAN_ROW_KEY = "ethos.plan.row";

export interface HintStore {
  get(): string | null;
  set(value: string): void;
  clear(): void;
}

const browserHintStore: HintStore = {
  get: () => phoneStore.getItem(PLAN_ROW_KEY),
  set: (value) => phoneStore.setItem(PLAN_ROW_KEY, value),
  clear: () => phoneStore.removeItem(PLAN_ROW_KEY),
};

/** Whether this device last saw a plan on this account. */
export function readPlanHint(store: HintStore = browserHintStore): boolean {
  try {
    return store.get() === "1";
  } catch {
    return false;
  }
}

/** Remember what a known plan is; an unknown or failed one changes nothing. */
export function keepPlanHint(view: PlanView, failed: boolean, store: HintStore = browserHintStore): void {
  if (failed || view.kind === "unknown") return;
  try {
    if (hasPlan(view)) store.set("1");
    else store.clear();
  } catch {
    // Full or blocked: the row may shift once, the lesser fault.
  }
}
