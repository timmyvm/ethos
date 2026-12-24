import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SLOTS } from "@/components/press/Line";
import { Pair } from "@/components/say/parts";
import { freshState, markIn, sayLists, type Swap, type SwapView } from "./say";
import { MARKS, ROOM, answerWords, around, askOver, beginning, canRecord, countOf, hisLine, keptAs, marksOf, onDay, shortHeard, sizeOf, slotsOf, troubleWords, whenBack, whenSaid, type Trouble } from "./say-view";

const NOW = new Date(2026, 10, 18, 12);
const ago = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();
let n = 0;
const swap = (over: Partial<Swap> = {}): Swap => ({ key: `c:${++n}`, source: "coach", id: String(n), said: "very cold", better: "freezing", sentence: null, repId: null, savedAt: ago(20), ...over });
/** One they have said `times` times since, the last of them `days` ago. */
const view = (times = 0, days = 1): SwapView => { const s = swap(); return { swap: s, state: freshState(s), uses: times ? [{ repId: "r", createdAt: ago(days), times, at: 3 }] : [] }; };

describe("the number at the top", () => {
  it("is how many they now say, of all there are", () => {
    expect(countOf({ n: 3, m: 10 })).toEqual({ n: 3, earned: true, words: "of 10 you now say on your own" });
  });
  it("is never a nought: before there is one it is how many there are to say, and it is not green", () => {
    expect(countOf({ n: 0, m: 4 })).toMatchObject({ n: 4, earned: false });
    expect(countOf({ n: 0, m: 1 }).words).toMatch(/^better way to say what you said\./);
    expect(countOf({ n: 0, m: 4 }).words).toMatch(/^better ways /);
  });
  it("says so when it is all of them, and where the next one comes from", () => {
    expect(countOf({ n: 2, m: 2 }).words).toMatch(/^and you say every one on your own now\. The next one /);
    expect(countOf({ n: 1, m: 1 }).words).toMatch(/^and you say it on your own now\./);
  });
});

describe("one still to be found", () => {
  /* it was three orange dots, which is this app's sign for working, so the row looked stuck */
  it("is a dot a letter and a run a word: how long it is, and never what it is", () => {
    const html = renderToStaticMarkup(createElement(Pair, { said: "kind of like", better: "for example", hidden: true }));
    expect([...html.matchAll(/<span>((?:<i><\/i>)+)<\/span>/g)].map((m) => m[1].length / "<i></i>".length)).toEqual([3, 7]);
    expect(html).not.toContain("example");
    expect(html).toContain("Something better, instead of kind of like");
  });
});

describe("a mark for each", () => {
  const lists = (times: number[], learning: number) => sayLists([...times.map((t) => view(t)), ...Array.from({ length: learning }, () => view())], "2026-11-18");
  it("stands up for one they say, taller for one they say more, and lies down for the rest", () => {
    const marks = marksOf(lists([8, 2], 3));
    expect(marks).toHaveLength(5);
    expect(marks[0].h!).toBeGreaterThan(marks[1].h!);
    expect(marks[0].h).toBe(1);
    expect(marks.slice(2).every((m) => m.h === null)).toBe(true);
  });
  it("leaves room over one said once: it is not as tall as it gets", () => {
    expect(marksOf(lists([1], 0))[0].h!).toBeLessThan(0.7);
  });
  it("stands for as much of the row as they say of the list, once there are more than fit", () => {
    const marks = marksOf(lists(Array.from({ length: 50 }, () => 1), 150));
    expect(marks).toHaveLength(MARKS);
    expect(marks.filter((m) => m.h !== null).length / MARKS).toBeCloseTo(0.25, 1);
  });
});

describe("when they said it", () => {
  it("is how often and when, in words that read", () => {
    expect(whenSaid(view(1, 1), NOW)).toBe("Said it yesterday");
    expect(whenSaid(view(6, 2), NOW)).toBe("Said it 6 times, last on Monday");
    expect(whenSaid(view(2, 0), NOW)).toBe("Said it 2 times, last today");
    expect([ago(0), ago(1), ago(2), ago(16)].map((at) => onDay(at, NOW))).toEqual(["today", "yesterday", "on Monday", "on 2 Nov"]);
    /* heard once, in a recording the page no longer reads */
    expect(whenSaid(view(0), NOW)).toBe("Said it on your own");
  });
});

describe("as much of a sentence as somebody can say", () => {
  const RAN_ON = "And so what I was trying to get across to everyone in the room that day was that it was very cold on the way home, and nobody had thought to bring a coat because the morning had been so warm.";
  it("is all of it where it is short enough", () => {
    expect(around(" It was very cold. ", "very cold")).toBe("It was very cold.");
  });
  it("keeps the phrase whole and near, and says where it was cut", () => {
    const line = around(RAN_ON, "very cold");
    expect(line.length).toBeLessThanOrEqual(ROOM + 2);
    expect(markIn(line, "very cold")).not.toBeNull();
    expect(line).toMatch(/^….*…$/);
  });
  it("changes no word of it: what is left is a run of what was said", () => {
    for (const phrase of ["what I was trying", "very cold", "so warm"]) {
      const line = around(RAN_ON, phrase);
      expect(RAN_ON, phrase).toContain(line.replace(/^…|…$/g, ""));
      expect(markIn(line, phrase), phrase).not.toBeNull();
    }
  });
  it("is cut between two words even where the phrase cannot be found, and holds a phrase longer than the room", () => {
    expect(around(RAN_ON, "nothing like it")).toMatch(/\w…$/);
    const long = "what I was trying to get across to everyone in the room that day was that it was very cold on the way home";
    expect(long.length).toBeGreaterThan(ROOM);
    expect(around(RAN_ON, long)).toContain(long);
  });
  it("is set smaller the more of it there is", () => {
    expect([sizeOf("Short"), sizeOf("x".repeat(50)), sizeOf("x".repeat(90))]).toEqual([undefined, "m", "s"]);
  });
});

describe("what came of it", () => {
  const check = (over = {}) => ({ heard: false, at: null, old: false, text: "I was sort of busy with the trip and everything", ...over });
  const p = { said: "doing stuff for", due: "2026-11-19", today: "2026-11-18" };
  it("says they said it, or what they said, and never that they were wrong", () => {
    expect(answerWords("said", { ...p, due: "2026-11-21", check: check({ heard: true }) })).toEqual({ title: "Said it", line: "Back Saturday, to see if it stuck." });
    expect(answerWords("missed", { ...p, check: check({ old: true }) })).toEqual({ title: "You said “doing stuff for”", lead: "It goes like this:", line: "Comes back tomorrow." });
    expect(answerWords("missed", { ...p, check: check() }).title).toBe("I heard “I was sort of busy with the…”");
    expect(answerWords("shown", { ...p, check: null }).line).toBe("Comes back tomorrow.");
  });
  /* "getting ready for" was the one it held, and "preparing for" was read back to them as a miss */
  it("says a better way of their own is one, and shows ours as another", () => {
    expect(answerWords("own", { ...p, due: "2026-11-21", check: check() })).toEqual({ title: "No “doing stuff for”", lead: "Another way:", line: "Back Saturday, to see if it stuck." });
    /* it goes into the gaps as said, and is never kept as anything the table does not have */
    expect((["said", "own", "missed", "shown"] as const).map(keptAs)).toEqual(["said", "said", "missed", "shown"]);
  });
  it("asks over the mic for what is listened for, and not for a guess at our phrase", () => {
    expect(askOver("kind of like")).toBe("Say it without “kind of like”");
    expect(askOver("at the end of the day it really comes down to")).toBe("Say it without those words");
    expect(askOver("it's just like")).toBe("Say it without “it’s just like”");
  });
  it("says when one comes round again, or that it is today's", () => {
    expect(["2026-11-17", "2026-11-18", "2026-11-19", "2026-11-21", "2026-12-02"].map((d) => whenBack(d, "2026-11-18"))).toEqual(["Try it today", "Try it today", "Comes back tomorrow", "Comes back Saturday", "Comes back on 2 Dec"]);
  });
  it("begins with the one they pressed, and has the same few whichever it was", () => {
    const few = ["a", "b", "c"].map((key) => ({ swap: { key } }));
    const from = (key: string | null) => beginning(few, key).map((v) => v.swap.key).join("");
    expect([from(null), from("a"), from("b"), from("c"), from("gone")]).toEqual(["abc", "abc", "bac", "cab", "abc"]);
  });
  it("hears a short line whole, without its stop", () => {
    expect(shortHeard("It’s freezing.")).toBe("It’s freezing");
  });
  it("he says the better way of it, and marks the words that changed", () => {
    expect(hisLine("The thing is, habits compound when nobody's watching.", "the thing is", "the point is")).toBe("##The point is##, habits compound when nobody’s watching.");
    expect(hisLine(null, "utilise", "use")).toBe("##use##");
  });
  it("finds the better words on the line they made, and nowhere if Whisper gave them no time", () => {
    const [a, b] = slotsOf({ at: 1.5 }, "for example", 3, SLOTS)!;
    expect(a).toBe(SLOTS / 2);
    expect(b).toBeGreaterThan(a);
    expect(slotsOf({ at: 2.99 }, "a long better phrase", 3, SLOTS)![1]).toBe(SLOTS - 1);
    expect(slotsOf({ at: null }, "x", 3, SLOTS)).toBeNull();
    expect(slotsOf({ at: 1 }, "x", 0, SLOTS)).toBeNull();
  });
});

describe("when a line comes to nothing", () => {
  const all: Trouble[] = ["unheard", "unclear", "cut", "short", "failed", "offline", "limited"];
  it("says what happened and what to do, and blames nobody", () => {
    for (const t of all) {
      const { title, line } = troubleWords(t, 2);
      expect(title, t).not.toMatch(/\.$|error|fail|wrong|!/i);
      expect(line, t).toMatch(/[.?]$/);
      expect(`${title} ${line}`, t).not.toMatch(/—|–/);
    }
    expect(troubleWords("unheard", 1).title).toBe("1 second of nothing");
    expect(troubleWords("unheard", 4.4).title).toBe("4 seconds of nothing");
  });
  it("Record is up again for every one that another go could fix, and for no other", () => {
    expect(all.filter((t) => canRecord(t, true))).toEqual(["unheard", "unclear", "cut", "short", "failed", "offline"]);
    expect(canRecord(null, true)).toBe(true);
    for (const t of [null, ...all]) expect(canRecord(t, false)).toBe(false);
  });
});
