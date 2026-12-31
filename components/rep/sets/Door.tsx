"use client";

/**
 * Interrupted: a door, and he is behind it.
 *
 * Before they begin it is ajar and he looks round it at them. They press Talk and it is shut,
 * and from then on there is a strip of light under it with his two feet in it, which now and
 * then walk to the other end. So they talk to a door that is going to open, and wait for it.
 * When he cuts in the handle is down and the door open in one go, and all of him is in it.
 *
 * It swings in on its hinge, on our right, as a door does: its far edge gets shorter as it
 * goes from us. The phone turns one flat drawing for that, so nothing is painted again.
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { Demos } from "@/components/demos/Demos";
import { BARGES, PEEKS } from "@/components/demos/rig";
import { still } from "@/components/press/still";
import { liteGraphics } from "@/lib/graphics";
import { doorIn, FRAME, pastThem, UNDER } from "@/lib/game-sets";
import { clock } from "@/lib/rep-screen";
import { useGoing } from "./moves";
import type { Placed } from ".";

/** where a thing is across his drawing, in parts of how wide he is, and where his feet are in it (components/demos/rig.ts) */
const across = (x: number) => (x + 8) / 420;
const FEET = 20 / 420;
const WAY = { light: "#f7c98b", floor: "#e2a765", lit: "#fbdcae" } as const;
const LEAF = { base: "#2f6b61", panel: "#285b53", light: "#3c8073", dark: "#234f48" } as const;

export function Door({ set, w, h }: Placed) {
  const d = doorIn(w, h, set.free);
  const out = useGoing(set.cutIn, 240);
  const peeks = useGoing(set.state === "ready" ? "ready" : null, 200);
  const look = set.cutIn ? "open" : set.state === "ready" ? "ajar" : "shut";
  const box = { left: d.x, width: d.w, height: d.h } as const;
  return (
    <div className="door" data-along="" data-door={look} data-out={out ? "" : undefined} style={{ "--ajar": `${-d.ajar}deg`, "--far": `${d.far}px`, "--eye": `${w / 2 - d.x}px` } as CSSProperties}>
      {/* the light that falls out of it, across the wall and as far as there is any */}
      <svg className="door-beam" width={d.x + d.w} height={d.h} viewBox={`0 0 ${d.x + d.w} ${d.h}`} aria-hidden="true"><path d={`M${d.x + d.w} 0H${d.x}V${d.h * 0.16}L${-0.06 * w} ${d.h}H${d.x + d.w}Z`} fill={WAY.light} /></svg>
      <svg className="door-frame" data-lands="door" style={{ left: d.x - FRAME, width: d.w + FRAME * 2, height: d.h + FRAME }} viewBox={`0 0 ${d.w + FRAME * 2} ${d.h + FRAME}`} aria-hidden="true">
        <path d={`M0 ${d.h + FRAME}V7Q0 0 7 0H${d.w + FRAME * 2 - 7}Q${d.w + FRAME * 2} 0 ${d.w + FRAME * 2} 7V${d.h + FRAME}Z`} fill="#114038" />
        <path d={`M3 ${d.h + FRAME}V8Q3 3 8 3H${d.w + FRAME * 2 - 10}`} fill="none" stroke="#1f6f62" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      {/* the room he is in, with a light on: its far wall, and its floor from there to the step */}
      <div className="door-way" style={box}>
        <svg viewBox={`0 0 ${d.w} ${d.h}`} aria-hidden="true">
          <path d={`M0 0H${d.w}V${d.h}H0Z`} fill={WAY.light} />
          <path d={`M0 ${d.h - (d.rise + UNDER) * 1.7}H${d.w}V${d.h}H0Z`} fill={WAY.floor} />
          <path d={`M0 0H${d.w * 0.3}L0 ${d.h * 0.5}Z`} fill={WAY.lit} />
        </svg>
      </div>
      {/* He has his paw on its edge: he is cut off by that and by the side of the opening, and his fingers are over it. Once they press he is behind it. */}
      {peeks ? (
        <span className="door-peeks" data-goes={set.state === "ready" ? undefined : ""} style={{ left: d.x, width: d.gap, height: d.h }}>
          <span data-him={set.state === "ready" ? "" : undefined} style={{ width: d.behind, left: d.gap - d.behind * across(PEEKS.edge), bottom: d.rise + UNDER + 2 - d.behind * FEET }}><Demos pose="roundthedoor" size="100%" /></span>
        </span>
      ) : null}
      <div className="door-hangs" style={box}><Leaf w={d.w} h={d.h} /></div>
      <div className="door-under" style={{ left: d.x, width: d.w, height: UNDER }}><Feet w={d.w} walks={look === "shut" && !set.held} /></div>
      <p className="set-figure door-clock" data-away={set.state !== "live" || set.cutIn ? "" : undefined} style={set.seen ? { ...pastThem(h), fontSize: pastThem(h).size } : { fontSize: d.clock }}>{clock(set.seconds)}</p>
      {out ? (
        <span key={out} className="door-barges" data-him={set.cutIn ? "" : undefined} data-goes={set.cutIn ? undefined : ""} style={{ width: d.out, left: d.x + d.w + FRAME * 0.5 - d.out * across(BARGES.x), bottom: -d.out * FEET, transformOrigin: `${across(BARGES.x) * 100}% 95%` }}>
          <Demos pose="bargesin" talking={set.talking} size="100%" />
        </span>
      ) : null}
      {/* shut: where he is stood behind it, which is where he walks out from */}
      {look === "shut" ? <span className="door-stood" data-him="" style={{ left: d.x + d.w / 2 - d.behind / 2, width: d.behind, height: d.behind * (450 / 420), bottom: -d.behind * FEET }} /> : null}
    </div>
  );
}

/** The door itself: two panels let into it, and a handle that goes down. */
function Leaf({ w, h }: { w: number; h: number }) {
  const tall = h - UNDER, by = Math.round(w * 0.15), top = by * 0.95, gap = by * 0.82, split = tall * 0.42;
  const panel = (y: number, high: number) => (
    <g key={y}>
      <rect x={by} y={y} width={w - by * 2} height={high} rx="3" fill={LEAF.panel} />
      {/* let in, so the light is on its lower edge and its top is in the shade */}
      <path d={`M${by + 2} ${y + 2}H${w - by - 2}`} stroke={LEAF.dark} strokeWidth="4" /><path d={`M${by + 1.5} ${y + high - 1.5}H${w - by - 1.5}V${y + 4}`} fill="none" stroke={LEAF.light} strokeWidth="3" strokeLinejoin="round" />
    </g>
  );
  const k = Math.max(0.72, w / 140), x = by * 0.62, y = tall * 0.55;
  return (
    <svg className="door-leaf" viewBox={`0 0 ${w} ${tall}`} width={w} height={tall} aria-hidden="true">
      <path d={`M0 0H${w}V${tall}H0Z`} fill={LEAF.base} />
      <path d={`M1.500 0V${tall}`} stroke={LEAF.light} strokeWidth="3" />
      {panel(top, split - top - gap / 2)}{panel(split + gap / 2, tall - split - gap / 2 - top * 1.25)}
      <g transform={`translate(${x} ${y}) scale(${k})`}>
        <g className="door-handle">
          <path d="M-3-4.500H27Q31.500-4.500 31.500 0 31.500 4.500 27 4.500H-3Z" fill="#ffc53d" /><path d="M0 1.500H31.300Q30.500 4.500 27 4.500H0Z" fill="#e09e00" />
        </g>
        <circle r="9.500" fill="#e09e00" /><circle cx="-1" cy="-1" r="8.200" fill="#ffc53d" /><circle cx="-3" cy="-3.500" r="2.200" fill="#ffe39a" />
      </g>
    </svg>
  );
}

/** how long he takes to the other end of it, and how long he stands there: never the same twice */
const WALK_MS = 900;
const stands = () => 3000 + Math.random() * 3000;
/** What is seen of him while it is shut: two feet in the light under it. He walks, one of them and then the other. */
function Feet({ w, walks }: { w: number; walks: boolean }) {
  const el = useRef<HTMLSpanElement>(null);
  const at = useRef(0);
  const far = w * 0.42;
  useEffect(() => {
    const feet = el.current;
    if (!feet || !walks || still() || liteGraphics()) return;
    let timer = 0;
    const go = () => {
      const from = at.current, to = from ? 0 : far, steps = 4;
      at.current = to;
      /* each foot is down for one step and over the next, and what is lifted lets the light in under it */
      [...feet.children].forEach((foot, n) => {
        const first = to > from ? 1 - n : n, frames: Keyframe[] = [{ transform: `translate(${from}px, 0)`, offset: 0 }];
        let x = from;
        for (let i = 0; i < steps; i++) {
          if (i % 2 !== first) continue;
          const next = i + 2 >= steps ? to : from + ((to - from) * (i + 1)) / (steps - 1);
          frames.push({ transform: `translate(${x}px, 0)`, offset: i / steps }, { transform: `translate(${(x + next) / 2}px, -4px)`, offset: (i + 0.5) / steps }, { transform: `translate(${next}px, 0)`, offset: (i + 1) / steps });
          x = next;
        }
        frames.push({ transform: `translate(${to}px, 0)`, offset: 1 });
        foot.animate(frames, { duration: WALK_MS, easing: "linear", fill: "forwards" });
      });
      timer = window.setTimeout(go, WALK_MS + stands());
    };
    timer = window.setTimeout(go, stands() * 0.6);
    return () => window.clearTimeout(timer);
  }, [walks, far]);
  return <span ref={el} className="door-feet"><i style={{ left: w * 0.16 }} /><i style={{ left: w * 0.16 + 27 }} /></span>;
}
