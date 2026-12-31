"use client";

/**
 * How many ums, on the key that plays every one of them, one after another. While they go by it
 * says how many have. On the score the count is a figure in a pane, and the key stands in that pane
 * with only its mark (`mark`): the figure is what counts them as they go by.
 *
 *   const ums = useUms(take, clips);          on a page that has the recording (./use-ums.ts)
 *   <UmsKey ums={ums} n={7} mark />
 *
 *   const day = useStoredUms(rep);            on one that has only its row: the link is asked for by the page, so a press sounds at once
 *   {day.plays ? <UmsKey ums={day.ums} n={day.n} busy={day.waits} /> : null}{day.element}
 */

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Key } from "@/components/press/Key";
import { useTakeAudio } from "@/components/TakeAudio";
import { repAudioUrl } from "@/lib/client-data";
import type { FillerHit } from "@/lib/metrics";
import { umClips } from "@/lib/result-ums";
import { PlayMark } from "./PlayMark";
import { useUms, type Ums } from "./use-ums";

export function UmsKey({ ums, n, busy, mark = false }: { ums: Ums; /** how many there are */ n: number; /** the page says how many beside it, and it is only the mark */ mark?: boolean; /** its sound is still on its way. Where that is never so it is left out, and the key is no wider than its number. */ busy?: boolean }) {
  const on = ums.run !== null;
  return (
    <Key tone="plain" size="s" className="ums-key" busy={busy} data-mark={mark ? "" : undefined} data-on={on ? "" : undefined} aria-pressed={on} aria-label={on ? "Stop" : n === 1 ? "Hear it" : `Hear all ${n}, one after another`} onClick={ums.all}>
      <PlayMark on={on} size={mark ? 14 : 11} />{mark ? null : <b className="figures-fixed" style={{ minWidth: `${String(n).length}ch` }}>{ums.run ?? n}</b>}
    </Key>
  );
}

/** What a page needs to have of a stored one. */
interface Row { id: string; duration_s: number; fillers: FillerHit[] | null; audio_path?: string | null }
export function useStoredUms(rep: Row | null): { ums: Ums; n: number; /** there is something to hear, and something to hear it with */ plays: boolean; waits: boolean; element: ReactNode } {
  const id = rep?.id ?? null, n = rep?.fillers?.length ?? 0;
  /** undefined while it is asked for, null where there is none */
  const [link, setLink] = useState<{ id: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!id || !n) return;
    let live = true;
    repAudioUrl(id).catch(() => null).then((url) => { if (live) setLink({ id, url }); });
    return () => { live = false; };
  }, [id, n]);
  const here = link && link.id === id ? link : null;
  const take = useTakeAudio(here?.url ?? null, rep?.duration_s ?? 0);
  const clips = useMemo(() => umClips(rep?.fillers, null, rep?.duration_s ?? 0), [rep]);
  const ums = useUms(take, clips);
  return { ums, n, plays: n > 0 && take.playable, waits: n > 0 && !!id && !here, element: take.element };
}
