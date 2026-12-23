"use client";

/**
 * The record. Every recording is one groove on it, and the whole of it is the
 * key: it goes down when you press it and pops back up, like everything else
 * you press here, and it is the biggest thing in the app you can.
 *
 * Demos leans on the far edge with the microphone, and the microphone is the
 * top of the needle's arm: a voice goes in up there and comes out as a groove.
 *
 * Nothing on it is decoration (lib/record.ts). A groove breaks where they
 * paused, a white mark is an um, its colour is the skill it was for. So the
 * record gets fuller by talking and cleaner by getting better at it.
 */

import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { Demos, type DemosHandle, type DemosPose } from "@/components/demos/Demos";
import { still } from "@/components/press/parts";
import { PER_RECORD, PIVOT, R, REACH, TILT, bars, lay, line, marks, polar, swing, type Flat, type Groove, type Hue } from "@/lib/record";
import { useTurn } from "./use-turn";
import "./record.css";

const css = (o: Record<string, string | number>) => o as CSSProperties;
const VIEW = "0 0 400 400";

/** The first is black. Every one after it is pressed in a colour of its own, so there is something to turn over for. */
const PRESSED: readonly [vinyl: string, ghost: string][] = [["#2a2523", "#403937"], ["#18294f", "#2b3f6c"], ["#143a30", "#265446"], ["#3a1d4a", "#533265"], ["#4a1826", "#682c3c"], ["#0f3b4c", "#235567"], ["#2c2a5c", "#444179"], ["#40301a", "#5b482d"]];

/** a ring wide enough to read is drawn as bars, and a settled one as a thread */
const READABLE = 5;
/** The vinyl and every groove before the newest. Only the skill they are on is bright; the others step back, and all five light up when the record is full. */
const Vinyl = memo(function Vinyl({ grooves, n, now }: { grooves: readonly Groove[]; /** how many are on it, the newest included */ n: number; now?: Hue }) {
  const { at: places, next } = lay(n);
  const clear = lay(PER_RECORD).at.map((p) => p.r).filter((r) => !n || r < next + 3);
  return (
    <svg className="rc-layer" viewBox={VIEW} aria-hidden="true" fill="none" strokeLinecap="butt">
      <circle cx="200" cy="200" r={R.vinyl} fill="var(--vinyl)" />
      {clear.map((r) => <circle key={r} cx="200" cy="200" r={r} stroke="var(--ghost)" strokeWidth="0.7" />)}
      {grooves.map((g, i) => {
        const { r, wide } = places[i];
        const { at } = swing(r);
        const tone = `var(--cut-${g.hue}${!now || g.hue === now ? "" : "-lo"})`;
        if (wide > READABLE) {
          const b = bars(g, r, wide, at);
          const fat = Math.min(b.fat, 1.4 + wide * 0.24);
          return <g key={i} strokeLinecap="round" strokeWidth={fat}><path d={b.quiet} stroke={tone} strokeWidth={Math.min(b.dot, fat)} /><path d={b.talk} stroke={tone} /><path d={b.ums} stroke="#fff" /></g>;
        }
        return (
          <g key={i} strokeWidth={wide}>
            <path d={line(g, r, at)} stroke={tone} />
            <path d={marks(g, r, at)} stroke="#fff" strokeWidth={Math.max(2.6, wide)} strokeLinecap="round" />
          </g>
        );
      })}
    </svg>
  );
});

const wedge = (a: number, b: number, inner: number, outer: number) => {
  const [[x1, y1], [x2, y2], [x3, y3], [x4, y4]] = [polar(outer, a), polar(outer, b), polar(inner, b), polar(inner, a)];
  return `M${x1} ${y1}A${outer} ${outer} 0 0 1 ${x2} ${y2}L${x3} ${y3}A${inner} ${inner} 0 0 0 ${x4} ${y4}Z`;
};
const LIGHT = wedge(-150, -124, R.label, R.vinyl) + wedge(30, 56, R.label, R.vinyl);
const [G1, G2] = [polar(194, -164), polar(194, -114)];

/** The microphone, its arm, and the needle at the other end of it. */
function Arm({ r, hue, up }: { r: number; hue: string; up: boolean }) {
  const L = REACH;
  return (
    <svg className="rc-arm" viewBox={`0 0 400 ${400 * TILT}`} aria-hidden="true" data-up={up ? "" : undefined}>
      <g className="rc-swing" style={css({ transformOrigin: `${PIVOT[0]}px ${PIVOT[1]}px`, transform: `rotate(${swing(r).turn}deg)` })}>
        <g transform={`translate(${PIVOT[0]} ${PIVOT[1]})`} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={`M-6 0H${L * 0.74}L${L - 34} -8`} stroke="var(--arm)" strokeWidth="8" />
          <path d={`M-6 2.5H${L * 0.74}L${L - 33} -5.5`} stroke="var(--arm-lo)" strokeWidth="3" />
          <g transform={`translate(${L} 0) rotate(15)`}>
            <path d="M-42 -6Q-42 -10 -38 -10H-10Q-3 -10 -1 -3V3Q-3 10 -10 10H-38Q-42 10 -42 6Z" fill="var(--arm)" />
            <path d="M-42 4H-1Q-3 10 -10 10H-38Q-42 10 -42 6Z" fill="var(--arm-lo)" />
            <circle cx="-9" cy="-0.5" r="5.6" fill={hue} />
          </g>
          {/* the microphone, the one he holds everywhere else */}
          <path d="M-32 -8.5H-6V8.5H-32Z" fill="#3B4653" />
          <rect x="-66" y="-17" width="36" height="34" rx="17" fill="#8894A3" />
          <path d="M-57 11.5C-44 15.5 -37 11 -33 4V9A8 8 0 0 1 -41 17H-49A17 17 0 0 1 -57 11.5Z" fill="#6D7988" opacity=".55" />
          <path d="M-54 -15.5V15.5M-44 -16.5V16.5" stroke="#6D7988" strokeWidth="3.4" strokeLinecap="butt" />
          <rect x="-36" y="-19.5" width="9" height="39" rx="4.5" fill="#FFC53D" />
        </g>
      </g>
      {/* his paw, round it */}
      <g transform={`translate(${PIVOT[0]} ${PIVOT[1]})`}><ellipse cx="1" cy="1.5" rx="11.5" ry="10.5" fill="var(--demos-dark-lo, #561A10)" /><ellipse rx="11" ry="10" fill="var(--demos-dark, #6E2518)" /></g>
      {/* and the other one, over the edge */}
      <g transform="translate(231 5) rotate(-8)"><ellipse cx="0.8" cy="1.8" rx="14" ry="11.5" fill="var(--demos-dark-lo, #561A10)" /><ellipse rx="13.5" ry="11" fill="var(--demos-dark, #6E2518)" /><path d="M-4.6 4.5V9.4M4 4.8V9.6" stroke="var(--demos-dark-lo, #561A10)" strokeWidth="2.4" strokeLinecap="round" fill="none" /></g>
    </svg>
  );
}

/** Gold all over, with only enough line on it to be a record. */
const Leaf = ({ r = 189 }: { r?: number }) => (
  <>
    <circle cx="200" cy="200" r={r} fill="#FFC21A" />
    <g fill="none" stroke="#EFAF08" strokeWidth="2.4">{[170, 150, 130, 110, 90].map((x) => <circle key={x} cx="200" cy="200" r={x} />)}</g>
    <path d={wedge(-152, -120, 58, r) + wedge(28, 60, 58, r) + wedge(-112, -104, 58, r) + wedge(68, 76, 58, r)} fill="#FFE07A" />
  </>
);
/** A record that went gold, on the shelf or looking out from behind the one that is on. */
export const Gold = ({ children }: { children?: ReactNode }) => (
  <svg viewBox="0 0 400 400" aria-hidden="true" style={{ display: "block", width: "100%", height: "auto" }}>
    <circle cx="200" cy="200" r="197" fill="#E9A400" />
    <Leaf />
    <circle cx="200" cy="200" r="66" fill="#f5600a" />{children}
  </svg>
);

/** They pile up behind the one that is on: an edge for every one there is, as far as there is room to count them. */
const Pile = ({ gold }: { gold: number }) => (
  <>
    {Array.from({ length: Math.min(8, gold) - 1 }, (_, i) => Math.min(8, gold) - 1 - i).map((k) => <i key={k} style={css({ "--k": k })} />)}
    <Gold />
  </>
);

/** once the line has been seen: it comes down and curls up, the record brings it round to the needle, and it is on */
const HOLD_MS = 440;
const BEND_MS = 760;
const TURN_MS = 860;

export interface DiscProps {
  /** the grooves on this record, the oldest first */
  grooves: readonly Groove[];
  /** records that went gold before this one, and so which one this is */
  gold?: number;
  /** play the newest one arriving */
  cutting?: boolean;
  /** where its line is before it goes on the record */
  from?: RefObject<HTMLElement | null>;
  /** the instant it is on */
  onCut?: () => void;
  onPress?: () => void;
  onGold?: () => void;
  /** what is on the label */
  children: ReactNode;
  label: string;
  pose?: DemosPose;
  /** false where he is already on the screen, saying something */
  him?: boolean;
  /** it is still down from the last recording, and comes up ready for the next */
  rise?: boolean;
  /** a full one in all its colours, for the picture of what it was before it went gold */
  plain?: boolean;
}

export function Disc({ grooves, gold = 0, cutting = false, from, onCut, onPress, onGold, children, label, pose = "hello", him = true, rise = false, plain = false }: DiscProps) {
  const n = grooves.length;
  const last = n - 1;
  const top = grooves[last];
  const hue = `var(--cut-${top?.hue ?? "pink"})`;
  const full = n === PER_RECORD;
  const { at: places, next } = useMemo(() => lay(n), [n]);
  /* nothing on it yet: no groove, and the needle waits where the first will go */
  const { r, wide } = places[last] ?? { r: next, wide: 0 };
  const { at } = swing(r);
  /** a line, a line on the vinyl, going round, or on */
  const [phase, setPhase] = useState<"flat" | "curl" | "turn" | "on">(cutting && !still() ? "flat" : "on");
  const settled = useMemo(() => grooves.slice(0, -1), [grooves]);
  const done = useRef(onCut);
  done.current = onCut;
  const demos = useRef<DemosHandle>(null);
  const talk = useRef<SVGPathElement>(null);
  const ums = useRef<SVGPathElement>(null);
  const quiet = useRef<SVGPathElement>(null);
  const face = useRef<HTMLSpanElement>(null);
  const born = useRef(0);
  useLayoutEffect(() => { born.current = performance.now(); }, []);

  useLayoutEffect(() => {
    const el = face.current;
    if (!top || !el) return;
    /* Where the line starts, on the record's own grid. The phone may be drawn smaller than it is laid out (on the plan's page), so both are measured the same way. */
    const me = el.getBoundingClientRect();
    const there = from?.current?.getBoundingClientRect();
    const u = me.width / 400 || 1;
    const px = me.width / (el.offsetWidth || 1) / u;
    const flat: Flat = { long: there ? there.width / u : 380, tall: 74 * px, lift: there ? (me.top + me.height / 2 - there.top - there.height / 2) / (u * TILT) - r : 0, dot: 5 * px };
    const draw = (p: number) => {
      const b = bars(top, r, wide, at, p, flat);
      talk.current?.setAttribute("d", b.talk);
      ums.current?.setAttribute("d", b.ums);
      quiet.current?.setAttribute("d", b.quiet);
      for (const path of [talk, ums]) path.current?.setAttribute("stroke-width", b.fat.toFixed(2));
      quiet.current?.setAttribute("stroke-width", b.dot.toFixed(2));
    };
    if (!cutting || still()) { draw(1); if (cutting) done.current?.(); return; }
    let raf = 0;
    let part: "flat" | "curl" | "turn" = "flat";
    const t0 = performance.now() + HOLD_MS;
    const step = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - t0) / BEND_MS));
      draw(p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
      const q = Math.min(1, Math.max(0, (t - t0 - BEND_MS * 0.9) / TURN_MS));
      const now = q > 0 ? "turn" : p > 0.5 ? "curl" : "flat";
      if (now !== part) { part = now; setPhase(now); }
      /* it comes down right where his head is, so he gets out of its way, and comes back up with his headphones on */
      el.closest(".rc")?.toggleAttribute("data-duck", p > 0.2 && p < 0.86);
      /* the seam is at the foot until the record brings it round to the needle, the right way up */
      el.style.setProperty("--spin", `${90 - at + (270 + at) * (q < 0.5 ? 2 * q * q : 1 - (-2 * q + 2) ** 2 / 2)}deg`);
      if (q < 1) raf = requestAnimationFrame(step);
      else { el.style.removeProperty("--spin"); setPhase("on"); done.current?.(); }
    };
    draw(0);
    el.style.setProperty("--spin", `${90 - at}deg`);
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [top, r, wide, at, cutting, from]);
  /* he keeps time while it goes round */
  useEffect(() => {
    if (phase !== "turn") return;
    const ids = [180, 560].map((ms) => window.setTimeout(() => demos.current?.beat("nod"), ms));
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [phase]);

  const [up, setUp] = useState(!rise || still());
  useEffect(() => { if (up) return; const id = window.setTimeout(() => { setUp(true); }, 320); return () => window.clearTimeout(id); }, [up]);

  const [vinyl, ghost] = PRESSED[gold % PRESSED.length];
  const turn = useTurn();
  const gilt = full && !plain && phase === "on";
  const inside = (
    <>
      <span ref={face} className="rc-face">
        {gilt && !cutting ? null : <span className="rc-spin"><Vinyl grooves={settled} n={n} now={full && phase === "on" ? undefined : top?.hue} /></span>}
        <svg className="rc-layer" viewBox={VIEW} aria-hidden="true"><path d={LIGHT} fill="#fff" opacity="0.085" /><path d={`M${G1.join(" ")}A194 194 0 0 1 ${G2.join(" ")}`} fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="3.4" strokeLinecap="round" /></svg>
        {full || cutting ? null : <svg className="rc-layer rc-next" viewBox={VIEW} aria-hidden="true"><circle cx="200" cy="200" r={next} fill="none" stroke="var(--go)" strokeWidth="3.8" strokeLinecap="round" strokeDasharray={`0.01 ${((2 * Math.PI * next) / Math.round(next / 2.6)).toFixed(3)}`} /></svg>}
        {phase === "on" && cutting ? <i className="rc-shock" style={css({ "--r": r / 200 })} aria-hidden="true" /> : null}
        {top && !(gilt && !cutting) ? (
          <span className="rc-spin rc-new" data-on={phase === "on" && cutting ? "" : undefined} style={css({ "--hue": hue })}>
            <svg className="rc-layer" viewBox={VIEW} aria-hidden="true" fill="none" strokeLinecap="round"><path ref={quiet} className="rc-talk" strokeWidth="3.4" /><path ref={talk} className="rc-talk" strokeWidth="4.8" /><path ref={ums} className="rc-ums" strokeWidth="4.8" /></svg>
          </span>
        ) : null}
        {gilt ? <svg className="rc-layer rc-leaf" data-in={cutting ? "" : undefined} viewBox={VIEW} aria-hidden="true"><Leaf r={R.vinyl} /></svg> : null}
        <span className="rc-paper" />
      </span>
      <span className="rc-label">{phase === "on" ? children : null}</span>
    </>
  );
  return (
    <div className="rc" data-phase={phase} data-cutting={cutting ? "" : undefined} style={css({ "--vinyl": vinyl, "--ghost": ghost })}>
      {!gold ? null : onGold ? <button type="button" className="rc-gold" data-press="" aria-label={`${gold} gold ${gold === 1 ? "record" : "records"}`} onClick={onGold}><Pile gold={gold} /></button> : <span className="rc-gold"><Pile gold={gold} /></span>}
      {him ? <div className="rc-him"><Demos ref={demos} pose={phase === "turn" || phase === "curl" ? "listen" : cutting && phase === "on" ? "celebrate" : pose} days={-1} size="100%" /></div> : null}
      {onPress ? (
        <button type="button" className="rc-disc" data-press="" data-low={up ? undefined : ""} data-ready={rise && up ? "" : undefined} aria-label={label} {...turn.bind} onClick={(e) => { if (!turn.turned(e) && performance.now() - born.current > 350) onPress(); }}>{inside}</button>
      ) : (
        <div className="rc-disc" role="img" aria-label={label} data-still="">{inside}</div>
      )}
      {him ? <Arm r={cutting ? r : full ? R.label + 6 : next} hue={cutting ? hue : full ? hue : "var(--go)"} up={phase === "flat" || phase === "curl"} /> : null}
    </div>
  );
}
