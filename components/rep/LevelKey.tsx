"use client";

import { Key } from "@/components/press/Key";
import { Overlay, useOverlayClose } from "@/components/ui/Overlay";
import { SheetHead } from "@/components/ui/SheetHead";
import { gameLevel, type Game, type LevelN } from "@/lib/games";
import { levelChoices } from "@/lib/round-live";

/**
 * The level a game is on, at the top right. With one level open it is only a
 * word. With more it is a small key to the ones that are open, each with what it
 * changes: a level nobody has reached is not drawn, so nothing here is a door to
 * one (and money never opens one). `open` is null until the ladder is read, and
 * until then the level stands as a word and never as a guess.
 */
export function LevelKey({ level, open, onChoose }: { level: LevelN; open: LevelN | null; onChoose: () => void }) {
  if (choicesOf(level, open).length < 2) return <p className="tip" data-level={level} style={{ fontSize: 16 }}>Level {level}</p>;
  return <Key tone="plain" size="s" data-level={level} aria-haspopup="dialog" onClick={onChoose}>Level {level}</Key>;
}

const choicesOf = (level: LevelN, open: LevelN | null) => (open === null ? [level] : levelChoices(Math.max(open, level) as LevelN));

/** The levels that are open, each with what it changes and what it pays. Pressing one is choosing it. */
export function LevelSheet({ game, level, open, pays, onPick, onClose }: { game: Game; level: LevelN; open: LevelN | null; /** "×1.25 XP" */ pays: (n: LevelN) => string | null; onPick: (n: LevelN) => void; onClose: () => void }) {
  return (
    <Overlay label="Which level?" className="w-full max-w-[var(--app)]" onClose={onClose}>
      <Levels {...{ game, level, open, pays, onPick, onClose }} />
    </Overlay>
  );
}

function Levels({ game, level, open, pays, onPick, onClose }: Parameters<typeof LevelSheet>[0]) {
  const close = useOverlayClose(onClose);
  return (
    <div style={{ padding: "0 var(--gutter) calc(16px + var(--safe-b))" }}>
      <SheetHead title="Which level?" onClose={onClose} />
      <div className="mt-4 flex flex-col gap-3">
        {choicesOf(level, open).map((n) => (
          <button key={n} type="button" className="choice" data-on={n === level ? "" : undefined} aria-current={n === level ? "true" : undefined} onClick={() => { if (n !== level) onPick(n); close(); }}>
            <span className="min-w-0">Level {n}<small>{gameLevel(game, n).condition}</small></span>
            {pays(n) ? <span className="aside">{pays(n)}</span> : null}
          </button>
        ))}
      </div>
    </div>
  );
}
