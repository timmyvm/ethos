"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { LogEmpty } from "@/components/log/LogEmpty";
import { LogRow, LogRowGhost, useOpening } from "@/components/log/LogRow";
import { Key, KeyLink } from "@/components/press/Key";
import { art } from "@/components/press/art";
import { ErrorState } from "@/components/ui/ErrorState";
import { SkeletonRegion } from "@/components/ui/Skeleton";
import { fetchGameRounds, fetchPracticeTakes, fetchReps, fetchSaidOf, heldGameRounds, heldPracticeTakes, heldReps, heldSaidOf } from "@/lib/client-data";
import { playedGames, type GamesLogRow, type PlayedGame } from "@/lib/games-log";
import { heldGrooves } from "@/lib/kept-grooves";
import type { Said } from "@/lib/life";
import { readable, readFailureLine } from "@/lib/load";
import { dayWords } from "@/lib/log";
import { wentWrong } from "@/lib/log-held";
import { LANDED_EVENT } from "@/lib/rep-outbox";
import { curly } from "@/lib/typeset";
import { useRevalidate } from "@/lib/use-revalidate";
import { useWarm } from "@/lib/use-warm";

/** The picture each game wears on Games. */
const PICTURE: Record<string, ReactNode> = { boss: art.boss, qa: art.qa, hostile: art.horns, rush: art.sand, interview: art.brief };
/** Rounds a game shows before it is asked for the rest. */
const NEWEST = 3;

/** Both reads, or null while either is out. */
function heldLog(): GamesLogRow[] | null {
  const games = heldGameRounds();
  const takes = heldPracticeTakes();
  return games && takes ? [...games, ...takes] : null;
}

/**
 * The Games side of the Log: each game they have played, its level and its best,
 * then its rounds, in the same row as every other recording, because that is what
 * they are. Not held back by the free plan: a game's rounds are how its levels
 * open, and the boss's weeks never were.
 */
export function GamesLog() {
  const warm = useWarm();
  const [rows, setRows] = useState<GamesLogRow[] | null>(() => (warm ? heldLog() : null));
  const [said, setSaid] = useState<readonly Said[]>(() => (warm ? heldReps() ?? heldGrooves()?.rows ?? [] : []));
  const [failed, setFailed] = useState(false);
  /** Rows are on the screen: a later read is quiet, and its failure leaves them. */
  const drawn = useRef(rows !== null);

  const load = useCallback(async () => {
    setFailed(false);
    /* the newest ninety are only for the grooves, and nothing waits for them */
    fetchReps().then(setSaid, () => {});
    const read = await readable(() => Promise.all([fetchGameRounds(), fetchPracticeTakes()]));
    if (read.ok) {
      drawn.current = true;
      setRows([...read.data[0], ...read.data[1]]);
    } else if (!drawn.current) setFailed(true);
  }, []);
  useEffect(() => {
    void load();
    const on = () => void load();
    window.addEventListener(LANDED_EVENT, on);
    return () => window.removeEventListener(LANDED_EVENT, on);
  }, [load]);
  /* Looked at again after a while, or back on the network: read again, quietly. */
  useRevalidate(() => void load());

  const games = useMemo(() => (rows ? playedGames(rows) : []), [rows]);
  const have = useMemo(() => new Map(said.map((r) => [r.id, r])), [said]);
  const opening = useOpening(games[0]?.rows[0].id);

  if (failed) return <ErrorState className="mt-3" {...wentWrong("Your games")} help={readFailureLine("Your games", "the Log’s games, a read that failed").help} onRetry={() => void load()} />;
  if (rows === null) return <GamesGhost />;
  if (games.length === 0) {
    return (
      <LogEmpty title="Every round you play ends up here" body="With how it went, your level and your best.">
        <KeyLink href="/games">Pick a game</KeyLink>
      </LogEmpty>
    );
  }
  return (
    <div className="log-games" onPointerDown={opening}>
      {games.map((g) => <Played key={g.id} game={g} have={have} />)}
    </div>
  );
}

function Played({ game, have }: { game: PlayedGame; have: ReadonlyMap<string, Said> }) {
  const [all, setAll] = useState(false);
  const shown = all ? game.rows : game.rows.slice(0, NEWEST);
  /* one that is further back than the newest ninety: its groove is read by name */
  const gone = shown.filter((r) => !have.has(r.id)).map((r) => r.id);
  const [older, setOlder] = useState<readonly Said[]>(() => heldSaidOf(gone) ?? []);
  const ask = have.size > 0 ? gone.join() : "";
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
      <div className="pk-row log-game">
        <span className="art" aria-hidden="true">{PICTURE[game.id]}</span>
        <div className="min-w-0 flex-1">
          <h2 id={`log-${game.id}`} className="section-head">{game.name}</h2>
          {game.fact ? <small>{game.fact}</small> : null}
        </div>
      </div>
      <ul ref={list} role="list" className="log-stretch" style={{ "--n": shown.length } as CSSProperties}>
        {shown.map((r) => {
          const day = dayWords(r.at);
          return (
            <li key={r.id}>
              <LogRow
                id={r.id}
                href={`/rep/${r.id}`}
                title={curly(r.title)}
                day={day}
                more={r.more}
                index={r.index}
                counted={r.counted}
                beaten={r.beaten}
                top={r.best}
                of={have.get(r.id) ?? older.find((o) => o.id === r.id) ?? null}
                label={`${curly(r.said)}, ${day}, ${r.index === null ? "not scored" : `Ethos ${r.index}`}${r.counted ? ", counted" : ""}${r.beaten ? ", beaten" : ""}${r.best ? ", your best" : ""}`}
              />
            </li>
          );
        })}
      </ul>
      {rest > 0 ? <Key tone="plain" size="s" className="log-rest" onClick={() => setAll(true)}>{rest} more</Key> : null}
    </section>
  );
}

/** The side while it is read: a game's head and its three newest, twice. */
function GamesGhost() {
  return (
    <SkeletonRegion label="Loading your games" className="log-games">
      {[0, 1].map((s) => (
        <div key={s} aria-hidden="true">
          <div className="pk-row log-game">
            <span className="skeleton log-ghost-disc" />
            <span className="min-w-0 flex-1"><span className="skeleton block h-[22px] w-36 rounded-[6px]" /><span className="skeleton mt-[8px] block h-[13px] w-40 rounded-[6px]" /></span>
          </div>
          {["w-2/3", "w-3/4", "w-1/2"].map((w) => <LogRowGhost key={w} wide={w} />)}
        </div>
      ))}
    </SkeletonRegion>
  );
}
