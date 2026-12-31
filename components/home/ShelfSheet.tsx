"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Key } from "@/components/press/Key";
import { still } from "@/components/press/still";
import { Gold, Was } from "@/components/record/Disc";
import { ErrorLine } from "@/components/ui/ErrorState";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetPage } from "@/components/ui/SheetPage";
import { fetchSaidBetween, heldSaidBetween } from "@/lib/client-data";
import { haptic } from "@/lib/haptics";
import { whenOf } from "@/lib/home";
import { groovesOf, type Said } from "@/lib/life";
import { readable } from "@/lib/load";
import { PER_RECORD, type Groove } from "@/lib/record";

/** A record that went gold: which recordings are on it, and when the first and the last were made. */
export interface GoldRecord { ids: readonly string[]; from: string; to: string }

/** It has landed on its other side by then (app/globals.css, `.gold-turns`). */
const TURN_MS = 420;
/** The newest comes with its colours up and turns to gold once the sheet is still, so they are seen to turn over. */
const SHOWS_MS = 560;

/**
 * Every record that went gold, each with its own grooves and when it was made, in
 * the order they were made, in a booth as every record in the app is. It opens at the
 * newest. Press one and it turns over to the colours it was in before, and says which
 * recordings those are.
 *
 * The older ones are read here and not on the front page, the newest first, so what
 * they are looking at fills in first. Until one has, and if it does not, it is gold
 * with nothing drawn on it: never a groove that is not theirs.
 */
export function ShelfSheet({ golds, recordings, now, rows, onClose }: { golds: readonly GoldRecord[]; recordings: number; now: Date; /** the newest recordings, which this page already has */ rows: readonly Said[]; onClose: () => void }) {
  const have = (g: GoldRecord): Groove[] | null => {
    const here = groovesOf(g.ids, rows);
    if (here.length === g.ids.length) return here;
    const before = heldSaidBetween(g.from, g.to);
    return before ? groovesOf(g.ids, before) : null;
  };
  const [drawn, setDrawn] = useState<(Groove[] | null)[]>(() => golds.map(have));
  const [failed, setFailed] = useState(false);
  const live = useRef(true);
  const read = useCallback(async () => {
    /* one after another: forty five recordings each */
    for (let i = golds.length - 1; i >= 0 && live.current; i--) {
      if (have(golds[i])) continue;
      const g = golds[i];
      const got = await readable(() => fetchSaidBetween(g.from, g.to));
      if (!live.current) return;
      if (!got.ok) return setFailed(true);
      const grooves = groovesOf(g.ids, got.data);
      setDrawn((d) => d.map((x, k) => (k === i ? grooves : x)));
    }
    setFailed(false);
    // the shelf as it stood when it was opened
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { live.current = true; void read(); return () => { live.current = false; }; }, [read]);
  /* they are at the end of the shelf, and this is under it */
  const none = useRef<HTMLDivElement>(null);
  useEffect(() => { if (failed) none.current?.scrollIntoView({ block: "end", behavior: still() ? "auto" : "smooth" }); }, [failed]);

  /* the ones that lie on their other side */
  const newest = golds.length - 1;
  const [over, setOver] = useState<ReadonlySet<number>>(() => new Set());
  const [shows, setShows] = useState(true);
  useEffect(() => { const id = window.setTimeout(() => setShows(false), SHOWS_MS); return () => window.clearTimeout(id); }, []);
  const turn = (i: number) => {
    setShows(false);
    setOver((was) => { const next = new Set(was); if (!next.delete(i)) next.add(i); return next; });
    window.setTimeout(() => { if (live.current) haptic("detent"); }, TURN_MS);
  };
  return (
    <SheetPage id="shelf" look="shelf" label="Your gold records" title={`${golds.length} gold`} aside={`${recordings} recordings`} cross={false} toEnd onClose={onClose} foot={<Done onClose={onClose} />}>
      <div className="today-shelf booth" data-dark="" data-n={Math.min(2, golds.length)}>
        {golds.length === 1 ? <span className="booth-rings" aria-hidden="true" /> : null}
        {golds.map((g, i) => {
          const was = over.has(i), first = i * PER_RECORD + 1, when = whenOf(g.from, g.to, now);
          const no = <text x="200" y="226" textAnchor="middle" fill="var(--paper-ink)">{i + 1}</text>;
          return (
            <figure key={g.ids[0]} data-reading={!drawn[i] && !failed ? "" : undefined}>
              <button type="button" data-press="" className="gold-turns" data-over={was || (shows && i === newest && drawn[i]) ? "" : undefined} aria-pressed={was} aria-label={`Record ${i + 1}, ${when}. The colours it was`} onClick={() => turn(i)}>
                <span><Gold grooves={drawn[i] ?? []}>{no}</Gold></span>
                <span>{was || i === newest ? <Was grooves={drawn[i]} no={i}>{no}</Was> : null}</span>
              </button>
              <figcaption>
                {/* on the smallest phone, and past a thousand, the numbers have the line to themselves */}
                <b>{was ? <>{first > 999 ? null : <span className="roomy">Recordings </span>}{first} to {first + g.ids.length - 1}</> : when}</b>
                {was ? <Link href={`/history?at=${g.ids[g.ids.length - 1]}`} prefetch={false} className="text-link">Open<span className="roomy"> them</span> in the Log</Link> : null}
              </figcaption>
            </figure>
          );
        })}
      </div>
      {failed ? <div ref={none} className="today-shelf-none"><ErrorLine onRetry={read}>The older grooves didn’t load.</ErrorLine></div> : null}
    </SheetPage>
  );
}

/** Inside the sheet, so it goes the way a pull or Escape would take it. */
function Done({ onClose }: { onClose: () => void }) {
  return <Key tone="plain" onClick={useOverlayClose(onClose)}>Close</Key>;
}
