"use client";

import { useState, type ButtonHTMLAttributes, type CSSProperties } from "react";
import type { Moment } from "@/lib/haptics";
import { Key } from "./Key";
import { SwapIcon } from "./icons";

/**
 * Another one of these: the two arrows, which turn half way round at each press, so the key
 * says what it does the moment it does it. What it brings runs past in a reel
 * (components/Reel.tsx, `useReel({ quick: true })`), and it can be pressed again while that runs.
 *
 *   <SwapKey label="Another topic" onClick={reel.spin} />
 */
export function SwapKey({ label, felt = "spin", onClick, ...rest }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & { /** its name, for somebody who cannot see the arrows */ label: string; felt?: Moment | null }) {
  const [turns, setTurns] = useState(0);
  return (
    <Key {...rest} tone="plain" size="sq" felt={felt} className={`swap-key ${rest.className ?? ""}`} aria-label={label} onClick={(e) => { setTurns((n) => n + 1); onClick?.(e); }}>
      <span className="swap-turn" style={{ "--turns": turns } as CSSProperties}><SwapIcon /></span>
    </Key>
  );
}
