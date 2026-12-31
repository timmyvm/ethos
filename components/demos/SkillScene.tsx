"use client";

/**
 * What each of the five skills is, as a picture: a booth, the line right across it, and him on
 * the line. It plays once as it opens, in under three seconds, and stays as it ends, which says
 * the same thing by itself (and is all there is of it with less motion asked for).
 *
 *   fillers   a line with three ums sticking out of it. He knocks each one off, and has the last of them in his paw
 *   pause     a line with a quiet in it, and he is asleep in the quiet for all of its 1.4 seconds
 *   repairs   a line that begins and stops, begins and stops, and then goes all the way under his feet
 *   pace      the same line at two widths. Squeezed, he runs along it; let out, he walks
 *   range     bars all one height, and no two alike once he has been along them
 *
 * The booth is as big as what it is in, and he is as big as the booth lets him be: the scene comes
 * nearer until it is as tall as the booth, or until no more of the line is left at its sides than
 * what the scene is about (`SEEN`). The line is longer than that and runs off both sides, and where
 * he goes along it, it goes by under him: he stays where he can be seen. What stands on the booth
 * is in the booth's ink, and what the skill is about in its light colour, which is the one that
 * reads there. He is alive in it, and answers like anywhere else.
 *
 *   <SkillScene skill="fillers" />
 *   himIn("fillers", w, h)      where he is standing when it is over, in a booth of that size
 */

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { still } from "@/components/press/still";
import type { TraitId } from "@/content/traits";
import { Demos, type DemosHandle, type DemosPose } from "./Demos";

/** how tall it is, from over his ears to the foot of it */
const H = 240;
/** where the middle of the line is, and where his feet are on top of it */
const LINE = 204;
const ON = 188;

/** Where he ends: the middle of him, the ground under his feet, and how big he is all the way through. */
const ENDS: Record<TraitId, { x: number; y: number; size: number; pose: DemosPose }> = {
  fillers: { x: 223, y: ON, size: 152, pose: "hello" },
  pause: { x: 204, y: LINE - 7, size: 150, pose: "asleep" },
  repairs: { x: 226, y: ON - 6, size: 148, pose: "pleased" },
  pace: { x: 208, y: ON, size: 148, pose: "pleased" },
  range: { x: 301, y: 149, size: 120, pose: "pleased" },
};
/** The middle of him and his feet, as shares of his width (rig.ts: a box 420 wide from -8, his middle at 200 and his feet at 430). */
const MID = 0.495, FEET = 430 / 420;

/** The least of it, from side to side, that has to be in sight for it to say what it says. */
const SEEN: Record<TraitId, number> = { fillers: 240, pause: 244, repairs: 306, pace: 286, range: 236 };
/** What is in the middle of the booth when it is over. A line that begins (Restarts, Pace) begins at the booth's left side, however much more of it there is room for. */
const MIDDLE: Record<TraitId, (seen: number) => number> = { fillers: () => ENDS.fillers.x + 15, pause: () => ENDS.pause.x, repairs: (seen) => seen / 2, pace: (seen) => seen / 2, range: () => ENDS.range.x - 6 };

/** A booth this big: how near it is, how much of the line is seen in it, and how far off its foot it stands, where the booth is taller than the scene is. */
function fits(skill: TraitId, w: number, h: number) {
  const k = Math.min(w / SEEN[skill], h / H) || 1;
  return { k, seen: w / k, lift: Math.max(0, h - H * k) * 0.38 };
}

/** In a room `w` wide and `h` tall: the left and the top of his picture and its width, as he stands when it is over. */
export function himIn(skill: TraitId, w: number, h: number): { x: number; y: number; size: number; pose: DemosPose } {
  const { k, seen, lift } = fits(skill, w, h), { x, y, size, pose } = ENDS[skill];
  return { x: w / 2 + (x - MIDDLE[skill](seen) - size * MID) * k, y: h - lift + (y - H - size * FEET) * k, size: size * k, pose };
}

export function SkillScene({ skill }: { skill: TraitId }) {
  const box = useRef<HTMLDivElement>(null);
  const [{ w, h }, setRoom] = useState({ w: 361, h: 400 });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const look = () => { if (el.clientWidth && el.clientHeight) setRoom({ w: el.clientWidth, h: el.clientHeight }); };
    look();
    const watch = new ResizeObserver(look);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const Scene = SCENES[skill], { k, seen, lift } = fits(skill, w, h), him = himIn(skill, w, h);
  return (
    <div ref={box} className="scene booth" data-dark="" data-scene={skill} aria-hidden="true">
      {/* round the middle of him, where he ends */}
      <span className="booth-rings" style={{ "--at-x": `${him.x + him.size * MID}px`, "--at-y": `${him.y + him.size * 0.54}px`, "--r1": `${him.size * 0.62}px`, "--w2": `${him.size * 0.27}px`, "--w3": `${him.size * 0.32}px` } as CSSProperties} />
      <div style={{ bottom: lift, transform: `scale(${k})` }}><Scene seen={seen} /></div>
    </div>
  );
}

/** What of it is in sight: `mid` is in the middle of the booth. Where he goes along the line, the line goes by, and he stays where he is. */
const At = ({ mid, ms = 0, children }: { mid: number; ms?: number; children: ReactNode }) => <div className="scene-at" style={{ transform: `translateX(${-mid}px)`, transitionDuration: `${ms}ms` }}>{children}</div>;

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
/** to a tenth: the page the server sends has no more of a number than that, and the browser's has to be the same one */
const px = (n: number) => `${Math.round(n * 10) / 10}px`;
const Bars = ({ of }: { of: readonly Bar[] }) => (
  <>
    {of.map(({ x, y = LINE, h, w = 8, hue = "var(--voice)", late = 0, stands = false, flung }, i) => (
      <i key={i} data-flung={flung} style={{ width: px(w), height: px(Math.max(w, h)), background: h ? hue : "var(--unlit, var(--off))", transform: `translate(${px(x - w / 2)}, ${px(stands ? y - Math.max(w, h) : y - Math.max(w, h) / 2)})`, transitionDelay: `${late}ms`, "--x": px(x - w / 2), "--y": px(y - h / 2) } as CSSProperties} />
    ))}
  </>
);
/** how loud each place of a line is: never the same twice, and nobody's recording */
const loud = (i: number, most: number) => most * (0.42 + 0.34 * Math.abs(Math.sin(i * 1.7 + 0.4)) + 0.24 * Math.abs(Math.sin(i * 0.63 + 1)));
/** where each place of it is, and as many of them as run off both sides of the widest booth there is */
const across = (i: number) => 12 + i * 16.05;
const FROM = -10, TO = 31;
const places = (from = FROM, to = TO) => Array.from({ length: to - from + 1 }, (_, n) => from + n);

/** Him on it: his feet at `at`, and when that changes he hops there. `ms` and `high` are how he hops: short and low is running. */
function Him({ at, size, pose, ms = 300, high = 26, him, children }: { at: readonly [number, number]; size: number; pose: DemosPose; ms?: number; high?: number; him?: RefObject<DemosHandle | null>; children?: ReactNode }) {
  const moves = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const was = useRef(at);
  const [x, y] = at;
  /* the scene comes nearer than the size it is laid out at, so he is drawn twice that size and is only ever made smaller: a picture made bigger is a blurred one */
  const place = (mid: number, feet: number) => `translate(${mid - size * MID}px, ${feet - size * FEET}px) scale(0.5)`;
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
  return <div ref={moves} className="scene-him" style={{ transform: place(x, y) }}><div ref={body} style={{ transformOrigin: "50% 95.5%" }}><Demos ref={him} pose={pose} size={size * 2} />{children}</div></div>;
}

/* ---------------------------------------------------------------- fillers */

const UMS = [7, 12, 17];
function Fillers() {
  /* the line, then to each um and at it, and the last one he keeps */
  const n = useMoment([30, 560, 900, 1210, 1550, 1860]);
  const gone = Math.max(0, Math.floor(n / 2));
  const at = Math.min(2, Math.max(0, Math.floor((n - 1) / 2))), x = across(UMS[at]) - 62;
  const him = useRef<HTMLDivElement>(null);
  /* a paw round, and it is off */
  useEffect(() => {
    if (!gone || still()) return;
    him.current?.querySelector(".d-arm-r")?.animate([{ transform: "rotate(-18deg)" }, { transform: "rotate(56deg)", offset: 0.35 }, { transform: "none" }], { duration: 330, easing: "ease-out" });
  }, [gone]);
  return (
    <div ref={him}>
      <At mid={x + 15} ms={310}>
        <Bars of={places().map((i) => ({ x: across(i), h: n > 0 && !UMS.includes(i) ? loud(i, 46) : 0, late: (i - FROM) * 8 }))} />
        {UMS.map((i, um) => <Bars key={i} of={[{ x: across(i), y: 172, h: 112, w: 10, hue: "var(--pink-ink)", flung: um >= gone ? undefined : um < 2 ? "away" : "caught" }]} />)}
        <Him at={[x, ON]} size={ENDS.fillers.size} pose="hello" ms={310} high={34} />
      </At>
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
    <At mid={ENDS.pause.x}>
      <b className="scene-quiet" style={{ left: across(from) - 13, top: LINE - 9, width: across(to) - across(from) + 26 }} />
      <Bars of={places().map((i) => (i >= from && i <= to ? { x: across(i), y: LINE + 6, h: 8, hue: "var(--blue-ink)" } : { x: across(i), y: LINE - 2, h: (i < from && n > 0) || n > 3 ? loud(i, 74) : 0, late: i < from ? (i - FROM) * 12 : (i - to) * 22 }))} />
      {n > 1 ? <div className="scene-drops"><Him at={[ENDS.pause.x, ENDS.pause.y]} size={ENDS.pause.size} pose="asleep" /></div> : null}
      <span className="scene-chip" data-in={n > 2 ? "" : undefined} style={{ left: across(12), top: 38 }}><span ref={clock}>{`${QUIET.toFixed(1)}s`}</span></span>
    </At>
  );
}

/* --------------------------------------------------------------- restarts */

const TRIES = [5, 9] as const;
function Restarts({ seen }: Sees) {
  const n = useMoment([200, 900, 1750, 2500]);
  const him = useRef<DemosHandle>(null);
  const page = useRef<HTMLDivElement>(null);
  /* his eyes go along with whichever of them is going */
  useEffect(() => {
    if (still() || n === 0 || n > 3) { him.current?.look(null); return; }
    const row = page.current?.querySelectorAll<HTMLElement>(".scene-row")[n - 1];
    const many = n === 3 ? 22 : TRIES[n - 1];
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
  /* each of them begins at the same place, and has as far to go: it is dots from where it stopped */
  const row = (y: number, on: boolean, many: number, tall: number, hue: string) => <div className="scene-row"><Bars of={places(0).map((i) => ({ x: across(i), y, h: on && i < many ? loud(i + many, tall) : 0, hue, late: on ? i * 40 : 0 }))} /></div>;
  return (
    <div ref={page}>
      <At mid={MIDDLE.repairs(seen)}>
        {row(36, n > 0, TRIES[0], 40, "var(--amber-ink)")}
        {row(98, n > 1, TRIES[1], 40, "var(--amber-ink)")}
        {row(LINE, n > 2, TO + 1, 60, "var(--voice)")}
        <Him him={him} at={[ENDS.repairs.x, n > 3 ? ENDS.repairs.y : LINE - 3]} size={ENDS.repairs.size} pose={n > 3 ? "pleased" : "neutral"} high={30} ms={300} />
      </At>
    </div>
  );
}

/* ------------------------------------------------------------------- pace */

/** the line with no room in it, how much of a line it is, and where it is kept once there is some */
const tight = (i: number) => 12 + i * 5.9;
const N = 20;
const KEPT = 78;
function Pace({ seen }: Sees) {
  /* seven quick little steps along it; it is let out under him, and what it was goes up out of his way; three slow ones */
  const RUN = 7;
  const n = useMoment([220, 318, 416, 514, 612, 710, 808, 980, 1420, 1880, 2340]);
  const out = n > RUN;
  const at = out ? ENDS.pace.x - (RUN + 4 - n) * 36 : 62 + n * 6;
  return (
    <At mid={MIDDLE.pace(seen)}>
      <Bars of={places(8).map((i) => ({ x: across(i), h: 0 }))} />
      <Bars of={places(0, N - 1).map((i) => ({ x: tight(i), y: out ? KEPT : LINE, h: loud(i, 46), w: 4, hue: "var(--teal-ink)" }))} />
      <Bars of={places(0, N - 1).map((i) => ({ x: (out ? across : tight)(i), h: loud(i, 46), w: out ? 8 : 4, hue: "var(--teal-ink)" }))} />
      <Him at={[at, ON]} size={ENDS.pace.size} pose={out ? (n > RUN + 3 ? "pleased" : "neutral") : "focused"} ms={out ? 420 : 92} high={out ? 18 : 8} />
    </At>
  );
}

/* ---------------------------------------------------------------- variety */

/** how tall each of them ends: he goes along the second to the eighth, and the rest are there to run off the sides */
const TALL: Record<number, number> = { [-6]: 74, [-5]: 46, [-4]: 96, [-3]: 62, [-2]: 84, [-1]: 40, 0: 58, 1: 98, 2: 44, 3: 80, 4: 108, 5: 52, 6: 36, 7: 88, 8: 68, 9: 102, 10: 48, 11: 78, 12: 56 };
const EVEN = 72;
const FOOT = H - 6;
function Variety() {
  /* he stands on the second of them; from there each goes to where he sends it as he comes down on it */
  const n = useMoment([380, 660, 900, 1140, 1380, 1620, 1860]);
  const at = Math.max(1, n);
  const x = (i: number) => 18 + i * 40.43;
  return (
    <At mid={x(at) - 6} ms={215}>
      <Bars of={places(-6, 12).map((i) => ({ x: x(i), y: FOOT, h: n > 0 && (i <= n || n > 6) ? TALL[i] : EVEN, w: 28, hue: "var(--violet-ink)", stands: true, late: i === at ? 0 : 60 }))} />
      <Him at={[x(at), FOOT - (n === 0 ? EVEN : TALL[at]) + 3]} size={ENDS.range.size} pose={n > 6 ? "pleased" : "neutral"} ms={215} high={22} />
    </At>
  );
}

/** how much of the line there is room to see: what begins at the booth's left side is laid out from there */
interface Sees { seen: number }
const SCENES: Record<TraitId, (sees: Sees) => ReactNode> = { fillers: Fillers, pause: Pausing, repairs: Restarts, pace: Pace, range: Variety };
