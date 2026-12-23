"use client";

/** The two tabs the prototype has: the floor, and a dull page to show that dull pages belong too. */

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Floor } from "@/components/floor/Floor";
import { Face, Tape, art } from "@/components/press/art";
import { Key, Sheet, still } from "@/components/press/parts";
import type { Layer } from "@/lib/floor";
import { haptic } from "@/lib/haptics";
import { playSound } from "@/lib/sound";
import { ALL, LESSONS, SKILLS, acted, stretchesOf } from "./floors";
import { TOP } from "./pieces";
import { Mic } from "./Recorder";

/** A person on one day: how many recordings they have made, how many days in a row, and today's number. */
export interface Life { recordings: number; days: number; score: number }
/** Example lives, so the floor can be seen on the day it is about. Day 1 is whatever they have just done. */
export const LIVES: Record<number, Life> = { 1: { recordings: 1, days: 1, score: 612 }, 12: { recordings: 12, days: 6, score: 655 }, 40: { recordings: 38, days: 11, score: 738 }, 90: { recordings: 82, days: 24, score: 779 }, 365: { recordings: 311, days: 41, score: 846 } };
const YEAR = acted(311);
const TOPICS = ["The best advice you ignored", "A rule you'd scrap tomorrow", "What makes a good apology", "The last thing you changed your mind about", "Whether small talk is a skill", "Something everyone gets wrong about your job"];

/** Going from one day to another is watched, not cut to: every layer in between goes down on the way. */
function useLife(to: Life): Life {
  const [now, setNow] = useState(to);
  const at = useRef(to);
  useEffect(() => {
    const from = at.current;
    if (from.recordings === to.recordings || still()) { at.current = to; return setNow(to); }
    let raf = 0;
    const t0 = performance.now();
    const ms = 700 + 500 * Math.min(1, Math.abs(to.recordings - from.recordings) / 120);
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
  <svg width="27" height="27" viewBox="4 0 46 48" aria-hidden="true" style={{ transform: up ? undefined : "rotate(80deg)" }}>
    <clipPath id="tail-mark"><path d={COMMA} /></clipPath>
    <g clipPath="url(#tail-mark)"><path d="M0 0h52v50H0z" fill="#ec6438" /><path d="M0 0h52v14.5L10 21z" fill="var(--demos-dark,#6e2518)" /><path d="M16 24.5 42 20v6.8L18 32.5zM10 35l24-1.5-5 7.5-17 1z" fill="#ffc21a" /></g>
  </svg>
);

export function Home({ first, life, fresh, note, onStart, children }: {
  /** the layer they have just laid, or nothing for somebody who came in another way */
  first?: Layer;
  life: Life;
  /** straight from the introduction: the floor is one layer, and it is already down */
  fresh: boolean;
  /** a recording is waiting for a connection */
  note: boolean;
  onStart: (topic: string) => void;
  /** the tab bar */
  children: ReactNode;
}) {
  const now = useLife(life);
  const layers = useMemo(() => { const own = YEAR.slice(0, now.recordings); if (first && own.length) own[0] = first; return own; }, [now.recordings, first]);
  const stretches = useMemo(() => stretchesOf(now.recordings), [now.recordings]);
  const [topic, setTopic] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const skill = SKILLS.find((k) => k.id === open);
  return (
    <>
      <header className="flex items-center" style={{ justifyContent: "space-between", padding: `${TOP} 16px 0`, minHeight: 34, boxSizing: "content-box" }}>
        <p className="flex items-baseline" style={{ gap: 7 }}><b style={{ font: "800 26px/32px var(--font-lexend)", letterSpacing: "-0.03em", color: "var(--go)" }}>{now.score}</b><span className="tip" style={{ fontSize: 16 }}>Ethos</span></p>
        <p className="flex items-center" style={{ gap: 7 }}><TailMark up /><b style={{ font: "800 20px/26px var(--font-lexend)", letterSpacing: "-0.01em" }}>{now.days}</b><span className="tip" style={{ fontSize: 16 }}>in a row</span></p>
      </header>
      {/* room for two lines whatever the topic is, so the floor never moves when it changes */}
      <div className="flex flex-col" style={{ justifyContent: "flex-end", minHeight: "calc(min(27px, 3.6cqh) * 2.48 + 24px)", boxSizing: "content-box", padding: "min(14px, 1.6cqh) 16px min(18px, 2cqh)" }}>
        <p className="tip" style={{ fontSize: 16, lineHeight: "22px" }}>Talk for a minute about</p>
        <h1 key={topic} className={`head ${topic ? "rise" : ""}`} style={{ marginTop: 2 }}>{TOPICS[topic]}</h1>
      </div>
      <Floor layers={layers} stretches={stretches} roof={0} days={Math.min(now.days, 11)} pose={fresh ? "proud" : "hello"} onStretch={(id) => SKILLS.some((k) => k.id === id) && setOpen(id)} />
      <div className="relative">
        {note ? <div className="note" role="status"><span style={{ width: 56, flex: "none" }}><Tape length="1:02" /></span><span><b>1:02 is safe on this phone</b><small>It sends itself when you&rsquo;re back online.</small></span></div> : null}
        <div className="flex" style={{ gap: 10, padding: "14px 16px" }}>
          <Key onClick={() => onStart(TOPICS[topic])}><Mic size={22} />Start</Key>
          <Key tone="plain" size="sq" aria-label="Another topic" onClick={() => { playSound("tick"); setTopic((t) => (t + 1) % TOPICS.length); }}><svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8.5h13.5M14 4.5l4 4-4 4M20 15.5H6.5M10 11.5l-4 4 4 4" /></svg></Key>
        </div>
        {children}
      </div>
      {skill ? <Skill skill={skill} done={Math.max(0, Math.min(9, now.recordings - SKILLS.indexOf(skill) * 9))} onClose={() => setOpen(null)} onStart={() => { setOpen(null); onStart(TOPICS[topic]); }} /> : null}
    </>
  );
}

/** What a stretch of the floor is made of: three lessons, three practices each. None of them is locked. */
function Skill({ skill, done, onClose, onStart }: { skill: (typeof SKILLS)[number]; done: number; onClose: () => void; onStart: () => void }) {
  return (
    <Sheet label={skill.name} onClose={onClose}>
      <div className="flex items-baseline" style={{ justifyContent: "space-between", marginBottom: 16 }}><h2 className="head" style={{ fontSize: 23 }}>{skill.name}</h2><span className="tip" style={{ fontSize: 16 }}>{done} of 9</span></div>
      <div className="flex flex-col" style={{ gap: 12 }}>
        {LESSONS[skill.id].map((l, i) => {
          const n = Math.max(0, Math.min(3, done - i * 3));
          return (
            <button key={l.title} type="button" className="choice" onClick={onStart}>
              <span className="flex flex-col" aria-hidden="true" style={{ gap: 4, width: 34, flex: "none" }}>{[2, 1, 0].map((k) => <i key={k} style={{ height: 9, borderRadius: 5, background: n > k ? `var(--${skill.hue})` : "var(--off)" }} />)}</span>
              <span className="min-w-0">{l.title}<small>{l.line}</small><span className="sr-only">{n} of 3 done</span></span>
            </button>
          );
        })}
      </div>
      <div style={{ height: 14 }} />
      <Key tone="quiet" onClick={onClose}>Close</Key>
    </Sheet>
  );
}

const TABS: [string, ReactNode][] = [["Floor", art.floor], ["Games", art.games], ["Log", art.tapes], ["You", <Face key="y" size={33} />]];
export function Tabs({ at, onTab }: { at: "floor" | "you"; onTab: (to: "floor" | "you") => void }) {
  const on = at === "floor" ? 0 : 3;
  return (
    <nav className="tabs" aria-label="Sections">
      <i aria-hidden="true" style={{ transform: `translateX(${on * 100}%)` }} />
      {TABS.map(([name, pic], i) => <button key={name} type="button" className="tab" aria-current={i === on ? "page" : undefined} onClick={() => onTab(i === 3 ? "you" : "floor")}><span><span style={{ width: 29, height: 29, display: "grid", placeItems: "center" }}>{pic}</span><small>{name}</small></span></button>)}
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
export const PRACTICES = ALL;
