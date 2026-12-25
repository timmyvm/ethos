"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { LogRow, LogRowGhost, mid, useOpening } from "@/components/log/LogRow";
import { Key } from "@/components/press/Key";
import { art } from "@/components/press/art";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { fetchSaidOf, heldSaidOf } from "@/lib/client-data";
import type { Said } from "@/lib/life";
import { dayWords } from "@/lib/log";
import type { Played, PlayedGame } from "@/lib/log-games";
import { curly } from "@/lib/typeset";

/** The picture each game wears on Games. */
const PICTURE: Record<string, ReactNode> = { boss: art.boss, qa: art.qa, hostile: art.horns, rush: art.sand, interview: art.brief };
/** Times a game shows before it is asked for the rest. */
const NEWEST = 3;

/** How it went and when, as a row says it under what they talked about. */
export const wentWhen = (r: Pick<Played, "verdict" | "at">, now: Date): string => {
  const day = dayWords(r.at, now);
  return r.verdict ? `${curly(r.verdict)}, ${mid(day)}` : day;
};

/**
 * The games' side of the Log: each game they have played and how far up it they are, then
 * each time they played it, in the same row as every other recording, because that is what
 * they are. Its number is the game's own.
 */
export function GamesList({ games, said, now, onOpen }: { games: readonly PlayedGame[]; said: ReadonlyMap<string, Said>; now: Date; onOpen: () => void }) {
  const opening = useOpening(games[0]?.rows[0].id);
  return <div className="log-games" onPointerDown={opening}>{games.map((g) => <Game key={g.id} game={g} said={said} now={now} onOpen={onOpen} />)}</div>;
}

function Game({ game, said, now, onOpen }: { game: PlayedGame; said: ReadonlyMap<string, Said>; now: Date; onOpen: () => void }) {
  const [all, setAll] = useState(false);
  const shown = all ? game.rows : game.rows.slice(0, NEWEST);
  /* one that is further back than the newest ninety: its groove is read by name */
  const gone = useMemo(() => shown.filter((r) => !said.has(r.id)).map((r) => r.id).join(), [shown, said]);
  const [older, setOlder] = useState<readonly Said[]>(() => (gone ? heldSaidOf(gone.split(",")) : null) ?? []);
  const ask = said.size > 0 ? gone : "";
  useEffect(() => {
    if (!ask) return;
    let live = true;
    fetchSaidOf(ask.split(",")).then((got) => { if (live) setOlder(got); }, () => {});
    return () => { live = false; };
  }, [ask]);
  const rest = game.rows.length - shown.length;
  /* the key that was pressed has gone: the keyboard is on the first of what it brought */
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => { if (all) list.current?.querySelectorAll<HTMLElement>("a")[NEWEST]?.focus({ preventScroll: true }); }, [all]);
  return (
    <section aria-labelledby={`log-${game.id}`} data-game={game.id}>
      <div className="log-game">
        <span className="art" aria-hidden="true">{PICTURE[game.id]}</span>
        <h2 id={`log-${game.id}`} className="section-head">{game.name}</h2>
        {game.fact ? <span className="log-fact" data-gold={game.fact === "Mastered" ? "" : undefined}>{game.fact}</span> : null}
      </div>
      <ul ref={list} role="list" className="log-stretch">
        {shown.map((r) => {
          const title = curly(r.title);
          return (
            <li key={r.id}>
              <LogRow
                id={r.id}
                href={`/rep/${r.id}`}
                title={title}
                under={wentWhen(r, now)}
                number={r.number}
                won={r.won}
                best={r.best}
                of={said.get(r.id) ?? older.find((o) => o.id === r.id) ?? null}
                onOpen={onOpen}
                label={[title, game.name, r.verdict && curly(r.verdict), dayWords(r.at, now), r.number, r.best ? "your best" : null].filter(Boolean).join(", ")}
              />
            </li>
          );
        })}
      </ul>
      {rest > 0 ? <Key tone="plain" size="s" className="log-rest" onClick={() => setAll(true)}>{rest} more</Key> : null}
    </section>
  );
}

/** The side while it is read: a game and its three newest, twice. */
export const GamesGhost = () => (
  <SkeletonRegion label="Loading your games" className="log-games">
    {[0, 1].map((s) => (
      <div key={s} aria-hidden="true">
        <div className="log-game"><Skeleton shape="disc" className="art" /><Skeleton type="section-head" lines={[150]} /></div>
        {[["74%", 120], ["62%", 140], ["70%", 110]].map((lines, i) => <LogRowGhost key={i} lines={lines} />)}
      </div>
    ))}
  </SkeletonRegion>
);
