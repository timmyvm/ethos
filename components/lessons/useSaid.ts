"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { fetchReps, fetchRepSpine, heldReps, heldSpine, type RepRow, type RepSpine } from "@/lib/client-data";
import { heldMark, restoreHeld } from "@/lib/held";
import { heldGrooves, keepGrooves } from "@/lib/kept-grooves";
import type { Said } from "@/lib/life";
import { readable } from "@/lib/load";
import { useOnline } from "@/lib/use-online";
import { useRevalidate } from "@/lib/use-revalidate";
import { useWarm } from "@/lib/use-warm";

/**
 * What somebody has recorded, for a page that teaches one thing (a lesson, a skill).
 * It is there in the first frame: from this visit (lib/held.ts), or on a fresh open
 * from what the phone kept, with no network as well. The read runs behind it.
 *
 *   spine   every recording, a few columns of each: which practices are done. Null is not known.
 *   said    the newest of them with their pauses and their ums, to draw
 *   rows    the newest of them whole, to say a number from
 *   failed  the read did not come. What was already there stays.
 */
export function useSaid() {
  /* Never while the server's page wakes up: that was drawn without any of it, and the two have to agree. */
  const warm = useWarm();
  const [spine, setSpine] = useState<RepSpine[] | null>(() => (warm ? heldSpine() : null));
  const [rows, setRows] = useState<RepRow[] | null>(() => (warm && heldSpine() ? heldReps() : null));
  const [kept, setKept] = useState<readonly Said[] | null>(() => (warm ? (heldGrooves()?.rows ?? null) : null));
  const [failed, setFailed] = useState(false);
  const [again, setAgain] = useState(false);
  const online = useOnline();

  const cold = useRef(!warm);
  useLayoutEffect(() => {
    if (!cold.current || !restoreHeld()) return;
    setSpine(heldSpine());
    setKept(heldGrooves()?.rows ?? null);
  }, []);

  const load = useCallback(async () => {
    const mark = heldMark();
    const read = await readable(() => Promise.all([fetchRepSpine(), fetchReps()]));
    setAgain(false);
    setFailed(!read.ok);
    if (!read.ok) return;
    setSpine(read.data[0]);
    setRows(read.data[1]);
    keepGrooves(read.data[1], mark);
  }, []);
  useEffect(() => { void load(); }, [load]);
  useRevalidate(() => void load());

  /* A phone with no network says so now, whenever it lost it, and goes on asking all the same. */
  return { spine, rows, said: rows ?? kept, failed: failed || (!online && !rows), online, /** asking again */ again, retry: () => { setAgain(true); void load(); } };
}
