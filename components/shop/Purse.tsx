"use client";

import { useEffect, useRef, useState } from "react";
import { art } from "@/components/press/art";
import { still } from "@/components/press/still";
import { Skeleton } from "@/components/ui/Skeleton";
import { TapTick } from "@/components/ui/TapTick";
import { Unknown } from "@/components/ui/Unknown";
import { haptic } from "@/lib/haptics";
import { playSound } from "@/lib/sound";
import { coinsValue } from "@/lib/you";

/** a coin leaving, and every other one is felt: two closer than this are one (lib/haptics.ts) */
export const COIN_MS = 30;

/**
 * What they have, at the top right of the Shop. Spent, it goes down a coin at a time, as
 * many as the thing cost. Pressed, the coin goes over and the page says where they came
 * from. Null is not read yet, and one that did not come is not known: never a nought.
 *
 * `small` is the same number in the bar, for a page that has gone up under it: somebody who
 * is about to pay sees what they have, and sees it go down. It is only read, and it is the
 * big one that is heard and felt.
 */
export function Purse({ coins, failed, open, small = false, onPress }: { coins: number | null; failed: boolean; /** it is saying where they came from */ open: boolean; small?: boolean; onPress: () => void }) {
  const [shown, setShown] = useState(coins);
  /** how often it has been pressed: the coin goes over for each */
  const [turns, setTurns] = useState(0);
  const last = useRef(coins);
  useEffect(() => {
    const was = last.current;
    last.current = coins;
    if (was === null || coins === null || coins >= was || still()) return setShown(coins);
    let n = was;
    setTurns(0);
    const id = window.setInterval(() => {
      n -= 1;
      setShown(n);
      if (n > coins && (was - n) % 2 && !small) { haptic("detent"); playSound("tick", { step: Math.max(0, 5 - Math.floor((was - n) / 2)) }); }
      if (n <= coins) window.clearInterval(id);
    }, COIN_MS);
    return () => { window.clearInterval(id); setShown(coins); };
  }, [coins, small]);
  if (small) return coins === null ? null : <span className="purse" data-small="" aria-hidden="true"><span className="purse-coin" data-going={shown !== null && shown > coins ? "" : undefined}>{art.coin}</span><b>{shown}</b></span>;
  if (coins === null) return <p className="purse" data-look="purse"><span className="purse-coin" aria-hidden="true">{art.coin}</span>{failed ? <Unknown label="Your coins didn’t load" /> : <><span className="sr-only">Loading your coins</span><Skeleton className="h-6 w-7" /></>}</p>;
  return (
    <button type="button" className="purse" data-look="purse" data-press="" aria-label={`You have ${coinsValue(coins).toLowerCase()}. Where they came from`} aria-expanded={open} onClick={() => { setTurns((n) => n + 1); onPress(); }}>
      <span key={turns} className="purse-coin" data-turns={turns ? "" : undefined} data-going={shown !== null && shown > coins ? "" : undefined} aria-hidden="true">{art.coin}</span>
      <b aria-hidden="true">{shown}</b>
      <TapTick />
    </button>
  );
}
