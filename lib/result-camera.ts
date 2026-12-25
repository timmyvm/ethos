/**
 * What the camera saw, in words (components/PresenceCard.tsx): each moment as what
 * happened and for how long, and the four figures, each with one word for how it went.
 * The words and the 100 they come from are the ones the score of it was made of
 * (lib/presence.ts), so nothing here is judged a second time.
 */

import { bandOf } from "./dimension-rows";
import { PRESENCE_CONSTANTS as C, type DeliveryMetrics, type DeliveryMoment } from "./presence";
import type { Band } from "./dimension-rows";

const secs = (n: number) => `${n} second${n === 1 ? "" : "s"}`;
/** "looked down for 3 seconds": what happened, after when it did. */
export const sawWords = (m: Pick<DeliveryMoment, "kind" | "seconds">): string =>
  [{ "eyes-down": "looked down", slouch: "sank down", "hands-gone": "hands out of the picture", stillness: "hands still" }[m.kind] ?? "looked away", Number.isFinite(m.seconds) ? `for ${secs(m.seconds)}` : ""].filter(Boolean).join(" ");

/** 100 at good and nothing at bad, in a straight line between, as lib/presence.ts has it. */
const share = (v: number, good: number, bad: number) => Math.round(Math.max(0, Math.min(1, (v - bad) / (good - bad))) * 100);
const zoned = (v: number, [lo, hi]: readonly [number, number]) => (v >= lo && v <= hi ? 100 : Math.round(Math.max(0, 1 - (v < lo ? lo - v : v - hi) / Math.max((hi - lo) / 2, 1)) * 100));

export interface CameraRow { key: string; name: string; count: string; band: Band; why: string }

export function cameraRows(m: DeliveryMetrics, previous: number | null = null): CameraRow[] {
  const by = previous === null ? 0 : m.presenceScore - previous;
  const wander = share(m.postureDrift, C.postureGood, C.postureBad);
  const neck = m.neckGap === null ? 100 : share(m.neckGap, C.neckGood, C.neckBad);
  const [lo, hi] = C.gestureZone;
  const drift = Math.round(m.postureDrift * 100);
  return [
    { key: "presence", name: "Presence", count: String(m.presenceScore), band: bandOf(m.presenceScore, 1000), why: by ? `Out of 1000. ${by > 0 ? `${by} over your last video.` : `Your last video was ${previous}.`}` : "Out of 1000, and apart from your Ethos number." },
    { key: "eyes", name: "Eye line", count: `${m.eyeLinePct}%`, band: bandOf(share(m.eyeLinePct, C.eyeGood, C.eyeBad)), why: `Your head was up and facing them ${m.eyeLinePct}% of the time.` },
    { key: "gesture", name: "Gestures", count: String(m.gestureRate), band: bandOf(zoned(m.gestureRate, C.gestureZone)), why: `${m.gestureRate} a minute. ${lo} to ${hi} looks like somebody talking.` },
    { key: "posture", name: "Posture", count: `${drift}%`, band: bandOf(Math.min(wander, neck)), why: neck < wander ? "Your head sank towards your shoulders. Sit tall and it comes up." : `You drifted ${drift}% of the width of your shoulders. Lower is steadier.` },
  ];
}
