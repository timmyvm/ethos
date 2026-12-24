"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Key } from "@/components/press/Key";
import { MomentKey, Swapped, sounds } from "@/components/say/parts";
import { LEAD_S, TAIL_S, useMoments } from "@/components/say/useMoments";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetPage } from "@/components/ui/SheetPage";
import { fetchTakeWords, type SayItem } from "@/lib/say-store";
import { chipDay, clock, nowSays, phraseAt, type TimedWord } from "@/lib/say";
import { onDay, whenBack } from "@/lib/say-view";
import { curly } from "@/lib/typeset";

/** How many later recordings a sheet lists with their moments. */
const SHOWN_USES = 4;

/**
 * One swap, opened from its row (#507): the better way is its name, and under it
 * their own sentence with the one thing in it that changes. Then every later
 * recording that used it, each on a key that plays them saying it, and the way to
 * take it off the list, which the page can undo (#435). Opened from a result, over
 * the recording that proved it (#509), there is no taking it off.
 *
 * The moments need the recordings' timed words, which the page does not read for
 * every one: they are read here, for this swap's only, and until a time is known a
 * day stands without one.
 */
export function SwapSheet({
  item,
  today,
  next,
  onClose,
  onRemove,
}: {
  item: SayItem;
  today: string;
  /** The day it is next to try: today when it is one of today's three, else the day it comes back. */
  next: string;
  onClose: () => void;
  /** Say it better's own sheet; absent over the results. */
  onRemove?: () => void;
}) {
  const { swap, uses } = item;
  const player = useMoments();
  const [words, setWords] = useState<Map<string, TimedWord[] | null> | null>(null);
  useEffect(() => {
    let live = true;
    const ids = [swap.repId, ...uses.slice(0, SHOWN_USES).map((u) => u.repId)].filter((x): x is string => !!x);
    fetchTakeWords(ids)
      .then((w) => live && setWords(w))
      .catch(() => live && setWords(new Map()));
    return () => {
      live = false;
    };
  }, [swap.repId, uses]);

  const source = swap.repId && words ? phraseAt(words.get(swap.repId), swap.said) : null;
  const times = useMemo(() => uses.slice(0, SHOWN_USES).map((u) => ({ ...u, hit: words ? phraseAt(words.get(u.repId), swap.better, swap.said) : null })), [uses, words, swap.better, swap.said]);
  const says = nowSays(item);
  const moment = (repId: string, hit: { start: number; end: number }) => ({ repId, from: Math.max(0, hit.start - LEAD_S), until: hit.end + TAIL_S });
  const press = (repId: string, hit: { start: number; end: number }) => (sounds(player, repId) ? player.stop() : player.play(moment(repId, hit)));

  return (
    <SheetPage id="swap" look="say-sheet" label={swap.better} title={curly(swap.better)} onClose={onClose} foot={onRemove ? <TakeOff onRemove={onRemove} onClose={onClose} /> : undefined}>
      {player.element}
      <div data-say-sheet="">
        <p className="say-line"><Swapped sentence={swap.sentence} said={swap.said} better={swap.better} show="both" theirs={says} /></p>
        <div className="mt-3 flex min-h-10 items-center gap-3">
          {source && swap.repId ? <MomentKey on={sounds(player, swap.repId)} lost={player.lost.has(swap.repId)} label={`Hear what you said at ${clock(source.start)}`} onClick={() => press(swap.repId!, source)}>{clock(source.start)}</MomentKey> : null}
          <span className="text-caption text-ink-2">You said it {onDay(item.saidOn)}</span>
        </div>

        <h3 className="mt-6 text-row">{!says ? "Not said yet" : times.length ? "Since then" : "You say it on your own now"}</h3>
        {says ? (
          times.length > 0 ? (
            <ul className="mt-2.5 flex flex-wrap gap-2.5" data-say-times="">
              {times.map((u) => {
                const d = chipDay(u.createdAt);
                /* two of them on one day are told apart by when it was said */
                const twice = times.filter((x) => chipDay(x.createdAt) === d).length > 1;
                return (
                  <li key={u.repId} className="flex min-h-10 items-center gap-2">
                    {u.hit ? <MomentKey on={sounds(player, u.repId)} lost={player.lost.has(u.repId)} label={`Hear yourself say it, ${d} at ${clock(u.hit.start)}`} onClick={() => press(u.repId, u.hit!)}>{twice ? `${d} ${clock(u.hit.start)}` : d}</MomentKey> : <span className="say-day">{d}</span>}
                    {u.times > 1 ? <span className="say-day">{u.times} times</span> : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            /* said, in one further back than the page reads */
            <p className="mt-1 text-body text-ink-2">You said it in a recording since.</p>
          )
        ) : (
          <p className="mt-1 text-body text-ink-2">{next <= today ? "It’s one of today’s." : `${whenBack(next, today)}. Or say it in a recording and it counts.`}</p>
        )}
      </div>
    </SheetPage>
  );
}

/** It goes as the sheet does, and the page offers it back. */
function TakeOff({ onRemove, onClose }: { onRemove: () => void; onClose: () => void }) {
  const close = useOverlayClose(onClose);
  return <Key tone="quiet" danger data-say-remove="" style={{ marginBlock: -4 } as CSSProperties} onClick={() => { onRemove(); close(); }}>Take it off the list</Key>;
}
