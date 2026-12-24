"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { setAudioSession } from "@/lib/audio-session";
import { repAudioUrl } from "@/lib/client-data";
import { hushOthers, shouldStop } from "@/components/TakeAudio";
import { phraseAt, type TimedWord } from "@/lib/say";
import { fetchTakeWords } from "@/lib/say-store";

/** What a key plays: a stretch of one stored recording. */
interface RecordingMoment {
  repId: string;
  from: number;
  until: number;
  /** what it is of, where one recording has more than one key on a page */
  of?: string;
}

export interface Moments {
  element: ReactNode;
  playing: RecordingMoment | null;
  /** Recordings whose sound could not be had: what they would have played stands as text. */
  lost: ReadonlySet<string>;
  play: (m: RecordingMoment) => void;
  /** Finds where a phrase was said in a recording, and plays it. `not` is the phrase it replaced, which it is never found inside. */
  hear: (repId: string, phrase: string, not?: string) => void;
  stop: () => void;
}

/** A breath before what was said, and one after it. */
export const LEAD_S = 1;
export const TAIL_S = 1.5;

/**
 * One audio element for moments from several recordings (#507): the
 * sentence they said, and each later recording that used the better
 * phrase. Each recording's link is asked of the server once (app/api/audio
 * signs it for this account alone) and kept for the visit, and so are its
 * timed words, which are only read when somebody asks to hear something in
 * it. One sound at a time, as useTakeAudio plays a take: a new moment replaces
 * the last, and anything else on the page gives way.
 */
export function useMoments(): Moments {
  const ref = useRef<HTMLAudioElement | null>(null);
  const links = useRef(new Map<string, string | null>());
  const words = useRef(new Map<string, TimedWord[] | null>());
  const stopAt = useRef<number | null>(null);
  const [playing, setPlaying] = useState<RecordingMoment | null>(null);
  const [lost, setLost] = useState<ReadonlySet<string>>(new Set());
  const [src, setSrc] = useState<string | null>(null);
  const want = useRef<RecordingMoment | null>(null);

  const ended = useCallback(() => {
    stopAt.current = null;
    setPlaying(null);
    setAudioSession("auto");
  }, []);

  const start = useCallback((a: HTMLAudioElement, m: RecordingMoment) => {
    a.currentTime = Math.max(0.001, m.from);
    stopAt.current = m.until;
    hushOthers(document.querySelectorAll<HTMLMediaElement>("audio, video"), a);
    setAudioSession("playback");
    a.play().catch(() => {
      setAudioSession("auto");
      setPlaying(null);
    });
  }, []);

  const play = useCallback(
    (m: RecordingMoment) => {
      want.current = m;
      setPlaying(m);
      void (async () => {
        let link = links.current.get(m.repId);
        if (link === undefined) {
          link = await repAudioUrl(m.repId).catch(() => null);
          links.current.set(m.repId, link);
        }
        if (want.current !== m) return;
        if (!link) {
          setLost((s) => new Set([...s, m.repId]));
          setPlaying(null);
          return;
        }
        const a = ref.current;
        if (!a) return;
        if (a.getAttribute("src") === link) start(a, m);
        else setSrc(link);
      })();
    },
    [start]
  );

  const hear = useCallback(
    (repId: string, phrase: string, not?: string) => {
      /* lit from the press, while its words are read */
      const asked = { repId, from: 0, until: 0, of: phrase };
      want.current = asked;
      setPlaying(asked);
      void (async () => {
        let said = words.current.get(repId);
        if (said === undefined) {
          const got = await fetchTakeWords([repId]).catch(() => null);
          /* a read that failed is asked again the next time; a recording with no timed words has none */
          if (got) words.current.set(repId, (said = got.get(repId) ?? null));
        }
        if (want.current !== asked) return;
        const at = phraseAt(said, phrase, not);
        if (at) return play({ repId, from: Math.max(0, at.start - LEAD_S), until: at.end + TAIL_S, of: phrase });
        setPlaying(null);
        if (said !== undefined) setLost((s) => new Set([...s, repId]));
      })();
    },
    [play]
  );

  const stop = useCallback(() => {
    want.current = null;
    ref.current?.pause();
    ended();
  }, [ended]);

  /* A new link: once it can play, the moment asked for plays. */
  useEffect(() => {
    const a = ref.current;
    const m = want.current;
    if (!a || !src || !m) return;
    const go = () => start(a, m);
    a.addEventListener("loadedmetadata", go, { once: true });
    a.load();
    return () => a.removeEventListener("loadedmetadata", go);
  }, [src, start]);

  useEffect(
    () => () => {
      setAudioSession("auto");
    },
    []
  );

  const element = (
    /* eslint-disable-next-line jsx-a11y/media-has-caption */
    <audio
      ref={ref}
      src={src ?? undefined}
      preload="metadata"
      data-say-audio
      onTimeUpdate={(e) => {
        if (shouldStop(e.currentTarget.currentTime, stopAt.current)) e.currentTarget.pause();
      }}
      onPause={ended}
      onEnded={ended}
      onError={() => {
        const m = want.current;
        if (m) setLost((s) => new Set([...s, m.repId]));
        ended();
      }}
    />
  );
  return { element, playing, lost, play, hear, stop };
}
