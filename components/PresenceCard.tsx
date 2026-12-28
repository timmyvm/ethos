"use client";

import { useRef } from "react";
import { Key } from "@/components/press/Key";
import { PlayMark } from "@/components/result/PlayMark";
import { FoldRows } from "@/components/result/Rows";
import type { TakeAudio } from "@/components/TakeAudio";
import { clock } from "@/lib/glance";
import type { DeliveryMetrics, DeliveryMoment } from "@/lib/presence";
import { cameraRows, sawWords } from "@/lib/result-camera";
import { useOnSale } from "@/lib/use-on-sale";

/**
 * What the camera saw. The moments come first, because each is a second somebody can go to:
 * pressed, it plays from there, the clip while this screen still has it and the sound of it after
 * that. The four figures fold under them. Its own number, never mixed into the Ethos one, which is
 * from the voice alone: so a week of voice and a week of video can still be compared.
 *
 * The camera is read on the phone and costs nothing to serve, so the ring while they talk is
 * everybody's. What Premium opens is this, and where nothing is for sale nobody is told of it.
 */
export function PresenceCard({ metrics, moments, previous = null, premium, videoUrl = null, take = null, onUpgrade }: {
  metrics: DeliveryMetrics;
  moments: readonly DeliveryMoment[];
  /** the last video's score */
  previous?: number | null;
  premium: boolean;
  /** the clip, held in this tab. It was never sent anywhere and never will be. */
  videoUrl?: string | null;
  /** the sound of it, where there is one to play */
  take?: TakeAudio | null;
  onUpgrade: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const onSale = useOnSale();
  if (!premium) {
    if (!onSale) return null;
    return (
      <section className="take-camera" data-presence="door">
        <h2 className="section-head">What the camera saw</h2>
        <p className="tip" style={{ marginTop: 4, textWrap: "pretty" }}>Your posture, your hands and where you looked, all measured on this device.{moments.length ? ` It caught ${moments.length} moment${moments.length === 1 ? "" : "s"}.` : ""}</p>
        <Key tone="royal" size="s" style={{ marginTop: 12 }} onClick={onUpgrade}>See it with Premium</Key>
      </section>
    );
  }
  const plays = !!videoUrl || !!take?.playable;
  const from = (t: number) => {
    const clip = video.current;
    if (clip) { clip.currentTime = t; void clip.play().catch(() => {}); clip.scrollIntoView({ block: "nearest" }); }
    else take?.play(Math.max(0, t - 0.4));
  };
  return (
    <section className="take-camera" data-presence="">
      <h2 className="section-head">What the camera saw</h2>
      {videoUrl ? (
        <>
          <video ref={video} src={videoUrl} controls playsInline style={{ display: "block", width: "100%", marginTop: 10, borderRadius: 16, background: "#000" }} />
          <p className="take-hint" style={{ marginTop: 8 }}>The clip is only here. Leave this screen and it’s gone.</p>
        </>
      ) : null}
      {moments.length ? (
        <ul className="take-moments">
          {moments.map((m, i) => {
            const says = <><b className="figures-fixed">{clock(m.t)}</b><span className="min-w-0 flex-1">{sawWords(m)}</span></>;
            return <li key={i}>{plays ? <button type="button" className="go-row" data-moment="" aria-label={`Play from ${clock(m.t)}, ${sawWords(m)}`} onClick={() => from(m.t)}>{says}<PlayMark /></button> : <div className="go-row">{says}</div>}</li>;
          })}
        </ul>
      ) : null}
      <FoldRows rows={cameraRows(metrics, previous).map((r) => ({ ...r, inside: <p>{r.why}</p> }))} />
    </section>
  );
}
