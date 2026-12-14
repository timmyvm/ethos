import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SAMPLES } from "./sound-samples";
import { RECIPES, SAMPLE_SHAPE } from "./sound-recipes";

const root = path.resolve(__dirname, "..");

describe("the kit's recorded layers (plan 5.1, 5.3)", () => {
  it("every sample a recipe lays has an entry, a content-hashed path and a licence", () => {
    const laid = new Set(Object.values(RECIPES).flatMap((r) => (r.layers ?? []).map((l) => l.sample)));
    for (const id of laid) expect(SAMPLES[id], id).toBeDefined();
    for (const [id, s] of Object.entries(SAMPLES)) {
      expect(s.url, id).toMatch(new RegExp(`^/sound/${id}\\.[0-9a-f]{8}\\.mp3$`));
      expect(s.licence.length, id).toBeGreaterThan(0);
      expect(Number.isFinite(s.gainDb), id).toBe(true);
      expect(SAMPLE_SHAPE[id as keyof typeof SAMPLE_SHAPE], id).toBeDefined();
    }
  });

  it("a file the site serves is the one its path names, inside the size budget", () => {
    for (const [id, s] of Object.entries(SAMPLES)) {
      const file = path.join(root, "public", s.url);
      /* The player and the audition skip a layer that is not there yet. */
      if (!existsSync(file)) continue;
      const bytes = readFileSync(file);
      expect(createHash("sha256").update(bytes).digest("hex").slice(0, 8), id).toBe(s.url.match(/\.([0-9a-f]{8})\.mp3$/)![1]);
      expect(bytes.length, id).toBeLessThanOrEqual(40 * 1024);
    }
  });
});
