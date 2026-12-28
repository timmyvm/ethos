"use client";

/**
 * What each of the five skills is, as a picture: the line, and him on it. It plays once as it
 * opens, in under three seconds, and stays as it ends, which says the same thing by itself
 * (and is all there is of it with less motion asked for).
 *
 *   fillers   a line with three ums sticking out of it. He knocks each one off, and has the last of them in his paw
 *   pause     a line with a quiet in it, and he is asleep in the quiet for all of its 1.4 seconds
 *   repairs   a line that begins and stops, begins and stops, and then goes all the way under his feet
 *   pace      the same line at two widths. Squeezed, he runs along it; let out, he walks
 *   range     bars all one height, and no two alike once he has been along them
 *
 * It is as wide as what it is in, 361 at the most, no more than 240 tall, and stands on the foot
 * of it. He is alive in it, and answers like anywhere else.
 *
 *   <SkillScene skill="fillers" />
 *   himIn("fillers", w, h)      where he is standing when it is over, for whoever has him go on from there
 */

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { still } from "@/components/press/still";
import type { TraitId } from "@/content/traits";
import { Demos, type DemosHandle, type DemosPose } from "./Demos";

const W = 361;
const H = 240;
/** where the middle of the line is, and where his feet are on top of it */
const LINE = 204;
const ON = 188;

export function SkillScene({ skill }: { skill: TraitId }) {
  const box = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(1);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const look = () => { if (el.clientWidth) setK(Math.min(1, el.clientWidth / W, el.clientHeight / H)); };
    look();
    const watch = new ResizeObserver(look);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const Scene = SCENES[skill];
  return <div ref={box} className="scene" data-scene={skill} aria-hidden="true"><div style={{ transform: `translateX(-50%) scale(${k})` }}><Scene /></div></div>;
}

/** Where he ends: the middle of him, the ground under his feet, and how big he is all the way through. */
const ENDS: Record<TraitId, { x: number; y: number; size: number; pose: DemosPose }> = {
  fillers: { x: 223, y: ON, size: 152, pose: "hello" },
  pause: { x: 204, y: LINE - 7, size: 150, pose: "asleep" },
  repairs: { x: 288, y: ON - 6, size: 148, pose: "pleased" },
  pace: { x: 291, y: ON, size: 148, pose: "pleased" },
  range: { x: 301, y: 149, size: 120, pose: "pleased" },
};
/** The middle of him and his feet, as shares of his width (rig.ts: a box 420 wide from -8, his middle at 200 and his feet at 430). */
const MID = 0.495, FEET = 430 / 420;

/** In a room `w` wide and `h` tall: the left and the top of his picture and its width, as he stands when it is over. */
export function himIn(skill: TraitId, w: number, h: number): { x: number; y: number; size: number; pose: DemosPose } {
  const k = Math.min(1, w / W, h / H), { x, y, size, pose } = ENDS[skill];
  return { x: w / 2 + (x - W / 2 - size * MID) * k, y: h + (y - H - size * FEET) * k, size: size * k, pose };
}

/** Which moment it is: how many of these have gone by since it opened. With less motion asked for all of them have, before it is seen: the server cannot know that it is, so it is never the first thing drawn. */
function useMoment(at: readonly number[]): number {
  const [n, setN] = useState(0);
  useLayoutEffect(() => {
    if (still()) { setN(at.length); return; }
    const ids = at.map((ms, i) => window.setTimeout(() => setN(i + 1), ms));
    return () => ids.forEach((id) => window.clearTimeout(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one list, written down where it is used
  }, []);
  return n;
}

/** A bar of the line, or a dot while its height is nought: where the middle of it is, how tall, and what colour. `late` is how long after the last one it changes. */
interface Bar { x: number; y?: number; h: number; w?: number; hue?: string; late?: number; stands?: boolean; flung?: "away" | "caught" }
const Bars = ({ of }: { of: readonly Bar[] }) => (
  <>
    {of.map(({ x, y = LINE, h, w = 8, hue = "var(--voice)", late = 0, stands = false, flung }, i) => (
      <i key={i} data-flung={flung} style={{ width: w, height: Math.max(w, h), background: h ? hue : "var(--off)", transform: `translate(${x - w / 2}px, ${stands ? y - Math.max(w, h) : y - Math.max(w, h) / 2}px)`, transitionDelay: `${late}ms`, "--x": `${x - w / 2}px`, "--y": `${y - h / 2}px` } as CSSProperties} />
    ))}
  </>
);
/** how loud each place of a line is: never the same twice, and nobody's recording */
const loud = (i: number, most: number) => most * (0.42 + 0.34 * Math.abs(Math.sin(i * 1.7 + 0.4)) + 0.24 * Math.abs(Math.sin(i * 0.63 + 1)));

/** Him on it: his feet at `at`, and when that changes he hops there. `ms` and `high` are how he hops: short and low is running. */
function Him({ at, size, pose, ms = 300, high = 26, him, children }: { at: readonly [number, number]; size: number; pose: DemosPose; ms?: number; high?: number; him?: RefObject<DemosHandle | null>; children?: ReactNode }) {
  const moves = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const was = useRef(at);
  const [x, y] = at;
  const place = (px: number, py: number) => `translate(${px - size * MID}px, ${py - size * FEET}px)`;
  useLayoutEffect(() => {
    const [fx, fy] = was.current;
    was.current = [x, y];
    if ((fx === x && fy === y) || still()) return;
    const steps = 8;
    const path = Array.from({ length: steps + 1 }, (_, i) => { const t = i / steps; return { transform: place(fx + (x - fx) * t, fy + (y - fy) * t - high * 4 * t * (1 - t)) }; });
    moves.current?.animate(path, { duration: ms, easing: "linear" });
    body.current?.animate([{ transform: "scale(1.05, 0.94)" }, { transform: "scale(0.97, 1.04)", offset: 0.35 }, { transform: "none", offset: 0.85 }, { transform: "scale(1.07, 0.92)" }, { transform: "none" }], { duration: ms + 90, easing: "ease-out" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the rest is how he gets there
  }, [x, y]);
  return <div ref={moves} className="scene-him" style={{ transform: place(x, y) }}><div ref={body} style={{ transformOrigin: "50% 95.5%" }}><Demos ref={him} pose={pose} size={size} />{children}</div></div>;
}

/* ---------------------------------------------------------------- fillers */

const N = 22;
const across = (i: number) => 12 + i * 16.05;
const UMS = [7, 12, 17];
function Fillers() {
  /* the line, then to each um and at it, and the last one he keeps */
  const n = useMoment([30, 560, 900, 1210, 1550, 1860]);
  const gone = Math.max(0, Math.floor(n / 2));
  const at = Math.min(2, Math.max(0, Math.floor((n - 1) / 2)));
  const him = useRef<HTMLDivElement>(null);
  /* a paw round, and it is off */
  useEffect(() => {
    if (!gone || still()) return;
    him.current?.querySelector(".d-arm-r")?.animate([{ transform: "rotate(-18deg)" }, { transform: "rotate(56deg)", offset: 0.35 }, { transform: "none" }], { duration: 330, easing: "ease-out" });
  }, [gone]);
  return (
    <div ref={him}>
      <Bars of={Array.from({ length: N }, (_, i) => ({ x: across(i), h: n > 0 && !UMS.includes(i) ? loud(i, 46) : 0, late: i * 12 }))} />
      {UMS.map((i, um) => <Bars key={i} of={[{ x: across(i), y: 172, h: 112, w: 10, hue: "var(--pink)", flung: um >= gone ? undefined : um < 2 ? "away" : "caught" }]} />)}
      <Him at={[at < 2 ? across(UMS[at]) - 62 : ENDS.fillers.x, ON]} size={ENDS.fillers.size} pose="hello" ms={310} high={34} />
    </div>
  );
}

/* ---------------------------------------------------------------- pausing */

const QUIET = 1.4;
function Pausing() {
  /* the line, as far as it goes; he drops into the quiet; it is timed; and on it goes */
  const n = useMoment([30, 330, 640, 640 + QUIET * 1000 + 130]);
  const clock = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (n > 3 && clock.current) clock.current.textContent = `${QUIET.toFixed(1)}s`;
    if (n !== 3 || still()) return;
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const s = Math.min(QUIET, Math.max(0, (t - t0) / 1000));
      if (clock.current) clock.current.textContent = `${s.toFixed(1)}s`;
      if (s < QUIET) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [n]);
  const [from, to] = [8, 16];
  return (
    <>
      <b className="scene-quiet" style={{ left: across(from) - 13, top: LINE - 9, width: across(to) - across(from) + 26 }} />
      <Bars of={Array.from({ length: N }, (_, i) => (i >= from && i <= to ? { x: across(i), y: LINE + 6, h: 8, hue: "var(--dot-blue)" } : { x: across(i), y: LINE - 2, h: (i < from && n > 0) || n > 3 ? loud(i, 74) : 0, late: (i < from ? i : i - to) * 22 }))} />
      {n > 1 ? <div className="scene-drops"><Him at={[ENDS.pause.x, ENDS.pause.y]} size={ENDS.pause.size} pose="asleep" /></div> : null}
      <span className="scene-chip" data-in={n > 2 ? "" : undefined} style={{ left: across(12), top: 38 }}><span ref={clock}>{`${QUIET.toFixed(1)}s`}</span></span>
    </>
  );
}

/* --------------------------------------------------------------- restarts */

const TRIES = [5, 9] as const;
function Restarts() {
  const n = useMoment([200, 900, 1750, 2500]);
  const him = useRef<DemosHandle>(null);
  const page = useRef<HTMLDivElement>(null);
  /* his eyes go along with whichever of them is going */
  useEffect(() => {
    if (still() || n === 0 || n > 3) { him.current?.look(null); return; }
    const row = page.current?.querySelectorAll<HTMLElement>(".scene-row")[n - 1];
    const many = n === 3 ? N : TRIES[n - 1];
    const bars = row ? [...row.children].slice(0, many) : [];
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const b = bars[Math.min(many - 1, Math.floor((t - t0) / 40))]?.getBoundingClientRect();
      if (b) him.current?.look(b.left, b.top + b.height / 2);
      if (t - t0 < many * 40) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [n]);
  const row = (y: number, on: boolean, many: number, tall: number, hue: string, places: number) => <div className="scene-row"><Bars of={Array.from({ length: places }, (_, i) => ({ x: across(i), y, h: on && i < many ? loud(i + many, tall) : 0, hue, late: on ? i * 40 : 0 }))} /></div>;
  return (
    <div ref={page}>
      {row(36, n > 0, TRIES[0], 40, "var(--dot-amber)", 13)}
      {row(98, n > 1, TRIES[1], 40, "var(--dot-amber)", 13)}
      {row(LINE, n > 2, N, 60, "var(--voice)", N)}
      <Him him={him} at={[ENDS.repairs.x, n > 3 ? ENDS.repairs.y : LINE - 3]} size={ENDS.repairs.size} pose={n > 3 ? "pleased" : "neutral"} high={30} ms={300} />
    </div>
  );
}

/* ------------------------------------------------------------------- pace */

/** the line with no room in it, and where it is kept once there is some */
const tight = (i: number) => 10 + i * 6.7;
const KEPT = 82;
function Pace() {
  /* seven quick little steps along it; it is let out under him, and what it was goes up out of his way; three slow ones */
  const RUN = 7;
  const n = useMoment([220, 318, 416, 514, 612, 710, 808, 980, 1420, 1880, 2340]);
  const out = n > RUN;
  const at = out ? ENDS.pace.x - (RUN + 4 - n) * 45 : 56 + n * 13;
  return (
    <>
      <Bars of={Array.from({ length: N }, (_, i) => ({ x: tight(i), y: out ? KEPT : LINE, h: loud(i, 46), w: 4.4, hue: "var(--dot-teal)" }))} />
      <Bars of={Array.from({ length: N }, (_, i) => ({ x: (out ? across : tight)(i), h: loud(i, 46), w: out ? 8 : 4.4, hue: "var(--dot-teal)" }))} />
      <Him at={[at, ON]} size={ENDS.pace.size} pose={out ? (n > RUN + 3 ? "pleased" : "neutral") : "focused"} ms={out ? 420 : 92} high={out ? 18 : 8} />
    </>
  );
}

/* ---------------------------------------------------------------- variety */

const TALL = [58, 98, 44, 80, 108, 52, 36, 88, 68];
const EVEN = 72;
const FOOT = H - 6;
function Variety() {
  /* he stands on the second of them; from there each goes to where he sends it as he comes down on it */
  const n = useMoment([380, 660, 900, 1140, 1380, 1620, 1860]);
  const at = Math.max(1, n);
  const x = (i: number) => 18 + i * 40.43;
  return (
    <>
      <Bars of={TALL.map((h, i) => ({ x: x(i), y: FOOT, h: n > 0 && (i <= n || n > 6) ? h : EVEN, w: 28, hue: "var(--dot-violet)", stands: true, late: i === at ? 0 : 60 }))} />
      <Him at={[x(at), FOOT - (n === 0 ? EVEN : TALL[at]) + 3]} size={ENDS.range.size} pose={n > 6 ? "pleased" : "neutral"} ms={215} high={22} />
    </>
  );
}

const SCENES: Record<TraitId, () => ReactNode> = { fillers: Fillers, pause: Pausing, repairs: Restarts, pace: Pace, range: Variety };
