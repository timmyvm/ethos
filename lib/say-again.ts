/**
 * Whether an old recording that came to nothing can be said again now (app/rep/[id]).
 * A round of a Premium game is only offered where it is theirs to play: from the
 * recorder anybody else is sent on to Games (app/rep/page.tsx, `locked`), so a key
 * that says "Say it again" would take them somewhere else without a word.
 */

import { dayKey } from "./days";
import { gameById, gameOpen, needsPremium } from "./games";
import { roundsToday, type LadderRow } from "./ladder";

/** `premium` is null where the plan is not known, and that is never held against them. */
export function canSayAgain(filed: string | null | undefined, p: { premium: boolean | null; rounds: readonly LadderRow[]; now?: Date }): boolean {
  const game = gameById(/^game:([^:]+)/.exec(filed ?? "")?.[1]);
  if (!game || !needsPremium(game) || p.premium !== false) return true;
  const now = p.now ?? new Date();
  return gameOpen(game, { premium: false, dayKey: dayKey(now), roundsTodayOfGame: roundsToday(p.rounds, game.id, now) });
}
