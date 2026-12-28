import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BETTER, CALLED, TwoWays } from "@/components/lessons/TwoWays";
import { SLOTS } from "@/components/press/sentence";
import { TRAITS, TRAIT } from "@/content/traits";
import { playedLine } from "./player-line";
import { answerTo } from "./skill-walk";
import { spoken, tell } from "./telling";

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

/* The line of each is drawn from its words (lib/player-line.ts), both of them over the longer one's seconds. */
describe("a sentence, on the line", () => {
  it("is quiet where it is quiet, and marks every um and no other word", () => {
    for (const t of TRAITS) {
      const [a, b] = both(t.id);
      const over = Math.max(a.seconds, b.seconds);
      for (const told of [a, b]) {
        const line = playedLine({ seconds: told.seconds, over, words: told.words });
        expect(line.bars, t.id).toHaveLength(SLOTS);
        expect(line.ums, t.id).toHaveLength(told.words.filter((w) => w.kind === "um").length);
        expect(line.quiets.size > 0, t.id).toBe(quiet(told).length > 0);
        for (const i of line.quiets) expect(line.bars[i], t.id).toBe(0);
      }
    }
  });
});

describe("what is said about the two is so", () => {
  it("Pausing: the same words and the same pause, in two places", () => {
    const [a, b] = both("pause");
    const w = TRAIT.pause.walkthrough;
    expect(plain(w.after.line)).toEqual(plain(w.before.line));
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
  it("is answered whichever they press: one line that says yes, and one for each skill that says what to listen for", () => {
    const others = TRAITS.map((t) => answerTo(t.id, false));
    expect(new Set(others).size).toBe(TRAITS.length);
    for (const line of others) expect(line, line).toMatch(/^(Listen|Count) .{5,36} the second one( is done)?\.$/);
    for (const t of TRAITS) expect(answerTo(t.id, true)).toBe("That’s the one.");
  });
  const drawn = (picked: number | null) => {
    const html = renderToStaticMarkup(createElement(TwoWays, { ways: TRAIT.pause.walkthrough, picked, onTalk: () => {} }));
    const each = html.split('data-telling="').slice(1).map((c) => c.split('class="way-note')[0]);
    return { html, name: each.map((c) => c.match(/class="play-name">(.*?)<\/p>/)![1].replace(/<svg.*?<\/svg>/g, " [tick]").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()) };
  };
  it("waits for the answer: their names would give it away, and nothing is ticked or explained until there is one", () => {
    const { html, name } = drawn(null);
    expect(name).toEqual([...CALLED]);
    expect(html).not.toContain(TRAIT.pause.walkthrough.before.name);
    expect(html).not.toContain(TRAIT.pause.walkthrough.after.name);
    expect(html).toContain('data-asks=""');
    expect(html).not.toContain('class="way-note"');
    expect(html).toMatch(/<p role="status" class="sr-only"><\/p>/);
  });
  it("names the two and ticks the right one", () => {
    const { html, name } = drawn(BETTER);
    expect(name).toEqual(["Mid-sentence", "Between sentences [tick]"]);
    /* he has said that it is the one (lib/skill-walk.ts `answerTo`), and this is what it is */
    expect(html).toContain('class="sr-only">Between sentences. ');
    expect(html).not.toContain("data-asks");
    expect(html).toContain('class="way-note"');
  });
  it("ticks the right one for somebody who pressed the other, says why, and says which was theirs", () => {
    const { html, name } = drawn(0);
    expect(name).toEqual(["Mid-sentence yours", "Between sentences [tick]"]);
    expect(html).toContain("It’s the other one. Between sentences.");
    expect(html).toContain('class="way-note"');
  });
});
