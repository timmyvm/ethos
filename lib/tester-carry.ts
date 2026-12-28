/**
 * Testing that somebody agreed to as a guest, moved to the account they then signed in
 * to (migration 0020, docs/testers.md): the consent as it was given, version, time and
 * the day they first joined, their answers and notes, and what the phone had sent. The
 * guest's own row goes, or it would read as a second tester in the report.
 *
 * Two roads come here: everything a guest left (lib/bring-guest.ts), and /api/tester's
 * `carry`, which an open page from before that still asks for.
 */

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/* Read whole ("*"): `carried_from` is 0022's, and the code ships before the migration does. */
interface Row {
  consent_version: number;
  consented_at: string;
  created_at?: string | null;
  carried_from?: string[] | null;
  stopped_at?: string | null;
}

/**
 * The account's testers row from now on, or null for a guest who was not testing. The
 * account keeps its own consent when that one is at least as new. `remember`: the guest's
 * recordings stay behind under its id, so the account says where they are (`carried_from`):
 * the report reads them as this tester's, and a deletion reaches them. Throws when the row
 * itself could not be read or written, with nothing moved.
 */
export async function carryTester(db: SupabaseClient, from: string, to: string, { remember }: { remember: boolean }): Promise<Pick<Row, "consent_version" | "consented_at"> | null> {
  const read = async (id: string) => {
    const { data, error } = await db.from("testers").select("*").eq("user_id", id).maybeSingle();
    if (error) throw error;
    return (data as Row | null) ?? null;
  };
  const given = await read(from);
  if (!given) return null;
  const own = await read(to);
  const tester = own && own.consent_version >= given.consent_version ? own : given;
  // The day they first joined, whichever session that was on: days
  // spoken count from it (tester_admin.testers), and so does paying.
  const joined = [own?.created_at, given.created_at].filter((d): d is string => typeof d === "string" && !!d).sort()[0];
  {
    const { error } = await db.from("testers").upsert(
      {
        user_id: to,
        consent_version: tester.consent_version,
        consented_at: tester.consented_at,
        ...(joined ? { created_at: joined } : {}),
        // Either session's stop holds (#416): signing in never restarts it.
        stopped_at: given.stopped_at ?? own?.stopped_at ?? null,
      },
      { onConflict: "user_id" }
    );
    if (error) throw error;
  }
  // The session it came from, and any that one came from.
  const carried = [...new Set([...(own?.carried_from ?? []), ...(given.carried_from ?? []), ...(remember ? [from] : [])])];
  if (carried.length) {
    const { error } = await db.from("testers").update({ carried_from: carried }).eq("user_id", to);
    if (error) console.error("tester: carried session not remembered", error.message);
  }
  // Answers, notes and how it felt about the guest's recordings are the
  // same person's: they move first, so the report reads one tester and a
  // deletion by their number finds them.
  await carryAnswers(db, from, to);
  // What the phone sent while it was the guest's moves too.
  const moved = await db.from("tester_events").update({ user_id: to }).eq("user_id", from);
  if (moved.error) console.error("tester: carried events left behind", moved.error.message);
  const { error } = await db.from("testers").delete().eq("user_id", from);
  if (error) console.error("tester: carried row left behind", error.message);
  return { consent_version: tester.consent_version, consented_at: tester.consented_at };
}

type Answer = {
  client_id: string;
  rep_id: string | null;
  answer: string | null;
  note: string | null;
  scores: Record<string, unknown> | null;
  felt: string | null;
  updated_at: string;
};

/**
 * The anonymous session's answers, moved to the account. Two answers
 * about one recording (the phone saved under both) become one, the
 * newer's over the older's, as the phone merges its own waiting saves
 * (lib/tester.ts withPending): an answer keeps its note and numbers,
 * and how it felt survives a later answer that did not say.
 */
async function carryAnswers(db: SupabaseClient, from: string, to: string): Promise<void> {
  const theirs = await db.from("tester_feedback").select("*").eq("user_id", from);
  if (theirs.error) {
    console.error("tester: carried answers left behind", theirs.error.message);
    return;
  }
  const rows = (theirs.data ?? []) as Answer[];
  if (rows.length === 0) return;
  const mine = await db.from("tester_feedback").select("*").eq("user_id", to);
  const had = new Map(((mine.data ?? []) as Answer[]).map((r) => [r.client_id, r]));
  for (const row of rows) {
    const clash = had.get(row.client_id);
    if (!clash) continue;
    const [older, newer] = row.updated_at > clash.updated_at ? [clash, row] : [row, clash];
    const said = newer.answer !== null ? newer : older;
    const merged = {
      answer: said.answer,
      note: said.note,
      scores: said.scores,
      felt: newer.felt ?? older.felt,
      rep_id: newer.rep_id ?? older.rep_id,
      updated_at: newer.updated_at,
    };
    const kept = await db.from("tester_feedback").update(merged).eq("user_id", to).eq("client_id", row.client_id);
    if (kept.error) {
      console.error("tester: carried answer not merged", kept.error.message);
      continue;
    }
    const gone = await db.from("tester_feedback").delete().eq("user_id", from).eq("client_id", row.client_id);
    if (gone.error) console.error("tester: merged answer left behind", gone.error.message);
  }
  const moved = await db.from("tester_feedback").update({ user_id: to }).eq("user_id", from);
  if (moved.error) console.error("tester: carried answers left behind", moved.error.message);
}
