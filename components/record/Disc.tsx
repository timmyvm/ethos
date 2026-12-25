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
import { NEW_MS, still } from "@/components/press/still";
import { TapTick } from "@/components/ui/TapTick";
import { PER_RECORD, PIVOT, R, REACH, bars, lay, line, marks, n1, polar, ringDots, swing, type Flat, type Groove, type Hue } from "@/lib/record";
import { spin, useTurn } from "./use-turn";
import "./record.css";

const css = (o: Record<string, string | number>) => o as CSSProperties;
const VIEW = "0 0 400 400";

/** The first is black. Every one after it is pressed in a colour of its own, so there is something to turn over for. */
export const PRESSED: readonly [vinyl: string, ghost: string][] = [["#2a2523", "#403937"], ["#18294f", "#2b3f6c"], ["#12352c", "#244f42"], ["#3a1d4a", "#533265"], ["#4a1826", "#682c3c"], ["#0d3341", "#214d5e"], ["#2c2a5c", "#444179"], ["#3c2d18", "#57452b"]];

/** a ring wide enough to read is drawn as bars, and a settled one as a thread. A thread is one solid stroke, so it has to be a thin one: any wider and an old ring would shout over the newest. */
const READABLE = 2.4;
/** The first so many grooves of a record that has `n` on it. `tone` gives the colour of one, `um` of the marks. */
function Grooves({ grooves, n, tone, um = "#fff" }: { grooves: readonly Groove[]; n: number; tone: (g: Groove) => string; um?: string }) {
  const { at: places } = lay(n);
  return (
    <>
      {grooves.map((g, i) => {
        const { r, wide } = places[i];
        const { at } = swing(r);
        if (wide > READABLE) {
          const b = bars(g, r, wide, at);
          const fat = Math.min(b.fat, 1.4 + wide * 0.24);
          return <g key={i} strokeLinecap="round" strokeWidth={fat}><path d={b.quiet} stroke={tone(g)} strokeWidth={Math.min(b.dot, fat)} /><path d={b.talk} stroke={tone(g)} /><path d={b.ums} stroke={um} /></g>;
        }
        return <g key={i}><path d={line(g, r, at)} stroke={tone(g)} strokeWidth={wide} /><path d={marks(g, r, at)} stroke={um} strokeWidth="1.9" /></g>;
      })}
    </>
  );
}

const wedge = (a: number, b: number, inner: number, outer: number) => {
  const [[x1, y1], [x2, y2], [x3, y3], [x4, y4]] = [polar(outer, a), polar(outer, b), polar(inner, b), polar(inner, a)].map((p) => p.map(n1));
  return `M${x1} ${y1}A${outer} ${outer} 0 0 1 ${x2} ${y2}L${x3} ${y3}A${inner} ${inner} 0 0 0 ${x4} ${y4}Z`;
};
const arc = (r: number, a: number, b: number) => { const [[x1, y1], [x2, y2]] = [polar(r, a), polar(r, b)].map((p) => p.map(n1)); return `M${x1} ${y1}A${r} ${r} 0 0 1 ${x2} ${y2}`; };
/** what light does on vinyl: it falls across it from both sides of the middle */
const LIGHT = wedge(-68, -46, R.label, R.vinyl) + wedge(112, 134, R.label, R.vinyl);

/** The vinyl and every groove before the newest. The skill they are on is at its brightest; all five are once the record is full. */
const Vinyl = memo(function Vinyl({ grooves, n, now }: { grooves: readonly Groove[]; /** how many are on it, the newest included */ n: number; now?: Hue }) {
  const { next } = lay(n);
  const clear = lay(PER_RECORD).at.map((p) => p.r).filter((r) => !n || r < next + 3);
  return (
    <svg className="rc-layer" viewBox={VIEW} aria-hidden="true" fill="none" strokeLinecap="butt">
      <circle cx="200" cy="200" r={R.vinyl} fill="var(--vinyl)" />
      {clear.map((r) => <circle key={r} cx="200" cy="200" r={r} stroke="var(--ghost)" strokeWidth="0.7" />)}
      <Grooves grooves={grooves} n={n} tone={(g) => `var(--cut-${g.hue}${!now || g.hue === now ? "" : "-lo"})`} />
    </svg>
  );
});

/** The same record in gold: every groove, every break and every um of theirs, so no two are alike. */
const Leaf = memo(function Leaf({ grooves, r = 189 }: { grooves: readonly Groove[]; r?: number }) {
  return (
    <>
      <circle cx="200" cy="200" r={r} fill="#FFC21A" />
      <g fill="none" strokeLinecap="butt"><Grooves grooves={grooves} n={grooves.length} tone={() => "#E8A100"} um="#FFF4CC" /></g>
    </>
  );
});
/** what light does on gold */
const Shine = ({ r = 189 }: { r?: number }) => <path d={arc(r - 9, 196, 252) + arc(r - 9, 262, 268)} fill="none" stroke="#FFF3C2" strokeWidth="6" strokeLinecap="round" />;
/** A record that went gold, on the shelf or looking out from behind the one that is on. */
export const Gold = ({ grooves, children }: { grooves: readonly Groove[]; children?: ReactNode }) => (
  <svg viewBox="0 0 400 400" aria-hidden="true" style={{ display: "block", width: "100%", height: "auto" }}>
    <circle cx="200" cy="200" r="198" fill="#DD9600" />
    <Leaf grooves={grooves} />
    <Shine />
    <circle cx="200" cy="200" r="60" fill="var(--paper)" />{children}
  </svg>
);

/** The microphone, its arm, and the needle at the other end of it. */
function Arm({ r, hue, up }: { r: number; hue: string; up: boolean }) {
  const L = REACH;
  return (
    <svg className="rc-arm" viewBox={VIEW} aria-hidden="true" data-up={up ? "" : undefined}>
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
          <clipPath id="rc-ball"><rect x="-66" y="-17" width="36" height="34" rx="17" /></clipPath>
          <g clipPath="url(#rc-ball)"><path d="M-70 7Q-48 14 -28 5V20H-70Z" fill="#6D7988" opacity=".55" /><path d="M-54 -18V18M-44 -18V18" stroke="#6D7988" strokeWidth="3.4" strokeLinecap="butt" /></g>
          <rect x="-36" y="-19.5" width="9" height="39" rx="4.5" fill="#FFC53D" />
        </g>
      </g>
      {/* his paw, round it */}
      <g className="rc-paw" transform={`translate(${PIVOT[0]} ${PIVOT[1]})`}><ellipse cx="1" cy="1.5" rx="11.5" ry="10.5" fill="var(--demos-dark-lo, #561A10)" /><ellipse rx="11" ry="10" fill="var(--demos-dark, #6E2518)" /></g>
      {/* and the other one, over the edge */}
      <g className="rc-paw" transform="translate(216 3) rotate(-6)"><ellipse cx="0.8" cy="1.8" rx="14" ry="11.5" fill="var(--demos-dark-lo, #561A10)" /><ellipse rx="13.5" ry="11" fill="var(--demos-dark, #6E2518)" /><path d="M-4.6 4.5V9.4M4 4.8V9.6" stroke="var(--demos-dark-lo, #561A10)" strokeWidth="2.4" strokeLinecap="round" fill="none" /></g>
    </svg>
  );
}

/** They stand fanned out behind the one that is on, an edge for every one there is, as far as there is room to count them. */
const FAN = 7;
const Pile = ({ gold }: { gold: readonly (readonly Groove[])[] }) => (
  <>
    {Array.from({ length: Math.min(FAN, gold.length) - 1 }, (_, i) => Math.min(FAN, gold.length) - 1 - i).map((k) => <i key={k} style={css({ "--k": k })} />)}
    <Gold grooves={gold[gold.length - 1]} />
  </>
);

/** once the line has been seen: it comes down and curls up, the record brings it round to the needle, and it is on */
const HOLD_MS = 440;
const BEND_MS = 760;
const TURN_MS = 860;

const NONE: readonly (readonly Groove[])[] = [];

interface DiscProps {
  /** the grooves on this record, the oldest first */
  grooves: readonly Groove[];
  /** the records that went gold before this one, the oldest first, and so which one this is */
  gold?: readonly (readonly Groove[])[];
  /** play the newest one arriving */
  cutting?: boolean;
  /** it has arrived, and nothing is made of it: no line coming down, no turn, no gold, and he only stands there */
  hush?: boolean;
  /** where its line is before it goes on the record */
  from?: RefObject<HTMLElement | null>;
  /** the instant it is on, and whether they tapped to get there */
  onCut?: (hurried: boolean) => void;
  onPress?: () => void;
  onGold?: () => void;
  /** what is on the label */
  children: ReactNode;
  label: string;
  pose?: DemosPose;
  /** false where he is already on the screen, saying something */
  him?: boolean;
  /** it is still down from the last recording, and comes up ready for the next this many ms after it is here */
  rise?: number;
  /** it was going round until they came in, and comes to rest */
  settle?: boolean;
  /** a full one in all its colours, for the picture of what it was before it went gold */
  plain?: boolean;
  /** pressed, and the next page is on its way: it stays down */
  going?: boolean;
  /** what is on it is still being read: it is there, grey and down, and comes up once it is known */
  reading?: boolean;
  /** what is on it could not be read: it is still the key, with nothing said about what is on it */
  unread?: boolean;
}

export function Disc({ grooves, gold = NONE, cutting = false, hush = false, from, onCut, onPress, onGold, children, label, pose = "hello", him = true, rise = 0, settle = false, plain = false, going = false, reading = false, unread = false }: DiscProps) {
  const n = grooves.length;
  const last = n - 1;
  const top = grooves[last];
  const hue = `var(--cut-${top?.hue ?? "pink"})`;
  const full = n === PER_RECORD;
  const { at: places, next } = useMemo(() => lay(n), [n]);
  /* nothing on it yet: no groove, and the needle waits where the first will go */
  const { r, wide } = places[last] ?? { r: next, wide: 0 };
  const { at } = swing(r);
  const plays = cutting && !hush;
  /** a line, a line on the vinyl, going round, or on */
  const [phase, setPhase] = useState<"flat" | "curl" | "turn" | "on">(plays && !still() ? "flat" : "on");
  const settled = useMemo(() => grooves.slice(0, -1), [grooves]);
  const done = useRef(onCut);
  done.current = onCut;
  const demos = useRef<DemosHandle>(null);
  const talk = useRef<SVGPathElement>(null);
  const ums = useRef<SVGPathElement>(null);
  const quiet = useRef<SVGPathElement>(null);
  const face = useRef<HTMLSpanElement>(null);
  const born = useRef(0);
  const told = useRef(false);
  useLayoutEffect(() => { born.current = performance.now(); }, []);

  useLayoutEffect(() => {
    const el = face.current;
    if (!top || !el) return;
    /* Where the line starts, on the record's own grid. The phone may be drawn smaller than it is laid out (on the plan's page), so both are measured the same way. */
    const me = el.getBoundingClientRect();
    const there = from?.current?.getBoundingClientRect();
    const u = me.width / 400 || 1;
    const px = me.width / (el.offsetWidth || 1) / u;
    const flat: Flat = { long: there ? there.width / u : 380, tall: 74 * px, lift: there ? (me.top + me.height / 2 - there.top - there.height / 2) / u - r : 0, dot: 5 * px };
    const draw = (p: number) => {
      const b = bars(top, r, wide, at, p, flat);
      talk.current?.setAttribute("d", b.talk);
      ums.current?.setAttribute("d", b.ums);
      quiet.current?.setAttribute("d", b.quiet);
      for (const path of [talk, ums]) path.current?.setAttribute("stroke-width", b.fat.toFixed(2));
      quiet.current?.setAttribute("stroke-width", b.dot.toFixed(2));
    };
    if (!plays || still()) { draw(1); if (cutting && !told.current) { told.current = true; done.current?.(false); } return; }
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
      spin(el, 90 - at + (270 + at) * (q < 0.5 ? 2 * q * q : 1 - (-2 * q + 2) ** 2 / 2));
      if (q < 1) raf = requestAnimationFrame(step);
      else land(false);
    };
    const land = (hurried: boolean) => {
      cancelAnimationFrame(raf);
      document.removeEventListener("pointerdown", skip, true);
      draw(1);
      el.closest(".rc")?.removeAttribute("data-duck");
      spin(el, null);
      setPhase("on");
      told.current = true;
      done.current?.(hurried);
    };
    /* the second half of the double tap that brought them here is not somebody hurrying it */
    const skip = () => { if (performance.now() - born.current > NEW_MS) land(true); };
    document.addEventListener("pointerdown", skip, true);
    draw(0);
    spin(el, 90 - at);
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); document.removeEventListener("pointerdown", skip, true); };
  }, [top, r, wide, at, cutting, plays, from]);
  /* he keeps time while it goes round */
  useEffect(() => {
    if (phase !== "turn") return;
    const ids = [180, 560].map((ms) => window.setTimeout(() => demos.current?.beat("nod"), ms));
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [phase]);

  /* it comes up once, higher than when it is only let go, and after that it is a key like any other */
  const [up, setUp] = useState<boolean | "now">(!(rise || reading) || still());
  useEffect(() => { if (up === true || reading) return; const id = window.setTimeout(() => setUp(up ? true : "now"), up ? 220 : rise || 60); return () => window.clearTimeout(id); }, [up, reading, rise]);

  const [vinyl, ghost] = PRESSED[gold.length % PRESSED.length];
  const turn = useTurn();
  const gilt = full && !plain && !hush && phase === "on";
  const shelved = gold.length + (gilt ? 1 : 0);
  const inside = (
    <>
      <span ref={face} className="rc-face" data-settle={settle ? "" : undefined}>
        {gilt && !cutting ? null : <span className="rc-spin"><Vinyl grooves={settled} n={n} now={full && phase === "on" ? undefined : top?.hue} /></span>}
        <svg className="rc-layer" viewBox={VIEW} aria-hidden="true"><path d={LIGHT} fill="#fff" opacity="0.075" /></svg>
        {full || cutting || reading || unread ? null : <svg className="rc-layer rc-next" viewBox={VIEW} aria-hidden="true"><circle cx="200" cy="200" r={next} fill="none" stroke="var(--go)" strokeWidth="3.8" strokeLinecap="round" strokeDasharray={`0.01 ${((2 * Math.PI * next) / ringDots(next)).toFixed(3)}`} /></svg>}
        {phase === "on" && plays ? <i className="rc-shock" style={css({ "--r": r / 200 })} aria-hidden="true" /> : null}
        {top && !(gilt && !cutting) ? (
          <span className="rc-spin rc-new" data-on={phase === "on" && plays ? "" : undefined} style={css({ "--hue": hue })}>
            <svg className="rc-layer" viewBox={VIEW} aria-hidden="true" fill="none" strokeLinecap="round"><path ref={quiet} className="rc-talk" strokeWidth="3.4" /><path ref={talk} className="rc-talk" strokeWidth="4.8" /><path ref={ums} className="rc-ums" strokeWidth="4.8" /></svg>
          </span>
        ) : null}
        {gilt ? <span className="rc-leaf" data-in={cutting ? "" : undefined}><span className="rc-spin"><svg className="rc-layer" viewBox={VIEW} aria-hidden="true"><Leaf grooves={grooves} r={R.vinyl} /></svg></span><svg className="rc-layer" viewBox={VIEW} aria-hidden="true"><Shine r={R.vinyl} /></svg></span> : null}
        <span className="rc-paper" />
      </span>
      <span className="rc-label">{phase === "on" ? children : null}</span>
    </>
  );
  return (
    <div className="rc" data-at={Math.round(at)} data-phase={phase} data-cutting={cutting ? "" : undefined} data-reading={reading ? "" : undefined} style={css({ "--vinyl": vinyl, "--ghost": ghost })}>
      {!gold.length ? null : onGold ? <button type="button" className="rc-gold" data-press="" aria-label={`${shelved} gold ${shelved === 1 ? "record" : "records"}`} onClick={onGold}><Pile gold={gold} /></button> : <span className="rc-gold"><Pile gold={gold} /></span>}
      {him && !reading ? <div className="rc-him"><Demos ref={demos} pose={hush ? "neutral" : phase === "turn" || phase === "curl" ? "listen" : cutting && phase === "on" ? "celebrate" : pose} days={-1} size="100%" /></div> : null}
      {/* his forearm, coming up from behind the record to the microphone */}
      {him && !reading ? <svg className="rc-arm" viewBox={VIEW} aria-hidden="true" fill="none" strokeLinecap="round"><path d={`M331 96Q346 70 ${PIVOT[0]} ${PIVOT[1] + 4}`} stroke="var(--demos-dark-lo, #561A10)" strokeWidth="18" /><path d={`M329 95Q344 69 ${PIVOT[0] - 1.5} ${PIVOT[1] + 4}`} stroke="var(--demos-dark, #6E2518)" strokeWidth="15" /></svg> : null}
      {onPress ? (
        /* a finger that goes across it is turning it, and never going to the next tab (components/TabSwipe.tsx) */
        <button type="button" className="rc-disc" data-press="" data-no-swipe="" data-low={up && !going && !reading ? undefined : ""} data-ready={up === "now" ? "" : undefined} aria-label={label} aria-disabled={reading || undefined} aria-busy={going || reading || undefined} {...turn.bind} onClick={(e) => { if (!turn.turned(e) && !going && !reading && performance.now() - born.current > NEW_MS) onPress(); }}>
          {inside}
          {going || reading ? null : <TapTick moment="primary" />}
        </button>
      ) : (
        <div className="rc-disc" role="img" aria-label={label} data-still="">{inside}</div>
      )}
      {him && !reading ? <Arm r={cutting ? r : Math.max(next, R.label + 11)} hue={cutting ? hue : "var(--go)"} up={phase === "flat" || phase === "curl"} /> : null}
    </div>
  );
}
