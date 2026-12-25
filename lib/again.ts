/**
 * How often somebody has tried the same thing again, on the page they are on.
 *
 * What did not load says so and offers to try again. Said for ever that is no help, so after the
 * second time it says something else (components/ui/ErrorState.tsx). But a page that tries again may
 * put its dots up while it does, and the line that counted is gone with them: so the count is here,
 * under the page and what it was that did not load, until they leave the page (components/OfflineNote.tsx,
 * which is on all of them, says when they have) or a good while has gone by.
 */

const LATELY_MS = 120_000;
const tries = new Map<string, { n: number; at: number }>();
const nameOf = (what: string) => `${typeof location === "undefined" ? "" : location.pathname}|${what}`;

/** How many times it has been tried again already. */
export function triedAgain(what: string, now = Date.now()): number {
  const it = tries.get(nameOf(what));
  return it && now - it.at < LATELY_MS ? it.n : 0;
}

/** Once more. */
export function tryOnce(what: string, now = Date.now()): number {
  const n = triedAgain(what, now) + 1;
  tries.set(nameOf(what), { n, at: now });
  return n;
}

/** They are somewhere else now: whatever is opened next is opened for the first time. */
export function forgetTries(): void {
  tries.clear();
}
