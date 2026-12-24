"use client";

import { ringDots } from "@/lib/record";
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
  const move = { duration: 400, easing: getComputedStyle(document.documentElement).getPropertyValue("--move").trim(), ...how };
  try { return el.animate(frames, move); }
  catch { return el.animate(frames, { ...move, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }); }
}

/**
 * Where something was on the last screen, so that on this one it comes from
 * there and never jumps: the line and Demos go from the recorder to the score,
 * and the line goes from the score to the record. On the landing he is the
 * `host`, and hops from there onto the key (Walk.tsx).
 */
type Thing = "line" | "him" | "host";
const were = new Map<Thing, DOMRect>();
export const leaveAt = (name: Thing, el: Element | null | undefined) => { if (el) were.set(name, el.getBoundingClientRect()); };
/** It was on the last screen, and nothing has come from there yet. */
export const isComing = (name: Thing) => were.has(name);
export function comeFrom(name: Thing, el: HTMLElement | null, how?: { duration: number; easing: string }) {
  const from = were.get(name);
  were.delete(name);
  if (!el || !from || still()) return;
  const to = el.getBoundingClientRect();
  if (!to.width || !to.height) return;
  /* a phone may be drawn smaller than it is laid out */
  const frames = between(from, to, to.width / (el.offsetWidth || 1) || 1);
  if (how) el.animate(frames, how);
  else ride(el, frames);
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
export function crossOff() { sent = null; }
export const isCrossing = (path: string) => sent?.to === path && performance.now() - sent.at < COMING_MS && !still();
/** The face he had on the page they are coming from. He arrives in it, and changes here. */
export const poseWas = () => (sent && isCrossing(sent.to) ? sent.pose : null);

/** What two of them have, by the same name on each. One that is in another goes along with it. */
const BOTH = { record: ".rc", key: ".rc-paper, .rec", mic: ".rc-label .mic, .rec > .mic", him: ".rc-him > .demos, .minute .demos, .walk-him .demos" };
/** What they will talk about: the same words, on lines that end elsewhere. */
const TOPIC = ".today-topic > .head, .topic .keeps > :not(.invisible)";
/** What the label says under its mic. The key says nothing, so it is on the way to one or from it. */
const TALK = ".rc-label .mic + span";
const LINE = ".minute .line, .walk-line";

/** The rest of the last page is gone by now, sooner where the next one's words stand where its words stood. And by now everything has got to where it is. */
const GONE_MS = { in: 150, back: 150, on: 110, first: 110 };
const THERE_MS = 440;
/** slow to leave, where the spring is quick: the second way a word goes when it goes round the others */
const LATER = "cubic-bezier(0.5, 0, 0.18, 1)";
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

/** Every word on its own, as a line can break after it: after a hyphen too. */
export const wordsIn = (text: string) => [...text.matchAll(/[^\s-]+-*|-+/g)].map((m) => ({ word: m[0], at: m.index }));
function wordBoxes(el: Element | null): Box[] {
  const text = el?.firstChild;
  if (!el || el.childNodes.length !== 1 || !(text instanceof Text)) return [];
  const range = document.createRange();
  return wordsIn(text.data).map(({ word, at }) => { range.setStart(text, at); range.setEnd(text, at + word.length); return box(range.getBoundingClientRect()); });
}
/** The words that stay side by side, from the lines they were on to the lines they are on: which they are, and both lines. */
export function runsOf(from: readonly Box[], to: readonly Box[]): { first: number; last: number; was: number; is: number }[] {
  const lines = (boxes: readonly Box[]) => { let n = 0; return boxes.map((b, i) => (i && b.top - boxes[i - 1].top > b.height / 2 ? ++n : n)); };
  const [was, is] = [lines(from), lines(to)];
  const runs: ReturnType<typeof runsOf> = [];
  was.forEach((line, i) => { const run = runs[runs.length - 1]; if (run && run.was === line && run.is === is[i]) run.last = i; else runs.push({ first: i, last: i, was: line, is: is[i] }); });
  return runs;
}
const round = (a: Box, b: Box): Box => ({ left: a.left, top: a.top, width: b.left + b.width - a.left, height: a.height });
/**
 * The sentence goes to where it is a few words at a time, and then it is one again. What
 * ends up on another line goes round the rest: down and then across, or across and then up.
 * And whoever has furthest to go goes first, so there is room for the ones that grow.
 */
function moveWords(el: HTMLElement, from: Box[], to: Box[]): () => void {
  const said = el.textContent ?? "", own = boxOf(el), was = el.style.cssText, words = wordsIn(said);
  /* their own size, whatever is worked out meanwhile for a line that is not there (Today.tsx fits it to its room) */
  const size = getComputedStyle(el).fontSize;
  const runs = runsOf(from, to), grows = to[0].height > from[0].height;
  el.style.cssText += `;position:relative;display:block;height:${own.height}px`;
  const spans = runs.map(({ first, last, was, is }, i) => {
    const [a, b] = [round(from[first], from[last]), round(to[first], to[last])];
    const span = document.createElement("span");
    span.textContent = said.slice(words[first].at, words[last].at + words[last].word.length);
    span.style.cssText = `position:absolute;left:${b.left - own.left}px;top:${b.top - own.top}px;font-size:${size};line-height:${b.height}px;white-space:pre`;
    const go = (frames: Keyframe[], delay: number, how?: KeyframeAnimationOptions) => ride(span, frames, { duration: 400 - delay, delay, fill: "backwards", ...how });
    /* the ones that grow wait for the lines under them to make room */
    const wait = grows ? Math.min(40, 80 / runs.length) * (runs.length - 1 - i) : 0;
    if (was === is) go(between(a, b), wait);
    else {
      const across: Keyframe[] = [{ translate: `${a.left - b.left}px 0` }, { translate: "0 0" }], along = between({ ...a, left: b.left }, b);
      if (is > was) { go(along, wait); go(across, wait, { easing: LATER }); }
      else { go(across, 0); go(along, 20, { easing: LATER }); }
    }
    return span;
  });
  el.replaceChildren(...spans);
  /* and if the topic has been changed meanwhile, these are not on the page any more */
  return () => { if (spans[0].parentElement !== el) return; el.textContent = said; el.style.cssText = was; };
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

/** The wide key of the first run draws in to the round one they talk with: its word goes, and there is a microphone on it. */
const DRAWN_MS = 277;
function drawIn(key: Element, mic: Element | null | undefined, from: Box, to: Box): HTMLElement {
  const el = document.createElement("div"), word = document.createElement("span");
  el.className = "last-key";
  word.textContent = key.textContent;
  el.append(word, ...(mic ? [mic.cloneNode(true)] : []));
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
  sent = null;
  const [was, is] = [last, now].map((p) => p.querySelector<HTMLElement>(".flow"));
  /** talking, for the first time ever or from the record; home with one more on it; or home again without a word */
  const how = was?.querySelector(".walk-line") ? "first" : is?.querySelector(".rec") ? "in" : was?.querySelector(".rc, [data-carries]") ? "on" : "back";
  const wide = how === "first" ? was?.querySelector<HTMLElement>(".shelf > .key") : null;
  /** the record they were asked to put their name on is Today's, smaller (components/account/PutYourName.tsx) */
  const signed = was?.querySelector<HTMLElement>("[data-carries]");
  if (!was || !is) return null;
  /* Nothing to carry (home from one too short to score), or nowhere to carry it to yet (Today has not been read): the next page is there at once, its loading shapes too, and the last one goes from over it. Never a blank one between the two. */
  if (!(wide ?? signed ?? was.querySelector(BOTH.key)) || !is.querySelector(BOTH.key) || is.querySelector("[data-reading]")) {
    const last = stand(was, now, bar);
    last.rest.style.zIndex = "1";
    is.style.setProperty("--skeleton-wait", "0ms");
    last.go(GONE_MS.back);
    const timer = window.setTimeout(last.back, GONE_MS.back);
    return () => { window.clearTimeout(timer); last.back(); };
  }
  const talks = how === "in" || how === "first";
  /* found while they are still two pages: in a moment one is in the other */
  const on = (what: string) => [was, is].map((p) => p.querySelector<HTMLElement>(what)) as [HTMLElement | null, HTMLElement | null];
  const both = Object.values(BOTH).map(on), topic = on(TOPIC), talk = on(TALK), line = on(LINE), key = on(BOTH.key), needle = on(".rc-swing"), number = was.querySelector(".rc-label > b");
  /* over the recorder, and under Today */
  const old = stand(was, talks ? is : now, bar);

  /* where everything is, before any of it moves */
  topic[1]?.getAnimations().forEach((a) => a.finish());
  const pairs = both.flatMap(([a, b]) => (a && b ? [{ a, b, from: boxOf(a), to: boxOf(b) }] : [])).filter((p) => p.from.width && p.to.width);
  const said = topic[0]?.textContent === topic[1]?.textContent ? topic.map(wordBoxes) : [[], []];
  const words = said[1].length > 0 && said[0].length === said[1].length;
  const label = talk.map((t) => t && boxOf(t));
  const rows = line.map((l) => [...(l?.children ?? [])].map(boxOf)), ring = how === "in" ? ringOf(was) : how === "back" ? ringOf(is) : [];
  const [dotsWere, dotsAre] = how === "in" ? [ring, rows[1]] : how === "back" ? [rows[0], ring] : rows;
  /* the first run stands on the recorder's own line already, and then there is nothing to move */
  const rolls = dotsWere.length > 0 && dotsAre.length > 0 && !(how === "first" && dotsWere.every((d, i) => dotsAre[i] && same(d, dotsAre[i])));
  const across = wide ? [boxOf(wide), boxOf(key[1]!)] : null;

  document.documentElement.dataset.crossing = how;
  const hidden = [...pairs.map((p) => p.a), ...(talk[0] ? [talk[0]] : []), ...(words ? [topic[0]!] : []), ...(wide ? [wide, line[0]!] : []), ...(rolls ? [line[how === "back" ? 0 : 1]!, ...[was, is].flatMap((p) => p.querySelector<HTMLElement>(".rc-next") ?? [])] : [])];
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
  if (across) put(drawIn(wide!, key[1]!.querySelector(".mic"), across[0], { ...across[1], top: across[1].top + lip }));
  if (how === "in" && k && talk[0] && label[0]) {
    const at = within(label[0], k.from, k.to), word = talk[0].cloneNode(true) as HTMLElement, { font, fontSize, letterSpacing } = getComputedStyle(talk[0]);
    word.className = "last-word";
    word.style.cssText = `font:${font};font-size:${(parseFloat(fontSize) * k.to.width) / k.from.width}px;letter-spacing:${letterSpacing};line-height:${at.height}px;left:${at.left - k.to.left}px;top:${at.top - k.to.top}px`;
    key[1]!.append(word);
    extra.push(word);
  }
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
  if (how === "back" && k && talk[1] && label[1]) move(talk[1], within(label[1], k.to, k.from), label[1]);
  if (rolls) put(roll(dotsWere, dotsAre));
  const together = words ? moveWords(topic[1]!, said[0], said[1]) : () => {};
  const [himWas, himIs] = both[3];
  if (how === "in" || how === "back") himIs?.querySelector(".d-in")?.animate(STEP, { duration: 420, easing: "ease-in-out" });
  /* half way through a breath, and he goes on with it */
  if (breath !== "none") himIs?.querySelector(".d-up")?.animate([{ transform: breath }, { transform: "none" }], { duration: 300, easing: "ease-in-out" });
  /* on the record his tail is behind it and not drawn, so he goes there with the one he had */
  if (how === "back") { const tail = himWas?.querySelector(".d-back")?.cloneNode(true) as Element | undefined; if (tail) { himIs?.querySelector(".d-all")?.prepend(tail); extra.push(tail); } }
  old.go(GONE_MS[how]);

  let over = false;
  const end = () => {
    if (over) return;
    over = true;
    window.clearTimeout(timer);
    together();
    extra.forEach((el) => el.remove());
    delete document.documentElement.dataset.crossing;
    /* whole again, and back where it was */
    hidden.forEach((el) => { el.style.visibility = ""; });
    old.back();
  };
  const timer = window.setTimeout(end, THERE_MS);
  return end;
}
