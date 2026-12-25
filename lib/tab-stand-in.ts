/**
 * What slides in beside a tab while a finger pulls it aside
 * (components/TabSwipe.tsx).
 *
 * Never the neighbour's own code, running. A tab page reads the address, opens
 * sheets and marks things seen as it mounts (the price drop, a paywall
 * return, a tester's screen count), and a screen that is only being
 * peeked at must do none of that: a swipe let go early would have spent
 * a moment the person never saw. So the stand-in is a picture made of
 * DOM, and nothing in it runs:
 *
 *  - the tab as it was last left: the very nodes React let go of when
 *    the app moved on, kept instead of collected, so no copy is made,
 *    and shown at the place the tab was left (#443: the pane is
 *    scrolled there, components/TabSwipe.tsx); or
 *  - for a tab not opened yet, what its own code draws from what this
 *    phone last read, with nothing in it run (components/TabPictures.tsx);
 *    or
 *  - nothing, and the pane is bare ground.
 *
 * Browser only. The rules a finger's travel follows are in
 * lib/tab-swipe.ts, where they can be tested without a page.
 */

import { heldMark } from "@/lib/held";
import { phoneAccount } from "@/lib/phone-session";

/** The attribute PageTransition puts on each page's wrapper, with its path. */
export const PAGE_ATTR = "data-page";

/** A picture, whose it is, and what the phone held when it was made (lib/held.ts: a recording, a purchase, a new name moves it on). */
type Kept = { el: HTMLElement; who: string | null; mark: number };
/** Tabs as they were last left: the nodes themselves. */
const seen = new Map<string, Kept>();
/** Tabs as they would open, drawn before anybody opened them. */
const drawn = new Map<string, Kept>();

type StandIn = {
  el: HTMLElement;
  /** `seen`: as it was last left. `drawn`: as it would open. */
  kind: "seen" | "drawn";
};

/**
 * A kept or drawn page made fit to show: at rest, silent and shut.
 * Whatever a swipe left on it goes (a transform, the push it arrived
 * with), so does anything that plays or runs, and so does a sheet or a
 * note that was over it when the app moved on.
 */
function still(el: HTMLElement): HTMLElement {
  el.removeAttribute("style");
  el.classList.remove("push-right", "push-left");
  el.querySelectorAll("script, video, audio, iframe, [role='dialog'], .sheet-scrim, .toast-dock").forEach((n) =>
    n.remove()
  );
  return el;
}

const keep = (el: HTMLElement): Kept => ({ el, who: phoneAccount(), mark: heldMark() });
/**
 * Nobody is shown a picture of somebody else's. And a kept page counts
 * only once React has let go of it: one still on screen is the app's,
 * and moving it would take it out from under React.
 */
const theirs = (one: Kept | undefined): Kept | undefined => (one && one.who === phoneAccount() && !one.el.isConnected ? one : undefined);

/** Keep a tab's page as the app leaves it. Costs nothing: a reference. */
export function keepPage(path: string, el: HTMLElement | null): void {
  if (el) seen.set(path, keep(el));
}

/** Keep what a tab's own code drew of it before anybody opened it. */
export function keepDrawn(path: string, el: HTMLElement): void {
  drawn.set(path, keep(still(el)));
}

/** Whether there is a picture of it that still says what is true. */
export function pictured(path: string): boolean {
  const now = heldMark();
  return [seen, drawn].some((all) => theirs(all.get(path))?.mark === now);
}

/** The picture for a tab, or null: as it was left, unless what it says has changed since and a newer one has been drawn. */
export function standInFor(path: string): StandIn | null {
  const left = theirs(seen.get(path));
  const made = theirs(drawn.get(path));
  if (left && !(made && made.mark > left.mark)) return { el: still(left.el), kind: "seen" };
  return made ? { el: made.el, kind: "drawn" } : null;
}
