"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Playable } from "@/components/press/Player";
import { useRecording } from "@/components/press/Player";
import { repAudioUrl } from "@/lib/client-data";
import { momentOf, type Moment } from "@/lib/say-moment";
import { heldWords, readWords, type SayItem, type SayRead } from "@/lib/say-store";

/** What of a phrase is to be heard: `old`, the words it replaces, where they were said; `new`, the better ones, where they said them last. */
export interface Ask { key: string; item: SayItem; of: "old" | "new" }
type Takes = SayRead["takes"];

/** The recording it is in: one that is still there, and whose sound was kept. However old it is, and on any plan: a phrase of theirs is theirs to hear (DECISIONS #507). */
function takeOf({ item, of }: Ask, takes: Takes): string | null {
  const ids = of === "new" ? item.uses.map((u) => u.repId) : item.swap.repId ? [item.swap.repId] : [];
  return ids.find((id) => takes.get(id)?.sound) ?? null;
}

/**
 * Where each of these can be heard (lib/say-moment.ts). Not in the map: it is not known yet.
 * Null: it cannot be, because the recording was deleted, or its sound was never kept; then
 * nothing is offered, and nothing is said about it.
 *
 * What it takes to know is read once a visit and only for what a screen draws: the timed
 * words of these few.
 */
export function useMoments(takes: Takes | undefined, asks: readonly Ask[]): ReadonlyMap<string, Moment | null> {
  const [told, tell] = useState(0);
  const [lost, setLost] = useState(false);
  const all = useRef(asks);
  all.current = asks;
  const which = asks.map((a) => `${a.key} ${a.of} ${a.of === "new" ? (a.item.uses[0]?.repId ?? "") : (a.item.swap.repId ?? "")}`).join("|");
  useEffect(() => {
    if (!takes || !which) return;
    let live = true;
    const again = () => { if (live) tell((n) => n + 1); };
    setLost(false);
    void readWords(all.current.flatMap((a) => takeOf(a, takes) ?? []), again).catch(() => { if (live) setLost(true); });
    return () => { live = false; };
  }, [which, takes]);
  return useMemo(() => {
    const out = new Map<string, Moment | null>();
    const words = heldWords();
    if (!takes) return out;
    for (const a of all.current) {
      const id = takeOf(a, takes);
      if (!id) out.set(a.key, null);
      else if (words.has(id)) out.set(a.key, momentOf(takes.get(id)!, words.get(id), a.of === "new" ? { phrase: a.item.swap.better, not: a.item.swap.said } : { phrase: a.item.swap.said, better: a.item.swap.better }));
      else if (lost) out.set(a.key, null);
    }
    return out;
    // `which` says what `asks` are, and `told` that more of it is known.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [which, takes, told, lost]);
}

/** A moment, to play. With none it is a key that is down. */
export const useMoment = (m: Moment | null | undefined): Playable =>
  useRecording(m ? () => repAudioUrl(m.repId) : null, m?.seconds ?? 1, m ? { from: m.from, until: m.until } : undefined);
