"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Key } from "./Key";

/** how long they take to drop out of the bottom, and what comes in their place to come up (app/globals.css `.pair`) */
export const PAIR_GOES_MS = 220;
type Side = "a" | "b";

/**
 * Two answers side by side at the foot of the page, and pressing one is the answer: For and
 * Against, The first and The second. The one that was pressed stays down with an ink line
 * round it; the other goes flat and grey, because it cannot be pressed any more. To ask
 * again, `chosen` is null again and both come up.
 *
 *   <Foot><Pair label="Your side" tall a="For" b="Against" chosen={side} onChoose={setSide} /></Foot>
 *
 * `tall` is 96 with words at 23, for a page that is about them; without it they are 56, at 17.
 * There is no third height. `lands`: somebody jumps on the other one and takes it down with
 * him, so it stands until then (Hostile Q&A). `children`: what comes up in their place once
 * they are done with, as they drop out of the bottom (the key "How to do it"); `gone` is the
 * same with nothing in their place. Each key is `[data-pair="a"]` and `[data-pair="b"]`, for
 * whoever stands on them.
 */
export function Pair({ a, b, chosen, onChoose, tall = false, label, lands = 0, gone = false, children }: {
  a: string;
  b: string;
  /** which was pressed, and null until one is */
  chosen: Side | null;
  onChoose: (which: Side) => void;
  /** 96, and not 56 */
  tall?: boolean;
  /** what they are, for somebody who cannot see them */
  label: string;
  /** ms from the press until the other one goes down */
  lands?: number;
  /** they are done with */
  gone?: boolean;
  children?: ReactNode;
}) {
  const out = gone || !!children;
  /** the other one is still up, waiting for him to come down on it */
  const [waits, setWaits] = useState(false);
  const [was, setWas] = useState(chosen);
  if (was !== chosen) { setWas(chosen); setWaits(chosen !== null && lands > 0); }
  useEffect(() => {
    if (!waits) return;
    const id = window.setTimeout(() => setWaits(false), lands);
    return () => window.clearTimeout(id);
  }, [waits, lands]);
  /* they are there until they are out of sight, and then they are not */
  const [left, setLeft] = useState(out);
  useEffect(() => {
    if (!out) return setLeft(false);
    const id = window.setTimeout(() => setLeft(true), PAIR_GOES_MS);
    return () => window.clearTimeout(id);
  }, [out]);
  const one = (side: Side, words: string) => (
    <Key
      tone="plain"
      data-pair={side}
      data-chosen={chosen === side ? "" : undefined}
      data-waits={waits && chosen !== null && chosen !== side ? "" : undefined}
      aria-pressed={chosen === side}
      disabled={chosen !== null && chosen !== side}
      onClick={() => { if (chosen === null) onChoose(side); }}
    >{words}</Key>
  );
  return (
    <div className="pair-room" data-tall={tall ? "" : undefined}>
      {out && left ? null : <div role="group" aria-label={label} className="pair" data-out={out ? "" : undefined} inert={out || undefined}>{one("a", a)}{one("b", b)}</div>}
      {children ? <div className="pair-next">{children}</div> : null}
    </div>
  );
}
