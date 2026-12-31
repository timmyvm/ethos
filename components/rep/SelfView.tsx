"use client";

import type { Ref } from "react";
import { PoseSkeleton } from "@/components/PoseSkeleton";
import type { PoseFrame, RingState } from "@/lib/presence";

/**
 * Them, over the line, while the camera is on. What is being measured is drawn
 * over it. When something slips the line round it goes thick and dark, and two
 * words at the foot of the picture say what to do about it (Stage.tsx, `says`):
 * never a colour on its own, and never one that means something earned.
 *
 * The <video> is always in the page while a recording could start: the camera is
 * attached to it before it is shown.
 */
export function SelfView({ shown, frames, ring, video }: { shown: boolean; frames: PoseFrame[] | null; ring: RingState; video: Ref<HTMLVideoElement> }) {
  return (
    <div className="self-view" data-slip={ring === "ok" ? undefined : ""} hidden={!shown}>
      <video ref={video} muted playsInline />
      {shown && frames ? <PoseSkeleton frames={frames} ring={ring} /> : null}
    </div>
  );
}
