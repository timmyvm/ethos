"use client";

import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { still } from "@/components/press/still";
import { haptic } from "@/lib/haptics";
import { STRIPE_MS, WAVE_MS, WEAVES, at, beside, comeOut, endOf, lengthOf, moveTail, nearest, newest, rippled, side, tailMarkup, weave, weaving, type Shape } from "./tail";

const SWAY_MS = 1500;
/** he is on his way to the floor (components/press/carry.ts), and it comes out of him as he gets there */
const GROWS = { after: 220, ms: 480 } as const;
/** the light off a new stripe, to either side of it and never along it */
const RAYS = [-34, 0, 34, 146, 180, 214] as const;
/** a wave is felt every third stripe, and never so often that it is one long buzz */
const FELT = { every: 3, apart: 62 } as const;

/**
 * His tail when it is what the screen is about: along the floor behind him and up the side of
 * the phone. `days` are the stripes that are out, and one more shoots out of the end of it, the
 * whole of it swings with the weight, and settles. He is drawn over its root. `w` is how wide
 * what it lies in is, `feet` where the floor is, `k` his size against 186 and `cx` the middle
 * of him; it `grows` where he has only just come.
 */
export function BigTail({ days, w, feet, k, cx, grows = false, hollow, onCrest }: { days: number; w: number; feet: number; k: number; cx: number; grows?: boolean; hollow?: readonly number[]; onCrest?: (x: number, y: number) => void }) {
  const cuts = weave(days, hollow).join();
  const on = useMemo(() => (cuts ? cuts.split(",").map(Number) : []), [cuts]);
  const lies = useMemo(() => side(w, feet, k, cx, 0, on), [w, feet, k, cx, on]);
  const sways = useCallback((by: number) => side(w, feet, k, cx, by * 0.62 * k, on), [w, feet, k, cx, on]);
  return <Lies days={days} lies={lies} sways={sways} hollow={hollow} comes={grows ? GROWS : null} onCrest={onCrest} />;
}

/**
 * Any other way it lies (components/demos/tail.ts `wound`), or that one.
 *
 * On the day four weeks are full it lies as it did before them (`lies.was`): the last stripe
 * comes out like any other, and then the twenty eight of them draw together into one, and the
 * pattern comes through it from his back to the tip (`WEAVES`).
 *
 * Pressed, once all of it is out, it gives under the finger on the first frame, and a wave
 * goes through it from his back to the tip.
 */
export function Lies({ days, lies, sways, hollow = [], comes = null, onEnd, onCrest }: {
  days: number;
  lies: Shape;
  /** the same, bent by so much as it swings; without it all of it nudges at once */
  sways?: (by: number) => Shape;
  /** the stripes that are only their gold edge: a day nobody spoke that something else covered */
  hollow?: readonly number[];
  /** it is not there yet. It comes out of him `after` so long, and takes `ms`. */
  comes?: { after: number; ms: number } | null;
  /** where the end of it is as it goes, for his eyes to follow */
  onEnd?: (x: number, y: number) => void;
  /** and where the top of a wave is */
  onCrest?: (x: number, y: number) => void;
}) {
  const uid = `b${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const svg = useRef<SVGSVGElement>(null);
  const spark = useRef<HTMLSpanElement>(null);
  const had = useRef(days);
  const [first] = useState(days);
  /** the band that has just been woven, for the light off it */
  const [wove, setWove] = useState(0);
  const lights = useRef("");
  /** all of it is out, so a finger may */
  const rests = useRef(false);
  /** what is moving it, whatever that is: a finger takes it over */
  const moving = useRef(0);
  const out = useRef(!comes);
  const says = useRef(onEnd);
  says.current = onEnd;
  const empty = hollow.join();
  useLayoutEffect(() => {
    const el = svg.current;
    if (!el) return;
    const saved = empty ? empty.split(",").map(Number) : [];
    cancelAnimationFrame(moving.current);
    rests.current = false;
    const before = had.current;
    had.current = days;
    const full = !!lies.was && lies.cuts.at(-1) === days;
    const comesOut = days - before === 1 && !still();
    /* Four weeks full, and the last of them not out yet: they are still stripes, however long the page takes to bring it. Once it has been out, they are one. */
    const was: Shape = lies.was && (!full || comesOut) ? weaving(lies, 0).shape : lies;
    el.innerHTML = tailMarkup(was, days, uid, saved);
    const place = (s: Shape) => { const [x, y, way] = newest(s, days); lights.current = `translate(${x}px, ${y}px) rotate(${way}deg) scale(${lies.wide / 68})`; if (spark.current) spark.current.style.transform = lights.current; };
    place(was);
    el.style.visibility = "";
    const t0 = performance.now();
    /* somebody in a hurry brings the next stripe while it is still coming, and then all of it is out */
    if (!out.current && days === before && comes && !still()) {
      const end = at(was, days);
      const step = (t: number) => {
        const p = Math.min(1, Math.max(0, (t - t0 - comes.after) / comes.ms));
        /* off with a push, and slower as there is more of it to pull */
        const long = end * (1 - (1 - p) ** (sways ? 3 : 1.7));
        el.style.visibility = p ? "" : "hidden";
        moveTail(el, was, days, { out: long, hollow: saved });
        const [x, y] = endOf(was, long);
        const box = el.getBoundingClientRect();
        says.current?.(box.left + x, box.top + y);
        if (p < 1) moving.current = requestAnimationFrame(step);
        else { out.current = true; rests.current = true; }
      };
      step(t0);
      return () => cancelAnimationFrame(moving.current);
    }
    out.current = true;
    if (!comesOut) { rests.current = true; return; }
    let felt = false;
    const lasts = full ? STRIPE_MS + WEAVES.before + WEAVES.ms : SWAY_MS;
    const step = (t: number) => {
      const ms = Math.max(0, t - t0);
      const long = Math.min(1, ms / STRIPE_MS);
      const p = Math.min(1, ms / SWAY_MS);
      /* it swings back with the push, and dies away */
      const swing = Math.sin(p * Math.PI * 5) * (1 - p) ** 2;
      const q = full ? (ms - STRIPE_MS - WEAVES.before) / WEAVES.ms : 0;
      const { shape, woven } = q > 0 ? weaving(lies, q) : { shape: sways ? sways(swing) : was, woven: 1 };
      const end = at(shape, days - 1);
      moveTail(el, shape, days, { out: q > 0 ? undefined : end + (at(shape, days) - end) * (long < 1 ? Math.max(0.03, comeOut(long)) : 1), woven, hollow: saved });
      if (!sways) el.style.transform = p < 1 && q <= 0 ? `rotate(${(swing * 1.6).toFixed(3)}deg)` : "";
      if (q >= 1 && !felt) { felt = true; haptic("reelLand"); place(lies); setWove(days); }
      if (long === 1 && (!full || ms >= lasts)) rests.current = true;
      if (ms < lasts) moving.current = requestAnimationFrame(step);
    };
    step(t0);
    return () => { cancelAnimationFrame(moving.current); el.style.transform = ""; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, lies, empty, uid]);
  /* the light off it is a new one each time, and has to be where the last thing happened */
  useLayoutEffect(() => { if (spark.current) spark.current.style.transform = lights.current; }, [days, wove]);

  const press = (e: PointerEvent<SVGSVGElement>) => {
    const el = svg.current;
    if (!el || !rests.current || !e.isPrimary || e.button !== 0) return;
    cancelAnimationFrame(moving.current);
    el.style.transform = "";
    const saved = empty ? empty.split(",").map(Number) : [];
    const [from, to] = [-lies.wide * 0.3, lengthOf(lies, days) + lies.tip + lies.wide * 0.5];
    const beats = still() ? 1 : Math.max(1, Math.min(Math.floor((4 + days) / FELT.every), Math.floor(WAVE_MS / FELT.apart)));
    let felt = 0;
    const feel = (p: number) => { while (felt < beats && p >= felt / beats) { felt++; haptic("detent"); } };
    if (still()) return feel(0);
    const page = el.getBoundingClientRect();
    const finger = nearest(lies, e.clientX - page.left, e.clientY - page.top);
    const up = lies.wide * 0.12;
    const t0 = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, Math.max(0.03, (t - t0) / WAVE_MS));
      const crest = from + (to - from) * p;
      feel(p);
      moveTail(el, p < 1 ? rippled(lies, [[crest, up], [finger, -up * Math.max(0, 1 - p / 0.4)]]) : lies, days, { hollow: saved });
      const [x, y] = endOf(lies, Math.max(0, crest) - lies.tip / 2);
      onCrest?.(page.left + x, page.top + y);
      if (p < 1) moving.current = requestAnimationFrame(step);
    };
    step(t0);
  };
  return (
    <>
      <svg ref={svg} width="100%" height="100%" style={{ position: "absolute", left: 0, top: 0, overflow: "visible", transformOrigin: "50% 100%" }} aria-hidden="true" onPointerDown={press} />
      <span ref={spark} key={`${days} ${wove}`} className="d-spark" aria-hidden="true">{days && days !== first ? RAYS.map((a) => <i key={a} style={{ transform: `rotate(${a}deg)` }} />) : null}</span>
    </>
  );
}

/** Which day a stripe was, in the room there is inside the bend beside it. */
export function StripeDay({ lies, day, children }: { lies: Shape; day: number; children: string }) {
  const [x, y] = beside(lies, day, 24 + Math.max(0, children.length - 3) * 3.5);
  return <span className="stripe-day rise" style={{ left: x, top: y }}>{children}</span>;
}
