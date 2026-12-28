"use client";

/**
 * One turn of a round, recorded: the mic, the clock, the line standing up as they
 * talk, and everything that can take the mic away. What it looks like is the
 * recorder's (components/rep/Minute.tsx), and so are its rules (app/rep/page.tsx,
 * which has a camera, a crowd and a cut-in to look after as well):
 *
 *  - nothing sounds or buzzes from the press on Record to the end of it; the start
 *    is felt on the press, before the mic is open;
 *  - one press is one recording, however slowly the phone opens its mic, and a
 *    phone that refuses leaves nothing running behind it;
 *  - one clock, the recording's own: the seconds on the screen, the stop at the end
 *    of them and how loud each part was are all read off it;
 *  - how loud somebody is goes from the mic straight to the page and never through
 *    React (it used to draw the whole screen eleven times a second);
 *  - nobody is recorded without being told: a press that is called off, or a phone
 *    put away, while the mic is still opening means it opens for nobody and is let go;
 *  - it can wait, while they are asked whether they are leaving;
 *  - a phone that stops hearing (a call, another app, the mic pulled out) ends it
 *    there, with everything before that kept and sent, and said. While they are being
 *    asked it is not sent: the sheet says that it goes, so it goes
 *    (lib/use-take.test.ts has every one of these).
 */

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { DemosHandle } from "@/components/demos/Demos";
import { hushFloor } from "@/components/press/playing";
import { lieDown, pen, reached } from "@/components/rep/voice";
import { setAudioSession } from "@/lib/audio-session";
import { ENVELOPE_RATE, sampleEnvelope } from "@/lib/envelope";
import { haptic, warmHaptics } from "@/lib/haptics";
import type { Lost } from "@/lib/hostile-view";
import { onAppleMobile } from "@/lib/pose-client";
import { silenceAll, unlockSound } from "@/lib/sound";
import { speechRecorder } from "@/lib/speech-recorder";
import { MIN_TAKE_MS } from "@/lib/unheard";

/** What was heard, known the moment it stops. */
export interface Heard {
  seconds: number;
  /** how loud, twenty a second (lib/envelope.ts) */
  levels: number[];
  /** the line as it stood */
  at: ReturnType<typeof reached>;
  lost: Lost | null;
}
/** And the recording itself, a moment later. */
export interface Taken extends Heard { blob: Blob }

export interface Take {
  /** `opening` is from the press on Record until the phone has opened its mic */
  state: "ready" | "opening" | "live";
  /** it has been opening long enough to say so: the phone's own question is up */
  slow: boolean;
  seconds: number;
  /** the phone said no, or has none */
  blocked: { missing: boolean } | null;
  /** what the mic writes to: the row of dots, the key, him */
  row: RefObject<HTMLDivElement | null>;
  key: RefObject<HTMLButtonElement | null>;
  him: RefObject<DemosHandle | null>;
  start: () => void;
  stop: () => void;
  /** Start over: thrown away here, and nothing is sent. While the phone is still opening its mic, that press is called off. */
  discard: () => void;
  /** wait, while the leave sheet is up, and go on */
  hold: () => void;
  goOn: () => void;
  /** how much has been said so far, and the line it made; null where none of it could be sent anyway */
  spoken: () => { seconds: number; bars: number[]; to: number } | null;
  /** the phone's no is not the next claim's */
  clear: () => void;
}

interface Live {
  recorder: MediaRecorder;
  stream: MediaStream;
  ctx: AudioContext | null;
  raf: number;
  chunks: Blob[];
  startedAt: number;
  /** since when it has been waiting, on the same clock */
  heldAt: number | null;
  /** the leave sheet is up, whether or not this browser can wait for it */
  asked: boolean;
  levels: number[];
  offWatch: () => void;
}

const ranMs = (r: Live) => Math.max(0, (r.heldAt ?? performance.now()) - r.startedAt);
/** What is left of it is only what is kept for as long as this screen is: the mic is let go at once. */
function letGo(r: Live) {
  r.offWatch();
  cancelAnimationFrame(r.raf);
  r.stream.getTracks().forEach((t) => t.stop());
  void r.ctx?.close().catch(() => {});
}

export function useTake({ cap, onStop, onTaken, onShort, onDropped }: {
  /** the most it runs, in seconds, and what the row of dots comes to */
  cap: number;
  /** it has stopped, whoever stopped it: the screen moves on with what was heard */
  onStop: (heard: Heard) => void;
  onTaken: (taken: Taken) => void;
  /** over before there was anything to hear */
  onShort: (seconds: number) => void;
  /** it ended by itself while they were being asked whether they were leaving: it is gone, and there is nothing left to ask */
  onDropped: (seconds: number) => void;
}): Take {
  const [state, setState] = useState<Take["state"]>("ready");
  const [slow, setSlow] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [blocked, setBlocked] = useState<Take["blocked"]>(null);
  const row = useRef<HTMLDivElement | null>(null);
  const key = useRef<HTMLButtonElement | null>(null);
  const him = useRef<DemosHandle | null>(null);
  const live = useRef<Live | null>(null);
  const starting = useRef(false);
  /** which press on Record is the one that counts: what the phone answers to an earlier one is let go */
  const ask = useRef(0);
  const gone = useRef(false);
  const lost = useRef<Lost | null>(null);
  const tell = useRef({ cap, onStop, onTaken, onShort, onDropped });
  tell.current = { cap, onStop, onTaken, onShort, onDropped };

  useEffect(() => {
    if (state !== "opening") return setSlow(false);
    const id = window.setTimeout(() => setSlow(true), 700);
    return () => window.clearTimeout(id);
  }, [state]);

  const stop = useCallback(() => {
    const r = live.current;
    if (!r) return;
    /* Claimed first: the recorder's own stop event finds nothing to stop. */
    live.current = null;
    cancelAnimationFrame(r.raf);
    const ms = ranMs(r);
    setState("ready");
    if (ms < MIN_TAKE_MS) {
      r.recorder.onstop = null;
      try { if (r.recorder.state !== "inactive") r.recorder.stop(); } catch {}
      letGo(r);
      lost.current = null;
      haptic("warning");
      lieDown(row.current);
      setSeconds(0);
      return tell.current.onShort(ms / 1000);
    }
    haptic("recordStop");
    /* The phone's haptics went to sleep under the mic, and what comes next is felt. */
    warmHaptics();
    const seconds = Math.min(tell.current.cap, Math.max(1, Math.round(ms / 1000)));
    /* where it went is where the recording ends, and the two are said side by side */
    const heard: Heard = { seconds, levels: [...r.levels], at: reached(r.levels, tell.current.cap), lost: lost.current && { ...lost.current, at: seconds } };
    lost.current = null;
    tell.current.onStop(heard);
    void (async () => {
      const blob = await new Promise<Blob>((resolve) => {
        const take = () => resolve(new Blob(r.chunks, { type: r.recorder.mimeType }));
        /* The mic went and the recorder stopped itself: what it caught is all here, and no second stop is coming. */
        if (r.recorder.state === "inactive") return take();
        r.recorder.onstop = take;
        /* and one that never answers still hands over what it caught */
        window.setTimeout(take, 3000);
        try { r.recorder.stop(); } catch { take(); }
      });
      letGo(r);
      if (!gone.current) tell.current.onTaken({ ...heard, blob });
    })();
  }, []);

  const discard = useCallback(() => {
    const r = live.current;
    if (!r) {
      if (!starting.current) return;
      ask.current++;
      starting.current = false;
      return setState("ready");
    }
    live.current = null;
    r.recorder.onstop = null;
    try { if (r.recorder.state !== "inactive") r.recorder.stop(); } catch {}
    letGo(r);
    lost.current = null;
    lieDown(row.current);
    setSeconds(0);
    setState("ready");
  }, []);

  /** It ended, and not by their hand. */
  const end = useCallback(() => {
    const r = live.current;
    if (!r?.asked) return stop();
    const seconds = Math.min(tell.current.cap, ranMs(r) / 1000);
    discard();
    tell.current.onDropped(seconds);
  }, [stop, discard]);

  const start = useCallback(() => {
    if (starting.current || live.current) return;
    starting.current = true;
    const mine = ++ask.current;
    const off = () => gone.current || mine !== ask.current;
    setBlocked(null);
    setSeconds(0);
    setState("opening");
    /* Whatever is still waiting to be heard or felt is called off, and the start is felt now, so its motor is over before the mic is listening. The press also lets this page sound later. */
    unlockSound();
    silenceAll();
    hushFloor();
    haptic("recordStart");
    void (async () => {
      let stream: MediaStream | null = null;
      try {
        setAudioSession("auto");
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        /* Called off, or the phone put away, before it was open: nobody is looking, so nobody is listened to. */
        if (off() || document.visibilityState === "hidden") {
          stream.getTracks().forEach((t) => t.stop());
          if (!off()) setState("ready");
          return;
        }
        const recorder = speechRecorder(stream);
        const r: Live = { recorder, stream, ctx: null, raf: 0, chunks: [], startedAt: performance.now(), heldAt: null, asked: false, levels: [], offWatch: () => {} };
        recorder.ondataavailable = (e) => { if (e.data.size > 0) r.chunks.push(e.data); };
        recorder.addEventListener("stop", () => { if (live.current === r) end(); });
        const track = stream.getAudioTracks()[0];
        const watch = () => {
          if (live.current !== r) return;
          const away = document.visibilityState === "hidden";
          if (track?.readyState !== "ended" && !track?.muted && !(away && onAppleMobile())) return;
          lost.current = { at: ranMs(r) / 1000, why: away ? "hidden" : "mic" };
          end();
        };
        document.addEventListener("visibilitychange", watch);
        track?.addEventListener("mute", watch);
        track?.addEventListener("ended", watch);
        r.offWatch = () => {
          document.removeEventListener("visibilitychange", watch);
          track?.removeEventListener("mute", watch);
          track?.removeEventListener("ended", watch);
        };
        recorder.start(1000);
        r.startedAt = performance.now();
        live.current = r;
        /* How loud they are is a kindness, and its absence never stops anybody talking. */
        try { r.ctx = listen(r, { row, key, him, cap: tell.current.cap }); } catch {}
        setState("live");
      } catch (e) {
        stream?.getTracks().forEach((t) => t.stop());
        if (off()) return;
        const name = e instanceof DOMException ? e.name : "";
        setBlocked({ missing: name === "NotFoundError" || name === "DevicesNotFoundError" || name === "OverconstrainedError" });
        haptic("error");
        setState("ready");
      } finally {
        if (mine === ask.current) starting.current = false;
      }
    })();
  }, [end]);

  /* It waits: the recorder pauses, and its clock is moved on by exactly as long as it waited. A browser that cannot pause goes on, and so does its clock. */
  const hold = useCallback(() => {
    const r = live.current;
    if (!r || r.heldAt !== null) return;
    r.asked = true;
    try {
      r.recorder.pause();
      if (r.recorder.state !== "paused") return;
    } catch { return; }
    r.heldAt = performance.now();
    him.current?.level(0);
  }, []);
  const goOn = useCallback(() => {
    const r = live.current;
    if (!r) return;
    r.asked = false;
    if (r.heldAt === null) return;
    /* It would not go on, so what was said goes to him. */
    try { r.recorder.resume(); } catch { return stop(); }
    r.startedAt += performance.now() - r.heldAt;
    r.heldAt = null;
  }, [stop]);

  const spoken = useCallback(() => {
    const r = live.current;
    if (!r || ranMs(r) < MIN_TAKE_MS) return null;
    return { seconds: Math.floor(ranMs(r) / 1000), ...reached(r.levels, tell.current.cap) };
  }, []);
  const clear = useCallback(() => { setBlocked(null); setSeconds(0); }, []);

  useEffect(() => {
    if (state !== "live") return;
    const id = window.setInterval(() => {
      const r = live.current;
      if (!r) return;
      const s = Math.floor(ranMs(r) / 1000);
      setSeconds(Math.min(s, tell.current.cap));
      if (s >= tell.current.cap) end();
    }, 100);
    return () => window.clearInterval(id);
  }, [state, end]);

  /* Left with the mic open: it is let go, and nothing of it is sent. */
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      const r = live.current;
      live.current = null;
      if (!r) return;
      try { if (r.recorder.state !== "inactive") r.recorder.stop(); } catch {}
      letGo(r);
    };
  }, []);

  return { state, slow, seconds, blocked, row, key, him, start, stop, discard, hold, goOn, spoken, clear };
}

/** From the mic to the page: the dots stand up, his ears go with it, and so does the light round Stop. */
function listen(r: Live, on: { row: Take["row"]; key: Take["key"]; him: Take["him"]; cap: number }): AudioContext {
  const ctx = new AudioContext();
  /* iOS makes one asleep, even inside a press */
  void ctx.resume().catch(() => {});
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  ctx.createMediaStreamSource(r.stream).connect(analyser);
  const data = new Uint8Array(analyser.fftSize);
  const write = pen(on.cap);
  /* loud and quiet are this voice's own, in this room, so ordinary speech moves him on any mic */
  let [peak, floor, halo] = [0, 1, 0];
  const tick = () => {
    r.raf = requestAnimationFrame(tick);
    if (r.heldAt !== null) return;
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (const v of data) sum += ((v - 128) / 128) ** 2;
    const rms = Math.sqrt(sum / data.length);
    peak = Math.max(peak * 0.985, rms);
    floor = Math.min(floor * 1.01 + 0.0005, rms);
    const level = Math.sqrt(Math.min(1, Math.max(0, (rms - floor) / Math.max(peak - floor, 0.03))));
    on.him.current?.level(level);
    halo += (level - halo) * 0.36;
    on.key.current?.style.setProperty("--level", halo.toFixed(3));
    sampleEnvelope(r.levels, performance.now() - r.startedAt, Math.min(1, rms * 4), ENVELOPE_RATE);
    write(on.row.current, r.levels);
  };
  r.raf = requestAnimationFrame(tick);
  return ctx;
}
