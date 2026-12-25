/**
 * What a guest recorded on this phone, for the one question that is asked about it
 * ("Was this you?", components/auth/FromBefore.tsx): what it was about, when, how long, and
 * the sound of it. It is read with the guest's own session, which was kept aside
 * (lib/left-guest.ts), by the same two reads the app has always made for whoever is signed in.
 * Nothing is moved, and nobody else could open it.
 *
 * One that was never sent is on this phone and nowhere else, so that is looked at as well.
 */
import { renew } from "./bring";
import type { RepRow } from "./client-data";
import type { Left } from "./left-guest";
import { recordingTopic } from "./log";
import { envelopeSeconds, outboxAll } from "./rep-outbox";

export interface LeftRecording {
  topic: string;
  /** when it was made, as the row says it */
  at: string;
  seconds: number;
  /** the second of each um in it, and where it went quiet */
  ums: number[];
  quiets: { at: number; len: number }[];
  /** a link to its sound, asked for when it is pressed; null where none was kept */
  sound: () => Promise<string | null>;
  /** how many more of theirs there are */
  more: number;
}

type Row = Pick<RepRow, "id" | "lesson_id" | "created_at" | "duration_s" | "fillers" | "pauses" | "mode" | "round">;
const COLUMNS = "id,lesson_id,created_at,duration_s,fillers,pauses,mode,round";

/** With their own session, renewed once where it has run out. */
async function asThem(l: Left, ask: (token: string) => Promise<Response>): Promise<Response | null> {
  const res = await ask(l.access).catch(() => null);
  if (res?.status !== 401) return res;
  const next = await renew(l);
  return next && next !== "over" ? ask(next.access).catch(() => null) : null;
}

/** The newest of what they left. Null is that there is nothing of theirs left at all, and undefined that nobody could say. */
export async function leftRecording(l: Left): Promise<LeftRecording | null | undefined> {
  const waiting = (await outboxAll().catch(() => [])).filter((r) => r.owner === l.id).sort((a, b) => b.createdAt - a.createdAt);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  const res = await asThem(l, (token) => fetch(`${url}/rest/v1/reps?select=${COLUMNS}&order=created_at.desc&limit=50`, { headers: { apikey: key, Authorization: `Bearer ${token}` }, cache: "no-store" }));
  const rows = res?.ok ? ((await res.json().catch(() => null)) as Row[] | null) : null;
  const newest = Array.isArray(rows) ? rows[0] : undefined;
  if (newest) {
    return {
      topic: recordingTopic(newest),
      at: newest.created_at,
      seconds: newest.duration_s,
      ums: (newest.fillers ?? []).map((f) => f.t),
      quiets: (newest.pauses ?? []).map((p) => ({ at: p.t, len: p.len })),
      sound: async () => {
        const link = await asThem(l, (token) => fetch(`/api/audio?rep=${encodeURIComponent(newest.id)}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }));
        const said = link?.ok ? ((await link.json().catch(() => null)) as { url?: unknown } | null) : null;
        return typeof said?.url === "string" ? said.url : null;
      },
      more: rows!.length - 1 + waiting.length,
    };
  }
  const held = waiting[0];
  if (held) {
    return {
      topic: recordingTopic({ lesson_id: held.fields.lessonId ?? null, mode: held.fields.mode === "boss" ? "boss" : "daily" }),
      at: new Date(held.createdAt).toISOString(),
      seconds: envelopeSeconds(held.fields.envelope) ?? 0,
      ums: [],
      quiets: [],
      sound: async () => URL.createObjectURL(held.audio),
      more: waiting.length - 1,
    };
  }
  return Array.isArray(rows) ? null : undefined;
}
