"use client";

/**
 * The same thing said two ways, one over the other, and which was the better one.
 * Demos says each of them as the screen opens, once: a word at a time, a blip under each
 * (his own voice), and the line stands up under the words as he goes. Where it goes quiet
 * he shuts his mouth and the line stays a row of dots, for as long as it would. So what
 * is different is something they hear.
 *
 * Then he waits, because he asked. Pressing one is the answer. The right one goes green
 * and is ticked on the ding; the other stays as it is, the tick lands on the right one,
 * and nothing sounds. What is different about the two rises under them either way, and
 * only then does the key at the foot come up. The mark on each says that one again, before
 * they have answered and after.
 *
 * Any tap ends the showing and both are there whole, and that tap is not an answer. With
 * motion off they are simply there.
 */

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Tick } from "@/components/press/icons";
import { Line } from "@/components/press/Line";
import { NEW_MS, still } from "@/components/press/still";
import { PlayMark } from "@/components/result/PlayMark";
import type { TraitDef } from "@/content/traits";
import { haptic } from "@/lib/haptics";
import { playTalk, unlockIntroSound } from "@/lib/intro-sound";
import { playSound } from "@/lib/sound";
import { lineOfTelling, spoken, tell, type ToldKind } from "@/lib/telling";
import { curly } from "@/lib/typeset";

/** between the end of one and the start of the next */
const REST_MS = 700;
/** What a place on the line is, where it is more than a word. An um has its own colour already. */
const HUE: Partial<Record<ToldKind, string>> = { quiet: "var(--dot-blue)", left: "var(--ink-3)", point: "var(--cut)" };
/** `walkthrough` has the way most people say it first, and the better one after it. */
export const BETTER = 1;

export function TwoWays({ ways, from, picked, onPick, onTalk }: {
  ways: TraitDef["walkthrough"];
  /** ms from the screen opening until he starts */
  from: number;
  /** which they said was the better one, and null until they have. Back from the next screen it is as they left it, and he does not say them again. */
  picked: number | null;
  onPick: (which: number) => void;
  /** his mouth: it moves while there are words */
  onTalk: (on: boolean) => void;
}) {
  const both = useMemo(() => {
    const told = [tell(ways.before.line, { quiet: ways.quiet }), tell(ways.after.line, { quiet: ways.quiet, slow: ways.slow })];
    const seconds = Math.max(...told.map((t) => t.seconds));
    return told.map((t, i) => {
      const line = lineOfTelling(t, seconds);
      const hues = new Map(line.kinds.flatMap((k, at) => { const hue = k && HUE[k]; return hue ? [[at, hue] as const] : []; }));
      return { ...line, hues, told: t, name: (i ? ways.after : ways.before).name };
    });
  }, [ways]);

  const [shown] = useState(() => picked !== null || still());
  /** how many words of each have been said; all of them, once it has been shown */
  const [said, setSaid] = useState<number[]>(() => both.map((w) => (shown ? w.told.words.length : 0)));
  const [on, setOn] = useState<number | null>(null);
  /** both have been said, or somebody would not wait */
  const [over, setOver] = useState(shown);
  const timers = useRef<number[]>([]);
  const talk = useRef(onTalk);
  talk.current = onTalk;
  const hush = useCallback(() => { timers.current.forEach((id) => window.clearTimeout(id)); timers.current = []; talk.current(false); }, []);

  /** Says one, then whatever comes after it. */
  const say = useCallback((which: number, after?: () => void) => {
    hush();
    const { words, seconds } = both[which].told;
    const later = (s: number, run: () => void) => timers.current.push(window.setTimeout(run, s * 1000));
    setOn(which);
    setSaid((x) => x.map((n, i) => (i === which ? 0 : n)));
    talk.current(true);
    words.forEach((w, i) => later(w.at, () => {
      setSaid((x) => x.map((n, k) => (k === which ? i + 1 : n)));
      if (w.kind === "quiet") talk.current(false);
      else { playTalk(); if (words[i - 1]?.kind === "quiet") talk.current(true); }
    }));
    later(seconds, () => { setOn(null); talk.current(false); after?.(); });
  }, [both, hush]);
  /** Both, whole, and nobody saying either. `but` is about to be said again, from the start. */
  const whole = useCallback((but = -1) => {
    hush();
    setOn(null);
    setSaid(both.map((w, i) => (i === but ? 0 : w.told.words.length)));
  }, [both, hush]);

  /** the press that ended the showing, and the one a card is under: where they are the same it has done what it was for */
  const ended = useRef(-1);
  const under = useRef(0);
  /** the showing is over, however it ended: he has asked, and from here a press is an answer */
  const asks = useRef(() => {});
  /* The showing: the first, a breath, the second. */
  useEffect(() => {
    if (shown) return;
    const born = performance.now();
    const done = () => { window.clearTimeout(id); document.removeEventListener("pointerdown", hurry, true); };
    asks.current = () => { done(); setOver(true); };
    const id = window.setTimeout(() => say(0, () => { timers.current.push(window.setTimeout(() => say(1, asks.current), REST_MS)); }), from);
    const hurry = (e: Event) => {
      if (performance.now() - born < NEW_MS) return;
      ended.current = e.timeStamp;
      asks.current();
      whole(Number((e.target as Element | null)?.closest?.<HTMLElement>("[data-hear]")?.dataset.hear ?? -1));
    };
    document.addEventListener("pointerdown", hurry, true);
    return done;
    // once, as the screen opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => hush, [hush]);

  const press = (which: number) => {
    const spent = under.current === ended.current;
    under.current = 0;
    if (spent) return;
    unlockIntroSound();
    /* a keyboard's, in the middle of it */
    if (!over) { asks.current(); return whole(); }
    if (picked !== null) return say(which);
    whole();
    onPick(which);
    if (which === BETTER) { playSound("ding"); haptic("ding"); }
  };
  const hear = (which: number) => {
    unlockIntroSound();
    if (!over) asks.current();
    const stop = on === which;
    whole(stop ? -1 : which);
    if (!stop) say(which);
  };
  /* on a short phone what is different is under the edge of the page, so it is brought up as it comes */
  const why = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (picked !== null) why.current?.scrollIntoView({ block: "nearest", behavior: still() ? "auto" : "smooth" }); }, [picked]);
  const right = both[BETTER].name;
  return (
    <div className="two-ways" role="group" aria-label={curly(ways.ask)} data-asks={over && picked === null ? "" : undefined}>
      {both.map((w, i) => {
        const at = said[i];
        const to = at === 0 ? 0 : at >= w.told.words.length ? w.ends[w.ends.length - 1] : w.ends[at - 1];
        const won = i === BETTER && picked === BETTER;
        return (
          <div key={w.name} className="way-card">
            <button type="button" className="choice way" data-telling={i} data-saying={on === i ? "" : undefined} data-mark={won ? "good" : undefined} aria-label={`${picked === null ? "" : "Hear it. "}${w.name}: ${spoken(w.told)}`} onPointerDown={(e) => { under.current = e.timeStamp; }} onClick={() => press(i)}>
              <span className="way-name">{w.name}{i === BETTER && picked !== null ? <span className="land text-good-ink" aria-hidden="true"><Tick size={15} /></span> : null}</span>
              <Line bars={w.bars} to={to} ums={w.ums} counted hues={w.hues} tone={won ? "var(--good-ink)" : undefined} height="var(--way-tall)" dot={4} className={w.ums.length ? "way-counts" : ""} />
              <span className="way-said" aria-hidden="true">
                {w.told.words.map((x, k) => {
                  /* the space after it is struck, or is not, with the word it goes on to */
                  const [after, on] = [w.told.words[k + 1] ? " " : "", w.told.words[k + 1]?.kind === x.kind];
                  return <Fragment key={k}><span data-kind={x.kind === "word" ? undefined : x.kind} data-said={k < at ? "" : undefined}>{x.kind === "quiet" ? <span className="hush"><i /><i /><i /></span> : curly(x.text)}{on ? after : ""}</span>{on ? "" : after}</Fragment>;
                })}
              </span>
            </button>
            <button type="button" className="ico way-hear" data-hear={i} aria-label={on === i ? "Stop" : `Hear it: ${w.name}`} onClick={() => hear(i)}><PlayMark on={on === i} size={12} /></button>
          </div>
        );
      })}
      {/* its place is kept, so nothing moves when it comes */}
      <p ref={why} className={`tip way-note ${picked === null ? "invisible" : "rise"}`} aria-hidden="true">{curly(ways.note)}</p>
      <p role="status" className="sr-only">{picked === null ? "" : `${picked === BETTER ? `Yes. ${right}` : `It’s the other one. ${right}`}. ${curly(ways.note)}`}</p>
    </div>
  );
}
