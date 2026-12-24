"use client";

/**
 * The recorder, drawn. app/rep/page.tsx records; these are the pictures.
 *
 * From the top: what they will talk about, the one thing to do this time, the
 * minute itself with Demos listening at the end of it, and the key. Every kind
 * of recording is this one screen, and so is everything that can go wrong
 * before one: what there is to say about it goes where the clock is.
 *
 * The minute is a row of dots, and it is all of it. They stand up as somebody
 * talks (components/rep/voice.ts writes them, straight from the mic), and there
 * is no other bar and no ring.
 */

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode, type Ref } from "react";
import { Demos, type DemosHandle, type DemosPose } from "@/components/demos/Demos";
import { Mic } from "@/components/press/brand";
import { Key } from "@/components/press/Key";
import { Line } from "@/components/press/Line";
import { TapTick } from "@/components/ui/TapTick";
import { clock } from "@/lib/rep-screen";
import { curly } from "@/lib/typeset";

/** Long topics step down, so the biggest words on the screen are still a few of them. */
const sizeOf = (topic: string) => (topic.length > 74 ? "s" : topic.length > 42 ? "m" : undefined);

/**
 * What they are about to talk about, and the one thing to do this time. Both can
 * change while they talk (a tactic at its moment, a topic that goes), and nothing
 * under them may move when they do: `room` and `tipRoom` are the other things
 * that could stand there, and the tallest of them is how tall it always is.
 */
export function Topic({ children, tip, cut, boss = false, long, quiet = false, room = [], tipRoom = [] }: { children: string; tip?: string; /** he has cut in while the camera is on: what he says, where the tip was, which has been read by now */ cut?: ReactNode; /** the boss's, which breaks where it did on the two screens before this one, and is as big as it was there (lib/cold-topics.ts longTopic) */ boss?: boolean; long?: "" | "very"; /** it is not the topic itself, but a word about where the topic is */ quiet?: boolean; room?: string[]; tipRoom?: string[] }) {
  /* topics and tactics are written with a keyboard's quotes, and drawn with printed ones */
  const [topic, line] = [curly(children), tip && curly(tip)];
  const most = [children, ...room].reduce((a, b) => (b.length > a.length ? b : a));
  return (
    <div style={{ flex: "none", padding: "min(10px, 1.2cqh) var(--gutter) 0" }}>
      <h1 className="topic" data-size={sizeOf(most)} data-boss={boss ? "" : undefined} data-long={long} data-quiet={quiet ? "" : undefined}><Room of={room.map(curly)}>{topic}</Room></h1>
      {line || cut ? <div className="tip relative" data-cut={cut ? "" : undefined} style={{ marginTop: "min(8px, 0.9cqh)" }}>{line ? <Room of={tipRoom.map(curly)}>{line}</Room> : null}{cut}</div> : null}
    </div>
  );
}

const Room = ({ of, children }: { of: string[]; children: string }) => (
  <span className="keeps">
    {[...new Set(of)].filter((t) => t !== children).map((t) => <span key={t} className="invisible" aria-hidden="true">{t}</span>)}
    <span key="now">{children}</span>
  </span>
);

/** Something said where the clock is, because it is about the minute: nothing was heard, it was too short, yesterday's word to try once. */
export function Said({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="rise min-w-0" style={{ flex: 1, paddingBottom: 6 }}>
      <p className="said-title">{title}</p>
      {children ? <div className="tip said-line">{children}</div> : null}
    </div>
  );
}

/** The minute: the clock or what there is to say at the left, him or them at the right, and the line under both. */
export function Minute({ seconds, end, goal, mark, live = false, late = false, words, cut, self, selfShown = false, holding = 0, pose = "listen", talking = false, him, line, nothing = 0 }: {
  seconds: number;
  /** what the row of dots comes to, in seconds */
  end: number;
  /** what they were asked for, where they may go on past it. Reached, the clock and the bars up to it are what they have earned. */
  goal?: number | null;
  /** the second from which to finish, where that is asked for: the dots after it say so */
  mark?: number | null;
  live?: boolean;
  /** the last of the time there is */
  late?: boolean;
  /** in the clock's place */
  words?: ReactNode;
  /** he has cut in: what he says, over the clock. With the camera on it is where the tip was (`Topic`). */
  cut?: ReactNode;
  /** them, where Demos stands, while the camera is on. It is always given where a recording can start, and drawn only when it is `selfShown`. */
  self?: ReactNode;
  selfShown?: boolean;
  /** how many seconds nothing about how they stand has slipped */
  holding?: number;
  pose?: DemosPose;
  talking?: boolean;
  him?: Ref<DemosHandle>;
  line?: Ref<HTMLDivElement>;
  /** how much of the row was talked at and never heard: those dots, in red */
  nothing?: number;
}) {
  const there = live && !!goal && seconds >= goal;
  return (
    <div className="minute" data-gap-stage="">
      <div className="flex h-full flex-col justify-center" style={{ padding: "0 var(--gutter)" }}>
        <div className="flex items-end" style={{ justifyContent: "space-between", gap: 12 }}>
          {words ?? (
            <div className="relative min-w-0" style={{ flex: 1 }}>
              {cut ?? (holding > 0 ? <p className="text-row text-good-ink">Holding {holding}s</p> : null)}
              <p className="clock" data-clock="" data-on={live ? "" : undefined} data-there={there ? "" : undefined} data-late={late ? "" : undefined} role={live ? "timer" : undefined} aria-hidden={live ? undefined : true}>{clock(seconds)}</p>
            </div>
          )}
          {selfShown ? null : <Demos ref={him} pose={pose} talking={talking} size="min(118px, 38cqh)" />}
          {self}
        </div>
        {nothing > 0
          ? <Line key="nothing" bars={[]} to={nothing} tone="var(--bad)" height="min(92px, 29cqh)" />
          : <Line key="line" ref={line} bars={[]} to={0} live={live} mark={mark && end > 0 ? mark / end : undefined} height="min(92px, 29cqh)" />}
        {/* Nothing the clock over it is already saying: where the line ends, and once they are past that, where it was. */}
        <div className="ends relative" aria-hidden="true">
          <span>{words ? "0:00" : "\u00a0"}</span>
          {mark && mark < end ? <span className="absolute" style={{ left: `${(mark / end) * 100}%` }}>{clock(mark)}</span> : null}
          {there ? <span className="absolute" style={{ left: `${(goal / Math.max(goal, end)) * 100}%`, translate: "-100%" }}>{clock(goal)}</span> : <span>{clock(end)}</span>}
        </div>
      </div>
    </div>
  );
}

/** No mic: what to do about it stands where the minute would, and he waits at the end of it if there is room for him. On a short phone it scrolls, and says so with a rule. */
export function Blocked({ children }: { children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const box = el.current;
    if (!box) return;
    const look = () => setMore(box.scrollHeight - box.clientHeight > 1);
    const watch = new ResizeObserver(look);
    watch.observe(box);
    for (const child of box.children) watch.observe(child);
    look();
    return () => watch.disconnect();
  }, []);
  return (
    <>
      <div ref={el} className="flex min-h-0 flex-1 flex-col overflow-y-auto" style={{ padding: "min(10px, 1.2cqh) var(--gutter) 12px" }}>
        <div className="flex-none">{children}</div>
        <div className="spare"><Demos pose="think" size={106} /></div>
      </div>
      {more ? <div aria-hidden="true" className="flex-none" style={{ height: 2, marginBottom: 10, background: "var(--edge)" }} /> : null}
    </>
  );
}

/** A phone can open its mic in thirty milliseconds, so the second half of a double tap on Record is a press on Stop. Nobody has anything to stop this soon. */
const JUST_ON_MS = 500;

/**
 * The key, and the one line over it. Record and Stop are the same key in the same
 * place: it goes down to start, latches half way while it is listening and is the
 * only red key there is. While the phone is being asked for its mic it stays down.
 */
export function RecordKey({ state, over, kind, beside, locked = false, stops = "Stop and score this recording", onRecord, onStop, keyRef }: {
  /** `off` is before the page has woken up: it is down and grey, and comes up when it can be pressed */
  state: "off" | "ready" | "opening" | "live";
  /** Only what is news: a red key with a square on it needs no words. Empty, its line is kept, so nothing moves. */
  over: ReactNode;
  /** which of the lines it is (lib/rep-screen.ts `overRecord`) */
  kind?: string;
  /** a second, small key at the end of its row: the camera */
  beside?: ReactNode;
  /** it opens the way to pay, and is the colour of that */
  locked?: boolean;
  /** what Stop is called, where it does something else with it */
  stops?: string;
  onRecord?: () => void;
  onStop?: () => void;
  keyRef?: Ref<HTMLButtonElement>;
}) {
  const live = state === "live";
  const since = useRef(0);
  useLayoutEffect(() => { if (live) since.current = performance.now(); }, [live]);
  /* a finger's: a keyboard's click has no detail, and is never half of a tap */
  const stop = (e: MouseEvent) => { if (e.detail === 0 || performance.now() - since.current >= JUST_ON_MS) onStop?.(); };
  return (
    <div style={{ flex: "none", padding: "0 var(--gutter)" }}>
      <p className="over" data-record-cue="" data-kind={kind}><span>{over}</span></p>
      <div className="relative">
        <button
          ref={keyRef}
          type="button"
          className="rec"
          data-on={live ? "" : undefined}
          data-tone={locked && !live ? "royal" : undefined}
          aria-busy={state === "opening" || undefined}
          aria-disabled={state === "off" || undefined}
          aria-label={live ? stops : "Record"}
          aria-haspopup={locked && !live ? "dialog" : undefined}
          /* the cameras' hook, so no gate depends on a word */
          data-record={live ? "stop" : "start"}
          onClick={live ? stop : onRecord}
        >
          <span className="halo" />
          <Mic />
          <span className="square" />
          {/* Stop plays its own, once the mic is shut */}
          {state === "off" ? null : <TapTick moment={live ? null : "primary"} />}
        </button>
        {beside}
      </div>
    </div>
  );
}

/** The quiet key under it: Not now, or Start over. A new key each time, so the second half of a double tap on Record never lands on it; and Start over is no wider than its words, because a thumb on its way to Stop is just above it. With nothing to say its place is kept. */
export function UnderKey({ name, on, children, onClick }: { name?: string; /** the colour of its words, where it is another kind of door */ on?: string; children?: ReactNode; onClick?: () => void }) {
  return (
    <div style={{ flex: "none", padding: "min(16px, 1.8cqh) var(--gutter) calc(6px + var(--safe-b))" }}>
      {name ? <Key key={name} data-under={name} tone="quiet" style={{ ...(on ? { "--on": on } : null), ...(name === "over" ? { width: "fit-content", margin: "0 auto", padding: "0 12px" } : null) } as CSSProperties} onClick={onClick}>{children}</Key> : <div style={{ height: 44 }} />}
    </div>
  );
}
