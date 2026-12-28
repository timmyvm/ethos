import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Groove, sameGroove } from "@/components/record/Groove";
import { CUT, MID, PLACES, PRESSED, REACH, pressedFor, smallGroove } from "./groove";
import { grooveFor, type Said } from "./life";
import { BARS, PER_RECORD } from "./record";

const said = (over: Partial<Said> = {}): Said => ({ id: "a", created_at: "2026-12-01T08:00:00Z", lesson_id: "lesson:the-cold-open:1", duration_s: 60, fillers: [], pauses: [], ...over });
const bars = (d: string) => (d.match(/M/g) ?? []).length;

describe("one recording as a small record", () => {
  it("is a bar for every place somebody talked, a dot where they went quiet and a white one for each um", () => {
    const clean = smallGroove(grooveFor(said()));
    expect(bars(clean.talk)).toBe(PLACES);
    expect(clean.ums + clean.quiet).toBe("");
    const it = smallGroove(grooveFor(said({ fillers: [{ word: "um", t: 3 }, { word: "um", t: 31 }], pauses: [{ t: 10, len: 3 }, { t: 45, len: 0.9 }] })));
    expect(bars(it.ums)).toBe(2);
    /* three seconds of a minute, and a short one that would fall between two bars */
    expect(bars(it.quiet)).toBeGreaterThanOrEqual(3);
    expect(bars(it.talk) + bars(it.ums) + bars(it.quiet)).toBe(PLACES);
  });

  it("never lets a pause hide an um that fell in it", () => {
    const g = grooveFor(said({ fillers: [{ word: "um", t: 30.2 }], pauses: [{ t: 30, len: 2 }] }));
    expect(bars(smallGroove(g).ums)).toBe(1);
  });

  it("stays on the vinyl, clear of the rim and of the label", () => {
    expect(MID + REACH).toBeLessThan(23);
    expect(MID - REACH).toBeGreaterThan(12);
    expect(BARS % PLACES).toBe(0);
  });

  it("wears the colours the big record does, and a new one every forty five", () => {
    const css = readFileSync("components/record/record.css", "utf8");
    for (const [hue, colour] of Object.entries(CUT)) expect(css, hue).toContain(`--cut-${hue}: ${colour}`);
    const own = (i: number) => PRESSED[i].map((c, k) => `var(--${k ? "ghost" : "vinyl"}, ${c})`);
    expect(pressedFor(0)).toEqual(own(0));
    expect(pressedFor(PER_RECORD - 1)).toEqual(own(0));
    expect(pressedFor(PER_RECORD)).toEqual(own(1));
    expect(pressedFor(PER_RECORD * PRESSED.length)).toEqual(own(0));
  });

  it("is in the vinyl they put on in the Shop, every disc of theirs, and in its own where they have none on", () => {
    for (const file of ["Disc", "Groove", "Three"]) expect(readFileSync(`components/record/${file}.tsx`, "utf8"), file).toMatch(/\[vinyl, ghost\] = pressedFor\(/);
    expect(readFileSync("components/record/Mini.tsx", "utf8")).toContain(`fill="var(--vinyl, ${PRESSED[0][0]})"`);
  });
});

describe("the picture of it", () => {
  const draw = (props: Parameters<typeof Groove>[0]) => renderToStaticMarkup(createElement(Groove, props));

  it("has nothing cut in it until the recording has been read, and never makes one up", () => {
    const blank = draw({ of: null });
    expect(blank).not.toContain("<path");
    expect(blank).toContain("<circle");
    expect(draw({ of: said() })).toContain("<path");
    expect(draw({ of: "waiting" })).not.toContain("<path");
  });

  it("is the colour of the skill it was for, and of no skill when it is too short to be on the record", () => {
    expect(draw({ of: said() })).toContain(CUT.pink);
    expect(draw({ of: said({ lesson_id: "topic:t4" }) })).toContain(CUT.cream);
    expect(draw({ of: said(), off: true })).not.toContain(CUT.pink);
  });

  it("says what it is on its label: day one's 1, a round that counted, the best of them", () => {
    const [plain, first, tick, best, both] = [{}, { first: true }, { tick: true }, { best: true }, { best: true, tick: true }].map((o) => draw({ of: null, ...o }));
    /* paper: a record in a row is a picture of one, and orange is only what can be pressed */
    expect(plain).toContain('r="7" fill="var(--paper)"');
    expect(plain).not.toContain("<path");
    expect(first).toContain('d="m22.2');
    expect(tick).toContain('r="7" fill="var(--good)"');
    expect(best).toContain('r="7" fill="#ffc21a"');
    expect(both).toContain('r="7" fill="#ffc21a"');
    expect(both).toContain(tick.match(/<path d="(m21[^"]+)"/)![1]);
  });

  it("is a picture, and says nothing to a screen reader: the row beside it does", () => {
    expect(draw({ of: said() })).toMatch(/^<span[^>]*aria-hidden="true"/);
  });

  it("is not drawn again when the same recording is read again", () => {
    expect(sameGroove(said(), said())).toBe(true);
    expect(sameGroove(said(), said({ fillers: [{ word: "um", t: 1 }] }))).toBe(false);
    expect(sameGroove(said(), said({ voice: Array(48).fill(50) }))).toBe(false);
    expect(sameGroove(null, said())).toBe(false);
    expect(sameGroove("waiting", "waiting")).toBe(true);
  });
});
