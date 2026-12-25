import { describe, expect, it } from "vitest";
import type { DeliveryMetrics } from "./presence";
import { cameraRows, sawWords } from "./result-camera";

const m = (o: Partial<DeliveryMetrics> = {}): DeliveryMetrics => ({ presenceScore: 720, eyeLinePct: 81, gestureRate: 14, postureDrift: 0.12, neckGap: null, moments: [], ...o } as unknown as DeliveryMetrics);

describe("what the camera saw", () => {
  it("is what happened, and for how long", () => {
    expect(sawWords({ kind: "eyes-down", seconds: 3 })).toBe("looked down for 3 seconds");
    expect(sawWords({ kind: "hands-gone", seconds: 1 })).toBe("hands out of the picture for 1 second");
    /* what a stored row does not know is not said */
    expect(sawWords({ kind: "slouch" } as never)).toBe("sank down");
  });
  it("is four figures, each with one word and one reason that has its number in it", () => {
    const rows = cameraRows(m());
    expect(rows.map((r) => [r.name, r.count])).toEqual([["Presence", "720"], ["Eye line", "81%"], ["Gestures", "14"], ["Posture", "12%"]]);
    for (const r of rows) { expect(r.band).toBeTruthy(); expect(r.why).not.toMatch(/!|—|\b(should|bad|poor)\b/i); }
    expect(rows[1].why).toContain("81%");
    expect(rows[2].why).toMatch(/^14 a minute/);
  });
  it("holds Presence against their last video, and says up only when it is", () => {
    expect(cameraRows(m(), 680)[0].why).toBe("Out of 1000. 40 over your last video.");
    expect(cameraRows(m(), 760)[0].why).toBe("Out of 1000. Your last video was 760.");
    expect(cameraRows(m())[0].why).toMatch(/^Out of 1000/);
  });
});
