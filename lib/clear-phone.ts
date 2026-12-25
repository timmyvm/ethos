/**
 * What a way out takes from this phone: whatever lib/what-is-kept.ts says it does, and
 * nothing it does not name. Sign out (lib/auth.ts, lib/account-settings.ts), the phone
 * emptied (lib/device-empty.ts) and the two ways to delete recordings all come here.
 *
 * What is in memory goes with what is stored, because the page can go on standing: what
 * this visit last read (lib/held.ts), what it had counted (lib/kept-count.ts), and the last
 * round of Hostile Q&A, with his quotes and the sound of them (lib/hostile-held.ts).
 */

import { dropCueWords } from "./cue-keys";
import { forget as forgetHeld, forgetRecordings, phoneAccount } from "./held";
import { letGoJudged } from "./hostile-held";
import { countAgain, forgetCount } from "./kept-count";
import { dropKept, keptTakes } from "./kept-take";
import { lateSeen } from "./late-show";
import { forgetLast } from "./log-last";
import { outboxAll, outboxDelete, ownedBy } from "./rep-outbox";
import { dropStore, phoneStore, tabStore } from "./store";
import { forgetTesterHint } from "./tester-client";
import { ON_PHONE, isAt, type OnPhone, type WayOut } from "./what-is-kept";

/** The two that leave nothing on the phone but what is parked there for somebody else. */
const empties = (way: WayOut): way is "account" | "replaced" => way === "account" || way === "replaced";

/** Whether this row goes, whole, on this way out. */
const whole = (k: OnPhone, way: WayOut) => (empties(way) ? !(way === "replaced" && k.parked) : k.goes?.[way] === "all");

/**
 * Take what this way out takes, keys and memory. At once, so that it is done before the
 * page can go; what is in a database is `clearTakes`.
 *
 * `said`: only what holds somebody's words, for a request that is on its way and may not
 * be answered. The numbers stay until it is, or an open with no network would have
 * nothing to draw.
 */
export function clearPhone(way: WayOut, said = false): void {
  const recordings = way === "recording" || way === "recordings";
  letGoJudged();
  lateSeen();
  if (way !== "recording") forgetLast();
  if (recordings) dropCueWords(way === "recordings");
  if (!said) {
    if (recordings) forgetRecordings();
    else {
      /* it tells the collector as it goes, which losing its key alone would not (lib/tester-client.ts); asked with the last account's session still here, that would read its row again and put it back */
      if (way !== "replaced") forgetTesterHint();
      forgetHeld();
    }
    if (way === "recording") countAgain(phoneAccount());
    else forgetCount();
  }
  for (const [where, s] of [["phone", phoneStore], ["tab", tabStore]] as const) {
    const rows = ON_PHONE.filter((k) => k.where === where && !k.at.startsWith("sb-") && (!said || k.words));
    const going = rows.filter((k) => whole(k, way));
    const stays = rows.filter((k) => !whole(k, way));
    /* by its name first: a store in a test, or a private window's, may not list what it has */
    for (const k of going) if (!k.at.endsWith("*")) s.removeItem(k.at);
    for (const key of s.keys()) {
      /* one of several, or, on a phone that is being emptied, whatever an older Ethos left */
      const starred = going.some((k) => k.at.endsWith("*") && isAt(k, key));
      if (starred || (empties(way) && where === "phone" && key.startsWith("ethos") && !stays.some((k) => isAt(k, key)))) s.removeItem(key);
    }
  }
  if (way === "account") for (const k of ON_PHONE) if (k.where === "database") dropStore(k.at);
}

/**
 * The recordings this phone holds, sent or not, for a way to delete them: all of
 * somebody's, or the copy of the one that was sent under `sent`. Another account's stay.
 *
 * One still waiting was made before they deleted it, and sent later it would put the
 * recording back: the server no longer knows its key, and stores it as a new one.
 */
export async function clearTakes(which: { of: string | null } | { sent: string | null | undefined }): Promise<void> {
  if ("sent" in which) return which.sent ? outboxDelete(which.sent).catch(() => {}) : undefined;
  for (const r of ownedBy(await outboxAll().catch(() => []), which.of)) await outboxDelete(r.id).catch(() => {});
  for (const t of await keptTakes().catch(() => [])) if (ownedBy([t.rep], which.of).length) await dropKept(t.id);
}
