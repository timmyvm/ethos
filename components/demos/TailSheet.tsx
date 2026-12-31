"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Overlay } from "@/components/ui/Overlay";
import { SheetHead } from "@/components/ui/SheetHead";
import { resting } from "@/lib/account-gate";
import { withFrom, type From } from "@/lib/back-from";
import { haptic } from "@/lib/haptics";
import type { Needs } from "@/lib/you";
import { useWidth } from "./use-width";
import { Demos, type DemosHandle } from "./Demos";
import { daySays, heldTail, type TailRun } from "./tail-days";
import { dayAt, drawn, lifted, strip, whole } from "./tail-lies";

const NONE: TailRun = { days: 0, best: 0, all: [] };
/** how long he goes on looking at a stripe nobody has moved on from */
const LOOKS_MS = 1600;
const hollow = (run: TailRun) => run.all.flatMap((d, i) => (d.how === "spoke" ? [] : [i]));

/**
 * All of his tail, along a strip as wide as what it is in: him at its root, a gold stripe
 * for each day in a row, and one that is only its edge for a day something covered and for
 * today until it is spoken. A picture: what it stands in is what is pressed. No page has it
 * now (You's tail lies in a booth with no panda at its root, components/you/Tail.tsx); the
 * bench of parts keeps it (app/workbench/pictures).
 *
 *   <button onClick={open}><TailStrip /> … </button>
 */
export function TailStrip({ run, height = 128, him = 88 }: { /** left out: what this phone last read */ run?: TailRun; height?: number; /** how tall he is */ him?: number }) {
  const uid = `s${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [box, w] = useWidth(361);
  const tail = useMemo(() => run ?? heldTail() ?? NONE, [run]);
  const lies = useMemo(() => strip(tail.all.length, w, height, him, hollow(tail)), [tail, w, height, him]);
  const svg = useMemo(() => ({ __html: drawn(lies, tail.all.length, hollow(tail), uid) }), [lies, tail, uid]);
  const spoke = tail.all[tail.all.length - 1]?.how === "spoke";
  return (
    <span ref={box} className="tail-lies" style={{ height }} aria-hidden="true">
      <svg width={lies.w} height={lies.h} dangerouslySetInnerHTML={svg} />
      <span style={{ left: lies.him.x, top: lies.him.y }}><Demos quiet pose={spoke ? "pleased" : "neutral"} days={-1} size={lies.him.size} /></span>
    </span>
  );
}

/**
 * The whole tail in a sheet, wherever it was pressed. Press a day and it comes up out of the
 * tail, the rest of it steps back, and the line under it says which day it was and opens what
 * was said on it. A thumb that goes along it goes from day to day, and through all twenty
 * eight of four weeks that are woven into one.
 *
 *   {tail ? <TailSheet onClose={() => setTail(false)} /> : null}
 */
export function TailSheet({ run, from, needs = null, onClose }: { /** left out: what this phone last read */ run?: TailRun; /** the tab a recording's way back goes to */ from?: From; /** what a guest who has had their one recording does before the next (lib/you.ts `tailSays`) */ needs?: Needs; onClose: () => void }) {
  const [tail] = useState(() => run ?? heldTail() ?? NONE);
  const n = tail.all.length;
  /* a run that has ended is not nothing: what it came to is the title, and a new one is what is next */
  const before = tail.days === 0 && tail.best > 0;
  const title = before ? `Best run, ${tail.best === 1 ? "1 day" : `${tail.best} days`}` : tail.days === 0 ? "No stripes yet" : tail.days === 1 ? "1 day" : `${tail.days} days in a row`;
  /* said in gold, and so not in the visit in which the support line came up (lib/account-gate.ts) */
  const longest = tail.days > 1 && tail.days >= tail.best;
  return (
    <Overlay label={title} onClose={onClose} className="w-full max-w-[var(--app)]">
      <div className="tail-sheet">
        <SheetHead onClose={onClose} title={<span className="large-title">{title}</span>} />
        {longest && resting() ? null : <p className="tip">{!n && before ? (needs ? `${needs}, talk, and a new one starts.` : "Talk today and a new one starts.") : n === 0 ? "Talk today and the first one goes on." : tail.days < tail.best ? `Best ${tail.best}` : longest ? <b className="tail-best">Your longest yet</b> : "Talk tomorrow and there are two."}</p>}
        <Whole tail={tail} from={from} />
      </div>
    </Overlay>
  );
}

function Whole({ tail, from }: { tail: TailRun; from?: From }) {
  const uid = `w${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [box, w] = useWidth(361);
  const n = tail.all.length;
  /* what the title, the line and the sheet's own edges leave of the phone */
  const [most] = useState(() => (typeof window === "undefined" ? 420 : Math.max(180, Math.min(420, window.innerHeight - 272))));
  const lies = useMemo(() => whole(n, w, most, hollow(tail)), [n, w, most, tail]);
  const svg = useMemo(() => ({ __html: drawn(lies, n, hollow(tail), uid) }), [lies, tail, n, uid]);
  const [at, setAt] = useState(n - 1);
  const drag = useRef<{ x: number; y: number; along: boolean } | null>(null);
  const day = tail.all[at];
  /* he looks at the one that has come up, and not until somebody has pressed one */
  const him = useRef<DemosHandle>(null);
  const up = useRef<SVGSVGElement>(null);
  const [pressed, setPressed] = useState(false);
  const one = useMemo(() => (day ? lifted(lies.shape, at) : null), [lies, at, day]);
  useEffect(() => {
    const b = pressed ? up.current?.querySelector("path")?.getBoundingClientRect() : undefined;
    if (!b) return;
    him.current?.look(b.left + b.width / 2, b.top + b.height / 2);
    const id = window.setTimeout(() => him.current?.look(null), LOOKS_MS);
    return () => window.clearTimeout(id);
  }, [at, pressed]);

  const pick = (i: number | null) => {
    if (i === null) return;
    setPressed(true);
    if (i === at) return;
    haptic("detent");
    setAt(i);
  };
  const under = (e: PointerEvent<HTMLElement>) => { const b = e.currentTarget.getBoundingClientRect(); return dayAt(lies.shape, n, e.clientX - b.left, e.clientY - b.top); };
  const down = (e: PointerEvent<HTMLElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, along: false };
    pick(under(e));
  };
  /* A pull down is the sheet's, and every other way is along the tail. Once a thumb is going along it, it may go anywhere, and the sheet hears nothing of it. */
  const move = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    if (!d.along) {
      const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
      if (Math.hypot(dx, dy) < 6) return;
      if (dy > Math.abs(dx)) { drag.current = null; return; }
      d.along = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    e.stopPropagation();
    pick(under(e));
  };
  const key = (e: KeyboardEvent) => {
    const to = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pick(Math.min(n - 1, Math.max(0, to)));
  };

  return (
    <>
      <div ref={box} className="tail-lies tail-whole booth" data-dark="" style={{ height: lies.h }} data-no-swipe="" onPointerDown={n ? down : undefined} onPointerMove={n ? move : undefined} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
        {...(n ? { role: "slider", tabIndex: 0, "aria-label": "Your days", "aria-valuemin": 1, "aria-valuemax": n, "aria-valuenow": at + 1, "aria-valuetext": daySays(day), onKeyDown: key } : { "aria-hidden": true })}>
        <svg className="tail-all" data-back={pressed ? "" : undefined} width={lies.w} height={lies.h} aria-hidden="true" dangerouslySetInnerHTML={svg} />
        <span style={{ left: lies.him.x, top: lies.him.y }}><Demos ref={him} pose={day && day.how !== "open" ? "pleased" : "neutral"} days={-1} size={lies.him.size} /></span>
        {/* It is one drawing the whole time, and goes with the thumb: a new one for each day would blink from one to the next. Not before a day has been pressed: until then the tail is as it lay on the page that opened this, today's empty stripe flush with it. */}
        {one && pressed ? <svg ref={up} className="tail-up" width={lies.w} height={lies.h} aria-hidden="true"><path d={one.gold} /><path d={one.white} data-empty={day.how === "spoke" ? undefined : ""} /></svg> : null}
      </div>
      {day ? (
        <p className="tail-said">
          <span key={at} className="tail-says" aria-hidden="true">{daySays(day)}</span>
          {day.rep && day.opens ? <Link href={withFrom(`/rep/${day.rep}`, from)} prefetch={false} className="text-link">Open it</Link> : null}
        </p>
      ) : null}
    </>
  );
}
