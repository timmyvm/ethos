/**
 * Back closes what is open on top before it leaves the page (25 Dec).
 *
 * Three people out of three who used Ethos for the first time closed a sheet with
 * their phone's own back, and lost the page under it: the rest of a result, the
 * badge they were reading, their place. On a phone back means "shut the last thing
 * I opened", so a sheet that opens puts an entry of its own on the browser's history,
 * the same page again, and going back from it shuts the sheet and nothing else.
 *
 * One that is shut any other way (its cross, a pull, a key on it) leaves that entry
 * where it is. Taking it off again means asking the browser to go back, which it does
 * in its own time, and a page opened meanwhile would be the one it left. The next
 * sheet on this page uses it; and a back that lands from it on the same page again,
 * with nothing to shut, is taken one further, so nobody ever presses back and sees
 * nothing happen. And a back the app asked for itself (lib/back.ts `goBack`: the arrow at the
 * top, "Leave" on a question) is about the page, so it goes past whatever is open over it.
 *
 * The iPhone app has no back of its own (its web view takes no edge swipe), so there
 * nothing is put on the history at all.
 */

import { goingBack } from "./back";
import { isNativeApp } from "./native";

const KEY = "__ethosOpen";
interface Mark { id: number; path: string }
type State = Record<string, unknown> | null;

/** What is open, the newest last. */
const open: { id: number; close: () => void }[] = [];
let ids = 0;
/** The mark of the entry the page is on now, kept here because a popstate says only where it landed. */
let at = 0;
let path = "";
let hearing = false;

/** An entry is a sheet's only on the page the sheet was opened over: a push of the app's own may have copied the state along with it. */
function marked(state: unknown): number {
  const mark = (state as State)?.[KEY] as Mark | undefined;
  return mark && mark.path === location.pathname ? mark.id : 0;
}
/** Where the page is on the history now, and which page that is. */
function stand(state: unknown): void {
  at = marked(state);
  path = location.pathname;
}

function onPop(e: PopStateEvent): void {
  const was = at, here = path;
  stand(e.state);
  /* the page went, whatever was over it */
  if (path !== here || !was || at >= was) return;
  const top = open[open.length - 1];
  /* nobody else hears of any of these: the page has not gone anywhere */
  const leaving = goingBack();
  if (top?.id === was && !leaving) { e.stopImmediatePropagation(); top.close(); return; }
  /* off an entry whose sheet had been shut already, or a key on the sheet that leaves the page: one further */
  if (leaving || !open.some((o) => o.id === was)) { e.stopImmediatePropagation(); history.back(); }
}

/**
 * Hear the backs, before Next does: a page tells its listeners in the order they came, and Next draws the page
 * again at the one that should only have shut a sheet. So it is called as the app's own code loads
 * (components/press/PressRoot.tsx), and Next listens once the page is up.
 */
export function hearBacks(): void {
  if (hearing || typeof window === "undefined" || isNativeApp()) return;
  hearing = true;
  window.addEventListener("popstate", onPop);
  /* A page opened from here is an entry with no mark on it, and only the push itself says that it came. */
  for (const f of ["pushState", "replaceState"] as const) {
    const own = history[f];
    history[f] = function (this: History, ...args: Parameters<History["pushState"]>) {
      own.apply(this, args);
      stand(history.state);
    };
  }
}

/** Something has opened over the page: `close` is what back does until the function handed back is called. */
export function backCloses(close: () => void): () => void {
  if (typeof window === "undefined" || isNativeApp()) return () => {};
  hearBacks();
  const id = ++ids;
  const mark: Mark = { id, path: location.pathname };
  const state = { ...(history.state as State), [KEY]: mark };
  const here = marked(history.state);
  /* on the entry of one that has been shut, that one is this one's now */
  if (here && !open.some((o) => o.id === here)) history.replaceState(state, "");
  else history.pushState(state, "");
  stand(state);
  const mine = { id, close };
  open.push(mine);
  return () => {
    const i = open.indexOf(mine);
    if (i >= 0) open.splice(i, 1);
  };
}
