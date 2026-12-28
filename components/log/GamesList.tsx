"use client";

import { useCallback, type ReactNode } from "react";
import { Months } from "@/components/log/LogList";
import { LogRow, LogRowGhost, mid } from "@/components/log/LogRow";
import { art } from "@/components/press/art";
import { SkeletonRegion } from "@/components/ui/Skeleton";
import type { Said } from "@/lib/life";
import { dayWords } from "@/lib/log";
import type { Played } from "@/lib/log-games";
import { curly } from "@/lib/typeset";

/** The cover each game has on Games, at the size of a record. */
const COVER: Record<string, ReactNode> = { qa: art.qa, hostile: art.horns, rush: art.sand, interview: art.brief };
/** The boss's is him, and one they beat is gold, as its groove is. */
const [BEATEN, STANDING] = [true, false].map((won) => <span key={String(won)} className="log-boss" data-beaten={won ? "" : undefined}>{art.boss}</span>);

/** "Interrupted, held it": which game it was, and how it went. One of Hostile Q&A that was left before the verdict has nothing to be called by but the game, so that is not said twice. */
export function wentSays({ name, title, verdict }: Pick<Played, "name" | "title" | "verdict">): string {
  const how = verdict && curly(verdict);
  if (title === name) return how ?? "No verdict";
  /* in the middle of a line only a name keeps its capital */
  return how ? `${name}, ${how.charAt(0).toLowerCase()}${how.slice(1)}` : name;
}

/**
 * The games' side of the Log: every one they have played, the newest first, in the same
 * row as any other recording, because that is what it is. What it was about is its name,
 * its sleeve is the game's own cover, and its number is the game's own.
 */
export function GamesList({ rows, now, onOpen, ...s }: { rows: readonly Played[]; said: ReadonlyMap<string, Said>; read: boolean; now: Date; turn: string; deep: boolean; onOpen: () => void; onMonth: (name: string | null) => void }) {
  const row = useCallback((r: Played, of: Said | null, over: "month" | "day 1" | null) => {
    const title = curly(r.title), went = wentSays(r);
    const day = dayWords(r.created_at, now, over === "month" && new Date(r.created_at).getFullYear() !== now.getFullYear());
    return (
      <LogRow
        id={r.id}
        href={`/rep/${r.id}`}
        title={title}
        went={went}
        under={day}
        proud={r.best ? "your best" : null}
        number={r.number}
        sleeve={r.game === "boss" ? (r.won ? BEATEN : STANDING) : COVER[r.game]}
        won={r.won}
        of={of}
        onOpen={onOpen}
        label={[title, went, r.won ? "won" : null, r.number, mid(day), r.best ? "your best" : null].filter(Boolean).join(", ")}
      />
    );
  }, [now, onOpen]);
  return <Months rows={rows} now={now} row={row} {...s} />;
}

/** The side while it is read: where the first three of them will be. */
export const GamesGhost = () => (
  <SkeletonRegion label="Loading your games" className="log-list">
    <div className="log-stretch">{[["74%", 168, 92], ["82%", "46%", 150, 104], ["66%", 186, 92]].map((lines, i) => <LogRowGhost key={i} sleeve lines={lines} />)}</div>
  </SkeletonRegion>
);
