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
 *
 * What it lies in says whether it can be pressed, and what for (`deck`). Orange is
 * today still to be spoken. White is a day that is done, and one more if they like.
 * Grey, with nothing under it, is only a picture of one.
 */

import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { Demos, type DemosHandle, type DemosPose } from "@/components/demos/Demos";
import { NEW_MS, still } from "@/components/press/still";
import { RollNumber } from "@/components/premium/RollNumber";
import { TapTick } from "@/components/ui/TapTick";
import { CARRIED } from "@/lib/entrances";
import { CUT, pressedFor } from "@/lib/groove";
import { haptic } from "@/lib/haptics";
import { PER_RECORD, PIVOT, R, REACH, bars, cutBy, lay, line, marks, n1, polar, ringDots, swing, type Flat, type Groove, type Hue } from "@/lib/record";
import { useHold } from "./use-hold";
import { spin, useTurn } from "./use-turn";
import "./record.css";

const css = (o: Record<string, string | number>) => o as CSSProperties;
const VIEW = "0 0 400 400";

/** a ring wide enough to read is drawn as bars, and a settled one as a thread. A thread is one solid stroke, so it has to be a thin one: any wider and an old ring would shout over the newest. */
const READABLE = 2.4;
/** One groove where it lies. `tone` is its colour, `um` that of the marks. `held`: a finger is on it, so it is wide enough to be told from its neighbours. */
function Ring({ g, r, wide, tone, um = "#fff", held = false }: { g: Groove; r: number; wide: number; tone: string; um?: string; held?: boolean }) {
  const { at } = swing(r);
  if (wide > READABLE) {
    const b = bars(g, r, wide, at);
    const fat = Math.min(b.fat, 1.4 + wide * 0.24);
    return <g strokeLinecap="round" strokeWidth={fat}><path d={b.quiet} stroke={tone} strokeWidth={Math.min(b.dot, fat)} /><path d={b.talk} stroke={tone} /><path d={b.ums} stroke={um} /></g>;
  }
  return <g><path d={line(g, r, at)} stroke={tone} strokeWidth={held ? 5 : wide} /><path d={marks(g, r, at, held ? 9 : undefined)} stroke={um} strokeWidth={held ? 2.6 : 1.9} /></g>;
}
/** The first so many grooves of a record that has `n` on it. */
function Grooves({ grooves, n, tone, um }: { grooves: readonly Groove[]; n: number; tone: (g: Groove) => string; um?: string }) {
  const { at: places } = lay(n);
  return <>{grooves.map((g, i) => <Ring key={i} g={g} {...places[i]} tone={tone(g)} um={um} />)}</>;
}

const arc = (r: number, a: number, b: number) => { const [[x1, y1], [x2, y2]] = [polar(r, a), polar(r, b)].map((p) => p.map(n1)); return `M${x1} ${y1}A${r} ${r} 0 0 1 ${x2} ${y2}`; };

/** The vinyl, with the threads where nobody has cut anything yet: `n` are on it, or as many as it has room for. */
const Vinyl = memo(function Vinyl({ n }: { n: number }) {
  const { next } = lay(n);
  const clear = lay(PER_RECORD).at.map((p) => p.r).filter((r) => !n || r < next + 3);
  return (
    <svg className="rc-layer" viewBox={VIEW} aria-hidden="true" fill="none">
      <circle cx="200" cy="200" r={R.vinyl} fill="var(--pressed)" />
      {clear.map((r) => <circle key={r} cx="200" cy="200" r={r} stroke="var(--uncut)" strokeWidth="0.45" />)}
    </svg>
  );
});
/** Every groove before the newest. The skill they are on is at its brightest; all five are once the record is full. */
const Cut = memo(function Cut({ grooves, n, now }: { grooves: readonly Groove[]; /** how many are on it, the newest included */ n: number; now?: Hue }) {
  return <svg className="rc-layer rc-cut" viewBox={VIEW} aria-hidden="true" fill="none" strokeLinecap="butt"><Grooves grooves={grooves} n={n} tone={(g) => `var(--cut-${g.hue}${!now || g.hue === now ? "" : "-lo"})`} /></svg>;
});
/**
 * How many there are is known, and not yet what is on them: a ring of dots for each, where its
 * groove will be. A dot is what nobody has said, and these are said, so they are the line's dots
 * at rest: they stand up as the grooves come, from the rim inwards (record.css, `rc-stands`).
 */
const Unread = memo(function Unread({ n }: { n: number }) {
  return (
    <svg className="rc-layer rc-unread" viewBox={VIEW} aria-hidden="true" fill="none" strokeLinecap="round">
      {lay(n).at.map(({ r, wide }, i) => {
        const dot = Math.min(4.2, 1.5 + wide * 0.26), round = 2 * Math.PI * r;
        return <circle key={i} cx="200" cy="200" r={r} strokeWidth={dot} strokeDasharray={`0.01 ${(round / Math.round(round / (dot * 2.7)) - 0.01).toFixed(3)}`} />;
      })}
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
/** And the other side of it: the colours it was in, on the vinyl it was pressed in. Until what is on it has been read, a ring of dots for each. */
export const Was = memo(function Was({ grooves, no, children }: { grooves: readonly Groove[] | null; /** which record of theirs it was, from nought */ no: number; children?: ReactNode }) {
  const [vinyl, ghost] = pressedFor(no * PER_RECORD);
  return (
    <svg viewBox="0 0 400 400" aria-hidden="true" fill="none" style={{ display: "block", width: "100%", height: "auto" }}>
      <circle cx="200" cy="200" r="198" fill={vinyl} />
      {grooves ? <Grooves grooves={grooves} n={grooves.length} tone={(g) => CUT[g.hue]} /> : lay(PER_RECORD).at.map(({ r }) => <circle key={r} cx="200" cy="200" r={r} stroke={ghost} strokeWidth="1.9" strokeLinecap="round" strokeDasharray="0.01 5.2" />)}
      <circle cx="200" cy="200" r="60" fill="var(--paper)" />{children}
    </svg>
  );
});

/** The microphone, its arm, and the needle at the other end of it. */
function Arm({ r, hue, up }: { r: number; hue: string; up: boolean }) {
  const L = REACH;
  return (
    <svg className="rc-arm" viewBox={VIEW} aria-hidden="true" data-up={up ? "" : undefined}>
      <g className="rc-swing" data-arm="" style={css({ transformOrigin: `${PIVOT[0]}px ${PIVOT[1]}px`, transform: `rotate(${swing(r).turn}deg)` })}>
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
      <g className="rc-paw" data-arm="" transform={`translate(${PIVOT[0]} ${PIVOT[1]})`}><ellipse cx="1" cy="1.5" rx="11.5" ry="10.5" fill="var(--demos-dark-lo, #561A10)" /><ellipse rx="11" ry="10" fill="var(--demos-dark, #6E2518)" /></g>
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

/**
 * One made a moment ago is cut as they look (`fresh`): the needle comes down, the record goes once
 * round under it, and it is on. Its label says how many there are for as long as that takes to read,
 * and turns over to what pressing it does; and then it comes up.
 */
const CUT_MS = { down: 130, round: 900, says: 700, gold: 1280, hurried: 240, over: 380, up: 170 } as const;
/** Quick off the mark, even, and braked at the end: a deck, and not a wheel somebody gave a push. */
const GETS_GOING = 0.1, BRAKES = 0.4, EVEN = 1 / (1 - (GETS_GOING + BRAKES) / 2);
const roundAt = (t: number) => (t < GETS_GOING ? (EVEN * t * t) / (2 * GETS_GOING) : t < 1 - BRAKES ? EVEN * (t - GETS_GOING / 2) : 1 - (EVEN * (1 - t) ** 2) / (2 * BRAKES));

/** How long the dots take to stand up, a ring after another, and a full record no longer than this. */
const STANDS_MS = { ring: 30, most: 720 } as const;
/** The day is lit: the orange goes round from the needle, the label turns over to it, and it comes up (record.css, `rc-lights`). The record drifts a quarter of the way round as it does, so that a hand learns that it turns. */
const LIGHTS_MS = { wait: 160, up: 700, over: 1000 } as const;
/** And a day that is done while they look at it: the label turns over to its paper side. */
const RESTS_MS = 420;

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
  /** which recording the newest one is, where it was made a moment ago and nobody has seen it go on: it is cut under the needle as they look, once, and `onCut` is the instant it is on */
  fresh?: string | null;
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
  /** He is no furniture, and behind a record he is too small to be a moment (DESIGN.md, section 6: 120 or more): so he is down behind it, his paws with him, where none of him is seen, and up only while the page says so (`up`). What happens on the record is the record's own. The microphone and the needle are its as well, and stay. */
  shy?: boolean;
  /** he has come with them from the page before, and is up for as long as that takes to see */
  up?: boolean;
  /** what it can be pressed for: today, which is still to be spoken, or one more on a day that is done */
  deck?: "lit" | "done";
  /** the day it is lit for, where this is the first they see of it: the orange comes on as they look */
  lights?: string | null;
  /** it is still down from the last recording, and comes up ready for the next this many ms after it is here */
  rise?: number;
  /** a full one in all its colours, for the picture of what it was before it went gold */
  plain?: boolean;
  /** pressed, and the next page is on its way: it stays down */
  going?: boolean;
  /** how many grooves there are on it, where nobody can say yet what is on them. Null once they are here. */
  unread?: number | null;
  /** a picture of one that can be turned all the same: the key always can */
  turns?: boolean;
  /** whose a ring is, the oldest nought, for a finger that rests on it: it is said on the label */
  whose?: (ring: number) => { when: string; what: string };
  /** him, for a page that has something for him to look at */
  he?: RefObject<DemosHandle | null>;
}

/** Nothing is over the page any more: on a fresh open the way in is (components/Splash.tsx), and what is only seen once would be over before it had lifted. */
function whenSeen(go: () => void): () => void {
  const root = document.documentElement, over = () => root.getAttribute("data-splash") === "on";
  let id = 0;
  const soon = () => { id = window.setTimeout(go, LIGHTS_MS.wait); };
  const eye = new MutationObserver(() => { if (!over()) { eye.disconnect(); soon(); } });
  if (over()) eye.observe(root, { attributes: true, attributeFilter: ["data-splash"] });
  else soon();
  return () => { eye.disconnect(); window.clearTimeout(id); };
}

export function Disc({ grooves, gold = NONE, cutting = false, hush = false, fresh = null, from, onCut, onPress, onGold, children, label, pose = "hello", him = true, shy = false, up: wanted = false, deck = "lit", lights = null, rise = 0, plain = false, going = false, unread = null, turns = false, whose, he }: DiscProps) {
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
  const all = useRef<HTMLDivElement>(null);
  const own = useRef<DemosHandle>(null);
  const demos = he ?? own;
  const talk = useRef<SVGPathElement>(null);
  const ums = useRef<SVGPathElement>(null);
  const quiet = useRef<SVGPathElement>(null);
  const bright = useRef<SVGPathElement>(null);
  const waiting = useRef<SVGPathElement>(null);
  const face = useRef<HTMLSpanElement>(null);
  const born = useRef(0);
  const told = useRef(false);
  useLayoutEffect(() => { born.current = performance.now(); }, []);
  /** the needle has it, and nothing else draws it meanwhile: a list that is read again behind it is not a new one */
  const has = useRef(false);

  useLayoutEffect(() => {
    const el = face.current;
    if (!top || !el || has.current) return;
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
  }, [phase, demos]);

  /* it comes up once, higher than when it is only let go, and after that it is a key like any other */
  const [up, setUp] = useState<boolean | "now">(!rise || still());
  /** what it is in the middle of: waiting to be seen and lit, being lit, or going out */
  const [act, setAct] = useState<"waits" | "lights" | "rests" | null>(null);
  const [drifts, setDrifts] = useState(false);
  /** the newest is being cut, is on, and the label is turning over from how many there are */
  const [cuts, setCuts] = useState<"goes" | "on" | "over" | null>(null);
  useEffect(() => {
    if (up === true || act === "waits" || act === "lights" || cuts === "goes" || cuts === "on") return;
    const id = window.setTimeout(() => {
      /* home with today on it: it comes up white, and that is felt */
      if (!up && deck === "done") haptic("detent");
      setUp(up ? true : "now");
    }, up ? 240 : cuts ? CUT_MS.up : rise || 60);
    return () => window.clearTimeout(id);
  }, [up, act, rise, deck, cuts]);

  const laid = useRef({ top, r, wide, at });
  laid.current = { top, r, wide, at };
  /** the last one that was cut like that, and whether they pressed to have it on */
  const was = useRef<string | null>(null), hurried = useRef(false);
  /* The needle goes down in the frame the page is there, and the record goes once round under it. */
  useLayoutEffect(() => {
    const el = face.current, rc = all.current;
    if (!fresh || !el || !rc || !laid.current.top || was.current === fresh) return;
    if (still()) { was.current = fresh; done.current?.(false); return; }
    has.current = true;
    setCuts("goes");
    setUp(false);
    const draw = (gone: number) => {
      const { top, r, wide, at } = laid.current, b = cutBy(top!, r, wide, at, gone);
      for (const [path, d] of [[talk, b.talk], [bright, b.bright], [ums, b.ums], [quiet, b.quiet], [waiting, b.waits]] as const) path.current?.setAttribute("d", d);
      for (const path of [talk, bright, ums]) path.current?.setAttribute("stroke-width", b.fat.toFixed(2));
      for (const path of [quiet, waiting]) path.current?.setAttribute("stroke-width", b.dot.toFixed(2));
      spin(el, 360 * (gone - 1));
    };
    draw(0);
    /* the arm, the microphone at the top of it and the paw that has hold of it. The other paw is on the edge, and stays there. */
    for (const part of rc.querySelectorAll("[data-arm]")) part.animate([{ translate: "0 -17px" }, { translate: "0 1.5px", offset: 0.7 }, { translate: "0 0" }], { id: CARRIED, duration: CUT_MS.down, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" });
    /* he comes up from behind it, once the one of him on the page before has gone: but not where he is kept down behind it */
    if (!shy || wanted) rc.querySelector(".rc-him")?.animate([{ translate: "0 84%" }, { translate: "0 84%", offset: 0.24, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" }, { translate: "0 -5%", offset: 0.72, easing: "ease-in-out" }, { translate: "0 0" }], { id: CARRIED, duration: 460 });
    haptic("detent");
    /* where the needle is, and he looks at it */
    const { left, top: high, width } = el.getBoundingClientRect(), [x, y] = polar(laid.current.r, laid.current.at);
    demos.current?.look(left + (x / 400) * width, high + (y / 400) * width);
    let raf = 0;
    const t0 = performance.now() + CUT_MS.down;
    const step = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - t0) / CUT_MS.round));
      draw(roundAt(p));
      if (p < 1) raf = requestAnimationFrame(step); else land(false);
    };
    const go = () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("pointerdown", skip, true);
      demos.current?.look(null);
      has.current = false;
    };
    const land = (tapped: boolean) => {
      go();
      draw(1);
      spin(el, null);
      was.current = fresh;
      hurried.current = tapped;
      setCuts("on");
      done.current?.(tapped);
    };
    /* a press on anything has it on at once */
    const skip = () => { if (performance.now() - born.current > NEW_MS) land(true); };
    document.addEventListener("pointerdown", skip, true);
    raf = requestAnimationFrame(step);
    return go;
    // the recording, and not the list it is in, which is read again behind it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresh, !!top]);
  /* It is on, and the label says how many for a moment, or until they press. Then it turns over, and where there is more of today to say the day is lit again as it does. */
  useEffect(() => {
    if (cuts !== "on") return;
    const over = () => { setCuts("over"); if (deck === "lit") setAct("lights"); };
    /* the last of forty five: and the gold goes round it first */
    const id = window.setTimeout(over, hurried.current ? CUT_MS.hurried : full ? CUT_MS.gold : CUT_MS.says);
    document.addEventListener("pointerdown", over, true);
    return () => { window.clearTimeout(id); document.removeEventListener("pointerdown", over, true); };
  }, [cuts, deck, full]);
  useEffect(() => {
    if (cuts !== "over") return;
    const id = window.setTimeout(() => setCuts(null), deck === "lit" ? LIGHTS_MS.over : CUT_MS.over);
    return () => window.clearTimeout(id);
  }, [cuts, deck]);
  useLayoutEffect(() => {
    if (!lights || still()) return;
    setAct("waits");
    setDrifts(true);
    setUp(false);
    return whenSeen(() => setAct("lights"));
  }, [lights]);
  useEffect(() => {
    if (act !== "lights" && act !== "rests") return;
    const ids = act === "rests" ? [window.setTimeout(() => setAct(null), RESTS_MS)] : [
      window.setTimeout(() => { setUp("now"); haptic("reelLand"); }, LIGHTS_MS.up),
      window.setTimeout(() => setAct(null), LIGHTS_MS.over),
    ];
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [act]);
  /* the last of today lands while they are looking at it, or a new day begins */
  const lies = useRef(deck);
  useLayoutEffect(() => {
    if (lies.current === deck) return;
    lies.current = deck;
    if (deck === "done" && !rise && !still()) setAct("rests");
  }, [deck, rise]);

  /* The dots stand up into what they stood for. */
  const [stands, setStands] = useState(0);
  const waited = useRef(unread !== null);
  useLayoutEffect(() => {
    const had = waited.current;
    waited.current = unread !== null;
    if (!had || unread !== null || !n || cutting || still()) return;
    const ms = Math.min(STANDS_MS.most, 200 + n * STANDS_MS.ring);
    setStands(ms);
    const id = window.setTimeout(() => setStands(0), ms);
    return () => { window.clearTimeout(id); setStands(0); };
  }, [unread, n, cutting]);

  /* None of this is a page arriving, so a tab that is come back to does not run it to its end at once (lib/entrances.ts). */
  useLayoutEffect(() => {
    if (act !== null || cuts !== null || stands) for (const a of all.current?.getAnimations({ subtree: true }) ?? []) if (/^(rc-(lights|turns|says|unsays|comes|rests|stands|drifts|over|on|white|shock)|roll-)/.test((a as CSSAnimation).animationName ?? "")) a.id = CARRIED;
  }, [act, cuts, stands]);

  const [vinyl, ghost] = pressedFor(gold.length * PER_RECORD);
  const turn = useTurn({ slack: onPress ? undefined : 4 });
  /* while it is being cut the record is the needle's, and no finger's */
  const { held, bind } = useHold(whose && !going && phase === "on" && unread === null && !cuts ? places : null, turn, demos);
  /* they have spoken again since the finger came down, and it is another record */
  const under = held && held.ring < n ? held.ring : null, theirs = under === null ? null : whose!(under);
  const gilt = full && !plain && !hush && phase === "on" && cuts !== "goes";
  /** it is going gold as they look, and what it was is still under that */
  const gilds = gilt && (cutting || cuts === "on");
  const shelved = gold.length + (gilt ? 1 : 0);
  /* On a day that is done the needle stays where it is, on what they said, and there is no place waiting for another. */
  const rests = !cutting && deck === "done" && !!top;
  /** it is on the newest, cutting it or only just off it */
  const on = cutting || rests || cuts === "goes" || cuts === "on";
  /** how many the label says there are; none yet is not said */
  const many = cuts === "goes" ? n - 1 : n;
  const inside = (
    <>
      <span ref={face} className="rc-face" data-drifts={drifts ? "" : undefined}>
        {gilt && !gilds ? null : <span className="rc-spin"><Vinyl n={unread ?? n} /><Cut grooves={settled} n={n} now={full && phase === "on" ? undefined : top?.hue} />{unread ?? (stands ? n : 0) ? <Unread n={unread ?? n} /> : null}</span>}
        {/* on one with nothing on it yet these are all there is to see going round, so there they do */}
        {full || on || unread !== null ? null : <span className={n ? "rc-layer" : "rc-spin"}><svg className="rc-layer rc-next" viewBox={VIEW} aria-hidden="true"><circle cx="200" cy="200" r={next} fill="none" stroke={onPress ? "var(--go)" : "var(--cut-cream)"} strokeWidth="3.8" strokeLinecap="round" strokeDasharray={`0.01 ${((2 * Math.PI * next) / ringDots(next)).toFixed(3)}`} /></svg></span>}
        {(phase === "on" && plays) || cuts === "on" ? <i className="rc-shock" style={css({ "--r": r / 200 })} aria-hidden="true" /> : null}
        {top && !(gilt && !gilds) ? (
          <span className="rc-spin rc-new" data-on={(phase === "on" && plays) || cuts === "on" ? "" : undefined} style={css({ "--hue": hue })}>
            <svg className="rc-layer rc-cut" viewBox={VIEW} aria-hidden="true" fill="none" strokeLinecap="round"><path ref={waiting} className="rc-waits" /><path ref={quiet} className="rc-talk" strokeWidth="3.4" /><path ref={talk} className="rc-talk" strokeWidth="4.8" /><path ref={bright} className="rc-ums" /><path ref={ums} className="rc-ums" strokeWidth="4.8" /></svg>
          </span>
        ) : null}
        {gilt ? <span className="rc-leaf" data-in={gilds ? "" : undefined}><span className="rc-spin"><svg className="rc-layer" viewBox={VIEW} aria-hidden="true"><Leaf grooves={grooves} r={R.vinyl} /></svg></span><svg className="rc-layer" viewBox={VIEW} aria-hidden="true"><Shine r={R.vinyl} /></svg></span> : null}
        {under === null ? null : <span className="rc-spin" style={{ transform: held!.lies }}><svg className="rc-layer" viewBox={VIEW} aria-hidden="true" fill="none" strokeLinecap="butt"><Ring key={under} held g={grooves[under]} {...places[under]} tone={gilt ? "#FFF4CC" : `var(--cut-${grooves[under].hue})`} um={gilt ? "#B97F00" : undefined} /></svg></span>}
        <span className="rc-paper" />
      </span>
      <span className="rc-label">
        {theirs ? <span key="whose" className="rc-whose"><b>{theirs.when}</b><small>{theirs.what}</small></span> : phase === "on" && (!cuts || cuts === "over") ? children : null}
        {cuts ? <span key="count" className="rc-count" data-none={many ? undefined : ""}><b className="figures-fixed"><RollNumber text={String(many)} value={many} /></b><small>of {PER_RECORD}</small></span> : null}
      </span>
    </>
  );
  /* where the next one goes is orange while it can be pressed, and in a picture of a record nothing is */
  const waits = onPress ? "var(--go)" : "var(--cut-cream)";
  const needle = under !== null ? places[under].r : on ? r : Math.max(next, R.label + 11);
  /* he is down behind it, or up because the page says so; how he goes down again is the stylesheet's (record.css, `data-him`) */
  const where = !shy ? undefined : wanted ? "up" : "down";
  return (
    <div ref={all} className="rc" data-at={Math.round(at)} data-phase={phase} data-deck={onPress ? deck : undefined} data-him={where} data-act={act ?? undefined} data-cutting={cutting ? "" : undefined} data-cuts={cuts ?? undefined} data-stands={stands ? "" : undefined} data-held={under === null ? undefined : ""} style={css({ "--pressed": vinyl, "--uncut": ghost, "--needle": swing(needle).at, ...(stands ? { "--stands": `${stands}ms`, "--inner": n1(next / 2 - 2) / 100 } : null) })}>
      {!gold.length ? null : onGold ? <button type="button" className="rc-gold" data-press="" aria-label={`${shelved} gold ${shelved === 1 ? "record" : "records"}`} onClick={onGold}><Pile gold={gold} /></button> : <span className="rc-gold"><Pile gold={gold} /></span>}
      {him ? <div className="rc-him"><Demos ref={demos} pose={hush ? "neutral" : phase === "turn" || phase === "curl" ? "listen" : cutting && phase === "on" ? "celebrate" : pose} days={-1} size="100%" /></div> : null}
      {/* his forearm, coming up from behind the record to the microphone */}
      {him ? <svg className="rc-arm" viewBox={VIEW} aria-hidden="true" fill="none" strokeLinecap="round"><g data-arm=""><path d={`M331 96Q346 70 ${PIVOT[0]} ${PIVOT[1] + 4}`} stroke="var(--demos-dark-lo, #561A10)" strokeWidth="18" /><path d={`M329 95Q344 69 ${PIVOT[0] - 1.5} ${PIVOT[1] + 4}`} stroke="var(--demos-dark, #6E2518)" strokeWidth="15" /></g></svg> : null}
      {onPress ? (
        /* a finger that goes across it is turning it, and never going to the next tab (components/TabSwipe.tsx) */
        <button type="button" className="rc-disc" data-press="" data-no-swipe="" data-low={up && !going ? undefined : ""} data-ready={up === "now" ? "" : undefined} aria-label={label} aria-busy={going || cuts === "goes" || undefined} {...(cuts ? null : bind)} onClick={(e) => { if (!turn.turned(e) && !going && (!cuts || cuts === "over") && performance.now() - born.current > NEW_MS) { /* they open into the recorder's line from where they lie (components/press/carry.ts) */ if (!n) spin(face.current, null); onPress(); } }}>
          {inside}
          {going ? null : <TapTick moment="primary" />}
        </button>
      ) : (
        <div className="rc-disc" role="img" aria-label={label} data-still="" {...(turns ? { "data-no-swipe": "", "data-turns": "", ...turn.bind } : null)}>{inside}</div>
      )}
      {him ? <Arm r={needle} hue={under !== null ? `var(--cut-${grooves[under].hue})` : on ? hue : waits} up={phase === "flat" || phase === "curl"} /> : null}
    </div>
  );
}
