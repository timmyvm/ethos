"use client";

import { useRef } from "react";
import { Key } from "@/components/press/Key";
import { Head, Row } from "@/components/result/Numbers";
import { clock } from "@/lib/glance";
import type { DeliveryMetrics, DeliveryMoment } from "@/lib/presence";

/**
 * What the camera saw. Its own number, never mixed into the Ethos one, which is
 * from the voice alone: so a week of voice and a week of video can still be
 * compared.
 *
 * The camera is read on the phone and costs nothing to serve, so the ring while
 * they talk is everybody's. What Premium opens is this: the score, the moments
 * with their seconds, and the clip to play them on.
 */
export function PresenceCard({ metrics, moments, previous = null, premium, videoUrl, onUpgrade }: {
  metrics: DeliveryMetrics;
  moments: readonly DeliveryMoment[];
  /** the last video's score */
  previous?: number | null;
  premium: boolean;
  /** the clip, held in this tab. It was never sent anywhere and never will be. */
  videoUrl: string | null;
  onUpgrade: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  if (!premium) {
    return (
      <section data-presence="door">
        <Head>What the camera saw</Head>
        <p className="tip" style={{ marginTop: 4, textWrap: "pretty" }}>Your posture, your hands, your head and where you looked, all measured on this device.{moments.length ? ` ${moments.length} moment${moments.length === 1 ? "" : "s"} in it.` : ""}</p>
        <Key tone="royal" size="s" style={{ marginTop: 12 }} onClick={onUpgrade}>See it with Premium</Key>
      </section>
    );
  }
  const delta = previous === null ? 0 : metrics.presenceScore - previous;
  return (
    <section data-presence="">
      <Head>What the camera saw</Head>
      <div style={{ marginTop: 6 }}>
        <Row name="Presence" value={String(metrics.presenceScore)} why={delta ? `Out of 1000. ${Math.abs(delta)} ${delta > 0 ? "over" : "under"} your last video` : "Out of 1000, and apart from your Ethos number"} />
        <Row name="Eye line" value={`${metrics.eyeLinePct}%`} why="Of the time your head was up and facing them" />
        <Row name="Gestures" value={String(metrics.gestureRate)} why="A minute" />
        {/* measured in shoulder widths from the middle, on average (lib/presence.ts) */}
        <Row name="Posture" value={`${Math.round(metrics.postureDrift * 100)}%`} why="How far you drifted, against the width of your shoulders. Lower is steadier" />
      </div>
      {videoUrl ? (
        <>
          <video ref={video} src={videoUrl} controls playsInline style={{ display: "block", width: "100%", marginTop: 12, borderRadius: 16, background: "#000" }} />
          <p className="num-note" style={{ marginTop: 8 }}>The video never left this device. Leave this screen and it’s gone. Its numbers stay.</p>
        </>
      ) : null}
      {moments.length ? (
        <ul style={{ marginTop: 10 }}>
          {moments.map((m, i) => (
            <li key={i} className="flex items-start" style={{ gap: 12, padding: "7px 0" }}>
              {videoUrl ? <Key size="s" tone="plain" style={{ flex: "none" }} aria-label={`Go to ${clock(m.t)}: ${m.note}`} onClick={() => { if (video.current) { video.current.currentTime = m.t; void video.current.play().catch(() => {}); } }}>{clock(m.t)}</Key> : null}
              <span className="num-note" style={{ paddingTop: videoUrl ? 7 : 0 }}>{m.note}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
