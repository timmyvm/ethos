/**
 * A purchase in the iPhone app, from the press until somebody has been told what
 * it came to. It is not the sheet's own: once Apple has it a trial has begun, or
 * money is on its way, whether or not the sheet it was pressed on is still up.
 *
 *  - While it is out, a Premium sheet opened again finds it, and its key is down:
 *    nothing is sold beside it.
 *  - What it came to is owed until it has been said. The sheet that is up says it,
 *    and where none is, the app brings one back up for it (components/premium/Owed.tsx).
 *
 * In memory only. A purchase the app was closed on is still unfinished with Apple:
 * lib/native-store.ts `startStore` confirms it at the next start, and owes a trial
 * it finds that way here.
 */
import { forgetProfile } from "./held";
import type { PlanOutcome } from "./native-store";
import { phoneStore } from "./store";
import type { PeriodLike } from "./trial";

export interface Bought {
  /** What it came to; null while Apple or our server still has it. */
  out: PlanOutcome | null;
  /** How long the trial it was offered with runs, for the dates it is said in. */
  length: PeriodLike | null;
}

/** Whether Apple took it, and so whether they have to hear what became of it whatever they are doing by then. The rest stopped before anything was bought. */
const TAKEN: Record<PlanOutcome["status"], boolean> = {
  on: true,
  kept: true,
  refused: true,
  other: true,
  needsAccount: true,
  pending: true,
  cancelled: false,
  failed: false,
  unavailable: false,
  none: false,
  testOnly: false,
};
export const taken = (out: PlanOutcome): boolean => TAKEN[out.status];

let now: Bought | null = null;
const hearing = new Set<() => void>();
function set(next: Bought | null): void {
  now = next;
  for (const hear of [...hearing]) hear();
}

export const bought = (): Bought | null => now;
export function onBought(hear: () => void): () => void {
  hearing.add(hear);
  return () => void hearing.delete(hear);
}

/** Ask for it, once: a second press while it is out, on this sheet or another, asks nobody. */
export async function buy(ask: () => Promise<PlanOutcome>, length: PeriodLike | null): Promise<void> {
  if (now) return;
  set({ out: null, length });
  const out = await ask().catch((): PlanOutcome => ({ status: "failed", message: "" }));
  if (out.status === "on") forgetProfile();
  set({ out, length });
}

/** An answer nobody was waiting for on a sheet. One about a trial they have been told of is not news. */
export function owe(out: PlanOutcome, length: PeriodLike | null = null): void {
  if (out.status === "on") forgetProfile();
  if (now && !now.out) return;
  if (out.status === "on" && out.trial?.purchasedAt && out.trial.purchasedAt === lastTold()) return;
  set({ out, length });
}

/** It has been said. */
export function told(): void {
  const out = now?.out;
  if (out?.status === "on" && out.trial?.purchasedAt) keepTold(out.trial.purchasedAt);
  set(null);
}

/** The start of the last trial this phone was told of: Apple hands a purchase back at every start until it is finished. */
const TOLD_KEY = "ethos.store.told";
const lastTold = (): string | null => phoneStore.getItem(TOLD_KEY);
/** Where nothing is kept, told again at the next start, if Apple still holds it. */
const keepTold = (started: string): void => phoneStore.setItem(TOLD_KEY, started);
