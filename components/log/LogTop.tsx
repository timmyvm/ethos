"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { fitWords, placeOf, unbroken, type Place } from "@/components/log/fit";
import { playNote } from "@/components/log/notes";
import { Roll } from "@/components/log/Roll";
import { Line } from "@/components/press/Line";
import { still } from "@/components/press/still";
import { Skeleton } from "@/components/ui/Skeleton";
import { haptic } from "@/lib/haptics";

/** One recording on the line: a third to the whole of its height, in a colour of its own or in ink. */
export interface Bar { id: string; h: number; tone?: string; best?: boolean }
/** What is said of the one that is chosen: its number, its day, what it was about, and the way to it. */
export interface Told {
  number: string;
  day: string;
  /** Without it nothing is said but the day, and why it cannot be opened (`shut`). */
  about?: string;
  href?: string;
  shut?: { says: string; onPress?: () => void };
}
const OPEN_IT = "Open it";
/** What they talked about as a sentence among others: a question keeps its mark. */
const stopped = (about: string) => (/[.?!…]$/.test(about) ? about : `${about}.`);
export const toldAloud = ({ number, day, about, shut }: Told) => [number, day, about ?? shut?.says].filter(Boolean).join(", ");

/** In a page that scrolls, a scroll that starts on the line must not light it (as in components/press/engine.ts). */
const SCROLL_WAIT_MS = 45;
/** And a thumb that sets off along it has said what it wants. */
const ALONG_PX = 4;
/** Back to now, from the first of them or from the one that is chosen: so long a bar, and never more than half a second for all of it. */
const RUN = { least: 150, each: 38, most: 520 } as const;

/** The line has stood up once this visit. */
let stood = false;

/**
 * The top of the Log: a number, and under it the line of it all, a bar a recording, each as
 * tall as its number and in the colour of what it was for. The best is gold, and a dot is one
 * nobody has made yet.
 *
 * A thumb on the line has the line, and the page under it stays where it is. The bar under it
 * stands out, the number rolls to that recording's, and its day and what it was about stand
 * under that, with a way to open it. Let go, and it stays; where they are now stands across from
 * it, and pressing either number runs along the line to now.
 *
 * It is the same object as one recording's own line (components/press/Line.tsx), so it has no
 * axis and no legend, and its bars stand on a floor: it is a climb, and not a voice.
 *
 * With no `line` it is still being read: a row of dots, and the bars stand up out of those.
 */
export function LogTop({ number, caption, back, sums = false, line, said, tell, chosen = null, onChoose, onOpen, look = "log-top" }: {
  /** What stands there while nobody touches it; null until it is known. */
  number: string | null;
  caption: ReactNode;
  /** The way back to it, across from the one that is chosen: "614 now". */
  back?: string;
  /** It is about all of them. Without this it is the newest one's own, so on that one there is nothing to go back to. */
  sums?: boolean;
  line: { bars: readonly Bar[]; places: number } | null;
  /** All of the line in words, for somebody who cannot see it. */
  said?: string;
  tell: (i: number) => Told;
  /** The one they have left it on; null is now. */
  chosen?: string | null;
  /** It was let go of, on this one, or it is back at now. */
  onChoose?: (id: string | null) => void;
  /** They are off to the one that is chosen. */
  onOpen?: () => void;
  look?: string;
}) {
  const bars = line?.bars ?? NONE;
  const n = bars.length;
  const places = line?.places ?? 7;
  /** the one they left it on. By its name, so a recording that lands while it stands there does not make it another one. */
  const left = useMemo(() => (chosen === null ? -1 : bars.findIndex((b) => b.id === chosen)), [bars, chosen]);
  /** which of them is under the thumb now, or is being run past on the way to now */
  const [live, setLive] = useState<{ i: number; past: boolean } | null>(null);
  const on = live && live.i < n ? live.i : left;
  const past = !!live?.past;
  /* The first time they stand up out of the dots, with a frame of the dots to be seen standing up from. After that they are there. */
  const [up, setUp] = useState(() => (stood ? n : 0));
  const [half, setHalf] = useState(look);
  if (half !== look) { setHalf(look); setLive(null); }
  useEffect(() => {
    if (!n || stood) return setUp(n);
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => { stood = true; setUp(n); }); });
    return () => cancelAnimationFrame(frame);
  }, [n, half]);

  const track = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const under = useRef<HTMLParagraphElement>(null);
  const lit = useRef<number | null>(left < 0 ? null : left);
  /** How much room the words under the number have: measured as a thumb lands, and before the first paint where one is chosen already. */
  const [place, setPlace] = useState<Place | null>(null);
  const measure = useCallback(() => setPlace(placeOf(under.current)), []);
  const was = useRef(chosen);
  useLayoutEffect(() => { if (was.current !== null) measure(); }, [measure]);
  /** The finger that has the line. */
  const held = useRef<{ id: number; x: number; y: number; wait: number } | null>(null);
  /** Where the bars are: neither moves the other, so it is asked once, as something comes on to them. */
  const lies = useRef({ left: 0, pitch: 1 });
  const running = useRef(0);

  /** Straight to the page, on the frame it happens: which bar stands out. Left on the newest they are at now, and there is nothing to stand out from. */
  const light = useCallback((i: number | null, left = false) => {
    lit.current = i;
    track.current?.toggleAttribute("data-on", i !== null && !(left && i === n - 1 && !sums));
    if (row.current) [...row.current.children].forEach((el, k) => el.toggleAttribute("data-this", k === i));
  }, [n, sums]);
  useEffect(() => { light(on < 0 ? null : on, live === null); }, [on, live, light, up]);

  const go = useCallback((i: number, past = false) => {
    light(i);
    setLive({ i, past });
    haptic("detent");
    playNote(bars[i].h, bars[i].best);
  }, [bars, light]);
  const halt = () => { cancelAnimationFrame(running.current); running.current = 0; };
  useEffect(() => halt, [half]);
  /** It is let go of, on this one, or at now. */
  const settle = useCallback((i: number | null) => { light(i, true); setLive(null); onChoose?.(i === null ? null : bars[i].id); }, [bars, light, onChoose]);

  /** Along the line to now, from the one that is chosen, or from day 1. */
  const run = useCallback(() => {
    if (!n) return;
    halt();
    if (still()) return settle(null);
    const from = Math.max(0, left), to = n - 1, ms = Math.min(RUN.most, RUN.least + RUN.each * (to - from)), t0 = performance.now();
    if (from !== lit.current || from === to) go(from, true);
    const step = () => {
      const t = Math.min(1, (performance.now() - t0) / ms), i = from + Math.round((to - from) * t);
      if (i !== lit.current) go(i, true);
      if (t < 1) running.current = requestAnimationFrame(step);
      else { running.current = 0; settle(null); }
    };
    running.current = requestAnimationFrame(step);
  }, [n, left, go, settle]);

  /** Whose place this is. Past the last bar there is only what nobody has said, so it is the last one. */
  const at = (x: number) => Math.min(n - 1, Math.max(0, Math.round((x - lies.current.left) / lies.current.pitch)));
  const find = (line: Element) => {
    const r = line.getBoundingClientRect(), wide = row.current?.children[0]?.getBoundingClientRect().width ?? 0;
    lies.current = { left: r.left + wide / 2, pitch: Math.max(1, (r.width - wide) / (places - 1)) };
    measure();
  };
  const take = (x: number) => {
    const h = held.current;
    if (!h) return;
    if (h.wait) { window.clearTimeout(h.wait); h.wait = 0; return go(at(x)); }
    const i = at(x);
    if (i !== lit.current) go(i);
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!n || !e.isPrimary || e.button !== 0) return;
    halt();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const x = e.clientX;
    find(e.currentTarget);
    held.current = { id: e.pointerId, x, y: e.clientY, wait: 0 };
    if (e.pointerType === "touch" && document.documentElement.scrollHeight > window.innerHeight + 1) held.current.wait = window.setTimeout(() => take(held.current?.x ?? x), SCROLL_WAIT_MS);
    else go(at(x));
  };
  /* A mouse only has to be over one: the same is said, without a sound, and it is as it was once the mouse is off it. */
  const over = (e: PointerEvent) => e.pointerType === "mouse" && !held.current && n > 0;
  const onPointerEnter = (e: PointerEvent<HTMLDivElement>) => { if (over(e)) { halt(); find(e.currentTarget); } };
  const onPointerLeave = (e: PointerEvent<HTMLDivElement>) => { if (over(e)) setLive(null); };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const h = held.current;
    if (over(e)) { const i = at(e.clientX); if (i !== lit.current || !live) { light(i); setLive({ i, past: false }); } return; }
    if (!h || h.id !== e.pointerId) return;
    if (h.wait) {
      const [dx, dy] = [Math.abs(e.clientX - h.x), Math.abs(e.clientY - h.y)];
      if (dx < ALONG_PX || dx < dy) return;
    }
    take(e.clientX);
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const h = held.current;
    if (!h || h.id !== e.pointerId) return;
    if (e.type === "pointercancel") {
      window.clearTimeout(h.wait);
      held.current = null;
      /* the page was being scrolled after all: it is as it was */
      if (!h.wait) setLive(null);
      return;
    }
    if (h.wait) take(e.clientX);
    held.current = null;
    if (lit.current !== null) settle(lit.current);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const here = lit.current ?? n - 1;
    const to = { ArrowRight: here + 1, ArrowUp: here + 1, ArrowLeft: here - 1, ArrowDown: here - 1, Home: 0, End: n - 1 }[e.key];
    if (e.key === "Escape" && left >= 0) { e.preventDefault(); return run(); }
    if (to === undefined || !n) return;
    e.preventDefault();
    halt();
    measure();
    const i = Math.min(n - 1, Math.max(0, to));
    if (i === left) return;
    go(i);
    settle(i);
  };

  const told = on < 0 ? null : tell(on);
  /** they have one in their hand, or left it there: not one the number is only running past */
  const picked = past ? null : told;
  const shown = told ? told.number : number;
  const hues = useMemo(() => new Map(bars.flatMap((b, i) => (b.tone ? [[i, b.tone] as const] : []))), [bars]);
  const heights = useMemo(() => bars.map((b) => b.h), [bars]);
  const drawn = useMemo(() => <Line ref={row} stands bars={heights} to={up} slots={places} hues={hues} dot="var(--bar-wide)" height="100%" />, [heights, up, places, hues]);

  return (
    <section data-look={look} className="log-top">
      {shown === null ? (
        <div className="log-number"><Skeleton type="" lines={["1.8em"]} /></div>
      ) : (
        <button type="button" className="log-number" data-press="number" aria-label={picked ? `${picked.number}. Back to ${back}` : `${number} ${typeof caption === "string" ? caption : ""}`} onClick={run}>
          <Roll text={shown} ms={told ? (past ? 60 : 90) : 260} />
          {picked && (sums || on < n - 1) ? <span className="log-now text-link" aria-hidden="true">{back}</span> : null}
        </button>
      )}
      <p ref={under} className="log-said">{picked ? <Said {...picked} place={place} onOpen={onOpen} /> : shown === null ? <Skeleton type="" lines={["70%"]} /> : caption}</p>
      <div
        ref={track}
        className="log-line"
        style={{ "--places": places, "--n": n } as CSSProperties}
        data-no-swipe=""
        {...(n ? { role: "slider", tabIndex: 0, "aria-label": said, "aria-valuemin": 1, "aria-valuemax": n, "aria-valuenow": (on < 0 ? n - 1 : on) + 1, "aria-valuetext": toldAloud(tell(on < 0 ? n - 1 : on)), onPointerEnter, onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onPointerLeave, onKeyDown } : { "aria-hidden": true })}
      >
        {drawn}
      </div>
    </section>
  );
}
const NONE: readonly Bar[] = [];

/** Its day, what it was about and the way to it, on two lines whatever that was: a thumb is on what stands under them. */
function Said({ day, about, href, shut, place, onOpen }: Told & { place: Place | null; onOpen?: () => void }) {
  const after = href ? OPEN_IT : shut?.says ?? "";
  const words = about ? fitWords(place, { before: `${day}.`, words: stopped(about), after, lines: 2 }) : "";
  return (
    <>
      {day}. {words ? `${unbroken(words)} ` : ""}
      {href ? <Link href={href} prefetch={false} className="text-link" aria-label={`${OPEN_IT}, ${about}`} onClick={onOpen}>{OPEN_IT}</Link> : shut?.onPress ? <button type="button" className="text-link" onClick={shut.onPress}>{shut.says}</button> : shut ? `${shut.says}.` : null}
    </>
  );
}
