import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { OG_BASE, OG_IMAGE } from "./og";

const root = path.resolve(__dirname, "..");

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) return sources(p);
    return /\.(tsx|ts)$/.test(name) ? [p] : [];
  });
}

/* Site audit F6 and F7: every page's link card carries the picture. */
describe("the link card (site audit F6, F7)", () => {
  it("is spread into every page that names its own card, so none loses the picture", () => {
    const naming = sources(path.join(root, "app")).filter((f) => /openGraph:\s*\{/.test(readFileSync(f, "utf8")));
    expect(naming.length).toBeGreaterThan(10);
    const bare = naming.filter((f) => !/openGraph:\s*\{\s*\.\.\.OG_BASE/.test(readFileSync(f, "utf8")));
    expect(bare.map((f) => path.relative(root, f))).toEqual([]);
  });

  it("is a 1200 x 630 PNG, small enough for a messenger's preview", () => {
    const file = path.join(root, "public", OG_IMAGE.url.split("?")[0]);
    const png = readFileSync(file);
    expect(png.subarray(1, 4).toString("ascii")).toBe("PNG");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([OG_IMAGE.width, OG_IMAGE.height]);
    expect(png.length).toBeLessThan(300_000);
    expect(OG_BASE.images[0]).toBe(OG_IMAGE);
  });

  it("speaks plainly", () => {
    expect(OG_IMAGE.alt).not.toMatch(/—|–/);
    expect(OG_IMAGE.alt).not.toMatch(/\b(gym|workout|drill|reps?|training|App Store)\b/i);
  });
});
