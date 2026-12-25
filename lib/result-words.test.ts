import { describe, expect, it } from "vitest";
import { computeMetrics, type Word } from "./metrics";
import { BETTER, betterOnes, heardFrom, lastBefore, spoken, type Spoken } from "./result-words";
import { said } from "./said";

/** Somebody saying it, 0.4 of a second a word, and "(1.4)" where they said nothing for so long. */
function talk(line: string) {
  const words: Word[] = [];
  let t = 0.5;
  for (const raw of line.split(" ")) { const quiet = raw.match(/^\(([\d.]+)\)$/); if (quiet) t += Number(quiet[1]); else { words.push({ word: raw, start: t, end: t + 0.3 }); t += 0.4; } }
  const transcript = line.replace(/ \([\d.]+\)/g, "");
  const m = computeMetrics(words, Math.ceil(t) + 1);
  return said({ transcript, words, fillers: m.fillers, pauses: m.pauses });
}
const text = (all: readonly Spoken[]) => all.map((s) => (s.kind === "pause" ? `[${s.len.toFixed(1)}s]` : s.kind === "word" ? s.text + s.stop : s.text)).join("");

describe("their words, as they stand on a recording’s page", () => {
  const LINE = "So the thing about habits is, um, they compound. You notice it in a year.";
  it("are all of them, in order, and nothing else", () => {
    expect(text(spoken(talk(LINE)))).toBe(LINE);
  });
  it("each with the second it was said, and when the next one begins", () => {
    const all = spoken(talk(LINE)).filter((s) => s.kind === "word" || s.kind === "um");
    all.forEach((s, i) => { expect(s.at).toBeGreaterThan(all[i - 1]?.at ?? 0); if (s.kind === "word" && all[i + 1]) expect(s.until).toBeCloseTo(all[i + 1].at!); });
  });
  it("an um wears its own comma, so no line begins with one", () => {
    const um = spoken(talk(LINE)).find((s) => s.kind === "um")!;
    expect(um.text).toBe("um,");
    /* and a word keeps its stop, which goes grey and lights with it */
    expect(spoken(talk(LINE)).flatMap((s) => (s.kind === "word" && s.stop ? [s.text + s.stop] : []))).toEqual(["is,", "compound.", "year."]);
    expect(spoken(talk(LINE)).filter((s) => s.kind === "text").every((s) => !s.text.trim())).toBe(true);
  });
  it("underlines three at the most, one time each, and his own better way first", () => {
    const long = talk("We got some good things and some nice stuff and a lot of big things and very good stuff and many things and really good things and nice things.");
    expect(betterOnes(long, null).length).toBeLessThanOrEqual(BETTER);
    const his = betterOnes(long, { original: "a lot of big things", upgrade: "three warehouses" });
    expect(his.length).toBeLessThanOrEqual(BETTER);
    expect(his.find((x) => x.it.known)?.it).toMatchObject({ unit: { text: "a lot of big things" }, known: { alternatives: ["three warehouses"] } });
    expect(new Set(his.map((x) => x.it.unit.key)).size).toBe(his.length);
    /* a number, a day and a name are the only word there is for it, however often they were said */
    const exact = betterOnes(talk("In five days I had five calls with Priya on Monday. Five days later Priya had rung Priya again on Monday, and the Monday after that the plan was a new plan and nobody had seen the plan."), null);
    expect(exact.map((x) => x.it.unit.key)).toEqual(["plan"]);
    /* and where his cannot be found word for word, nothing is claimed */
    expect(betterOnes(long, { original: "never said this", upgrade: "x" }).some((x) => x.it.known)).toBe(false);
  });
});

describe("what a press on one plays", () => {
  const w = (o: Partial<Extract<Spoken, { kind: "word" }>> = {}): Spoken => ({ kind: "word", text: "habits", stop: "", at: 10, until: 10.5, better: null, ...o });
  it("a word plays on from there, and one with a better one plays alone", () => {
    expect(heardFrom(w(), 60)).toEqual({ from: 9.95 });
    const alone = heardFrom(w({ better: { unit: {} as never, known: null } }), 60)!;
    expect(alone.from).toBeCloseTo(9.92);
    expect(alone.until).toBeCloseTo(10.55);
  });
  it("an um and a pause play in their moment, and never past the end", () => {
    expect(heardFrom({ kind: "um", text: "um", at: 59.8, clip: null }, 60)).toEqual({ from: 59.449999999999996, until: 60 });
    expect(heardFrom({ kind: "pause", at: 20, until: 21.2, len: 1.2 }, 60)).toEqual({ from: 19.3, until: 21.7 });
  });
  it("nothing with no second is a thing to press", () => {
    expect(heardFrom(w({ at: null }), 60)).toBeNull();
    expect(heardFrom({ kind: "text", text: ", " }, 60)).toBeNull();
  });
  it("finds the word that is being said, however many there are", () => {
    const all = Array.from({ length: 500 }, (_, i) => ({ t: i * 0.4 }));
    for (const t of [-1, 0, 0.39, 0.4, 17.1, 199.6, 900]) expect(lastBefore(all, t)).toBe(all.filter((x) => x.t <= t).length - 1);
    expect(lastBefore([], 3)).toBe(-1);
  });
});
