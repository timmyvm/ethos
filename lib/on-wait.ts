/**
 * The recording a recorder's screen is on, from Stop until there is an answer for it.
 *
 * A page can be taken from under it: a reload, a phone short of room that lets the tab
 * go. The recorder that came back said 0:00, as if nobody had said a word, while the
 * outbox sent the recording again and nothing on the screen said that either. So the
 * screen leaves itself a note, and opens on the same wait (app/rep/page.tsx).
 *
 * The note is the tab's, never the phone's, and goes as soon as they do: somebody who
 * opens the recorder to talk is never answered with the last one. Whose it is and what
 * is in it is the outbox's to say (lib/rep-outbox.ts); this is only which.
 */

import { phoneAccount } from "./phone-session";
import { outboxAll, ownedBy, type OutboxRep } from "./rep-outbox";
import { tabStore } from "./store";

const KEY = "ethos.on-wait";
/** After that it is not a screen that blinked, it is another visit, and Today says what is still waiting. */
const FOR_MS = 10 * 60_000;

export function waitOn(id: string, screen: string): void {
  tabStore.setItem(KEY, JSON.stringify({ id, screen }));
}

export function waitOver(): void {
  tabStore.removeItem(KEY);
}

/** Which one this screen was on, or null. Only the same screen's: another practice has not asked about it. */
export function waitedOn(screen: string): string | null {
  try {
    const was = JSON.parse(tabStore.getItem(KEY) ?? "null") as { id?: unknown; screen?: unknown } | null;
    return was && typeof was.id === "string" && was.screen === screen ? was.id : null;
  } catch {
    return null;
  }
}

/** The recording itself, if the phone still has it to send and it is this account's. One they pressed (lib/late-show.ts `sendHref`) is sent however old it is. */
export async function stillWaiting(id: string, forMs = FOR_MS): Promise<OutboxRep | null> {
  const rep = (await outboxAll()).find((r) => r.id === id && Date.now() - r.createdAt < forMs);
  return rep ? (ownedBy([rep], phoneAccount())[0] ?? null) : null;
}
