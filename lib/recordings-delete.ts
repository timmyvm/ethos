/**
 * Settings' "Delete my recordings" (#479), from the phone: the server
 * deletes every recording and its audio (app/api/recordings), then this
 * phone lets go of what it held of them (lib/clear-phone.ts, and what that
 * is lib/what-is-kept.ts says), so no screen draws a recording that is gone.
 * The account, its XP, coins and saved phrases stay.
 *
 * One still waiting to send goes too (#479 review), and so does one left part
 * way: they were made before the delete. Another account's stay.
 */

import { sessionOver } from "./auth";
import { cameWithin } from "./bring";
import { clearPhone, clearTakes } from "./clear-phone";
import { heldSpine } from "./client-data";
import { allGone } from "./going";
import { restoreHeld } from "./held";
import { rebook } from "./recording-delete";
import { stillTheOutbox } from "./rep-outbox";
import { spend } from "./spent";
import { supabaseBrowser } from "./supabase-browser";

interface DeleteRecordingsResult {
  ok: boolean;
  /** How many went, when the server said. */
  deleted?: number;
  /** Shown verbatim. */
  error?: string;
}

export async function deleteAllRecordings(): Promise<DeleteRecordingsResult> {
  const db = supabaseBrowser();
  if (!db) return { ok: false, error: "Recordings aren’t configured yet." };
  /* All of them is all of them: one from before they signed in may still be on its way to the account, and would come after. */
  await cameWithin();
  const { data, error: unread } = await db.auth.getSession();
  const token = data.session?.access_token;
  const me = data.session?.user?.id ?? null;
  /* A token that has run out with nobody there to renew it is not signed out. */
  if (!token) return { ok: false, error: unread && !sessionOver(unread) ? "That didn’t go through. Nothing was deleted, so try again." : "You’re signed out, so nothing was deleted. Sign in, then try again." };
  /* and one that is on its way from this phone would land after they were all gone, and be the one that was not */
  const over = await stillTheOutbox();
  try { return await deleteThem(token, me); } finally { over(); }
}

async function deleteThem(token: string, me: string | null): Promise<DeleteRecordingsResult> {
  let res: Response;
  try {
    res = await fetch("/api/recordings", { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
  } catch {
    // It may have answered after all: never told it did nothing.
    return { ok: false, error: "That didn’t go through. Try again." };
  }
  const body = (await res.json().catch(() => null)) as { error?: string; deleted?: number } | null;
  if (!res.ok) return { ok: false, error: body?.error ?? "That didn’t go through. Try again." };
  /* what they had used of the free plan stays used, and what this phone holds is about to go */
  if (!heldSpine()) restoreHeld();
  spend(heldSpine() ?? []);
  clearPhone("recordings");
  if (me) {
    allGone(me);
    await clearTakes({ of: me });
  }
  rebook();
  return { ok: true, deleted: typeof body?.deleted === "number" ? body.deleted : undefined };
}
