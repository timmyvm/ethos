/**
 * What one recording did to the record: how many there are with it on, the
 * grooves of the record it went on, and what it finished. From the recordings
 * themselves (lib/life.ts), read back with this one in.
 *
 * Null until all of it is to hand. A record drawn with a groove missing is a
 * wrong record, so there is none rather than that one.
 */

import type { Lesson } from "@/content/lessons";
import { LESSONS } from "@/content/lessons";
import { beatenBosses } from "./boss-fight";
import { groovesOf, isOnRecord, lifeOf, skillOf, SKILLS, type Filed, type Said } from "./life";
import { bestRecording } from "./log";
import type { Groove } from "./record";

interface OnRecord {
  recordings: number;
  /** this record's, the oldest first and this one last, and the recordings they are */
  grooves: Groove[];
  rows: Said[];
  golds: Groove[][];
  /** the ninth of a skill: its name */
  ring: string | null;
  /** the last of a lesson's three */
  lesson: Lesson | null;
}

export function onRecordNow(p: { /** every recording, light */ spine: readonly Filed[]; /** the newest of them, enough to draw */ reps: readonly Said[]; /** this one, as the phone has it */ mine: Said }): OnRecord | null {
  if (!p.spine.some((r) => r.id === p.mine.id)) return null;
  const now = lifeOf(p.spine);
  if (now.on[now.on.length - 1] !== p.mine.id) return null;
  const rows = [...p.reps.filter((r) => r.id !== p.mine.id), p.mine];
  const by = new Map(rows.map((r) => [r.id, r]));
  const grooves = groovesOf(now.on, rows, now.beaten);
  if (grooves.length !== now.on.length) return null;
  const before = lifeOf(p.spine.filter((r) => r.id !== p.mine.id));
  /* once all forty five are done they are counted from nought again, so the last of them is told by the round */
  const round = now.round > before.round;
  const ring = SKILLS.find((k) => before.skills[k.id] < 9 && (now.skills[k.id] === 9 || (round && before.skills[k.id] === 8))) ?? null;
  const lesson = LESSONS.find((l) => before.lessons[l.id] < l.practices.length && (now.lessons[l.id] === l.practices.length || (round && before.lessons[l.id] === l.practices.length - 1))) ?? null;
  return { recordings: now.recordings, grooves, rows: now.on.map((id) => by.get(id)!), golds: now.golds.map((ids) => groovesOf(ids, rows)), ring: ring ? skillOf(ring.id).name : null, lesson };
}

/**
 * Where a stored one stands among all of theirs: which of the recordings on their
 * records it is, counting from nought (so which record it is on, and the colour
 * that one is pressed in), whether it is the best there has been, and whether it
 * is a boss they beat. The Log counts the same way. Null where nobody has read them, and nothing is said.
 */
export function placeOf(spine: readonly (Filed & { ethos_index: number | null })[] | null, id: string): { no: number; best: boolean; beaten: boolean } | null {
  const on = (spine ?? []).filter(isOnRecord).sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0));
  const no = on.findIndex((r) => r.id === id);
  return no < 0 ? null : { no, best: bestRecording(on)?.id === id, beaten: beatenBosses(on).has(id) };
}
