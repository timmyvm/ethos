"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { setAudioSession, takePlaying } from "@/lib/audio-session";

/** A stretch of the take being played, start and stop on its clock. */
interface TakeSpan {
  from: number;
  until: number;
}

/**
 * The take's one audio element and the one way to play it (#424). Every
 * second somebody can press plays through here, so one recording never
 * sounds twice over itself and a new play always replaces the last. Any
 * other player on the screen gives way to it, and it to them.
 */
export interface TakeAudio {
  /** The element, to render once on the screen. Null when there is no take. */
  element: ReactNode;
  ref: RefObject<HTMLAudioElement | null>;
  /** There is a take, and it has not failed to load or decode. */
  playable: boolean;
  /** There is one, and it would not load or play. Whatever would have played it says so instead. */
  failed: boolean;
  /** Ask for it again. */
  retry: () => void;
  /** The stretch playing now, when a play was given an end. */
  span: TakeSpan | null;
  /** Play from `from`; with `until`, stop there. */
  play: (from: number, until?: number) => void;
  pause: () => void;
}

/** What the screen's other players share with an <audio> or <video>. */
interface MediaLike {
  muted: boolean;
  paused: boolean;
  pause: () => void;
}

/** A moment given an end has reached it, and stops there. */
export function shouldStop(currentTime: number, stopAt: number | null): boolean {
  return stopAt !== null && currentTime >= stopAt;
}

/**
 * Whether something that just started playing sounds over the take: any
 * other <audio> or <video> on the page that is not muted, such as the
 * camera's clip of the same speech. The self-view is muted and never
 * counts.
 */
export function soundsOver(target: unknown, own: unknown): boolean {
  if (!target || target === own || typeof target !== "object") return false;
  const m = target as Partial<MediaLike>;
  return typeof m.pause === "function" && m.muted === false;
}

/** Pause everything else on the page that would sound over the take. */
export function hushOthers(media: Iterable<MediaLike>, own: unknown): void {
  for (const m of media) if (soundsOver(m, own) && !m.paused) m.pause();
}

export function useTakeAudio(src: string | null | undefined, durationS: number): TakeAudio {
  const ref = useRef<HTMLAudioElement | null>(null);
  const stopAt = useRef<number | null>(null);
  const ends = useRef(0);
  const [span, setSpan] = useState<TakeSpan | null>(null);
  /** The source that failed, so a new take starts out playable again. */
  const [failed, setFailed] = useState<string | null>(null);

  const endSpan = useCallback(() => {
    window.clearTimeout(ends.current);
    stopAt.current = null;
    setSpan(null);
  }, []);
  /* The take has stopped sounding: the phone's audio session goes back
     to the browser's own choice, so the next recording gets its mic
     (lib/audio-session.ts). Not when another player has taken over: this
     is told after that one has asked for the speaker, and would take it back. */
  const stopped = useCallback(() => {
    if (!takePlaying()) setAudioSession("auto");
    endSpan();
  }, [endSpan]);

  /*
   * Every start names its position (#406). On an iPhone a recording that
   * has never been seeked can sit unloaded at 0 and play nothing, so a
   * play always seeks first, a millisecond in when it starts from the top.
   */
  const play = useCallback(
    (from: number, until?: number) => {
      const a = ref.current;
      if (!a) return;
      const end = Number.isFinite(a.duration) && a.duration > 0 ? a.duration : durationS;
      a.currentTime = Math.max(0.001, Math.min(end - 0.05, from));
      if (until !== undefined && until > from) {
        stopAt.current = until;
        setSpan({ from, until });
      } else {
        endSpan();
      }
      /* One sound on the screen at a time: the moment replaces the
         camera's clip, or any other player, the way a new play replaces
         the last on this element. */
      hushOthers(document.querySelectorAll<HTMLMediaElement>("audio, video"), a);
      /* Out of the speaker, at media volume: an iPhone that has just
         recorded would play this through the earpiece (#458). */
      setAudioSession("playback");
      a.play().catch((e: unknown) => {
        if (!takePlaying()) setAudioSession("auto");
        if (e instanceof DOMException && e.name === "NotSupportedError" && src) setFailed(src);
        endSpan();
      });
    },
    [durationS, endSpan, src]
  );

  const pause = useCallback(() => ref.current?.pause(), []);
  const retry = useCallback(() => {
    setFailed(null);
    ref.current?.load();
  }, []);

  // A new take is a new element: nothing carries over from the last,
  // the session it asked for included.
  useEffect(() => stopped, [src, stopped]);

  /* And the other way round: anything else that starts to sound (the
     camera's clip, played from its own controls) stops the
     take. Media events do not bubble, so the document listens in the
     capture phase. */
  useEffect(() => {
    if (!src) return;
    const onPlay = (e: Event) => {
      if (soundsOver(e.target, ref.current)) ref.current?.pause();
    };
    document.addEventListener("play", onPlay, true);
    return () => document.removeEventListener("play", onPlay, true);
  }, [src]);

  const element = src ? (
    /* eslint-disable-next-line jsx-a11y/media-has-caption */
    <audio
      ref={ref}
      src={src}
      preload="metadata"
      data-take
      /* Its own clock ticks four times a second, and an um is over in half of one: so the end of a stretch is timed from the frame it is heard in. */
      onPlaying={(e) => {
        const a = e.currentTarget;
        window.clearTimeout(ends.current);
        if (stopAt.current !== null) ends.current = window.setTimeout(() => a.pause(), Math.max(0, (stopAt.current - a.currentTime) * 1000));
      }}
      onWaiting={() => window.clearTimeout(ends.current)}
      onTimeUpdate={(e) => {
        if (shouldStop(e.currentTarget.currentTime, stopAt.current)) e.currentTarget.pause();
      }}
      onPause={stopped}
      onEnded={stopped}
      onError={() => setFailed(src)}
    />
  ) : null;

  return { element, ref, playable: !!src && failed !== src, failed: !!src && failed === src, retry, span, play, pause };
}
