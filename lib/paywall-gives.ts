/**
 * What Premium gives, in words: a name, and a second line that finishes it, so
 * somebody who has never seen the thing knows what they would get. Three of them are
 * said big on both sheets, the web's and the iPhone app's, and the rest fold under one
 * row. Each says only what Premium adds, and what App Review was told of it
 * (docs/native/app-review.md, section 3):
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

/** What somebody who has never met them is told first. */
const FIRST_THREE: readonly GiveId[] = ["scored", "games", "log"];

/**
 * What Premium gives, in the order it is read: three that are said big, and the rest
 * under a row that folds ("And three more"). What they pressed to get here comes first,
 * so nobody has to find it at the foot of a list.
 */
export interface Given {
  three: Give[];
  more: Give[];
}
function told(all: readonly Give[], first?: GiveId): Given {
  const order = [...FIRST_THREE, ...all.map((g) => g.id).filter((id) => !FIRST_THREE.includes(id))];
  const ids = first && order.includes(first) ? [first, ...order.filter((id) => id !== first)] : order;
  const rows = ids.flatMap((id) => all.find((g) => g.id === id) ?? []);
  return { three: rows.slice(0, 3), more: rows.slice(3) };
}

/** All of it; without the camera's where this device cannot record it (no iPhone app does). */
export function webGives(video: boolean, first?: GiveId): Given {
  return told([
    { id: "scored", name: SCORED_BENEFIT, more: FREE_A_DAY },
    GAMES,
    LOG,
    SKILLS,
    BOSS,
    ...(video ? [{ id: "video", name: "You on video", more: "What the camera saw, to the second" } as const] : []),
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
 * The app's: the same five. The Log's says how many recordings the whole of it holds
 * where the free one already hides some of them; otherwise, and where the read failed,
 * no figure of theirs.
 */
export function appGives(spine: SpineFacts | null, now: Date, first?: GiveId): Given {
  const hides = !!spine && spine.n > 1 && !!spine.first && outsideFreeLog(spine.first, now);
  const { three, more } = webGives(false, first);
  const log = (g: Give) => (g.id === "log" && hides ? { ...g, more: `All ${spine.n} recordings` } : g);
  return { three: three.map(log), more: more.map(log) };
}

/** The same said in one sentence, for the line under an offer: "Every recording scored, every game, your whole Log." It turns to a second line between two of them, never inside one. */
const SAID: Record<GiveId, string> = { scored: "every recording scored", games: "every game", log: "your whole Log", skills: "four more skills", boss: "any boss topic", video: "you on video" };
export function givesLine({ three }: Given): string {
  const s = three.map((g) => SAID[g.id].replaceAll(" ", "\u00a0")).join(", ");
  return `${s[0].toUpperCase()}${s.slice(1)}.`;
}
