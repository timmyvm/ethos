/**
 * What is made from a recording and kept apart from it, taken with it: whatever
 * lib/what-is-kept.ts says goes when one recording is deleted, or all of them. The
 * recording itself, and its audio, are the two routes' (app/api/recordings), which
 * come here while the recording is still there to say which rows are its own:
 * afterwards their `rep_id` is empty (0001), and nothing could find them.
 *
 * With the service client, so every one of these names whose it is.
 */

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { missingCueColumn } from "./carried-cue";
import { cueAfterDelete } from "./cue-keys";
import { ON_ACCOUNT } from "./what-is-kept";

/** The first thing that did not go, for the log; null when all of it has. Safe to run again. */
export async function clearAccount(db: SupabaseClient, userId: string, one?: { repId: string }): Promise<string | null> {
  for (const kept of ON_ACCOUNT) {
    const how = one ? kept.recording : kept.recordings;
    if (!how || how === "itself") continue;
    const [table, column] = kept.at.split(".");
    if (how === "cue") {
      const failed = await emptyCue(db, userId, !one);
      if (failed) return `${kept.at}: ${failed}`;
      continue;
    }
    const mine = (how === "rows" ? db.from(table).delete() : db.from(table).update({ [column]: null })).eq("user_id", userId);
    const { error } = await (one ? mine.eq("rep_id", one.repId) : mine);
    if (error) return `${kept.at}: ${error.message}`;
  }
  return null;
}

/** The sentence tomorrow's recorder opens on. Written, never cleared, or a phone that still has it would put it back. */
async function emptyCue(db: SupabaseClient, userId: string, all: boolean): Promise<string | null> {
  const { data, error } = await db.from("profiles").select("carried_cue").eq("user_id", userId).maybeSingle();
  if (error) return missingCueColumn(error) ? null : error.message;
  const state = cueAfterDelete((data as { carried_cue?: unknown } | null)?.carried_cue ?? null, all);
  if (!state) return null;
  const { error: unwritten } = await db.from("profiles").update({ carried_cue: state }).eq("user_id", userId);
  return unwritten?.message ?? null;
}
