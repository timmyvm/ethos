import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { poseCapableIn, samplePose } from "./pose-client";
import { scorePresence } from "./presence";

/*
 * The mode toggle answers from this rule, not from a download (#216).
 * Whatever else changes in the loader, "can this browser do it" has to
 * stay a question that costs nothing to ask.
 */
describe("poseCapableIn", () => {
  const capable = { hasWindow: true, hasUserMedia: true, hasWasm: true };

  it("says yes when the camera API and WASM are both present", () => {
    expect(poseCapableIn(capable)).toBe(true);
  });

  it("says no on the server", () => {
    expect(poseCapableIn({ ...capable, hasWindow: false })).toBe(false);
  });

  it("says no without a camera API to read from", () => {
    expect(poseCapableIn({ ...capable, hasUserMedia: false })).toBe(false);
  });

  it("says no without WASM, which the runtime cannot do without", () => {
    expect(poseCapableIn({ ...capable, hasWasm: false })).toBe(false);
  });
});

/*
 * The mic waits under the leave sheet and the camera went on looking: fifteen seconds
 * of reading it came out as eyes off the camera, and every moment after it was late by
 * as long as the sheet was up (record-8).
 */
describe("samplePose, while the recording waits", () => {
  let now = 0;
  let frames: ((t: number) => void)[] = [];
  beforeEach(() => {
    now = 1000;
    frames = [];
    vi.stubGlobal("requestAnimationFrame", (f: (t: number) => void) => frames.push(f));
    vi.stubGlobal("cancelAnimationFrame", () => {});
    vi.spyOn(performance, "now").mockImplementation(() => now);
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  /** Ten seconds with their eyes up, so long reading a sheet, and ten more. */
  const speak = (sheetS: number) => {
    let reading = false;
    let i = 0;
    const p = (x: number, y: number) => ({ x, y, z: 0, visibility: 1 });
    const detect = {
      detectForVideo: () => {
        const eye = 0.42 - (reading ? 0.008 : 0.04);
        const b = i++ % 40 < 10 ? 0.02 * (i % 10) : 0;
        const lm: Record<number, ReturnType<typeof p>> = { 0: p(0.5, 0.42), 2: p(0.47, eye), 5: p(0.53, eye), 7: p(0.44, 0.41), 8: p(0.56, 0.41), 9: p(0.48, 0.47), 10: p(0.52, 0.47), 11: p(0.35, 0.7), 12: p(0.65, 0.7), 15: p(0.4 + b, 0.6), 16: p(0.6 - b, 0.6) };
        return { landmarks: [lm as unknown as ReturnType<typeof p>[]] };
      },
      close: () => {},
    };
    const sampler = samplePose({ readyState: 4 } as HTMLVideoElement, detect);
    const go = (seconds: number) => { for (const until = now + seconds * 1000; now < until; ) { now += 1000 / 60; const due = frames; frames = []; for (const f of due) f(now); } };
    go(10);
    if (sheetS) { sampler.hold(); reading = true; go(sheetS); reading = false; sampler.goOn(); }
    go(10);
    return scorePresence(sampler.stop());
  };

  it("says the same of twenty seconds, whether or not they read a sheet for fifteen in the middle", () => {
    const [straight, waited] = [speak(0), speak(15)];
    expect(straight.scorable).toBe(true);
    expect(straight.metrics.eyeLinePct).toBe(100);
    expect(waited.metrics).toEqual(straight.metrics);
    expect(waited.moments).toEqual(straight.moments);
  });

  it("is held and let go with the mic (app/rep/page.tsx)", () => {
    const page = readFileSync("app/rep/page.tsx", "utf8");
    const of = (name: string) => page.slice(page.indexOf(`const ${name} = useCallback(`)).split("\n  }, [")[0];
    expect(of("hold")).toMatch(/r\.heldAt = performance\.now\(\);\s*r\.sampler\?\.hold\(\);/);
    expect(of("goOn")).toMatch(/r\.sampler\?\.goOn\(\);\s*unhold\(r\);/);
  });

  it("holds once however often it is told, and lets go of nothing it did not hold", () => {
    const sampler = samplePose({ readyState: 4 } as HTMLVideoElement, { detectForVideo: () => ({ landmarks: [] }), close: () => {} });
    sampler.goOn();
    sampler.hold();
    now += 5000;
    sampler.hold();
    now += 5000;
    sampler.goOn();
    now += 1000;
    for (const f of frames.splice(0)) f(now);
    expect(sampler.stop().at(-1)?.t).toBeCloseTo(1, 1);
  });
});
