import { describe, expect, it } from "vitest";
import type { Checked, Fight } from "./boss-fight";
import { glanceFindings, hapticsForCues } from "./haptic-cues";
import { bossCues, bossLine, bossShow, bossVerdict, listedPoints } from "./result-boss";

const point = (covered: boolean, from?: number) => ({ truth: "x", covered, said: null, at: from === undefined ? null : { from, until: from + 2 } });
const fight = (...points: ReturnType<typeof point>[]): Pick<Fight, "points"> => ({ points });

describe("what the boss came to", () => {
  it("says who is standing, and says first where nobody could check", () => {
    expect(bossVerdict({ beaten: true })).toBe("You beat him");
    expect(bossVerdict({ beaten: false })).toBe("He’s still standing");
    for (const beaten of [true, false]) expect(bossVerdict({ beaten, checked: false })).toBe("I couldn’t check your points this time");
  });
  it("then how many points, and what beat him or what would: never how far under anything they were", () => {
    const line = (o: Partial<Parameters<typeof bossLine>[0]>) => bossLine({ covered: 3, of: 5, index: 640, last: 700, beaten: false, ...o });
    expect(line({ covered: 5, beaten: true })).toBe("All 5 points.");
    expect(line({ beaten: true, index: 712 })).toBe("3 of 5 points, and 712 is more than last time’s 700.");
    expect(line({})).toBe("3 of 5 points. All 5 beats him, and so does more than 700.");
    expect(line({ covered: 0, last: null })).toBe("None of the 5 points. All 5 beats him.");
    expect(line({ covered: null })).toBe("Your 640 counts.");
    expect(line({ covered: null, index: null })).toBe("What you said is kept.");
    for (const covered of [0, 2, 5, null]) for (const last of [null, undefined, 700]) expect(line({ covered, last })).not.toMatch(/short|under|only|lost|fail/i);
  });
  it("puts what was wrong under the point it was about, and what was about none of them after", () => {
    const claim = (quote: string, verdict: string, about: number | null | undefined) => ({ quote, verdict, hedged: false, why: "Because.", point: about });
    const { points, other } = listedPoints(fight(point(true), point(false)), [claim("a", "contradicted", 1), claim("b", "supported", 0), claim("c", "contradicted", null), claim("d", "contradicted", 9)] as Checked["claims"]);
    expect(points.map((p) => p.wrong.map((w) => w.quote))).toEqual([[], ["a"]]);
    expect(other.map((w) => w.quote)).toEqual(["c", "d"]);
  });
});

describe("him losing his footing", () => {
  const every = [
    fight(point(true, 5), point(true, 20), point(true, 12), point(true, 40)),
    fight(point(true, 40), point(false), point(true, 5), point(true), point(false)),
    fight(...Array.from({ length: 5 }, () => point(false))),
    fight(...Array.from({ length: 6 }, () => point(true))),
  ];
  it("is on the next one they covered, and it goes up from under him: in the order they said them", () => {
    expect(bossShow(every[0], true)).toMatchObject({ order: [0, 2, 1, 3], on: [0, 2, 1, 3, "front"] });
    /* and whatever has no second comes after those that do */
    expect(bossShow(every[1], false).order).toEqual([2, 0, 3]);
  });
  it("ends on one they did not cover, where there is one, and on the floor where there is none", () => {
    expect(bossShow(every[1], false).on.at(-1)).toBe(4);
    expect(bossShow(every[2], false)).toMatchObject({ order: [], on: [4] });
    expect(bossShow(every[3], true).on.at(-1)).toBe("front");
  });
  it("is in order, gives each one time to be seen, and is never long", () => {
    for (const f of every) for (const beaten of [true, false]) {
      const { at, beats } = bossShow(f, beaten);
      expect([...beats].sort((a, b) => a - b)).toEqual(beats);
      at.points.slice(1).forEach((t, i) => expect(t - at.points[i]).toBeGreaterThanOrEqual(460));
      expect(at.key).toBe(beats.at(-1));
      expect(at.key).toBeLessThan(6000);
    }
  });
  it("sounds and is felt as a star is, keeps to what a phone may buzz, and is silent where nothing was covered", () => {
    for (const f of every) for (const beaten of [true, false]) {
      const show = bossShow(f, beaten), all = f.points.every((p) => p.covered);
      for (const c of show.cues.filter((x) => x.slot?.startsWith("point"))) expect(c.sound).toMatch(/^star-/);
      expect(show.cues.some((c) => c.sound === "star-3")).toBe(all);
      expect(show.cues.some((c) => c.slot === "head")).toBe(beaten);
      expect(glanceFindings(hapticsForCues(show.cues), "head")).toEqual([]);
      expect(bossCues(show, false)).toBe(show.cues);
      /* a tap brings the rest at once, and one sound for what it came to */
      expect(bossCues(show, true)).toHaveLength(beaten ? 1 : 0);
    }
    expect(bossShow(every[2], false).cues).toEqual([]);
  });
});
