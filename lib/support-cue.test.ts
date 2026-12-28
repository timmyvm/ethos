import { describe, expect, it } from "vitest";
import { carryCue, parseCueState, PAUSE_MARK, type Cue, type CueState, type CueTake } from "./carried-cue";
import { computeMetrics, type Word } from "./metrics";

/**
 * What the support line came up for is never read back the next day (23 December).
 * The recorder's warm-up is a sentence out of the last recording, "Say it twice, out
 * loud", and it had no way to know what that sentence was.
 */
const said = (text: string): CueTake => {
  let t = 0.4;
  const words: Word[] = text.split(/\s+/).map((word) => {
    const w = { word, start: t, end: t + 0.3 };
    t += 0.42;
    return w;
  });
  const metrics = computeMetrics(words, t);
  return { metrics, tier1: { fillers: 40, pause: 80, repairs: 80, pace: 80, range: 80 }, transcript: text, words };
};
const ORDINARY = "So today was long and I was late for work again. Um, my sister still owes me money, and, um, I never told mum about it.";
const HEAVY = "So today was long and I was late for work again. Honestly, um, some nights I want to, um, die, and I never told mum about it.";
const cue = (over: Partial<Cue> = {}): Cue => ({ kind: "filler", word: "um", from: 3, last: 3, givenOn: "2026-12-22", answeredOn: null, tries: 0, line: null, ...over });
const state = (c: Cue | null): CueState => ({ v: 1, cue: c, aside: [], at: "2026-12-22T09:00:00.000Z" });

describe("a recording the support line came up for", () => {
  it("leaves nothing for the next day to say again", () => {
    /* an ordinary one does, or this holds nothing */
    expect(carryCue({ before: null, take: said(ORDINARY), today: "2026-12-23" }).next?.cue?.line?.text).toContain(PAUSE_MARK);
    expect(carryCue({ before: null, take: said(HEAVY), today: "2026-12-23" })).toEqual({ answer: null, cue: null, fresh: false, next: null });
  });

  it("leaves what they were carrying before it as it was", () => {
    const before = state(cue({ line: { text: `My sister ${PAUSE_MARK} still owes me money.`, at: 6 } }));
    expect(carryCue({ before, take: said(HEAVY), today: "2026-12-23" })).toEqual({ answer: null, cue: before.cue, fresh: false, next: null });
  });

  it("one already kept never comes back, sentence or word", () => {
    const kept = (c: Cue) => parseCueState(JSON.parse(JSON.stringify(state(c))))?.cue;
    expect(kept(cue({ line: { text: `Honestly ${PAUSE_MARK} some nights I want to die.`, at: 0 } }))).toEqual(cue());
    expect(kept(cue({ line: { text: `Some nights I want to ${PAUSE_MARK} die.`, at: 7 } }))).toEqual(cue());
    expect(kept(cue({ line: { text: `My sister ${PAUSE_MARK} still owes me money.`, at: 6 } }))?.line?.text).toContain("My sister");
    expect(kept(cue({ kind: "repeat", word: "die" }))).toBeNull();
    expect(kept(cue({ kind: "repeat", word: "work" }))?.word).toBe("work");
  });
});
