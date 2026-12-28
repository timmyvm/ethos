/**
 * What a guest recorded on this phone, for the one question that is asked about it
 * ("Was this you?", components/auth/FromBefore.tsx): what it was about, when, and how long.
 * It is read with the guest's own session, which was kept aside (lib/left-guest.ts), by the
 * same read the app has always made for whoever is signed in. Nothing is moved, and nobody
 * else could open it.
 *
 * Not the sound of it, nor a word that was said: whoever is asked may be somebody else, and
 * a phone is lent. The topic, the day and the length are enough to answer by.
 *
 * One that was never sent, or that they left part way, is on this phone and nowhere else, so
 * those are looked at as well.
 */
import { renew } from "./bring";
import type { RepRow } from "./client-data";
import { keptTakes } from "./kept-take";
import type { Left } from "./left-guest";
import { recordingTopic } from "./log";
import { envelopeSeconds, outboxAll } from "./rep-outbox";

export interface LeftRecording {
  topic: string;
  /** when it was made, as the row says it */
  at: string;
  seconds: number;
  /** how many more of theirs there are */
  more: number;
}

type Row = Pick<RepRow, "id" | "lesson_id" | "created_at" | "duration_s" | "mode" | "round">;
const COLUMNS = "id,lesson_id,created_at,duration_s,mode,round";

/** With their own session, renewed once where it has run out. */
async function asThem(l: Left, ask: (token: string) => Promise<Response>): Promise<Response | null> {
  const res = await ask(l.access).catch(() => null);
  if (res?.status !== 401) return res;
  const next = await renew(l);
  return next && next !== "over" ? ask(next.access).catch(() => null) : null;
}

/** The newest of what they left. Null is that there is nothing of theirs left at all, and undefined that nobody could say. */
export async function leftRecording(l: Left): Promise<LeftRecording | null | undefined> {
  const [waiting, kept] = await Promise.all([outboxAll().catch(() => []), keptTakes().catch(() => [])]);
  const here = [...waiting.map((rep) => ({ rep, seconds: envelopeSeconds(rep.fields.envelope) ?? 0 })), ...kept]
    .filter((h) => h.rep.owner === l.id)
    .sort((a, b) => b.rep.createdAt - a.rep.createdAt);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  const res = await asThem(l, (token) => fetch(`${url}/rest/v1/reps?select=${COLUMNS}&order=created_at.desc&limit=50`, { headers: { apikey: key, Authorization: `Bearer ${token}` }, cache: "no-store" }));
  const rows = res?.ok ? ((await res.json().catch(() => null)) as Row[] | null) : null;
  const newest = Array.isArray(rows) ? rows[0] : undefined;
  if (newest) return { topic: recordingTopic(newest), at: newest.created_at, seconds: newest.duration_s, more: rows!.length - 1 + here.length };
  const held = here[0];
  if (held) {
    const { fields, createdAt } = held.rep;
    return { topic: recordingTopic({ lesson_id: fields.lessonId ?? null, mode: fields.mode === "boss" ? "boss" : "daily" }), at: new Date(createdAt).toISOString(), seconds: held.seconds, more: here.length - 1 };
  }
  return Array.isArray(rows) ? null : undefined;
}
