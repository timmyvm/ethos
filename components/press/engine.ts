/**
 * The press. One listener for the whole app, so everything goes down the same
 * way: down the instant a finger lands, up when it lifts, whatever screen,
 * sheet or error it is on.
 *
 * Why not `:active`:
 *  - iOS holds `:active` back while it decides whether you are scrolling, and a
 *    quick tap is over before it paints. A press you cannot see did not happen.
 *    So a key stays down for at least MIN_DOWN_MS, and a quick tap still shows
 *    the whole trip.
 *  - A finger that slides off the key lets it up, and sliding back takes it down
 *    again, as a real one does. The browser then fires no click, so what you see
 *    is what will happen.
 *  - Enter and Space press it too.
 *  - A key that takes you to another page stays down until you are there: it
 *    never comes up on a screen that is already leaving. A row that does stays
 *    lit, so on a slow signal it is plain what was heard.
 *
 * It only writes `data-down`. What going down looks like is the kit
 * (app/globals.css). Until the page has woken up, PRESS_BOOT does the same from
 * the head (components/press/PressRoot.tsx).
 */

/** Everything a person can press. */
const PRESSABLE = "a[href],button,summary,[role='button'],[role='tab'],[role='radio'],[role='checkbox'],[role='switch'],label[data-press],[data-press]";
/** In something that scrolls, a scroll that starts on one of these must not dent it. */
const IN_A_LIST = ".choice,.go-row,[data-press='row']";
/** A quick tap is 40 to 60 ms. Under this a press reads as a flicker. */
const MIN_DOWN_MS = 95;
const LIST_WAIT_MS = 45;
const MOVED_PX = 8;
/** Whether anything it is in can move under the finger. Where nothing can (every question of the first run), nobody is about to scroll, and it goes down as fast as a key does. */
const canScroll = (k: Element) => {
  for (let x = k.parentElement; x; x = x.parentElement) if (x.scrollHeight - x.clientHeight > 1 && (x === document.scrollingElement || /auto|scroll/.test(getComputedStyle(x).overflowY))) return true;
  return false;
};
/** How far outside the key a finger may drift before it lets go. */
const SLACK = 18;
/** How long a key that opens a page waits for that page before it comes back up: this long where nothing says the page is still coming, and up to this long where it does (Coming.tsx). */
const LEAVING_MS = 1200;
const COMING_MS = 8000;

type Felt = (el: HTMLElement) => void;

/** What can take you to another page, and is held until it is there. A tab is not: the mark under it moves instead. */
const LEAVES = "a:is(.key,.choice,.go-row,[data-press='row'])";
const goesSomewhere = (k: HTMLElement) => {
  if (!k.matches(`${LEAVES}[href]`)) return false;
  const a = k as HTMLAnchorElement;
  return !a.target && a.origin === window.location.origin && a.pathname + a.search !== window.location.pathname + window.location.search;
};

/** Whether they are going about it with a keyboard: the last thing that happened was a key and not a finger. A page they land on may then hand it the one thing to press, with the ring round it, and nobody else ever sees a ring. */
let keys = false;
export const byKeys = () => keys;

export function attachPress(root: Document, onDown?: Felt, onUp?: () => void): () => void {
  let el: HTMLElement | null = null;
  let downAt = 0;
  let wait = 0;
  let box: DOMRect | null = null;
  let from: [number, number] = [0, 0];
  const lifting = new Map<HTMLElement, number>();

  const dead = (k: HTMLElement) => (k as HTMLButtonElement).disabled === true || k.getAttribute("aria-disabled") === "true" || k.getAttribute("aria-busy") === "true";
  const down = (k: HTMLElement, felt = true) => {
    window.clearTimeout(lifting.get(k));
    lifting.delete(k);
    /* a record that is being turned has come up, and stays up until it is let go */
    if (k.hasAttribute("data-down") || k.hasAttribute("data-turning")) return;
    k.setAttribute("data-down", "");
    downAt = performance.now();
    if (felt) onDown?.(k);
  };
  const up = (k: HTMLElement, now = false, leaving = false) => {
    const left = now ? 0 : Math.max(leaving ? LEAVING_MS : 0, MIN_DOWN_MS - (performance.now() - downAt));
    if (left <= 0) return k.removeAttribute("data-down");
    const from = performance.now();
    const lift = () => {
      if (leaving && k.hasAttribute("data-coming") && performance.now() - from < COMING_MS) return void lifting.set(k, window.setTimeout(lift, 120));
      k.removeAttribute("data-down");
      lifting.delete(k);
    };
    lifting.set(k, window.setTimeout(lift, left));
  };
  const drop = (now = false, leaving = false) => {
    window.clearTimeout(wait);
    wait = 0;
    if (el) up(el, now, leaving);
    el = null;
    box = null;
    onUp?.();
  };

  const onPointerDown = (e: PointerEvent) => {
    keys = false;
    if (!e.isPrimary || e.button !== 0) return;
    const k = (e.target as Element | null)?.closest?.<HTMLElement>(PRESSABLE);
    if (!k || dead(k)) return;
    drop(true);
    el = k;
    box = k.getBoundingClientRect();
    from = [e.clientX, e.clientY];
    if (e.pointerType === "touch" && k.matches(IN_A_LIST) && canScroll(k)) {
      wait = window.setTimeout(() => { wait = 0; if (el === k) down(k); }, LIST_WAIT_MS);
    } else down(k);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!el || !box) return;
    /* a page that is being pulled aside is not being pressed (components/TabSwipe.tsx), and what the finger landed on lets go: a row is as wide as the swipe, and stayed lit all the way across */
    if (el.closest("[data-swiping]")) return drop(true);
    /* on its way somewhere before it has even gone down: a scroll or a swipe that starts here, and nothing was pressed or felt */
    if (wait) return Math.hypot(e.clientX - from[0], e.clientY - from[1]) > MOVED_PX ? drop(true) : undefined;
    const inside = e.clientX > box.left - SLACK && e.clientX < box.right + SLACK && e.clientY > box.top - SLACK && e.clientY < box.bottom + SLACK;
    if (inside) down(el);
    else el.removeAttribute("data-down");
  };
  const onPointerUp = () => {
    // Lifted before the wait was over: a tap, so it still goes down and comes up.
    if (el && wait) { window.clearTimeout(wait); wait = 0; down(el); }
    drop(false, !!el && el.hasAttribute("data-down") && goesSomewhere(el));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    keys = true;
    if (e.repeat || (e.key !== "Enter" && e.key !== " ")) return;
    const k = root.activeElement as HTMLElement | null;
    if (!k?.matches?.(PRESSABLE) || dead(k)) return;
    el = k;
    /* a keyboard is not felt, as on the system's own buttons */
    down(k, false);
  };
  const cancel = () => drop(true);
  /* Opened in a new tab, or stopped by the page: nobody is leaving after all. */
  const onClick = (e: MouseEvent) => {
    const k = (e.target as Element | null)?.closest?.<HTMLElement>(`${LEAVES}[data-down]`);
    if (k && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) up(k, true);
  };

  const passive = { passive: true, capture: true } as const;
  root.addEventListener("pointerdown", onPointerDown, passive);
  root.addEventListener("pointermove", onPointerMove, passive);
  root.addEventListener("pointerup", onPointerUp, passive);
  root.addEventListener("pointercancel", cancel, passive);
  root.addEventListener("keydown", onKeyDown, true);
  root.addEventListener("keyup", onPointerUp, true);
  root.addEventListener("click", onClick, true);
  window.addEventListener("blur", cancel);
  return () => {
    root.removeEventListener("pointerdown", onPointerDown, true);
    root.removeEventListener("pointermove", onPointerMove, true);
    root.removeEventListener("pointerup", onPointerUp, true);
    root.removeEventListener("pointercancel", cancel, true);
    root.removeEventListener("keydown", onKeyDown, true);
    root.removeEventListener("keyup", onPointerUp, true);
    root.removeEventListener("click", onClick, true);
    window.removeEventListener("blur", cancel);
    lifting.forEach((t) => window.clearTimeout(t));
  };
}
