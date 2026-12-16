"use client";

import { useEffect } from "react";
import { isNativeApp } from "@/lib/native";
import { startWebAttribution, type VaHost } from "@/lib/web-attribution";

/**
 * Where a web visitor came from (the launch round, site audit F3).
 * Renders nothing. On each full load: lib/web-attribution.ts, which
 * notes the first touch once in a browser and, with the switch on, loads
 * Vercel Web Analytics with every address cut. In Ethos's own shell it
 * does neither.
 */
export function WebAttribution() {
  useEffect(() => {
    startWebAttribution({
      win: window as Window & VaHost,
      doc: document,
      search: window.location.search,
      ua: navigator.userAgent,
      native: isNativeApp(),
    });
  }, []);
  return null;
}
