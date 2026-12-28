import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Reel } from "@/components/press/Reel";
import { glanceFindings } from "./haptic-cues";
import { lateCues, LOOK_UP_MS, READ_MS, reelMs, scoreShow, SHOW, WORDS_GO_MS } from "./score-show";
import { landMs } from "./sound-recipes";

describe("the score arriving", () => {
  for (const win of [{ stars: 0 }, { stars: 1 }, { stars: 2 }, { stars: 3 }, { stars: 3, best: true }, { stars: 2, best: true }, { stars: 3, boss: true }, { stars: 2, roundWon: true }]) {
    it(`is in order and in time: ${JSON.stringify(win)}`, () => {
      const { at, beats, cues, felt } = scoreShow(win);
      expect(at.stars).toHaveLength(win.stars);
      expect([...beats].sort((a, b) => a - b)).toEqual(beats);
      expect(beats[beats.length - 1]).toBe(at.key);
      expect(at.three === null).toBe(win.stars < 3);
      /* each star has as long after it as it takes to be seen */
      at.stars.slice(1).forEach((t, i) => expect(t - at.stars[i]).toBe(SHOW.starStep));
      /* over in under four seconds, whatever there is to celebrate */
      expect(at.key).toBeLessThan(4000);
      expect(glanceFindings(felt)).toEqual([]);
      /* no star, no sound: nothing is said about a recording that earned none */
      if (!win.stars) expect(cues).toEqual([]);
    });
  }

  it("lets the number stop before anything is said about it, however long it is", () => {
    for (const places of [1, 2, 3, 4]) {
      const { at } = scoreShow({ stars: 2 }, places);
      expect(at.under).toBe(at.number + reelMs(places));
      expect(at.facts - at.under).toBeGreaterThanOrEqual(260);
      expect(scoreShow({ stars: 3, best: true }, places).at.key).toBeLessThan(4000);
    }
    /* words in its place do not roll */
    const { at } = scoreShow({ stars: 2 }, 0);
    expect(at.under).toBe(at.number);
  });

  it("knows how long the stylesheet rolls it for", () => {
    const [, roll, each, wait] = /\.reel i \{[^}]*animation: reel (\d+)ms [^;]*calc\(var\(--i\) \* (\d+)ms \+ (\d+)ms\)/.exec(readFileSync("app/globals.css", "utf8"))!.map(Number);
    for (const n of [1, 2, 3, 4]) expect(reelMs(n)).toBe(wait + (n - 1) * each + roll);
  });

  /* A place is as wide as the figure it stops on: "665" began as three noughts run into each other. */
  it("rolls each place up out of nothing, and never out of a nought", () => {
    const html = renderToStaticMarkup(createElement(Reel, { to: 665 }));
    const reels = [...html.matchAll(/<i>(.*?)<\/i>/g)].map((m) => [...m[1].matchAll(/<span>(.*?)<\/span>/g)].map((x) => x[1]));
    expect(reels.map((r) => r[0])).toEqual(["", "", ""]);
    expect(reels.map((r) => r[r.length - 1])).toEqual(["6", "6", "5"]);
    expect(new Set(reels.map((r) => r.length)).size).toBe(1);
  });

  it("lets his words be gone before the first star comes over them", () => {
    expect(WORDS_GO_MS).toBeGreaterThan(READ_MS + 100);
    expect(WORDS_GO_MS + 200).toBeLessThanOrEqual(READ_MS + LOOK_UP_MS);
  });

  it("lands the number on the beat of whatever it won", () => {
    const { at, cues } = scoreShow({ stars: 3, best: true });
    expect(landMs(cues.find((c) => c.slot === "top")!)).toBe(at.number);
    expect(cues.some((c) => c.slot === "number")).toBe(false);
    expect(scoreShow({ stars: 2 }).cues.at(-1)).toMatchObject({ sound: "ding", slot: "number" });
  });

  it("lands a best that is only found out later on the number still, or as soon as it is known", () => {
    const show = scoreShow({ stars: 2 });
    const late = lateCues(show, { stars: 2, best: true }, false);
    const top = late.find((c) => c.slot === "top")!;
    expect(landMs(top)).toBe(show.at.number);
    expect(late.some((c) => c.slot === "number")).toBe(false);
    expect(late.filter((c) => /^star/.test(c.slot))).toHaveLength(2);
  });

  it("leaves one sound on the number when a tap brings all of it, and none where there was nothing to earn", () => {
    expect(lateCues(scoreShow({ stars: 3 }), { stars: 3 }, true)).toEqual([{ sound: "ding", atMs: 0, slot: "number" }]);
    expect(lateCues(scoreShow({ stars: 3, best: true }), { stars: 3, best: true }, true)).toMatchObject([{ sound: "best", atMs: 0 }]);
    expect(lateCues(scoreShow({ stars: 0 }), { stars: 0 }, true)).toEqual([]);
  });
});
