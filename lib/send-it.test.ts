import { describe, expect, it } from "vitest";
import { demosSvg } from "@/components/demos/rig";
import { aBest, aTail } from "@/components/result/send-it";
import { grooveOf } from "./record";

/*
 * What somebody sends to somebody else (components/result/send-it.ts). It is the app's own word to a
 * stranger, with their name beside it: the instrument, on the booth's ink. There was a cartoon on an
 * empty white page, an orange deck nobody could press, and thirty days made a shorter tail than seven.
 */
const GOLD = /stroke='#ffb800'/g, LIT = /stroke='#f3f1ef'/g, UNLIT = /stroke='#77716c'/g;
const grooves = [3, 4].map((n) => grooveOf({ seconds: 60, pauses: [{ t: 20, len: 1.2 }], ums: [4, 31] }, n, "pink"));
const best = (index: number, before: number | null, recordings = 23) => aBest({ grooves, golds: 0, index, before, recordings });

describe("a best, sent", () => {
  it("is the dial it was read off: lit as far as the score, and gold from the old best on", () => {
    const { svg } = best(905, 862), all = [svg.match(LIT)!.length, svg.match(GOLD)!.length, svg.match(UNLIT)!.length];
    /* seventy two ticks, a thousand between them */
    expect(all.reduce((a, b) => a + b)).toBe(72);
    expect(all[0] + all[1]).toBe(Math.round(0.905 * 72));
    expect(all[1]).toBe(Math.round(0.905 * 72) - (Math.round(0.862 * 72) - 1));
    /* a point past it is still the old best's own tick */
    expect(best(863, 862).svg.match(GOLD)).toHaveLength(1);
    expect(best(1000, 931).svg.match(UNLIT)).toBeNull();
    /* where there was none before it, nothing of it was passed */
    expect(best(640, null).svg.match(GOLD)).toBeNull();
  });
  it("says what the number is and what it is out of, and how many recordings are on the record", () => {
    const says = best(905, 862).words.map((w) => w.says);
    expect(says).toEqual(["905", "my best score, out of 1000", "ethos", "23", "recordings"]);
    expect(best(640, null, 1).words.at(-1)!.says).toBe("recording");
  });
});

describe("the days in a row, sent", () => {
  it("is never a shorter tail than somebody with fewer days would send", () => {
    /* how far along it the end of the coat is, read off what is drawn: the furthest the outline goes round */
    const long = (days: number) => { const d = /data-t="coat" d="M([^"]*)Z"/.exec(aTail({ days }).svg)![1], pts = d.split("L").map((p) => p.trim().split(" ").map(Number)); return pts.slice(1, pts.length / 2).reduce((sum, [x, y], i) => sum + Math.hypot(x - pts[i][0], y - pts[i][1]), 0); };
    for (const [few, more] of [[3, 7], [7, 12], [12, 28], [27, 28], [28, 29], [29, 100], [100, 365]]) expect(long(more), `${more} after ${few}`).toBeGreaterThan(long(few) * 0.985);
  });
  it("says how many, as big as there is room for", () => {
    expect(aTail({ days: 7 }).words.map((w) => w.says)).toEqual(["7", "days in a row", "ethos"]);
    for (const days of [7, 28, 100, 1200]) expect(aTail({ days }).words[0].most).toBeLessThan(900);
  });
});

it("neither has him on it, nor the orange that is only on what is pressed", () => {
  const him = /class="d-(ear|mouth)/;
  expect(demosSvg("pleased", "t")).toMatch(him);
  for (const { svg, words } of [best(905, 862), aTail({ days: 7 }), aTail({ days: 100 })]) {
    expect(svg).not.toMatch(him);
    expect(svg + JSON.stringify(words)).not.toMatch(/#f5600a|#c24b05/i);
    expect(svg).not.toMatch(/gradient|filter|blur/i);
  }
});
