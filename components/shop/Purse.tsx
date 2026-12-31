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
 * What they have, in the top right corner of the Shop's booth: the coin, and the number in
 * Ethos's own digits. Spent, it goes down a coin at a time, as many as the thing cost.
 * Pressed, the coin goes over and the front of the booth says where they came from. Null is
 * not read yet, and one that did not come is not known: never a nought.
 *
 * There is one of it. The booth stays where it is while the things go by, so somebody who is
 * about to pay sees what they have, and sees it go down.
 */
export function Purse({ coins, failed, open, onPress }: { coins: number | null; failed: boolean; /** it is saying where they came from */ open: boolean; onPress: () => void }) {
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
      if (n > coins && (was - n) % 2) { haptic("detent"); playSound("tick", { step: Math.max(0, 5 - Math.floor((was - n) / 2)) }); }
      if (n <= coins) window.clearInterval(id);
    }, COIN_MS);
    return () => { window.clearInterval(id); setShown(coins); };
  }, [coins]);
  if (coins === null) return <p className="purse" data-look="purse"><span className="purse-coin" aria-hidden="true">{art.coin}</span>{failed ? <Unknown label="Your coins didn’t load" /> : <><span className="sr-only">Loading your coins</span><Skeleton className="h-6 w-7" /></>}</p>;
  return (
    <button type="button" className="purse" data-look="purse" data-press="" aria-label={`You have ${coinsValue(coins).toLowerCase()}. Where they came from`} aria-expanded={open} onClick={() => { setTurns((n) => n + 1); onPress(); }}>
      <span key={turns} className="purse-coin" data-turns={turns ? "" : undefined} data-going={shown !== null && shown > coins ? "" : undefined} aria-hidden="true">{art.coin}</span>
      <b aria-hidden="true">{shown}</b>
      <TapTick />
    </button>
  );
}
