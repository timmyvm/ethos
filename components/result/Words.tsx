"use client";

/**
 * All of what they said, to press and to hear. It lights as it is said, so the reading edge is
 * where the voice is. An um is a pink chip, a pause that did its job a blue one with its
 * seconds in it, and what was started twice an amber one, round the words as they were said the
 * second time; pressed, each is heard in its moment, and a restart from its first try. Any other
 * word plays from there on, and pressed again as it is being said it stops.
 *
 * Three at the most have a plain line under them: those may have a better one, so they play, and open
 * it if there is (components/WordSheet.tsx). Nobody is told by a sheet that a word was the right one.
 *
 * What each piece is comes from lib/result-words.ts, and the marks are the engine's own, so a
 * pink word is one that was counted. Where nothing can play it a mark is a mark and not a key.
 *
 * One tab stop for all of it: the arrows, Home and End walk it, and Tab leaves.
 */

import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { PauseChip, RestartChip, UmChip, useAlong, type Playable } from "@/components/press/Player";
import type { TakeAudio } from "@/components/TakeAudio";
import { WordSheet } from "@/components/WordSheet";
import { heardFrom, lastBefore, type Better, type Spoken } from "@/lib/result-words";
import { curly } from "@/lib/typeset";
import type { WordAnswer } from "@/lib/words";
import { AI_CONSENT_STATUS } from "@/lib/ai-consent";
import { WordsUnavailable, answerFor, askFor, heldAnswer } from "@/lib/words-client";

const at = (s: Spoken) => (s.kind === "text" ? null : s.at);
const chip = (s: Spoken | undefined): boolean => s?.kind === "um" || s?.kind === "pause" || s?.kind === "again";
/** still this one, though the needle is a hair before it: a sound starts where it can and not where it was asked to */
const NEAR_S = 0.12;

const askOf = ({ unit }: Better) => askFor(unit.display, unit.sentence, unit.inSentence);
const swapped = (a: WordAnswer | null | undefined): WordAnswer | null => (a?.verdict === "swap" && a.alternatives.length ? a : null);
/** Said on its sheet where a better one could not be looked up. */
const MISSED = "I couldn’t look that one up.";
const NO_SIGNAL = "I need a signal to look that one up.";

/**
 * Which of them have a better one. What came with the recording and what this phone has been told
 * already is known from the first frame. The others may have: that is asked when one is pressed and
 * never before, because it is a question to the service that writes the feedback, one a word, and a
 * page of somebody's words would ask it eight times to be looked at. One that turns out to be right
 * as it is only sounds, like any other, and its line goes: nobody is shown a sheet to be told so.
 */
function useBetter(words: readonly Spoken[]) {
  const some = useMemo(() => words.flatMap((w, i) => (w.kind === "word" && w.better ? [{ i, better: w.better }] : [])), [words]);
  const [told, setTold] = useState<ReadonlyMap<number, WordAnswer | null>>(new Map());
  useEffect(() => setTold(new Map()), [some]);
  const known = useMemo(() => new Map(some.flatMap(({ i, better }) => { const a = better.known ?? heldAnswer(askOf(better)); return a ? [[i, swapped(a)] as const] : []; })), [some]);
  const asks = useRef<AbortController | null>(null);
  useEffect(() => () => asks.current?.abort(), [some]);
  /** What there is to say about it, asked if it has to be: the better ones, null where it was the right word, or a line of why nobody could say. Undefined where they said Not now, or pressed another. */
  const ask = useCallback(async (i: number, better: Better): Promise<WordAnswer | string | null | undefined> => {
    asks.current?.abort();
    const mine = (asks.current = new AbortController());
    const a = await answerFor(askOf(better), mine.signal).catch((e: unknown) => (!(e instanceof WordsUnavailable) ? MISSED : e.status === AI_CONSENT_STATUS ? undefined : e.offline ? NO_SIGNAL : MISSED));
    if (mine.signal.aborted || a === undefined || typeof a === "string") return mine.signal.aborted ? undefined : a;
    setTold((was) => new Map(was).set(i, swapped(a)));
    return swapped(a);
  }, []);
  const all = useMemo(() => new Map([...known, ...told]), [known, told]);
  return { known: all, ask };
}

export function Words({ words: said, take, sound, seconds, repId = null, doorToWords = true }: {
  words: readonly Spoken[];
  take: TakeAudio;
  /** the whole of it, which the record on the same page plays as well */
  sound: Playable;
  seconds: number;
  /** the stored recording, filed with a word saved from it */
  repId?: string | null;
  /** the sheet's row to Say it better goes there: not in the middle of a result */
  doorToWords?: boolean;
}) {
  const { known, ask } = useBetter(said);
  /* one that is right as it is is only a word, and plays on from where it was said */
  const words = useMemo(() => said.map((w, i): Spoken => (w.kind === "word" && w.better && known.get(i) === null ? { ...w, better: null } : w)), [said, known]);
  /** the one that is being asked about */
  const [asking, setAsking] = useState<number | null>(null);
  const [open, setOpen] = useState<{ better: Better; answer: WordAnswer | string; part: { from: number; until: number } | null; i: number } | null>(null);
  /** Asks, and shows what came of it. One that was the right word has sounded, and that is all: its sheet is only up if it was tried again on it. */
  const look = (i: number, better: Better, part: { from: number; until: number } | null) => ask(i, better).then((answer) => {
    setAsking((was) => (was === i ? null : was));
    if (answer) setOpen({ better, answer, part, i });
    else if (answer === null) setOpen((was) => (was?.i === i ? null : was));
  });
  const [current, setCurrent] = useState(0);
  const els = useRef(new Map<number, HTMLElement>());
  const plays = take.playable;
  /* everything that can be pressed, in order: with nothing to play them, only the ones with a better one */
  const stops = useMemo(() => words.flatMap((w, i) => (w.kind !== "text" && ((plays && w.at !== null) || (w.kind === "word" && w.better)) ? [i] : [])), [words, plays]);
  const timed = useMemo(() => words.flatMap((w, i) => { const t = at(w); return t === null ? [] : [{ i, t }]; }), [words]);
  const tab = stops.includes(current) ? current : stops[0];

  /* ---------------------------------------------- lit as they are said, straight to the page */
  const drawn = useRef({ now: -1, edge: Infinity });
  const { span, ref: audio } = take;
  /* other words start out with nothing said of them: these marks are ours and not React's, so nobody else takes them off */
  useEffect(() => {
    const all = els.current;
    drawn.current = { now: -1, edge: Infinity };
    return () => all.forEach((el) => { el.removeAttribute("data-now"); el.removeAttribute("data-later"); });
  }, [timed]);
  const along = useCallback((where: number) => {
    /* asked of the sound itself: for a moment at the end of one it has stopped and nobody has been told, and the page would go grey and come back */
    const sounds = sound.on && audio.current?.paused === false;
    const k = sounds ? lastBefore(timed, where + 0.03) : -1;
    /* one moment of it is heard where it stands: the rest of the page does not go dark for it */
    const edge = sounds && !span ? k : Infinity;
    const d = drawn.current;
    if (k !== d.now) { els.current.get(timed[d.now]?.i)?.removeAttribute("data-now"); els.current.get(timed[k]?.i)?.setAttribute("data-now", ""); }
    if (edge !== d.edge) timed.forEach((w, n) => els.current.get(w.i)?.toggleAttribute("data-later", n > edge));
    drawn.current = { now: k, edge };
  }, [timed, sound.on, span, audio]);
  useAlong(sound, along);

  const press = (i: number) => {
    const w = words[i];
    setCurrent(i);
    const part = plays ? heardFrom(w, seconds) : null;
    if (w.kind === "word" && w.better) {
      const { better } = w, alone = part?.until === undefined ? null : { from: part.from, until: part.until };
      if (alone) take.play(alone.from, alone.until);
      const has = known.get(i);
      if (has) return setOpen({ better, answer: has, part: alone, i });
      setAsking(i);
      return void look(i, better, alone);
    }
    if (!part) return;
    /* it is this one that is sounding: that is the press that stops it */
    const now = timed[drawn.current.now]?.i;
    if (sound.on && now === i && sound.at() > part.from - NEAR_S) return take.pause();
    take.play(part.from, part.until);
  };
  const move = (to: number) => { const i = stops[Math.max(0, Math.min(stops.length - 1, to))]; setCurrent(i); els.current.get(i)?.focus(); };
  const onKey = (e: KeyboardEvent, i: number) => {
    const here = stops.indexOf(i);
    const to = { ArrowRight: here + 1, ArrowDown: here + 1, ArrowLeft: here - 1, ArrowUp: here - 1, Home: 0, End: stops.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); move(to); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); press(i); }
  };
  const can = new Set(stops);
  const bind = (i: number) => ({
    ref: (el: HTMLElement | null) => { if (el) els.current.set(i, el); else els.current.delete(i); },
    ...(can.has(i) ? { role: "button" as const, tabIndex: i === tab ? 0 : -1, onClick: () => press(i), onKeyDown: (e: KeyboardEvent) => onKey(e, i) } : null),
  });

  return (
    <>
      <div role="group" aria-label={plays ? "What you said. Press a word to hear it." : "What you said."} className="words">
        {words.map((w, i) => {
          /* a chip keeps to the word before it, with a space of its own that does not break; one after another chip may go to the next line */
          const held = chip(words[i + 1]) && !chip(words[i - 1]), alone = !i || (chip(words[i - 1]) || (words[i - 1].kind === "text" && chip(words[i - 2])));
          if (w.kind === "text") return <Fragment key={i}>{curly(held ? w.text.replace(/\s+$/, "") : w.text)}</Fragment>;
          if (w.kind === "pause") return <Fragment key={i}><span {...bind(i)} data-pause-moment="" className="spoken"><PauseChip len={w.len} first={alone} /></span>{" "}</Fragment>;
          if (w.kind === "um") return <span key={i} {...bind(i)} data-word-mark="filler" className="spoken"><UmChip first={alone}>{curly(w.text)}</UmChip><span className="sr-only">, counted</span></span>;
          if (w.kind === "again") return <span key={i} {...bind(i)} data-word-mark="restart" className="spoken"><RestartChip first={alone}>{curly(w.text)}</RestartChip><span className="sr-only">, said again</span></span>;
          return <span key={i} {...bind(i)} data-better={w.better ? "" : undefined} aria-haspopup={w.better ? "dialog" : undefined} data-open={open?.i === i || asking === i ? "" : undefined} aria-busy={asking === i || undefined} className="spoken">{w.better ? <><u>{curly(w.text)}</u><span className="sr-only">, has a better one</span>{curly(w.stop)}</> : curly(w.text + w.stop)}</span>;
        })}
      </div>
      {open ? <WordSheet unit={open.better.unit} answer={open.answer} take={plays ? take : null} part={open.part} repId={repId} doorToWords={doorToWords} onRetry={() => look(open.i, open.better, open.part)} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
