"use client";

/**
 * The recorder's words and its key, drawn. app/rep/page.tsx records; these are the pictures,
 * and what is between them is the line and him on it (components/rep/Stage.tsx).
 *
 * From the top: what they will talk about, the one thing to do this time, and at the foot
 * the key. Every kind of recording is this one screen, and so is everything that can go
 * wrong before one: what there is to say about it is said where the advice was.
 */

import { useLayoutEffect, useRef, type CSSProperties, type MouseEvent, type ReactNode, type Ref } from "react";
import { Mic } from "@/components/press/brand";
import { Bubble } from "@/components/press/Bubble";
import { Key } from "@/components/press/Key";
import { TapTick } from "@/components/ui/TapTick";
import { curly } from "@/lib/typeset";

/** Long topics step down, so the biggest words on the screen are still a few of them. */
const sizeOf = (topic: string) => (topic.length > 74 ? "s" : topic.length > 42 ? "m" : undefined);

/** Where the words of a flow stand: their first line is as far down on every page of it. */
const WORDS = { flex: "none", padding: "min(10px, 1.2cqh) var(--gutter) 0" } as const;
const UNDER = { marginTop: "min(8px, 0.9cqh)" } as const;
/** Evened out, the browser leaves "completely" by itself between two lines. The words of a topic go from page to page one by one (components/press/carry.ts), so it is the breaking that is changed and never the words. */
const asItComes = (topic: string) => (topic.includes("completely wrong") ? "" : undefined);

/**
 * What they are about to talk about, and under it one line: the thing to do this time,
 * or news of the last one. Both can change while they talk (a tactic at its moment, a
 * topic that goes), and nothing under them may move when they do: `room` and `tipRoom`
 * are the other things that could stand there, and the two are as tall together as the
 * tallest of them from the start.
 *
 * When he cuts in, what he says is the topic for as long as he says it: in its place, as
 * big as it was, a word at a time. It is not a sound, because the mic is open.
 */
export function Topic({ children, tip, news, comes, cut, onTalk, boss = false, long, quiet = false, room = [], tipRoom = [] }: {
  children: string;
  tip?: string;
  /** in the line's place: what came of the last one, or what will not come of this one */
  news?: ReactNode;
  /** something else stood here until now: how many steps after it these come */
  comes?: number;
  /** he has cut in, and this is what he says */
  cut?: string | null;
  onTalk?: (on: boolean) => void;
  /** the boss's, which breaks where it did on the two screens before this one, and is as big as it was there (lib/cold-topics.ts longTopic) */
  boss?: boolean;
  long?: "" | "very";
  /** it is not the topic itself, but a word about where the topic is */
  quiet?: boolean;
  room?: string[];
  tipRoom?: string[];
}) {
  /* topics and tactics are written with a keyboard's quotes, and drawn with printed ones */
  const [topic, line] = [curly(children), tip && curly(tip)];
  const size = sizeOf([children, ...room].reduce((a, b) => (b.length > a.length ? b : a)));
  const was = useRef(topic);
  return (
    <div className={comes === undefined ? undefined : "rise"} style={{ ...WORDS, "--i": comes } as CSSProperties}>
      <div className="keeps says-top" data-cut={cut ? "" : undefined}>
        <div className="invisible" aria-hidden="true">
          <p className="topic" data-size={size} data-boss={boss ? "" : undefined} data-long={long}><Room of={[children, ...room]} /></p>
          {line || tipRoom.length ? <p className="tip" style={UNDER}><Room of={[...(tip ? [tip] : []), ...tipRoom]} /></p> : null}
        </div>
        <div key={topic} className={topic === was.current ? undefined : "rise"}>
          <h1 className="topic" data-size={size} data-boss={boss ? "" : undefined} data-long={long} data-quiet={quiet ? "" : undefined} data-wraps={asItComes(children)}>
            <span className="keeps"><span>{topic}</span>{cut ? <span key={cut} className="cut-words" aria-hidden="true"><Bubble say={curly(cut)} bare mute told from={60} onTalk={onTalk} style={{ font: "inherit", letterSpacing: "inherit" }} /></span> : null}</span>
          </h1>
          {news ? <div className="tip rise" style={UNDER}>{news}</div> : line ? <p className="tip" style={UNDER}>{line}</p> : null}
        </div>
      </div>
    </div>
  );
}

/** As tall as the tallest of these. */
const Room = ({ of }: { of: string[] }) => <span className="keeps">{[...new Set(of.map(curly))].map((t) => <span key={t} className="invisible">{t}</span>)}</span>;

/** Yesterday's sentence, once, before the topic: a line that says what to do with it, and the sentence. */
export function Before({ says, children }: { says: string; children: ReactNode }) {
  return (
    <div className="rise" style={WORDS} data-warmup="">
      <h1 className="text-caption text-ink-2">{says}</h1>
      <p className="warm-line">{children}</p>
    </div>
  );
}

/** A phone can open its mic in thirty milliseconds, so the second half of a double tap on Record is a press on Stop. Nobody has anything to stop this soon. And one on "Said it" is a press on Record, before they have seen what they are to talk about. */
const JUST_ON_MS = 500;

/**
 * The key, and the one line over it. Record and Stop are the same key in the same
 * place: it goes down to start, latches half way while it is listening and is the
 * only red key there is. While the phone is being asked for its mic it stays down.
 */
export function RecordKey({ state, over, kind, beside, says, stops = "Stop and score this recording", onRecord, onStop, keyRef }: {
  /** `off` is before the page has woken up: it is down and grey, and comes up when it can be pressed */
  state: "off" | "ready" | "opening" | "live";
  /** Only what is news: a red key with a square on it needs no words. Empty, its line is kept, so nothing moves. */
  over: ReactNode;
  /** which of the lines it is (lib/rep-screen.ts `overRecord`) */
  kind?: string;
  /** a second, small key at the end of its row: the camera */
  beside?: ReactNode;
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
      <p className="over" data-record-cue="" data-kind={kind}><span>{over}</span></p>
      <div className="relative">
        <button
          ref={keyRef}
          type="button"
          className="rec"
          data-on={live ? "" : undefined}
          aria-busy={state === "opening" || undefined}
          aria-disabled={state === "off" || undefined}
          aria-label={says ?? (live ? stops : "Record")}
          data-says={says ? "" : undefined}
          /* the cameras' hook, so no gate depends on a word */
          data-record={says ? "words" : live ? "stop" : "start"}
          onClick={press}
        >
          <span className="halo" />
          <Mic />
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

/** The quiet words under it: Start over while they talk, Skip where there is something to skip, and nothing where the cross is the only way out. A new key each time, so the second half of a double tap on Record never lands on it; and it is no wider than its words, because a thumb on its way to Stop is just above it. With nothing to say its place is kept. */
export function UnderKey({ name, on, comes = 0, children, onClick }: { name?: string; /** how many steps after what stood here it comes */ comes?: number; /** the colour of its words, where it is another kind of door */ on?: string; children?: ReactNode; onClick?: () => void }) {
  return (
    <div style={{ flex: "none", padding: "min(16px, 1.8cqh) var(--gutter) calc(6px + var(--safe-b))" }}>
      {name ? <div key={name} className="rise" style={{ "--i": comes } as CSSProperties}><Key data-under={name} tone="quiet" style={{ ...(on ? { "--on": on } : null), ...(name === "over" || name === "skip" ? { width: "fit-content", margin: "0 auto", padding: "0 12px" } : null) } as CSSProperties} onClick={onClick}>{children}</Key></div> : <div style={{ height: 44 }} />}
    </div>
  );
}
