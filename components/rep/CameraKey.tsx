"use client";

import { Key } from "@/components/press/Key";
import type { CaptureMode } from "@/lib/prefs";

/**
 * Voice, or voice and video: one small key. In the booth it is in the top right
 * corner, cut from white as every key on a coloured ground is (`card`), because it
 * changes what the booth shows; in a game's room it is at the end of Record's row.
 * It is a real choice and not an offer, so it has no badge and no padlock: what the
 * camera measures while they talk is everybody's. On, its picture is filled in, and
 * the line over Record says where the picture stays.
 */
export function CameraKey({ mode, card = false, onChange }: { mode: CaptureMode; /** on the booth */ card?: boolean; onChange: (mode: CaptureMode) => void }) {
  const on = mode === "voice_video";
  return (
    <Key tone={card ? "card" : "plain"} size="sq" className="cam" data-camera="" data-on={on ? "" : undefined} aria-pressed={on} aria-label="Talk with the camera on" onClick={() => onChange(on ? "voice" : "voice_video")}>
      <svg width="27" height="27" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2.5" y="6" width="12.5" height="12" rx="3.4" fill={on ? "currentColor" : "none"} />
        <path d="m15 11 6-3.4v8.8L15 13z" fill={on ? "currentColor" : "none"} />
      </svg>
    </Key>
  );
}
