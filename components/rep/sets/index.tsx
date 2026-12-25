"use client";

/**
 * The rooms three of the games are played in: Interrupted, Speed rush and Interview. The
 * recorder is one screen (app/rep/page.tsx), and a game is that screen with a set on its
 * stage: it stands behind the line, the clock and Demos (components/rep/Stage.tsx), and says
 * with a picture what the line of advice used to say with words. A daily recording, a lesson
 * and the boss have none. Hostile Q&A and the man with the pen have pages of their own.
 */

import type { ReactNode } from "react";
import type { LevelN } from "@/lib/games";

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
}

export function GameSet(set: StageSet): ReactNode {
  void set;
  return null;
}
