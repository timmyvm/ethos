"use client";

/**
 * The three things that are only Ethos's, each doing what it does in the app
 * the first time it is on the screen: a line stands up into a voice, a record
 * fills and goes gold, his tail grows a stripe a day. They are the app's own
 * parts, handed an example (example.ts), and each plays once.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { BigTail } from "@/components/demos/BigTail";
import { Demos } from "@/components/demos/Demos";
import { Line, SLOTS } from "@/components/press/Line";
import { still } from "@/components/press/still";
import { Disc, Gold } from "@/components/record/Disc";
import { PER_RECORD, type Groove } from "@/lib/record";
import { TAKE, UM_SLOTS, VOICE, aRecord } from "./example";

/** True once so much of it has been on the screen. */
function useSeen<T extends Element>(share: number): [RefObject<T | null>, boolean] {
  const el = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!el.current || seen) return;
    const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) setSeen(true); }, { threshold: share });
    watch.observe(el.current);
    return () => watch.disconnect();
  }, [seen, share]);
  return [el, seen];
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, "0")}`;

/** How long the minute takes to be said. */
const SAY_MS = 2600;
const FACTS: readonly [value: number, what: string, ink: string][] = [
  [TAKE.ums.length, "ums", "var(--pink-ink)"],
  [TAKE.pace, "words a minute", "var(--good-ink)"],
  [TAKE.score, "out of 1000", "var(--ink)"],
];

/** A row of dots, somebody talking, and what was counted in it. */
export function Voice() {
  const [el, seen] = useSeen<HTMLDivElement>(0.6);
  const [to, setTo] = useState(0);
  const [facts, setFacts] = useState(0);
  useEffect(() => {
    if (!seen) return;
    if (still()) { setTo(SLOTS); setFacts(FACTS.length); return; }
    let raf = 0;
    const t0 = performance.now() + 260;
    const ids = FACTS.map((_, i) => window.setTimeout(() => setFacts(i + 1), 260 + SAY_MS + 320 + i * 260));
    const step = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - t0) / SAY_MS));
      setTo(Math.round(p * SLOTS));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); ids.forEach((id) => window.clearTimeout(id)); };
  }, [seen]);
  return (
    <div ref={el} className="about-voice">
      <Line bars={VOICE} to={to} ums={UM_SLOTS} counted height="var(--tall)" className="about-line" label={`An example recording. ${TAKE.ums.length} ums, at ${TAKE.ums.map(clock).join(", ")}.`} />
      <div className="ends" aria-hidden="true"><span>0:00</span><span>an example</span><span>{clock(TAKE.seconds)}</span></div>
      <div className="mt-4 flex gap-3">
        {FACTS.map(([value, what, ink], i) => (
          <p key={what} className={`fact ${i < facts ? "land" : "invisible"}`} style={{ transformOrigin: "0 50%" }}><b style={{ color: ink }}>{value}</b>{what}</p>
        ))}
      </div>
    </div>
  );
}

/** The line has stood up; it has been seen on the record; the rest go on; and the gold goes once round. */
const STOOD_MS = 1750;
const SEEN_MS = 900;
const FILL_MS = 2300;
const GILD_MS = 1000;
type Act = "empty" | "line" | "cut" | "fill" | "gild" | "gold";

/**
 * What its words say, in the order they say it. One recording stands up as a
 * line, comes down, bends round and is a groove; the rest of the forty five go
 * on after it; and it goes gold.
 */
export function Record() {
  const [el, seen] = useSeen<HTMLDivElement>(0.6);
  const all = useMemo(aRecord, []);
  const [act, setAct] = useState<Act>("empty");
  const [n, setN] = useState(1);
  const line = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!seen) return;
    if (still()) { setN(PER_RECORD); setAct("gold"); return; }
    setAct("line");
    const id = window.setTimeout(() => setAct("cut"), STOOD_MS);
    return () => window.clearTimeout(id);
  }, [seen]);
  /* from the instant the first one is on */
  const [cut, setCut] = useState(false);
  useEffect(() => {
    if (!cut) return;
    let raf = 0;
    const ids: number[] = [];
    const t0 = performance.now() + SEEN_MS;
    const step = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - t0) / FILL_MS));
      if (p > 0) { setAct("fill"); setN(1 + Math.round(p ** 1.5 * (PER_RECORD - 1))); }
      if (p < 1) { raf = requestAnimationFrame(step); return; }
      ids.push(window.setTimeout(() => setAct("gild"), 160), window.setTimeout(() => setAct("gold"), 160 + GILD_MS));
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); ids.forEach((id) => window.clearTimeout(id)); };
  }, [cut]);
  const label = `An example record. ${PER_RECORD} recordings, and it has gone gold.`;
  const on = act !== "empty" && act !== "line";
  return (
    <div ref={el} className="about-record">
      {/* where it stands until it is cut: the record takes it from here */}
      <Line ref={line} bars={VOICE} to={act === "empty" ? 0 : SLOTS} ums={UM_SLOTS} height={74} tone="var(--voice-2)" className="about-first" style={{ visibility: act === "line" ? undefined : "hidden" }} />
      <div className="rc-deck">
        {on ? (
          <Disc key="on" grooves={all.slice(0, n)} cutting={act === "cut"} plain={act !== "gold"} from={line} onCut={() => setCut(true)} pose={act === "gild" || act === "gold" ? "celebrate" : "listen"} label={label}>
            {act === "gild" ? <span className="about-gilt"><Gold grooves={all} /></span> : null}
            <b style={{ animation: "none", position: "relative" }}>{n}</b>
          </Disc>
        ) : <Disc key="empty" grooves={NONE} pose="listen" label={label}>{null}</Disc>}
      </div>
    </div>
  );
}
const NONE: Groove[] = [];

const DAYS = 9;
const DAY_MS = 560;

/** Him on the ground with his tail along it and up the side, and one more stripe a day. */
export function Tail() {
  const [el, seen] = useSeen<HTMLDivElement>(0.6);
  const [days, setDays] = useState(0);
  const him = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const [room, setRoom] = useState<{ w: number; h: number; size: number } | null>(null);
  useLayoutEffect(() => {
    const box = el.current;
    if (!box) return;
    const look = () => setRoom({ w: box.clientWidth, h: box.clientHeight, size: him.current?.offsetWidth ?? 150 });
    const watch = new ResizeObserver(look);
    watch.observe(box);
    look();
    return () => watch.disconnect();
  }, [el]);
  useEffect(() => {
    if (!seen) return;
    if (still()) return setDays(DAYS);
    const ids = Array.from({ length: DAYS }, (_, i) => window.setTimeout(() => setDays(i + 1), 300 + i * DAY_MS));
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [seen]);
  /* it is there the whole time and jumps as it changes: one that landed afresh each day would blink nine times */
  useEffect(() => {
    if (days && !still()) count.current?.animate([{ transform: "scale(0.9)" }, { transform: "scale(1.078)", offset: 0.34 }, { transform: "none" }], { duration: 215, easing: "ease-out" });
  }, [days]);
  const size = room?.size ?? 150;
  const k = size / 186;
  const feet = room ? Math.round(room.h - 2) : 0;
  return (
    <div ref={el} className="about-tail" role="img" aria-label={`An example. ${DAYS} days in a row, and a tail with ${DAYS} gold stripes on it.`}>
      <p className="huge" aria-hidden="true" style={{ color: days ? "var(--ink)" : "var(--ink-3)" }}><span ref={count} style={{ display: "inline-block", transformOrigin: "20% 60%" }}>{days}</span></p>
      <p className="under" aria-hidden="true">{days === 1 ? "day" : "days in a row"}</p>
      {room ? <BigTail days={days} w={room.w} feet={feet - 13 * k} k={k} cx={size / 2} /> : null}
      <div ref={him} className="about-him-stands"><Demos pose={days ? "pleased" : "peek"} days={-1} size="100%" /></div>
      <span className="bare" data-on="" style={{ bottom: 0 }} aria-hidden="true" />
    </div>
  );
}
