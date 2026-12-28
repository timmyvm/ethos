"use client";

/**
 * Something that can be heard, and it is always this: a round key, its name, the line of it,
 * and the words of it if there are any, lit as they are said. It lies flat on the page with
 * nothing round it. An um on the line is pink and a quiet is light blue; a needle goes along
 * it, and a finger on the line has the needle.
 *
 *   const sound = useRecording(url, 41);
 *   <Player sound={sound} title="You, at 0:31" ums={[2.4]} quiets={[{ at: 5, len: 1.2 }]} words={words} />
 *
 * Who makes the sound is the caller's (./playing.tsx: a recording, the one a screen holds, or
 * Demos). How loud it was is `bars`; without it the line is drawn from the words, or from the
 * quiets (lib/player-line.ts). One plays at a time in the whole app. Where a row has no room
 * for a line it is a small key that says "Hear it": `HearIt`.
 *
 * It is told by what it does: a sound still on its way holds the key down with three dots, and
 * one that cannot be had says so where the line was, with the words still there to be read.
 */

import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { clock } from "@/lib/glance";
import { haptic } from "@/lib/haptics";
import { playedLine, wordAt, type PlayedWord, type Quiet } from "@/lib/player-line";
import { curly } from "@/lib/typeset";
import { Key } from "./Key";
import { Line, SLOTS } from "./Line";
import type { Playable } from "./playing";

export { useRecording, useSaying, useTakeSound, type Playable } from "./playing";

/** Play, or stop while it sounds. Drawn in the middle of its own box, so that it is in the middle of a round key. */
const Mark = ({ on, size }: { on: boolean; size: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" fill="currentColor" style={{ flex: "none", display: "block" }}>
    {on ? <><rect x="3" y="2" width="5.4" height="16" rx="2.2" /><rect x="11.6" y="2" width="5.4" height="16" rx="2.2" /></> : <path d="M4.4 3.2v13.6a1.7 1.7 0 0 0 2.6 1.46l11-6.8a1.7 1.7 0 0 0 0-2.92L7 1.74a1.7 1.7 0 0 0-2.6 1.46z" />}
  </svg>
);

/** Follows a sound: `go` is told where it is at every frame while it sounds, and once more whenever it stops or is put somewhere else. */
export function useAlong(sound: Playable, go: (at: number) => void): void {
  const run = useRef(go);
  run.current = go;
  useLayoutEffect(() => { run.current(sound.at()); });
  useEffect(() => {
    if (!sound.on) return;
    let raf = 0;
    const step = () => { run.current(sound.at()); raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [sound]);
}

/* -------------------------------------------------------------------- the chips */
/** The space before a chip, which never breaks: so it is always with the word before it, and never alone at the start of a line. `first` where there is no word before it. */
const Held = ({ first }: { first?: boolean }) => (first ? null : <>{"\u00a0"}</>);
/** An um in a line of words. It brings its own space before it: `went<UmChip>um</UmChip> home`. */
export const UmChip = ({ children, first, lit = false }: { children: ReactNode; first?: boolean; /** it is being heard */ lit?: boolean }) => <><Held first={first} /><span className="um chip" data-lit={lit ? "" : undefined}>{children}</span></>;
/**
 * What was started twice in a line of words, round the words as they were said the second
 * time: `Most<RestartChip>most people</RestartChip> think`. It may be a few words, and turns
 * onto the next line as they do.
 */
export const RestartChip = ({ children, first, lit = false }: { children: ReactNode; first?: boolean; lit?: boolean }) => <><Held first={first} /><span className="chip" data-restart="" data-lit={lit ? "" : undefined}>{children}</span></>;
/** A quiet in a line of words, with its seconds in it: `home.<PauseChip len={1.4} /> Then`. */
export const PauseChip = ({ len, first, lit = false }: { len: number; first?: boolean; lit?: boolean }) => <><Held first={first} /><span className="chip" data-pause="" data-lit={lit ? "" : undefined}>{len.toFixed(1)}s<span className="sr-only"> of quiet</span></span></>;

/** The words of a sound, in order: chips and all. `at` marks which of them is which for whoever lights them. */
function Said({ words }: { words: readonly PlayedWord[] }) {
  return (
    <>
      {words.map((w, i) => (
        <Fragment key={i}>
          {/* a chip brings its own space, and what was struck is struck through the space to the next */}
          {i && w.kind !== "um" && w.kind !== "quiet" ? " " : ""}
          <span data-word="" data-kind={w.kind === "left" || w.kind === "point" ? w.kind : undefined}>
            {w.kind === "um" ? <UmChip first={!i}>{curly(w.text)}</UmChip> : w.kind === "quiet" ? <PauseChip first={!i} len={w.len ?? 0} /> : curly(w.text)}
          </span>
        </Fragment>
      ))}
    </>
  );
}

/* ------------------------------------------------------------------- the player */
export function Player({ sound, title, name, bars, words, ums, quiets, over, length = false, className = "" }: {
  sound: Playable;
  /** what it is, over its line: "You, at 0:31". It may hold a tick, or a word after it. */
  title?: ReactNode;
  /** the same, for somebody who hears the page, where the title is more than words */
  name?: string;
  /** how loud it was from its start to its end, 0 to 1, in however many places */
  bars?: readonly number[] | null;
  /** what is said in it, under the line */
  words?: readonly PlayedWord[];
  /** the second of each um in it, where `words` does not say */
  ums?: readonly number[];
  quiets?: readonly Quiet[];
  /** how long its line is, where a longer one stands beside it: a word is as wide in both */
  over?: number;
  /** how long it is, at the right of its name; while it sounds, how far it has got */
  length?: boolean;
  className?: string;
}) {
  const { seconds } = sound;
  const long = Math.max(over ?? 0, seconds, 0.1);
  const line = useMemo(() => playedLine({ seconds, over, bars, words, ums, quiets }), [seconds, over, bars, words, ums, quiets]);
  const hues = useMemo(() => new Map([...[...line.points].map((i) => [i, "var(--point, var(--voice))"] as const), ...[...line.quiets].map((i) => [i, "var(--quiet)"] as const)]), [line]);
  const box = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const places = useRef<HTMLDivElement>(null);
  const needle = useRef<HTMLElement>(null);
  const said = useRef<HTMLParagraphElement>(null);
  const far = useRef<HTMLSpanElement>(null);
  /** a finger has the needle, and where it has put it */
  const held = useRef<{ id: number; at: number; was: boolean; from: number } | null>(null);
  const [grabbed, setGrabbed] = useState(false);
  const drawn = useRef({ place: -2, word: -2, live: false, clock: "" });

  /** Straight to the page, and only what changed: it goes by sixty times a second. */
  const draw = useCallback((where: number) => {
    /* on its way, nothing of it has been heard yet */
    const at = held.current ? held.current.at : sound.coming && where < 0.02 ? -0.01 : where;
    const live = sound.on || !!held.current || at > 0.02;
    const d = drawn.current;
    if (needle.current && track.current) needle.current.style.transform = `translateX(${((Math.max(0, at) / long) * track.current.clientWidth).toFixed(2)}px)`;
    const place = live ? Math.floor((at / long) * SLOTS) : SLOTS;
    if (place !== d.place && places.current) { d.place = place; [...places.current.children].forEach((el, i) => el.toggleAttribute("data-later", i > place)); }
    const word = live && words ? wordAt(words, at) : -2;
    if (word !== d.word && said.current) { d.word = word; [...said.current.querySelectorAll("[data-word]")].forEach((el, i) => { el.toggleAttribute("data-later", word > -2 && i > word); el.toggleAttribute("data-now", i === word); }); }
    if (live !== d.live) { d.live = live; box.current?.toggleAttribute("data-live-line", live); }
    const now = clock(live ? Math.max(0, at) : seconds);
    if (now !== d.clock && far.current) { d.clock = now; far.current.textContent = now; }
    const t = track.current;
    if (t) { const s = Math.max(0, at); t.setAttribute("aria-valuenow", s.toFixed(1)); t.setAttribute("aria-valuetext", `${clock(s)} of ${clock(seconds)}`); }
  }, [sound, long, seconds, words]);
  useAlong(sound, draw);

  const placeOf = (x: number) => { const r = track.current!.getBoundingClientRect(); return Math.min(seconds, Math.max(0, ((x - r.left) / Math.max(1, r.width)) * long)); };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || e.button !== 0 || sound.none) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    held.current = { id: e.pointerId, at: placeOf(e.clientX), was: sound.on, from: sound.at() };
    /* under a finger it is quiet, and it goes on from where the finger lets go */
    if (sound.on) sound.stop();
    haptic("tap");
    setGrabbed(true);
    draw(0);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const h = held.current;
    if (!h || h.id !== e.pointerId) return;
    const was = Math.floor((h.at / long) * SLOTS);
    h.at = placeOf(e.clientX);
    const is = Math.floor((h.at / long) * SLOTS);
    /* the ums can be felt as they go by under the thumb */
    if (is !== was && line.ums.some((i) => i > Math.min(was, is) && i <= Math.max(was, is))) haptic("detent");
    draw(0);
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const h = held.current;
    if (!h || h.id !== e.pointerId) return;
    held.current = null;
    setGrabbed(false);
    /* the page was being scrolled after all: it is as it was */
    if (e.type === "pointercancel") { if (h.was) sound.play(h.from); else sound.to(h.from); return; }
    sound.play(h.at);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const step = Math.max(0.5, seconds / 20), at = sound.at();
    const to = { ArrowRight: at + step, ArrowUp: at + step, ArrowLeft: at - step, ArrowDown: at - step, Home: 0, End: seconds - 0.1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    if (sound.on) sound.play(Math.min(seconds, Math.max(0, to)));
    else { sound.to(to); draw(sound.at()); }
  };

  const called = name ?? (typeof title === "string" ? title : "it");
  const wrong = sound.failed > 0 && !sound.on;
  return (
    <div ref={box} className={`player ${className}`} data-player="" data-on={sound.on ? "" : undefined} data-held={grabbed ? "" : undefined}>
      {sound.element}
      <Key tone="plain" className="play-key" busy={sound.coming && !wrong} disabled={sound.none} data-lit={sound.on ? "" : undefined} aria-pressed={sound.on} aria-label={`${sound.on ? "Stop" : "Play"} ${called}`} onClick={() => (sound.on ? sound.stop() : sound.play())}><Mark on={sound.on} size={17} /></Key>
      <div className="min-w-0 flex-1">
        {title || length ? <p className="play-name"><span className="min-w-0">{title}</span>{length ? <span ref={far} className="figures-fixed">{clock(seconds)}</span> : null}</p> : null}
        {wrong ? (
          <p className="play-lost" role="status">{sound.failed > 1 ? "Still nothing. Look again later." : <>The sound didn’t load. <button type="button" className="text-link" onClick={() => sound.play()}>Try again</button></>}</p>
        ) : (
          <div ref={track} className="play-line" role="slider" tabIndex={sound.none ? -1 : 0} aria-label={`Where in ${called}`} aria-valuemin={0} aria-valuemax={Number(seconds.toFixed(1))} aria-valuenow={0} aria-disabled={sound.none || undefined} data-no-swipe="" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onKeyDown={onKeyDown}>
            <Line ref={places} bars={line.bars} to={Math.round((seconds / long) * SLOTS)} ums={line.ums} hues={hues} height={40} dot={3.5} />
            <i ref={needle} aria-hidden="true" />
          </div>
        )}
      </div>
      {words?.length ? <p ref={said} className="play-words"><Said words={words} /></p> : null}
    </div>
  );
}

/** The same sound where there is no room for a line: a small key with the play mark, and it says "Hear it" and never a time. */
export function HearIt({ sound, label, children = "Hear it" }: { sound: Playable; /** what it is, for somebody who cannot see what it stands beside */ label?: string; children?: string }) {
  return (
    <>
      {sound.element}
      <Key tone="plain" size="s" className="hear-it" or="Try again" busy={sound.coming} disabled={sound.none} data-lit={sound.on ? "" : undefined} aria-pressed={sound.on} aria-label={label} onClick={() => (sound.on ? sound.stop() : sound.play())}><Mark on={sound.on} size={12} />{sound.failed && !sound.on ? "Try again" : children}</Key>
    </>
  );
}
