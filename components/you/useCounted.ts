"use client";

/**
 * What all of somebody's recordings come to: what they have earned (lib/achievements.ts)
 * and each skill all the way from the first (lib/trait-sheet.ts). The newest ninety are
 * to hand. What came before them this phone has counted already (lib/kept-count.ts), or
 * it is read once, now, and added to from then on.
 *
 * Until it is all there nothing is said of any of it: You used to work it out from the
 * newest ninety, and took back what somebody had won before those.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { achievements, goesOn, isWhole, tallyOf, type Achievement } from "@/lib/achievements";
import { fetchRepsBefore, type RepNumbers, type RepRow, type RepSpine } from "@/lib/client-data";
import { phoneAccount } from "@/lib/held";
import { keepCount, keptCount } from "@/lib/kept-count";
import { readable } from "@/lib/load";
import { waysOf, type Ways } from "@/lib/trait-sheet";
import type { Told } from "./useYou";

/** Every recording there was before the newest ninety: a long read, and nothing else waits for it. */
const LONG_READ_MS = 20_000;

/** `rows` are the newest, whole, `spine` every one of them, both the oldest first, and `bridged` the days nobody spoke that carry a run, or null while they are read. */
export function useCounted(rows: RepRow[] | null, spine: RepSpine[] | null, bridged: Date[] | null): { badges: Told<Achievement[]>; ways: Told<Ways>; /** over when it has been read, or has not */ retry: () => Promise<void> } {
  const [before, setBefore] = useState<{ at: string; rows: RepNumbers[] } | null>(null);
  const [unread, setUnread] = useState(false);
  const oldest = rows?.[0]?.created_at ?? null;

  /** what there is to go through and what the phone had, or "part" where the first of them are in neither */
  const all = useMemo(() => {
    if (!rows || !spine) return null;
    const was = keptCount(phoneAccount());
    if (before && before.at === oldest) return { rows: [...before.rows, ...rows], was };
    return isWhole(rows, spine, was) ? { rows, was } : ("part" as const);
  }, [rows, spine, before, oldest]);

  const ways = useMemo(() => {
    if (!all || all === "part" || !spine) return null;
    const on = goesOn(all.rows, spine, all.was);
    return waysOf(on ? all.rows.filter((r) => r.created_at > on.to) : all.rows, on?.ways);
  }, [all, spine]);
  const tally = useMemo(() => (all && all !== "part" && spine && bridged ? tallyOf(all.rows, { all: spine, bridged, was: all.was }) : null), [all, spine, bridged]);
  useEffect(() => { if (tally && ways) keepCount(phoneAccount(), { ...tally, ways }); }, [tally, ways]);

  const read = useCallback(async (at: string, live: () => boolean = () => true) => {
    const r = await readable(() => fetchRepsBefore(at), LONG_READ_MS);
    if (!live()) return;
    if (r.ok) setBefore({ at, rows: r.data });
    setUnread(!r.ok);
  }, []);
  useEffect(() => {
    if (all !== "part" || !oldest || unread) return;
    let live = true;
    void read(oldest, () => live);
    return () => { live = false; };
  }, [all, oldest, unread, read]);

  const badges = useMemo(() => tally && achievements(tally), [tally]);
  const late = all === "part" && unread ? "failed" : null;
  return { badges: badges ?? late, ways: ways ?? late, retry: async () => { if (oldest) await read(oldest); } };
}
