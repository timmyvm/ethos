"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { BigTail } from "@/components/demos/BigTail";
import { Demos, type DemosPose } from "@/components/demos/Demos";
import { Bubble, still } from "@/components/press/parts";
import { PTS, drawn, edgeAt, lie, mix, swell, waiting, type Layer, type Lie } from "@/lib/floor";
import "./floor.css";

/** Each skill from the deep end of its colour to the light, a step a practice. Pictures only: words on them stand on the skill's own dark tag. */
const DEEP = ["#e02468", "#1f55dd", "#ef7d00", "#149652", "#7238e4"];
const LIGHT = ["#ff9cc0", "#9dbdff", "#ffd07a", "#8fe0b2", "#cbb0ff"];
const paint = (l: Layer) => `color-mix(in oklab, ${DEEP[l.skill]} ${100 - l.shade * 11}%, ${LIGHT[l.skill]})`;
const SEAM = "#ffcf33";
/** What is waiting is the bright middle of a skill's colour, thinned: the token itself is dark enough to carry words, and thins to beige. */
const WAITING: Record<string, string> = { pink: "#ff4f8f", blue: "#3f7dff", amber: "#ffa51f", leaf: "#2fbb6d", violet: "#9a68ff" };

/** A run of layers that belong together: a skill's nine. It is named where it lies, laid or still waiting, and a tap opens it. `from` to `to` are the layers it has; a skill not begun has none. */
export interface Stretch { id: string; name: string; /** a token: "pink" */ hue: string; from: number; to: number; of: number; /** a month, which counts up and is never "of" anything */ open?: boolean }

/** The recording lands in its own time: a held breath, then it rolls in from the first word to the last. */
const HOLD_MS = 420;
const ROLL_MS = 1050;
/** from him leaving the ground to him landing on the new layer */
const HOP_MS = 640;
const DOWN_AT = 0.84;

/**
 * The floor and Demos on it. `landing` plays the newest layer arriving: it
 * swells across the way it was spoken, throws him up as it passes under him,
 * and drops a pebble at each um. `onDown` is the instant he lands, for the
 * sound and the haptic.
 */
export function Floor({ layers, stretches = [], landing = false, say, pose = "hello", onDown, onStretch, him = true, size: wide, days, tail = false, roof }: {
  layers: readonly Layer[];
  /** how high what is waiting reaches, as a part of the room; leave it out to show only what is laid */
  roof?: number;
  stretches?: readonly Stretch[];
  landing?: boolean;
  say?: string;
  pose?: DemosPose;
  onDown?: () => void;
  onStretch?: (id: string) => void;
  /** false where he is already on the screen, saying something */
  him?: boolean;
  /** his width, where he is the point of the screen; otherwise he is as big as the floor leaves room for */
  size?: number | string;
  /** the days in a row, on his tail */
  days?: number;
  /** his tail is what the screen is about: big, along the floor and up the side of the phone */
  tail?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const hop = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ w: 393, h: 520 });
  const [settled, setSettled] = useState(!landing);
  const [joy, setJoy] = useState(false);
  const [tall, setTall] = useState(80);
  const down = useRef(onDown);
  down.current = onDown;
  /** The landing plays once. Anything that changes round it while it does (a phone turned, words arriving) finds it where it had got to. */
  const play = useRef({ t0: 0, left: 0, landed: false, over: false });

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const look = () => setRoom({ w: el.clientWidth, h: el.clientHeight });
    const watch = new ResizeObserver(look);
    watch.observe(el);
    look();
    return () => watch.disconnect();
  }, []);

  const n = layers.length;
  const small = room.h < 330;
  const now = useMemo(() => lie(n, room.h, small), [n, room.h, small]);
  const was = useMemo(() => lie(n - 1, room.h, small), [n, room.h, small]);
  const ks = useMemo(() => drawn(now, room.h), [now, room.h]);
  /* the camera steps back as it grows: he is smaller, on top of something bigger */
  const own = small ? 80 : Math.max(88, 158 - 70 * (1 - Math.exp(-n / 20)));
  const [size, setSize] = useState(own);
  useLayoutEffect(() => { setSize((wide !== undefined && hop.current?.offsetWidth) || own); }, [wide, own, room]);
  const at0 = Math.max(size / 2 + 12, room.w * 0.2) / room.w;
  /* apart enough to be told apart, and thick enough to hold a stone */
  const lined = now.thick[0] > 3;
  const holds = (k: number) => now.thick[k] > 5.5;

  /* What is waiting: the rest of the skill he is on, then each one after it. */
  const ahead = useMemo(() => (roof === undefined ? [] : stretches.map((b) => ({ ...b, n: b.of - (b.to - b.from) })).filter((b) => b.n > 0)), [stretches, roof]);

  useLayoutEffect(() => {
    /* One frame, written straight to the page: `t` is how far the old layers have settled, `at` is where the voice has got to. */
    const draw = (t: number, at: number) => {
      const el = svg.current;
      if (!el || !n) return;
      const L: Lie = t >= 1 ? now : { y: now.y.map((y, k) => (k < n - 1 ? mix(was.y[k], y, t) : y)), amp: now.amp.map((a, k) => (k < n - 1 ? mix(was.amp[k], a, t) : a)), thick: now.thick };
      const top = (k: number, x: number) => L.y[k] - edgeAt(layers[k], x) * L.amp[k];
      const tip = (x: number) => {
        const end = top(n - 1, x);
        if (at >= 1.3) return end;
        const { up, crest } = swell(at, x);
        return mix(n > 1 ? top(n - 2, x) : room.h, end, up) - crest * 13;
      };
      const line = (y: (x: number) => number) => {
        let d = "";
        let px = 0;
        let py = 0;
        for (let p = 0; p <= PTS; p++) {
          const x = (p / PTS) * room.w;
          const q = y(p / PTS);
          d += p ? `Q${px.toFixed(1)} ${py.toFixed(1)} ${((px + x) / 2).toFixed(1)} ${((py + q) / 2).toFixed(1)}` : `M-2 ${q.toFixed(1)}`;
          px = x;
          py = q;
        }
        return `${d}L${room.w + 2} ${py.toFixed(1)}`;
      };
      /* Only the top of the pile moves while one lands. */
      const from = t > 0 && t < 1 ? n - 14 : 0;
      for (const g of el.querySelectorAll<SVGGElement>("[data-layer]")) {
        const k = Number(g.dataset.layer);
        if (k < from) continue;
        const d = line(k === n - 1 ? tip : (x) => top(k, x));
        g.children[0].setAttribute("d", `${d}V${room.h + 40}H-2Z`);
        g.children[1]?.setAttribute("d", d);
      }
      for (const g of el.querySelectorAll<SVGGElement>("[data-um]")) {
        const [k, x] = g.dataset.um!.split(",").map(Number);
        if (k < from) continue;
        const mine = k === n - 1;
        const here = !mine || at > x + 0.16;
        g.style.opacity = here ? "1" : "0";
        if (mine && here && at < 1.3) g.classList.add("fl-in");
        g.setAttribute("transform", `translate(${(x * room.w).toFixed(1)} ${((mine ? tip(x) : top(k, x)) + L.thick[k] * 0.6 + 1.5).toFixed(1)})`);
      }
      if (ahead.length) {
        /* It starts under the newest layer, so no gap shows between them, and its own edge is calm: nobody has said it yet. */
        const ys = waiting(ahead.map((b) => b.n), Math.min(L.y[n - 1], room.h), room.h * roof!);
        const gone = landing && t < 1 && n > 1 ? waiting(ahead.map((b, i) => b.n + (i ? 0 : 1)), was.y[n - 2], room.h * roof!) : ys;
        el.querySelectorAll<SVGPathElement>("[data-wait]").forEach((g) => {
          const i = Number(g.dataset.wait);
          const y = mix(gone[i], ys[i], t);
          g.setAttribute("d", `${line((x) => y - (roof! > 0 || i < ys.length - 1 ? 3.5 * Math.sin(x * 9 + i * 1.9) + 1.5 * Math.sin(x * 21 + i) : 20))}V${room.h + 40}H-2Z`);
        });
      }
      const feet = Math.min(...[-0.08, 0, 0.08].map((q) => tip(at0 + (q * size) / room.w))) + 3;
      if (body.current) body.current.style.transform = `translateY(${feet - size * (450 / 420)}px)`;
    };

    const l = play.current;
    if (!landing || l.over || still()) {
      draw(1, 2);
      if (landing && !l.over) { l.over = true; setSettled(true); setJoy(true); down.current?.(); }
      return;
    }
    let raf = 0;
    l.t0 ||= performance.now() + HOLD_MS;
    const step = (t: number) => {
      const p = Math.max(0, (t - l.t0) / ROLL_MS);
      draw(1 - (1 - Math.min(1, p)) ** 3, p * 1.3);
      if (!l.left && p * 1.3 > at0) {
        l.left = t;
        hop.current?.animate(
          [{ transform: "none" }, { transform: "scale(1.07, 0.91)", offset: 0.1 }, { transform: "translateY(-58px) scale(0.97, 1.05) rotate(-4deg)", offset: 0.5, easing: "cubic-bezier(0.6, 0, 0.9, 0.6)" }, { transform: "scale(1.12, 0.86)", offset: DOWN_AT + 0.02 }, { transform: "none" }],
          { duration: HOP_MS },
        );
      }
      if (l.left && !l.landed && t - l.left > HOP_MS * DOWN_AT) { l.landed = true; setJoy(true); down.current?.(); }
      if (p < 1.05 || !l.landed) raf = requestAnimationFrame(step);
      else { l.over = true; draw(1, 2); setSettled(true); }
    };
    step(performance.now());
    return () => cancelAnimationFrame(raf);
  }, [layers, n, now, was, room, size, at0, landing, ahead, roof]);

  /* A new stripe comes out of him with some force. */
  const wore = useRef(days);
  useEffect(() => {
    const before = wore.current;
    wore.current = days;
    if (!tail || days === undefined || before === undefined || days <= before || still()) return;
    hop.current?.animate([{ transform: "none" }, { transform: "scale(1.07, 0.92)", offset: 0.16 }, { transform: "scale(0.955, 1.065)", offset: 0.42 }, { transform: "scale(1.02, 0.98)", offset: 0.72 }, { transform: "none" }], { duration: 560, easing: "ease-out" });
  }, [days, tail]);

  useLayoutEffect(() => { if (text.current) setTall(text.current.offsetHeight); }, [say, room.w, size, settled]);

  const tops = ahead.length ? waiting(ahead.map((b) => b.n), now.y[n - 1] ?? room.h, room.h * roof!) : [];
  const head = n ? now.y[n - 1] - edgeAt(layers[n - 1], at0) * now.amp[n - 1] : room.h;
  return (
    <div ref={box} className="fl">
      <svg ref={svg} width={room.w} height={room.h} role="img" aria-label={`Your floor: ${n} ${n === 1 ? "recording" : "recordings"}, one layer each`}>
        {ahead.length ? <g>{ahead.map((b, i) => [b, i] as const).reverse().map(([b, i]) => <path key={b.id} data-wait={i} className="fl-wait" style={{ "--thin": WAITING[b.hue] } as CSSProperties} />)}</g> : null}
        {[...ks].reverse().map((k) => (
          <g key={k} data-layer={k}>
            <path fill={paint(layers[k])} />
            {layers[k].seam ? <path fill="none" stroke={SEAM} strokeWidth={now.thick[k] > 3 ? 4 : 1.2} strokeOpacity={now.thick[k] > 3 ? 1 : 0.7} /> : lined ? <path fill="none" stroke="#fff" strokeOpacity="0.26" strokeWidth="1.6" /> : null}
          </g>
        ))}
        {layers.flatMap((l, k) => (holds(k) ? l.ums : []).map((u, i) => (
          <g key={`${k}-${i}`} data-um={`${k},${(0.03 + 0.94 * (u / l.seconds)).toFixed(4)}`}><g className="fl-stone"><g transform={`scale(${Math.min(1, 0.5 + now.thick[k] / 30).toFixed(2)})`}><Pebble /></g></g></g>
        )))}
      </svg>
      {settled ? stretches.map((b) => {
        const laid = b.to - b.from;
        const i = ahead.findIndex((w) => w.id === b.id);
        if (!laid && i < 0) return null;
        const foot = laid ? (b.from ? now.y[b.from - 1] : room.h) : i ? tops[i - 1] : now.y[n - 1];
        const top = i < 0 ? now.y[b.to - 1] : tops[i];
        /* the name stands in the part that is laid, and in what is waiting only while nothing is */
        const h = laid ? foot - now.y[b.to - 1] : foot - top;
        return (
          <button key={b.id} type="button" data-press="row" className="fl-stretch" data-waiting={laid ? undefined : ""} style={{ top, height: Math.max(0, foot - top), "--hue": `var(--${b.hue})` } as CSSProperties} aria-label={b.open ? `${b.name}, ${laid} so far` : `${b.name}, ${laid} of ${b.of} practices`} onClick={() => onStretch?.(b.id)}>
            {h > 26 ? <span>{b.name}{!b.open && laid === b.of ? <svg width="13" height="11" viewBox="0 0 15 12" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 6.4 5.6 10 13 2" /></svg> : laid ? (b.open ? ` ${laid}` : ` ${laid} of ${b.of}`) : ""}</span> : null}
          </button>
        );
      }) : null}
      {him && tail && days !== undefined ? <BigTail days={days} w={room.w} feet={head + 3} k={size / 186} /> : null}
      {him ? <div ref={body} className="fl-him" style={{ width: wide ?? size, left: at0 * room.w - size / 2 }}><div ref={hop} className="fl-hop"><Demos pose={landing ? (joy ? "celebrate" : "neutral") : pose} days={tail ? -1 : days} size="100%" /></div></div> : null}
      {him && say && settled ? <div ref={text} className="fl-say" style={{ left: at0 * room.w + size / 2 + 13, right: 14, top: Math.max(0, head - size * 0.76 - tall / 2) }}><Bubble key={say} say={say} from={260} /></div> : null}
    </div>
  );
}

/** An um. A stone, with one light side and one dark, like everything else that is drawn here. */
export const Pebble = () => (
  <>
    <path d="M-7 1c0-3.5 3.2-5.6 7-5.6s7.4 1.8 7.4 5.2S4.2 5.6.2 5.6-7 4.5-7 1z" fill="#fff" />
    <path d="M7.4.6C7.4 4 4.2 5.6.2 5.6c-3 0-5.7-.7-6.7-2.6 3.7 1.4 11.3.6 12-5.2 1.2.7 1.9 1.7 1.9 2.8z" fill="#000" opacity="0.13" />
  </>
);
