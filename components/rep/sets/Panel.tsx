"use client";

/**
 * Interview: the table is the ledge, and three of them sit at the other side of it. Two are
 * only a shape against the window, with two pale marks for eyes, and nobody can say what they
 * think. Between them, in all his colours, is him.
 *
 * On the wall is a clock with one hand, whose whole turn is the longest a round runs, and the
 * last third of its face is green. That is all there is to say about when to finish.
 */

import { useRef } from "react";
import { Demos } from "@/components/demos/Demos";
import { LEANS } from "@/components/demos/rig";
import { faceDown, GREEN_S, handAt, NEARLY_S, panelIn, TURN_S } from "@/lib/game-sets";
import { useTimed } from "./moves";
import type { Placed } from ".";

const DARK = "#262d40", RIM = "#3b4560", PALE = "#cfe0ef";

export function Panel({ set, w, h }: Placed) {
  const p = panelIn(w, h, set.seen);
  const live = set.state === "live", green = live && set.seconds >= GREEN_S;
  /* they look at whoever comes in, then at their papers, and then one after the other they look up */
  const she = !live && set.state === "ready" ? "you" : set.cutIn ? "him" : green ? "you" : "paper";
  const he = !live && set.state === "ready" ? "you" : set.cutIn ? "him" : live && set.seconds >= NEARLY_S ? "clock" : "paper";
  const hand = useRef<HTMLDivElement>(null);
  useTimed(hand, (s) => `rotate(${handAt(s)}deg)`, set, `${w} ${h}`);
  /* a question that is kept back is a card in front of him until they begin; the level can be changed on this very page */
  const kept = faceDown(set.game, set.level);
  const { x, y, r } = p.clock, k = p.size;
  const his = { width: p.him, left: p.cx - p.him * (208 / 420), bottom: -p.him * ((450 - LEANS.edge) / 420) } as const;
  return (
    <div className="panel" data-green={green ? "" : undefined}>
      <svg className="panel-draws" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">{p.pane.w ? <Window {...p.pane} /> : null}</svg>
      <div className="panel-clock" data-lands="clock" style={{ left: x - r, top: y - r, width: r * 2, height: r * 2 }}>
        <Face />
        <div ref={hand} className="panel-hand"><svg viewBox="-50 -50 100 100" aria-hidden="true"><path d="M0 9V-29" stroke="#22283a" strokeWidth="7" strokeLinecap="round" /></svg></div>
        <svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="6" fill="#22283a" /></svg>
      </div>
      {p.people ? (
        <svg className="panel-draws" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          {/* their own picture is where she sits, while the camera is on */}
          <g data-lands="bun" transform={`translate(${62 * k} ${h}) scale(${k})`}>{set.seen ? null : <Bun looks={she} />}</g>
          <g data-lands="broad" transform={`translate(${w - 60 * k} ${h}) scale(${k})`}><Broad looks={he} /></g>
        </svg>
      ) : null}
      <span className="panel-him" data-him="" style={his}><Demos pose={set.state === "ready" || set.cutIn ? "attable" : "attablelistens"} talking={set.talking} level={set.voice} size="100%" /></span>
      {kept ? <span className="panel-card" data-turned={set.state === "ready" ? undefined : ""} style={{ left: p.cx, width: Math.max(44, p.him * 0.32) }}><CardBack /><CardFace /></span> : null}
    </div>
  );
}

const CardBack = () => (
  <svg viewBox="0 0 60 42" aria-hidden="true">
    <path d="M6 0H54Q60 0 60 6V36Q60 42 54 42H6Q0 42 0 36V6Q0 0 6 0Z" fill="#1c49c4" /><path d="M6 0H54Q60 0 60 6V32Q60 38 54 38H6Q0 38 0 32V6Q0 0 6 0Z" fill="#2b66ff" />
    <rect x="4.500" y="4.500" width="51" height="29" rx="3" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.750" />
    <path d="M25.500 15.500Q25.500 11 30 11 34.500 11 34.500 14.800 34.500 17.300 31.800 18.600 30 19.500 30 21.500" fill="none" stroke="#fff" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" /><circle cx="30" cy="26.800" r="2.200" fill="#fff" />
  </svg>
);
const CardFace = () => (
  <svg viewBox="0 0 60 42" aria-hidden="true">
    <rect width="60" height="42" rx="6" fill="#dfe8f1" /><path d="M6 0H54Q60 0 60 6V33Q60 39 54 39H6Q0 39 0 33V6Q0 0 6 0Z" fill="#fff" />
    <path d="M11 14H47M11 25H35" stroke="#b9c6d8" strokeWidth="4" strokeLinecap="round" />
  </svg>
);

/** Four panes with the day in them, and the sill. */
function Window({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const f = 8, bar = 8, pw = (w - f * 2 - bar) / 2, a = (h - f * 2 - bar) * 0.45, b = h - f * 2 - bar - a;
  return (
    <g data-lands="window" transform={`translate(${x} ${y})`}>
      <path d={`M0 5Q0 0 5 0H${w - 5}Q${w} 0 ${w} 5V${h}H0Z`} fill="#333c4f" />
      {[[f, f, a], [f + pw + bar, f, a], [f, f + a + bar, b], [f + pw + bar, f + a + bar, b]].map(([px, py, ph]) => <path key={`${px} ${py}`} d={`M${px} ${py}h${pw}v${ph}h${-pw}Z`} fill={PALE} />)}
      {/* the light in two of them, the one way */}
      <path d={`M${f + pw * 0.42} ${f}h${pw * 0.26}L${f + pw * 0.3} ${f + a}h${-pw * 0.26}Z`} fill="#e6f0f8" /><path d={`M${f + pw + bar + pw * 0.62} ${f + a + bar}h${pw * 0.2}L${f + pw + bar + pw * 0.36} ${f + a + bar + b}h${-pw * 0.2}Z`} fill="#e6f0f8" />
      <path d={`M-6 ${h - 2}H${w + 6}V${h + 5}Q${w + 6} ${h + 8} ${w + 3} ${h + 8}H-3Q-6 ${h + 8}-6 ${h + 5}Z`} fill="#2a3244" /><path d={`M-4 ${h - 0.5}H${w + 4}`} stroke="#4a5670" strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

/** One turn is a minute and a half, and the last third of it is where to finish. */
function Face() {
  const a = (GREEN_S / TURN_S) * 2 * Math.PI - Math.PI / 2, R = 40;
  return (
    <svg viewBox="-50 -50 100 100" aria-hidden="true">
      <circle r="50" fill="#22283a" /><path d="M-31-35A47 47 0 0 1-4-46.600" fill="none" stroke="#4a5670" strokeWidth="3" strokeLinecap="round" />
      <circle r="42" fill="#fff" />
      <path className="panel-green" d={`M0 0L${(Math.cos(a) * 42).toFixed(2)} ${(Math.sin(a) * 42).toFixed(2)}A42 42 0 0 1 0-42Z`} fill="var(--good)" />
      <g stroke="#22283a" strokeLinecap="round">{Array.from({ length: 9 }, (_, i) => <path key={i} transform={`rotate(${i * 40})`} d={`M0 ${-R + 2}v${i % 3 ? 3 : 7}`} strokeWidth={i % 3 ? 3 : 4.5} />)}</g>
    </svg>
  );
}

type Looks = "you" | "paper" | "clock" | "him";
/** The one with the bun. Two short strokes, and that is all anybody gets. */
const Bun = ({ looks }: { looks: Looks }) => (
  <>
    <path d="M-76 8C-76-44-58-66-28-74-14-78 14-78 28-74 58-66 74-44 74 8Z" fill={DARK} />
    <path d="M-72-14C-70-46-54-62-27-70" fill="none" stroke={RIM} strokeWidth="4" strokeLinecap="round" />
    <g className="panel-head" data-looks={looks} style={{ transformOrigin: "0px -92px" }}>
      <path d="M-11-104H11V-70H-11Z" fill={DARK} />
      <circle cx="3" cy="-179" r="17" fill={DARK} /><path d="M-10-187A15 15 0 0 1 3-194" fill="none" stroke={RIM} strokeWidth="3.500" strokeLinecap="round" /><path d="M-15-170L21-187" stroke={RIM} strokeWidth="3.500" strokeLinecap="round" />
      <path d="M0-166C23-166 35-148 34-124 33-101 18-86 0-86-18-86-33-101-34-124-35-148-23-166 0-166Z" fill={DARK} />
      <path d="M-30-133C-29-151-19-161-5-163" fill="none" stroke={RIM} strokeWidth="4" strokeLinecap="round" />
      <g className="panel-eyes"><path d="M-21-124h13M8-124h13" stroke={PALE} strokeWidth="5" strokeLinecap="round" /></g>
    </g>
    {/* the neck of her jumper */}
    <path d="M-17-79Q0-68 17-79V-70Q0-58-17-70Z" fill={RIM} />
    <path d="M-30-3H34L30-9H-26Z" fill="#dfe8f1" />
  </>
);
/** And the broad one in round glasses, who has not moved since they came in. */
const Broad = ({ looks }: { looks: Looks }) => (
  <>
    <path d="M-86 8C-86-42-70-70-34-76H34C70-70 88-42 88 8Z" fill={DARK} />
    <path d="M-82-16C-80-46-64-66-35-71" fill="none" stroke={RIM} strokeWidth="4" strokeLinecap="round" />
    <g className="panel-head" data-looks={looks} style={{ transformOrigin: "0px -84px" }}>
      <path d="M-17-100H17V-70H-17Z" fill={DARK} />
      <path d="M0-160C24-160 37-147 37-126V-110C37-90 22-78 0-78-22-78-37-90-37-110V-126C-37-147-24-160 0-160Z" fill={DARK} />
      <path d="M-35-123Q-46-124-45-112-44-102-35-104ZM35-123Q46-124 45-112 44-102 35-104Z" fill={DARK} stroke={DARK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M-33-130C-31-146-22-154-7-156" fill="none" stroke={RIM} strokeWidth="4" strokeLinecap="round" />
      <g className="panel-eyes" fill="none" stroke={PALE} strokeWidth="4.500"><circle cx="-14.500" cy="-119" r="10" /><circle cx="14.500" cy="-119" r="10" /><path d="M-4.500-120Q0-123 4.500-120" strokeLinecap="round" /></g>
    </g>
    {/* a collar, and a tie that is done right up */}
    <path d="M-20-82L0-66 20-82 26-72 9-52 0-62-9-52-26-72Z" fill={RIM} /><path d="M-5.500-60H5.500L4-51 8-14 0-5-8-14-4-51Z" fill={RIM} />
    <path d="M-36-3H26L22-9H-32Z" fill="#dfe8f1" />
  </>
);
