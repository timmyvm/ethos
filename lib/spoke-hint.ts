/**
 * The local day this phone last saw a recording land (#431), kept the moment one does.
 * What cannot wait for the account reads it: a reminder about to ring here, and the gate
 * that asks for a name (lib/native-reminders.ts, lib/account-gate.ts). A hint, never a
 * number on a screen: a phone that has been cleared has none.
 */

import { phoneStore } from "./store";

const SPOKE_HINT_KEY = "ethos.spoke";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function readSpokeHint(): string | null {
  const v = phoneStore.getItem(SPOKE_HINT_KEY);
  return v && DAY.test(v) ? v : null;
}

export function writeSpokeHint(day: string | null): void {
  if (day && DAY.test(day)) phoneStore.setItem(SPOKE_HINT_KEY, day);
  else phoneStore.removeItem(SPOKE_HINT_KEY);
}
