import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { EAR_FRAMES, FACE } from "./demos-face";

const pub = (p: string) => join(__dirname, "..", "public", p);

describe("Demos's face and ears (#531)", () => {
  it("finds the master's two eyes and his closed smile", () => {
    expect(FACE.master.eyes).toHaveLength(2);
    expect(FACE.master.mouth).not.toBeNull();
  });

  it("gives every pose that has a face a picture to sit on", () => {
    for (const pose of Object.keys(FACE)) {
      if (pose === "master") continue;
      expect(existsSync(pub(`demos-onboard-${pose}.webp`)), pose).toBe(true);
    }
  });

  it("ships the body and every ear frame the recording screen picks between", () => {
    expect(existsSync(pub("demos-parts/body.webp"))).toBe(true);
    for (let k = 0; k < EAR_FRAMES; k++) expect(existsSync(pub(`demos-parts/ears-${k}.webp`)), `ears-${k}`).toBe(true);
  });

  it("keeps every box inside the square", () => {
    for (const { eyes, mouth } of Object.values(FACE)) {
      for (const [x, y, w, h] of [...eyes, ...(mouth ? [mouth] : [])]) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(x + w).toBeLessThanOrEqual(100);
        expect(y + h).toBeLessThanOrEqual(100);
      }
    }
  });
});
