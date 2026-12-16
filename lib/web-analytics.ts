/**
 * Vercel Web Analytics, by script tag (the launch round, site audit F3).
 *
 * Off unless `NEXT_PUBLIC_WEB_ANALYTICS=1` is set for the build (a Vercel
 * variable and a deploy), and then only in a browser: never in Ethos's
 * own shell, by its agent or its bridge, so the iPhone app sends nothing
 * and its privacy answers stand. No package: Vercel serves the script
 * from this origin once Web Analytics is enabled for the project
 * (Vercel docs, Quickstart, 8 Jun 2026), so the Content-Security-Policy's
 * 'self' already covers it and its beacon.
 *
 * Vercel counts visits without cookies (a hash of the request, dropped
 * after 24 hours, Vercel docs, Privacy and Compliance). Every page view
 * goes through `analyticsUrl` first: the address loses its fragment and
 * every query key but a link's campaign tags, so an email (/signin?email=),
 * a carried walk (/auth/callback?walk=) or a sign-in token never reaches
 * the dashboard. Speed Insights' vitals go through the same cut
 * (`vitalsEvent`, components/SpeedVitals.tsx).
 */
import { TAG_PARAMS } from "./first-touch";
import { inEthosShell } from "./native";

/** Where Vercel serves the script once Web Analytics is on. */
export const WEB_ANALYTICS_SRC = "/_vercel/insights/script.js";

/** The switch, inlined at build time. Anything but "1" is off. */
export function webAnalyticsOn(flag: string | undefined = process.env.NEXT_PUBLIC_WEB_ANALYTICS): boolean {
  return (flag ?? "").trim() === "1";
}

/** Whether this page loads the script: the switch on, in a browser, never the shell. */
export function loadsWebAnalytics(ua: string | null | undefined, native: boolean, flag?: string): boolean {
  return webAnalyticsOn(flag) && !native && !inEthosShell(ua);
}

/** A page view's address as it is sent: the path and a link's campaign tags, nothing else. */
export function analyticsUrl(href: string): string {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return href.split(/[?#]/)[0];
  }
  const kept = new URLSearchParams();
  for (const key of TAG_PARAMS) {
    const v = url.searchParams.get(key);
    if (v !== null) kept.set(key, v.slice(0, 100));
  }
  const q = kept.toString();
  return `${url.origin}${url.pathname}${q ? `?${q}` : ""}`;
}

/** A Speed Insights vital as it is sent: its address cut by `analyticsUrl`, the rest as it was. */
export function vitalsEvent<E extends { url: string }>(event: E): E {
  return { ...event, url: analyticsUrl(event.url) };
}
