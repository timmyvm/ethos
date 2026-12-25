"use client";

/**
 * What the games' side of the Log knows, and when (components/log/GamesList.tsx draws
 * it). It is read when somebody first turns to it, and before that while nobody is
 * waiting for anything, so that turning to it is a turn and not a wait. The reads run
 * again behind what is drawn, and one that fails leaves it alone.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchGameRounds, fetchPracticeTakes, heldGameRounds, heldPracticeTakes } from "@/lib/client-data";
import { whenIdle } from "@/lib/first-draw";
import { readable } from "@/lib/load";
import { everyGame, playedGames, type GameTake } from "@/lib/log-games";
import { LANDED_EVENT } from "@/lib/rep-outbox";
import { useRevalidate } from "@/lib/use-revalidate";
import { useWarm } from "@/lib/use-warm";

/** Both reads, or null while either is out. */
function heldGames(): GameTake[] | null {
  const rounds = heldGameRounds();
  const takes = heldPracticeTakes();
  return rounds && takes ? [...rounds, ...takes] : null;
}
/** Long after the page itself has been read. */
const BEHIND_MS = 2500;

export function useGames(/** they are looking at it */ on: boolean) {
  const warm = useWarm();
  const [rows, setRows] = useState<GameTake[] | null>(() => (warm ? heldGames() : null));
  const [failed, setFailed] = useState(false);
  /** Rows are on the screen: a later read is quiet, and its failure leaves them. */
  const drawn = useRef(rows !== null);
  const asked = useRef(false);

  const load = useCallback(async () => {
    asked.current = true;
    if (drawn.current === false) setFailed(false);
    const read = await readable(() => Promise.all([fetchGameRounds(), fetchPracticeTakes()]));
    if (read.ok) {
      drawn.current = true;
      setFailed(false);
      setRows([...read.data[0], ...read.data[1]]);
    } else if (!drawn.current) setFailed(true);
  }, []);
  /* somebody has turned to it */
  useEffect(() => { if (on && !asked.current) void load(); }, [on, load]);
  useEffect(() => whenIdle(() => { if (!asked.current) void load(); }, BEHIND_MS), [load]);
  useEffect(() => {
    const again = () => { if (asked.current) void load(); };
    window.addEventListener(LANDED_EVENT, again);
    return () => window.removeEventListener(LANDED_EVENT, again);
  }, [load]);
  /* Looked at again after a while, or back on the network: read again, quietly. */
  useRevalidate(() => { if (asked.current) void load(); });

  const games = useMemo(() => (rows ? playedGames(rows) : []), [rows]);
  const played = useMemo(() => everyGame(games), [games]);
  return { reading: rows === null && !failed, failed, known: rows !== null, games, played, retry: load };
}
