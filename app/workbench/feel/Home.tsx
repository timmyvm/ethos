"use client";

/** The two tabs the prototype has: the record, and a dull page to show that dull pages belong too. */

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Face, Single, art } from "@/components/press/art";
import { Key, Sheet, still } from "@/components/press/parts";
import { Disc, Gold } from "@/components/record/Disc";
import { haptic } from "@/lib/haptics";
import { PER_RECORD, nextUp, type Groove } from "@/lib/record";
import { playSound } from "@/lib/sound";
import { TOP } from "./pieces";
import { Mic } from "./Recorder";
import { LESSONS, SKILLS, acted, whereAt } from "./records";

/** A person on one day: how many recordings they have made, how many days in a row, and today's number. */
export interface Life { recordings: number; days: number; score: number }
const FIRST = 612;
/** Example lives, so the record can be seen on the day it is about. Day 1 is whatever they have just done. */
export const LIVES: { [day: number]: Life } = { /* somebody who said "Not now" to the first one */ 0: { recordings: 0, days: 0, score: 0 }, 1: { recordings: 1, days: 1, score: FIRST }, 2: { recordings: 2, days: 2, score: 618 }, 3: { recordings: 3, days: 3, score: 615 }, 5: { recordings: 5, days: 5, score: 629 }, 9: { recordings: 9, days: 3, score: 641 }, 12: { recordings: 12, days: 6, score: 655 }, 40: { recordings: 38, days: 11, score: 738 }, 58: { recordings: 45, days: 22, score: 771 }, 90: { recordings: 82, days: 24, score: 779 }, 365: { recordings: 311, days: 41, score: 846 }, 59: { recordings: 46, days: 23, score: 772 }, 120: { recordings: 104, days: 12, score: 790 }, 180: { recordings: 158, days: 30, score: 812 }, 240: { recordings: 205, days: 18, score: 824 }, 300: { recordings: 251, days: 33, score: 835 }, /* a year without a gap, for the picture of his tail */ 366: { recordings: 372, days: 365, score: 871 } };
const YEAR = acted(376);
/** The record that is on after this many recordings, the newest groove being the one they have just made here. */
export function recordAt(recordings: number, made?: Groove) {
  const at = whereAt(recordings);
  const grooves = YEAR.slice(recordings - at.cut, recordings);
  /* what they said is their own; what it was for is the day it was said on */
  if (made && grooves.length) grooves.push({ ...made, hue: grooves.pop()!.hue });
  return { ...at, grooves };
}
const TOPICS = ["The best advice you ignored", "A rule you'd scrap tomorrow", "What makes a good apology", "The last thing you changed your mind about", "Whether small talk is a skill", "Something everyone gets wrong about your job"];

/** Going from one day to another is watched, not cut to: every groove in between goes on along the way. */
function useLife(to: Life): Life {
  const [now, setNow] = useState(to);
  const at = useRef(to);
  useEffect(() => {
    const from = at.current;
    if (from.recordings === to.recordings || still()) { at.current = to; return setNow(to); }
    let raf = 0;
    const t0 = performance.now();
    const ms = 900 + 1500 * Math.min(1, Math.abs(to.recordings - from.recordings) / 200);
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      const e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
      const mid = (k: keyof Life) => Math.round(from[k] + (to[k] - from[k]) * e);
      at.current = p < 1 ? { recordings: mid("recordings"), days: mid("days"), score: mid("score") } : to;
      setNow(at.current);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return now;
}

/** His tail on its own, which happens to be the shape of a comma: up when they have spoken today, lying down when they have not. */
const COMMA = "M16.1 46 9.6 38.1Q15.1 36 18.3 32.4Q21.5 28.8 21.5 26.3Q21.5 25.2 21 23.9Q20.4 22.6 18.1 21.2Q15 19.2 13.7 16.9Q12.5 14.6 12.5 11.7Q12.5 7.2 15.8 4.6Q19.2 2 24.4 2Q28.3 2 31.5 4.1Q34.7 6.2 36.5 10Q38.4 13.8 38.4 18.7Q38.4 23.2 36.8 27.5Q35.2 31.7 32.1 35.5Q29.1 39.2 25 41.9Q20.9 44.6 16.1 46Z";
const TailMark = ({ up }: { up: boolean }) => (
  <svg width="27" height="27" viewBox="4 0 46 48" aria-hidden="true" style={{ display: "inline-block", verticalAlign: -5, transform: up ? undefined : "rotate(80deg)" }}>
    <clipPath id="tail-mark"><path d={COMMA} /></clipPath>
    <g clipPath="url(#tail-mark)"><path d="M0 0h52v50H0z" fill="#ec6438" /><path d="M0 0h52v14.5L10 21z" fill="var(--demos-dark,#6e2518)" /><path d="M16 24.5 42 20v6.8L18 32.5zM10 35l24-1.5-5 7.5-17 1z" fill="#ffc21a" /></g>
  </svg>
);

export function Home({ made, life, fresh, note, onStart, children }: {
  /** the groove they have just cut, or nothing for somebody who came in another way */
  made?: Groove;
  life: Life;
  /** straight from the introduction: there is one groove, and they know whose it is */
  fresh: boolean;
  /** a recording is waiting for a connection */
  note: boolean;
  onStart: (topic: string) => void;
  /** the tab bar */
  children: ReactNode;
}) {
  const now = useLife(life);
  /* the newest while they are on the day they made it; on the way to another day it is one of many */
  const on = useMemo(() => recordAt(now.recordings, now.recordings === life.recordings ? made : undefined), [now.recordings, life.recordings, made]);
  const [topic, setTopic] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const up = now.score - FIRST;
  const none = !now.recordings;
  return (
    <>
      <header className="flex items-baseline" style={{ justifyContent: "space-between", padding: `${TOP} 16px 0` }}>
        <p style={{ whiteSpace: "nowrap" }}><b style={{ font: "800 26px/34px var(--font-lexend)", letterSpacing: "-0.03em", color: "var(--go)" }}>{none ? "ethos" : now.score}</b>{none ? null : <span className="tip" style={{ fontSize: 16, marginLeft: 7 }}>Ethos{up > 0 ? `, up ${up}` : ""}</span>}</p>
        <p style={{ whiteSpace: "nowrap", visibility: none ? "hidden" : undefined }}><TailMark up /><b style={{ font: "800 20px/34px var(--font-lexend)", letterSpacing: "-0.01em", margin: "0 6px 0 7px" }}>{now.days}</b><span className="tip" style={{ fontSize: 16 }}>{now.days === 1 ? "day" : "in a row"}</span></p>
      </header>
      {/* room for two lines whatever the topic is, and a long one is set smaller, so the record never moves when it changes */}
      <div className="flex" style={{ alignItems: "flex-start", gap: 12, minHeight: "calc(min(27px, 3.6cqh) * 2.48 + 24px)", boxSizing: "content-box", padding: "min(14px, 1.6cqh) 16px 4px" }}>
        <div className="min-w-0 flex-1">
          <p className="tip" style={{ fontSize: 16, lineHeight: "22px" }}>Talk for a minute about</p>
          <h1 key={topic} className={`head ${topic ? "rise" : ""}`} style={{ marginTop: 2, fontSize: TOPICS[topic].length > 32 ? "min(22px, 3cqh)" : undefined }}>{TOPICS[topic]}</h1>
        </div>
        <Key tone="plain" size="sq" aria-label="Another topic" onClick={() => { playSound("tick"); setTopic((t) => (t + 1) % TOPICS.length); }}><svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8.5h13.5M14 4.5l4 4-4 4M20 15.5H6.5M10 11.5l-4 4 4 4" /></svg></Key>
      </div>
      <div className="rc-deck">
        <Disc key={on.no} rise={fresh} grooves={on.grooves} gold={on.gold} pose={fresh ? "proud" : "neutral"} label={`Talk for a minute about: ${TOPICS[topic]}`} onPress={() => onStart(TOPICS[topic])} onGold={() => setOpen("shelf")}>
          <span><Mic />Talk</span>
        </Disc>
      </div>
      <div className="relative">
        {note ? <div className="note" role="status"><span style={{ width: 46, flex: "none" }}><Single length="1:02" /></span><span><b>1:02 is safe on this phone</b><small>It sends itself when you&rsquo;re back online.</small></span></div> : null}
        <div style={{ padding: "min(14px, 1.6cqh) 16px min(10px, 1.2cqh)" }}>
          <button type="button" data-press="row" className="up-next" onClick={() => setOpen(on.skill.id)}>
            <i style={{ background: `var(--cut-dot-${on.skill.hue})` }} aria-hidden="true" />
            <span className="min-w-0"><b>{none ? "Nothing on it yet" : `${now.recordings} ${now.recordings === 1 ? "recording" : "recordings"}`}</b><small>{none ? "Your first minute is the first groove" : nextUp(on.cut, on.left, on.skill.name)}</small></span>
            <svg width="10" height="17" viewBox="0 0 11 18" fill="none" stroke="var(--ink-3)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m2 2 7 7-7 7" /></svg>
          </button>
        </div>
        {children}
      </div>
      {open === "shelf" ? <Shelf gold={on.gold} cut={on.cut} onClose={() => setOpen(null)} /> : null}
      {open && open !== "shelf" ? <Skills at={open} recordings={now.recordings} onClose={() => setOpen(null)} onStart={() => { setOpen(null); onStart(TOPICS[topic]); }} /> : null}
    </>
  );
}

/** The five skills, each a colour on the record, and the three lessons inside the one that is open. Nothing here is locked. */
function Skills({ at, recordings, onClose, onStart }: { at: string; recordings: number; onClose: () => void; onStart: () => void }) {
  const [open, setOpen] = useState(at);
  const skill = SKILLS.find((k) => k.id === open)!;
  const doneOf = (id: string) => Math.max(0, Math.min(9, recordings - SKILLS.findIndex((k) => k.id === id) * 9));
  const done = doneOf(open);
  return (
    <Sheet label="Pick a lesson" onClose={onClose}>
      <div className="flex" role="tablist" aria-label="Skills" style={{ gap: 2, margin: "0 -8px 20px" }}>
        {SKILLS.map((k) => (
          <button key={k.id} type="button" role="tab" aria-selected={k.id === open} aria-label={`${k.name}, ${doneOf(k.id)} of 9`} data-press="" className="cut-tab" style={{ "--cut": `var(--cut-dot-${k.hue})` } as CSSProperties} onClick={() => { haptic("select"); setOpen(k.id); }}>
            {/* nine grooves of vinyl, and the ones they have cut */}
            <svg viewBox="0 0 44 44" fill="none" aria-hidden="true"><circle cx="22" cy="22" r="22" fill="#2a2523" />{Array.from({ length: 9 }, (_, n) => <circle key={n} cx="22" cy="22" r={20.2 - n * 1.5} stroke={n < doneOf(k.id) ? "var(--cut)" : "#4b433f"} strokeWidth={n < doneOf(k.id) ? 1.2 : 0.7} />)}<circle cx="22" cy="22" r="5.6" fill="#f5600a" /></svg>
            <small aria-hidden="true">{k.name}</small>
          </button>
        ))}
      </div>
      <div className="flex items-baseline" style={{ justifyContent: "space-between", marginBottom: 14 }}><h2 className="head" style={{ fontSize: 23 }}>{skill.name}</h2><span className="tip" style={{ fontSize: 16 }}>{done} of 9</span></div>
      <div className="flex flex-col" style={{ gap: 12 }}>
        {LESSONS[skill.id].map((l, i) => {
          const n = Math.max(0, Math.min(3, done - i * 3));
          return (
            <button key={l.title} type="button" className="choice" onClick={onStart}>
              <span aria-hidden="true" style={{ width: 40, height: 40, flex: "none" }}><svg viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="19.5" fill="#2a2523" />{[0, 1, 2].map((k) => <circle key={k} cx="20" cy="20" r={16.4 - k * 3.6} stroke={n > k ? `var(--cut-dot-${skill.hue})` : "#4b433f"} strokeWidth={n > k ? 2.6 : 1.2} />)}<circle cx="20" cy="20" r="5" fill="#f5600a" /></svg></span>
              <span className="min-w-0">{l.title}<small>{l.line}</small><span className="sr-only">{n} of 3 done</span></span>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

/** Every record that went gold, and the one they are on. */
const WHEN = ["Jan and Feb", "Mar and Apr", "May", "Jun and Jul", "Aug", "Sep and Oct", "Nov", "Dec"];
function Shelf({ gold, cut, onClose }: { gold: number; cut: number; onClose: () => void }) {
  return (
    <Sheet label="Your gold records" onClose={onClose}>
      <div className="flex items-baseline" style={{ justifyContent: "space-between", marginBottom: 16 }}><h2 className="head" style={{ fontSize: 23 }}>{gold} gold</h2><span className="tip" style={{ fontSize: 16 }}>{gold * PER_RECORD + cut} recordings</span></div>
      <div className="overflow-y-auto" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "18px 12px", maxHeight: "52cqh" }}>
        {Array.from({ length: gold }, (_, i) => (
          <figure key={i} style={{ margin: 0, textAlign: "center" }}>
            <Gold><text x="200" y="226" textAnchor="middle" fill="#fff" style={{ font: "800 76px var(--font-lexend), system-ui, sans-serif" }}>{i + 1}</text></Gold>
            <figcaption className="tip" style={{ fontSize: 14, lineHeight: "18px", marginTop: 7 }}>{WHEN[i % WHEN.length]}</figcaption>
          </figure>
        ))}
      </div>
      <div style={{ height: 18 }} />
      <Key tone="plain" onClick={onClose}>Close</Key>
    </Sheet>
  );
}

const TABS: [string, ReactNode][] = [["Today", art.record], ["Games", art.games], ["Log", art.sleeve], ["You", <Face key="y" size={33} />]];
export function Tabs({ at, onTab }: { at: "today" | "you"; onTab: (to: "today" | "you") => void }) {
  const on = at === "today" ? 0 : 3;
  return (
    <nav className="tabs" aria-label="Sections">
      <i aria-hidden="true" style={{ transform: `translateX(${on * 100}%)` }} />
      {TABS.map(([name, pic], i) => <button key={name} type="button" className="tab" aria-current={i === on ? "page" : undefined} onClick={() => onTab(i === 3 ? "you" : "today")}><span><span style={{ width: 29, height: 29, display: "grid", placeItems: "center" }}>{pic}</span><small>{name}</small></span></button>)}
    </nav>
  );
}

/** Rows that take you somewhere are flat, straight on the ground, with no box round them. A switch does something, so it has a lip. */
const GROUPS: { name: string; rows: { name: string; value?: string; flip?: boolean }[] }[] = [
  { name: "Practice", rows: [{ name: "Each day" }, { name: "Knock at 6 pm", flip: true }, { name: "Focus", value: "Fillers" }] },
  { name: "Feel", rows: [{ name: "Sound", flip: true }, { name: "Haptics", flip: true }, { name: "Appearance", value: "System" }] },
  { name: "Account", rows: [{ name: "Profile" }, { name: "Plan", value: "Free" }, { name: "Privacy and data" }] },
];
export function You({ minutes, children }: { minutes: number; children: ReactNode }) {
  const [on, setOn] = useState<Record<string, boolean>>({ Sound: true, Haptics: true, "Knock at 6 pm": true });
  return (
    <>
      <div className="flex-1 overflow-y-auto" style={{ padding: `${TOP} 16px 32px` }}>
        <h1 className="under" style={{ padding: "12px 0 6px" }}>Settings</h1>
        {GROUPS.map((g, gi) => (
          <section key={g.name}>
            {gi ? <hr className="rule" style={{ margin: "8px 0 0" }} /> : null}
            <h2 style={{ font: "700 15px/20px var(--font-lexend)", color: "var(--ink-2)", padding: "20px 0 4px" }}>{g.name}</h2>
            {g.rows.map((r) => (r.name === "Each day" ? { ...r, value: minutes === 1 ? "1 minute" : `${minutes} minutes` } : r)).map((r) => (
              <button key={r.name} type="button" data-press="row" className="go-row" role={r.flip ? "switch" : undefined} aria-checked={r.flip ? on[r.name] : undefined} onClick={r.flip ? () => { haptic("toggle"); setOn((o) => ({ ...o, [r.name]: !o[r.name] })); } : undefined}>
                <span>{r.name}</span>
                {r.flip ? <span className="switch" data-on={on[r.name] ? "" : undefined} style={{ marginLeft: "auto" }} /> : <>{r.value ? <span className="aside">{r.value}</span> : null}<svg width="10" height="17" viewBox="0 0 11 18" fill="none" stroke="var(--ink-3)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={r.value ? undefined : ({ marginLeft: "auto" } as CSSProperties)} aria-hidden="true"><path d="m2 2 7 7-7 7" /></svg></>}
              </button>
            ))}
          </section>
        ))}
        <div style={{ height: 22 }} />
        <Key tone="plain">Sign out</Key>
      </div>
      {children}
    </>
  );
}
