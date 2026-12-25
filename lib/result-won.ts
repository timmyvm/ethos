/**
 * What one recording won, for the record it goes on (components/result/Groove.tsx,
 * lib/groove-note.ts): the badge it earned, and the level it took a skill to. Both are
 * worked out for You already (lib/achievements.ts, lib/traits.ts); here they are said once,
 * at the moment, and only the rarest of them.
 */

import { achievements, isWhole, tallyOf, type Achievement, type Earned } from "./achievements";
import type { RepNumbers, RepSpine } from "./client-data";
import type { LevelUp, TraitKey } from "./traits";

/** What it says beside one: what it takes, and what they had. */
export interface Badge { id: string; name: string; line: string; /** one that nearly everybody has within a week: a boss cut in gold goes before it */ easy: boolean }

const n1 = (n: number) => String(Math.round(n * 10) / 10);
const LINE: Record<string, (n: number) => string> = {
  first: () => "Talk once. That was it.",
  minute: (n) => `A whole minute of talking. You did ${Math.floor(n)} seconds.`,
  nolike: (n) => `${Math.floor(n)} seconds, and not one “like” in them.`,
  between: (n) => `A pause between two sentences. Yours was ${n1(n)} seconds.`,
  under3: (n) => `Under 3 fillers and restarts. You had ${n ? n : "none"}.`,
  clean: (n) => `Under 3 fillers a minute. You had ${n ? n1(n) : "none"}.`,
  silence: (n) => `5 pauses between sentences. You had ${n}.`,
  seven: (n) => `A number of 700 or more. You got ${n}.`,
  zone: () => "5 recordings at 130 to 160 words a minute. That’s the fifth.",
  held: (n) => `8 one-second pauses in one recording. You had ${n}.`,
  eight: (n) => `A number of 800 or more. You got ${n}.`,
  thirty: () => "30 recordings. That was the thirtieth.",
};
/** These are read off every recording there has been; the rest only off the ones that are to hand. */
const FROM_ALL = new Set(["seven", "eight", "thirty"]);
/** Nearly everybody has these on their first, and a first has more to say than that. */
const EASY = new Set(["first", "minute", "nolike", "between"]);

/**
 * The hardest badge that this recording is the one it was won on, or null. The days in a row
 * have theirs said by his tail, on the way out. `reps` and `spine` are the oldest first, with this one in.
 */
export function badgeNow(p: { id: string; reps: readonly RepNumbers[]; spine: readonly RepSpine[]; /** what this phone has counted before the ones in `reps` (lib/kept-count.ts) */ was: Earned | null }): Badge | null {
  const { id, reps, spine, was } = p;
  if (!reps.length || !spine.length) return null;
  const whole = isWhole(reps, spine, was);
  const won = achievements(tallyOf(reps, { all: spine, was: whole ? was : null })).filter((a: Achievement) => a.won?.rep === id && LINE[a.id] && (whole || FROM_ALL.has(a.id)) && !(spine.length === 1 && EASY.has(a.id)));
  const top = won[won.length - 1];
  return top ? { id: top.id, name: top.name, line: LINE[top.id](top.won!.n), easy: EASY.has(top.id) } : null;
}

/** A level said as what it is a level of, so “Restarts” going up can never read as more of them. */
const BETTER: Record<TraitKey, string> = {
  fillers: "Fewer fillers",
  pause: "Cleaner pauses",
  repairs: "Fewer sentence restarts",
  pace: "Steadier pace",
  range: "More variety",
  structure: "Clearer structure",
  credibility: "Easier to believe",
  engagement: "Harder to ignore",
  confidence: "Steadier voice",
};
/** Further off than this and it is not a thing to look forward to. */
const NEAR = 9;

/** The level it took a skill to: the skill they practised before any other. */
export function levelNow(ups: readonly LevelUp[] | null | undefined, practised: TraitKey | null): { title: string; line: string | null } | null {
  const up = ups?.find((u) => u.key === practised) ?? ups?.[0];
  if (!up) return null;
  return { title: `${BETTER[up.key]}, level\u00a0${up.to}`, line: up.more <= NEAR ? `${up.more === 1 ? "One" : up.more} more like this one for level ${up.to + 1}.` : null };
}
