"use client";

/**
 * Speed rush: an hourglass, with him in the bottom of it. The sand is the time, by volume and
 * true to the second: what is in the top is what is left. It comes down on his head, and up
 * round him, until in the last five seconds he has a look at how much more of it there is.
 *
 * A shorter round begins with less in the top, and what is not up there is down with him
 * already, as it is in any hourglass. So all three levels end at his ears.
 *
 * Where there is no room for a whole one it is cut at its neck: the bulb he is in, as tall as
 * the room, and the sand coming in from over it.
 */

import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import { Demos } from "@/components/demos/Demos";
import { useWorn, WEAR } from "@/components/demos/wear";
import { still } from "@/components/press/still";
import { bulbPath, fallen, glassIn, halfAt, heapAt, LAST_S, levelOf, pastThem, type GlassAt } from "@/lib/game-sets";
import { useTimed } from "./moves";
import type { Placed } from ".";

const SAND = { base: "#f3d9a4", shade: "#dcb876", light: "#fcebc6" } as const;
const GLASS = { base: "#33447c", edge: "#5468a9" } as const;
const WOOD = { base: "#2b66ff", shade: "#1c49c4", light: "#7da0ff" } as const;
const r1 = (n: number) => Math.round(n * 10) / 10;
/** from his feet to the tips of his ears, and to the band of his headphones, in parts of how wide he is (components/demos/rig.ts) */
const TALL = 414 / 420, BAND = 392 / 420, FEET = 20 / 420;
/** and to the top of a hat, where he has one on: the sand lies on that, and not over it */
const HATTED = 436 / 420;

export function Glass({ set, w, h }: Placed) {
  const g = useMemo(() => glassIn(w, h), [w, h]);
  const live = set.state === "live", runs = set.state !== "ready";
  const left = Math.max(0, set.cap - (live ? set.seconds : 0));
  const last = live && left <= LAST_S;
  /* everything is measured from the ledge up, and drawn from the top down */
  const floor = h - g.plate, neck = floor - g.low, top = neck - g.up;
  const shape = useMemo(() => ({ low: bulbPath(g.cx, neck, g.low, g.r, 1), up: g.up ? bulbPath(g.cx, neck, g.up, g.r, -1) : "" }), [g, neck]);
  const key = `${w} ${h} ${set.cap}`;
  const his = g.him * TALL;
  const hat = useWorn().some((id) => WEAR[id].place === "head");
  const upper = useRef<HTMLDivElement>(null), front = useRef<HTMLDivElement>(null), back = useRef<HTMLDivElement>(null);
  const heap = (s: number) => `translateY(${r1(-heapAt(fallen(set.cap, s)) * his)}px)`;
  useTimed(upper, (s) => `translateY(${r1((1 - levelOf(1 - fallen(set.cap, s))) * g.up)}px)`, set, key);
  useTimed(front, heap, set, key);
  useTimed(back, heap, set, key);
  /* the last five are felt with the eyes, because nothing may be heard */
  const num = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (last && left > 0 && !still()) num.current?.animate([{ transform: "scale(1.08)" }, { transform: "none" }], { duration: 215, easing: "ease-out" });
  }, [last, left]);
  const all = { width: w, height: h } as const;
  const past = set.seen ? pastThem(h) : null;
  return (
    <div className="glass" data-along="" data-runs={runs ? "" : undefined} data-last={last ? "" : undefined} data-out-of-time={live && left === 0 ? "" : undefined}>
      <Behind g={g} w={w} h={h} top={top} floor={floor} shape={shape} />
      {g.up ? (
        <div className="glass-in" style={{ ...all, clipPath: `path("${shape.up}")` }}>
          <div ref={upper} className="glass-sand" style={{ left: g.cx - 100, top }}>
            <svg width="200" height={g.up + 60} viewBox={`0 0 200 ${g.up + 60}`} aria-hidden="true">
              <path d={`M0 0H200V${g.up + 60}H0Z`} fill={SAND.base} /><path d={`M136 0H200V${g.up + 60}H104Z`} fill={SAND.shade} />
              {/* it goes down in the middle first */}
              <path className="glass-dip" d="M0-1H200C160-1 128 13 100 13 72 13 40-1 0-1Z" fill={GLASS.base} />
            </svg>
          </div>
        </div>
      ) : null}
      <div className="glass-in glass-low" style={{ ...all, clipPath: `path("${shape.low}")` }}>
        <div ref={back} className="glass-sand" style={{ left: g.cx - 110, top: floor }}><svg width="220" height="190" viewBox="0 0 220 190" aria-hidden="true"><path d="M0 14Q50-6 84-15 98-19 110-19 122-19 136-15 170-6 220 14V190H0Z" fill={SAND.shade} /></svg></div>
        <span className="glass-him" data-him="" style={{ width: g.him, left: g.cx - g.him * (208 / 420), top: floor - g.him * (450 / 420) + g.him * FEET }}>
          {/* up to his waist in it before they begin, his tail is under it, or only the tip of it would stick out */}
          <Demos pose={last ? "buriedlooks" : runs ? "buried" : "waiting"} days={fallen(set.cap, 0) > 0 ? -1 : undefined} level={set.voice} size="100%" />
        </span>
        <Falls x={g.cx} from={neck} to={floor - g.him * (hat ? HATTED : BAND)} off={floor - g.him * BAND} floor={floor} him={g.him} wide={hat ? 0.62 : 1} />
        <div ref={front} className="glass-sand" style={{ left: g.cx - 110, top: floor }}><svg width="220" height="190" viewBox="0 0 220 190" aria-hidden="true"><path d="M110-3Q122-3 138 2 174 10 220 24V190H100Z" fill={SAND.shade} /><path d="M0 24Q46 10 82 2 98-3 110-3 118-3 124-1.500 158 60 168 190H0Z" fill={SAND.base} /><path d="M46 14Q74 3 96 0" fill="none" stroke={SAND.light} strokeWidth="4" strokeLinecap="round" /></svg></div>
      </div>
      <Before g={g} w={w} h={h} top={top} neck={neck} floor={floor} shape={shape} />
      <div className="glass-says" style={{ ...(past ? { left: past.left, bottom: past.bottom } : null), "--num": `${past?.size ?? g.num}px`, "--unit": `${past ? 14 : g.unit}px` } as CSSProperties}>
        <p ref={num} className="set-figure">{left}</p>
        <p className="glass-unit" hidden={!!past}>{runs ? (left === 1 ? "second left" : "seconds left") : "seconds"}</p>
      </div>
    </div>
  );
}

interface Drawn { g: GlassAt; w: number; h: number; top: number; floor: number; shape: { low: string; up: string } }
/** What is behind him: the glass, and how thick it is. */
function Behind({ w, h, shape }: Drawn) {
  return (
    <svg className="glass-draws" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      {[shape.up, shape.low].filter(Boolean).map((d) => <path key={d} d={d} fill={GLASS.edge} stroke={GLASS.edge} strokeWidth="6" strokeLinejoin="round" />)}
      {[shape.up, shape.low].filter(Boolean).map((d) => <path key={`${d} in`} d={d} fill={GLASS.base} />)}
    </svg>
  );
}
/** And what is in front of him: the light on the glass, and the two plates. */
function Before({ g, w, h, top, neck, floor }: Drawn & { neck: number }) {
  const plate = (y: number) => (
    <g key={y}>
      <rect x={g.cx - g.wide / 2} y={y} width={g.wide} height={g.plate} rx={g.plate / 2} fill={WOOD.shade} />
      <path d={`M${g.cx - g.wide / 2} ${y + 7}q0-7 7-7H${g.cx + g.wide / 2 - 7}q7 0 7 7v2.500H${g.cx - g.wide / 2}Z`} fill={WOOD.base} />
      <path d={`M${g.cx - g.wide / 2 + 9} ${y + 3.5}h${g.wide * 0.34}`} stroke={WOOD.light} strokeWidth="3" strokeLinecap="round" />
    </g>
  );
  /* a stroke of light down the side of a bulb, following it: from one height to another, in parts of it from its neck */
  const light = (from: number, high: number, down: 1 | -1, a: number, b: number) => {
    const at = (t: number) => `${r1(g.cx - halfAt(t, g.r) + 12)} ${r1(from + down * high * t)}`;
    return `M${at(a)}${Array.from({ length: 16 }, (_, k) => `L${at(a + ((b - a) * (k + 1)) / 16)}`).join("")}`;
  };
  return (
    <svg className="glass-draws" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <g fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
        {g.up ? <path d={light(neck, g.up, -1, 0.84, 0.46)} /> : null}<path d={light(neck, g.low, 1, 0.36, 0.68)} /><path d={light(neck, g.low, 1, 0.8, 0.82)} />
      </g>
      {/* from the one plate to the other is all of it: the one on its tile is whole, and where there is only room for the half he is in that is another thing */}
      <g data-lands={g.up ? "glass" : undefined}>{g.up ? plate(top - g.plate) : null}{plate(floor)}</g>
    </svg>
  );
}

/** What comes down: a thread of it on to his head, a little heap there that does not go away, and a grain now and then off each side of that. */
function Falls({ x, from, to, off, floor, him, wide }: { x: number; from: number; /** where it lands */ to: number; /** and where it goes over the side of his head */ off: number; floor: number; him: number; /** how much of the usual heap there is room for */ wide: number }) {
  const k = him / 104, cap = k * wide, side = him * 0.33, high = floor - off - 12 * k;
  return (
    <div className="glass-falls" aria-hidden="true">
      <span className="glass-thread" style={{ left: x - 7, top: from - 5, height: to - from + 5 }}>
        <svg width="14" height="240" viewBox="0 0 14 240"><path d="M4.500 0H9.500V240H4.500Z" fill={SAND.base} />{Array.from({ length: 20 }, (_, i) => <circle key={i} cx={5.8 + ((i * 7) % 5) * 0.6} cy={12 * (i + 0.5)} r="1.100" fill={SAND.shade} />)}</svg>
        {/* out of the neck, which is wider than it is */}
        <svg className="glass-lip" width="14" height="12" viewBox="0 0 14 12"><path d="M1 0H13V4Q9.500 6 9.500 12H4.500Q4.500 6 1 4Z" fill={SAND.base} /></svg>
      </span>
      {[-1, 1].map((s) => (
        <span key={s} className="glass-runs" style={{ left: x + s * side - 5, top: off + 12 * k, height: high }}><svg width="10" height="240" viewBox="0 0 10 240">{Array.from({ length: 12 }, (_, i) => <circle key={i} cx={2.500 + ((i * 3 + (s > 0 ? 1 : 0)) % 4) * 1.700} cy={20 * i + ((i % 3) * 4)} r={i % 3 ? 1.500 : 2.100} fill={SAND.base} />)}</svg></span>
      ))}
      <svg className="glass-cap" style={{ left: x - 40 * cap, top: to - 11 * cap, width: 80 * cap, height: 26 * cap }} viewBox="-40 -11 80 26"><path d="M-34 12C-30 2-16-9 0-9 16-9 30 2 34 12 26 6 14 3 0 3-14 3-26 6-34 12Z" fill={SAND.base} /><path d="M6-8.300C18-6.500 30 2 34 12 28 7.500 20 5 12 3.800 14 0 11-5 6-8.300Z" fill={SAND.shade} /></svg>
    </div>
  );
}
