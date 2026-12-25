"use client";

/**
 * Hear it back. The line they made is the player: what has sounded is orange,
 * every um is pink, and a finger anywhere on it goes there. So
 * they hear the thing itself and never have to take our word for it.
 *
 * It plays through the recording's one audio element (components/TakeAudio.tsx),
 * which the screen holds, so a word pressed further down and this are never two
 * voices at once. Where Demos cut in, his face is on the line, and what he said
 * is a key that plays from a second before it.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { Face } from "@/components/press/art";
import { Key } from "@/components/press/Key";
import { Line } from "@/components/press/Line";
import { HearKey } from "@/components/result/Words";
import { PlayMark } from "@/components/result/PlayMark";
import type { TakeAudio } from "@/components/TakeAudio";
import { ErrorLine } from "@/components/ui/ErrorState";
import { clock } from "@/lib/glance";
import type { FillerHit, Pause } from "@/lib/metrics";
import { grooveOf } from "@/lib/record";
import { resultLine, umPlaces } from "@/lib/result-line";

export function AudioScrubber({ take, durationS, fillers, pauses, marks = [], bars }: {
  take: TakeAudio;
  durationS: number;
  fillers: FillerHit[];
  pauses: readonly Pause[];
  /** when Demos cut in, and what he said (the games) */
  marks?: readonly { t: number; label: string }[];
  /** the line as it was drawn when they made it; without it, it is drawn from the pauses */
  bars?: readonly number[];
}) {
  const seconds = Math.max(durationS, 0.1);
  const ums = useMemo(() => umPlaces([...fillers].sort((a, b) => a.t - b.t).map((f) => f.t), seconds), [fillers, seconds]);
  const line = useMemo(() => bars ?? resultLine([], grooveOf({ seconds, pauses, ums: fillers.map((f) => f.t) }, 1, "cream")), [bars, seconds, pauses, fillers]);
  const [t, setT] = useState(0);
  const [on, setOn] = useState(false);
  const played = useRef<HTMLDivElement>(null);

  /* The element outlives this, and other things on the screen play it, so all of it is read off the element. Its own clock ticks four times a second; the colour goes along with the frame. */
  useEffect(() => {
    const a = take.ref.current;
    if (!a) return;
    let raf = 0;
    const draw = () => { if (played.current) played.current.style.setProperty("--sounded", `${Math.min(100, (a.currentTime / seconds) * 100).toFixed(2)}%`); };
    const follow = () => { draw(); if (!a.paused && !a.ended) raf = requestAnimationFrame(follow); };
    const time = () => { setT(a.currentTime); draw(); };
    const start = () => { setOn(true); cancelAnimationFrame(raf); follow(); };
    const stop = () => { setOn(false); cancelAnimationFrame(raf); time(); };
    time();
    if (!a.paused && !a.ended) start();
    const events = [["timeupdate", time], ["seeked", time], ["play", start], ["pause", stop], ["ended", stop]] as const;
    for (const [e, f] of events) a.addEventListener(e, f);
    return () => { cancelAnimationFrame(raf); for (const [e, f] of events) a.removeEventListener(e, f); };
  }, [take.ref, seconds]);

  const toggle = () => {
    const a = take.ref.current;
    if (!a) return;
    if (on) a.pause();
    /* every start names its second (#406): from where it stopped, or from the top once it has finished */
    else take.play(a.ended || a.currentTime >= durationS - 0.1 ? 0 : a.currentTime);
  };
  const look = { bars: line, ums, height: 64, dot: 3.6 } as const;
  /* nothing here to press that would do nothing: where the fillers were can still be seen */
  if (take.failed) return (
    <section data-player="">
      <h2 className="section-head">Hear it back</h2>
      <Line {...look} tone="var(--off)" style={{ marginTop: 14 }} />
      <ErrorLine onRetry={take.retry} className="mt-3">The sound didn’t load.</ErrorLine>
    </section>
  );
  return (
    <section data-player="">
      <h2 className="section-head">Hear it back</h2>
      <div className="flex items-center" style={{ gap: 14, marginTop: marks.length ? 38 : 14 }}>
        <Key size="sq" tone="plain" aria-label={on ? "Pause" : "Play"} onClick={toggle}><span style={{ marginRight: on ? 4 : 0 }}><PlayMark on={on} size={17} /></span></Key>
        <div className="scrub">
          <Line {...look} tone="var(--voice-2)" />
          <div ref={played} className="gone" aria-hidden="true"><Line {...look} /></div>
          {marks.map((m) => <span key={m.t} aria-hidden="true" style={{ position: "absolute", top: -30, left: `${Math.min(100, (m.t / seconds) * 100)}%`, marginLeft: -12 }}><Face size={24} /></span>)}
          <input type="range" min={0} max={seconds} step={0.1} value={t} onChange={(e) => take.play(Number(e.target.value))} aria-label="Where it is" aria-valuetext={`${clock(t)} of ${clock(seconds)}`} />
        </div>
      </div>
      <div className="ends" style={{ marginLeft: 64 }}><span aria-hidden="true" className="figures-fixed">{clock(t)}</span><span aria-hidden="true">{clock(seconds)}</span></div>
      {marks.length ? <div className="flex" style={{ flexWrap: "wrap", gap: 10, marginTop: 10 }}>{marks.map((m) => <HearKey key={m.t} take={take} moment={{ kind: "pause", t: m.t, clock: clock(m.t), from: Math.max(0, m.t - 1), until: Math.min(seconds, m.t + 4), label: `${m.label} ${clock(m.t)}, from a second before I cut in` }}>{`“${m.label}”`}</HearKey>)}</div> : null}
    </section>
  );
}
