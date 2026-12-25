/**
 * What Premium gives, in words: a name, and a second line that finishes it, so
 * somebody who has never seen the thing knows what they would get. Four of them stand
 * up in a crate at the top of both sheets, the web's and the iPhone app's
 * (components/premium/Crate.tsx), and whatever did not fit in it is a line further down.
 * Each says only what Premium adds, and what App Review was told of it
 * (docs/native/app-review.md, section 3):
 *
 *  - every recording scored, where free scores `DAILY_GRANT` a day (#514);
 *  - the two games free plays one of a day, and more of Hostile Q&A, which is free
 *    for three rounds a day, so it is never sold as Premium's alone (#478);
 *  - the whole Log, where free shows day 1 and the last `FREE_DAYS` days of it;
 *  - the four skills the coach judges, beside the five everybody has, said as what each is
 *    (their names are on You and mean nothing to somebody who has not met them);
 *  - the weekly boss on any topic, at any time, where free runs the week's once;
 *  - what the camera saw, only where this device can record it (lib/pose-client.ts
 *    `videoOffered`): a sheet sells nothing the phone it is on cannot give (2.3.1).
 */
import { FREE_DAYS, SCORED_BENEFIT } from "./allowance-copy";
import { DAILY_GRANT } from "./metering";

export type GiveId = "scored" | "video" | "log" | "skills" | "boss" | "games";
export interface Give {
  id: GiveId;
  name: string;
  /** How many of theirs it is about ("82 recordings"), where that says something. It stands after the name if there is room for it. */
  count?: string;
  more: string;
}

/** What free gives, in the numbers the app keeps, so nobody has to buy anything to find out what they have. */
export const FREE_GIVES = `Free: ${DAILY_GRANT} scores a\u00a0day, ${FREE_DAYS} days of your\u00a0Log`;

const SCORED: Give = { id: "scored", name: SCORED_BENEFIT, more: `The free plan scores ${DAILY_GRANT} a\u00a0day` };
const GAMES: Give = { id: "games", name: "Every game, every day", more: "Speed rush, Interview, and more Hostile\u00a0Q&A" };
const LOG: Give = { id: "log", name: "Your whole Log", more: "Every recording, back to day\u00a01" };
const SKILLS: Give = { id: "skills", name: "Four more skills", more: "How clear, believable, gripping and steady you are" };
const BOSS: Give = { id: "boss", name: "The weekly boss, any day", more: "You pick the topic" };
const VIDEO: Give = { id: "video", name: "What the camera saw", more: "You on video, to the second" };

/** How many stand in the crate. */
const IN_THE_CRATE = 4;

/**
 * What Premium gives, in the order it is read: what stands in the crate, and what is said
 * under it. What they pressed to get here is the first of them, so nobody has to look for
 * it, and what the sheet's own name has said already (`said`) is not said again.
 */
export interface Given {
  crate: Give[];
  rest: Give[];
}
function told(all: readonly Give[], first?: GiveId, said?: GiveId): Given {
  const left = all.filter((g) => g.id !== said);
  const rows = [...left.filter((g) => g.id === first), ...left.filter((g) => g.id !== first)];
  return { crate: rows.slice(0, IN_THE_CRATE), rest: rows.slice(IN_THE_CRATE) };
}

/** All of it; without the camera's where this device cannot record it (no iPhone app does). */
export const webGives = (video: boolean, first?: GiveId): Given => told([SCORED, GAMES, LOG, SKILLS, BOSS, ...(video ? [VIDEO] : [])], first);

/** What a screen has read of somebody's recordings: how many, and when the first was. */
export interface SpineFacts {
  n: number;
  first: Date | null;
}

/** Fewer than this are no reason to buy anything, and are not held up as one. */
const WORTH_COUNTING = 10;
/** Older than the free Log's window: its own cut, `FREE_DAYS` times 24 hours back from now (app/history). */
const outsideFreeLog = (first: Date, now: Date) => first.getTime() < now.getTime() - FREE_DAYS * 86_400_000;

/**
 * The app's: the same five. The Log's says how many recordings the whole of it holds, from
 * ten on and where the free one already hides some of them; otherwise, and where the read
 * failed, no figure of theirs.
 */
export function appGives(spine: SpineFacts | null, now: Date, first?: GiveId, said?: GiveId): Given {
  const counts = !!spine && spine.n >= WORTH_COUNTING && !!spine.first && outsideFreeLog(spine.first, now);
  return told([SCORED, GAMES, counts ? { ...LOG, count: `${spine.n} recordings` } : LOG, SKILLS, BOSS], first, said);
}
