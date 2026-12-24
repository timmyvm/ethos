/**
 * What there is to earn, from measured facts only (DECISIONS #10). Every one names
 * the number it was earned on, so none of them is for turning up.
 *
 * What is earned stays earned, and each knows the recording that did it. So it is
 * worked out over every recording there has been and never the newest ninety:
 * `tallyOf` goes through them, the oldest first, and what they came to is kept on the
 * phone (lib/kept-count.ts), so they are read once and the next ones are added. The
 * best of each thing is in it too: "Your longest is 48" is said of all of them.
 *
 * The order is difficulty, the easiest first, and nothing ever says so: on You the
 * ones they have stand side by side, the hardest at the front, and under them is the
 * one that is nearest, with what it takes and how near it is (lib/you.ts). All
 * fourteen are behind the heading, for somebody who asks: what they have not done is
 * never put in front of them (DECISIONS #153).
 *
 * The pictures are components/you/pictures.tsx, by the same ids.
 */

import type { TraitId } from "@/content/traits";
import type { RepNumbers, RepRow } from "./client-data";
import { dayKey } from "./days";
import { isOnRecord } from "./life";
import { computeStreak, dayReached } from "./streak";
import { fmtRaw, measured } from "./trait-readings";

/** The recording one was won on, when that was, and the number it was won on. It outlives the recording. */
export interface Won {
  rep: string;
  at: string;
  n: number;
}

export interface Achievement {
  id: string;
  name: string;
  /** What it takes: always a number they can check. Kept short. */
  requirement: string;
  earned: boolean;
  /** How near, 0 to 1. */
  progress: number;
  /** How near in words, where there is anything to say: "Your best is 690". */
  sofar: string | null;
  /** The skill that earns it, whose next practice is the way to it; null where any recording is. */
  skill: TraitId | null;
  won: Won | null;
}

/* ------------------------------------------------------- every recording, counted */

/** As much as is read of every one of them, every time (lib/client-data.ts `fetchRepSpine`). */
type Filed = Pick<RepRow, "id" | "created_at" | "scorable"> & { ethos_index?: number | null };

/** What the phone keeps: what is won, and the best there has been of each thing that wins one. */
export interface Earned {
  /** the newest recording in it, and how many there were up to that one */
  to: string;
  of: number;
  /** the most seconds, the fewest slips and the fewest fillers a minute, or null where no recording could say */
  longest: number | null;
  slips: number | null;
  rate: number | null;
  /** the most pauses between sentences in one, the most that were held in one, and how many recordings were at 130 to 160 words a minute */
  between: number;
  held: number;
  zone: number;
  won: Readonly<Record<string, Won>>;
}
/** With what is worked out afresh every time: how many are on the record, the most days in a row there have been, and the best Ethos number. */
export interface Tally extends Earned {
  recordings: number;
  run: number;
  score: number;
}

const upTo = (all: readonly Filed[], to: string) => all.reduce((n, r) => n + (r.created_at <= to ? 1 : 0), 0);

/**
 * Whether `rows`, the newest of `all`, and what the phone has counted already are
 * every recording there is. If not, the ones before `rows` have to be read. How many
 * there were is asked as well as up to when: one that was sent late is dated the day
 * it was spoken, and one that was deleted is not there.
 */
export function isWhole(rows: readonly Filed[], all: readonly Filed[], was: Earned | null): boolean {
  return rows.length >= all.length || (was !== null && all.length - was.of <= rows.length && upTo(all, was.to) === was.of);
}
/** What the phone had, where `rows` goes on from it, and null where `rows` is gone through from the start. */
export const goesOn = <T extends Earned>(rows: readonly Filed[], all: readonly Filed[], was: T | null): T | null => (rows.length < all.length && isWhole(rows, all, was) ? was : null);

/**
 * What it all comes to, or null before there is a recording. `rows` is the oldest
 * first, and either every one of them or the newest of `all`, which then goes on from
 * where the phone had got to. What was won is won: where there are two answers for
 * when, it is the earlier one.
 */
export function tallyOf(rows: readonly RepNumbers[], { all = rows, bridged = [], was = null }: {
  all?: readonly Filed[];
  /** days nobody spoke that carry a run: a day off, or one that was kept (lib/freeze-sync.ts) */
  bridged?: Date[];
  was?: Earned | null;
} = {}): Tally | null {
  const newest = rows.at(-1);
  if (!newest) return null;
  const on = goesOn(rows, all, was);
  const best = { longest: on?.longest ?? null, slips: on?.slips ?? null, rate: on?.rate ?? null, between: on?.between ?? 0, held: on?.held ?? 0, zone: on?.zone ?? 0 };
  const won: Record<string, Won> = { ...was?.won };
  const win = (id: string, r: Filed, n: number) => { if (!won[id] || r.created_at < won[id].at) won[id] = { rep: r.id, at: r.created_at, n }; };

  if (!on) win("first", rows[0], rows[0].duration_s);
  for (const r of rows) {
    /* One that names a number is only won on a recording that measured one: a two-word one at 0 fillers a minute earned the cleanest of them. */
    if ((on && r.created_at <= on.to) || !measured(r)) continue;
    const seconds = r.duration_s;
    const rate = seconds > 0 ? r.filler_count / (seconds / 60) : 0;
    /* A row that stored no count of restarts cannot claim under 3 slips: unknown is never zero (#538). */
    const restarts = r.dimensions?.anchors?.restartCount;
    const slips = restarts == null ? null : r.filler_count + restarts;
    const between = (r.pauses ?? []).filter((p) => p.kind === "pre");
    const held = (r.pauses ?? []).filter((p) => p.kind !== "beat").length;
    best.longest = Math.max(best.longest ?? 0, seconds);
    best.rate = Math.min(best.rate ?? Infinity, rate);
    if (slips !== null) best.slips = Math.min(best.slips ?? Infinity, slips);
    best.between = Math.max(best.between, between.length);
    best.held = Math.max(best.held, held);
    if (seconds >= 60) win("minute", r, seconds);
    if (!(r.fillers ?? []).some((f) => f.word.toLowerCase() === "like")) win("nolike", r, seconds);
    if (between.length) win("between", r, between[0].len);
    if (slips !== null && slips < 3) win("under3", r, slips);
    if (rate < 3) win("clean", r, rate);
    if (between.length >= 5) win("silence", r, between.length);
    if (held >= 8) win("held", r, held);
    if (r.wpm >= 130 && r.wpm <= 160 && ++best.zone >= 5) win("zone", r, r.wpm);
  }

  /* What the days, the count and the score say, `all` has. */
  const days = all.map((r) => new Date(r.created_at));
  if (all.length >= 30) win("thirty", all[29], 30);
  for (const [id, n] of [["seven", 700], ["eight", 800]] as const) {
    const r = all.find((x) => (x.ethos_index ?? 0) >= n);
    if (r) win(id, r, r.ethos_index!);
  }
  for (const [id, n] of [["week", 7], ["fortnight", 14]] as const) {
    const day = dayReached(n, days, bridged);
    if (day) win(id, all[days.findIndex((d) => dayKey(d) === dayKey(day))], n);
  }
  return {
    to: newest.created_at,
    of: upTo(all, newest.created_at),
    ...best,
    won,
    recordings: all.filter(isOnRecord).length,
    run: computeStreak(days, undefined, bridged).longest,
    score: all.reduce((a, r) => Math.max(a, r.ethos_index ?? 0), 0),
  };
}

/* ------------------------------------------------------------------ what You says */

/** All fourteen, the easiest first. One recording can win the first four; the last three take weeks, and the fortnight is what the whole economy is built around (#28), so it closes the shelf. */
export function achievements(t: Tally | null): Achievement[] {
  const share = (n: number, of: number) => Math.min(1, n / of);
  const most = (n: number) => (n ? `Your most is ${n}` : null);
  const { longest = null, slips = null, rate = null, between = 0, held = 0, zone = 0, recordings = 0, run = 0, score = 0 } = t ?? {};
  const bestRun = run ? `Your best run is ${run}` : null;
  const bestScore = score ? `Your best is ${score}` : null;
  const one = (id: string, name: string, requirement: string, progress: number, sofar: string | null, skill: TraitId | null): Achievement => {
    const won = t?.won[id] ?? null;
    return { id, name, requirement, earned: won !== null, progress: won ? 1 : progress, sofar, skill, won };
  };
  return [
    one("first", "First words", "Talk once", 0, null, null),
    one("minute", "Full minute", "Talk for 60 seconds", share(longest ?? 0, 60), longest ? `Your longest is ${Math.floor(longest)}` : null, null),
    one("nolike", "No “like”", "A recording without “like”", 0, null, "fillers"),
    one("between", "Full stop", "Pause between two sentences", 0, null, "pause"),
    one("under3", "Under 3 slips", "Under 3 fillers and restarts in one recording", slips === null ? 0 : share(2, Math.max(slips, 2)), slips === null ? null : `Your fewest is ${slips}`, "fillers"),
    one("clean", "Squeaky clean", "Under 3 fillers a minute", rate === null ? 0 : share(3, Math.max(rate, 0.01)), rate === null ? null : `Your fewest is ${fmtRaw(rate)}`, "fillers"),
    one("silence", "Comfortable silence", "5 pauses between sentences in one recording", share(between, 5), most(between), "pause"),
    one("seven", "Ethos 700", "Score 700 or higher", share(score, 700), bestScore, null),
    one("zone", "In the zone", "5 recordings at 130 to 160 words a minute", share(zone, 5), zone ? `${zone} so far` : null, "pace"),
    one("held", "Held the room", "8 one-second pauses in one recording", share(held, 8), most(held), "pause"),
    one("week", "Seven straight", "Talk 7 days in a row", share(run, 7), bestRun, null),
    one("eight", "Ethos 800", "Score 800 or higher", share(score, 800), bestScore, null),
    one("thirty", "Thirty recordings", "Make 30 recordings", share(recordings, 30), recordings ? `${recordings} so far` : null, null),
    one("fortnight", "Fourteen straight", "Talk 14 days in a row", share(run, 14), bestRun, null),
  ];
}

const seconds = (n: number) => `${Math.floor(n)} second${Math.floor(n) === 1 ? "" : "s"}`;
/** How it was won, off the recording that won it. */
const HOW: Record<string, (n: number) => string> = {
  first: (n) => `with your first ${seconds(n)}`,
  minute: (n) => `at ${seconds(n)}`,
  nolike: (n) => `over ${seconds(n)}`,
  between: (n) => `with a pause of ${fmtRaw(n)} seconds`,
  under3: (n) => (n ? `with ${n} slip${n === 1 ? "" : "s"}` : "without a slip"),
  clean: (n) => (n ? `at ${fmtRaw(n)} fillers a minute` : "without a filler"),
  silence: (n) => `with ${n} pauses between sentences`,
  seven: (n) => `with ${n} out of 1000`,
  zone: (n) => `at ${Math.round(n)} words a minute`,
  held: (n) => `with ${n} pauses`,
  week: () => "your 7th day in a row",
  eight: (n) => `with ${n} out of 1000`,
  thirty: () => "your 30th recording",
  fortnight: () => "your 14th day in a row",
};

/** "Earned on 14 December, at 148 words a minute": the day in the phone's own words, and its year where that is not this one. */
export function earnedLine(id: string, { at, n }: Won, now: Date = new Date()): string {
  const d = new Date(at);
  return `Earned on ${d.toLocaleDateString(undefined, { day: "numeric", month: "long", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) })}, ${HOW[id](n)}`;
}
