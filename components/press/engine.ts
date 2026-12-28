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
 * (app/globals.css). Until the page has woken up, lib/press-boot.ts does the same
 * from the head.
 *
 * And what cannot be opened says no, so nothing on a page is ever dead under a thumb:
 *
 *   <button aria-disabled="true" data-no="">Speed rush <small data-why="">Opens on Sunday</small></button>
 *
 * `data-no` on the thing: it shakes its head, and nothing it does or opens happens.
 * `data-why` on the words in it (or on the thing itself) that say when or why: they are
 * there to be read for a moment. With less motion asked for, the words alone answer.
 * `aria-disabled` and never `disabled`, or the phone never tells us of the press.
 * A `Key` that is down, a `PictureKey` that is `shut`, and an answer or a segment that is
 * off bring both by themselves.
 */
import { still } from "./still";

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
/** No: left, right, a little left, and home. It is off its place in the first frame there is, as a key is down in it. */
const NO_MS = 180;
const NO: Keyframe[] = [{ translate: "-4px 0" }, { translate: "4px 0", offset: 0.38 }, { translate: "-2px 0", offset: 0.72 }, { translate: "0 0" }];
/** How long the words that say why stand out. */
const WHY_MS = 1600;
/** A key that did something and is now down for it: the second half of a double tap is not told no. */
const AGAIN_MS = 500;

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

const dead = (k: HTMLElement) => (k as HTMLButtonElement).disabled === true || k.getAttribute("aria-disabled") === "true" || k.getAttribute("aria-busy") === "true";
/** What is under the finger that cannot be opened, and says so. Something in it that can be pressed is still pressed. */
function shutAt(at: EventTarget | null): HTMLElement | null {
  const k = (at as Element | null)?.closest?.<HTMLElement>(`${PRESSABLE},[data-no]`);
  return !k || k.hasAttribute("data-no") ? k ?? null : dead(k) ? k.closest<HTMLElement>("[data-no]") : null;
}

export function attachPress(root: Document, onDown?: Felt, onUp?: () => void, onNo?: () => (() => void) | undefined): () => void {
  let el: HTMLElement | null = null;
  let downAt = 0;
  let wait = 0;
  let box: DOMRect | null = null;
  let from: [number, number] = [0, 0];
  const lifting = new Map<HTMLElement, number>();
  /** what is saying no, and what takes it back */
  const noes = new Map<HTMLElement, () => void>();
  /** a finger is on something shut */
  let shut: HTMLElement | null = null;
  /** where and when something was last pressed that could be */
  let did: { x: number; y: number; at: number } = { x: 0, y: 0, at: -Infinity };

  const no = (k: HTMLElement, felt = true) => {
    noes.get(k)?.();
    const move = still() ? null : k.animate(NO, { duration: NO_MS, easing: "ease-in-out" });
    const hush = felt ? onNo?.() : undefined;
    k.setAttribute("data-says-no", "");
    const back = () => { window.clearTimeout(id); noes.delete(k); k.removeAttribute("data-says-no"); };
    const id = window.setTimeout(back, WHY_MS);
    noes.set(k, () => { back(); move?.cancel(); hush?.(); });
  };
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
    shut = null;
    onUp?.();
  };

  const onPointerDown = (e: PointerEvent) => {
    keys = false;
    if (!e.isPrimary || e.button !== 0) return;
    const closed = shutAt(e.target);
    if (closed) {
      drop(true);
      if (performance.now() - did.at < AGAIN_MS && Math.hypot(e.clientX - did.x, e.clientY - did.y) < 44) return;
      shut = closed;
      from = [e.clientX, e.clientY];
      /* a scroll that begins on it is still a scroll */
      if (e.pointerType === "touch" && !closed.matches(".key") && canScroll(closed)) wait = window.setTimeout(() => { wait = 0; if (shut === closed) no(closed); }, LIST_WAIT_MS);
      else no(closed);
      return;
    }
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
    if (shut) {
      if (shut.closest("[data-swiping]")) cancel();
      else if (wait && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > MOVED_PX) drop(true);
      return;
    }
    if (!el || !box) return;
    /* a page that is being pulled aside is not being pressed (components/TabSwipe.tsx), and what the finger landed on lets go: a row is as wide as the swipe, and stayed lit all the way across */
    if (el.closest("[data-swiping]")) return drop(true);
    /* on its way somewhere before it has even gone down: a scroll or a swipe that starts here, and nothing was pressed or felt */
    if (wait) return Math.hypot(e.clientX - from[0], e.clientY - from[1]) > MOVED_PX ? drop(true) : undefined;
    const inside = e.clientX > box.left - SLACK && e.clientX < box.right + SLACK && e.clientY > box.top - SLACK && e.clientY < box.bottom + SLACK;
    if (inside) down(el);
    else el.removeAttribute("data-down");
  };
  const onPointerUp = (e: Event) => {
    if (shut) { const k = shut, tapped = !!wait; drop(true); if (tapped) no(k); return; }
    // Lifted before the wait was over: a tap, so it still goes down and comes up.
    if (el && wait) { window.clearTimeout(wait); wait = 0; down(el); }
    if (el?.hasAttribute("data-down") && e instanceof PointerEvent) did = { x: e.clientX, y: e.clientY, at: performance.now() };
    drop(false, !!el && el.hasAttribute("data-down") && goesSomewhere(el));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    keys = true;
    if (e.repeat || (e.key !== "Enter" && e.key !== " ")) return;
    const k = root.activeElement as HTMLElement | null, closed = k?.matches?.(PRESSABLE) ? shutAt(k) : null;
    if (closed) return no(closed, false);
    if (!k?.matches?.(PRESSABLE) || dead(k)) return;
    el = k;
    /* a keyboard is not felt, as on the system's own buttons */
    down(k, false);
  };
  /** The page is being scrolled after all, or pulled aside: it said nothing. */
  const cancel = () => { if (shut && !wait) noes.get(shut)?.(); drop(true); };
  const onClick = (e: MouseEvent) => {
    /* It has said no, so nothing it does or opens happens. The iPhone's own tick under it still may (components/ui/TapTick.tsx). */
    const closed = shutAt(e.target);
    if (closed) {
      e.stopPropagation();
      if (!(e.target as Element).closest(".tap-tick")) e.preventDefault();
      /* nobody's finger was on it: Enter in the form it belongs to, or a screen reader */
      if (!e.detail && !noes.has(closed)) no(closed, false);
      return;
    }
    /* Opened in a new tab, or stopped by the page: nobody is leaving after all. */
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
    noes.forEach((back) => back());
  };
}
