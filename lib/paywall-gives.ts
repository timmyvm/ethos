/**
 * What Premium gives, in words: a name, and a second line that finishes it, so
 * somebody who has never seen the thing knows what they would get. The web's sheet
 * has them all, in the order people ask for them (#199); the iPhone app's has three,
 * because its headline already says the first, no iPhone records video, and its first
 * screen is for the plans. Each says only what Premium adds, and what App Review was
 * told of it (docs/native/app-review.md, section 3):
 *
 *  - every recording scored, where free scores `DAILY_GRANT` a day (#514);
 *  - what the camera saw, only where this device can record it (lib/pose-client.ts
 *    `videoOffered`): a sheet sells nothing the phone it is on cannot give (2.3.1);
 *  - the whole Log, where free shows day 1 and the last `FREE_DAYS` days of it;
 *  - the four skills the coach judges, beside the five everybody has, by name;
 *  - the weekly boss on any topic, at any time, where free runs the week's once;
 *  - the two games free plays one of a day, and more of Hostile Q&A, which is free
 *    for three rounds a day, so it is never sold as Premium's alone (#478).
 *
 * Their pictures are components/premium/Gives.tsx's.
 */
import { FREE_DAYS, SCORED_BENEFIT } from "./allowance-copy";
import { DAILY_GRANT } from "./metering";

export type GiveId = "scored" | "video" | "log" | "skills" | "boss" | "games";
export interface Give {
  id: GiveId;
  name: string;
  more: string;
}

/** What free keeps beside it: `DAILY_GRANT`, never typed. */
export const FREE_A_DAY = `Free plan: ${DAILY_GRANT} a day`;

const SKILLS: Give = { id: "skills", name: "Four more skills", more: "Structure, credibility, engagement, steadiness" };
const LOG: Give = { id: "log", name: "Your whole Log", more: "Every recording, back to day\u00a01" };
const BOSS: Give = { id: "boss", name: "The weekly boss, any day", more: "You pick the topic" };
const GAMES: Give = { id: "games", name: "Every game, every day", more: "Speed rush, Interview, more Hostile Q&A" };

/** What they pressed to get here, before the rest: nobody should have to find it at the foot of a list. */
const led = (rows: Give[], first?: GiveId): Give[] => [...rows].sort((a, b) => Number(b.id === first) - Number(a.id === first));

/** The web's six; five where this device cannot record video. */
export function webGives(video: boolean, first?: GiveId): Give[] {
  return led([
    { id: "scored", name: SCORED_BENEFIT, more: FREE_A_DAY },
    ...(video ? [{ id: "video", name: "You on video", more: "What the camera saw, to the second" } as const] : []),
    LOG,
    SKILLS,
    BOSS,
    GAMES,
  ], first);
}

/** What a screen has read of somebody's recordings: how many, and when the first was. */
export interface SpineFacts {
  n: number;
  first: Date | null;
}

/** Older than the free Log's window: its own cut, `FREE_DAYS` times 24 hours back from now (app/history). */
const outsideFreeLog = (first: Date, now: Date) => first.getTime() < now.getTime() - FREE_DAYS * 86_400_000;

/**
 * The app's three. The Log's says how many recordings the whole of it holds
 * where the free one already hides some of them; otherwise, and where the read
 * failed, no figure of theirs. Somebody who pressed the four skills on You has
 * them in the last one's place, or the sheet would never say what they asked for.
 */
export function appGives(spine: SpineFacts | null, now: Date, first?: GiveId): Give[] {
  const hides = !!spine && spine.n > 1 && !!spine.first && outsideFreeLog(spine.first, now);
  const log = hides ? { ...LOG, more: `All ${spine.n} recordings` } : LOG;
  return led(first === "skills" ? [SKILLS, log, GAMES] : [log, GAMES, BOSS], first);
}
