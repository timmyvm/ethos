/**
 * The days in a row, one by one, as his tail shows them (components/demos/TailSheet.tsx):
 * which day each stripe is, what was said on it, and which of them nobody spoke on. Worked
 * out from the recordings and from what covered a missed day (lib/streak.ts), and never
 * stored. It counts as the number beside it does: a day something covered is a stripe with
 * nothing in it, and adds nothing.
 */

import { freeFrom } from "@/lib/allowance-copy";
import { heldPremium, heldReps, heldSpine } from "@/lib/client-data";
import { heldFreezes } from "@/lib/freeze-sync";
import { clock } from "@/lib/home";
import { isOnRecord } from "@/lib/life";
import { dayWords } from "@/lib/log";

/** `spoke` that day; a day `off` covered it; two recordings the day after `kept` it; or it is today, and `open`. */
export type DayHow = "spoke" | "off" | "kept" | "open";
export interface TailDay {
  /** midnight of it, on this phone */
  at: Date;
  how: DayHow;
  /** the longest thing said on it, and how long that was, where the phone knows */
  rep: string | null;
  seconds: number | null;
  /** and whether their plan opens it */
  opens: boolean;
}
export interface TailRun {
  /** the days in a row: the stripes that are full */
  days: number;
  best: number;
  /** every stripe, the oldest first */
  all: TailDay[];
}

type Spoken = { id: string; created_at: string; scorable?: boolean | null };
interface From {
  spine: readonly Spoken[];
  /** the newest of them, whole: how long each was */
  rows?: readonly (Spoken & { duration_s: number })[] | null;
  frozenDays?: readonly Date[];
  keptDays?: readonly Date[];
  best?: number;
  /** null is not known, and is never free */
  premium?: boolean | null;
  now?: Date;
}

const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const back = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - n);
const key = (d: Date) => midnight(d).getTime();

/** The run that is alive now, a day at a time back from today, for as long as every day was spoken or covered. */
export function tailRun({ spine, rows = [], frozenDays = [], keptDays = [], best = 0, premium = null, now = new Date() }: From): TailRun {
  const said = new Map<number, Spoken[]>();
  for (const r of spine) { const k = key(new Date(r.created_at)); said.set(k, [...(said.get(k) ?? []), r]); }
  const long = new Map((rows ?? []).map((r) => [r.id, r.duration_s]));
  const [off, kept] = [new Set(frozenDays.map(key)), new Set(keptDays.map(key))];
  const newest = spine.reduce<Spoken | null>((a, r) => (!a || r.created_at > a.created_at ? r : a), null);
  /* what the Log shows them on the plan they have (lib/log.ts `logList`): the last days of it, whole, and day 1 */
  const edge = premium === false ? freeFrom(now).getTime() : -Infinity;
  const one = spine.reduce<Spoken | null>((a, r) => (isOnRecord(r) && (!a || r.created_at < a.created_at) ? r : a), null), dayOne = one && key(new Date(one.created_at));
  const all: TailDay[] = [];
  for (let i = 0; ; i++) {
    const at = back(now, i);
    const here = said.get(key(at));
    if (here) {
      const most = here.reduce((a, r) => ((long.get(r.id) ?? 0) > (long.get(a.id) ?? 0) ? r : a));
      all.push({ at, how: "spoke", rep: most.id, seconds: long.get(most.id) ?? null, opens: most === newest || new Date(most.created_at).getTime() >= edge || key(at) === dayOne });
    } else if (off.has(key(at))) all.push({ at, how: "off", rep: null, seconds: null, opens: false });
    else if (kept.has(key(at))) all.push({ at, how: "kept", rep: null, seconds: null, opens: false });
    /* today is not missed until midnight */
    else if (i === 0) all.push({ at, how: "open", rep: null, seconds: null, opens: false });
    else break;
  }
  all.reverse();
  /* a run begins with a day somebody spoke, and with none there is nothing for today to be the next of */
  while (all.length && all[0].how !== "spoke") all.shift();
  const days = all.filter((d) => d.how === "spoke").length;
  return { days, best: Math.max(best, days), all };
}

/** The same, from what this phone last read. Null when it has read nothing yet. */
export function heldTail(now = new Date()): TailRun | null {
  const spine = heldSpine();
  if (!spine) return null;
  const run = heldFreezes();
  return tailRun({ spine, rows: heldReps(), frozenDays: run?.frozenDays, keptDays: run?.keptDays, best: run?.streak.longest, premium: heldPremium(), now });
}

const WORDS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen"];
/** What is said on the day four weeks are full: how long that is, and how many bands there are on it now. */
export function wovenSays(bands: number): string {
  const weeks = bands * 4;
  const said = WORDS[weeks] ?? String(weeks);
  return `${said[0].toUpperCase()}${said.slice(1)} weeks.\nThat’s ${WORDS[bands] ?? bands} ${bands === 1 ? "band" : "bands"} woven.`;
}

/** What the line under the tail says of a day. */
export function daySays({ at, how, seconds }: TailDay, now = new Date()): string {
  const day = dayWords(at.toISOString(), now);
  if (how === "open") return "Today, not yet";
  if (how === "off") return `${day}, saved by a day off`;
  if (how === "kept") return `${day}, saved by two recordings`;
  return seconds === null ? day : `${day}, ${clock(seconds)}`;
}
