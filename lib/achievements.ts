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
 * newest three they have stand side by side, and under them is the one that is nearest,
 * with what it takes and how near it is (lib/you.ts). All fourteen are behind the
 * heading, for somebody who asks: what they have not done is never put in front of
 * them (DECISIONS #153).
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
  /** Short enough to stand on one line under a picture, but for the one that has to say what it counted. */
  name: string;
  /** What it takes, whole: always a number they can check. */
  requirement: string;
  /** The same on one line of a list. */
  rule: string;
  earned: boolean;
  /** How near, 0 to 1. */
  progress: number;
  /** How near in words, where there is anything to say: "Your best is 690". */
  sofar: string | null;
  /** And as a count, where it is one: "5 of 8". */
  far: string | null;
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
/** With what is worked out afresh every time: how many are on the record, the most days in a row there have been, and the best score. */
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
    /* A row that stored no count of restarts cannot claim to have had few of them: unknown is never zero (#538). */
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
  const { longest = null, slips = null, rate = null, between = 0, held = 0, zone = 0, recordings = 0, run = 0, score = 0 } = t ?? {};
  const most = (n: number) => (n ? `Your most is ${n}` : null);
  /** one that is a count of so many: how far along it is, both ways of saying so */
  const count = (n: number, of: number, sofar: string | null) => ({ progress: Math.min(1, n / of), far: n ? `${Math.min(n, of)} of ${of}` : null, sofar });
  const bestRun = run ? `Your best run is ${run}` : null;
  const bestScore = score ? `Your best is ${score}` : null;
  const talked = Math.floor(longest ?? 0);
  const one = (id: string, name: string, requirement: string, skill: TraitId | null, near: { progress: number; sofar?: string | null; far?: string | null; rule?: string } = { progress: 0 }): Achievement => {
    const won = t?.won[id] ?? null;
    return { id, name, requirement, rule: near.rule ?? requirement, earned: won !== null, progress: won ? 1 : near.progress, sofar: near.sofar ?? null, far: near.far ?? null, skill, won };
  };
  return [
    one("first", "First words", "Talk once", null),
    one("minute", "Full minute", "Talk for 60 seconds", null, count(talked, 60, talked ? `Your longest is ${talked}` : null)),
    one("nolike", "No “like”", "A recording without “like”", "fillers"),
    one("between", "Full stop", "Pause between two sentences", "pause"),
    one("under3", "Under three in all", "Under 3 ums, likes and restarts in one recording", "fillers", { rule: "Under 3 ums, likes and restarts", progress: slips === null ? 0 : 2 / Math.max(slips, 2), sofar: slips === null ? null : `Your fewest is ${slips}` }),
    one("clean", "Clean minute", "Under 3 ums and likes a minute", "fillers", { progress: rate === null ? 0 : Math.min(1, 3 / Math.max(rate, 0.01)), sofar: rate === null ? null : `Your fewest is ${fmtRaw(rate)}` }),
    one("silence", "Clean pauses", "5 pauses between sentences in one recording", "pause", { ...count(between, 5, most(between)), rule: "5 pauses between sentences" }),
    one("seven", "Seven hundred", "Score 700 or higher", null, count(score, 700, bestScore)),
    one("zone", "Steady pace", "5 recordings at 130 to 160 words a minute", "pace", { ...count(zone, 5, zone ? `${zone} so far` : null), rule: "5 at 130 to 160 words a minute" }),
    one("held", "Held the room", "8 one-second pauses in one recording", "pause", { ...count(held, 8, most(held)), rule: "8 one-second pauses" }),
    one("week", "A full week", "Talk 7 days in a row", null, count(run, 7, bestRun)),
    one("eight", "Eight hundred", "Score 800 or higher", null, count(score, 800, bestScore)),
    one("thirty", "30 recordings", "Make 30 recordings", null, count(recordings, 30, recordings ? `${recordings} so far` : null)),
    one("fortnight", "A fortnight", "Talk 14 days in a row", null, count(run, 14, bestRun)),
  ];
}

const seconds = (n: number) => `${Math.floor(n)} second${Math.floor(n) === 1 ? "" : "s"}`;
/** How it was won, off the recording that won it. */
const HOW: Record<string, (n: number) => string> = {
  first: (n) => `with your first ${seconds(n)}`,
  minute: (n) => `with ${seconds(n)} of talking`,
  nolike: (n) => `with ${seconds(n)} and not one “like”`,
  between: (n) => `with a pause of ${fmtRaw(n)} seconds after a full sentence`,
  under3: (n) => (n ? `with ${n} in all` : "with none at all"),
  clean: (n) => (n ? `at ${fmtRaw(n)} ums and likes a minute` : "without one um"),
  silence: (n) => `with ${n} pauses between sentences`,
  seven: (n) => `with a score of ${n}`,
  zone: (n) => `your 5th, at ${Math.round(n)} words a minute`,
  held: (n) => `with ${n} pauses, each held for a second or so`,
  week: () => "your 7th day in a row",
  eight: (n) => `with a score of ${n}`,
  thirty: () => "your 30th recording",
  fortnight: () => "your 14th day in a row",
};

/** "Earned on 14 December, at 148 words a minute": the day in the phone's own words, its year where that is not this one, and the number that did it. */
export function earnedLine(id: string, { at, n }: Won, now: Date = new Date()): string {
  const d = new Date(at);
  return `Earned on ${d.toLocaleDateString(undefined, { day: "numeric", month: "long", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) })}, ${HOW[id](n)}`;
}
