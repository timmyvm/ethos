/**
 * Where a web visitor came from, and page visits when the switch is on
 * (the launch round, site audit F3): what components/WebAttribution.tsx
 * runs once per full load, taken out of the component so a test can run
 * it against a stub page (review R2-2).
 *
 * In a browser: notes the first touch once (lib/first-touch.ts), and,
 * with NEXT_PUBLIC_WEB_ANALYTICS=1 on the build, loads Vercel Web
 * Analytics with every address cut to its path and campaign tags before
 * it is sent (lib/web-analytics.ts `analyticsUrl`). In Ethos's own
 * shell, by its agent or its bridge, it does neither, so the iPhone app
 * sends nothing and its privacy answers stand.
 */
import { noteFirstTouch } from "./first-touch";
import { WEB_ANALYTICS_SRC, analyticsUrl, loadsWebAnalytics } from "./web-analytics";

type Va = ((...args: unknown[]) => void) & { q?: unknown[] };

/** The window as the script tag's queue sees it: `va` queues into `vaq` until the script reads it. */
export type VaHost = { va?: Va; vaq?: unknown[][] };

/** What a page needs to load the script: a lookup, a script element and the head. */
export type ScriptHost = {
  querySelector(selector: string): unknown;
  createElement(tag: "script"): { src: string; defer: boolean };
  head: { appendChild(node: never): unknown };
};

export type AttributionPage = {
  win: VaHost;
  doc: ScriptHost;
  /** window.location.search, for the campaign tags. */
  search: string;
  ua: string;
  /** Ethos's own shell by its bridge (lib/native.ts isNativeApp). */
  native: boolean;
  /** The switch; left out, the build's NEXT_PUBLIC_WEB_ANALYTICS. */
  flag?: string;
};

/** A page view as Vercel's script hands it to `beforeSend`. */
export type PageView = { url: string } & Record<string, unknown>;

/** The page view as it leaves: its address cut by `analyticsUrl`, the rest as it was. */
export function cutPageView<E extends PageView>(event: E): E {
  return { ...event, url: analyticsUrl(event.url) };
}

/**
 * Runs once per full load. `analytics`: the script was added by this
 * call (false when the switch is off, in the shell, or already loaded).
 */
export function startWebAttribution(page: AttributionPage): { analytics: boolean } {
  noteFirstTouch(page.search, page.ua, page.native);
  if (!loadsWebAnalytics(page.ua, page.native, page.flag)) return { analytics: false };
  if (page.doc.querySelector(`script[src="${WEB_ANALYTICS_SRC}"]`)) return { analytics: false };
  const w = page.win;
  w.va =
    w.va ||
    (function queue(...args: unknown[]) {
      (w.vaq = w.vaq || []).push(args);
    } as Va);
  w.va("beforeSend", cutPageView);
  const script = page.doc.createElement("script");
  script.src = WEB_ANALYTICS_SRC;
  script.defer = true;
  page.doc.head.appendChild(script as never);
  return { analytics: true };
}
