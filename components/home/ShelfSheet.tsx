"use client";

import { useEffect, useState } from "react";
import { Key } from "@/components/press/Key";
import { Gold } from "@/components/record/Disc";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetPage } from "@/components/ui/SheetPage";
import { fetchSaidBetween, heldSaidBetween } from "@/lib/client-data";
import { whenOf } from "@/lib/home";
import { groovesOf, type Said } from "@/lib/life";
import { readable } from "@/lib/load";
import type { Groove } from "@/lib/record";

/** A record that went gold: which recordings are on it, and when the first and the last were made. */
export interface GoldRecord { ids: readonly string[]; from: string; to: string }

/**
 * Every record that went gold, each with its own grooves and when it was made, in
 * the order they were made. It opens at the newest. The older ones are read here and
 * not on the front page, the newest first, so what they are looking at fills in
 * first. Until one has, and if it does not, it is gold with nothing drawn on it:
 * never a groove that is not theirs.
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
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let live = true;
    setFailed(false);
    /* one after another: forty five recordings each */
    void (async () => {
      for (let i = golds.length - 1; i >= 0 && live; i--) {
        if (have(golds[i])) continue;
        const g = golds[i];
        const read = await readable(() => fetchSaidBetween(g.from, g.to));
        if (!live) return;
        if (!read.ok) return setFailed(true);
        const grooves = groovesOf(g.ids, read.data);
        setDrawn((d) => d.map((x, k) => (k === i ? grooves : x)));
      }
    })();
    return () => { live = false; };
    // the shelf as it stood when it was opened
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tries]);
  return (
    <SheetPage id="shelf" look="shelf" label="Your gold records" title={`${golds.length} gold`} aside={`${recordings} recordings`} cross={false} toEnd onClose={onClose} foot={<Done onClose={onClose} />}>
      <div className="today-shelf" data-n={Math.min(3, golds.length)}>
        {golds.map((g, i) => (
          <figure key={g.ids[0]} data-reading={!drawn[i] && !failed ? "" : undefined}>
            <Gold grooves={drawn[i] ?? []}><text x="200" y="226" textAnchor="middle" fill="var(--paper-ink)">{i + 1}</text></Gold>
            <figcaption><span className="sr-only">Record {i + 1}, </span>{whenOf(g.from, g.to, now)}</figcaption>
          </figure>
        ))}
      </div>
      {failed ? <p role="alert" className="tip today-marks" style={{ marginTop: 14 }}>The older grooves didn’t load. <button type="button" className="text-link" onClick={() => setTries((n) => n + 1)}>Try again</button></p> : null}
    </SheetPage>
  );
}

/** Inside the sheet, so it goes the way a pull or Escape would take it. */
function Done({ onClose }: { onClose: () => void }) {
  return <Key tone="plain" onClick={useOverlayClose(onClose)}>Close</Key>;
}
