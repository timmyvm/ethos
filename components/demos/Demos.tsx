"use client";

import { forwardRef, useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type RefObject } from "react";
import { poseWas } from "@/components/press/carry";
import { liteGraphics } from "@/lib/graphics";
import { prefersReducedMotion } from "@/lib/prefs";
import { useWarm } from "@/lib/use-warm";
import { follow, isHere, type Follows } from "./eyes";
import { live, smooth, type Life } from "./life";
import { poked, type Poked } from "./poke";
import { cropBox, demosLayers, demosSvg, eyesOf, tallied, type DemosCrop, type DemosPose } from "./rig";
import { BARE, dressed, useWorn, type WearId } from "./wear";
import "./demos.css";

export type { DemosCrop, DemosPose } from "./rig";

/** The frames his mouth walks while he talks. Never the same one twice, and it always ends closed. */
const TALK = ["open", "smile", "o", "open", "flat", "o"] as const;
const TALK_MS = 92;
/** a new pose: he shuts his eyes and ducks, the drawing changes while he is down, and he comes up in it */
const DUCK_MS = 100;
const RISE_MS = 230;
/** Two changes are a move of their own, and as long as each other: how long he is in the old drawing, and in the new one. Beaten, he looks down, his feet go, and he comes down on his seat with a bounce. Woken with the watch in his arms, he opens an eye, gets up and holds it up. */
const FIRST_MS = 130;
const THEN_MS = 290;
/** And one is only his eyes: across the table, and in the glass, he shuts them to listen and opens them again, and nothing else of him moves. */
const EYES_MS = 90;
const EYES: Partial<Record<DemosPose, DemosPose>> = { attable: "attablelistens", attablelistens: "attable", buried: "buriedlooks", buriedlooks: "buried" };
const moveTo = (from: DemosPose, to: DemosPose): "sits" | "wakes" | "eyes" | "" => (to === "beaten" ? "sits" : from === "snoozing" && to === "clock" ? "wakes" : EYES[from] === to ? "eyes" : "");
/**
 * Something did not reach him, and that has two drawings: the end of his headphones in his paw,
 * and all of the lead wound round him. It is the other one each time somebody meets him so, or
 * a bad evening is the same picture five times over. Two of him in one moment are one meeting,
 * and so is the one on the next page while the last is still seen: he walks from the wait to the
 * page that says it is safe, and got himself wound up in the lead on the way.
 */
const met = { tangled: true, at: -Infinity, on: 0 };
const NEW_MS = 400;
const tangles = (): boolean => { const now = performance.now(); if (!met.on && now - met.at > NEW_MS) { met.tangled = !met.tangled; met.at = now; } return met.tangled; };
/** a nod or a click, and a little over */
const BEAT_MS = 460;

export interface DemosHandle {
  /** 0 to 1: how loud the person is, as often as you have it. He smooths it himself and writes it straight to the page, so a mic loop costs React nothing. */
  level(value: number): void;
  /** One beat of life in answer to something the person did: a nod, a click of the counter, or he shakes his head, once, with his eyes on you ("Still blocked"). */
  beat(kind: "nod" | "click" | "no"): void;
  /** His eyes to a point on the screen, in its own pixels, for as long as there is something there; `look(null)` lets them go home. */
  look(x: number, y: number): void;
  look(x: null): void;
}

interface DemosProps {
  pose?: DemosPose;
  /** `pose="letter"`: its flap is up, and it is empty */
  open?: boolean;
  /** width in px, or any CSS length */
  size?: number | string;
  /** all of him; `bust` for a round coin, which cuts him itself; `head` where there is only room for a face, with nothing cut off under it */
  crop?: DemosCrop;
  /** his mouth is moving */
  talking?: boolean;
  /** a cream line round him, this thick in parts of his width: for a ground that is nearly his own colour (the icon). He does not move about in one. */
  line?: number;
  /** nothing on him but what the pose has: a letter, or him as somebody else's picture. A coin, a face and an icon never have anything on. */
  bare?: boolean;
  /** exactly these, whatever he has on everywhere else: the mirror in the Shop, where he is only trying them */
  wears?: readonly WearId[];
  /** alive: he breathes, blinks and looks about while somebody can see him (life.ts), and he answers when he is pressed (poke.ts). Off for a picture that is not him being here: an icon, a small coin. */
  idle?: boolean;
  /** alive, and he does not answer a press: for him inside something that is pressed itself */
  quiet?: boolean;
  /** he was not here a moment ago: he lands */
  arrive?: boolean;
  /** what a screen reader is told, where he is the message */
  label?: string;
  className?: string;
  /** -1: he has no tail of his own here, because the page draws it, with the days in a row on it (components/demos/BigTail.tsx) */
  days?: -1;
  /** what his counter says */
  count?: number;
  /** or it goes up by itself, in step with a sentence: the place in it of each of the three things he counts (components/press/Pitch.tsx) */
  tally?: readonly number[];
  /** how loud somebody is, 0 to 1, read every frame: the other way to the handle's `level` */
  level?: RefObject<number>;
}

/**
 * Demos on a screen. Decorative by default: what he says is in his bubble, so a
 * screen reader hears the words once and not the picture.
 *
 * He is four drawings one behind the other: his tail, his legs, the rest of
 * him, and what is beside him. So breathing and the tail are the phone moving
 * a picture it already has, and never a drawing painted sixty times a second.
 *
 * Wherever he is alive he answers when he is pressed (poke.ts), and a page has
 * nothing to do for it.
 */
export const Demos = forwardRef<DemosHandle, DemosProps>(function Demos({ pose: asked = "neutral", open = false, quiet = false, size = 160, crop = "full", talking = false, idle = true, arrive = false, line = 0, bare = false, wears, label, className = "", days, count = 0, tally, level }, handle) {
  const el = useRef<HTMLSpanElement>(null);
  const uid = `d${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const warm = useWarm();
  const [last, setLast] = useState({ asked, tangled: warm && asked === "unplugged" && tangles() });
  if (last.asked !== asked) setLast({ asked, tangled: asked === "unplugged" && tangles() });
  useEffect(() => { if (asked !== "unplugged") return; met.on++; return () => { met.on--; met.at = performance.now(); }; }, [asked]);
  const pose: DemosPose = asked === "letter" && open ? "opened" : asked === "unplugged" && last.tangled ? "tangled" : asked;
  /** he is here himself, and not a picture of him: a press is his to answer */
  const answers = idle && !quiet && crop === "full" && !line;
  /* on a page he has walked over to from the last one, he changes once he is here (components/press/carry.ts) */
  const [worn, setWorn] = useState(() => (poseWas() as DemosPose | null) ?? pose);
  /* it was drawn a moment before the last one went, and he may have changed in that moment */
  useLayoutEffect(() => { const was = poseWas(); if (was) setWorn(was as DemosPose); }, []);
  /* He lands once. In another pose he has changed, and not come back: left on, his landing began again from nothing as each change ended. */
  const [landed, setLanded] = useState(!arrive);
  /* One drawing where nothing of him is moved about on its own, and four where it is. Kept as the objects React compares, so a new count or a new size never paints him again. */
  const theirs = useWorn();
  /* what they bought him (components/demos/wear), by name, so a list made afresh by a page is not a new one */
  const has = bare || line || crop !== "full" ? "" : (wears ?? theirs).join(" ");
  const parts = useMemo(() => {
    const on = has ? dressed(has.split(" ") as WearId[]) : BARE;
    const { back, legs, up, over } = crop === "full" && idle && !line ? demosLayers(worn, uid, { days, alive: answers, blinks: true, on }) : { back: "", legs: "", up: "", over: "" };
    const all = up ? { "d-back": back, "d-legs": legs, "d-up": tally ? tallied(up, tally) : up, "d-over": over } : { "d-one": demosSvg(worn, uid, crop === "full" ? days : -1, crop, line * 420, on) };
    return Object.entries(all).filter(([, svg]) => svg).map(([part, svg]) => [part, { __html: svg }] as const);
  }, [worn, uid, days, crop, idle, line, tally, answers, has]);

  /* The count is one word in the drawing: writing it there leaves the rest of him alone. */
  useLayoutEffect(() => { const window_ = el.current?.querySelector(".d-count"); if (window_) window_.textContent = String(count); }, [count, parts]);
  useEffect(() => {
    if (pose === worn) {
      /* asked for something else and back again before he had changed: his eyes were shut for it, and stayed so */
      if (/^down$|-first$/.test(el.current?.dataset.swap ?? "")) delete el.current!.dataset.swap;
      return;
    }
    const move = moveTo(worn, pose);
    if (el.current) el.current.dataset.swap = move ? move + "-first" : "down";
    setLanded(true);
    const id = window.setTimeout(() => setWorn(pose), move === "eyes" ? (eyesOf(worn).shut ? 0 : EYES_MS) : move ? FIRST_MS : DUCK_MS);
    return () => window.clearTimeout(id);
  }, [pose, worn]);
  /* in the same frame as the new drawing: he is where the old one left him in it */
  useLayoutEffect(() => { const swap = el.current?.dataset.swap; if (swap) el.current!.dataset.swap = swap === "down" ? "up" : swap.replace("-first", ""); }, [worn]);
  useEffect(() => {
    const swap = el.current?.dataset.swap;
    const id = window.setTimeout(() => { if (el.current) delete el.current.dataset.swap; }, swap === "eyes" ? EYES_MS : !swap || swap === "up" ? RISE_MS : THEN_MS);
    return () => window.clearTimeout(id);
  }, [worn]);

  /* He is alive while he is seen. */
  const life = useRef<Life | null>(null);
  useEffect(() => {
    const node = el.current;
    if (!idle || !node || prefersReducedMotion()) return;
    const it = live(node, liteGraphics());
    life.current = it;
    return () => { it.end(); life.current = null; };
  }, [idle]);
  useEffect(() => { life.current?.wear(worn); }, [worn, idle]);

  /* Pressed (poke.ts). Nothing is made for it until somebody does. */
  const poke = useRef<Poked | null>(null);
  const now = useRef({ pose: worn, talking });
  useEffect(() => { now.current = { pose: worn, talking }; }, [worn, talking]);
  useEffect(() => { if (el.current) isHere(el.current, () => ({ ...now.current, life: life.current })); }, []);
  useEffect(() => () => poke.current?.end(), []);
  const press = (e: PointerEvent<HTMLSpanElement>) => {
    if (!el.current) return;
    poke.current ??= poked(el.current, () => ({ ...now.current, life: life.current }));
    poke.current.press(e.nativeEvent);
  };

  useEffect(() => {
    const node = el.current;
    if (!node || !talking || prefersReducedMotion()) return;
    let i = 0;
    const id = window.setInterval(() => {
      node.dataset.mouth = TALK[i++ % TALK.length];
    }, TALK_MS);
    return () => {
      window.clearInterval(id);
      delete node.dataset.mouth;
    };
  }, [talking]);

  /* His ears. One loop, which runs while there is anything to hear and stops when they are down. */
  const ears = useRef({ want: 0, is: 0, drawn: 0, at: 0, raf: 0 });
  const hear = useRef<(value: number) => void>(() => {});
  useEffect(() => {
    const e = ears.current;
    const from = level;
    /* on a phone the app has closed on, the recorder keeps everything it has for the recording (#412) */
    const quiet = prefersReducedMotion() || liteGraphics();
    const step = (t: number) => {
      if (from) e.want = Math.max(0, Math.min(1, from.current ?? 0));
      e.is = smooth(e.is, e.want, t - e.at);
      e.at = t;
      if (e.want === 0 && e.is < 0.004) e.is = 0;
      /* a hundredth of the way is nothing anybody can see */
      if (Math.abs(e.is - e.drawn) > 0.01 || (e.is === 0 && e.drawn !== 0)) {
        e.drawn = e.is;
        el.current?.style.setProperty("--level", e.is.toFixed(3));
      }
      e.raf = from || e.is !== 0 || e.want !== 0 ? requestAnimationFrame(step) : 0;
    };
    const start = () => { if (e.raf || quiet) return; e.at = performance.now(); e.raf = requestAnimationFrame(step); };
    hear.current = (value) => { e.want = Math.max(0, Math.min(1, value)); start(); };
    if (from) start();
    return () => { cancelAnimationFrame(e.raf); e.raf = 0; };
  }, [level]);

  const beating = useRef(0);
  const looking = useRef<Follows | null>(null);
  useEffect(() => () => window.clearTimeout(beating.current), []);
  useImperativeHandle(handle, () => ({
    level: (value) => hear.current(value),
    beat: (kind) => {
      const node = el.current;
      if (!node) return;
      window.clearTimeout(beating.current);
      delete node.dataset.beat;
      void node.offsetWidth;
      node.dataset.beat = kind;
      /* gone once it is over, or the next thing his head does would play it again */
      beating.current = window.setTimeout(() => { delete node.dataset.beat; }, BEAT_MS);
    },
    look: ((x: number | null, y: number = 0) => {
      if (x === null) { looking.current?.end(); looking.current = null; return; }
      if (el.current) (looking.current ??= follow(el.current)).to(x, y);
    }) as DemosHandle["look"],
  }), []);

  const box = cropBox(worn, crop);
  return (
    <span
      ref={el}
      className={`demos ${className}`}
      data-demos=""
      data-pose={worn === "tangled" ? "unplugged" : worn}
      data-crop={crop === "full" ? undefined : crop}
      data-shut={answers && eyesOf(worn).shut ? "" : undefined}
      onPointerDown={answers ? press : undefined}
      data-talking={talking ? "" : undefined}
      data-arrive={arrive && !landed ? "" : undefined}
      data-tally={tally ? "" : undefined}
      style={{ width: size, ...Object.fromEntries((tally ?? []).map((i, n) => [`--n${n + 1}`, i])) }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <span className="d-in">
        <span className="d-all">
          {parts.map(([part, svg]) => <svg key={part} className={part} viewBox={box} focusable="false" dangerouslySetInnerHTML={svg} />)}
        </span>
      </span>
    </span>
  );
});
