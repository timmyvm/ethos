"use client";

import { useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Demos } from "@/components/demos/Demos";
import { OnKey } from "@/components/demos/OnKey";
import { tailMarkup } from "@/components/demos/tail";
import type { TailRun } from "@/components/demos/tail-days";
import { ErrorLine, UNPLUGGED } from "@/components/ui/ErrorState";
import { TapTick } from "@/components/ui/TapTick";
import { Skeleton } from "@/components/ui/Skeleton";
import { resting } from "@/lib/account-gate";
import { useWarm } from "@/lib/use-warm";
import { inkAt, tailFigure, tailSays, type Needs } from "@/lib/you";
import { heroLies } from "./tail-hero";

/** how tall its booth is, how thick the band, and how much of the booth is under it and over it */
type Size = { height: number; band: number; inset: number };
/** No shorter than this on any phone, and no taller than two thirds of how wide it is: 238 in a phone of 393, and more in a wider one. */
const MIN = 136;
const MOST = 264;
const mostFor = (wide: number) => Math.min(MOST, Math.max(MIN, Math.round(wide * 0.66)));
/** With no day on it, it holds two lines of words over a tail that is his own four: no taller than they need, and the tail no thicker than this, so that the words have their room over it in the shortest booth there is. */
const MOST_BARE = 184;
const BARE_BAND = 44;
/** The band is three tenths of the booth, and never so thick that what is said inside the bend has no room: 66 between where it lies along the foot and where it comes back over the top, and 56 in a short booth, whose words are a size down. */
const sized = (height: number): Size => {
  const h = Math.round(height), inset = Math.round(Math.min(8, h * 0.04));
  return { height: h, inset, band: Math.round(Math.min(66, h * 0.29, (h - 2 * inset - (h < 170 ? 56 : 66)) / 2)) };
};
/** on a computer whose window is no taller than a phone's */
const TALL = sized(mostFor(361));
/** on a computer, where the page is a room of its own */
const WIDE = sized(232);
/** Him, where it could not be read: as wide as he is in the booth's look (app/look/you.css `.you-tail-him`), with what did not load beside him. He was 120 in the corner of a black box, and the words were small and grey under it. */
const HIM = 154;
const BARE = HIM + 24;
/** what the booth has at either side of what is said in it, and the biggest one figure of a count is */
const PAD = 16;
const BIG = 168;

/** What stands over it on a phone, under the phone's own clock: 8, their name's row, and 12. */
const OVER = 87;
/** What is under it, from its own foot, until it has been drawn and can be asked: how far down the names of the five end, and the top and the foot of each thing the tabs could cut (the three numbers, the head of the skills, their panes, the lessons' record, Say it better's, the head of what is earned, the discs on its shelf). */
type Under = { names: number; then: readonly (readonly [top: number, foot: number])[] };
const UNDER: Under = { names: 295, then: [[12, 112], [148, 169], [183, 274], [313, 357], [377, 421], [457, 479], [497, 571]] };
/** how much of the ground is left between the last whole thing and the tabs */
const AIR = 12;

/** As tall as it can be with the names of the five on the first screen and nothing cut in two by the tabs: no line of words, no pane, no record beside a row, and no disc on the shelf, which is as wrong cut at four fifths as half a word is. Where there is no room for the names (a short phone, with a key over it), as tall as it can be with a whole thing at the foot of the screen. `room` is from its top to the tabs. */
function fitted(room: number, { names, then }: Under = UNDER, most = MOST, least = MIN): number {
  /* so much of the ground between the last whole thing and the tabs, and where that cannot be had, a little */
  for (const air of [AIR, 2]) {
    const whole = (h: number) => { const left = room - h; return !then.some(([top, foot]) => top < left && foot > left - air); };
    /** the first height at which nothing is cut, going down from one to another, or up */
    const down = (from: number, to: number) => { for (let h = from; h >= to; h--) if (whole(h)) return h; return null; };
    const up = (from: number, to: number) => { for (let h = from; h <= to; h++) if (whole(h)) return h; return null; };
    const named = Math.min(MOST, Math.floor(room - names - air));
    /* as tall as it may be or less, with the names on the screen; else the least more than that; else, where there is no room for the names at all, as tall as it may be with a whole thing at the foot, or the least taller than that which has one */
    const h = down(Math.min(most, named), least) ?? up(Math.max(most + 1, least), named) ?? (room - names >= least ? null : down(most, least) ?? up(Math.max(most + 1, least), MOST));
    if (h !== null) return h;
  }
  return least;
}

/** As the server draws it: for a phone of 393 by 852, whose tabs begin at 745 and which keeps 59 for itself at the top. So it is as tall in the first frame as it is once it has been asked. */
const FIRST_FRAME = sized(fitted(745 - 59 - OVER));

/** With nothing recorded yet the booth is as tall as what is in it, his words, him and his key, and only so much taller as keeps the tabs from cutting what is under it: a little taller for all of the air over the tabs, and else the least taller that cuts nothing, which is never more than a pane and its room. */
const SPARE = 92;
function stretched(room: number, { then }: Under, own: number): number {
  for (const [air, far] of [[AIR, 24], [2, SPARE]] as const) for (let h = own; h <= own + far; h++) { const left = room - h; if (!then.some(([top, foot]) => top < left && foot > left - air)) return h; }
  return own;
}

/** What the phone keeps for itself at the top (app/globals.css `--safe-t`), which a script cannot read but by drawing it. */
function safeTop(): number {
  const probe = document.body.appendChild(document.createElement("i"));
  probe.style.cssText = "position:fixed;top:0;left:0;width:0;height:var(--safe-t);visibility:hidden;pointer-events:none";
  const h = probe.offsetHeight;
  probe.remove();
  return h;
}
/** where the tabs begin */
function foldHere(): number {
  const tabs = document.querySelector("nav.tabs")?.getBoundingClientRect();
  return tabs && tabs.top > 0 ? tabs.top : window.innerHeight - 74;
}

/** What is under it as it is drawn, from its own foot: where the names of the five end, and every thing after them that the tabs could cut in two: a line of words (its ink, and not the room it is given), the picture beside a row, a pane, a disc on the shelf. */
function underHere(main: Element, el: Element): Under {
  const from = el.getBoundingClientRect().bottom;
  const five = main.querySelector(".you-skills")?.getBoundingClientRect().bottom;
  const names = five === undefined ? UNDER.names : five - from;
  const then: [number, number][] = [];
  const walk = document.createTreeWalker(main, NodeFilter.SHOW_TEXT), range = document.createRange();
  while (walk.nextNode()) {
    const words = walk.currentNode, p = words.parentElement;
    if (!words.nodeValue?.trim() || !p || p.closest(".sr-only, [aria-hidden='true'], svg")) continue;
    range.selectNodeContents(words);
    const size = parseFloat(getComputedStyle(p).fontSize);
    for (const r of range.getClientRects()) if (r.height) { const mid = (r.top + r.bottom) / 2 - from; then.push([mid - size * 0.45, mid + size * 0.45]); }
  }
  for (const thing of main.querySelectorAll(".you-held > .pane, .you-skill > .pane, .you-lessons-disc, .you-shelf .you-thing > :first-child")) { const r = thing.getBoundingClientRect(); if (r.height) then.push([r.top - from, r.bottom - from]); }
  return { names, then: then.filter(([top]) => top >= 0) };
}

/** How tall it is here. Before it is on the page that is worked out from the phone alone; once it is, from where it and what is under it really are. */
function sizeHere(el?: HTMLElement | null, bare = false, least = MIN): Size {
  if (window.innerWidth >= 900) return bare ? sized(Math.max(MOST_BARE, least)) : window.innerWidth >= 1100 && window.innerHeight >= 860 ? WIDE : TALL;
  const fold = foldHere();
  const main = el?.closest("main");
  const most = bare ? MOST_BARE : mostFor(el?.clientWidth || Math.min(window.innerWidth, 480) - 32);
  if (!el || !main) return sized(fitted(fold - safeTop() - OVER, UNDER, most, least));
  return sized(fitted(fold - el.getBoundingClientRect().top - window.scrollY, underHere(main, el), most, least));
}
/** With no day on it: the least it can be for the words in it, which are so tall, to stand on its tail with the booth's own room over them. */
function leastFor(said: number): number {
  for (let h = MIN; h < MOST; h++) { const is = sized(h); if (h >= PAD + said + is.inset + Math.min(is.band, BARE_BAND)) return h; }
  return MOST;
}

/** what the fit has to know of the booth: nothing gold on it, nothing recorded yet, it did not come; or none of those */
type How = "bare" | "first" | "failed" | null;

/** Where its booth stands: how wide it is, how far past the booth's right edge his tail is drawn, and whether it is whole there: on a phone the booth is a gutter from the phone's own edge, which cuts it. */
type Block = { w: number; out: number; whole: boolean };
const GUTTER = 16;
const onPhone = (w: number): Block => ({ w, out: GUTTER, whole: false });
/** How far past the booth's right edge the bend of it goes. A phone's edge cuts a third of it off, however thick it is: cut by as much on the smallest phone, where it is half as thick, it lost the end of a short run. Where there is no edge to cut it (a computer, a phone's column in a wider window) the bend goes a gutter out of the booth, whole. */
const pastFor = ({ out, whole }: Block, band: number) => (whole ? GUTTER : out + Math.round(band / 3));
function blockHere(el: HTMLElement): Block {
  /* where it is laid out, and not where it is drawn: back on You by a page's own arrow the page is still 24 px to one side, and that was taken for a computer's room */
  let right = el.offsetWidth;
  for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) right += e.offsetLeft;
  const gap = document.documentElement.clientWidth - right;
  return gap <= GUTTER + 1 ? { w: el.clientWidth, out: Math.max(0, gap), whole: false } : { w: el.clientWidth, out: 3 * GUTTER, whole: true };
}
const hollow = (run: TailRun) => run.all.flatMap((d, i) => (d.how === "spoke" ? [] : [i]));
/** with none on it there is still the place the first one goes, which is today's: a stripe with its gold edge and nothing in it */
const FIRST = [0] as const;

/**
 * The days in a row, and nothing else on the page is as big: his tail in the page's booth,
 * the one panel of ink You has (DESIGN.md, section 2). It comes in at the booth's left edge,
 * goes round a bend that breaks the right one, and comes back over the top, a gold stripe a
 * day, with the count standing on it in the booth's own ink. It is one thing to press, it
 * flicks as it goes down, and it opens whole, with him at its root (components/demos/TailSheet.tsx).
 *
 * He is not on the page while it is at rest: the tail is his, and that is enough. A run that
 * has ended is his own four and the place the first stripe goes, and the words say what puts
 * it there. Where nothing is recorded yet he is asleep on the key that changes that (section
 * 7), and there is no tail beside him: he has his own. Until it is known it is dots, and
 * where it did not come he is holding the end of his own headphones, with what did not load
 * said beside him in the booth's own ink, and the way to try again under that.
 *
 * The booth is as tall as the phone lets it be with the names of the five on the first screen
 * and a whole thing at the foot of it: the tabs never cut a line of words, a record or a disc
 * in two. What is said in it has the room the tail leaves: until the tail has come back over
 * the top as far as the count, the count is one figure as tall as the booth, so a first day is
 * never a stripe under a hole; and once it has, the count stands under it.
 */
export function Tail({ run, failed, onRetry, first = null, needs = null, onOpen }: { /** null is not known */ run: TailRun | null; failed: boolean; onRetry: () => unknown; /** nothing is recorded yet: the key that changes that */ first?: ReactNode; /** what a guest who has had their one recording does before the next */ needs?: Needs; onOpen: () => void }) {
  /* taken as it is drawn where the page is not the server's, so a tab that comes in under a thumb is as tall as it will be */
  const warm = useWarm();
  const [size, setSize] = useState<Size>(() => (warm ? sizeHere() : FIRST_FRAME));
  const [block, setBlock] = useState<Block>(() => onPhone((warm ? (window.innerWidth <= 480 ? window.innerWidth : 430) : 393) - 2 * GUTTER));
  const box = useRef<HTMLElement | null>(null);
  const uid = `h${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  /* with no day on it, it is no taller than its two lines of words need, and its band no thicker than leaves them their room */
  const bare = !!run && !run.days && !first;
  const band = bare ? Math.min(size.band, BARE_BAND) : size.band;
  /* what the fit has to know of it: nothing gold on it, nothing recorded yet, or it did not come */
  const how: How = first ? "first" : !run ? (failed ? "failed" : null) : bare ? "bare" : null;
  const fits = useRef<(how: How) => void>(() => {});

  const count = run ? tailFigure(run) : null;
  const days = run ? (count ? run.all.length : FIRST.length) : 0;
  const empty = useMemo(() => (run ? (run.days ? hollow(run) : FIRST) : []), [run]);
  const lies = useMemo(() => (run && !first ? heroLies(days, block.w, size.height, band, empty, { past: pastFor(block, band), inset: size.inset, flat: !run.days }) : null), [run, first, days, empty, block, size, band]);
  const svg = useMemo(() => (lies ? { __html: tailMarkup(lies.shape, days, uid, empty) } : null), [lies, days, empty, uid]);
  /* how far over the booth's foot the top of the band is: what is said stands there */
  const stand = lies ? Math.round(size.height - lies.floor) : size.inset + band;
  /* What is said has the room the tail leaves it (app/look/you.css `[data-room]`). Until it has come back over the top as far as the count, there is none of it over the count: one figure is as tall as the booth lets it be. And until it has gone up the bend at all, the words beside the figure step up with it. */
  const big = Math.min(BIG, (size.height - stand - 20) * 1.33);
  const room = !lies || !count || count.n.length > 1 || lies.back < PAD + big * 0.68 + PAD ? null : lies.top >= lies.floor - band ? "all" : "figure";

  useLayoutEffect(() => {
    let wide = 0, frame = 0, how: How = null;
    const fit = () => {
      const el = box.current, main = el?.closest("main");
      if (how === "first" && el && main) {
        /* how tall what is in it is, asked with nothing holding it open; on a computer that is how tall it is */
        const held = el.style.minHeight; el.style.minHeight = ""; const own = el.offsetHeight; el.style.minHeight = held;
        const h = window.innerWidth >= 900 ? own : stretched(foldHere() - el.getBoundingClientRect().top - window.scrollY, underHere(main, el), own);
        setSize((was) => (was.height === h ? was : sized(h)));
        return;
      }
      /* with no day on it, it is no shorter than its words need; and where it did not come, no shorter than him */
      const said = how === "bare" ? el?.querySelector<HTMLElement>(".you-tail-says")?.offsetHeight : 0;
      setSize((was) => { const is = sizeHere(el, how === "bare", said ? leastFor(said) : how === "failed" ? BARE : MIN); return is.height === was.height ? was : is; });
      if (el) setBlock((was) => { const is = blockHere(el); return is.w === was.w && is.out === was.out && is.whole === was.whole ? was : is; });
    };
    fits.current = (is) => { how = is; fit(); };
    /* a phone that is only shorter than it was has its keyboard up */
    const turned = () => { if (window.innerWidth === wide && wide < 1100) return; wide = window.innerWidth; fit(); };
    turned();
    window.addEventListener("resize", turned);
    /* what is under it has come, or gone: the first screen ends somewhere else. Not while somebody is typing: the keyboard has the tabs then */
    const main = box.current?.closest("main");
    const watch = main ? new ResizeObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { if (!document.activeElement?.matches("input, textarea")) fit(); }); }) : null;
    if (main) watch?.observe(main);
    return () => { window.removeEventListener("resize", turned); watch?.disconnect(); cancelAnimationFrame(frame); };
  }, []);
  useLayoutEffect(() => fits.current(how), [how]);

  const hold = (el: HTMLElement | null) => { box.current = el; };
  const made = (height: number) => ({ height, "--tail-h": `${size.height}px`, "--stand": `${stand}px` }) as CSSProperties;
  if (!run && failed) {
    return (
      <div ref={hold} className="you-tail booth" data-dark="" data-look="you-tail-coming" data-tail="failed" style={made(Math.max(BARE, size.height))}>
        <span className="you-tail-him" aria-hidden="true"><Demos pose={UNPLUGGED} size="100%" days={-1} /></span>
        <ErrorLine className="you-tail-lost" onRetry={onRetry}>Your days didn’t load.</ErrorLine>
      </div>
    );
  }
  if (!run) {
    return (
      <div ref={hold} className="you-tail booth" data-dark="" data-look="you-tail-coming" data-tail="coming" aria-busy style={made(size.height)}>
        <span className="you-tail-lies" aria-hidden="true"><Skeleton className="you-tail-dots" /></span>
        <span className="you-tail-says" aria-hidden="true"><b className="you-tail-n"><Skeleton type="" lines={[56]} /></b><span className="you-tail-of"><Skeleton type="text-lead" lines={[124]} /></span></span>
      </div>
    );
  }
  const { says, aside } = tailSays(run, needs, resting());
  const best = aside ? <span data-best="">{aside}</span> : null;
  if (first) {
    return (
      <div ref={hold} className="you-tail booth" data-dark="" data-look="you-tail" data-tail="first" style={{ minHeight: size.height }}>
        <p className="you-tail-says" data-none=""><b>{says}</b></p>
        <OnKey pose="asleep" size="min(196px, 62%)">{first}</OnKey>
      </div>
    );
  }
  return (
    <button ref={hold} type="button" className="you-tail booth" data-dark="" data-look="you-tail" data-tail={count ? "gold" : "bare"} data-room={room ?? undefined} data-whole={block.whole ? "" : undefined} data-press="" aria-haspopup="dialog" aria-label={aside ? `${says.replace(/\.$/, "")}. ${aside}` : says} onClick={onOpen} style={made(size.height)}>
      {/* all of it, as it lies in the booth (./tail-hero.ts). The tail is a picture: what it is in is what is pressed. */}
      {lies && svg ? <span className="you-tail-lies" aria-hidden="true"><svg width={lies.w + block.out} height={lies.h} dangerouslySetInnerHTML={svg} /></span> : null}
      {count
        ? <span className="you-tail-says"><b className="you-tail-n" data-places={Math.min(3, count.n.length)} style={{ marginLeft: `${-inkAt(run.days)}em` }}>{count.n}</b><span className="you-tail-of"><b>{count.of}</b>{best}</span></span>
        : <span className="you-tail-says" data-none=""><b>{says}</b>{best}</span>}
      <TapTick moment="tap" />
    </button>
  );
}
