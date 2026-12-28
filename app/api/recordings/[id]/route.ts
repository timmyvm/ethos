/**
 * DELETE /api/recordings/:id: one recording, gone, and everything else kept (its
 * own page, "Delete this recording").
 *
 * The same order as deleting all of them (../route.ts), for the same reason: the
 * audio first, while its row still says where it is, then what was taken out of it
 * and kept elsewhere (lib/clear-account.ts: the coach's phrase, the sentence round a
 * saved word, the sentence tomorrow's recorder opens on), and then the row. If the
 * audio does not go, the recording is all still there and it can be tried again.
 * What it earned keeps its own rows (their `rep_id` is `on delete set null`), and a
 * round of the day's Premium game stays played (lib/rounds-played.ts).
 *
 * The row is asked for by its id AND whose it is, so somebody else's id reads as
 * one that is not there.
 */

import { NextRequest, NextResponse } from "next/server";
import { clearAccount } from "@/lib/clear-account";
import { getUserFromAuthHeader, supabaseAdmin } from "@/lib/db";
import { keepRounds, type PlayedRow } from "@/lib/rounds-played";

export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getUserFromAuthHeader(req.headers.get("authorization")).catch(() => null);
  if (!auth) return NextResponse.json({ error: "You’re signed out. Sign in, then try again." }, { status: 401 });
  const db = supabaseAdmin();
  if (!db) return NextResponse.json({ error: "Recordings aren’t configured on this server." }, { status: 503 });
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: "That recording isn’t in your Log." }, { status: 404 });

  const { data: row, error: readError } = await db.from("reps").select("id, audio_path, lesson_id, created_at").eq("id", id).eq("user_id", auth.id).maybeSingle();
  if (readError) {
    console.error("recording delete: read failed", readError.message);
    return NextResponse.json({ error: "That didn’t go through. Nothing was deleted." }, { status: 502 });
  }
  /* already gone, or never theirs: there is nothing to delete, and it does not say which */
  if (!row) return NextResponse.json({ ok: true, deleted: 0 });

  const path = (row as { audio_path: string | null }).audio_path;
  if (path) {
    const { error } = await db.storage.from("audio").remove([path]);
    if (error) {
      console.error("recording delete: audio removal failed", error.message);
      return NextResponse.json({ error: "The audio didn’t delete, so all of it is still here. Try again." }, { status: 502 });
    }
  }
  await keepRounds(db, auth.id, [row as PlayedRow]);
  const unclear = await clearAccount(db, auth.id, { repId: id });
  const { error } = unclear ? { error: { message: unclear } } : await db.from("reps").delete().eq("id", id).eq("user_id", auth.id);
  if (error) {
    console.error("recording delete: row failed", error.message);
    return NextResponse.json({ error: path ? "The audio is deleted, but its words and numbers didn’t. Try again." : "That didn’t delete. Try again." }, { status: 502 });
  }
  return NextResponse.json({ ok: true, deleted: 1 });
}
