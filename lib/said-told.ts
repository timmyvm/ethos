/**
 * What can be done with their words ("Press a filler or a pause to hear it…",
 * lib/said.ts saidKey) is said over the first three recordings somebody opens, and never
 * again (COPY-RULES, Placement: the first time only). It stood over every one for ever.
 *
 * It is a count on this phone. Where it cannot be read the line is said: telling somebody
 * twice costs less than never having told them.
 */

import { phoneStore } from "./store";

const TOLD_KEY = "ethos.said.told";
const TIMES = 3;
/** Counted already since the app was opened, so going back to one is not another. */
const counted = new Set<string>();

const times = (): number => Number(phoneStore.getItem(TOLD_KEY)) || 0;

/** Whether to say it over this one. */
export const saysHow = (id: string): boolean => counted.has(id) || times() < TIMES;

/** It has been said over this one. */
export function saidHow(id: string): void {
  if (counted.has(id)) return;
  counted.add(id);
  phoneStore.setItem(TOLD_KEY, String(times() + 1));
}
