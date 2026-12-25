"use client";

import { useCallback, useEffect, useRef, type MouseEvent, type PointerEvent } from "react";
import { follow } from "@/components/demos/poke";
import { still } from "@/components/press/still";
import { haptic } from "@/lib/haptics";
import { startScratch, type Scratch } from "@/lib/sound";

/**
 * How far a finger drifts before it is turning the record and no longer
 * pressing it: as far as on every other key (SLACK, components/press/engine.ts).
 * This is the button that starts the day, and a sloppy thumb must not miss it.
 * A record that is not a key has nothing to be missed (`slack: 4`).
 */
const DRIFT = 18;
/** how long the record runs on after you let go, in ms: the time constant of its slowing down */
const RUN_ON = 420;
const NOTCH = 30;
/** a deck wavers as it runs down: this many times a second, and more the slower it goes */
const WOW_HZ = 5.2;
/** degrees a millisecond, and turns a second */
const TURNS = 1000 / 360;
/** faster than this many turns a second he winces, until it is well under it again */
const TOO_FAST = 2;

/** Turns what turns. Straight to the elements: a custom property on something above them restyles all of it, every frame. */
export const spin = (on: HTMLElement | null, deg: number | null) => on?.querySelectorAll<HTMLElement>(".rc-spin").forEach((x) => { x.style.transform = deg === null ? "" : `rotate(${deg.toFixed(2)}deg)`; });

export interface Turned {
  /** the angle, all the way from where it was at first: past 360 it has gone round */
  deg: number;
  /** how far that is from the last time it was told, in degrees */
  by: number;
  /** turns a second, less than nothing on the way back */
  speed: number;
  /** where the finger is on the screen, and null once it has let go and the record runs on */
  finger: { x: number; y: number } | null;
}

/**
 * A record can be turned with a finger, because it would be strange if it could not. The moment the
 * finger travels, the key comes back up under it, so you can see that letting go will not start anything.
 * It scratches as it goes, as high and as loud as it is fast, and ticks under the finger every 30 degrees.
 * It runs on with the speed you gave it and stops where it stops: a record has no right way up. A finger
 * put down on it while it is running holds it still, and that is all it does.
 *
 *   const turn = useTurn({ onTurn: ({ deg }) => … });
 *   <button className="rc-disc" data-no-swipe="" {...turn.bind} onClick={(e) => { if (!turn.turned(e)) press(); }}>
 *     … <span className="rc-spin"> what goes round </span>
 *
 * Whatever is in it with the class `rc-spin` goes round, whatever colour its deck is. `data-turning` is on
 * it for as long as it does. `put(deg)` turns it without a finger, a sound or a tick: a record that is being
 * played. `under` is for turning one that sounds: the scratch lies under the voice at a third, and nothing ticks.
 *
 * Whoever leans on it watches the finger as it turns, and winces when it goes too fast: the Demos in the same
 * `.rc`, or the one `him` finds.
 */
export function useTurn({ onTurn, onGrab, onLet, slack = DRIFT, under = false, him }: {
  onTurn?: (now: Turned) => void;
  /** a finger was put down on it, and where: it may go on to turn it, press it or only rest there */
  onGrab?: (at: { x: number; y: number }) => void;
  /** and lifted: how fast it was going, in turns a second, and nought where it was never turned */
  onLet?: (speed: number) => void;
  slack?: number;
  under?: boolean;
  /** the Demos who watches, where he is not drawn with the record: his span, `[data-demos]` */
  him?: () => HTMLElement | null | undefined;
} = {}) {
  const s = useRef({ id: -1, cx: 0, cy: 0, half: 1, x: 0, y: 0, last: 0, deg: 0, told: 0, v: 0, t: 0, notch: 0, turning: false, running: false, raf: 0, spent: false });
  const el = useRef<HTMLElement | null>(null);
  const noise = useRef<Scratch | null>(null);
  const eyes = useRef<ReturnType<typeof follow> | null>(null);
  const say = useRef({ onTurn, onGrab, onLet, under, him });
  say.current = { onTurn, onGrab, onLet, under, him };

  const quiet = useCallback(() => { noise.current?.stop(); noise.current = null; }, []);
  const paint = useCallback((finger: Turned["finger"], wow = 0) => {
    const c = s.current;
    spin(el.current, c.deg);
    const speed = c.v * TURNS;
    noise.current ??= startScratch({ under: say.current.under });
    noise.current?.at(speed, wow);
    if (finger) eyes.current?.to(finger.x, finger.y);
    if (Math.abs(speed) > TOO_FAST) eyes.current?.wince(true);
    else if (Math.abs(speed) < TOO_FAST * 0.6) eyes.current?.wince(false);
    say.current.onTurn?.({ deg: c.deg, by: c.deg - c.told, speed, finger });
    c.told = c.deg;
    const n = Math.round(c.deg / NOTCH);
    if (n === c.notch) return;
    c.notch = n;
    if (!say.current.under) haptic("detent");
  }, []);
  const blink = useCallback(() => { eyes.current?.end(); eyes.current = null; }, []);
  useEffect(() => () => { cancelAnimationFrame(s.current.raf); quiet(); blink(); }, [quiet, blink]);

  /** Nobody has it any more. What it sounds like, and that he is watching it, goes on for as long as it runs. */
  const free = () => {
    const c = s.current;
    cancelAnimationFrame(c.raf);
    c.running = false;
    el.current?.removeAttribute("data-turning");
  };
  const stop = () => { free(); quiet(); blink(); };
  /** Runs on at v degrees a millisecond, slower and slower. */
  const runOn = (v: number) => {
    const c = s.current;
    const to = c.deg + v * RUN_ON;
    const all = v * RUN_ON;
    const t0 = performance.now();
    c.running = true;
    const step = (now: number) => {
      const left = all * Math.exp(-(now - t0) / RUN_ON);
      c.v = left / RUN_ON;
      c.deg = to - left;
      paint(null, Math.sin(((now - t0) / 1000) * WOW_HZ * 2 * Math.PI) * (1 - Math.min(1, Math.abs(c.v / v))));
      if (Math.abs(left) > 0.4 && !still()) c.raf = requestAnimationFrame(step);
      else stop();
    };
    step(t0);
  };

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    const c = s.current;
    /* put down on it while it is really going round, a finger stops it, and that is all the press was. Slower than a quarter of a turn a second nobody sees it move, and it is a press like any other. */
    const caught = c.running && Math.abs(c.v * TURNS) > 0.25;
    el.current = e.currentTarget;
    stop();
    /* what it lies in, and not the record: that is down under the finger now, and comes back up the moment it turns */
    const box = (e.currentTarget.parentElement ?? e.currentTarget).getBoundingClientRect();
    Object.assign(c, { id: e.pointerId, cx: box.left + box.width / 2, cy: box.top + box.width / 2, half: box.width / 2, x: e.clientX, y: e.clientY, t: e.timeStamp, v: 0, turning: false, spent: caught });
    say.current.onGrab?.({ x: e.clientX, y: e.clientY });
  };
  const end = () => { s.current.id = -1; s.current.turning = false; stop(); };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const c = s.current;
    if (e.pointerId !== c.id) return;
    /* a mouse that was let go of somewhere else has let go */
    if (!e.buttons) { end(); say.current.onLet?.(0); return; }
    const a = (Math.atan2(e.clientY - c.cy, e.clientX - c.cx) * 180) / Math.PI;
    if (!c.turning) {
      if (Math.hypot(e.clientX - c.x, e.clientY - c.y) < slack) return;
      c.turning = true;
      c.last = a;
      c.t = e.timeStamp;
      e.currentTarget.setAttribute("data-turning", "");
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const he = say.current.him ? say.current.him() : e.currentTarget.closest(".rc")?.querySelector<HTMLElement>("[data-demos]");
      if (he) { eyes.current = follow(he); eyes.current.to(e.clientX, e.clientY); }
      return;
    }
    let d = a - c.last;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    /* near the middle a finger has no purchase: a millimetre there is half a turn */
    d *= Math.min(1, Math.hypot(e.clientX - c.cx, e.clientY - c.cy) / (c.half * 0.55)) ** 2;
    c.v = c.v * 0.6 + (d / Math.max(1, e.timeStamp - c.t)) * 0.4;
    c.last = a;
    c.t = e.timeStamp;
    c.deg += d;
    paint({ x: e.clientX, y: e.clientY });
  };
  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    const c = s.current;
    if (e.pointerId !== c.id) return;
    const turned = c.turning;
    /* held still before it was let go: it stays where it was put */
    const v = turned && e.timeStamp - c.t < 80 ? Math.max(-3.2, Math.min(3.2, c.v)) : 0;
    c.id = -1;
    c.turning = false;
    if (turned) c.spent = true;
    if (v) { free(); runOn(v); } else stop();
    say.current.onLet?.(v * TURNS);
  };
  /** The finger is for something else now, until it lifts: it turns nothing, and its click is not a press (use-hold.ts). */
  const give = useCallback(() => { const c = s.current; c.id = -1; c.turning = false; c.spent = true; }, []);
  /** The click that ends a turn, or stopped one, is not a press, however late a slow phone delivers it. A keyboard's click never is one. */
  const turned = (e: MouseEvent) => { const was = s.current.spent; s.current.spent = false; return was && e.detail > 0; };
  /** Turned by what is sounding and not by a finger. While a finger has it, it is the finger's. */
  const put = useCallback((deg: number, on: HTMLElement | null = el.current) => {
    const c = s.current;
    if (c.turning || c.running) return;
    if (on) el.current = on;
    c.deg = c.told = deg;
    c.notch = Math.round(deg / NOTCH);
    spin(el.current, deg);
  }, []);
  return { bind: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp }, turned, give, put };
}
