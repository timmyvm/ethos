"use client";

import { useEffect, useState } from "react";

/** How long the auth server makes one person wait between two letters (supabase/auth, SMTP MaxFrequency, at its default). */
export const AGAIN_MS = 60_000;

/** Whole seconds until `until` (ms) by this phone's own clock, never more than that wait, and 0 once it is over. A page that was put away and comes back is right at once. */
export function useSecondsLeft(until: number): number {
  const [, tick] = useState(0);
  const left = Math.max(0, Math.ceil(Math.min(until - Date.now(), AGAIN_MS) / 1000));
  useEffect(() => {
    if (left === 0) return;
    /* just past the turn of the second */
    const id = window.setTimeout(() => tick((n) => n + 1), ((until - Date.now()) % 1000) + 20);
    return () => window.clearTimeout(id);
  });
  return left;
}
