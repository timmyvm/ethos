"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Demos, type DemosHandle } from "@/components/demos/Demos";
import { Line, SLOTS } from "@/components/press/Line";
import { CloseIcon, Key } from "@/components/press/parts";
import { haptic } from "@/lib/haptics";
import { silenceAll } from "@/lib/sound";
import { TOP, leaveAt } from "./pieces";
import { TAKES, barsOf, clock, loudAt, type Take } from "./takes";

export const Mic = ({ size }: { size?: number }) => <svg className="mic" width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="4.8" strokeLinecap="round" aria-hidden="true"><rect x="16.5" y="4" width="15" height="24" rx="7.5" fill="currentColor" stroke="none" /><path d="M9.5 21.5a14.5 14.5 0 0 0 29 0M24 36.5V43M16.5 43.5h15" /></svg>;

/** samples a second kept of how loud they were, as the app keeps them (lib/envelope.ts) */
const RATE = 20;

/**
 * The minute. A row of dots is all of it, and they stand up as you talk: when
 * the last one has gone you have done your minute, so there is no other bar.
 * Past the goal the row draws in to make room, and never stops you.
 *
 * `held`: the leave sheet is up, so the take waits. `silent`: the last try heard
 * nothing, and that is said here, on the dots it did not hear.
 */
export function Recorder({ take, topic, cue, from = 0, held, silent, left, onStart, onDone, onLeave }: {
  take: Take;
  topic?: string;
  /** the one thing to do this time, from the lesson they picked */
  cue?: string;
  /** seconds of one they left earlier, to go on from */
  from?: number;
  held: boolean;
  silent: boolean;
  /** scored recordings left today; said to nobody on their very first */
  left?: number;
  onStart: () => void;
  onDone: () => void;
  onLeave: (seconds: number) => void;
}) {
  const { goal } = TAKES[take];
  const [live, setLive] = useState(false);
  const [s, setS] = useState(from);
  /** the length the row stands for: the goal, until they go past it */
  const [span, setSpan] = useState(goal);
  /** ms on the tape already, for a take that was held and goes on */
  const said = useRef(from * 1000);
  const heard = useRef<number[]>(from ? Array.from({ length: from * RATE }, (_, i) => loudAt(take, i / RATE)) : []);
  const him = useRef<DemosHandle>(null);
  const key = useRef<HTMLButtonElement>(null);
  const row = useRef<HTMLDivElement>(null);

  /* A jump straight to the leave sheet needs a take to leave. */
  useEffect(() => { if (held && !live) { said.current = 14_000; heard.current = Array.from({ length: 14 * RATE }, (_, i) => loudAt(take, i / RATE)); setS(14); setLive(true); } }, [held, live, take]);
  useEffect(() => {
    if (!live) return;
    /* The row is written straight to the page, a bar at a time: a mic loop costs React nothing. */
    const draw = (all: boolean) => {
      const now = heard.current.length / RATE;
      const wide = Math.max(goal, now);
      const each = (wide * RATE) / SLOTS;
      const last = Math.min(SLOTS - 1, Math.floor(heard.current.length / each));
      for (let i = all ? 0 : last; i <= last; i++) {
        const bar = row.current?.children[i] as HTMLElement | undefined;
        const part = heard.current.slice(Math.floor(i * each), Math.max(Math.floor(i * each) + 1, Math.floor((i + 1) * each)));
        if (!bar || !part.length) continue;
        bar.style.setProperty("--h", (part.filter((v) => v > 0.05).length > part.length / 2 ? Math.max(...part) : 0).toFixed(3));
        bar.dataset.up = "";
      }
    };
    draw(true);
    if (held) return;
    const t0 = performance.now() - said.current;
    let raf = 0;
    let lvl = 0;
    const tick = (t: number) => {
      said.current = t - t0;
      const at = said.current / 1000;
      lvl += (loudAt(take, at) - lvl) * 0.36;
      him.current?.level(lvl);
      key.current?.style.setProperty("--level", lvl.toFixed(3));
      const due = Math.floor(at * RATE);
      if (heard.current.length < due) {
        while (heard.current.length < due) heard.current.push(loudAt(take, heard.current.length / RATE));
        draw(at > goal);
        setS(Math.floor(at));
        setSpan(Math.max(goal, Math.floor(at)));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [live, held, goal, take]);

  const clear = () => { said.current = 0; heard.current = []; setS(0); setSpan(goal); };
  /* Silence and stillness from here to the end of the take, then Stop is felt once the mic is shut. */
  const start = () => { silenceAll(); if (!from || silent) clear(); onStart(); setLive(true); };
  const reset = () => { setLive(false); clear(); };
  const stop = () => {
    /* Under a second and a half nobody has said anything: a double tap, so it goes back to ready (the recorder's own rule). */
    if (said.current < 1500) return reset();
    leaveAt("line", row.current);
    leaveAt("him", row.current?.parentElement?.querySelector(".demos"));
    setLive(false);
    haptic("recordStop");
    onDone();
  };
  const small = "min(118px, 15cqh)";
  return (
    <>
      <div className="flex items-center" style={{ justifyContent: "space-between", padding: `${TOP} 16px 0`, minHeight: 44, boxSizing: "content-box" }}>
        <button type="button" className="ico" aria-label="Leave" onClick={() => onLeave(live ? s : 0)}><CloseIcon /></button>
        {left !== undefined && !live ? <p className="tip" style={{ fontSize: 16 }}>{left ? `${left} scored left today` : "None scored left today"}</p> : null}
      </div>
      <div className="flex flex-1 flex-col" data-live={live ? "" : undefined} style={{ padding: "min(10px, 1.2cqh) 16px 0", minHeight: 0 }}>
        <h1 className="topic">{topic ?? TAKES[take].topic}</h1>
        <p className="tip" role="status" style={{ marginTop: "min(8px, 0.9cqh)", textWrap: "balance" }}>{live && s >= goal ? `That’s your ${goal < 60 ? "30 seconds" : "minute"}. Stop when you’ve made your point.` : cue ?? "Pause where the um would go."}</p>
        <div className="flex flex-1 flex-col justify-center" style={{ minHeight: 0 }}>
          <div className="flex items-end" style={{ justifyContent: "space-between", gap: 12 }}>
            {silent ? (
              <div role="alert" className="rise" style={{ paddingBottom: 6 }}>
                <p style={{ font: "800 min(21px, 2.8cqh, 5.6cqw)/1.3 var(--font-lexend)", letterSpacing: "-0.014em", whiteSpace: "nowrap" }}>6 seconds of nothing</p>
                <p className="tip" style={{ fontSize: 17, marginTop: 2, textWrap: "balance" }}>Is something covering the mic?</p>
              </div>
            ) : <p className="clock" data-on={live ? "" : undefined} role={live ? "timer" : undefined} aria-hidden={live ? undefined : true}>{clock(s)}</p>}
            <Demos ref={him} pose={silent ? "think" : "listen"} size={small} />
          </div>
          {silent
            ? <Line key="silent" bars={[]} to={5} tone="var(--bad)" height="min(92px, 11cqh)" />
            : <Line key={live ? "live" : "idle"} ref={row} bars={live || !from ? [] : barsOf(take)} to={live || !from ? 0 : Math.round((from / goal) * SLOTS)} height="min(92px, 11cqh)" live={live} />}
          <div className="ends" aria-hidden="true"><span>0:00</span><span>{clock(span)}</span></div>
        </div>
        <p className="tip" style={{ textAlign: "center", font: "600 17px/24px var(--font-lexend)", margin: "0 0 min(26px, 2.8cqh)", }}>{live ? "Press to stop" : goal < 60 ? "Talk for 30 seconds" : "Talk for a minute"}</p>
        <button ref={key} type="button" className="rec" data-on={live ? "" : undefined} aria-label={live ? "Stop" : "Record"} onClick={live ? stop : start}><span className="halo" /><Mic /><span className="square" /></button>
        <div style={{ padding: "min(16px, 1.8cqh) 0 calc(6px + max(env(safe-area-inset-bottom), var(--foot, 0px)))" }}><Key key={live ? "over" : "not-now"} tone="quiet" style={{ "--on": "var(--ink-2)" } as CSSProperties} onClick={live ? reset : () => onLeave(0)}>{live ? "Start over" : "Not now"}</Key></div>
      </div>
    </>
  );
}
