"use client";

/**
 * What stands in the rooms three of the games are played in: Interrupted is a door he is
 * behind (Door.tsx), Speed rush a glass he is being buried in (Glass.tsx), and Interview a
 * table with two people nobody can read and him between them (Panel.tsx). The recorder is one
 * screen (app/rep/page.tsx), and a game is that screen with a room round it
 * (components/rep/Room.tsx), which has the wall, the ledge and the front of it. A daily
 * recording, a lesson and the boss have none. Hostile Q&A and the man with the pen have pages
 * of their own.
 *
 * Each one is drawn in the phone's own points for the room there is (lib/game-sets.ts), so a
 * line is as thick on a small phone as on a big one, and nothing in it is squashed.
 *
 * What stands on its tile in Games as well has the name it has there (`data-lands`), and what
 * goes with it is in one group with it (`data-along`): components/press/carry.ts takes the one
 * to the other, and back.
 */

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { landIn } from "@/components/press/carry";
import type { LevelN } from "@/lib/games";
import { Door } from "./Door";
import { Glass } from "./Glass";
import { Panel } from "./Panel";

export interface StageSet {
  game: "qa" | "rush" | "interview";
  level: LevelN;
  /** the longest it runs, in seconds */
  cap: number;
  /** before anybody talks, while the phone opens its mic, and while they talk */
  state: "ready" | "opening" | "live";
  /** how long they have talked, on the clock's own seconds */
  seconds: number;
  /** what he has cut in with, for as long as it is up, and whether he is saying it */
  cutIn: string | null;
  talking: boolean;
  /** a sheet is over it: what moves for the look of it stands still, and the seconds go on, because a round does not wait */
  held?: boolean;
  /** how loud they are this moment, 0 to 1, for his ears */
  voice?: { current: number };
  /** their own picture is up on the ledge at the left, and the figures go over it */
  seen?: boolean;
  /** how much wall there is, while he says it, between the foot of what he cut in with and the top of the room */
  free?: number;
}
/** A set, and the room there is for it. */
export interface Placed { set: StageSet; w: number; h: number }

const SETS = { qa: Door, rush: Glass, interview: Panel } as const;

export function GameSet(set: StageSet): ReactNode {
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<{ w: number; h: number } | null>(null);
  /* before it is painted, and again whenever the words over it take more of the page or less */
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const look = () => setRoom((was) => (was?.w === el.clientWidth && was.h === el.clientHeight ? was : { w: el.clientWidth, h: el.clientHeight }));
    look();
    const watch = new ResizeObserver(look);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const Set = SETS[set.game], stands = !!room && room.h > 40;
  /* it is there, and what was on the tile they pressed may go to it */
  useLayoutEffect(() => { if (stands) landIn(box.current); }, [stands]);
  return <div ref={box} className="set" data-of={set.game} data-state={set.state} data-held={set.held ? "" : undefined}>{room && stands ? <Set set={set} w={room.w} h={room.h} /> : null}</div>;
}
