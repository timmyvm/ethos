import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Pair, Sentence } from "@/components/say/parts";
import { dayWords } from "./log";
import { freshState, markIn, sayLists, type Swap, type SwapView } from "./say";
import { LEAST_PLACES, PLACES, READ_IT, ROOM, againSays, answerSays, around, canRecord, endSays, gapOf, keptAs, keySays, lineSays, notYet, nowTitle, onDay, placesOf, shortHeard, sizeOf, troubleSays, wasSaid, wholeOf, withoutUms, youOn, type Trouble } from "./say-view";

const NOW = new Date(2026, 10, 18, 12);
const ago = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();
let n = 0;
const swap = (over: Partial<Swap> = {}): Swap => ({ key: `c:${++n}`, source: "coach", id: String(n), said: "very cold", better: "freezing", sentence: null, repId: null, savedAt: ago(20), ...over });
/** One they have said `times` times since, the last of them `days` ago. */
const view = (times = 0, days = 1): SwapView => { const s = swap(); return { swap: s, state: freshState(s), uses: times ? [{ repId: "r", createdAt: ago(days), times, at: 3 }] : [] }; };
/** Nothing on these screens may be any of these. */
const plain = (line: string) => { expect(line).not.toMatch(/—|–|!/); expect(line).not.toMatch(/\b(gym|workout|drill|reps?|training|lexicon|streak|server)\b/i); };

describe("what the line of them says", () => {
  it("is how many they now say, of all there are", () => {
    expect(lineSays({ n: 3, m: 10 })).toBe("You say 3 of 10 on your own now");
    expect(lineSays({ n: 10, m: 10 })).toBe("You say all 10 on your own now");
  });
  /* a row of dots with nothing standing in it is the riddle Timothy asked about: until one stands there is no line, and the list says what it is for */
  it("and what is under it says what it is for, before there is one of them to say so", () => {
    expect([notYet(0, 12), notYet(0, 1), notYet(3, 10)]).toEqual(["Next time, say these", "Next time, say this", "Not yet"]);
  });
  /* two green sticks side by side and nothing else is a pause mark */
  it("is not there for one phrase or for two, and then the list says it; and it is never said twice", () => {
    const over = [[3, 10], [1, 2], [2, 2], [1, 1], [3, 3]].map(([n, m]) => [m >= LEAST_PLACES ? lineSays({ n, m }) : null, nowTitle({ n, m })]);
    expect(over).toEqual([["You say 3 of 10 on your own now", "You say these now"], [null, "You say this now"], [null, "You say both now"], [null, "You say this now"], ["You say all 3 on your own now", null]]);
  });
  it("and the key says what pressing it does, whatever is left of today's", () => {
    expect([3, 2, 1, 0].map(keySays)).toEqual(["Say 3 out loud", "Say 2 out loud", "Say it out loud", "Talk for a minute"]);
  });
});

describe("a place for each", () => {
  const lists = (times: number[], learning: number) => sayLists([...times.map((t) => view(t)), ...Array.from({ length: learning }, () => view())], "2026-11-18");
  it("stands up for one they say, taller for one they say more, and lies down for the rest", () => {
    const places = placesOf(lists([8, 2], 3));
    expect(places).toHaveLength(5);
    expect(places[0].h!).toBeGreaterThan(places[1].h!);
    expect(places[0].h).toBe(1);
    expect(places.slice(2).every((p) => p.h === null)).toBe(true);
  });
  it("leaves room over one said once: it is not as tall as it gets", () => {
    expect(placesOf(lists([1], 0))[0].h!).toBeLessThan(0.7);
  });
  it("is whose it says it is, in the order the rows are in", () => {
    const l = lists([2, 1], 2);
    expect(placesOf(l).map((p) => p.v.swap.key)).toEqual([...l.nowSay, ...l.due, ...l.learning].map((v) => v.swap.key));
  });
  it("stands for as much of the line as they say of the list, once there are more than fit", () => {
    const places = placesOf(lists(Array.from({ length: 50 }, () => 1), 150));
    expect(places).toHaveLength(PLACES);
    expect(places.filter((p) => p.h !== null).length / PLACES).toBeCloseTo(0.25, 1);
  });
});

describe("the day they said it", () => {
  it("reads in a sentence", () => {
    expect([ago(0), ago(1), ago(2), ago(16)].map((at) => onDay(at, NOW))).toEqual(["today", "yesterday", "on Monday", "on 2 Nov"]);
  });
  it("is the name of the recording, and two of them are named the same way", () => {
    expect([ago(0), ago(1), ago(5), ago(30)].map((at) => youOn(at, NOW))).toEqual(["You, today", "You, yesterday", `You, on ${dayWords(ago(5), NOW)}`, `You, on ${dayWords(ago(30), NOW)}`]);
  });
});

describe("a phrase, wherever it is", () => {
  const text = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'");
  /* Timothy, 25 Dec: "I'm not sure people will get what the dotted lines mean." */
  it("is said: what they said is struck, and the better words are there to be read", () => {
    const html = renderToStaticMarkup(createElement(Pair, { said: "kind of like", better: "for example" }));
    expect(html).toBe('<span class="say-pair"><s>kind of like</s><b>for example</b></span>');
  });
  it("is the same letters in the same places from the first reading to the answer, and whole to somebody who hears it", () => {
    const gap = gapOf("It's kind of like when you plan a week.", "kind of like", "for example");
    const drawn = (["read", "blank", "told"] as const).map((show) => renderToStaticMarkup(createElement(Sentence, { gap, show })));
    for (const html of drawn) {
      expect(html.match(/class="sr-only">([^<]*)</)![1]).toBe("It’s for example when you plan a week.");
      expect(text(html.slice(html.indexOf("aria-hidden")).replace(/^[^>]*>/, ""))).toBe("It’s for example when you plan a week.");
    }
    expect(new Set(drawn.map((html) => html.replace(/data-show="\w+"/, ""))).size).toBe(1);
  });
  it("keeps a comma and a quote with the word they stand against", () => {
    expect(gapOf("So the thing is, habits compound.", "the thing is", "the point is")).toEqual({ before: "So ", lead: "", words: ["the", "point", "is"], tail: ",", after: " habits compound." });
    expect(gapOf("They call it \"very cold\" here.", "very cold", "freezing")).toMatchObject({ before: "They call it ", lead: "“", words: ["freezing"], tail: "”", after: " here." });
  });
  it("starts with a capital where their sentence did, and stands by itself where there is no sentence", () => {
    expect(wholeOf(gapOf("The thing is, habits compound when nobody's watching.", "the thing is", "the point is"))).toBe("The point is, habits compound when nobody’s watching.");
    expect(gapOf(null, "utilise", "use")).toEqual({ before: "", lead: "", words: ["use"], tail: "", after: "" });
  });
  it("is the biggest thing there is by itself, and a long sentence steps down once", () => {
    const of = (words: string) => sizeOf(gapOf(`${words} very cold.`, "very cold", "freezing"));
    expect([sizeOf(gapOf(null, "a", "b")), of("It was"), of("x".repeat(90))]).toEqual(["l", undefined, "s"]);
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
});

describe("their own sentence, to be said again", () => {
  /* "My cousin is a natural at piano, um, and he hasn't touched it": nobody who counts ums may ask for one */
  it("has no um in it, and is theirs in every other word", () => {
    const of: [string, string][] = [
      ["My cousin is stupidly good at piano, um, and he hasn't touched it in three years.", "My cousin is stupidly good at piano, and he hasn't touched it in three years."],
      ["Um, so I was doing stuff for the trip.", "So I was doing stuff for the trip."],
      ["So, uh, I um went home, uh, late.", "So I went home, late."],
      ["I went home, um.", "I went home."],
      ["“Um, no,” she said.", "“No,” she said."],
      ["It was very cold. Uh, nobody came.", "It was very cold. Nobody came."],
      ["Ummm... the umbrella, erm, hummed.", "The umbrella, hummed."],
      ["Nothing to leave out here.", "Nothing to leave out here."],
    ];
    for (const [was, is] of of) expect(withoutUms(was)).toBe(is);
  });
  it("is what he asks for, and what he holds the answer against", () => {
    expect(around("My cousin is stupidly good at piano, um, and that's it.", "stupidly good at")).toBe("My cousin is stupidly good at piano, and that's it.");
    /* an um inside what is to be said better is found all the same */
    expect(around("We had to make a, um, decision about it.", "make a decision about")).toBe("We had to make a decision about it.");
    expect(around("It was, um, basically fine.", "um, basically")).toBe("It was, um, basically fine.");
  });
});

describe("what came of it", () => {
  const check = (over = {}) => ({ old: false, text: "I was sort of busy with the trip and everything", ...over });
  it("says they said it, or what was heard, and never that they were wrong", () => {
    expect(answerSays("said", "doing stuff for", check())).toBe("Said it");
    expect(answerSays("missed", "doing stuff for", check({ old: true }))).toBe("You said “doing stuff for”");
    expect(answerSays("missed", "doing stuff for", check())).toBe("I heard “I was sort of busy…”");
    for (const a of ["said", "own", "missed"] as const) plain(answerSays(a, "very cold", check()));
  });
  /* "getting ready for" was the one it held, and "preparing for" was read back to them as a miss */
  it("says a better way of their own is one", () => {
    expect(answerSays("own", "doing stuff for", check())).toBe("Said it your own way");
    /* it goes into the gaps as said, and is never kept as anything the table does not have */
    expect((["said", "own", "missed", "shown"] as const).map(keptAs)).toEqual(["said", "said", "missed", "shown"]);
    expect((["said", "own", "missed", "shown", undefined] as const).map(wasSaid)).toEqual([true, true, false, false, false]);
  });
  /* it is one line over the sentence, which may not move */
  it("says a long one in as many letters as there is room for", () => {
    expect(answerSays("missed", "at the end of the day it really comes down to", check({ old: true }))).toBe("You said it the old way");
    expect(shortHeard("It’s freezing.")).toBe("It’s freezing");
    expect(shortHeard("Supercalifragilisticexpialidocious is a word")).toMatch(/^Supercalifragilistic…$/);
    for (const text of ["I was sort of busy with the trip", "no", "well, well, well, well, well"]) expect(shortHeard(text).length, text).toBeLessThanOrEqual(23);
  });
});

describe("a line that came to nothing", () => {
  const all: Trouble[] = ["unheard", "unclear", "cut", "short", "failed", "offline", "limited"];
  it("is one line of what happened and what to do, short enough for the narrowest phone, and blames nobody", () => {
    for (const t of all) {
      const line = troubleSays(t, "4:12 pm");
      plain(line);
      expect(line, t).toMatch(/[.?]$/);
      expect(line, t).not.toMatch(/error|fail|wrong/i);
      expect(line.length, t).toBeLessThanOrEqual(READ_IT.length);
    }
    expect(troubleSays("limited", "4:12 pm")).toBe("My ears need a rest until 4:12 pm.");
    expect(troubleSays("limited")).toBe("My ears need a rest. Try later.");
  });
  it("Record is up again for every one that another go could fix, and for no other", () => {
    expect(all.filter((t) => canRecord(t, true))).toEqual(["unheard", "unclear", "cut", "short", "failed", "offline"]);
    expect(canRecord(null, true)).toBe(true);
    for (const t of [null, ...all]) expect(canRecord(t, false)).toBe(false);
  });
});

describe("when today's are done", () => {
  it("says how many, and where it was none, what becomes of them", () => {
    expect([endSays(3, 3), endSays(1, 3), endSays(0, 3), endSays(0, 1)]).toEqual(["3 of 3, without looking", "1 of 3, without looking", "They come back tomorrow", "It comes back tomorrow"]);
  });
  it("offers the ones they did not say, and says how many that is", () => {
    expect([againSays(2, 3), againSays(1, 3), againSays(3, 3), againSays(1, 1)]).toEqual(["Say the other 2 again", "Say the other one again", "Say them again", "Say it again"]);
  });
});
