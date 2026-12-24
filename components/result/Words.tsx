"use client";

/**
 * What they said, in words you can press. A filler is pink and plays; a pause is
 * a chip between two words, blue when it came between two sentences and hollow when
 * it did not (lib/pause-mark.ts), and plays; any other word opens
 * what to say instead (components/WordSheet.tsx). A word said three times or
 * more, and a vague one, are underlined in Variety's colour. The marks are the
 * engine's own (lib/transcript-words.ts), so a pink word is one that was counted.
 *
 * Where nothing can play it, a filler and a pause are marks and not keys: a key
 * that does nothing is never drawn.
 *
 * One tab stop for all of it: the arrows, Home and End walk it, and Tab leaves.
 */

import { Fragment, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Key } from "@/components/press/Key";
import type { TakeAudio } from "@/components/TakeAudio";
import { PlayMark } from "./PlayMark";
import { WordSheet } from "@/components/WordSheet";
import { fillerMoment, pauseMoment, type HeardMoment } from "@/lib/heard";
import { PAUSE_WHY_WORDS, pauseWhy, type MarkedPause } from "@/lib/pause-mark";
import type { SaidPiece } from "@/lib/said";
import type { TranscriptUnit } from "@/lib/transcript-words";
import { curly } from "@/lib/typeset";

type Clip = Pick<HeardMoment, "from" | "until">;
/** Whether this is the part of the recording that is sounding. */
export const sounding = (take: TakeAudio | null, m: Clip) => !!take?.span && Math.abs(take.span.from - m.from) < 0.05 && Math.abs(take.span.until - m.until) < 0.05;
/** Plays it, or stops it while it plays. */
export const hear = (take: TakeAudio | null, m: Clip) => { if (sounding(take, m)) take?.pause(); else take?.play(m.from, m.until); };

const KIND = { um: { on: "var(--pink-ink)" }, pause: { on: "var(--blue-ink)" }, word: { on: "var(--violet-ink)" }, good: { on: "var(--good-ink)" }, wrong: { on: "var(--ink)" }, all: { on: "var(--ink)" } } as const;
/** A second of the recording, on a key of its own. It stays down for as long as it sounds. */
export function HearKey({ moment, take, children }: { moment: HeardMoment; take: TakeAudio; children?: string }) {
  const on = sounding(take, moment);
  return <Key size="s" tone="plain" className="hear" data-kind={moment.kind} data-on={on ? "" : undefined} aria-pressed={on} aria-label={moment.label} style={{ "--on": KIND[moment.kind].on } as CSSProperties} onClick={() => hear(take, moment)}><PlayMark on={on} />{children ?? moment.clock}</Key>;
}

/** What a screen reader hears after a marked word. */
const SPOKEN = { filler: ", filler", vague: ", vague", repeat: ", said 3 or more times" } as const;

export function Words({ pieces, take = null, repId = null, doorToWords = true }: {
  pieces: readonly SaidPiece[];
  /** the recording, where there is one to play */
  take?: TakeAudio | null;
  /** the stored recording, filed with a word saved from it */
  repId?: string | null;
  /** the sheet's row to Say it better goes there: not in the middle of a result */
  doorToWords?: boolean;
}) {
  const [open, setOpen] = useState<TranscriptUnit | null>(null);
  const [current, setCurrent] = useState(0);
  const refs = useRef(new Map<number, HTMLSpanElement>());
  const sound = take?.playable ? take : null;
  /* everything that can be pressed, in order */
  const stops = useMemo(() => pieces.flatMap((p, i) => (p.kind === "word" ? (p.mark === "filler" && (p.start === null || !sound) ? [] : [i]) : p.kind === "pause" && sound ? [i] : [])), [pieces, sound]);
  const tab = stops.includes(current) ? current : stops[0];

  const move = (to: number) => { const i = stops[Math.max(0, Math.min(stops.length - 1, to))]; setCurrent(i); refs.current.get(i)?.focus(); };
  const press = (i: number) => {
    const p = pieces[i];
    setCurrent(i);
    if (p.kind === "pause") return hear(sound, pauseMoment({ ...p.pause, t: p.t, len: p.len }));
    if (p.kind !== "word") return;
    if (p.mark === "filler" && p.start !== null) hear(sound, fillerMoment({ word: p.filler ?? p.display, t: p.start }));
    else setOpen(p);
  };
  const onKey = (e: KeyboardEvent, i: number) => {
    const at = stops.indexOf(i);
    const to = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: stops.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); move(to); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); press(i); }
  };
  const key = (i: number) => ({ ref: (el: HTMLSpanElement | null) => { if (el) refs.current.set(i, el); else refs.current.delete(i); }, role: "button" as const, tabIndex: i === tab ? 0 : -1, onClick: () => press(i), onKeyDown: (e: KeyboardEvent) => onKey(e, i) });

  if (!pieces.some((p) => p.kind === "word")) return null;
  return (
    <>
      <div role="group" aria-label="What you said. Every word opens what to say instead." className="words">
        {pieces.map((p, i) => {
          if (p.kind === "gap") return <Fragment key={i}>{curly(p.text)}</Fragment>;
          if (p.kind === "cut") return <Fragment key={i}>{i ? " " : ""}<span aria-hidden="true" className="cut">…</span> </Fragment>;
          if (p.kind === "pause") {
            const m = pauseMoment({ ...p.pause, t: p.t, len: p.len });
            const why = pauseWhy(p.pause as MarkedPause);
            const look = { className: "hush", "data-miss": why === "between" ? undefined : "" };
            const says = <>{p.len.toFixed(1)}s</>;
            return <Fragment key={i}>{sound ? <span {...key(i)} {...look} aria-label={m.label} aria-pressed={sounding(sound, m)} data-lit={sounding(sound, m) ? "" : undefined} data-pause-moment="">{says}</span> : <span {...look}>{says}<span className="sr-only"> pause, {PAUSE_WHY_WORDS[why]}</span></span>}{" "}</Fragment>;
          }
          const m = p.mark === "filler" && p.start !== null ? fillerMoment({ word: p.filler ?? p.display, t: p.start }) : null;
          if (p.mark === "filler") return sound && m
            ? <span key={i} {...key(i)} aria-label={m.label} aria-pressed={sounding(sound, m)} data-word-mark="filler" className="um" data-lit={sounding(sound, m) ? "" : undefined}>{curly(p.text)}</span>
            : <span key={i} data-word-mark="filler" className="um">{curly(p.text)}<span className="sr-only">{SPOKEN.filler}</span></span>;
          return <span key={i} {...key(i)} aria-haspopup="dialog" aria-expanded={open?.n === p.n} data-word-mark={p.mark ?? undefined} data-word-key={p.key} data-open={open?.n === p.n ? "" : undefined} className="tw">{curly(p.text)}{p.mark ? <span className="sr-only">{SPOKEN[p.mark]}</span> : null}</span>;
        })}
      </div>
      {open ? <WordSheet unit={open} onPlay={sound ? (t) => sound.play(t) : undefined} repId={repId} doorToWords={doorToWords} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
