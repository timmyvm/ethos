"use client";

/**
 * What a `Player` plays (Player.tsx), whoever makes the sound. Three can:
 *
 *   useRecording(url, 41)                       a recording of its own: a link, a file still on this phone
 *   useRecording(() => repAudioUrl(id), 6, { from: 31, until: 37 })
 *                                               one whose link has to be asked for first, and a stretch of it
 *   useTakeSound(take, 41, { from, until })     the recording a screen holds already (components/TakeAudio.tsx)
 *   useSaying(told)                             Demos, saying something in his own voice (lib/telling.ts)
 *
 * One plays at a time in the whole app: whoever starts takes the floor, and whoever had it stops.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { setAudioSession, takePlaying } from "@/lib/audio-session";
import { playTalk } from "@/lib/intro-sound";
import type { PlayedWord } from "@/lib/player-line";
import { hushOthers, type TakeAudio } from "@/components/TakeAudio";

export interface Playable {
  /** how long it is, in seconds */
  seconds: number;
  /** it sounds, or has been asked to */
  on: boolean;
  /** it was asked for and is not here yet */
  coming: boolean;
  /** it could not be had: how many times running */
  failed: number;
  /** there is nothing to hear, and nobody has to press to find that out */
  none?: boolean;
  /** where it is, in seconds from its own start. Asked at every frame while it sounds. */
  at: () => number;
  /** from there; without it, from where it was, or from the top once it has finished */
  play: (from?: number) => void;
  stop: () => void;
  /** goes there without a sound */
  to: (at: number) => void;
  /** he is saying a word of it this moment, and not keeping quiet: his mouth moves (`useSaying`) */
  saying?: boolean;
  /** what has to be on the page for it to sound. A Player draws it. */
  element?: ReactNode;
}
export interface Part { from: number; until?: number }

/* ------------------------------------------------------------ one at a time */
let has: { stop: () => void; el: unknown } | null = null;
let listening = false;
/** Whoever is sounding stops, and this one has the floor. */
function takeFloor(stop: () => void, el: unknown = null): void {
  /* anything else on the page that starts to sound (a clip with its own controls) takes it as well */
  if (!listening) {
    listening = true;
    document.addEventListener("play", (e) => { const m = e.target as HTMLMediaElement; if (has && m !== has.el && !m.muted) { const was = has; has = null; was.stop(); } }, true);
  }
  const was = has;
  has = { stop, el };
  if (was && was.stop !== stop) was.stop();
}
const leaveFloor = (stop: () => void) => { if (has?.stop === stop) has = null; };
/** A microphone is about to open: whatever is sounding stops, and one whose link is still on its way is called off. Their own voice out of the speaker would be heard as them, and scored. */
export function hushFloor(): void {
  has?.stop();
  for (const m of document.querySelectorAll<HTMLMediaElement>("audio, video")) if (!m.muted && !m.paused) m.pause();
}
/** Nothing begins to sound while one is open. */
const micOpen = () => !!document.querySelector("[data-live]");

/** this near the end of it, it has finished */
const END_S = 0.06;
/** a sound that is here sooner than this was never on its way */
const LATE_MS = 260;

/* -------------------------------------------------------------- a recording */
/** A recording of its own, and the one element it plays through. The link may still have to be asked for: that is done at the first press, and not before. */
export function useRecording(src: string | null | (() => Promise<string | null>), seconds: number, part?: Part): Playable {
  const from = part?.from ?? 0, until = part?.until ?? null;
  const a = useRef<HTMLAudioElement | null>(null);
  const [asked, setAsked] = useState<string | null>(null);
  const link = typeof src === "string" ? src : asked;
  const [on, setOn] = useState(false);
  const [coming, setComing] = useState(false);
  const [failed, setFailed] = useState(0);
  /** where it stands while nothing plays it, and where it is to start once it is here */
  const place = useRef(0);
  /** somebody has asked for it, and it has begun to sound */
  const want = useRef(false);
  const heard = useRef(false);
  const late = useRef(0);
  const ends = useRef(0);
  const get = useRef(src);
  get.current = src;

  const rest = useCallback(() => {
    want.current = heard.current = false;
    window.clearTimeout(late.current);
    window.clearTimeout(ends.current);
    setOn(false);
    setComing(false);
  }, []);
  /* the same one every time, so that the floor knows whose it is */
  const stop = useRef(() => {});
  stop.current = () => {
    const el = a.current;
    if (el && heard.current) place.current = Math.max(0, el.currentTime - from);
    /* over: the next press is from the top. It knows that itself, and may be a little shorter than it was said to be. */
    if (el?.ended || place.current >= seconds - END_S) place.current = 0;
    rest();
    if (el && !el.paused) el.pause();
    /* another one that has taken over has asked for the speaker, and keeps it */
    if (!takePlaying()) setAudioSession("auto");
    leaveFloor(quit);
  };
  const quit = useRef(() => stop.current()).current;
  /* a link that had to be asked for may have run out: the next press asks for another */
  const lost = useCallback(() => { setFailed((n) => n + 1); if (typeof get.current === "function") setAsked(null); if (!takePlaying()) setAudioSession("auto"); leaveFloor(quit); rest(); }, [quit, rest]);

  /** It is here: from the place, out of the speaker, and nothing else sounds. Every start names its second: an iPhone's recording that was never sought can sit at 0 and play nothing (#406). */
  const start = useCallback(() => {
    const el = a.current;
    if (!el || !want.current) return;
    if (micOpen()) return stop.current();
    el.currentTime = Math.max(0.001, from + place.current);
    hushOthers(document.querySelectorAll<HTMLMediaElement>("audio, video"), el);
    setAudioSession("playback");
    el.play().catch((e: unknown) => {
      if (!want.current) return;
      if (e instanceof DOMException && e.name === "AbortError") return;
      if (e instanceof DOMException && e.name === "NotAllowedError") return stop.current();
      lost();
    });
  }, [from, lost]);

  const play = useCallback((at?: number) => {
    const el = a.current;
    if (!el || micOpen()) return;
    if (at !== undefined) place.current = at;
    if (place.current >= seconds - END_S) place.current = 0;
    want.current = true;
    takeFloor(quit, el);
    setOn(true);
    window.clearTimeout(late.current);
    late.current = window.setTimeout(() => setComing(true), LATE_MS);
    if (link && el.src && failed === 0) return start();
    /* a phone lets an element sound that was loaded by a finger, however long its link then takes */
    el.load();
    if (link) return start();
    const ask = get.current;
    if (typeof ask !== "function") return lost();
    void ask().catch(() => null).then((got) => { if (!want.current) return; if (got) setAsked(got); else lost(); });
  }, [link, seconds, failed, start, quit, lost]);

  /* the link has come, and somebody is waiting for it */
  useEffect(() => { if (asked && want.current) { a.current?.load(); start(); } }, [asked, start]);
  /* another recording: nothing carries over from the last */
  const key = typeof src === "string" ? src : null;
  useEffect(() => { place.current = 0; setFailed(0); return () => { if (want.current || (a.current && !a.current.paused)) stop.current(); }; }, [key, from, until]);

  return useMemo<Playable>(() => ({
    seconds, on, coming, failed, play,
    stop: quit,
    none: src === null,
    at: () => { const el = a.current; return el && heard.current ? Math.min(seconds, Math.max(0, el.currentTime - from)) : place.current; },
    to: (at) => { place.current = Math.min(seconds, Math.max(0, at)); const el = a.current; if (el && heard.current) { window.clearTimeout(ends.current); el.currentTime = from + place.current; } },
    element: (
      /* eslint-disable-next-line jsx-a11y/media-has-caption */
      <audio
        ref={a}
        src={link ?? undefined}
        preload={link ? "metadata" : "none"}
        data-take=""
        onPlaying={(e) => {
          if (!want.current) return;
          heard.current = true;
          window.clearTimeout(late.current);
          setComing(false);
          setFailed(0);
          /* its own clock ticks four times a second, and a word can be shorter than that */
          window.clearTimeout(ends.current);
          if (until !== null) ends.current = window.setTimeout(quit, Math.max(0, until - e.currentTarget.currentTime) * 1000);
        }}
        onWaiting={() => { if (!want.current) return; window.clearTimeout(late.current); window.clearTimeout(ends.current); late.current = window.setTimeout(() => setComing(true), LATE_MS); }}
        onTimeUpdate={(e) => { if (until !== null && heard.current && e.currentTarget.currentTime >= until) quit(); }}
        onPause={() => { if (heard.current) quit(); }}
        onEnded={() => { if (heard.current) quit(); }}
        onError={() => { if (want.current) lost(); }}
      />
    ),
  }), [seconds, on, coming, failed, play, quit, link, src === null, from, until, lost]); // eslint-disable-line react-hooks/exhaustive-deps
}

/* --------------------------------------------------- the one a screen holds */
/** The recording a screen already plays, or a stretch of it. Everything else that plays it (a word that was pressed) moves the needle of the whole one, because it is the same recording; a stretch only knows its own. */
export function useTakeSound(take: TakeAudio, seconds: number, part?: Part): Playable {
  const from = part?.from ?? 0, until = part?.until;
  const whole = part === undefined;
  const [sounds, setSounds] = useState(false);
  const [coming, setComing] = useState(false);
  const [failed, setFailed] = useState(0);
  /** Put somewhere else while nothing sounds, by something other than whoever holds this. Whoever moves it by hand draws that themselves: a finger moves it sixty times a second, and the page that holds it may have a key for every word. */
  const [, moved] = useState(0);
  const place = useRef(0);
  const mine = useRef(false);
  const el = take.ref as RefObject<HTMLAudioElement | null>;
  const { play: playTake, pause, retry, span } = take;

  useEffect(() => {
    const a = el.current;
    if (!a) return;
    let late = 0;
    const has = () => Math.max(0, a.currentTime - from);
    const go = () => setSounds(true);
    const here = () => { window.clearTimeout(late); setComing(false); setSounds(true); };
    const wait = () => { window.clearTimeout(late); late = window.setTimeout(() => setComing(true), LATE_MS); };
    const off = () => {
      window.clearTimeout(late);
      if (whole || mine.current) place.current = has() >= seconds - END_S || a.ended ? 0 : has();
      setComing(false);
      setSounds(false);
    };
    const events = [["play", go], ["playing", here], ["waiting", wait], ["pause", off], ["ended", off], ["seeked", () => { if (whole && a.paused) { place.current = has(); moved((n) => n + 1); } }]] as const;
    if (!a.paused && !a.ended) go();
    for (const [e, f] of events) a.addEventListener(e, f);
    return () => { window.clearTimeout(late); for (const [e, f] of events) a.removeEventListener(e, f); };
  }, [el, from, seconds, whole]);
  /* it would not play: said here, and counted until it does */
  const was = useRef(false);
  useEffect(() => { if (take.failed && !was.current) setFailed((n) => n + 1); was.current = take.failed; }, [take.failed]);
  useEffect(() => { if (sounds && !take.failed) setFailed(0); }, [sounds, take.failed]);

  const ours = whole || (mine.current && span !== null && until !== undefined && Math.abs(span.until - until) < 0.01);
  if (!whole && span !== null && !ours) mine.current = false;
  const on = sounds && ours;
  const quit = useRef(() => {});
  quit.current = () => {
    const a = el.current;
    if (a && on) { const at = Math.max(0, a.currentTime - from); place.current = at >= seconds - END_S ? 0 : at; }
    mine.current = false;
    leaveFloor(stop);
    pause();
  };
  const stop = useRef(() => quit.current()).current;
  return useMemo<Playable>(() => ({
    seconds, on, coming: coming && on, failed: take.failed ? Math.max(1, failed) : 0, none: !take.playable && !take.failed, stop,
    at: () => { const a = el.current; return on && a && !a.paused ? Math.min(seconds, Math.max(0, a.currentTime - from)) : place.current; },
    play: (at) => {
      if (take.failed) retry();
      const start = at ?? place.current;
      place.current = start >= seconds - END_S ? 0 : start;
      mine.current = true;
      takeFloor(stop, el.current);
      playTake(from + place.current, until);
    },
    to: (at) => { place.current = Math.min(seconds, Math.max(0, at)); const a = el.current; if (a && on) a.currentTime = from + place.current; },
  }), [seconds, on, coming, failed, take.failed, take.playable, stop, el, from, until, playTake, retry]);
}

/* -------------------------------------------------------- Demos, in his own voice */
/** What he says, a blip under each word (lib/intro-sound.ts), and quiet for as long as it says quiet. It obeys the switch for sounds, as every sound of his does; the line and the words go along with it all the same. */
export function useSaying(told: { words: readonly PlayedWord[]; seconds: number }): Playable {
  const { words, seconds } = told;
  const [on, setOn] = useState(false);
  const [saying, setSaying] = useState(false);
  const place = useRef(0);
  const began = useRef<number | null>(null);
  const timers = useRef<number[]>([]);
  const now = useCallback(() => (began.current === null ? place.current : Math.min(seconds, (performance.now() - began.current) / 1000)), [seconds]);
  const quit = useRef(() => {});
  quit.current = () => {
    place.current = now() >= seconds - END_S ? 0 : now();
    began.current = null;
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    leaveFloor(stop);
    setOn(false);
    setSaying(false);
  };
  const stop = useRef(() => quit.current()).current;
  useEffect(() => () => { if (began.current !== null) quit.current(); }, [words]);
  const play = useCallback((from?: number) => {
    /* never into a microphone: it would hear him, and score him */
    if (micOpen()) return;
    const at = from ?? now();
    const start = at >= seconds - END_S ? 0 : at;
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    takeFloor(stop);
    began.current = performance.now() - start * 1000;
    const later = (s: number, run: () => void) => { if (s >= start - 0.001) timers.current.push(window.setTimeout(run, (s - start) * 1000)); };
    for (const w of words) later(w.at, () => { setSaying(w.kind !== "quiet"); if (w.kind !== "quiet") playTalk(); });
    later(seconds, () => stop());
    setOn(true);
    setSaying(true);
  }, [words, seconds, now, stop]);
  return useMemo<Playable>(() => ({ seconds, on, coming: false, failed: 0, saying, at: now, play, stop, to: (at) => { const going = began.current !== null; if (going) quit.current(); place.current = Math.min(seconds, Math.max(0, at)); } }), [seconds, on, saying, now, play, stop]);
}
