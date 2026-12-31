"use client";

/**
 * The recorder's words and its key, drawn. app/rep/page.tsx records; these are the pictures,
 * and what is between them is the line and him on it (components/rep/Stage.tsx).
 *
 * From the top: what they will talk about, the one thing to do this time, and at the foot
 * the key. Every kind of recording is this one screen, and so is everything that can go
 * wrong before one: what there is to say about it is said where the advice was.
 */

import { Fragment, useLayoutEffect, useRef, type CSSProperties, type MouseEvent, type ReactNode, type Ref } from "react";
import { Mic } from "@/components/press/brand";
import { Bubble } from "@/components/press/Bubble";
import { Key } from "@/components/press/Key";
import { Skeleton } from "@/components/ui/Skeleton";
import { TapTick } from "@/components/ui/TapTick";
import { fitTopic } from "@/lib/topic-lines";
import { curly } from "@/lib/typeset";

/** Where the words of a flow stand: their first line is as far down on every page of it. */
const WORDS = { flex: "none", padding: "min(10px, 1.2cqh) var(--gutter) 0" } as const;
const UNDER = { marginTop: "min(8px, 0.9cqh)" } as const;

/** What can stand at the top at one time: a topic, and each of the lines that can be under it. */
export interface Stands { topic: string; tips: readonly string[] }

/**
 * What they are about to talk about, and under it one line: the thing to do this time,
 * or news of the last one. Both can change while they talk (a tactic at its moment, a
 * topic that goes), and nothing under them may move when they do, least of all as they
 * press Talk, with their eyes on the clock. So the place is as tall as the tallest thing
 * that will stand in it, from the start: `stands` has each of them whole, a topic with its
 * own lines, because a topic that goes leaves its room to the line under it.
 *
 * When he cuts in, what he says is the topic for as long as he says it: in its place, as
 * big as it was, a word at a time. It is not a sound, because the mic is open.
 */
export function Topic({ children, tip, news, comes = false, cut, onTalk, boss = false, long, quiet = false, stands, room = [], tipRoom = [], held = false, cutRoom = [] }: {
  children: string;
  tip?: string;
  /** in the line's place: what came of the last one, or what will not come of this one */
  news?: ReactNode;
  /** something else stood here until now (the sentence before it) */
  comes?: boolean;
  /** he has cut in, and this is what he says */
  cut?: string | null;
  onTalk?: (on: boolean) => void;
  /** the boss's, which breaks where it did on the two screens before this one, and is as big as it was there (lib/cold-topics.ts longTopic) */
  boss?: boolean;
  long?: "" | "very";
  /** it is not the topic itself, but a word about where the topic is */
  quiet?: boolean;
  /** everything that will stand here, before they talk and while they do */
  stands?: readonly Stands[];
  /** the same where there is one set of lines for whatever topic there is: the other topics, and the other lines */
  room?: string[];
  tipRoom?: string[];
  /** Talk has been pressed: from then on it is never shorter than it was as they pressed. What the last one came to goes at that moment, and it can be of any length. */
  held?: boolean;
  /** what he can cut in with, where he says it bigger than the topic (a room): there is room for the longest of them before he does */
  cutRoom?: readonly string[];
}) {
  /* topics and tactics are written with a keyboard's quotes, and drawn with printed ones */
  const [topic, line] = [curly(children), tip && curly(tip)];
  const was = useRef(topic);
  /* as big as it is on Today, and broken in the same places: it is measured on the longest thing that can stand here, and nothing changes size while they talk */
  const could = stands ?? [children, ...room].map((t) => ({ topic: t, tips: [...(tip ? [tip] : []), ...tipRoom] }));
  const all = useRef<HTMLDivElement>(null), tallest = curly([children, ...could.map((c) => c.topic)].reduce((a, b) => (b.length > a.length ? b : a)));
  useLayoutEffect(() => {
    const el = all.current, words = el?.querySelector<HTMLElement>("[data-longest]");
    if (!el || !words || boss) return;
    const fit = () => fitTopic(el, words);
    fit();
    /* and again in its own letters, if they come after it does */
    document.fonts?.addEventListener("loadingdone", fit);
    const watch = new ResizeObserver(fit);
    watch.observe(el.parentElement!);
    return () => { document.fonts?.removeEventListener("loadingdone", fit); watch.disconnect(); };
  }, [tallest, boss]);
  const tall = useRef("");
  useLayoutEffect(() => {
    const el = all.current;
    if (!el) return;
    if (held) return void (el.style.minHeight = tall.current);
    el.style.minHeight = "";
    /* to the hundredth, as it is laid out */
    const look = () => { tall.current = getComputedStyle(el).height; };
    look();
    const watch = new ResizeObserver(look);
    watch.observe(el);
    return () => watch.disconnect();
  }, [held]);
  return (
    <div className={comes ? "rise" : undefined} style={WORDS}>
      <div ref={all} className="keeps says-top" data-fits={boss ? undefined : ""} data-cut={cut ? "" : undefined}>
        <div className="invisible" aria-hidden="true">
          <span className="keeps">{could.map((c, i) => (
            <span key={i}>
              <span className="topic block" data-boss={boss ? "" : undefined} data-long={long}><Room of={[c.topic]} longest={tallest} /></span>
              {c.tips.length ? <span className="tip block" style={UNDER}><Room whole of={[...c.tips]} /></span> : null}
            </span>
          ))}</span>
        </div>
        {cutRoom.length ? <p className="topic invisible" aria-hidden="true"><span className="cut-room"><Room of={[...cutRoom]} /></span></p> : null}
        <div key={topic} className={topic === was.current ? undefined : "rise"}>
          <h1 className="topic" data-boss={boss ? "" : undefined} data-long={long} data-quiet={quiet ? "" : undefined}>
            <span className="keeps"><span>{topic}</span>{cut ? <span key={cut} className="cut-words" aria-hidden="true"><Bubble say={curly(cut)} bare mute told from={60} onTalk={onTalk} style={{ font: "inherit", letterSpacing: "inherit" }} /></span> : null}</span>
          </h1>
          {news ? <div className="tip rise" style={UNDER}>{news}</div> : line ? <p className="tip" style={UNDER}>{inWhole(line)}</p> : null}
        </div>
      </div>
    </div>
  );
}

/** Before the page knows what it is about: rows of dots where a topic of the usual length and its one line will stand, as big as they will be. */
export const TopicComes = () => (
  <div style={WORDS}>
    <div className="says-top" data-fits="">
      <Skeleton type="topic" lines={["82%", "96%", "46%"]} />
      <Skeleton type="tip" lines={["78%"]} style={UNDER} />
    </div>
  </div>
);

/** As tall as the tallest of these. */
const Room = ({ of, longest, whole = false }: { of: string[]; longest?: string; whole?: boolean }) => <span className="keeps">{[...new Set(of.map(curly))].map((t) => <span key={t} className="invisible" data-longest={t === longest ? "" : undefined}>{whole ? inWhole(t) : t}</span>)}</span>;
/** Two sentences are two lines before either of them is broken: "Press Talk, then just" is not a thing to say. `after` where another sentence stands before it, and then one alone is as whole. */
export function inWhole(line: string, after = false): ReactNode {
  const each = line.match(/[^.?!]+[.?!]+["”’']*\s*/g);
  const all = each && each.join("") === line ? each : [line];
  return all.length < 2 && !after ? line : all.map((s, i) => <Fragment key={i}><span className="whole">{s.trim()}</span>{" "}</Fragment>);
}

/** Yesterday's sentence, once, before the topic: a line that says what to do with it, and the sentence. */
export function Before({ says, children }: { says: string; children: ReactNode }) {
  return (
    <div className="rise" style={WORDS} data-warmup="">
      <h1 className="text-caption text-ink-2">{says}</h1>
      <p className="warm-line">{children}</p>
    </div>
  );
}

/** What it says, here and on the record on Today: one thing, one name. */
const TALK = "Talk";
/** A phone can open its mic in thirty milliseconds, so the second half of a double tap on Record is a press on Stop. Nobody has anything to stop this soon. And one on "Said it" is a press on Record, before they have seen what they are to talk about. */
const JUST_ON_MS = 500;

/** How many ticks the time they were asked for is drawn in, and how far round the key they go: a dial's sweep (components/ui/Dial.tsx), open at the foot, where the key's lip is. */
const TICKS = 60, SWEEP = 270;
/** How far each is turned from the top, in degrees. One upright tick, turned: no sine is taken, so the server and every phone write the same figures. */
const TURNS = Array.from({ length: TICKS }, (_, i) => -SWEEP / 2 + (i * SWEEP) / (TICKS - 1));

/**
 * The time they were asked for, as a gauge round the key: sixty ticks, and for a minute one
 * lights each second. It is an instrument and never a road: nothing is on it to get to, it
 * only says how much of what was asked has been said. Before anybody talks none is lit. Where
 * reaching it is a thing they have done and they may go on past it (`prize`), all sixty turn
 * gold as they do, once round from the first, as the bars that got there do, and hold: it is
 * one fact in one colour, and there is no second lap. Whoever cannot see it has the clock.
 */
function MinuteRing({ live, seconds, of, prize = false }: { live: boolean; seconds: number; of: number; prize?: boolean }) {
  const lit = live ? Math.min(TICKS, Math.floor((seconds * TICKS) / Math.max(of, 1))) : 0;
  const there = prize && lit === TICKS;
  return (
    <svg className="rec-ring" viewBox="0 0 200 200" aria-hidden="true" focusable="false">
      {/* from just outside the key to the edge of a box of 200, in which the key is 145 across */}
      {TURNS.map((turn, i) => <line key={i} x1="100" y1="4.5" x2="100" y2="17" transform={`rotate(${turn} 100 100)`} data-on={i < lit ? "" : undefined} data-there={there ? "" : undefined} style={there ? ({ "--i": i } as CSSProperties) : undefined} />)}
    </svg>
  );
}

/**
 * What they should know before they press, and only what is news: a red key with a square on it
 * needs no words. In a game's room it stands over the key. In the booth it stands under the
 * clock, on the line's own left edge (components/rep/Stage.tsx `over`): over the key it lay
 * across the rings, words on the edges of a picture.
 */
export const Over = ({ kind, children }: { /** which of the lines it is (lib/rep-screen.ts `overRecord`) */ kind?: string; children: ReactNode }) => <p className="over" data-record-cue="" data-kind={kind}><span>{children}</span></p>;

/**
 * The key, and the one line over it. Record and Stop are the same key in the same
 * place: it goes down to start, latches half way while it is listening and is the
 * only red key there is. While the phone is being asked for its mic it stays down.
 */
export function RecordKey({ state, over, kind, beside, minute, says, stops = "Stop and score this recording", onRecord, onStop, keyRef }: {
  /** `off` is before the page has woken up: it is down and grey, and comes up when it can be pressed */
  state: "off" | "ready" | "opening" | "live";
  /** The line over it (`Over`). Empty, its line is kept, so nothing moves; left out, it stands somewhere else (the booth). */
  over?: ReactNode;
  /** which of the lines it is (lib/rep-screen.ts `overRecord`) */
  kind?: string;
  /** a second, small key: the camera. In a game's room it is at the end of this row; in the booth it is in the booth's top right corner (app/look/recorder.css) */
  beside?: ReactNode;
  /** In the booth: how long they have talked and how long they were asked to, in seconds, as the ring of ticks round the key; `prize` where they may go on past it. With it there is no light round Stop: the ring and the line say the mic is open. */
  minute?: { seconds: number; of: number; prize?: boolean } | null;
  /** it is not the mic yet, and does what it says: the sentence before the topic has been said */
  says?: string | null;
  /** what Stop is called, where it does something else with it */
  stops?: string;
  onRecord?: () => void;
  onStop?: () => void;
  keyRef?: Ref<HTMLButtonElement>;
}) {
  const live = state === "live";
  /* its words are there for as long as they take to go */
  const said = useRef(says);
  if (says) said.current = says;
  /** since when it has done what it does now */
  const since = useRef(-Infinity);
  const does = says ? "says" : live ? "stops" : "starts", did = useRef(does);
  useLayoutEffect(() => { if (did.current !== does) { did.current = does; since.current = performance.now(); } }, [does]);
  /* a finger's: a keyboard's click has no detail, and is never half of a tap */
  const press = (e: MouseEvent) => { if (e.detail === 0 || performance.now() - since.current >= JUST_ON_MS) (live ? onStop : onRecord)?.(); };
  return (
    <div style={{ flex: "none", padding: "0 var(--gutter)" }}>
      {over === undefined ? null : <Over kind={kind}>{over}</Over>}
      <div className="relative rec-row">
        {minute ? <MinuteRing live={live} {...minute} /> : null}
        <button
          ref={keyRef}
          type="button"
          className="rec"
          data-on={live ? "" : undefined}
          aria-busy={state === "opening" || undefined}
          aria-disabled={state === "off" || undefined}
          aria-label={says ?? (live ? stops : TALK)}
          data-says={says ? "" : undefined}
          /* the cameras' hook, so no gate depends on a word */
          data-record={says ? "words" : live ? "stop" : "start"}
          onClick={press}
        >
          {minute ? null : <span className="halo" />}
          <Mic />
          <span className="rec-talk" aria-hidden="true">{TALK}</span>
          <span className="square" />
          {/* it goes as the mic comes, in the same key */}
          <span className="rec-says" aria-hidden="true">{says ?? said.current}</span>
          {/* Stop plays its own, once the mic is shut */}
          {state === "off" ? null : <TapTick moment={live ? null : "primary"} />}
        </button>
        {beside}
      </div>
    </div>
  );
}

/** What is under it: quiet words for a way back (Start over while they talk, Skip where there is something to skip), a small paper key for a way further in (Think first), and nothing where the cross is the only way out. Start over costs them the recording, so its words are red (DESIGN.md, section 2). A new key each time, so the second half of a double tap on Talk never lands on it; and it is no wider than its words, because a thumb on its way to Stop is just above it. With nothing to say its place is kept. */
export function UnderKey({ name, on, plain = false, children, onClick }: { name?: string; /** the colour of its words, where it is another kind of door */ on?: string; /** it is a way further in, so it is a key and looks like one */ plain?: boolean; children?: ReactNode; onClick?: () => void }) {
  return (
    <div style={{ flex: "none", padding: "min(16px, 1.8cqh) var(--gutter) calc(6px + var(--safe-b))" }}>
      {name ? <div key={name} className="rise under-key"><Key data-under={name} tone={plain ? "plain" : "quiet"} size={plain ? "s" : undefined} danger={name === "over"} style={{ ...(on ? { "--on": on } : null), ...(name === "over" || name === "skip" ? { width: "fit-content", margin: "0 auto", padding: "0 12px" } : null) } as CSSProperties} onClick={onClick}>{children}</Key></div> : <div style={{ height: 44 }} />}
    </div>
  );
}
