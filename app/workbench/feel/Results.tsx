"use client";

/** What a first recording turns into: read, scored, its ums found, laid on the floor, and one stripe on his tail. */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Demos } from "@/components/demos/Demos";
import { COILED, MIDDLE, reach } from "@/components/demos/tail";
import { Floor } from "@/components/floor/Floor";
import { Tape, art } from "@/components/press/art";
import { Line, SLOTS } from "@/components/press/Line";
import { Ask, Key, Reel, Sheet, still, useBeats } from "@/components/press/parts";
import type { Layer } from "@/lib/floor";
import { haptic } from "@/lib/haptics";
import { playSound } from "@/lib/sound";
import { stretchesOf } from "./floors";
import { Foot, Go, TOP } from "./pieces";
import { TAKES, barsOf, clock, umSlots, type Take } from "./takes";

/** What each star was for: lib/metrics.ts starGoals, in its own words. */
const STAR_GOALS = ["20+ words", "Under 12 slips", "Under 4 slips"];
/** once through the recording, first word to last */
export const READ_MS = 2200;
/** ms: three stars, what they add up to, the number, what was counted, the way on. A tap skips to the end. */
const SCORE_AT = [160, 620, 1080, 1620, 1980, 2560, 3000];
const Rays = () => <span className="burst" aria-hidden="true"><svg viewBox="0 0 100 100">{[0, 60, 120, 180, 240, 300].map((a) => <path key={a} d="M50 6v9" stroke="currentColor" strokeWidth="6" strokeLinecap="round" transform={`rotate(${a + 30} 50 50)`} />)}</svg></span>;
/** where a star comes from: over his left paw, over his head, over his right paw, as parts of his own size */
const FROM: [number, number][] = [[0.1, 0.14], [0.46, -0.16], [0.74, 0.02]];

/** A star is caught over his paws, full size, and then goes to its seat. */
function Star({ i, him }: { i: number; him: React.RefObject<HTMLDivElement | null> }) {
  const el = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const seat = el.current?.getBoundingClientRect();
    const his = him.current?.getBoundingClientRect();
    if (!el.current || !seat || !his || still()) return;
    /* The stage may be drawn smaller than it is laid out (a phone on the plan's page). */
    const k = seat.width / (el.current.offsetWidth || 1) || 1;
    const x = (his.left + his.width * FROM[i][0] - seat.left - seat.width / 2) / k;
    const y = (his.top + his.height * FROM[i][1] - seat.top - seat.height / 2) / k;
    const there = `translate(${x}px, ${y}px)`;
    el.current.animate(
      [{ transform: `${there} scale(0.8)` }, { transform: `${there} scale(1.9)`, offset: 0.12 }, { transform: `${there} scale(1.6)`, offset: 0.24 }, { transform: `${there} scale(1.6)`, offset: 0.42, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }, { transform: "none" }],
      { duration: 860, fill: "backwards" },
    );
  }, [i, him]);
  return <span ref={el} className="lit"><Rays />{art.star}</span>;
}

/** The recording being read, and then what it came to. One screen: the line and Demos are where they were, and everything else arrives round them. */
export function Results({ take, scored, onNext }: { take: Take; /** false while it is still being read */ scored: boolean; onNext: () => void }) {
  return scored ? <Scored take={take} onNext={onNext} /> : <Reading take={take} />;
}

function Stage({ take, up, them, line, facts, him, pose }: { take: Take; up: ReactNode; them: number; line?: ReactNode; facts: ReactNode; him?: React.RefObject<HTMLDivElement | null>; pose: "listen" | "celebrate" }) {
  const { seconds, ums } = TAKES[take];
  const bars = useMemo(() => barsOf(take), [take]);
  const slots = useMemo(() => umSlots(take), [take]);
  return (
    <div className="flex flex-1 flex-col" style={{ padding: `${TOP} 16px 0`, minHeight: 0 }}>
      {up}
      <div className="flex-1" />
      <div ref={him} className="perch"><Demos pose={pose} size="min(138px, 17cqh)" /></div>
      <div style={{ position: "relative" }}>
        <Line bars={bars} ums={slots.slice(0, them)} counted height="min(96px, 11cqh)" tone={them < slots.length ? undefined : "var(--go-edge)"} label={`Your recording. ${ums.length} ums, at ${ums.map(clock).join(", ")}.`} />
        {line}
      </div>
      <div className="ends" aria-hidden="true"><span>0:00</span><span>{clock(seconds)}</span></div>
      <div className="flex" style={{ minHeight: "min(62px, 8cqh)", margin: "min(14px, 1.6cqh) 0 4px" }}>{facts}</div>
    </div>
  );
}

function Reading({ take }: { take: Take }) {
  const slots = useMemo(() => umSlots(take), [take]);
  const [them, setThem] = useState(0);
  useEffect(() => {
    if (still()) return setThem(slots.length);
    /* Each um is caught as he gets to it, in silence: a slip never has a sound. */
    const ids = slots.map((s, i) => window.setTimeout(() => setThem(i + 1), ((s + 1) / SLOTS) * READ_MS));
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [slots]);
  return (
    <>
      <Stage take={take} pose="listen" them={them} up={null} line={<span className="reads" style={{ "--ms": `${READ_MS}ms` } as CSSProperties} />}
        facts={<p className="tip" role="status" style={{ textWrap: "balance" }}>Reading {TAKES[take].words} words for ums, pauses and pace.</p>} />
      <Foot hidden><div className="flex flex-col" style={{ gap: 8 }}><Key>Continue</Key><Key tone="quiet">Every number</Key></div></Foot>
    </>
  );
}

function Scored({ take, onNext }: { take: Take; onNext: () => void }) {
  const him = useRef<HTMLDivElement>(null);
  const [all, setAll] = useState(false);
  const { score, ums, pace } = TAKES[take];
  const n = useBeats(SCORE_AT, (i) => {
    if (i < 3) { playSound((["star-1", "star-2", "star-3"] as const)[i]); haptic("starLand", { step: i }); }
    else if (i === 3) { playSound("three"); haptic("threeStars"); }
    else if (i === 4) { playSound("ding"); haptic("ding"); }
  });
  const digits = String(score).length;
  return (
    <>
      <Stage take={take} pose="celebrate" him={him} them={ums.length}
        up={
          <>
            <div className="stars" role="img" aria-label={`3 of 3 stars: ${STAR_GOALS.join(", ")}`} style={{ marginTop: "min(14px, 1.4cqh)" }}>
              {STAR_GOALS.map((g, i) => <span key={g}>{art.slot}{n > i ? <Star i={i} him={him} /> : null}</span>)}
            </div>
            <p style={{ font: "700 17px/24px var(--font-lexend)", color: "var(--gold-ink)", marginTop: 6, visibility: n ? undefined : "hidden" }}>{STAR_GOALS[Math.max(0, Math.min(n, 3) - 1)]}</p>
            <div key={n > 4 ? "in" : "out"} className={n > 4 ? "land" : ""} style={{ transformOrigin: "0 50%", marginTop: "min(18px, 1.9cqh)", visibility: n > 4 ? undefined : "hidden" }}>
              <p className="huge" style={{ "--big": digits > 3 ? "min(120px, 15cqh, 31cqw)" : "min(158px, 19.5cqh, 41cqw)", color: "var(--go)" } as CSSProperties}><Reel to={score} /></p>
              <p className="tip" style={{ fontSize: 19 }}>out of 1000</p>
            </div>
          </>
        }
        facts={
          <div className={`flex flex-1 ${n > 5 ? "rise" : ""}`} style={{ visibility: n > 5 ? undefined : "hidden" }}>
            <p className="fact"><b style={{ color: "var(--pink-ink)" }}>{ums.length}</b>ums</p>
            <p className="fact"><b style={{ color: "var(--good-ink)" }}>{pace}</b>words a minute</p>
          </div>
        } />
      <Foot><div className="flex flex-col" style={{ gap: 8 }}><Go after={0} ready={n >= SCORE_AT.length} onClick={onNext}>Continue</Go><Key tone="quiet" onClick={() => setAll(true)}>Every number</Key></div></Foot>
      {all ? <Every take={take} onClose={() => setAll(false)} /> : null}
    </>
  );
}

/** Every number that was counted, flat, and each one with what it is worth knowing. */
function Every({ take, onClose }: { take: Take; onClose: () => void }) {
  const { ums, pace, quiet } = TAKES[take];
  const longest = Math.max(...quiet.map(([a, b]) => b - a));
  const rows: [string, string, string, string][] = [
    ["Fillers", `${ums.length}`, "The first was your first word", "pink-ink"],
    ["Pausing", `${longest.toFixed(1)}s`, "Your longest quiet, at the end of a sentence", "blue"],
    ["Sentence restarts", "1", "You took one run-up", "amber"],
    ["Pace", `${pace}`, "Words a minute. 120 to 160 is easy to follow", "good-ink"],
    ["Variety", "61%", "Of your words were different ones", "violet-ink"],
  ];
  return (
    <Sheet label="Every number" onClose={onClose}>
      <h2 className="head" style={{ fontSize: 23, marginBottom: 6 }}>Every number</h2>
      {rows.map(([name, value, why, ink]) => (
        <div key={name} className="flex items-center" style={{ gap: 14, padding: "11px 0" }}>
          <span className="min-w-0" style={{ flex: 1 }}><b style={{ display: "block", font: "700 17px/23px var(--font-lexend)" }}>{name}</b><small className="tip" style={{ fontSize: 15, lineHeight: "21px" }}>{why}</small></span>
          <b style={{ font: "800 25px/30px var(--font-lexend)", letterSpacing: "-0.015em", color: `var(--${ink})` }}>{value}</b>
        </div>
      ))}
      <div style={{ height: 12 }} />
      <Key tone="plain" onClick={onClose}>Close</Key>
    </Sheet>
  );
}

/** What he heard: the words, with a key on each um so it can be heard again. */
export function Read({ take, onNext }: { take: Take; onNext: () => void }) {
  const { ums, heard } = TAKES[take];
  return (
    <>
      <div className="flex flex-1 flex-col overflow-y-auto" style={{ padding: `${TOP} 16px 18px`, minHeight: 0 }}>
        <div style={{ paddingTop: "min(14px, 1.6cqh)" }}><Ask count={ums.length} say={`**${ums.length} ums**, and the first one was your first word.`} /></div>
        <div className="flat rise" style={{ marginTop: 16, padding: 16, "--i": 5 } as CSSProperties}>
          <div className="flex items-center" style={{ gap: 10, flexWrap: "wrap" }}>
            <span style={{ font: "700 17px/22px var(--font-lexend)", flex: "1 0 auto" }}>Listen</span>
            {ums.map((u) => <Key key={u} size="s" tone="plain" style={{ "--on": "var(--pink-ink)" } as CSSProperties} aria-label={`Hear the um at ${clock(u)}`}><svg width="10" height="12" viewBox="0 0 18 20" aria-hidden="true" style={{ marginRight: -4 }}><path d="M2 2.6v14.8a1.4 1.4 0 0 0 2.1 1.2l12.3-7.4a1.4 1.4 0 0 0 0-2.4L4.1 1.4A1.4 1.4 0 0 0 2 2.6z" fill="currentColor" /></svg>{clock(u)}</Key>)}
          </div>
          <p style={{ font: "400 18px/31px var(--font-lexend)", marginTop: 14 }}>{heard}</p>
        </div>
        <div className="rise" style={{ marginTop: 22, padding: "0 4px", "--i": 9 } as CSSProperties}>
          <p style={{ font: "700 16px/22px var(--font-lexend)", color: "var(--go-ink)" }}>Tomorrow</p>
          <p style={{ font: "700 20px/28px var(--font-lexend)", letterSpacing: "-0.008em", marginTop: 4 }}>Start with silence. One breath, then your first word.</p>
        </div>
      </div>
      <Foot><Go onClick={onNext}>Continue</Go></Foot>
    </>
  );
}

/** The first thing ever laid on the bare floor. */
const ONE = stretchesOf(1);
export function Laid({ layers, onNext }: { layers: Layer[]; onNext: () => void }) {
  const [down, setDown] = useState(false);
  return (
    <>
      <div style={{ padding: `${TOP} 16px 18px`, minHeight: "min(150px, 19cqh)", boxSizing: "content-box" }}>
        {down ? (
          <div className="rise" style={{ paddingTop: "min(14px, 1.6cqh)" }}>
            <h1 className="under">Your first layer</h1>
            <p className="tip" style={{ marginTop: 6 }}>Every recording lays one, and you stand on all of them. The stones are your ums.</p>
          </div>
        ) : null}
      </div>
      <Floor layers={layers} stretches={ONE} roof={0} landing onDown={() => { setDown(true); playSound("round"); haptic("ding"); }} />
      <Foot><Go ready={down} after={700} onClick={onNext}>Continue</Go></Foot>
    </>
  );
}

/** The streak's sound and haptic hit 386 ms in, so they are started that long before the stripe does. */
const STRIPE_AT = 1115;
const SAYS: Record<number, string> = {
  1: "That gold stripe's yours.\nTalk tomorrow, get another.",
  2: "Two stripes.\nIt's a habit starting.",
  7: "A week, out loud.\nIt's as tall as I am.",
  30: "A month.\nI've had to wind it up.",
  100: "A hundred.\nI've lost my feet.",
  365: "A year, out loud.\nPlease send snacks.",
};
const sayFor = (days: number) => SAYS[days] ?? (days > 100 ? "It goes all the way round.\nSeveral times." : days > COILED ? "It won't fit beside me\nany more." : `${days} stripes.\nHeavier than they look.`);

/** The days in a row, on his tail. He stands on their floor, the stripe comes out, and the number turns over on the same frame. */
export function Days({ days, layers, onNext }: { days: number; layers: Layer[]; onNext: () => void }) {
  const n = useBeats([STRIPE_AT, STRIPE_AT + 620, STRIPE_AT + 1000]);
  useEffect(() => {
    const id = window.setTimeout(() => { playSound("streak"); haptic("streakDay"); }, still() ? 0 : STRIPE_AT - 386);
    return () => window.clearTimeout(id);
  }, []);
  const now = n ? days : days - 1;
  const digits = String(days).length;
  const coil = days > COILED;
  const words = (
    <div style={{ position: "relative", zIndex: 3, padding: `${TOP} 16px 0` }}>
      <div style={{ paddingTop: coil ? 0 : "min(26px, 3cqh)" }}>
        <p className="huge" style={{ "--big": coil ? "min(112px, 13.5cqh)" : digits > 1 ? "min(150px, 18cqh)" : "min(190px, 23cqh)", color: n ? "var(--go)" : "var(--ink-3)" } as CSSProperties}>{n ? <span key="now" className="land" style={{ display: "inline-block", transformOrigin: "20% 60%" }}>{days}</span> : now}</p>
        <h1 className="under" style={{ marginTop: 6 }}>{days === 1 ? "day" : "days in a row"}</h1>
        <p className={`tip ${n > 1 ? "rise" : ""}`} style={{ marginTop: 8, whiteSpace: "pre-line", visibility: n > 1 ? undefined : "hidden" }}>{sayFor(days)}</p>
      </div>
    </div>
  );
  return (
    <>
      {coil ? <>{words}<Coil days={now} of={days} /></> : <div className="relative flex flex-1 flex-col" style={{ minHeight: 0 }}><div style={{ position: "absolute", inset: "0 0 auto 0" }}>{words}</div><Floor layers={layers} days={now} tail size="min(186px, 23cqh)" pose={n ? "pleased" : "peek"} /></div>}
      <Foot><Go after={0} ready={n >= 3} onClick={onNext}>Continue</Go></Foot>
    </>
  );
}

/** Too long to stand beside him: the camera steps back until all of it is on the screen, with him in the middle of it. */
export function Coil({ days, of = days }: { days: number; of?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ w: 361, h: 400 });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const look = () => setRoom({ w: el.clientWidth, h: el.clientHeight });
    const watch = new ResizeObserver(look);
    watch.observe(el);
    look();
    return () => watch.disconnect();
  }, []);
  const k = Math.min(room.w - 20, room.h - 12) / 2 / reach(of);
  return <div ref={box} className="relative flex-1" style={{ minHeight: 0 }}><div style={{ position: "absolute", left: room.w / 2 - (MIDDLE[0] + 8) * k, top: room.h / 2 - MIDDLE[1] * k }}><Demos pose="proud" days={days} size={420 * k} /></div></div>;
}

/** The account, asked for as what it is: a name on a recording that has none. */
export function Save({ take, onNext }: { take: Take; onNext: () => void }) {
  return (
    <>
      <div className="flex flex-1 flex-col justify-center" style={{ padding: "0 22px" }}>
        <div className="rise" style={{ position: "relative", width: "min(290px, 36cqh)" }}>
          <Tape length="" />
          <div style={{ position: "absolute", left: "15%", right: "15%", top: "17%", height: "39%", display: "flex", flexDirection: "column", justifyContent: "center" }}>
            <b style={{ font: "800 min(42px, 5cqh)/1 var(--font-lexend)", letterSpacing: "-0.03em", color: "#f5600a" }}>{TAKES[take].score}</b>
            <span className="flex" style={{ font: "400 min(16px, 2cqh)/1.3 var(--font-lexend)", color: "#3a3633", alignItems: "flex-end", marginTop: 5 }}>This is<i style={{ flex: 1, margin: "0 5px 3px 6px", borderBottom: "2px solid #c9c4c0" }} />&rsquo;s</span>
          </div>
        </div>
        <h1 className="under rise" style={{ marginTop: "min(28px, 3.4cqh)", "--i": 3 } as CSSProperties}>Put your name on it</h1>
        <p className="tip rise" style={{ marginTop: 8, maxWidth: 300, "--i": 5 } as CSSProperties}>Right now only this phone can open your {TAKES[take].score}.</p>
      </div>
      <Foot><div className="flex flex-col" style={{ gap: 8 }}><Go onClick={onNext}>Add my name</Go><Key tone="quiet" onClick={onNext}>Later</Key></div></Foot>
    </>
  );
}
