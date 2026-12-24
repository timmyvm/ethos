"use client";

import { useEffect, useState } from "react";
import { Key } from "@/components/press/Key";
import { useTakeAudio } from "@/components/TakeAudio";

/** The recording, played: a small key that stays lit for as long as it sounds. Nothing is drawn where there is no audio to play. */
export function PlayTake({ audioUrl, seconds, children = "Play it" }: { audioUrl: string | null; seconds: number; children?: string }) {
  const audio = useTakeAudio(audioUrl, seconds);
  const [playing, setPlaying] = useState(false);
  /* The element is the hook's; its own events say whether it sounds. */
  useEffect(() => {
    const a = audio.ref.current;
    if (!a) return;
    const on = () => setPlaying(true);
    const off = () => setPlaying(false);
    a.addEventListener("play", on);
    a.addEventListener("pause", off);
    a.addEventListener("ended", off);
    return () => {
      a.removeEventListener("play", on);
      a.removeEventListener("pause", off);
      a.removeEventListener("ended", off);
    };
  }, [audio.ref, audioUrl]);
  const press = () => {
    if (playing) return audio.pause();
    const a = audio.ref.current;
    audio.play(a && !a.ended && a.currentTime > 0 && a.currentTime < seconds - 0.1 ? a.currentTime : 0);
  };
  return (
    <>
      {audio.element}
      {audio.playable ? (
        <Key tone="plain" size="s" data-play-take="" aria-pressed={playing} onClick={press}>
          <svg width="11" height="13" viewBox="0 0 18 20" aria-hidden="true" style={{ marginRight: -3 }}>
            {playing ? <path d="M4 2v16M14 2v16" stroke="currentColor" strokeWidth="5.6" strokeLinecap="round" /> : <path d="M2 2.6v14.8a1.4 1.4 0 0 0 2.1 1.2l12.3-7.4a1.4 1.4 0 0 0 0-2.4L4.1 1.4A1.4 1.4 0 0 0 2 2.6z" fill="currentColor" />}
          </svg>
          {playing ? "Pause" : children}
        </Key>
      ) : null}
    </>
  );
}
