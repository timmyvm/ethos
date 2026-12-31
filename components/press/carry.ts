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
/** What travels gets to where it is in this long, on the one spring (app/globals.css, --move), or on the nearest curve on a phone that has not got it. */
const MOVE_MS = 400;
export function ride(el: Element, frames: Keyframe[], how?: KeyframeAnimationOptions): Animation {
  const move = { id: CARRIED, duration: MOVE_MS, easing: getComputedStyle(document.documentElement).getPropertyValue("--move").trim(), ...how };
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
  const [start, end] = between(from, to, k), frames = [start, end];
  if (holder && edge) {
    const cut = (under: number) => `inset(-50% -50% ${under}% -50%)`;
    /* all of him until he is nearly there: cut any sooner, his feet were off him while he was still in front of the key */
    start.clipPath = cut(-10);
    frames.splice(1, 0, { offset: 0.88, clipPath: cut(0) });
    end.clipPath = cut(Math.max(0, ((to.top + to.height - edge.getBoundingClientRect().top) / to.height) * 100));
    /* whoever holds him cuts his tail at the side of the poster, and him with it for as long as he is still on his way there: so it lets all of him by, and only takes the tail back as he lands */
    const own = getComputedStyle(holder).clipPath, open = "inset(-600% -600% -600% -600%)";
    holder.animate(own.startsWith("inset(") ? [{ zIndex: 3, clipPath: open }, { zIndex: 3, clipPath: open, offset: 0.5 }, { zIndex: 3, clipPath: own }] : [{ zIndex: 3 }, { zIndex: 3 }], { id: CARRIED, duration: 400 });
    /* the paw he holds on with is not there before he is */
    edge.querySelector("[data-paw]")?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.45 }, { opacity: 1, offset: 0.55 }, { opacity: 1 }], { id: CARRIED, duration: 400 });
  }
  return ride(him, frames);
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
 * What stands on it goes along, to where the same thing stands in the room (`landIn`, below).
 */
type Thing = "line" | "him" | "host" | "cover";
const were = new Map<Thing, { at: DOMRect; when: number }>();
/** Longer ago than this and it was not the last screen: the page it was on its way to never came, or was opened beside this one. */
const WAS_MS = 8000;
const where = (name: Thing) => { const was = were.get(name); return was && performance.now() - was.when < WAS_MS ? was.at : undefined; };
export const leaveAt = (name: Thing, el: Element | null | undefined) => {
  if (!el) return;
  were.set(name, { at: el.getBoundingClientRect(), when: performance.now() });
  if (name === "cover") shelf = { scrolled: window.scrollY, bar: document.querySelector("nav.tabs"), tile: tileOf(el), left: el.querySelector("svg") };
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

/** The page the card was on: how far down it was, its tabs, the tile itself, and the picture that has left it. And whether that has found its room, and if that is all of the window. */
let shelf: { scrolled: number; bar: Element | null; tile: Tile | null; left: SVGSVGElement | null } | null = null;
let grown: "window" | "picture" | false = false;
const GROWS_MS = 320;
/** What is only on one of the two is gone by now, or comes in as long before the end. */
const FADES_MS = 110;
/** What came from the tile is gone by now: the room's own is there over it as it lands. */
const GIVES_WAY_MS = 380;
/** It ends a little bigger than the window: a spring takes a hundred milliseconds over its last hundredth, and all there was to see of that was a white line down two sides of the room. */
const PAST = 0.04;

/**
 * A tile is its room in small, so what stands in the one stands in the other: a door, a lamp, a window, two people, a
 * clock, a pen. Each of them has one name in both drawings (`data-lands`: components/press/art.tsx, and what is in the
 * rooms) and is one thing. The tile's own goes from where it was to where the room's is, as big as that and turned as
 * that is, and lies on it there until it gives way. Where that is, is measured and never typed: a question of three
 * lines moves a door, and with places that were typed there were two doors, two lamps and two pens. What goes with it is
 * in one group with it (`data-along`), and what only the tile has goes out with the tile (`data-fades`, and whatever has
 * no name). Out of the room again it is the same the other way about (`backIn`).
 */
interface Drawn { /** where it is: what takes a square of one by one to it */ at: DOMMatrix; /** it, and nothing else, on that square */ is: SVGSVGElement }
interface Tile { /** how round its four corners are, from the top left */ round: readonly number[]; things: Map<string, Drawn>; /** whatever on it has no name */ rest: Drawn }

/** Where something is, how big, and how it is turned. */
function squareOf(el: Element): DOMMatrix | null {
  const at = shown(el), m = el instanceof SVGGraphicsElement && el.ownerSVGElement ? el.getScreenCTM() : null;
  if (!at) return null;
  if (!m || Math.abs(m.b) + Math.abs(m.c) < 0.001) return new DOMMatrix([at.width, 0, 0, at.height, at.left, at.top]);
  /* a turned one: which way its two sides go is in its own points, and how long they are is in the box round it, which every phone gives in the same ones */
  const { width, height } = (el as SVGGraphicsElement).getBBox(), k = at.width / (Math.abs(m.a) * width + Math.abs(m.c) * height);
  const [a, b, c, d] = [m.a * width * k, m.b * width * k, m.c * height * k, m.d * height * k];
  return new DOMMatrix([a, b, c, d, at.left + (at.width - a - c) / 2, at.top + (at.height - b - d) / 2]);
}
/** A copy that looks as it does where it is: what that page's own stylesheet does to it (app/look/games.css) is on nothing anywhere else. */
function copyOf(el: SVGElement): SVGElement {
  const copy = el.cloneNode(true) as SVGElement, [all, are] = [el, copy].map((e) => [e, ...e.querySelectorAll<SVGElement>("[class]")]);
  all.forEach((e, i) => {
    const { display, transform } = getComputedStyle(e);
    if (display === "none") are[i].style.display = display;
    else if (e.hasAttribute("class") && transform !== "none") are[i].style.transform = transform;
  });
  return copy;
}
/** A tile as it stands: its corners, and each thing on it by itself. */
function tileOf(cover: Element): Tile | null {
  const svg = cover.querySelector("svg"), all = svg && squareOf(svg);
  if (!svg || !all) return null;
  const css = getComputedStyle(cover), rest = copyOf(svg) as SVGSVGElement, things = new Map<string, Drawn>();
  rest.querySelectorAll("[data-along], [data-lands]").forEach((el) => el.remove());
  for (const el of svg.querySelectorAll<SVGGraphicsElement>("[data-lands]")) {
    const at = squareOf(el), { x, y, width, height } = el.getBBox(), whole = el.closest<SVGElement>("[data-along]") ?? el, copy = copyOf(whole), is = svg.cloneNode(false) as SVGSVGElement;
    if (!at) continue;
    /* on a square of its own, so where it was in the picture is not in it */
    if (whole === el) { copy.removeAttribute("transform"); copy.style.transform = "none"; }
    is.setAttribute("viewBox", `${x} ${y} ${width} ${height}`);
    is.setAttribute("preserveAspectRatio", "none");
    is.append(copy);
    things.set(el.getAttribute("data-lands")!, { at, is });
  }
  return { round: [css.borderTopLeftRadius, css.borderTopRightRadius, css.borderBottomRightRadius, css.borderBottomLeftRadius].map((r) => parseFloat(r) || 0), things, rest: { at: all, is: rest } };
}
/** What in a room has a name on its tile as well, and where it stands. */
const landsIn = (room: Element) => [...room.querySelectorAll("[data-lands]")].flatMap((el) => { const at = squareOf(el); return at ? [{ el, name: el.getAttribute("data-lands")!, at }] : []; });
const fades = (el: Element, which: "goes" | "comes", ms = FADES_MS, delay = 0) => void el.animate([{ opacity: which === "goes" ? 1 : 0 }, { opacity: which === "goes" ? 0 : 1 }], { duration: ms, delay, easing: "ease-out", fill: "both" });
/** On `over`, from one place to another. It is drawn as big as the bigger of them, so it is sharp there and only ever made smaller. */
function fly(over: HTMLElement, { is }: Drawn, from: DOMMatrix, to: DOMMatrix, duration: number) {
  const { left, top, width } = boxOf(over), k = width / (over.offsetWidth || 1) || 1;
  const long = (m: DOMMatrix) => [Math.hypot(m.a, m.b) / k, Math.hypot(m.c, m.d) / k], [w, h] = long(from)[0] > long(to)[0] ? long(from) : long(to);
  const here = new DOMMatrix([1 / k, 0, 0, 1 / k, -left / k, -top / k]), at = (m: DOMMatrix) => ({ transform: `${here.multiply(m).scale(1 / w, 1 / h)}` });
  is.getAnimations().forEach((a) => a.cancel());
  Object.assign(is.style, { width: `${w}px`, height: `${h}px`, ...at(to) });
  over.append(is);
  if (from !== to) ride(is, [at(from), at(to)], { duration });
}
/** Its corners on the way from one size to another: as round to look at as they are to be there, and round, however much it is stretched by. */
const corners = (from: readonly number[], to: readonly number[], by: (p: number) => readonly [x: number, y: number], k: number): Keyframe[] => [0, 0.15, 0.35, 0.6, 0.85, 1].map((p) => {
  const at = from.map((r, i) => r + (to[i] - r) * p), [x, y] = by(p);
  return { offset: p, borderRadius: `${at.map((r) => `${r / x / k}px`).join(" ")} / ${at.map((r) => `${r / y / k}px`).join(" ")}` };
});
const FOUR = [0, 1, 2, 3] as const;
/** The front of a room while it is no more than the foot of its tile: as wide as that, and with nothing under it yet. */
const flat = ({ left, top, width, height }: Box): Box => ({ left, top: top + height, width, height: 0 });
/** Everything a wall stands in but the wall itself and `keep`. */
function round(flow: Element, keep: readonly (Element | null | undefined)[]): Element[] {
  return [...flow.children].flatMap((el) => (keep.includes(el) ? [] : keep.some((k) => k && el.contains(k)) ? round(el, keep) : [el]));
}

/** What is on a wall is seen where that is: a tile cuts what is on it, and so does the room, and on the way so does the wall. */
function seenIn(on: HTMLElement, ...walls: readonly Box[]): Keyframe[] {
  const { left, top, width, height } = boxOf(on), k = width / (on.offsetWidth || 1) || 1;
  return walls.map((b) => ({ clipPath: `inset(${[b.top - top, left + width - b.left - b.width, top + height - b.top - b.height, b.left - left].map((n) => `${n / k}px`).join(" ")})` }));
}

/** What is on its way to a room that is still being drawn. */
let landing: { on: HTMLElement; things: Tile["things"] } | null = null;
const land = (places: ReturnType<typeof landsIn>) => places.forEach(({ name, at }) => {
  const thing = landing?.things.get(name);
  if (!landing || !thing) return;
  landing.things.delete(name);
  fly(landing.on, thing, thing.at, at, GROWS_MS);
  thing.is.querySelectorAll("[data-fades]").forEach((el) => fades(el, "goes"));
});
/** A room says so once what stands in it is drawn and is where it stays, and before it is painted: what was on the tile goes there. For one nobody came to by its tile it does nothing. */
export const landIn = (room: Element | null) => { if (landing && room) land(landsIn(room)); };

/** A wall that is less than the window (the pen man's office is a picture in a frame) ends at its own size, with its own corners. */
function grow(wall: HTMLElement, from: Box, to: Box, k: number) {
  const tile = shelf?.tile, whole = to.width >= window.innerWidth - 1, past = whole ? PAST : 0, own = whole ? 0 : parseFloat(getComputedStyle(wall).borderTopLeftRadius) || 0;
  const ends: Box = { left: to.left - (to.width * past) / 2, top: to.top - (to.height * past) / 2, width: to.width * (1 + past), height: to.height * (1 + past) };
  const [start] = between(from, to, k), [end] = between(ends, to, k), front = wall.closest(".flow")?.querySelector<HTMLElement>("[data-front]");
  /* what stands on the wall itself moves with it from here on, so it says where it will be now */
  const inside = landsIn(wall), on = document.createElement("div");
  on.className = "cover-art";
  on.setAttribute("aria-hidden", "true");
  wall.after(on);
  if (tile) {
    /* all of it is where it was, and going; and then what has somewhere to go goes there */
    for (const thing of [tile.rest, ...tile.things.values()]) { fly(on, thing, thing.at, thing.at, 0); fades(thing.is, "goes"); }
    landing = { on, things: tile.things };
    land(inside);
  }
  ride(on, seenIn(on, from, ends), { duration: GROWS_MS });
  on.animate([{ opacity: 1 }, { opacity: 1, offset: GROWS_MS / GIVES_WAY_MS }, { opacity: 0 }], { duration: GIVES_WAY_MS, easing: "linear", fill: "forwards" });
  window.setTimeout(() => on.remove(), GIVES_WAY_MS);
  ride(wall, [start, end], { duration: GROWS_MS });
  ride(wall, corners(tile?.round ?? [0, 0, 0, 0], FOUR.map(() => own), (p) => [from.width / to.width + (1 + past - from.width / to.width) * p, from.height / to.height + (1 + past - from.height / to.height) * p], k), { duration: GROWS_MS });
  /* the front of the room comes out of the foot of the tile, so what stood on that stands on a ledge the whole way */
  const at = shown(front);
  if (front && at) ride(front, [between(flat(from), at, k)[0], between({ ...ends, top: at.top, height: ends.top + ends.height - at.top }, at, k)[0]], { duration: GROWS_MS });
  document.documentElement.dataset.crossing = "cover";
  grown = whole ? "window" : "picture";
  /* whoever else had a hand in it: nothing on the page waits for longer than this */
  window.setTimeout(() => { grown = false; landing = null; if (document.documentElement.dataset.crossing === "cover") delete document.documentElement.dataset.crossing; }, GROWS_MS);
}
/** How long a room takes to be its tile again, and what is only in the room to be gone. */
const SHUTS_MS = 280, LEAVES_MS = 90;
/** The wall of a room that is up: not one whose lights have just come up. */
const ROOM = "[data-grows]:not([data-gone] > *)";
/**
 * Out of a room by its own cross it is the way in the other way about: the room stands over Games and goes back into the
 * tile it is, with its ledge, and what stands on that is the tile's own from the first frame, from where the room's was to
 * where it is on the tile. So at the end it is the tile, and nothing is taken away. The window used to go from dark green
 * to white in one frame. Null where that tile is not on the page.
 */
function backIn(last: HTMLElement, now: HTMLElement): (() => void) | null {
  const wall = last.querySelector<HTMLElement>(ROOM), flow = wall?.closest<HTMLElement>(".flow"), cover = wall && now.querySelector<HTMLElement>(`.pk[data-set="${wall.dataset.grows}"] > .pk-cover`), picture = cover?.querySelector("svg");
  if (!wall || !flow || !cover || !picture) return null;
  const old = stand(flow, now, null), on = document.createElement("div");
  old.rest.style.zIndex = "40";
  on.className = "cover-art";
  wall.after(on);
  document.documentElement.dataset.crossing = "out";
  let timer = 0;
  /* Not before this frame is drawn: a phone puts a page back where it was scrolled to once it is told of it, which is after this and before anybody has seen it. */
  const begins = requestAnimationFrame(() => {
    old.rest.style.top = `${-boxOf(now).top}px`;
    if (shown(cover)) shuts({ flow, wall, on, cover });
    /* what is on its way to the tile is not on it yet */
    picture.style.visibility = "hidden";
    timer = window.setTimeout(end, SHUTS_MS);
  });
  let done = false;
  const end = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(begins);
    window.clearTimeout(timer);
    picture.style.visibility = "";
    on.remove();
    delete document.documentElement.dataset.crossing;
    old.back();
  };
  return end;
}
/** The room, shutting: `on` is over its wall, for what goes from the one to the other. */
function shuts({ flow, wall, on, cover }: { flow: HTMLElement; wall: HTMLElement; on: HTMLElement; cover: HTMLElement }) {
  const tile = tileOf(cover), to = boxOf(cover), from = boxOf(wall), k = from.width / (wall.offsetWidth || 1) || 1, whole = from.width >= window.innerWidth - 1;
  if (!tile) return;
  const own = parseFloat(getComputedStyle(wall).borderTopLeftRadius) || 0, places = landsIn(flow), front = flow.querySelector<HTMLElement>("[data-front]"), at = shown(front);
  const how = { duration: SHUTS_MS, fill: "forwards" } as const;
  /* the words, the dark and what there is to press are on that wall, and nowhere on Games */
  const cut = whole ? flow : on;
  ride(cut, seenIn(cut, from, to), how);
  const unseen = (el: Element | null | undefined) => el?.animate([{ visibility: "hidden" }, { visibility: "hidden" }], how);
  /* what is on the tile and was not in the room is there again as it gets there */
  const comes = (el: Element) => fades(el, "comes", FADES_MS, SHUTS_MS - FADES_MS);
  fly(on, tile.rest, tile.rest.at, tile.rest.at, 0);
  comes(tile.rest.is);
  for (const [name, thing] of tile.things) {
    const was = places.find((p) => p.name === name);
    fly(on, thing, was?.at ?? thing.at, thing.at, SHUTS_MS);
    if (!was) comes(thing.is);
    thing.is.querySelectorAll("[data-fades]").forEach(comes);
    /* the room's own is that one now */
    unseen(was?.el.closest("[data-along]") ?? was?.el);
  }
  /* On the wall it goes, and whoever sat between two who are on their way goes first. Round a wall that is less than the window it stands on Games by now, and two pages of words over each other are no words at all. */
  for (const el of round(flow, [wall, on, front])) { if (whole) fades(el, "goes", el.matches(".game-set") ? LEAVES_MS / 2 : LEAVES_MS); else unseen(el); }
  for (const el of [...wall.children, ...(front?.children ?? [])]) fades(el, "goes", LEAVES_MS);
  ride(wall, [between(to, from, k)[1], between(to, from, k)[0]], how);
  ride(wall, corners(FOUR.map(() => own), tile.round, (p) => [1 + (to.width / from.width - 1) * p, 1 + (to.height / from.height - 1) * p], k), how);
  /* a tile may be another colour than its room: a step lighter in the dark, and grey once today's rounds are had */
  wall.animate([{ backgroundColor: getComputedStyle(wall).backgroundColor }, { backgroundColor: getComputedStyle(cover.parentElement!).backgroundColor }], how);
  if (front && at) ride(front, [between(flat(to), at, k)[1], between(flat(to), at, k)[0]], how);
}
/** The page the card was on, as it stood, behind the room while that grows over it. Then it is put back: a finger may yet pull it in beside another tab (lib/tab-stand-in.ts). */
function standUnder(last: HTMLElement, now: HTMLElement): () => void {
  const { scrolled, bar, left: picture } = shelf ?? { scrolled: 0, bar: null as Element | null, left: null };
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
  /* what was on the tile is on its way, so it is not on the tile: under a wall that is less than the window it was still to be seen there */
  if (picture) picture.style.visibility = "hidden";
  /* and where that is all the page has of the room, the last page goes from round it, before the words of this one come */
  if (grown === "picture") rest.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, delay: 70, easing: "linear", fill: "both" });
  let over = false;
  const end = () => {
    if (over) return;
    over = true;
    window.clearTimeout(timer);
    if (picture) picture.style.visibility = "";
    last.append(...page.childNodes);
    rest.remove();
  };
  const timer = window.setTimeout(end, GROWS_MS);
  return end;
}

/* ------------------------------------------------ the booth, from one to the next */

/**
 * From Today to the last page what is measured stands in one ink panel (DESIGN.md, section 5 `.booth`), and between two
 * screens that both have one it is the same one: it goes from where it stood to where it stands. Put out and drawn again
 * it was a white blink between two black panels. It goes by its four edges, because a panel that is scaled has its corners
 * pulled out of round, and so what goes is its ink alone: in most of them that is a layer of its own, `.booth-fill` or
 * `.booth-rings`. The light on it goes along, as the circles it is: round the record on Today and round the key on the
 * recorder, so on the way it is round the key that goes between.
 */
interface Panel { booth: HTMLElement; /** what its ink is the ground of: a layer in it, the booth itself, or that and the words over it (the page a record is cut into) */ ink: HTMLElement[]; at: Box; lights: Lights }
type Lights = (Keyframe | null)[];
const LAYER = ":scope > :is(.booth-fill, .booth-rings)";
/** What is drawn on a layer: the light, and what is dark in the middle of that. Each is a circle, from the layer's own corner. */
const CIRCLES = ["::before", "::after"] as const, CIRCLE = ["left", "top", "width", "height", "marginLeft", "marginTop", "boxShadow"] as const;
const lightsOf = (layer: Element | null): Lights => (layer ? CIRCLES.map((which) => { const drawn = getComputedStyle(layer, which); return /^(none|normal)$/.test(drawn.content) ? null : Object.fromEntries(CIRCLE.map((k) => [k, drawn[k]])) as Keyframe; }) : []);
const inked = (el: Element | null | undefined): el is HTMLElement => !!el && !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(getComputedStyle(el).backgroundColor);
/** The booth a screen has, where one can be seen: never a pane in the booth's ink. The screen is on the page as it is asked. */
function panelsOn(page: Element | null | undefined): Panel[] {
  return [...(page?.querySelectorAll<HTMLElement>(".booth:not(.pane)") ?? [])].flatMap((booth) => {
    if (booth.closest(".last-page") !== page!.closest(".last-page") || !shown(booth) || getComputedStyle(booth).visibility === "hidden") return [];
    const layer = booth.querySelector(LAYER), ink = [booth, layer, booth.previousElementSibling?.querySelector(":scope > .over-words")].filter(inked);
    return ink.length ? [{ booth, ink, at: ink.map(boxOf).reduce(around), lights: lightsOf(layer) }] : [];
  });
}
const panelOn = (page: Element | null | undefined): Panel | null => panelsOn(page)[0] ?? null;
/** The box round two of them. */
const around = (a: Box, b: Box): Box => { const [left, top] = [Math.min(a.left, b.left), Math.min(a.top, b.top)]; return { left, top, width: Math.max(a.left + a.width, b.left + b.width) - left, height: Math.max(a.top + a.height, b.top + b.height) - top }; };
/** Its ink is not drawn, for as long as the one that goes is: what puts it back. */
function inkOff({ ink, booth }: Panel): () => void {
  const layers = ink.filter((el) => el !== booth && booth.contains(el)), grounds = ink.filter((el) => !layers.includes(el));
  layers.forEach((el) => { el.style.visibility = "hidden"; });
  grounds.forEach((el) => { el.style.background = "none"; });
  return () => { layers.forEach((el) => { el.style.visibility = ""; }); grounds.forEach((el) => { el.style.background = ""; }); };
}
interface How {
  /** the light on the one it comes from, where that is round the same thing: it goes along. Any other light is where it will be from the start, and the edges open over it. */
  lights?: Lights;
  /** the corners of what it opens out of, where that is not a booth */
  corners?: string;
  /** the booth itself, where what stands in it is only seen on its ink */
  holds?: HTMLElement | null;
}
/** What in a booth is only seen on it: everything, or on the recorder all but the key, which is as good on the page and there to be pressed from the first frame. */
const onlyOnIt = (booth: HTMLElement): HTMLElement[] => (booth.querySelector(".rec") ? [...booth.querySelectorAll<HTMLElement>(`:scope > .stage, ${TICKS}`)] : [booth]);
/** What stands on it is seen as far as it goes: cut by its edges on the way, and round at its corners as they are. Not by its sides where something of its own goes out over them, as his tail does. */
function onInk(el: HTMLElement, from: Box, to: Box) {
  /* a drawing has no width of its own but in the stylesheet */
  const { borderTopLeftRadius: round, width } = getComputedStyle(el), box = boxOf(el), k = box.width / (el.offsetWidth || parseFloat(width) || 1) || 1, right = (b: Box) => b.left + b.width;
  const out = [...el.children].some((e) => { const b = shown(e); return b && (b.left < box.left - 1 || right(b) > right(box) + 1); });
  const cut = (b: Box) => { const [top, foot] = [(b.top - box.top) / k, (box.top + box.height - b.top - b.height) / k]; return { clipPath: out ? `inset(${top}px -100vw ${foot}px)` : `inset(${top}px ${(right(box) - right(b)) / k}px ${foot}px ${(b.left - box.left) / k}px round ${round})` }; };
  ride(el, [cut(from), cut(to)]);
}
/** The layer a booth's ink is, from where the last one's was, before it is painted. */
export function inkGoes(layer: HTMLElement, from: Box, { lights = [], corners, holds }: How = {}) {
  const to = boxOf(layer), k = to.width / (layer.offsetWidth || 1) || 1;
  if (!to.width || !to.height || same(from, to)) return;
  /* all of it is asked for before any of it moves: the circles are laid out in the layer's own box */
  const is = getComputedStyle(layer), own = is.borderTopLeftRadius, circles = lightsOf(layer);
  const by = { top: from.top - to.top, right: to.left + to.width - from.left - from.width, bottom: to.top + to.height - from.top - from.height, left: from.left - to.left };
  /* each edge by its own name: an old phone moves the four it knows and would not move the one word for them all */
  const edges = (out: boolean) => Object.fromEntries((["top", "right", "bottom", "left"] as const).map((edge) => [edge, `${(parseFloat(is[edge]) || 0) + (out ? by[edge] / k : 0)}px`]));
  const [out, rests] = [edges(true), edges(false)];
  if (holds) for (const el of onlyOnIt(holds)) onInk(el, from, to);
  ride(layer, [{ ...out, ...(corners ? { borderRadius: corners } : null) }, { ...rests, ...(corners ? { borderRadius: own } : null) }]);
  circles.forEach((lit, i) => { if (lit) ride(layer, [lights[i] ?? { ...lit, top: `${parseFloat(String(lit.top)) - by.top / k}px`, left: `${parseFloat(String(lit.left)) - by.left / k}px` }, lit], { pseudoElement: CIRCLES[i] }); });
}
/** What stands under it, where its foot goes over that on the way or comes up from over it: seen from there down, and never through it. */
function underInk(el: Element | null, from: Box, to: Box) {
  if (!el) return;
  const { top } = boxOf(el), cut = (b: Box) => ({ clipPath: `inset(${b.top + b.height - top}px -100vw -64px)` });
  ride(el, [cut(from), cut(to)]);
}
/** The next screen has none: it goes from under what is there. */
function goesOut(flow: HTMLElement, at: Box) {
  const layer = document.createElement("span"), page = boxOf(flow), k = scaleOf(flow);
  layer.className = "last-ink";
  Object.assign(layer.style, { left: `${(at.left - page.left) / k}px`, top: `${(at.top - page.top) / k}px`, width: `${at.width / k}px`, height: `${at.height / k}px` });
  /* under all that is on it, and over its ground */
  flow.style.isolation = "isolate";
  flow.prepend(layer);
  layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: GONE_MS.on, easing: "ease-out", fill: "forwards" });
  window.setTimeout(() => { layer.remove(); flow.style.isolation = ""; }, GONE_MS.on);
}
/** And a booth's, whatever it is drawn by. Where it is no layer of its own, one stands in for it on the way. */
function panelGoes(to: Panel, from: Box, how: How = {}) {
  const [only] = to.ink;
  if (to.ink.length === 1 && only !== to.booth) return inkGoes(only, from, how);
  const layer = document.createElement("span"), box = boxOf(to.booth), k = box.width / (to.booth.offsetWidth || 1) || 1;
  layer.className = "booth-fill";
  layer.setAttribute("aria-hidden", "true");
  Object.assign(layer.style, { top: `${(to.at.top - box.top) / k}px`, right: `${(box.left + box.width - to.at.left - to.at.width) / k}px`, bottom: `${(box.top + box.height - to.at.top - to.at.height) / k}px`, left: `${(to.at.left - box.left) / k}px` });
  /* its light stays where it is, and is over it */
  const back = to.ink.map((el) => { el.style.background = "none"; return el; });
  to.booth.prepend(layer);
  inkGoes(layer, from, how);
  window.setTimeout(() => { layer.remove(); back.forEach((el) => { el.style.background = ""; }); }, MOVE_MS);
}

/* ------------------------------------------- one screen of a flow into the next */

/**
 * After a recording there is a key at the foot of every screen, what each is about stands in
 * the booth, he may be on two of them one after the other, and the one that asks for a name is
 * about the record on the one before it. So those stay while the rest of a screen goes, and
 * then they go to where they are on the next: the booth's edges travel, he walks, the key
 * slides to its place, their record comes up close. It was a fade to nothing and a new screen
 * in one frame: a white page between two black ones, with him gone from one corner and there
 * in the other.
 */
export type Stays = "him" | "record";
/** the key at the foot: where its place is, and its colours */
interface Foot { top: number; left: number; width: number; face: string; ink: string }
let left: { him: Box | null; foot: Foot | null; record: (Box & { /** which way round its groove was, from the top */ turned: number }) | null; booth: Panel | null } | null = null;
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
/** Where one booth becomes the next, what stands in this one is a third there still as that one's takes its place, and that is all but there as it does, and comes up the last of the way: an ink panel the height of the page with nothing on it, for as long as one thing goes and another comes, is a black page. (app/look/result.css, `in-turn`, says the same of what he heard.) */
const IN_TURN = { goes: 0.65, comes: 0.9, up: 16, ms: 200 } as const;
/** Everything goes but what is in `stays`, which is there whole, and `grounds`, the ink of a booth without what stands on it. (What the boss and a round draw keeps its own booth and its own line: app/globals.css, `.flow[data-going] > .round`.) */
function standOut(flow: HTMLElement, stays: Element[], grounds: Element[]) {
  const kept = [...stays, ...grounds], ms = parseFloat(getComputedStyle(flow).getPropertyValue("--goes-ms")) || 170;
  const go = (at: Element) => {
    for (const el of at.children) {
      if (stays.includes(el)) continue;
      if (kept.some((e) => el.contains(e))) go(el);
      else if (grounds.length && el.closest(".booth")) el.animate([{ opacity: 0 }], { duration: ms / IN_TURN.goes, fill: "forwards" });
      else el.animate([{ opacity: 0 }], { duration: ms, easing: "ease-out", fill: "forwards" });
    }
  };
  for (const child of flow.children) if (kept.some((e) => child.contains(e))) { child.setAttribute("data-stays", ""); if (!stays.includes(child)) go(child); }
}
/** Before anything on it goes. `booth`: and what the next one is about stands in a booth too, as it does all through what comes after a recording. */
export function leaveStep(flow: HTMLElement | null, stays: Stays | null, booth = false) {
  /* held down while it is measured: between the finger lifting and this page saying so itself it is on its way up, and the next one would be drawn over it that much too high */
  if (stays === "record") flow?.querySelector(VINYL)?.closest(".rc-disc")?.setAttribute("data-low", "");
  const panel = booth ? panelOn(flow) : null, one = stays && flow?.querySelector(stays === "record" ? VINYL : HIM);
  if (flow) standOut(flow, one && !one.closest("[data-points]") ? [one] : [], panel && !panel.booth.closest(".round, .bout") ? panel.ink : []);
  const disc = stays === "record" ? shown(flow?.querySelector(VINYL)) : null;
  left = {
    him: stays === "him" ? shown(flow?.querySelector(HIM)) : null,
    foot: flow && footOf(flow),
    record: disc && { left: disc.left + (disc.width * (1 - ROUND)) / 2, top: disc.top + (disc.height * (1 - ROUND)) / 2, width: disc.width * ROUND, height: disc.height * ROUND, turned: Number(flow?.querySelector<HTMLElement>(".rc")?.dataset.at ?? -90) + 90 },
    booth: panel,
  };
}
/** Only the key: the landing's way into the first run, where he has a move of his own (Walk.tsx). */
export function leaveFoot(flow: HTMLElement | null) { left = { him: null, foot: flow && footOf(flow), record: null, booth: null }; }
/** Once the next is in its place, and before it is painted. */
export function arriveStep(flow: HTMLElement | null) {
  const was = left;
  left = null;
  if (!flow || !was || still()) return;
  /* where all of it is, before any of it moves */
  const all = boxOf(flow), k = scaleOf(flow), foot = footOf(flow);
  const him = flow.querySelector<HTMLElement>(HIM), key = flow.querySelector<HTMLElement>(KEY), face = flow.querySelector<HTMLElement>("[data-carries]");
  const [his, close] = [shown(him), shown(face)], next = panelOn(flow);
  if (was.booth && next) {
    /* One that is told where the last one was has set out by itself (components/rep/Room.tsx `Booth`). In the others what stands in it comes where it is, and is seen as far as its ink has got: the record they are about to cut is at rest in its booth, and that opens over it. But for him, or their record, where the last one had it as well. */
    if (!next.ink.some((el) => el.getAnimations().length)) {
      if (!was.him && !was.record) for (const el of next.booth.children) if (!el.matches(".booth-rings")) {
        /* One that is not placed itself may hold something the booth places, and moving it would make it that thing's place: the camera's key went half way down the recorder and back. */
        const up = getComputedStyle(el).position === "static" ? [null, null] : [{ translate: `0 ${IN_TURN.up}px` }, { translate: "0 0" }];
        ride(el, [{ opacity: IN_TURN.comes, ...up[0] }, { opacity: 1, ...up[1] }], { duration: IN_TURN.ms });
      }
      panelGoes(next, was.booth.at, { holds: next.booth });
    }
  } else if (was.booth) goesOut(flow, was.booth.at);
  else if (next && flow.querySelector(".rc[data-cutting]:not([data-phase='on'])")) {
    /* and with none before it that booth comes up from under the key, the words over the record and the record as the one panel they are */
    const up = `translateY(${(all.top + all.height - next.at.top) / k}px)`;
    for (const el of [next.booth, next.booth.previousElementSibling]) if (el) ride(el, [{ transform: up }, { transform: "none" }]);
  }
  if (him && his && was.him && !same(was.him, his)) toPlace(him, was.him, his, k);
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
    face.querySelector(":scope > .signed-print")?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.45 }, { opacity: 1 }], { duration: 340, easing: "ease-out" });
  }
}

/**
 * Where React takes a screen in the same frame as the next one is there (Stop, Start
 * reading), a copy of it goes from over the next: all of it but what is on both, `but`,
 * which is on its way there already.
 */
const COPY_MS = 150;
/** All of a screen but `but`, as it stands: a page has one `main`, and this is not it. */
function pageOf(flow: HTMLElement, but: (Element | null | undefined)[]): HTMLElement {
  /* what moves by itself is a black box in a copy */
  const not = [...but, ...flow.querySelectorAll("video, canvas")].filter((e): e is Element => !!e);
  not.forEach((e) => e.setAttribute("data-not-here", ""));
  const rest = document.createElement("div"), copy = document.createElement("div");
  for (const { name, value } of flow.attributes) if (!/^data-(live|results|step)$/.test(name)) copy.setAttribute(name, value);
  copy.append(...[...flow.childNodes].map((n) => n.cloneNode(true)));
  not.forEach((e) => e.removeAttribute("data-not-here"));
  rest.className = "last-page";
  rest.inert = true;
  rest.setAttribute("aria-hidden", "true");
  rest.append(copy);
  return rest;
}
export function leaveCopy(flow: HTMLElement | null, ...but: (Element | null | undefined)[]) {
  const into = flow?.parentElement;
  if (!flow || !into || still()) return;
  const rest = pageOf(flow, but);
  rest.style.zIndex = "1";
  into.append(rest);
  rest.firstElementChild!.animate([{ opacity: 1 }, { opacity: 0 }], { duration: COPY_MS, easing: "ease-out", fill: "forwards" });
  window.setTimeout(() => rest.remove(), COPY_MS);
}

/**
 * Where the wait gives way to the score their words are on both of them: black on the page, and
 * then white on the ink that comes up over it. So that page of them stays where it is, under the
 * score's booth, for as long as the booth is on its way, and the ones in the booth are only seen
 * on its ink (components/rep/Room.tsx `Booth`, `holds`). A line of theirs is black until the edge
 * has got to it, and white from there on. They were white on white, all of them, in one frame.
 *
 *   leaveWords(flow)       as the wait goes, whatever comes next
 *   wordsGoUnder(words)    in a layout effect of the score, with the ones it has
 */
let words: { page: HTMLElement; when: number } | null = null;
export function leaveWords(flow: HTMLElement | null) {
  words = flow && !still() ? { page: pageOf(flow, [...flow.querySelectorAll(".wait-booth, .wait-says")]), when: performance.now() } : null;
}
export function wordsGoUnder(own: HTMLElement | null) {
  const was = words, flow = own?.closest<HTMLElement>(".flow"), into = flow?.parentElement;
  words = null;
  if (!was || !own || !flow || !into || performance.now() - was.when > 1000 || still()) return;
  into.append(was.page);
  /* the way out went with the wait */
  was.page.querySelector(".flow-bar")?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: GONE_MS.on, easing: "ease-out", fill: "forwards" });
  /* it is one page of words: these set out from as far down as those are, and those go up with them */
  const [theirs, mine] = [was.page, own].map((page) => shown(page.querySelector(".wait-words"))), k = scaleOf(flow);
  if (theirs && mine) {
    const by = (theirs.top - mine.top) / k;
    ride(own, [{ transform: `translateY(${by}px)` }, { transform: "none" }]);
    ride(was.page.firstElementChild!, [{ transform: "none" }, { transform: `translateY(${-by}px)` }], { fill: "forwards" });
  }
  window.setTimeout(() => was.page.remove(), MOVE_MS);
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
/** Out of a room that is up, to where its tile is. */
const comesOut = (path: string) => path === "/games" && !!document.querySelector(ROOM);
export const isCrossing = (path: string) => ((sent?.to === path && performance.now() - sent.at < COMING_MS) || covers(path) || comesOut(path)) && !still();
/** The face he had on the page they are coming from. He arrives in it, and changes here. */
export const poseWas = () => (sent && isCrossing(sent.to) ? sent.pose : null);

/** What two of them have, by the same name on each. One that is in another goes along with it. */
const BOTH = { record: ".rc", key: ".rc-paper, .rec", mic: ".rc-label .mic, .rec > .mic", him: ".rc-him > .demos, .minute .demos, .walk-him .demos" };
/** What they will talk about: the same words on both. */
const TOPIC = ".today-topic > .head, .topic .keeps > :not(.invisible)";
/** What the label and the key say under their mic. The same word is one thing; "One more" is not "Talk", so one goes and the other comes. */
const TALK = ".rc-label .mic + span, .rec-talk";
const LINE = ".minute .line, .walk-line";
/** The small line that stands by the topic: over it on Today, under it on the recorder. The last page's lay under the topic as that went by. */
const BY_IT = ".today-over, .says-top > :not(.invisible) .tip";
/** What hangs from the top edge of the recorder's booth and goes with it, and what goes with the key at its foot. */
const HANGS = ".rec-booth :is(.clock, .over, .key.cam)", TICKS = ".rec-ring";
/** What a page says in words. */
const SAYS = "h1, h2, p, .topic, .tip";

/** The rest of the last page is gone by now, sooner where the next one's words stand where its words stood. And by now everything has got to where it is. */
const GONE_MS = { in: 150, back: 150, on: 110, first: 110, home: 60 };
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
  row.dataset.dark = "";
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
  if (grown) { const end = standUnder(last, now); grown = false; sent = null; return end; }
  /* Out of one of those rooms again, into the tile it is. */
  const home = backIn(last, now);
  if (home) { sent = null; return home; }
  if (!sent) { were.delete("cover"); now.classList.add(last.querySelector(ROOM) ? "push-left" : "push-right"); return null; }
  sent = null;
  const [was, is] = [last, now].map((p) => p.querySelector<HTMLElement>(".flow"));
  /** talking, for the first time ever or from the record; home with one more on it; or home again without a word */
  const how = was?.querySelector(".walk-line") ? "first" : is?.querySelector(".rec") ? "in" : was?.querySelector(".rc, [data-carries]") ? "on" : "back";
  const wide = how === "first" ? was?.querySelector<HTMLElement>(".shelf > .key") : null;
  /** the record they were asked to put their name on is Today's, smaller (components/account/PutYourName.tsx) */
  const signed = was?.querySelector<HTMLElement>("[data-carries]");
  if (!was || !is) return null;
  /* Nothing but the booth to carry (home from a score, or from the days in a row), or not even that: the next page is there at once, what is on its way on it too, and the last one goes from over it. Never a blank one between the two. */
  if (!(wide ?? signed ?? was.querySelector(BOTH.key)) || !is.querySelector(BOTH.key)) {
    const last = stand(was, now, bar), [booth, next] = [was, is].map(panelOn);
    last.rest.style.zIndex = "1";
    /* Two pages over each other are neither of them: the last one's words are gone in the first frame, and he and his tail, and all that stood in its booth, and what this one is about comes a moment later. Its booth is this one's, whose edges set out from there. */
    const gone = [...was.querySelectorAll<HTMLElement>(`${SAYS}, .demos`), ...(booth && next ? ([...booth.booth.children] as HTMLElement[]) : [])];
    gone.forEach((el) => { el.style.visibility = "hidden"; });
    const inkBack = booth && next ? inkOff(booth) : null;
    /* The page a name goes on takes the booth and their record from where they were left by itself (`arriveStep`), once it knows which of its two ways it is laid out: here it was measured in the other one, and set out from forty pixels under where it was. */
    if (booth && next && !(left && is.querySelector("[data-carries]"))) {
      panelGoes(next, booth.at);
      underInk(is.querySelector(".today-foot"), booth.at, next.at);
      /* the two panes stand on it from the first frame, and it draws in from behind them: with the record alone on it a booth the height of the page was a black one */
      const top = is.querySelector<HTMLElement>(".today-top");
      if (top) { Object.assign(top.style, { position: "relative", zIndex: "1" }); window.setTimeout(() => { top.style.position = ""; top.style.zIndex = ""; }, MOVE_MS); }
    }
    is.querySelector(TOPIC)?.animate([{ opacity: 0 }, { opacity: 0 }], { id: CARRIED, duration: CLEAR_MS });
    const back = () => { gone.forEach((el) => { el.style.visibility = ""; }); inkBack?.(); last.back(); };
    is.style.setProperty("--skeleton-wait", "0ms");
    last.go(GONE_MS.home);
    /* and where there were tabs at its foot they go down out of the way of the key, as they do for the recorder */
    const timer = window.setTimeout(back, last.rest.querySelector(":scope > .tabs") ? 200 : GONE_MS.home);
    return () => { window.clearTimeout(timer); back(); };
  }
  const talks = how === "in" || how === "first";
  /* found while they are still two pages: in a moment one is in the other */
  const on = (what: string) => [was, is].map((p) => p.querySelector<HTMLElement>(what)) as [HTMLElement | null, HTMLElement | null];
  const talk = on(TALK), says = !!talk[0] && talk[0].textContent === talk[1]?.textContent;
  const both = [...Object.values(BOTH), ...(says ? [TALK] : [])].map(on), topic = on(TOPIC), line = on(LINE), key = on(BOTH.key), needle = on(".rc-swing"), number = was.querySelector(".rc-label > b");
  const by = on(BY_IT), ticks = on(TICKS), hangs = [was, is].map((p) => [...p.querySelectorAll<HTMLElement>(HANGS)]), row = how === "in" ? was.querySelector<HTMLElement>(".today-foot") : null;
  /* over the recorder, and under Today */
  const old = stand(was, talks ? is : now, bar), next = panelOn(is), booths = panelsOn(was), booth = booths[0];

  /* where everything is, before any of it moves */
  topic[1]?.getAnimations().forEach((a) => a.finish());
  const pairs = both.flatMap(([a, b]) => (a && b ? [{ a, b, from: boxOf(a), to: boxOf(b) }] : [])).filter((p) => p.from.width && p.to.width);
  const said = topic[0]?.textContent === topic[1]?.textContent ? topic.map(wordBoxes) : [[], []];
  const rows = line.map((l) => [...(l?.children ?? [])].map(boxOf)), ring = how === "in" ? ringOf(was) : how === "back" ? ringOf(is) : [];
  const [dotsWere, dotsAre] = how === "in" ? [ring, rows[1]] : how === "back" ? [rows[0], ring] : rows;
  /* the first run stands on the recorder's own line already, and then there is nothing to move */
  const rolls = dotsWere.length > 0 && dotsAre.length > 0 && !(how === "first" && dotsWere.every((d, i) => dotsAre[i] && same(d, dotsAre[i])));
  const across = wide ? [boxOf(wide), boxOf(key[1]!)] : null;
  /* where this one's booth comes from: that one's (or the two of them a skill's two ways stand in, which close up), or the key it opens out of */
  const from = booth ? booths.map((b) => b.at).reduce(around) : across?.[0];

  document.documentElement.dataset.crossing = how;
  const hidden = [...pairs.map((p) => p.a), ...(talk[0] ? [talk[0]] : []), ...(topic[0] ? [topic[0]] : []), ...(by[0] ? [by[0]] : []), ...(wide ? [wide] : []), ...(rolls ? [line[how === "back" ? 0 : 1]!, ...[was, is].flatMap((p) => p.querySelector<HTMLElement>(".rc-next") ?? [])] : [])];
  hidden.forEach((el) => { el.style.visibility = "hidden"; });
  /* the key lands still down, and comes up once it is there (app/globals.css) */
  const lip = talks ? parseFloat(getComputedStyle(key[1]!).getPropertyValue("--depth")) || 0 : 0;
  for (const { b, from, to } of pairs) {
    const holds = pairs.find((p) => p.b !== b && p.b.contains(b));
    move(b, holds ? within(from, holds.from, holds.to) : { ...from, top: from.top - (b === key[1] ? lip : 0) }, to);
  }
  const k = pairs.find((p) => p.b === key[1]);
  /* The booth is one panel: it goes from there to here, and what hangs from its top edge goes with that edge, whichever of the two pages it is on. The ticks go with the key they are round. Where there was no booth to come from it is there once that page has gone. */
  const inkBack = next ? booths.map(inkOff) : [];
  /* what stood in it goes from over it: at the end of the first run nothing did, and the booth comes up over that page */
  if (booth && talks) old.rest.style.zIndex = "1";
  if (next && from) {
    panelGoes(next, from, { lights: booth?.lights, corners: booth ? undefined : getComputedStyle(wide!).borderTopLeftRadius });
    const up = `translateY(${from.top - next.at.top}px)`, down = `translateY(${next.at.top - from.top}px)`;
    hangs[1].forEach((el) => ride(el, [{ transform: up }, { transform: "none" }]));
    if (booth) hangs[0].forEach((el) => ride(el, [{ transform: "none" }, { transform: down }], { fill: "forwards" }));
    /* its foot comes down over the row under the record, whose page stands in front of it: so that is cut where the ink has got to, and is never read through it. And as it draws in on the way home, what stood on it is only seen on it. */
    underInk(row, from, next.at);
    if (booth && !talks) for (const el of new Set([booth.booth, ...booth.ink.filter((e) => !booth.booth.contains(e))])) onInk(el, from, next.at);
  } else next?.ink.forEach((el) => el.animate([{ opacity: 0 }, { opacity: 1 }], { id: CARRIED, duration: 180, delay: 120, fill: "backwards", easing: "ease-out" }));
  if (k && ticks[1]) { const at = boxOf(ticks[1]); move(ticks[1], within(at, k.to, k.from), at); }
  if (k && ticks[0]) { const at = boxOf(ticks[0]); ride(ticks[0], between(within(at, k.from, k.to), at).reverse(), { fill: "forwards" }); }
  const extra: Element[] = [];
  /** something of the move's own, on this page: it is placed from the phone's corner, and on a computer the page is not in it */
  const corner = boxOf(is), put = (el: HTMLElement) => { el.style.translate = `${-corner.left}px ${-corner.top}px`; is.append(el); extra.push(el); };
  if (across) put(drawIn(wide!, key[1]!, across[0], { ...across[1], top: across[1].top + lip }));
  /* the one with their name on it grows into Today's, over it until it has gone; and the microphone comes over it, which that one has not got */
  if (signed && how === "on") {
    old.rest.style.zIndex = "1";
    const record = is.querySelector(".rc")!, [small, disc, all] = [signed, is.querySelector(".rc-disc")!, record].map(boxOf);
    move(record, within(all, disc, small), all);
    ride(signed, between(disc, small).reverse(), { fill: "forwards" });
    is.querySelectorAll(".rc-arm").forEach((arm) => arm.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], { duration: 360, easing: "ease-out" }));
  }
  /* home with one more on it: the needle goes from that one to where the next will be, and what the label said turns over */
  if (how === "on") {
    const [from, to] = needle.map((n) => n && getComputedStyle(n).transform), [lit, light] = needle.map((n) => n?.querySelector("circle"));
    if (from && to) ride(needle[1]!, [{ transform: from }, { transform: to }]);
    if (lit && light) ride(light, [{ fill: getComputedStyle(lit).fill }, { fill: getComputedStyle(light).fill }]);
    if (number) { is.querySelector(".rc-label")!.append(number); extra.push(number); }
  }
  /* on the smallest phones the record says only the word, and the microphone comes once that has gone from where it stands on the key */
  if (how === "in" && both[2][1] && !pairs.some((p) => p.b === both[2][1])) both[2][1].animate([{ opacity: 0 }, { opacity: 1 }], { id: CARRIED, duration: 140, delay: 100, fill: "backwards", easing: "ease-out" });
  if (!says && talk[1] && how !== "first" && how !== "on") {
    const own = boxOf(talk[1]);
    if (how === "back" && k) move(talk[1], within(own, k.to, k.from), own);
    talk[1].animate([{ opacity: 0 }, { opacity: 1 }], { id: CARRIED, duration: 140, delay: 100, fill: "backwards", easing: "ease-out" });
  }
  if (rolls) put(roll(dotsWere, dotsAre));
  if (topic[0] && topic[1]) moveTitle(topic[1], said[0], said[1]);
  /* and the small line by it goes with it, as far as it goes */
  if (by[1] && sameLines(said[0], said[1])) ride(by[1], [{ transform: `translateY(${said[0][0].top - said[1][0].top}px)` }, { transform: "none" }]);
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
    inkBack.forEach((back) => back());
    old.back();
  };
  const timer = window.setTimeout(end, THERE_MS);
  return end;
}
