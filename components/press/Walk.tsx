"use client";

/**
 * The walk: one stage that never empties.
 *
 * Demos is on it from the first line to the last. He stands in the middle for
 * a line on its own, and when there is something to answer he goes and leans on
 * it, the way he leans on the record; nothing cuts. What he says is the heading
 * of the screen, in his own voice, word by word. What you answer slides in from
 * the right and leaves to the left.
 *
 * The key at the foot is one object the whole way. Press it and it goes down
 * and stays down, grey, while the next scene arrives; it comes up again when
 * the scene has settled (a statement) or when you have answered (a question).
 * So moving on is felt as one physical event, never as a tap and then a wait,
 * and nobody ever waits for him to finish talking.
 *
 * On a line of his own he stands on one: a rule the width of the phone.
 *
 * Timings are Duolingo's own order of play, a little quicker (docs/duo/plan.md).
 */

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Demos, type DemosHandle, type DemosPose } from "@/components/demos/Demos";
import { Line, SLOTS } from "./Line";
import { Bubble, plainLine } from "./Bubble";
import { Key } from "./Key";
import { BackIcon } from "./icons";
import { still } from "./still";

export interface WalkStep {
  id: string;
  /** middle: a line on its own. corner: he asks, you answer under him. */
  at: "middle" | "corner";
  pose: DemosPose;
  say?: string;
  body?: ReactNode;
  /** false while a question waits for its answer */
  ready?: boolean;
  cta?: string;
  /** how full the bar is; no value, no bar */
  bar?: number;
  /** nothing before this one: no way back */
  last?: boolean;
  /** something small they should know before they press: over the key, under him */
  note?: string;
  /** what his counter says while this is up */
  count?: number;
  /** a wait with something to watch: no bubble, no key, it moves on by itself. `say` is what a screen reader is told. */
  wait?: { say: string; show: ReactNode; ms: number };
}

const OUT_MS = 240;
const MOVE_MS = 560;
/** how long into his walk, or his first landing, his bubble starts */
const LATE_MS = 380;
/** from his bubble starting to the key coming up: it has grown, and its first words are in */
const SETTLE_MS = 420;
const BIG = 184;
const SMALL = 106;
/** leaning on an answer, seen to the chest */
const LEAN = 134;

export function Walk({ step, beat = 0, bubbles = false, onNext, onBack }: { step: WalkStep; beat?: number; /** the way Duolingo asks: him at the left with a speech bubble. Kept only so the two can be put side by side. */ bubbles?: boolean; onNext: () => void; onBack: () => void }) {
  const [shown, setShown] = useState(step);
  const [leaving, setLeaving] = useState<0 | 1 | -1>(0);
  const [settled, setSettled] = useState(false);
  /** pressed on this scene: it stays down until there is a new one, even when the new one is somebody else's */
  const [spent, setSpent] = useState(false);
  const [talking, setTalking] = useState(false);
  /** he has further to go when he changes places, so his line waits for him */
  const [late, setLate] = useState(LATE_MS);
  /** the line this scene opened on; anything after it is a reply, and a reply is instant */
  const [opening, setOpening] = useState(step.say);
  const him = useRef<DemosHandle>(null);
  const feet = useRef<HTMLDivElement>(null);
  const way = useRef<1 | -1>(1);
  const stage = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ w: 393, h: 600 });
  /** answers run under the key: the shelf draws its line only then */
  const [under, setUnder] = useState(false);
  const answers = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const look = () => setRoom({ w: el.clientWidth, h: el.clientHeight });
    const watch = new ResizeObserver(look);
    watch.observe(el);
    look();
    return () => watch.disconnect();
  }, []);

  // He hops from the middle to the corner and back, and lands with some weight: he is walking, not being dragged.
  const stood = useRef(shown.at);
  useEffect(() => {
    if (stood.current === shown.at) return;
    stood.current = shown.at;
    if (still()) return;
    feet.current?.animate(
      [{ transform: "none" }, { transform: "scale(1.06, 0.93)", offset: 0.12 }, { transform: "translateY(-30px) scale(0.97, 1.04) rotate(-3deg)", offset: 0.48 }, { transform: "scale(1.08, 0.91)", offset: 0.84 }, { transform: "none" }],
      { duration: MOVE_MS + 90, easing: "ease-in-out" },
    );
  }, [shown.at]);

  // A new step: what is there leaves, then the next line arrives. The same step with new words (his reply) changes in place.
  const gone = useRef(false);
  useEffect(() => {
    if (step.id === shown.id) {
      /* Back again before the last scene had left: it simply stays. */
      if (gone.current) { gone.current = false; setLeaving(0); setSpent(false); }
      setShown(step);
      return;
    }
    gone.current = true;
    setLeaving(way.current);
    const id = window.setTimeout(() => {
      gone.current = false;
      setSettled(false);
      setSpent(false);
      setTalking(false);
      setLeaving(0);
      setLate(step.at !== shown.at ? LATE_MS : 0);
      setOpening(step.say);
      setShown(step);
    }, OUT_MS);
    return () => window.clearTimeout(id);
  }, [step, shown.id, shown.at]);
  useEffect(() => { if (beat) him.current?.beat("click"); }, [beat]);
  useEffect(() => {
    if (!shown.wait || leaving) return;
    const id = window.setTimeout(() => { way.current = 1; onNext(); }, shown.wait.ms);
    return () => window.clearTimeout(id);
  }, [shown.id, shown.wait, leaving, onNext]);

  useLayoutEffect(() => {
    const el = answers.current;
    setUnder(!!el && el.scrollHeight - el.clientHeight > 1);
  }, [shown, room]);

  const moving = leaving !== 0 || step.id !== shown.id;
  useEffect(() => {
    if (moving) return;
    const id = window.setTimeout(() => setSettled(true), late + SETTLE_MS);
    return () => window.clearTimeout(id);
  }, [moving, shown.id, late]);
  const next = () => { way.current = 1; setSpent(true); onNext(); };
  const back = () => { way.current = -1; onBack(); };

  const middle = shown.at === "middle";
  const lean = room.w < 350 ? 108 : LEAN;
  const size = middle ? BIG : bubbles ? SMALL : lean;
  /* air under the bar where the phone has it to give */
  const lead = room.h > 600 ? 18 : room.h > 520 ? 10 : 4;
  const x = middle ? (room.w - BIG) / 2 : bubbles ? 16 : room.w - lean - 10;
  const y = middle ? Math.round(shown.wait ? Math.max(4, 0.42 * room.h - 214) : 0.38 * room.h) : lead;
  const live = !moving && !spent && shown.ready !== false && (settled || shown.ready === true);
  const barShown = shown.bar !== undefined;
  /* The bar goes away as full as it was. */
  const full = useRef(0.03);
  if (shown.bar !== undefined) full.current = shown.bar;
  const wait = { "--late": `${late}ms` } as CSSProperties;
  const tall = BIG / (420 / 450);
  /* where his feet are, and so where the floor is */
  const ground = y + tall * (430 / 450);

  return (
    <>
      <div className="flex items-center" style={{ gap: 18, padding: "calc(max(var(--safe-t), var(--head, 0px)) + 8px) 16px 0", minHeight: 44, boxSizing: "content-box" }}>
        <button type="button" className="ico" aria-label="Back" onClick={back} style={{ visibility: shown.wait || shown.last ? "hidden" : undefined }}><BackIcon /></button>
        <div className="flex-1" aria-hidden={barShown ? undefined : true} style={{ opacity: barShown ? 1 : 0, transition: "opacity 260ms" }}><Line height={26} dot={3.5} to={Math.max(1, Math.round(full.current * SLOTS))} progress={full.current} label="How far through" /></div>
      </div>
      <p className="sr-only" aria-live="polite">{shown.say ? plainLine(shown.say) : shown.wait?.say ?? ""}</p>
      <div ref={stage} className="relative flex-1 overflow-hidden">
        <span className="bare" data-on={middle ? "" : undefined} style={{ top: ground }} aria-hidden="true" />
        <div style={{ position: "absolute", left: 0, top: 0, width: BIG, transformOrigin: "0 0", transform: `translate(${x}px, ${y}px) scale(${size / BIG})`, transition: `transform ${MOVE_MS}ms cubic-bezier(0.5, 0, 0.18, 1)`, zIndex: bubbles ? 2 : 0 }}>
          <div ref={feet} style={{ transformOrigin: "50% 95%" }}><Demos ref={him} pose={shown.pose} count={shown.count} size={BIG} talking={talking && !moving && !shown.wait} arrive /></div>
        </div>
        {shown.say && !shown.wait ? (
          <div
            key={`${shown.id}-${shown.at}`}
            className="speak"
            data-from={middle ? "down" : "left"}
            data-out={leaving ? "" : undefined}
            style={!bubbles
              ? { position: "absolute", left: 16, right: middle ? 28 : lean + 12, top: middle ? lead + 6 : lead + 2, ...wait }
              : middle
              ? { position: "absolute", left: 0, right: 0, bottom: room.h - y + 16, display: "flex", justifyContent: "center", padding: "0 24px", ...wait }
              : { position: "absolute", left: 16 + SMALL + 16, right: 16, top: lead, height: SMALL / (420 / 450), display: "flex", alignItems: "center", ...wait }}
          >
            <Bubble told say={shown.say} tail={middle ? "down" : "left"} from={shown.say === opening ? late + 240 : 0} onTalk={setTalking} bare={!bubbles} style={middle && bubbles ? { maxWidth: 296 } : undefined} />
          </div>
        ) : null}
        {shown.wait ? <div key={shown.id} className="rise" data-out={leaving ? "" : undefined} aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: ground + 20, "--i": 6 } as CSSProperties}>{shown.wait.show}</div> : null}
        {shown.body ? (
          <div ref={answers} key={shown.id} className="slide overflow-y-auto" data-way={way.current} data-out={leaving ? "" : undefined} style={{ position: "absolute", inset: `${bubbles ? SMALL / (420 / 450) + lead + 8 : lead + Math.round(lean * 0.74)}px 0 0`, padding: "8px 16px 18px", zIndex: bubbles ? undefined : 1, ...wait }} data-body="">{shown.body}</div>
        ) : null}
      </div>
      <div className="shelf relative" data-ruled={under && !moving ? "" : undefined} style={{ visibility: shown.wait ? "hidden" : undefined }}>
        {shown.note ? <p key={shown.id} className="tip rise" data-out={leaving ? "" : undefined} style={{ position: "absolute", left: 24, right: 24, bottom: "100%", fontSize: 16, lineHeight: "23px", textAlign: "center", textWrap: "balance", "--i": 9 } as CSSProperties}>{shown.note}</p> : null}
        <Key disabled={!live} onClick={next}>{shown.cta ?? "Continue"}</Key></div>
    </>
  );
}
