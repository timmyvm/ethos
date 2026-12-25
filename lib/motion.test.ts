import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DURATION,
  EASE_IN_OUT,
  EASE_OUT,
  SPIN,
  spinArrives,
  spinAt,
  spinStop,
} from "./motion";

/**
 * The motion tokens live twice on purpose (DECISIONS #221): here, for
 * the animations JavaScript drives, and in app/globals.css, for the
 * ones CSS drives. Two copies drift unless something reads both, so
 * this does.
 */
const css = readFileSync("app/globals.css", "utf8");

function token(name: string): string | null {
  const m = css.match(new RegExp(`--${name}:\\s*([^;]+);`));
  return m ? m[1].trim() : null;
}

describe("motion tokens", () => {
  it("mirrors every duration into CSS", () => {
    expect(token("duration-base")).toBe(`${DURATION.base}ms`);
  });

  it("mirrors the easings, and makes them Tailwind's defaults", () => {
    expect(token("ease-out")).toBe(EASE_OUT);
    expect(token("ease-in-out")).toBe(EASE_IN_OUT);
    expect(token("default-transition-timing-function")).toBe(EASE_OUT);
    expect(token("default-transition-duration")).toBe(token("duration-fast"));
  });

  it("keeps every duration inside the motion rules", () => {
    expect(DURATION.base).toBeLessThanOrEqual(300);
  });
});

/**
 * A skeleton waits before it draws (#434): a read that lands inside the
 * wait never flashes a placeholder. The wait is a token, it is on every
 * bone, and reduced motion keeps it (a wait is not motion).
 */
describe("the skeleton's wait", () => {
  const rule = (selector: string) => {
    const at = css.indexOf(`${selector} {`);
    return at === -1 ? "" : css.slice(at, css.indexOf("}", at));
  };

  it("is about 300ms, from one token", () => {
    /* the page's own: dots that take the place of words which were there a moment ago come sooner (the wait after Stop) */
    expect(css).toMatch(/:root \{\s*--skeleton-wait: 300ms;/);
  });

  it("delays every row's first paint by it, and then nothing moves", () => {
    const row = rule("\n  .skeleton");
    expect(row).toMatch(/animation: skeleton-in var\(--duration-fast\) var\(--ease-out\) var\(--skeleton-wait\) backwards;/);
    expect(row).not.toMatch(/breathe|infinite/);
    expect(css).toMatch(/@keyframes skeleton-in \{ from \{ opacity: 0; \} \}/);
  });

  it("is kept under reduced motion, where the row is there whole once it is up", () => {
    expect(rule(':root[data-motion="reduce"] .skeleton')).toMatch(/skeleton-in 1ms step-end var\(--skeleton-wait\) backwards/);
  });
});

/** The spin is the one long motion in the app. These hold it to a real spin without letting it drift into a wait. */
describe("the spin", () => {
  it("runs about two seconds, never past two and a half", () => {
    expect(SPIN.ms).toBeGreaterThanOrEqual(1800);
    expect(SPIN.ms).toBeLessThanOrEqual(2500);
  });

  it("flashes 15 to 25 candidates past, the landing included", () => {
    expect(SPIN.lead + 1).toBeGreaterThanOrEqual(15);
    expect(SPIN.lead + 1).toBeLessThanOrEqual(25);
  });

  const landing = SPIN.lead + 1;
  const stop = spinStop();

  it("starts in place, lands on the landing, and holds it to the end", () => {
    expect(spinAt(0, landing)).toBe(0);
    expect(spinAt(stop, landing)).toBeCloseTo(landing, 5);
    expect(spinAt(SPIN.ms, landing)).toBe(landing);
    // The stop leaves room for the bounce and the pop before hand-back.
    expect(stop + SPIN.pop).toBeLessThanOrEqual(SPIN.ms);
    expect(stop + SPIN.bounce * 2).toBeLessThanOrEqual(SPIN.ms);
  });

  it("only ever moves forward on the way in", () => {
    let prev = 0;
    for (let t = 0; t <= stop; t += 4) {
      const now = spinAt(t, landing);
      expect(now).toBeGreaterThanOrEqual(prev);
      prev = now;
    }
  });

  /* The review of the first build: a bezier that reached the swing at
     zero speed and left it at zero speed parked the reel nine pixels
     past the landing for 400ms, with the prompt's first line clipped
     and the next cell's ascenders showing. The swing must be small and
     moving: it arrives with speed, peaks early, and is back fast. */
  it("bounces past the landing a few pixels, moving, and is back inside the bounce", () => {
    let peak = 0;
    let peakAt = 0;
    for (let t = stop; t <= SPIN.ms; t += 2) {
      const past = spinAt(t, landing) - landing;
      if (past > peak) [peak, peakAt] = [past, t - stop];
    }
    expect(peak).toBeGreaterThan(0.02);
    expect(peak).toBeLessThanOrEqual(0.05);
    expect(peakAt).toBeLessThan(SPIN.bounce / 2);
    // Arrives moving: the last 16ms before the stop still covers ground.
    expect(landing - spinAt(stop - 16, landing)).toBeGreaterThan(0.02);
    for (let t = stop + SPIN.bounce; t <= SPIN.ms; t += 2) {
      // Under a pixel on the tallest cell (92px).
      expect(Math.abs(spinAt(t, landing) - landing)).toBeLessThan(0.01);
    }
  });

  it("is fast off the mark: a quarter of the cells go by in the first sixth", () => {
    expect(spinAt(stop / 6, landing)).toBeGreaterThan(landing / 4);
  });

  it("shows what it lands on just before the stop, and passes the last few late", () => {
    const at = spinArrives(landing);
    expect(at).toBeLessThanOrEqual(stop);
    expect(stop - at).toBeLessThanOrEqual(250);
    // The last four candidates take the window in the final 40%.
    expect(spinAt(stop * 0.6, landing)).toBeLessThan(landing - 3.5);
  });
});

/**
 * Never invent an animation duration inline (DESIGN.md, tokens). A Tailwind
 * `duration-500` on a component is exactly that, so the sweep looks
 * for one; `.dur-fast/base/max` are the classes that read the tokens.
 */
function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return tsxFiles(full);
    return full.endsWith(".tsx") ? [full] : [];
  });
}

describe("no inline durations", () => {
  const files = ["app", "components"].flatMap(tsxFiles);

  it("has files to check", () => {
    expect(files.length).toBeGreaterThan(20);
  });

  for (const file of files) {
    it(`reads durations from the tokens in ${file}`, () => {
      const source = readFileSync(file, "utf8");
      const inline = source.match(/\b(duration|delay)-\d+\b|\b(duration|delay)-\[/);
      expect(inline?.[0] ?? null).toBeNull();
    });
  }
});
