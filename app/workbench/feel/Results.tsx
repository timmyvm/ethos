"use client";

/** What a recording turns into: read, scored, its ums found, a groove on the record, and one stripe on his tail. */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Demos } from "@/components/demos/Demos";
import { BigTail } from "@/components/demos/BigTail";
import { COILED, MIDDLE, reach } from "@/components/demos/tail";
import { art } from "@/components/press/art";
import { Line, SLOTS } from "@/components/press/Line";
import { Ask, Key, Reel, Sheet, still, useBeats } from "@/components/press/parts";
import { haptic } from "@/lib/haptics";
import { playSound } from "@/lib/sound";
import { Disc } from "@/components/record/Disc";
import { BAND, PER_RECORD, bars } from "@/lib/record";
import { recordAt, umsIn } from "./Home";
import { Foot, Go, TOP } from "./pieces";
import { TAKES, barsOf, clock, grooveOfTake, umSlots, type Take } from "./takes";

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
  const voice = useMemo(() => barsOf(take), [take]);
  const slots = useMemo(() => umSlots(take), [take]);
  return (
    <div className="flex flex-1 flex-col" style={{ padding: `${TOP} 16px 0`, minHeight: 0 }}>
      {up}
      <div className="flex-1" />
      <div ref={him} className="perch"><Demos pose={pose} size="min(138px, 17cqh)" /></div>
      <div style={{ position: "relative" }}>
        <Line bars={voice} ums={slots.slice(0, them)} counted height="min(96px, 11cqh)" tone={them < slots.length ? undefined : "var(--go-edge)"} label={`Your recording. ${ums.length} ums, at ${ums.map(clock).join(", ")}.`} />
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

/** How it's coming along, from the only person who has heard all of it. Each of these is said once, on its own recording. */
const ONCE: { [recording: number]: string } = {
  1: "Your first groove. It breaks where you paused, and the white marks are your ums.",
  2: "Two grooves. It’s a very short album.",
  3: "Three. I’ve started humming.",
  5: "Five. I’d buy that.",
  9: "Nine. That’s a whole ring.",
  12: "Side A’s coming along.",
  18: "Two rings. I’ve made shelf space.",
  24: "My neighbours know every word.",
  27: "Three rings. The needle’s worn.",
  36: "Four rings. Nine more for gold.",
  46: "The difficult second album.",
  100: "A hundred. They’ll want a box set.",
};
const ANY = ["I’ll play that one again.", "I’ve turned it up.", "Same voice, new groove.", "That’s going round my head all day."];
/** The number a record is for: how many ums the first nine had, and how many the last nine have. Only ever said when it is fewer. */
function noteFor(recordings: number, on: ReturnType<typeof recordAt>): string {
  const [first, now] = [umsIn(on.grooves.slice(0, BAND)), umsIn(on.grooves.slice(-BAND))];
  const fewer = on.cut >= 2 * BAND && now < first;
  if (on.cut === PER_RECORD) return fewer ? `${recordings} recordings. ${first} ums in this record’s first nine, ${now} in its last.` : `${recordings} recordings, and every groove on it is you.`;
  return ONCE[recordings] ?? (fewer && recordings % 2 ? `${first} ums in this record’s first nine. ${now} in your last nine.` : ANY[recordings % ANY.length]);
}
/** The line from the score comes down, curls up and goes on the record, and what he thinks of it is where the line was. */
export function Cut({ recordings, on, onNext }: { recordings: number; on: ReturnType<typeof recordAt>; onNext: () => void }) {
  /** ms until there is anywhere to go, once it is on */
  const [cut, setCut] = useState<number | null>(null);
  const line = useRef<HTMLDivElement>(null);
  const full = on.cut === PER_RECORD;
  const band = on.cut % BAND === 0;
  return (
    <>
      {/* room for the words before they are here, so the record never moves when they come */}
      <div style={{ padding: `${TOP} 16px 0` }}>
        <div ref={line} style={{ minHeight: "min(140px, 22cqh)" }}>
          {cut !== null ? (
            <div className="rise" style={{ paddingTop: "min(14px, 1.6cqh)" }}>
              <h1 className="under">{full ? "That’s gone gold" : "That’s on the record"}</h1>
              <p className="tip" style={{ marginTop: 6, textWrap: "balance" }}>{noteFor(recordings, on)}</p>
            </div>
          ) : null}
        </div>
      </div>
      <div className="rc-deck">
        <Disc grooves={on.grooves} gold={on.golds} cutting from={line} label={`Recording ${recordings}, on your record`} onCut={(hurried) => { setCut(hurried ? 340 : full ? 1500 : 620); playSound(full ? "mastered" : band ? "round" : "ding"); haptic(full ? "mastered" : band ? "roundWon" : "ding"); }}><b>{recordings}</b></Disc>
      </div>
      <div style={{ height: "min(26px, 3cqh)" }} />
      {/* gold goes all the way round before there is anywhere to go */}
      <Foot><Go ready={cut !== null} after={cut ?? 0} onClick={onNext}>Continue</Go></Foot>
    </>
  );
}

/** The streak's sound and haptic hit 386 ms in, so they are started that long before the stripe does. */
const STRIPE_AT = 1115;
const SAYS: Record<number, string> = {
  1: "That gold stripe’s yours.\nTalk tomorrow, get another.",
  2: "Two stripes.\nIt’s a habit starting.",
  7: "A week, out loud.\nIt’s as tall as I am.",
  30: "A month.\nI’ve had to wind it up.",
  100: "A hundred.\nI’ve lost my feet.",
  365: "A year, out loud.\nPlease send snacks.",
};
const sayFor = (days: number) => SAYS[days] ?? (days > 100 ? "It goes all the way round.\nSeveral times." : days > COILED ? "It won’t fit beside me\nany more." : `${days} stripes.\nHeavier than they look.`);

/** The days in a row, on his tail. The stripe comes out of the end of it, and the number turns over on the same frame. */
export function Days({ days, onNext }: { days: number; onNext: () => void }) {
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
      {coil ? <>{words}<Coil days={now} of={days} /></> : <div className="relative flex flex-1 flex-col" style={{ minHeight: 0 }}><div style={{ position: "absolute", inset: "0 0 auto 0" }}>{words}</div><Stand days={now} struck={n > 0} /></div>}
      <Foot><Go after={0} ready={n >= 3} onClick={onNext}>Continue</Go></Foot>
    </>
  );
}

/** Him on the bare floor, with all of his tail: along it and up the side of the phone. */
function Stand({ days, struck }: { days: number; struck: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const him = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ w: 393, h: 640, size: 186 });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const look = () => setRoom({ w: el.clientWidth, h: el.clientHeight, size: him.current?.offsetWidth ?? 186 });
    const watch = new ResizeObserver(look);
    watch.observe(el);
    look();
    return () => watch.disconnect();
  }, []);
  const { w, h, size } = room;
  const k = size / 186;
  const feet = Math.round(h - 40 * k);
  /* A new stripe comes out of him with some force. */
  const wore = useRef(days);
  useEffect(() => {
    const before = wore.current;
    wore.current = days;
    if (days <= before || still()) return;
    him.current?.animate([{ transform: "none" }, { transform: "scale(1.07, 0.92)", offset: 0.16 }, { transform: "scale(0.955, 1.065)", offset: 0.42 }, { transform: "scale(1.02, 0.98)", offset: 0.72 }, { transform: "none" }], { duration: 560, easing: "ease-out" });
  }, [days]);
  return (
    <div ref={box} className="relative flex-1" style={{ minHeight: 0, overflow: "hidden" }}>
      <span className="bare" data-on="" style={{ top: feet }} aria-hidden="true" />
      <BigTail days={days} w={w} feet={feet} k={k} cx={12 + size / 2} />
      <div ref={him} style={{ position: "absolute", left: 12, top: feet - size * (430 / 420), width: "min(186px, 23cqh)", transformOrigin: "50% 95.5%", zIndex: 2 }}><Demos pose={struck ? "pleased" : "peek"} days={-1} size="100%" /></div>
    </div>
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

/** The account, asked for as what it is: a name on a record that has none. */
export function Save({ take, onNext }: { take: Take; onNext: () => void }) {
  /* the groove they have just cut, close up */
  const mine = useMemo(() => bars(grooveOfTake(take), 172, 32, -90), [take]);
  return (
    <>
      <div className="flex flex-1 flex-col justify-center" style={{ padding: "0 16px" }}>
        <div className="rise" style={{ position: "relative", width: "min(300px, 37cqh)", aspectRatio: "1" }}>
          <svg viewBox="0 0 400 400" width="100%" height="100%" aria-hidden="true" fill="none" strokeLinecap="round">
            <circle cx="200" cy="200" r="199" fill="#2a2523" />
            <path d={mine.quiet} stroke="#ff4d90" strokeWidth="3.4" /><path d={mine.talk} stroke="#ff4d90" strokeWidth="5" /><path d={mine.ums} stroke="#fff" strokeWidth="5" />
            <circle cx="200" cy="200" r="145" fill="#f5600a" /><circle cx="200" cy="200" r="136" stroke="#fff" strokeOpacity=".45" strokeWidth="2.6" />
          </svg>
          <div className="flex flex-col items-center justify-center" style={{ position: "absolute", inset: 0, color: "#fff" }}>
            <b style={{ font: "800 min(62px, 7.6cqh)/1 var(--font-lexend)", letterSpacing: "-0.04em" }}>{TAKES[take].score}</b>
            <span className="flex" style={{ font: "700 min(20px, 2.5cqh)/1.2 var(--font-lexend)", alignItems: "flex-end", gap: 8, marginTop: "min(14px, 1.7cqh)", width: "46%" }}>by<i style={{ flex: 1, marginBottom: 4, borderBottom: "3px solid rgb(255 255 255 / .8)" }} /></span>
          </div>
        </div>
        <h1 className="under rise" style={{ marginTop: "min(28px, 3.4cqh)", "--i": 3 } as CSSProperties}>Put your name on it</h1>
        <p className="tip rise" style={{ marginTop: 8, maxWidth: 300, "--i": 5 } as CSSProperties}>Right now only this phone can open your {TAKES[take].score}.</p>
      </div>
      <Foot><div className="flex flex-col" style={{ gap: 8 }}><Go onClick={onNext}>Add my name</Go><Key tone="quiet" onClick={onNext}>Later</Key></div></Foot>
    </>
  );
}
