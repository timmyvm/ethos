"use client";

import { useEffect } from "react";
import { isNativeApp } from "@/lib/native";
import { noteFirstTouch } from "@/lib/first-touch";
import { WEB_ANALYTICS_SRC, analyticsUrl, loadsWebAnalytics } from "@/lib/web-analytics";

type Va = ((...args: unknown[]) => void) & { q?: unknown[] };
type VaWindow = Window & { va?: Va; vaq?: unknown[][] };

/**
 * Where a web visitor came from (the launch round, site audit F3).
 * Renders nothing. On each full load in a browser: notes the first touch
 * once (lib/first-touch.ts), and, with the switch on, loads Vercel Web
 * Analytics with every address cut to its path and campaign tags
 * (lib/web-analytics.ts). In Ethos's own shell it does neither.
 */
export function WebAttribution() {
  useEffect(() => {
    const native = isNativeApp();
    const ua = navigator.userAgent;
    noteFirstTouch(window.location.search, ua, native);
    if (!loadsWebAnalytics(ua, native)) return;
    if (document.querySelector(`script[src="${WEB_ANALYTICS_SRC}"]`)) return;
    const w = window as VaWindow;
    w.va =
      w.va ||
      (function queue(...args: unknown[]) {
        (w.vaq = w.vaq || []).push(args);
      } as Va);
    w.va("beforeSend", (event: { url: string }) => ({ ...event, url: analyticsUrl(event.url) }));
    const script = document.createElement("script");
    script.src = WEB_ANALYTICS_SRC;
    script.defer = true;
    document.head.appendChild(script);
  }, []);
  return null;
}
