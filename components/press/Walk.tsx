"use client";

/**
 * The walk: one stage that never empties.
 *
 * Demos is on it from the first line to the last. He stands in the middle for
 * a line on its own, and walks to the corner when there is something to
 * answer; nothing cuts. What he says grows out of him, from the tail. What you
 * answer slides in from the right and leaves to the left.
 *
 * The key at the foot is one object the whole way. Press it and it goes down
 * and stays down, grey, while the next line arrives; it comes up again when he
 * has finished (a statement) or when you have answered (a question). So moving
 * on is felt as one physical event, never as a tap and then a wait.
 *
 * Timings are Duolingo's own order of play, a little quicker (docs/duo/plan.md).
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Demos, type DemosHandle, type DemosPose } from "@/components/demos/Demos";
import { BackIcon, Bubble, Key, Meter } from "./parts";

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
  /** a wait with something to read: no bubble, no key, it moves on by itself */
  wait?: { head: string; line: string; ms: number };
}

const OUT_MS = 240;
const MOVE_MS = 560;
/** how long into his walk his bubble starts */
const LATE_MS = 400;
const BIG = 184;
const SMALL = 106;

export function Walk({ step, beat = 0, onNext, onBack }: { step: WalkStep; beat?: number; onNext: () => void; onBack: () => void }) {
  const [shown, setShown] = useState(step);
  const [leaving, setLeaving] = useState<0 | 1 | -1>(0);
  const [said, setSaid] = useState(false);
  const [talking, setTalking] = useState(true);
  /** he has further to go when he changes places, so his line waits for him */
  const [late, setLate] = useState(0);
  const him = useRef<DemosHandle>(null);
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

  // A new step: what is there leaves, then the next line arrives. The same step with new words (his reply) changes in place.
  useEffect(() => {
    if (step.id === shown.id) { setShown(step); return; }
    setLeaving(way.current);
    const id = window.setTimeout(() => {
      setSaid(false);
      setTalking(true);
      setLeaving(0);
      setLate(step.at !== shown.at ? LATE_MS : 0);
      setShown(step);
    }, OUT_MS);
    return () => window.clearTimeout(id);
  }, [step, shown.id, shown.at]);
  useEffect(() => { if (beat) { him.current?.beat("note"); setTalking(true); } }, [beat]);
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
  const done = useCallback(() => { setTalking(false); setSaid(true); }, []);
  const next = () => { way.current = 1; onNext(); };
  const back = () => { way.current = -1; onBack(); };

  const middle = shown.at === "middle";
  const size = middle ? BIG : SMALL;
  /* air under the bar where the phone has it to give */
  const lead = room.h > 600 ? 18 : room.h > 520 ? 10 : 4;
  const x = middle ? (room.w - BIG) / 2 : 16;
  const y = middle ? Math.round((shown.wait ? 0.3 : 0.38) * room.h) : lead;
  const live = !moving && shown.ready !== false && (said || shown.ready === true);
  const barShown = shown.bar !== undefined;
  const wait = { "--late": `${late}ms` } as CSSProperties;

  return (
    <>
      <div className="flex items-center" style={{ gap: 18, padding: "calc(max(env(safe-area-inset-top), var(--head, 0px)) + 8px) 16px 0", minHeight: 44, boxSizing: "content-box" }}>
        <button type="button" className="ico" aria-label="Back" onClick={back} style={{ visibility: shown.wait ? "hidden" : undefined }}><BackIcon /></button>
        <div className="flex flex-1" style={{ opacity: barShown ? 1 : 0, transition: "opacity 260ms" }}><Meter value={shown.bar ?? 0.03} label="How far through" /></div>
      </div>
      <div ref={stage} className="relative flex-1 overflow-hidden">
        <div style={{ position: "absolute", left: 0, top: 0, width: BIG, transformOrigin: "0 0", transform: `translate(${x}px, ${y}px) scale(${size / BIG})`, transition: `transform ${MOVE_MS}ms cubic-bezier(0.5, 0, 0.18, 1)`, zIndex: 2 }}>
          <Demos ref={him} pose={shown.pose} size={BIG} talking={talking && !moving && !shown.wait} arrive />
        </div>
        {shown.say && !shown.wait ? (
          <div
            key={`${shown.id}-${shown.at}`}
            className="grow"
            data-from={middle ? "down" : "left"}
            data-out={leaving ? "" : undefined}
            style={middle
              ? { position: "absolute", left: 0, right: 0, bottom: room.h - y + 16, display: "flex", justifyContent: "center", padding: "0 24px", ...wait }
              : { position: "absolute", left: 16 + SMALL + 16, right: 16, top: lead, height: SMALL / (420 / 450), display: "flex", alignItems: "center", ...wait }}
          >
            <Bubble say={shown.say} tail={middle ? "down" : "left"} from={said ? 0 : late + 260} onDone={done} style={middle ? { maxWidth: 296 } : undefined} />
          </div>
        ) : null}
        {shown.wait ? (
          <div className="rise" data-out={leaving ? "" : undefined} role="status" style={{ position: "absolute", left: 40, right: 40, top: y + BIG / (420 / 450) + 22, textAlign: "center", "--i": 6 } as CSSProperties}>
            <p className="caps" style={{ color: "var(--ink-3)", fontSize: 17 }}>{shown.wait.head}...</p>
            <p style={{ font: "400 18px/28px var(--font-lexend)", color: "var(--ink-2)", marginTop: 10, textWrap: "balance" }}>{shown.wait.line}</p>
          </div>
        ) : null}
        {shown.body ? (
          <div ref={answers} key={shown.id} className="slide overflow-y-auto" data-way={way.current} data-out={leaving ? "" : undefined} style={{ position: "absolute", inset: `${SMALL / (420 / 450) + lead + 8}px 0 0`, padding: "8px 16px 18px", ...wait }} data-body="">{shown.body}</div>
        ) : null}
      </div>
      <div className="shelf" data-ruled={under && !moving ? "" : undefined} style={{ visibility: shown.wait ? "hidden" : undefined }}><Key disabled={!live} onClick={next}>{shown.cta ?? "Continue"}</Key></div>
    </>
  );
}
