/**
 * The record on Today, in its first frame.
 *
 * What it is drawn from is kept on the phone (lib/held.ts, rule 4), so an open has
 * the whole of it before anything is read, and an open with no network has it too:
 * a page about everything somebody has said must never come up empty.
 *
 * For each of the newest recordings: its length, when it went quiet, when an um
 * fell, and how loud it was. Times and numbers, never a word that was said, so a
 * mark is kept as when it fell, and the recording as which of the four names its marks
 * go by (`NAMES`), which is all lib/life.ts `markWord` asks: a count that is called one
 * thing in the first frame may not be called another once the rows are read.
 */

import { TRAITS, type TraitId } from "@/content/traits";
import type { RepRow } from "./client-data";
import { withoutDeleted } from "./going";
import { GROOVES_KEY, held, heldMark, hold, keepBetweenOpens } from "./held";
import { isHum, isOnRecord, type Said } from "./life";
import { weakestFirst } from "./next-practice";
import { measured, readTraitsFromRow } from "./trait-readings";

/** The record that is on and the last gold one: twice forty five. */
const KEEP = 90;

export interface KeptGrooves {
  rows: Said[];
  /** the skills from the one that needs most, so what Talk opens is the same before and after the read */
  weakest: TraitId[];
}

/** The skills from the one that needs most, off the newest recording that measured something, among the newest thirty: as far back as a reminder looks (app/api/push/cron). `rows` oldest first. */
export function weakestOf(rows: readonly RepRow[]): TraitId[] {
  const last = rows.slice(-30).reverse().find(measured);
  return last ? weakestFirst(readTraitsFromRow(last)) : [];
}

/** How loud the ones made here were, as this phone heard them, by recording. */
const loud = new Map<string, readonly number[]>();
/** The groove somebody has just seen cut is the one that is on Today, whatever the database keeps of it: it may keep no loudness at all (0044), and then it would be another groove the moment they got there. */
export const keepLoud = (id: string, voice: readonly number[] | null | undefined): void => { if (voice?.length) loud.set(id, voice); };
export const asHeard = <T extends Said>(rows: readonly T[]): T[] => rows.map((r) => (!r.voice?.length && loud.has(r.id) ? { ...r, voice: [...loud.get(r.id)!] } : r));

/** Keep what a list read brought (lib/client-data.ts fetchReps, oldest first) for the next open. `mark` is from before it was asked for. */
export function keepGrooves(rows: readonly RepRow[], mark: number): KeptGrooves {
  return hold(GROOVES_KEY, { rows: asHeard(rows.slice(-KEEP).filter(isOnRecord)), weakest: weakestOf(rows) }, mark);
}

/** What there is to draw a record from before anything is read: this visit's, or what the phone kept. */
export function heldGrooves(): KeptGrooves | null {
  const kept = held<KeptGrooves>(GROOVES_KEY);
  return kept ? { ...kept, rows: withoutDeleted(kept.rows) } : null;
}
export { heldMark };

/** Ums, ums and likes, likes, or filler words: what a recording's marks are called, by its place here, and what stands for each of them in the first two. 1 was "all of them ums" before there were four, and 0 anything else. */
const NAMES: readonly ((i: number) => string)[] = [() => "", () => "um", (i) => (i ? "like" : "um"), () => "like"];
const nameOf = (words: readonly string[]) => {
  const rest = words.filter((w) => !isHum(w));
  return !rest.length ? 1 : rest.some((w) => w.toLowerCase() !== "like") ? 0 : rest.length < words.length ? 2 : 3;
};
const nums = (v: unknown): v is number[] => Array.isArray(v) && v.every((n) => typeof n === "number" && Number.isFinite(n));
const c2 = (n: number) => Math.round(n * 100) / 100;

export function packGrooves(k: KeptGrooves): unknown {
  return {
    w: k.weakest,
    r: k.rows.map((r) => [
      r.id,
      r.created_at,
      r.lesson_id,
      c2(r.duration_s),
      (r.fillers ?? []).map((f) => c2(f.t)),
      nameOf((r.fillers ?? []).map((f) => f.word)),
      (r.pauses ?? []).flatMap((p) => [c2(p.t), c2(p.len)]),
      r.voice?.length ? r.voice : 0,
    ]),
  };
}

/** Read back only in exactly that shape; anything else is nothing kept. */
export function unpackGrooves(raw: unknown): KeptGrooves | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { w, r } = raw as { w?: unknown; r?: unknown };
  if (!Array.isArray(w) || !w.every((id) => TRAITS.some((t) => t.id === id)) || !Array.isArray(r)) return null;
  const rows: Said[] = [];
  for (const row of r) {
    if (!Array.isArray(row) || row.length !== 8) return null;
    const [id, created_at, lesson_id, duration_s, ums, name, quiet, voice] = row as unknown[];
    if (typeof id !== "string" || typeof created_at !== "string" || Number.isNaN(Date.parse(created_at))) return null;
    if ((lesson_id !== null && typeof lesson_id !== "string") || typeof duration_s !== "number") return null;
    if (!nums(ums) || !nums(quiet) || quiet.length % 2 || (voice !== 0 && !nums(voice))) return null;
    rows.push({
      id,
      created_at,
      lesson_id: lesson_id as string | null,
      duration_s,
      fillers: ums.map((t, i) => ({ word: (NAMES[name as number] ?? NAMES[0])(i), t })),
      pauses: Array.from({ length: quiet.length / 2 }, (_, i) => ({ t: quiet[i * 2], len: quiet[i * 2 + 1] })),
      voice: voice === 0 ? null : (voice as number[]),
    });
  }
  return { rows, weakest: w as TraitId[] };
}
keepBetweenOpens<KeptGrooves>(GROOVES_KEY, { save: packGrooves, load: unpackGrooves });
