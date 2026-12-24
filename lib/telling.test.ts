import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BETTER, TwoWays } from "@/components/lessons/TwoWays";
import { SLOTS } from "@/components/press/sentence";
import { TRAITS, TRAIT } from "@/content/traits";
import { lineOfTelling, spoken, tell } from "./telling";

/*
 * The same thing said two ways. What the page says about the two has to be true of
 * the two: they are drawn and said from the same words, so it can be counted.
 */
const both = (id: keyof typeof TRAIT) => { const w = TRAIT[id].walkthrough; return [w.before, w.after].map((x) => tell(x.line, { quiet: w.quiet, slow: w.slow })); };
const quiet = (t: ReturnType<typeof tell>) => t.words.filter((w) => w.kind === "quiet");
const plain = (line: string) => line.replace(/[…~*]/g, " ").toLowerCase().replace(/[^a-z' ]/g, "").split(/\s+/).filter(Boolean);

describe("a sentence, timed", () => {
  it("reads the four marks, and says none of them", () => {
    const t = tell("Um, ~I was,~ I went to *my new phone.* … Then");
    expect(t.words.map((w) => w.kind)).toEqual(["um", "left", "left", "word", "word", "word", "point", "point", "point", "quiet", "word"]);
    expect(t.words.map((w) => w.text).join(" ")).toBe("Um, I was, I went to my new phone. … Then");
    expect(spoken(t)).toBe("Um, I was, I went to my new phone. (pause) Then");
  });
  it("goes from one word to the next with nothing lost between", () => {
    const t = tell("One two … three", { quiet: 2 });
    t.words.forEach((w, i) => expect(w.at).toBeCloseTo(i ? t.words[i - 1].at + t.words[i - 1].len : 0));
    expect(t.words[2].len).toBe(2);
    expect(t.seconds).toBeCloseTo(t.words.at(-1)!.at + t.words.at(-1)!.len);
  });
});

describe("a sentence, on the line", () => {
  it("is quiet where it is quiet, stands where somebody talks, and never runs off the end", () => {
    for (const t of TRAITS) {
      const [a, b] = both(t.id);
      const seconds = Math.max(a.seconds, b.seconds);
      for (const told of [a, b]) {
        const line = lineOfTelling(told, seconds);
        expect(line.bars).toHaveLength(SLOTS);
        expect(line.ends.every((e, i) => e <= SLOTS && (!i || e >= line.ends[i - 1])), t.id).toBe(true);
        line.kinds.forEach((k, i) => expect([t.id, i, line.bars[i] > 0]).toEqual([t.id, i, k !== null && k !== "quiet"]));
        expect(line.ums).toHaveLength(told.words.filter((w) => w.kind === "um").length);
      }
    }
  });
});

describe("what is said about the two is so", () => {
  it("Pausing: the same sentence and the same pause, in two places", () => {
    const [a, b] = both("pause");
    const w = TRAIT.pause.walkthrough;
    /* but for the word each needs to join its two halves */
    const said = (line: string) => plain(line).filter((x) => x !== "that" && x !== "and");
    expect(said(w.after.line)).toEqual(said(w.before.line));
    expect([quiet(a).length, quiet(b).length]).toEqual([1, 1]);
    expect(quiet(a)[0].len).toBe(quiet(b)[0].len);
    expect(w.note).toContain(`${quiet(a)[0].len} seconds`);
    /* the good one is after a full stop, and the other is not */
    const before = (t: typeof a) => t.words[t.words.findIndex((x) => x.kind === "quiet") - 1].text;
    expect(before(b)).toMatch(/\.$/);
    expect(before(a)).not.toMatch(/[.!?]$/);
  });
  it("Fillers: three ums in the one, none in the other, and a pause where the third was", () => {
    const [a, b] = both("fillers");
    expect(a.words.filter((w) => w.kind === "um")).toHaveLength(3);
    expect(b.words.filter((w) => w.kind === "um")).toHaveLength(0);
    expect(quiet(b)).toHaveLength(1);
  });
  it("Restarts: three goes at it in the one, and the other over in half the time", () => {
    const [a, b] = both("repairs");
    expect((TRAIT.repairs.walkthrough.before.line.match(/~[^~]+~/g) ?? []).length + 1).toBe(3);
    expect(b.words.some((w) => w.kind === "left")).toBe(false);
    expect(b.seconds / a.seconds).toBeLessThan(0.55);
  });
  it("Pace: the same words, and the point takes twice as long in the second", () => {
    const w = TRAIT.pace.walkthrough;
    expect(plain(w.before.line)).toEqual(plain(w.after.line));
    const point = (line: string, slow?: number) => tell(line, { slow }).words.filter((x) => x.kind === "point");
    expect(point(w.after.line)).toHaveLength(5);
    expect(w.slow).toBe(2);
  });
  it("Variety: the same thing named three times, and then once", () => {
    const w = TRAIT.range.walkthrough;
    const named = (line: string) => (line.match(/my new phone/gi) ?? []).length;
    expect([named(w.before.line), named(w.after.line)]).toEqual([3, 1]);
  });
});

/* He asked "Which one sounds sure?" over two keys, and pressing one only played it: the answer ticked itself. */
describe("which of the two was better", () => {
  it("is asked of every skill, in a question short enough to stand beside him", () => {
    for (const t of TRAITS) {
      expect(t.walkthrough.ask, t.id).toMatch(/^Same \w+, two \w+\. Which .+\?$/);
      expect(t.walkthrough.ask.length, t.id).toBeLessThanOrEqual(47);
    }
  });
  const drawn = (picked: number | null) => {
    const html = renderToStaticMarkup(createElement(TwoWays, { ways: TRAIT.pause.walkthrough, from: 0, picked, onPick: () => {}, onTalk: () => {} }));
    const cards = html.split('class="way-card"').slice(1);
    return { html, cards, ticked: cards.map((c) => c.includes('class="land text-good-ink"')), good: cards.map((c) => c.includes('data-mark="good"')) };
  };
  it("waits for the answer: nothing is ticked and nothing is explained until there is one", () => {
    const { html, ticked, good } = drawn(null);
    expect(ticked).toEqual([false, false]);
    expect(good).toEqual([false, false]);
    expect(html).toContain('data-asks=""');
    expect(html).toMatch(/class="tip way-note invisible"/);
    expect(html).toMatch(/<p role="status" class="sr-only"><\/p>/);
  });
  it("goes green on the right one", () => {
    const { html, ticked, good } = drawn(BETTER);
    expect([ticked, good]).toEqual([[false, true], [false, true]]);
    expect(html).toContain("Yes. Between sentences.");
    expect(html).not.toContain("data-asks");
  });
  it("ticks the right one for somebody who pressed the other, says why, and marks theirs as nothing", () => {
    const { html, ticked, good } = drawn(0);
    expect([ticked, good]).toEqual([[false, true], [false, false]]);
    expect(html).toContain("It’s the other one. Between sentences.");
    expect(html).toMatch(/class="tip way-note rise"/);
    expect(html).not.toMatch(/wrong|data-mark="bad"/i);
  });
  it("can say either again whether or not it has been answered, on a key that is not the answer", () => {
    for (const picked of [null, 0, 1]) for (const [i, c] of drawn(picked).cards.entries()) expect(c, `${picked} ${i}`).toMatch(new RegExp(`<button type="button" class="ico way-hear" data-hear="${i}"`));
  });
});
