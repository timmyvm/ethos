"use client";

import { CARRIED } from "@/lib/entrances";
import { CLOSE, R, ringDots } from "@/lib/record";
import { TAB_HREFS } from "@/lib/tabs";
import { still } from "./still";

/** What stood over their words in the wait. It still does while he goes through them once more (components/result/Score.tsx). */
let over = "";
export const leaveTitle = (title: string) => { over = title; };
export const titleWas = () => over;

export interface Box { left: number; top: number; width: number; height: number }
/** From one place to another: it is laid out where it is going, and drawn from where it was. */
const between = (from: Box, to: Box, k = 1): Keyframe[] => [{ transformOrigin: "0 0", transform: `translate(${(from.left - to.left) / k}px, ${(from.top - to.top) / k}px) scale(${from.width / to.width}, ${from.height / to.height})` }, { transformOrigin: "0 0", transform: "none" }];
/** On the one spring (app/globals.css, --move), or the nearest curve on a phone that has not got it. */
function ride(el: Element, frames: Keyframe[], how?: KeyframeAnimationOptions): Animation {
  const move = { id: CARRIED, duration: 400, easing: getComputedStyle(document.documentElement).getPropertyValue("--move").trim(), ...how };
  try { return el.animate(frames, move); }
  catch { return el.animate(frames, { ...move, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }); }
}

/**
 * To where he is on this one. Where that is behind the edge of something, his desk or his
 * key, whoever holds him says what (`data-behind`): he comes to it in front of everything,
 * and is behind it as he gets there. He was behind it the whole way, and so nowhere to be
 * seen, and then he came up out of it like somebody else.
 */
function toPlace(him: Element, from: Box, to: Box, k = 1): Animation {
  const holder = him.closest<HTMLElement>("[data-behind]"), edge = holder && document.querySelector(holder.dataset.behind!);
  const [start, end] = between(from, to, k);
  if (holder && edge) {
    const cut = (under: number) => `inset(-50% -50% ${under}% -50%)`;
    start.clipPath = cut(-10);
    end.clipPath = cut(Math.max(0, ((to.top + to.height - edge.getBoundingClientRect().top) / to.height) * 100));
    holder.animate([{ zIndex: 3 }, { zIndex: 3 }], { id: CARRIED, duration: 400 });
    /* the paw he holds on with is not there before he is */
    edge.querySelector("[data-paw]")?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.45 }, { opacity: 1, offset: 0.55 }, { opacity: 1 }], { id: CARRIED, duration: 400 });
  }
  return ride(him, [start, end]);
}

/**
 * Where something was on the last screen, so that on this one it comes from
 * there and never jumps: the line and Demos go from the recorder to the score,
 * and the line goes from the score to the record. On the landing he is the
 * `host`, and hops from there onto the key (Walk.tsx). And the `cover` of a game's card
 * grows to be the wall of the room it is played in:
 *
 *   leaveAt("cover", card)      as it is pressed (PictureKey does it for one with a cover)
 *   comeFrom("cover", wall)     in a layout effect of the page it opens: a flat div as big as the window
 *
 * The page the card was on stands behind it while it grows, and `:root` has
 * `data-crossing="cover"` for as long, so what else is on the new page can wait for it.
 * What is on the cover goes with it, to where that thing stands in the room (app/globals.css
 * `.cover-art`), and gives way to the real one there: without it a room began as an empty
 * sheet of its colour.
 */
type Thing = "line" | "him" | "host" | "cover";
const were = new Map<Thing, { at: DOMRect; when: number }>();
/** Longer ago than this and it was not the last screen: the page it was on its way to never came, or was opened beside this one. */
const WAS_MS = 8000;
const where = (name: Thing) => { const was = were.get(name); return was && performance.now() - was.when < WAS_MS ? was.at : undefined; };
export const leaveAt = (name: Thing, el: Element | null | undefined) => {
  if (!el) return;
  were.set(name, { at: el.getBoundingClientRect(), when: performance.now() });
  if (name === "cover") shelf = { scrolled: window.scrollY, bar: document.querySelector("nav.tabs"), art: (el.querySelector("svg")?.cloneNode(true) as Element | undefined) ?? null };
};
/** It was on the last screen, and nothing has come from there yet. */
export const isComing = (name: Thing) => where(name) !== undefined;
export function comeFrom(name: Thing, el: HTMLElement | null, how?: { duration: number; easing: string }) {
  const from = where(name);
  were.delete(name);
  if (!el || !from || still()) return;
  const to = el.getBoundingClientRect();
  if (!to.width || !to.height) return;
  /* a phone may be drawn smaller than it is laid out */
  const k = to.width / (el.offsetWidth || 1) || 1;
  if (name === "cover") return grow(el, from, to, k);
  if (how) el.animate(between(from, to, k), how);
  else toPlace(el, from, to, k);
}

/** The page the card was on: how far down it was, its tabs, and what was on the cover. And whether the cover has found its room. */
let shelf: { scrolled: number; bar: Element | null; art: Element | null } | null = null;
let grown = false;
const GROWS_MS = 320;
/** What is on the cover is gone by the time the room's own thing has come up in its place. */
const ART_MS = 420;
/** It ends a little bigger than the window: a spring takes a hundred milliseconds over its last hundredth, and all there was to see of that was a white line down two sides of the room. */
const PAST = 0.04;
/** Its corners are the card's, whatever it is stretched by on its way: round at the left, where the card is, and square at the right, where the words were. A wall that is less than the window (the pen man's office is a picture in a frame) ends at its own size, with its own corners. */
function grow(wall: HTMLElement, from: Box, to: Box, k: number) {
  const [x, y] = [(12 * to.width) / from.width / k, (12 * to.height) / from.height / k];
  const whole = to.width >= window.innerWidth - 1, past = whole ? PAST : 0, own = whole ? "0px" : getComputedStyle(wall).borderTopLeftRadius || "0px";
  const [start] = between(from, to, k), end = { transformOrigin: "0 0", transform: `translate(${(-to.width * past) / 2 / k}px, ${(-to.height * past) / 2 / k}px) scale(${1 + past})` };
  const art = shelf?.art;
  if (art) {
    const on = document.createElement("span");
    on.className = "cover-art";
    on.setAttribute("aria-hidden", "true");
    on.append(art);
    wall.after(on);
    /* it is as tall as the card, and its middle is the middle of the square */
    const side = from.height;
    ride(on, between({ left: from.left + (from.width - side) / 2, top: from.top, width: side, height: side }, boxOf(on), k), { duration: GROWS_MS });
    on.animate([{ opacity: 1 }, { opacity: 1, offset: 0.76 }, { opacity: 0 }], { duration: ART_MS, easing: "linear", fill: "forwards" });
    window.setTimeout(() => on.remove(), ART_MS);
  }
  ride(wall, [start, end], { duration: GROWS_MS });
  ride(wall, [{ borderRadius: `${x}px 0 0 ${x}px / ${y}px 0 0 ${y}px` }, { borderRadius: `${own} ${own} ${own} ${own} / ${own} ${own} ${own} ${own}` }], { duration: GROWS_MS });
  document.documentElement.dataset.crossing = "cover";
  grown = true;
  /* whoever else had a hand in it: nothing on the page waits for longer than this */
  window.setTimeout(() => { grown = false; if (document.documentElement.dataset.crossing === "cover") delete document.documentElement.dataset.crossing; }, GROWS_MS);
}
/** The page the card was on, as it stood, behind the room while that grows over it. Then it is put back: a finger may yet pull it in beside another tab (lib/tab-stand-in.ts). */
function standUnder(last: HTMLElement, now: HTMLElement): () => void {
  const { scrolled, bar } = shelf ?? { scrolled: 0, bar: null as Element | null };
  const rest = document.createElement("div"), page = document.createElement("div");
  rest.className = "last-page";
  rest.style.overflow = "clip";
  rest.inert = true;
  rest.setAttribute("aria-hidden", "true");
  page.className = "last-place";
  page.style.translate = `0 ${-scrolled}px`;
  page.append(...last.childNodes);
  rest.append(page, ...(bar && !bar.isConnected ? [bar] : []));
  now.append(rest);
  let over = false;
  const end = () => {
    if (over) return;
    over = true;
    window.clearTimeout(timer);
    last.append(...page.childNodes);
    rest.remove();
  };
  const timer = window.setTimeout(end, GROWS_MS);
  return end;
}

/* ------------------------------------------- one screen of a flow into the next */

/**
 * After a recording he is on nearly every screen, there is a key at the foot of all of
 * them, and the one that asks for a name is about the record on the one before it. So those
 * stay while the rest of a screen goes, and then they go to
 * where they are on the next: he walks, the key slides to its place, their record comes up
 * close. It was a fade to nothing and a new screen in one frame, with him gone from one
 * corner and there in the other.
 */
export type Stays = "him" | "record";
/** the key at the foot: where its place is, and its colours */
interface Foot { top: number; left: number; width: number; face: string; ink: string }
let left: { him: Box | null; foot: Foot | null; record: (Box & { /** which way round its groove was, from the top */ turned: number }) | null } | null = null;
const HIM = ".demos", KEY = ".shelf > .key", VINYL = ".rc-face";
/** A phone may be drawn smaller than it is laid out. */
const scaleOf = (flow: HTMLElement) => boxOf(flow).width / (flow.offsetWidth || 1) || 1;
/** How much of a record's box is vinyl (lib/record.ts): the rest is the deck it lies in. */
const ROUND = R.vinyl / 200;
/** The same on the one they put their name on (components/record/Face.tsx), whose label is open to be written on. */
const OPENS = R.label / R.vinyl / (CLOSE.label / CLOSE.vinyl);
const shown = (el: Element | null | undefined): Box | null => { const b = el && boxOf(el); return b && b.width && b.height ? b : null; };
/** Where the key's place is, whether it is up, down or on its way: a finger has only just let go of it. */
function footOf(flow: HTMLElement): Foot | null {
  const key = flow.querySelector<HTMLElement>(KEY), shelf = key?.parentElement, is = shown(key);
  if (!key || !shelf || !is) return null;
  const { backgroundColor: face, color: ink } = getComputedStyle(key);
  return { top: boxOf(shelf).top + (key.offsetTop - (key.offsetParent === shelf ? 0 : shelf.offsetTop)) * scaleOf(flow), left: is.left, width: is.width, face, ink };
}
/** Everything round it goes, and it does not. (What the boss and a round draw keeps its own line as well: app/globals.css, `.flow[data-going] > .round`.) */
function standOut(kept: Element | null | undefined, flow: HTMLElement) {
  if (!kept || !flow.contains(kept) || kept.closest("[data-points]")) return;
  let at: Element = kept;
  for (let up = at.parentElement; up && up !== flow; at = up, up = at.parentElement) {
    for (const other of up.children) if (other !== at) other.animate([{ opacity: 0 }], { duration: 170, easing: "ease-out", fill: "forwards" });
  }
  at.setAttribute("data-stays", "");
}
/** Before anything on it goes. */
export function leaveStep(flow: HTMLElement | null, stays: Stays) {
  /* held down while it is measured: between the finger lifting and this page saying so itself it is on its way up, and the next one would be drawn over it that much too high */
  if (stays === "record") flow?.querySelector(VINYL)?.closest(".rc-disc")?.setAttribute("data-low", "");
  if (flow) standOut(flow.querySelector(stays === "record" ? VINYL : HIM), flow);
  const disc = stays === "record" ? shown(flow?.querySelector(VINYL)) : null;
  left = {
    him: stays === "him" ? shown(flow?.querySelector(HIM)) : null,
    foot: flow && footOf(flow),
    record: disc && { left: disc.left + (disc.width * (1 - ROUND)) / 2, top: disc.top + (disc.height * (1 - ROUND)) / 2, width: disc.width * ROUND, height: disc.height * ROUND, turned: Number(flow?.querySelector<HTMLElement>(".rc")?.dataset.at ?? -90) + 90 },
  };
}
/** Only the key: the landing's way into the first run, where he has a move of his own (Walk.tsx). */
export function leaveFoot(flow: HTMLElement | null) { left = { him: null, foot: flow && footOf(flow), record: null }; }
/** Once the next is in its place, and before it is painted. */
export function arriveStep(flow: HTMLElement | null) {
  const was = left;
  left = null;
  if (!flow || !was || still()) return;
  /* where all of it is, before any of it moves */
  const all = boxOf(flow), k = scaleOf(flow), foot = footOf(flow);
  const him = flow.querySelector<HTMLElement>(HIM), key = flow.querySelector<HTMLElement>(KEY), face = flow.querySelector<HTMLElement>("[data-carries]");
  const rc = flow.querySelector<HTMLElement>(".rc[data-cutting]:not([data-phase='on'])");
  const [his, close, disc] = [shown(him), shown(face), shown(rc?.querySelector(VINYL))];
  /* A record they are about to cut comes up into its place, and the line it will be cut from is there already. */
  const under = disc ? all.top + all.height - disc.top + 16 : 0;
  if (rc && under) {
    /* his arms are drawn with the record, so until he is behind it he has his own */
    if (was.him) { rc.setAttribute("data-comes", ""); window.setTimeout(() => rc.removeAttribute("data-comes"), 200); }
    ride(rc, [{ transform: `translateY(${under / k}px)` }, { transform: "none" }]);
    const line = rc.querySelector(".rc-new");
    if (line) { ride(line, [{ translate: `0 ${-under / k}px` }, { translate: "0 0" }]); line.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: "ease-out" }); }
  }
  /* he is in what comes up, so he sets out from that much higher in it, and it comes up in front of him */
  if (him && his && was.him) { const from = { ...was.him, top: was.him.top - under }; if (!same(from, his)) toPlace(him, from, his, k); }
  /* with the ground under it, for what would show there while it is higher than its place */
  const ground = { boxShadow: "0 64px 0 var(--ground)" };
  if (key?.parentElement && foot && was.foot) {
    /* on a computer the front door has its key at the other end of the line, and that is another key */
    const one = Math.abs(was.foot.left - foot.left) < 3 && Math.abs(was.foot.width - foot.width) < 3, up = was.foot.top - foot.top;
    if (one && Math.abs(up) > 1) ride(key.parentElement, [{ ...ground, transform: `translateY(${up / k}px)` }, { ...ground, transform: "none" }]);
    if (one && was.foot.face !== foot.face) key.animate([{ backgroundColor: was.foot.face, color: was.foot.ink }, { backgroundColor: foot.face, color: foot.ink }], { duration: 120, easing: "ease-out" });
  }
  if (face && close && was.record) {
    /* It is the one they were looking at, so none of it fades in. It turns until its groove starts at the top, its label opens, and then there is something on it. */
    for (const el of [face, ...face.querySelectorAll("svg .rise")]) for (const a of el.getAnimations()) a.cancel();
    ride(face, between(was.record, close, k));
    const label = face.querySelector(".face-label");
    if (label) ride(label, [{ transform: `scale(${OPENS})` }, { transform: "none" }]);
    const cut = face.querySelector(".face-cut");
    if (cut) ride(cut, [{ transform: `rotate(${was.record.turned}deg)` }, { transform: "rotate(0deg)" }]);
    face.querySelector(":scope > div")?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.45 }, { opacity: 1 }], { duration: 340, easing: "ease-out" });
  }
}

/**
 * Where React takes a screen in the same frame as the next one is there (Stop, Start
 * reading), a copy of it goes from over the next: all of it but what is on both, `but`,
 * which is on its way there already.
 */
const COPY_MS = 150;
export function leaveCopy(flow: HTMLElement | null, ...but: (Element | null | undefined)[]) {
  const into = flow?.parentElement;
  if (!flow || !into || still()) return;
  /* what moves by itself is a black box in a copy */
  const not = [...but, ...flow.querySelectorAll("video, canvas")].filter((e): e is Element => !!e);
  not.forEach((e) => e.setAttribute("data-not-here", ""));
  /* a page has one `main`, and this is not it */
  const rest = document.createElement("div"), copy = document.createElement("div");
  for (const { name, value } of flow.attributes) if (!/^data-(live|results|step)$/.test(name)) copy.setAttribute(name, value);
  copy.append(...[...flow.childNodes].map((n) => n.cloneNode(true)));
  not.forEach((e) => e.removeAttribute("data-not-here"));
  rest.className = "last-page";
  rest.style.zIndex = "1";
  rest.inert = true;
  rest.setAttribute("aria-hidden", "true");
  rest.append(copy);
  into.append(rest);
  copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: COPY_MS, easing: "ease-out", fill: "forwards" });
  window.setTimeout(() => rest.remove(), COPY_MS);
}

/* ------------------------------------------------------ one page into another */

/**
 * Today, the recorder, and the record a recording is cut into are the same few things
 * in other places. So going from one of those pages to another is those things moving,
 * and only where there are none of them does the last page fade, from over the next.
 * Whoever sends somebody there says so (`crossTo`).
 * components/PageTransition.tsx has both pages in the frame they change places, and
 * hands them to `cross`: React has let go of the last one, so its very nodes stand in
 * this one for the moment they take to go, and what is on both is drawn once, by this one.
 */
let sent: { to: string; at: number; bar: Element | null; pose: string | null; breath: string } | null = null;
/** A page that took longer than this to come is a new page, and not the end of a move. */
const COMING_MS = 8000;
/** The face he has on, and how far through a breath he is. */
function howHeIs() {
  const him = document.querySelector<HTMLElement>(".flow .demos"), chest = him?.querySelector(".d-up");
  return him ? { pose: him.dataset.pose ?? null, breath: chest ? getComputedStyle(chest).transform : "none" } : null;
}
export function crossTo(path: string) { sent = { to: path, at: performance.now(), bar: document.querySelector("nav.tabs"), pose: null, breath: "none", ...howHeIs() }; }
/** And again as the last page is let go of: he may have changed since they pressed, and he has gone on breathing. */
export function lookAgain() { if (sent) Object.assign(sent, howHeIs()); }
/** They went somewhere else instead. */
export function crossOff() { sent = null; were.delete("cover"); }
/** A cover that was pressed goes to whatever page that opens, and never to a tab. */
const covers = (path: string) => isComing("cover") && !(TAB_HREFS as readonly string[]).includes(path);
export const isCrossing = (path: string) => ((sent?.to === path && performance.now() - sent.at < COMING_MS) || covers(path)) && !still();
/** The face he had on the page they are coming from. He arrives in it, and changes here. */
export const poseWas = () => (sent && isCrossing(sent.to) ? sent.pose : null);

/** What two of them have, by the same name on each. One that is in another goes along with it. */
const BOTH = { record: ".rc", key: ".rc-paper, .rec", mic: ".rc-label .mic, .rec > .mic", him: ".rc-him > .demos, .minute .demos, .walk-him .demos" };
/** What they will talk about: the same words on both. */
const TOPIC = ".today-topic > .head, .topic .keeps > :not(.invisible)";
/** What the label and the key say under their mic. The same word is one thing; "One more" is not "Talk", so one goes and the other comes. */
const TALK = ".rc-label .mic + span, .rec-talk";
const LINE = ".minute .line, .walk-line";
/** What a page says in words. */
const SAYS = "h1, h2, p, .topic, .tip";

/** The rest of the last page is gone by now, sooner where the next one's words stand where its words stood. And by now everything has got to where it is. */
const GONE_MS = { in: 150, back: 150, on: 110, first: 110 };
const THERE_MS = 440;
/** He walks. He is not dragged (Walk.tsx). */
const STEP: Keyframe[] = [{ transform: "none" }, { transform: "scale(1.04, 0.95)", offset: 0.1 }, { transform: "translateY(-7%) scale(0.98, 1.03)", offset: 0.4 }, { transform: "scale(1.05, 0.94)", offset: 0.76 }, { transform: "none" }];

const box = ({ left, top, width, height }: Box): Box => ({ left, top, width, height });
export const boxOf = (el: Element): Box => box(el.getBoundingClientRect());
/** Where something was, as whatever it is in will draw it: that one is on its way too. */
export const within = (b: Box, from: Box, to: Box): Box => ({ left: to.left + ((b.left - from.left) * to.width) / from.width, top: to.top + ((b.top - from.top) * to.height) / from.height, width: (b.width * to.width) / from.width, height: (b.height * to.height) / from.height });
const same = (a: Box, b: Box) => Math.max(Math.abs(a.left - b.left), Math.abs(a.top - b.top), Math.abs(a.width - b.width), Math.abs(a.height - b.height)) < 0.3;
const move = (el: Element, from: Box, to: Box) => { if (!same(from, to)) ride(el, between(from, to)); };

/** A row of things, each from where one of another row was. */
export function flyTo(were: readonly Box[] | undefined, to: Iterable<Element> | undefined) {
  if (!were || !to || still()) return;
  const els = [...to], are = els.map(boxOf);
  els.forEach((el, i) => { if (were[i]?.width) move(el, were[i], are[i]); });
}

/** Every word on its own, as a line can break after it: after a hyphen too. It is how a block of them says where its lines end. */
export const wordsIn = (text: string) => [...text.matchAll(/[^\s-]+-*|-+/g)].map((m) => ({ word: m[0], at: m.index }));
function wordBoxes(el: Element | null): Box[] {
  const text = el?.firstChild;
  if (!el || el.childNodes.length !== 1 || !(text instanceof Text)) return [];
  const range = document.createRange();
  return wordsIn(text.data).map(({ word, at }) => { range.setStart(text, at); range.setEnd(text, at + word.length); return box(range.getBoundingClientRect()); });
}
/** Which line each of them stands on. */
const linesOf = (words: readonly Box[]) => { let n = 0; return words.map((b, i) => (i && b.top - words[i - 1].top > b.height / 2 ? ++n : n)); };
/** The same words set twice, and every line ends at the same one. */
export const sameLines = (a: readonly Box[], b: readonly Box[]) => a.length > 0 && a.length === b.length && linesOf(a).join() === linesOf(b).join();
/** How long the new one waits, for where the old one stood to be clear. */
const CLEAR_MS = 60;
/**
 * A title that is on both pages is one block. Where its lines end at the same words it goes
 * from the one place to the other, moved and scaled from its top left corner, and is never set
 * again on the way. Where they do not, nothing crosses: the last page's is gone in the first
 * frame, and this one stands in its own place a moment later. A word at a time they went
 * through each other, every other day, on the most pressed key in the app (25 Dec).
 */
function moveTitle(el: HTMLElement, from: readonly Box[], to: readonly Box[]) {
  if (!sameLines(from, to)) return void el.animate([{ opacity: 0 }, { opacity: 0 }], { id: CARRIED, duration: CLEAR_MS });
  const own = boxOf(el), k = from[0].height / to[0].height;
  const at = [from[0].left - own.left - (to[0].left - own.left) * k, from[0].top - own.top - (to[0].top - own.top) * k];
  ride(el, [{ transformOrigin: "0 0", transform: `translate(${at[0]}px, ${at[1]}px) scale(${k})` }, { transformOrigin: "0 0", transform: "none" }]);
}

/**
 * The ring where the next groove goes is the minute nobody has said yet, rolled up
 * (lib/record.ts `bars` rolls up the one they have). So it opens at the foot into the
 * recorder's row of dots, and shuts again behind them if they go home without a word.
 * Its dots are where record/Disc.tsx draws them, round from the right, and these are
 * counted round from the foot, as a line rolls up.
 */
function ringOf(page: Element): Box[] {
  const ring = page.querySelector(".rc-next"), r = Number(ring?.querySelector("circle")?.getAttribute("r"));
  if (!ring || !r) return [];
  const { left, top, width } = boxOf(ring), u = width / 400, size = 3.8 * u, n = ringDots(r);
  return Array.from({ length: n }, (_, i) => { const a = (Math.ceil(n / 4 + 0.01) + i) * ((2 * Math.PI) / n); return { left: left + (200 + r * Math.cos(a)) * u - size / 2, top: top + (200 + r * Math.sin(a)) * u - size / 2, width: size, height: size }; });
}
/** From one row of them to the other. There are seldom as many on both, so where there are more they go two to a place. */
export const partners = (from: number, to: number) => Array.from({ length: Math.max(from, to) }, (_, i) => [Math.floor((i * from) / Math.max(from, to)), Math.floor((i * to) / Math.max(from, to))] as const);
function roll(from: Box[], to: Box[]): HTMLElement {
  const row = document.createElement("div");
  row.className = "last-dots";
  row.append(...partners(from.length, to.length).map(([a, b]) => {
    const dot = document.createElement("i"), { left, top, width, height } = to[b];
    dot.style.cssText = `left:${left}px;top:${top}px;width:${width}px;height:${height}px`;
    ride(dot, between(from[a], to[b]));
    return dot;
  }));
  return row;
}

/** The wide key of the first run draws in to the round one they talk with: its words go, and what is on that one comes. */
const DRAWN_MS = 277;
function drawIn(key: Element, rec: Element, from: Box, to: Box): HTMLElement {
  const el = document.createElement("div"), word = document.createElement("span");
  el.className = "last-key";
  word.textContent = key.textContent;
  el.append(word, ...[...rec.querySelectorAll(":scope > :is(.mic, .rec-talk)")].map((is) => is.cloneNode(true)));
  const at = (b: Box, round: number) => ({ left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px`, borderRadius: `${round}px` });
  el.animate([at(from, 12), at(to, to.width / 2)], { duration: DRAWN_MS, easing: "cubic-bezier(0.3, 0.9, 0.3, 1)", fill: "both" });
  return el;
}

/** The last page, whole, standing in the next one for the moment it takes to go. Then it is put back where it was: a finger may yet pull it in beside another tab (lib/tab-stand-in.ts). */
function stand(was: HTMLElement, into: HTMLElement, bar: Element | null) {
  /* the first run is as wide as the window it is in, and has the app's frame open to it (app/globals.css, the door); in here it is a phone's column like the rest */
  const home = [was.parentNode!, was.nextSibling] as const, open = was.getAttribute("data-wide"), rest = document.createElement("div");
  was.removeAttribute("data-wide");
  rest.className = "last-page";
  rest.inert = true;
  rest.setAttribute("aria-hidden", "true");
  rest.append(was, ...(bar && !bar.isConnected ? [bar] : []));
  into.append(rest);
  return {
    rest,
    go: (ms: number) => void was.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: "ease-out", fill: "forwards" }),
    back: () => { if (open !== null) was.setAttribute("data-wide", open); was.getAnimations({ subtree: true }).forEach((a) => a.cancel()); home[0].insertBefore(was, home[1]); rest.remove(); },
  };
}

/** One page into another, and what puts everything back at the end of it. */
export function cross(last: HTMLElement, now: HTMLElement): (() => void) | null {
  const { bar, breath } = sent ?? { bar: null, breath: "none" };
  /* A cover, and the page it opened has made a wall of it. Or that page has no use for one, and comes in as any page further in does (PageTransition.tsx). */
  if (grown) { grown = false; sent = null; return standUnder(last, now); }
  if (!sent) { were.delete("cover"); now.classList.add("push-right"); return null; }
  sent = null;
  const [was, is] = [last, now].map((p) => p.querySelector<HTMLElement>(".flow"));
  /** talking, for the first time ever or from the record; home with one more on it; or home again without a word */
  const how = was?.querySelector(".walk-line") ? "first" : is?.querySelector(".rec") ? "in" : was?.querySelector(".rc, [data-carries]") ? "on" : "back";
  const wide = how === "first" ? was?.querySelector<HTMLElement>(".shelf > .key") : null;
  /** the record they were asked to put their name on is Today's, smaller (components/account/PutYourName.tsx) */
  const signed = was?.querySelector<HTMLElement>("[data-carries]");
  if (!was || !is) return null;
  /* Nothing to carry (home from one too short to score), or nowhere to carry it to: the next page is there at once, what is on its way on it too, and the last one goes from over it. Never a blank one between the two. */
  if (!(wide ?? signed ?? was.querySelector(BOTH.key)) || !is.querySelector(BOTH.key)) {
    const said: HTMLElement[] = [];
    const last = stand(was, now, bar);
    last.rest.style.zIndex = "1";
    /* two pages of words over each other are no words at all: the last one's are gone in the first frame, and what this one is about comes a moment later */
    was.querySelectorAll<HTMLElement>(SAYS).forEach((el) => { el.style.visibility = "hidden"; said.push(el); });
    is.querySelector(TOPIC)?.animate([{ opacity: 0 }, { opacity: 0 }], { id: CARRIED, duration: CLEAR_MS });
    const back = () => { said.forEach((el) => { el.style.visibility = ""; }); last.back(); };
    is.style.setProperty("--skeleton-wait", "0ms");
    last.go(GONE_MS.back);
    const timer = window.setTimeout(back, GONE_MS.back);
    return () => { window.clearTimeout(timer); back(); };
  }
  const talks = how === "in" || how === "first";
  /* found while they are still two pages: in a moment one is in the other */
  const on = (what: string) => [was, is].map((p) => p.querySelector<HTMLElement>(what)) as [HTMLElement | null, HTMLElement | null];
  const talk = on(TALK), says = !!talk[0] && talk[0].textContent === talk[1]?.textContent;
  const both = [...Object.values(BOTH), ...(says ? [TALK] : [])].map(on), topic = on(TOPIC), line = on(LINE), key = on(BOTH.key), needle = on(".rc-swing"), number = was.querySelector(".rc-label > b");
  /* over the recorder, and under Today */
  const old = stand(was, talks ? is : now, bar);

  /* where everything is, before any of it moves */
  topic[1]?.getAnimations().forEach((a) => a.finish());
  const pairs = both.flatMap(([a, b]) => (a && b ? [{ a, b, from: boxOf(a), to: boxOf(b) }] : [])).filter((p) => p.from.width && p.to.width);
  const said = topic[0]?.textContent === topic[1]?.textContent ? topic.map(wordBoxes) : [[], []];
  const rows = line.map((l) => [...(l?.children ?? [])].map(boxOf)), ring = how === "in" ? ringOf(was) : how === "back" ? ringOf(is) : [];
  const [dotsWere, dotsAre] = how === "in" ? [ring, rows[1]] : how === "back" ? [rows[0], ring] : rows;
  /* the first run stands on the recorder's own line already, and then there is nothing to move */
  const rolls = dotsWere.length > 0 && dotsAre.length > 0 && !(how === "first" && dotsWere.every((d, i) => dotsAre[i] && same(d, dotsAre[i])));
  const across = wide ? [boxOf(wide), boxOf(key[1]!)] : null;

  document.documentElement.dataset.crossing = how;
  const hidden = [...pairs.map((p) => p.a), ...(talk[0] ? [talk[0]] : []), ...(topic[0] ? [topic[0]] : []), ...(wide ? [wide, line[0]!] : []), ...(rolls ? [line[how === "back" ? 0 : 1]!, ...[was, is].flatMap((p) => p.querySelector<HTMLElement>(".rc-next") ?? [])] : [])];
  hidden.forEach((el) => { el.style.visibility = "hidden"; });
  /* the key lands still down, and comes up once it is there (app/globals.css) */
  const lip = talks ? parseFloat(getComputedStyle(key[1]!).getPropertyValue("--depth")) || 0 : 0;
  for (const { b, from, to } of pairs) {
    const holds = pairs.find((p) => p.b !== b && p.b.contains(b));
    move(b, holds ? within(from, holds.from, holds.to) : { ...from, top: from.top - (b === key[1] ? lip : 0) }, to);
  }
  const k = pairs.find((p) => p.b === key[1]);
  const extra: Element[] = [];
  /** something of the move's own, on this page: it is placed from the phone's corner, and on a computer the page is not in it */
  const corner = boxOf(is), put = (el: HTMLElement) => { el.style.translate = `${-corner.left}px ${-corner.top}px`; is.append(el); extra.push(el); };
  if (across) put(drawIn(wide!, key[1]!, across[0], { ...across[1], top: across[1].top + lip }));
  /* the one with their name on it grows into Today's, over it until it has gone; and he comes up from behind it, which he was not on that page */
  if (signed && how === "on") {
    old.rest.style.zIndex = "1";
    const record = is.querySelector(".rc")!, [small, disc, all] = [signed, is.querySelector(".rc-disc")!, record].map(boxOf);
    move(record, within(all, disc, small), all);
    ride(signed, between(disc, small).reverse(), { fill: "forwards" });
    if (both[3][1]) ride(both[3][1], [{ translate: "0 80%" }, { translate: "0 0" }]);
    is.querySelectorAll(".rc-arm").forEach((arm) => arm.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], { duration: 360, easing: "ease-out" }));
  }
  /* home with one more on it: the needle goes from that one to where the next will be, and what the label said turns over */
  if (how === "on") {
    const [from, to] = needle.map((n) => n && getComputedStyle(n).transform), [lit, light] = needle.map((n) => n?.querySelector("circle"));
    if (from && to) ride(needle[1]!, [{ transform: from }, { transform: to }]);
    if (lit && light) ride(light, [{ fill: getComputedStyle(lit).fill }, { fill: getComputedStyle(light).fill }]);
    if (number) { is.querySelector(".rc-label")!.append(number); extra.push(number); }
  }
  if (!says && talk[1] && how !== "first" && how !== "on") {
    const own = boxOf(talk[1]);
    if (how === "back" && k) move(talk[1], within(own, k.to, k.from), own);
    talk[1].animate([{ opacity: 0 }, { opacity: 1 }], { id: CARRIED, duration: 140, delay: 100, fill: "backwards", easing: "ease-out" });
  }
  if (rolls) put(roll(dotsWere, dotsAre));
  if (topic[0] && topic[1]) moveTitle(topic[1], said[0], said[1]);
  const [himWas, himIs] = both[3];
  /* He on Today with nowhere to land on the recorder: he goes with the last page, and the record, the key and the line still carry. */
  if ((how === "in" || how === "back" || how === "first") && himWas && !himIs) himWas.animate([{ opacity: 1 }, { opacity: 0 }], { duration: GONE_MS[how], easing: "ease-out", fill: "forwards" });
  if ((how === "in" || how === "back" || how === "first") && himIs) himIs.querySelector(".d-in")?.animate(STEP, { duration: 420, easing: "ease-in-out" });
  /* half way through a breath, and he goes on with it */
  if (breath !== "none") himIs?.querySelector(".d-up")?.animate([{ transform: breath }, { transform: "none" }], { duration: 300, easing: "ease-in-out" });
  /* on the record his tail is behind it and not drawn, so he goes there with the one he had */
  if (how === "back" && himWas && himIs) { const tail = himWas.querySelector(".d-back")?.cloneNode(true) as Element | undefined; if (tail) { himIs.querySelector(".d-all")?.prepend(tail); extra.push(tail); } }
  old.go(GONE_MS[how]);

  let over = false;
  const end = () => {
    if (over) return;
    over = true;
    window.clearTimeout(timer);
    extra.forEach((el) => el.remove());
    delete document.documentElement.dataset.crossing;
    /* whole again, and back where it was */
    hidden.forEach((el) => { el.style.visibility = ""; });
    old.back();
  };
  const timer = window.setTimeout(end, THERE_MS);
  return end;
}
