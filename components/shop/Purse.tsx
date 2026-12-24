"use client";

import { useEffect, useRef, useState } from "react";
import { art } from "@/components/press/art";
import { still } from "@/components/press/still";
import { Skeleton } from "@/components/ui/Skeleton";
import { coinsValue } from "@/lib/you";

/** a coin leaving */
const STEP_MS = 55;

/**
 * What they have, at the top right of the Shop. Spent, it goes down a coin at a time,
 * as many as the thing cost, so where they went is seen. Null is not read yet, and a
 * balance that did not come is a dash of nothing: never a nought (#147).
 */
export function Purse({ coins, failed }: { coins: number | null; failed: boolean }) {
  const [shown, setShown] = useState(coins);
  const last = useRef(coins);
  useEffect(() => {
    const was = last.current;
    last.current = coins;
    if (was === null || coins === null || coins >= was || still()) return setShown(coins);
    let n = was;
    const id = window.setInterval(() => { n -= 1; setShown(n); if (n <= coins) window.clearInterval(id); }, STEP_MS);
    return () => window.clearInterval(id);
  }, [coins]);
  const going = shown !== null && coins !== null && shown > coins;
  return (
    <p className="purse" data-look="purse">
      <span className="sr-only">{coins !== null ? `You have ${coins ? coinsValue(coins) : "no coins"}` : failed ? "Your coins didn’t load" : "Loading your coins"}</span>
      <span className="purse-coin" data-going={going ? "" : undefined} aria-hidden="true">{art.coin}</span>
      {shown !== null ? <b aria-hidden="true">{shown}</b> : failed ? <span className="purse-none" aria-hidden="true" /> : <Skeleton className="h-6 w-7" />}
    </p>
  );
}
