import { describe, expect, it } from "vitest";
import { pen, reached } from "@/components/rep/voice";
import { SLOTS } from "@/components/press/Line";
import { ENVELOPE_RATE } from "./envelope";
import { earOf, lineOf } from "./voice-line";

/** So many seconds of somebody talking at `loud`, or of the room at `quiet`. */
const talk = (s: number, loud = 0.4, quiet = 0.02) => Array.from({ length: Math.round(s * ENVELOPE_RATE) }, (_, i) => (i % 4 === 3 ? quiet + loud * 0.3 : quiet + loud * (0.7 + 0.3 * Math.sin(i))));
const hush = (s: number, quiet = 0.02) => Array.from({ length: Math.round(s * ENVELOPE_RATE) }, (_, i) => quiet * (0.9 + 0.2 * (i % 2)));

describe("the line: a bar where they spoke and a dot where they did not", () => {
  it("stands up for the talking and lies down for the pause", () => {
    const line = lineOf([...talk(20), ...hush(4), ...talk(24)], 48);
    expect(line).toHaveLength(48);
    /* a second a place: 0..19 talking, 20..23 not, 24..47 talking */
    expect(line.slice(1, 19).every((h) => h > 0.18)).toBe(true);
    expect(line.slice(21, 23)).toEqual([0, 0]);
    expect(line.slice(25, 47).every((h) => h > 0.18)).toBe(true);
    for (const h of line) expect(h).toBeLessThanOrEqual(1);
  });

  it("fills the row for a quiet talker as it does for a loud one", () => {
    const loud = lineOf([...talk(20, 0.8), ...hush(2)]);
    const quiet = lineOf([...talk(20, 0.16), ...hush(2)]);
    const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
    expect(Math.abs(mean(loud) - mean(quiet))).toBeLessThan(0.12);
  });

  it("is a row of dots for a mic that heard nothing, however long it was open", () => {
    expect(lineOf(hush(30)).every((h) => h === 0)).toBe(true);
    expect(lineOf([])).toEqual(Array(48).fill(0));
    /* a thumb over the mic: the room breathing is not a loud recording */
    expect(earOf(hush(30)).voice).toBeGreaterThanOrEqual(0.08);
  });

  it("says nothing about a stretch the phone never heard", () => {
    const missing = Array.from({ length: 5 * ENVELOPE_RATE }, () => Number.NaN);
    const line = lineOf([...talk(20), ...missing, ...talk(23)], 48);
    expect(line.slice(21, 24)).toEqual([0, 0, 0]);
    expect(line.every((h) => Number.isFinite(h))).toBe(true);
  });
});

/** A row as the pen sees it: its places, each with a height and whether it has been reached. */
function row() {
  const children = Array.from({ length: SLOTS }, () => {
    const props = new Map<string, string>();
    return { dataset: {} as Record<string, string>, style: { setProperty: (k: string, v: string) => props.set(k, v) }, h: () => Number(props.get("--h") ?? 0) };
  });
  return { el: { children } as unknown as HTMLElement, up: () => children.filter((c) => c.dataset.up === "").length, heights: () => children.map((c) => c.h()), gold: () => children.map((c) => (c.dataset.got === "" ? 1 : 0)).join("") };
}

describe("the pen: the same line, as it is spoken", () => {
  it("reaches as far along the row as they are through the minute, and no further", () => {
    const write = pen(60);
    const r = row();
    const levels: number[] = [];
    for (const s of talk(30)) { levels.push(s); write(r.el, levels); }
    expect(r.up()).toBe(SLOTS / 2);
    expect(r.heights().slice(SLOTS / 2).every((h) => h === 0)).toBe(true);
  });

  it("draws in past the goal and stops nobody: at ninety seconds of a minute the row is still full and whole", () => {
    const write = pen(60);
    const r = row();
    const levels: number[] = [];
    for (const s of [...talk(45), ...hush(6), ...talk(39)]) { levels.push(s); write(r.el, levels); }
    expect(r.up()).toBe(SLOTS);
    /* the pause was at 45..51 of 90: half way along, where it was said */
    const at = Math.floor((47 / 90) * SLOTS);
    expect(r.heights()[at]).toBe(0);
    expect(r.heights()[Math.floor((20 / 90) * SLOTS)]).toBeGreaterThan(0.18);
  });

  it("is the line the wait begins from: what was on the screen as they pressed Stop is what is taken over", () => {
    const write = pen(60);
    const r = row();
    const levels: number[] = [];
    for (const s of [...talk(9), ...hush(2), ...talk(13)]) { levels.push(s); write(r.el, levels); }
    const stood = reached(levels, 60);
    expect(stood.to).toBe(r.up());
    r.heights().forEach((h, i) => expect(Math.abs(h - stood.bars[i]), `place ${i}`).toBeLessThan(0.12));
  });

  it("turns the minute gold as they go past it, first word to last, and what comes after is not (loop-14)", () => {
    const [prize, round] = [pen(60, true), pen(60)];
    const [r, other] = [row(), row()];
    const levels: number[] = [];
    const say = (s: number) => { for (const x of talk(s)) { levels.push(x); prize(r.el, levels); round(other.el, levels); } };
    say(60);
    expect(r.gold()).toBe("0".repeat(SLOTS));
    say(0.05);
    expect(r.gold()).toBe("1".repeat(SLOTS));
    /* the row draws in to make room, so the minute is two thirds of it by a minute and a half */
    say(29.95);
    expect(r.gold()).toBe("1".repeat(32) + "0".repeat(16));
    expect(reached(levels, 60, true).gold).toBe(32);
    /* a round only runs out: there is nothing to go past */
    expect(other.gold()).toBe("0".repeat(SLOTS));
    expect(reached(levels, 60).gold).toBe(0);
  });

  it("draws nothing for nothing", () => {
    expect(reached([], 60)).toEqual({ bars: Array(SLOTS).fill(0), to: 0, gold: 0 });
    const r = row();
    pen(60)(r.el, []);
    expect(r.up()).toBe(0);
  });
});
