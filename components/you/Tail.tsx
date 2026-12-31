"use client";

import { useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Demos } from "@/components/demos/Demos";
import { TailStrip } from "@/components/demos/TailSheet";
import type { TailRun } from "@/components/demos/tail-days";
import { TapTick } from "@/components/ui/TapTick";
import { Skeleton } from "@/components/ui/Skeleton";
import { useWarm } from "@/lib/use-warm";
import { tailFigure, tailSays } from "@/lib/you";
import { heroLies, heroMarkup } from "./tail-hero";

/** how tall it is and how thick the band */
type Size = { height: number; band: number };
/** no taller than this and no shorter, on any phone */
const MAX = 208;
const MIN = 144;
/** and the most it takes so that the tabs cut no line of words in two */
const MOST = 232;
/** The band is three tenths of the block, and never so thick that what is said inside the bend has no room: 62 at the least between where it lies along the foot and where it comes back over the top. */
const sized = (height: number): Size => ({ height: Math.round(height), band: Math.round(Math.min(66, height * 0.3, (height - 66) / 2)) });
/** as the server draws it: for a phone of 393 by 852 */
const TALL = sized(MAX);
/** on a computer, where the page is a room of its own */
const WIDE = sized(232);
/** him, where he is there at all: with nothing gold on it yet, and where it could not be read. As tall as he is anywhere he stands (DESIGN.md, section 6). */
const HIM = 120;
const BARE = HIM + 28;

/** What stands over it on a phone, under the phone's own clock: 8, their name's row, and 6. And what is under it down to the foot of the lessons' row, and of the five's names: until it has been drawn and can be asked. */
const OVER = 81;
const UNDER = { lessons: 340, names: 268 } as const;
/** how much of the ground is left between the last whole row and the tabs, and the least there is between a line of words and them */
const AIR = 14;
const EDGE = 8;
const ROW = 24;

/** As tall as lets the first screen end under a whole row: the lessons' where there is the room, and the names of the five on a short phone. `room` is from its top to the tabs. */
function fitted(room: number, under: { lessons: number; names: number } = UNDER): number {
  for (const rows of [under.lessons, under.names]) { const h = room - rows - AIR; if (h >= MIN) return Math.min(MAX, h); }
  return MIN;
}

/** What the phone keeps for itself at the top (app/globals.css `--safe-t`), which a script cannot read but by drawing it. */
function safeTop(): number {
  const probe = document.body.appendChild(document.createElement("i"));
  probe.style.cssText = "position:fixed;top:0;left:0;width:0;height:var(--safe-t);visibility:hidden;pointer-events:none";
  const h = probe.offsetHeight;
  probe.remove();
  return h;
}

/** On a tall phone there is more of the page under the lessons on the first screen. No line of words there is cut by the tabs: it gives way a little until that line is whole, or, where that would cost it a row's worth, takes a little more until the line is under them. */
function unsliced(main: Element, el: Element, tall: number, fold: number): number {
  const at = el.getBoundingClientRect(), y = window.scrollY;
  const lines: [top: number, foot: number][] = [];
  const walk = document.createTreeWalker(main, NodeFilter.SHOW_TEXT), range = document.createRange();
  while (walk.nextNode()) {
    const words = walk.currentNode, p = words.parentElement;
    if (!words.nodeValue?.trim() || !p || p.closest(".sr-only, [aria-hidden='true'], svg")) continue;
    range.selectNodeContents(words);
    const size = parseFloat(getComputedStyle(p).fontSize);
    for (const r of range.getClientRects()) if (r.height && r.top >= at.bottom) { const mid = (r.top + r.bottom) / 2 + y; lines.push([mid - size * 0.45, mid + size * 0.45]); }
  }
  const from = tall - at.height;
  /** how far it has to go one way before no line is cut (one that stands on the very edge of the tabs is cut as well), or null where it never comes clear */
  const clear = (way: -1 | 1): number | null => {
    let gone = 0;
    for (let i = 0; i < 6; i++) {
      const by = from + way * gone;
      const cut = lines.filter(([top, foot]) => top + by < fold && foot + by > fold - EDGE);
      if (!cut.length) return gone;
      gone += way < 0 ? Math.ceil(Math.max(...cut.map(([, foot]) => foot + by - fold))) + EDGE : Math.ceil(fold - Math.min(...cut.map(([top]) => top + by))) + 2;
    }
    return null;
  };
  const [give, take] = [clear(-1), clear(1)];
  /* it would sooner show a line than hide one, but for one that costs it a whole row */
  if (give !== null && give <= ROW && tall - give >= MIN) return tall - give;
  if (take !== null && tall + take <= MOST) return tall + take;
  return give !== null && tall - give >= MIN ? tall - give : tall;
}

/** How tall it is here. Before it is on the page that is worked out from the phone alone; once it is, from where it and what is under it really are. */
function sizeHere(el?: HTMLElement | null): Size {
  if (window.innerWidth >= 900) return window.innerWidth >= 1100 && window.innerHeight >= 860 ? WIDE : TALL;
  const tabs = document.querySelector("nav.tabs")?.getBoundingClientRect();
  const fold = tabs && tabs.top > 0 ? tabs.top : window.innerHeight - 74;
  const main = el?.closest("main");
  if (!el || !main) return sized(fitted(fold - safeTop() - OVER));
  const at = el.getBoundingClientRect();
  const foot = (of: string) => { const all = main.querySelectorAll(of), last = all[all.length - 1]; return last ? last.getBoundingClientRect().bottom - at.bottom : null; };
  const h = fitted(fold - at.top - window.scrollY, { lessons: foot("[data-look='you-lessons']") ?? UNDER.lessons, names: foot(".you-skill > .cap") ?? UNDER.names });
  return sized(h === MAX ? unsliced(main, el, h, fold) : h);
}
const hollow = (run: TailRun) => run.all.flatMap((d, i) => (d.how === "spoke" ? [] : [i]));

/**
 * The days in a row, and nothing else on the page is as big: his tail, in from the left
 * edge of the phone, round a bend the right edge cuts and back over the top, a gold stripe
 * a day, with the count set on it. It is one thing to press, it flicks as it goes down, and
 * it opens whole, with him at its root (components/demos/TailSheet.tsx).
 *
 * He is not on the page while it is at rest: the tail is his, and that is enough. Before
 * there is a gold stripe he stands at the root of the four he was born with, and the words
 * say what puts the first one on. Until it is known it is dots, and where it did not come he
 * is holding the end of his own headphones: never a tail with nothing on it, which is what a
 * run that has ended looks like.
 *
 * It is as tall as the phone lets it be with a whole row at the foot of the first screen:
 * the tabs never cut a line of words in two.
 */
export function Tail({ run, failed, onOpen }: { /** null is not known */ run: TailRun | null; failed: boolean; onOpen: () => void }) {
  /* taken as it is drawn where the page is not the server's, so a tab that comes in under a thumb is as tall as it will be */
  const warm = useWarm();
  const [size, setSize] = useState<Size>(() => (warm ? sizeHere() : TALL));
  const box = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    let wide = 0, frame = 0;
    const fit = () => setSize((was) => { const now = sizeHere(box.current); return now.height === was.height ? was : now; });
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
  const tall = (height: number) => ({ height, "--tail-h": `${height}px` }) as CSSProperties;
  if (!run) {
    return (
      <div ref={(el) => { box.current = el; }} className="you-tail" data-look="you-tail-coming" data-tail={failed ? "failed" : "coming"} aria-busy={failed ? undefined : true} style={tall(failed ? Math.max(BARE, size.height) : size.height)}>
        <span className="you-tail-lies" aria-hidden="true">
          <Skeleton className="you-tail-dots" />
          {failed ? <span className="you-tail-him"><Demos pose="unplugged" size={(HIM / 430) * 420} days={-1} /></span> : null}
        </span>
        <span className="you-tail-says" aria-hidden="true"><Skeleton type="text-lead" lines={[168]} /></span>
      </div>
    );
  }
  const { says, aside } = tailSays(run);
  const count = tailFigure(run);
  const best = aside ? <span data-best="">{aside}</span> : null;
  return (
    <button ref={(el) => { box.current = el; }} type="button" className="you-tail" data-look="you-tail" data-tail={count ? "gold" : "bare"} data-press="" aria-haspopup="dialog" aria-label={aside ? `${says.replace(/\.$/, "")}. ${aside}` : says} onClick={onOpen} style={tall(count ? size.height : Math.max(BARE, size.height))}>
      {count
        ? <Lies run={run} {...size}><b className="you-tail-n" data-n={count.n} data-places={Math.min(3, count.n.length)}>{count.n}</b><span className="you-tail-of"><b>{count.of}</b>{best}</span></Lies>
        : <><TailStrip run={run} height={BARE} him={HIM} /><span className="you-tail-says" data-none=""><b>{says}</b>{best}</span></>}
      <TapTick moment="tap" />
    </button>
  );
}

/** On a phone it comes in from the phone's own edge, and its bend goes off the other. On a computer it comes out from under the rail, however far off that is, and its bend is whole. */
const PHONE = { lead: 0, past: 22 } as const;
type Block = { w: number; lead: number; past: number };
/** How wide its block is, and what is at either side of it, for as long as it is there. Before anybody has looked it is a phone's whole width, and this phone's wherever the page is not the server's: a tab that comes in under a thumb is drawn, and never measured. */
function useBlock() {
  const box = useRef<HTMLSpanElement>(null);
  const warm = useWarm();
  const [block, setBlock] = useState<Block>(() => ({ w: warm ? (window.innerWidth <= 480 ? window.innerWidth : 430) : 393, ...PHONE }));
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const look = () => {
      const page = window.innerWidth >= 900 ? el.closest("[data-page]") : null;
      const now: Block = { w: el.clientWidth || 393, ...(page ? { lead: Math.max(0, Math.round(el.getBoundingClientRect().left - page.getBoundingClientRect().left)), past: -6 } : PHONE) };
      setBlock((was) => (was.w === now.w && was.lead === now.lead && was.past === now.past ? was : now));
    };
    look();
    const watch = new ResizeObserver(look);
    watch.observe(el);
    window.addEventListener("resize", look);
    return () => { watch.disconnect(); window.removeEventListener("resize", look); };
  }, []);
  return [box, block] as const;
}

/** All of it, as it lies on this page (./tail-hero.ts), and the count standing on it: its foot is as far down as the top of the band is. The tail is a picture: what it is in is what is pressed. */
function Lies({ run, height, band, children }: { run: TailRun; height: number; band: number; children: ReactNode }) {
  const uid = `h${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [box, { w, lead, past }] = useBlock();
  const lies = useMemo(() => heroLies(run.all.length, w, height, band, hollow(run), { lead, past }), [run, w, height, band, lead, past]);
  const svg = useMemo(() => ({ __html: heroMarkup(lies, run.all.length, uid, hollow(run)) }), [lies, run, uid]);
  return (
    <>
      <span ref={box} className="you-tail-lies" aria-hidden="true"><svg width={lies.w} height={lies.h} dangerouslySetInnerHTML={svg} /></span>
      <span className="you-tail-says" style={{ top: Math.round(lies.floor) }}>{children}</span>
    </>
  );
}
