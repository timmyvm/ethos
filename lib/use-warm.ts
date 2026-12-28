"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * Whether this mount may draw from what the visit holds (lib/held.ts,
 * #433). False while React hydrates the server's page, whose markup was
 * made without any of it, and true on every mount after: a screen opened
 * by moving through the app. Read during render and used only in a
 * state's first value, so the hydrated page and the server's always
 * agree, whatever landed in the store meanwhile.
 */
export function useWarm(): boolean {
  return useSyncExternalStore(
    never,
    () => true,
    () => false
  );
}
