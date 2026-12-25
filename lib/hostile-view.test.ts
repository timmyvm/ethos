import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StoredVerdict } from "@/components/hostile/StoredVerdict";
import { ANSWER_SECONDS, HOSTILE_ROUNDS, TAKE_SECONDS, hostileRecord, type HostileVerdict } from "./hostile";
import {
  AI_WROTE,
  bestYet,
  LIKELY_MS,
  SWITCH,
  TAKE_A_SIDE,
  WAIT_LONG_MS,
  biggest,
  leaveRound,
  nextTime,
  noVerdict,
  notEnough,
  notSent,
  noteMoment,
  notesOf,
  openWith,
  openingLine,
  otherSide,
  outcome,
  overKey,
  questionNote,
  quoteOf,
  readSoFar,
  stoppedShort,
  takesOther,
  thinks,
  todaysRounds,
  tug,
  turnPlace,
  turnSeconds,
  turnedAway,
  lampIn,
  swings,
  SWING_MS,
  whereSaid,
} from "./hostile-view";

const PAGE = { href: "/games", label: "Games" };
const NOW = new Date("2026-12-23T09:00:00");
const clock = (d: Date) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;

/* The room it is played in (components/hostile/Room.tsx): whose turn it is, is where the light is. */
describe("the lamp", () => {
  /* the phones there are, a computer's column, and an old phone with its text turned up, which the page is as wide as (`w`) and as tall (`h`); and how far down the row with the cross begins */
  const PAGES = [[393, 852, 67], [430, 932, 67], [375, 667, 28], [320, 568, 28], [278, 494, 8], [560, 800, 32]] as const;
  it.each(PAGES)("hangs beside the cross and over the words, at either end and in the middle, on a page %i by %i", (w, h, bar) => {
    const l = lampIn({ w, h, bar, ledge: Math.round(h * 0.57) });
    /* the cross is 22 wide and 16 in, and no lamp is on it */
    expect(w / 2 + l.x.left - l.shade.half).toBeGreaterThan(16 + 22);
    expect(l.x.middle).toBe(0);
    expect(l.x.right).toBe(-l.x.left);
    expect(w / 2 + l.x.right + l.shade.half).toBeLessThan(w);
    /* its rim and its bulb are over where the words begin */
    expect(l.shade.rim + 13 * (l.shade.half / 52)).toBeLessThanOrEqual(bar + 44 + 1);
    expect(l.shade.top).toBeGreaterThan(0);
  });
  it.each(PAGES)("lights their end of the ledge, and leaves the other end of it in the dark, on a page %i by %i", (w, h, bar) => {
    const l = lampIn({ w, h, bar, ledge: Math.round(h * 0.57) });
    expect(w / 2 + l.x.left - l.foot).toBeLessThan(0);
    expect(w / 2 + l.x.left + l.foot).toBeGreaterThan(w * 0.55);
    expect(w / 2 + l.x.left + l.foot).toBeLessThan(w);
  });
  it("opens as far on every page of a phone, however low the ledge is, so nothing about it jumps when that comes up", () => {
    const at = (ledge: number) => lampIn({ w: 393, h: 852, bar: 67, ledge });
    expect(at(485).wedge).toBe(at(686).wedge);
    expect(at(686).foot).toBeGreaterThan(at(485).foot);
  });
  it("goes over in a swing and a half, from where it was to where it is, and hangs still", () => {
    for (const dx of [86, -86, 173, 61]) {
      const all = swings(dx), turns = all.map((f) => f.turn);
      expect(all[0].x).toBe(dx);
      expect(all[0].turn).toBeCloseTo(0);
      expect(all.at(-1)).toEqual({ x: 0, turn: 0 });
      /* left behind, past it, and back: twice through hanging straight on the way */
      const signs = turns.filter((t) => Math.abs(t) > 0.05).map(Math.sign);
      expect(signs.filter((s, i) => i && s !== signs[i - 1])).toHaveLength(2);
      expect(signs[0]).toBe(-Math.sign(dx));
      expect(Math.max(...turns.map(Math.abs))).toBeLessThan(15);
      expect(SWING_MS).toBe(700);
    }
  });
  it("goes on from where it hangs when it is sent somewhere else half way", () => {
    expect(swings(40, 6)[0]).toEqual({ x: 40, turn: 6 });
  });
  it("is on whoever has to answer: on him while he waits for a side, reads and asks, on them from then on, and out where something did not reach him", () => {
    const page = readFileSync("app/hostile/page.tsx", "utf8");
    expect(page).toContain('page === "floor" ? { at: at === "lean" || at === "thinks" || at === "asks" ? "middle" : endOf(side), on: true } : page === "kept" ? { at: "right", on: false } : page === "offline" || page === "spent" ? { at: "middle", on: false } : null');
    /* he does not have to be let finish: a press on the microphone sends it over */
    expect(page).toMatch(/const press = \(\) => \{[\s\S]{0,160}setAsks\(false\);/);
  });
});

describe("the sides", () => {
  it("he takes the one that is left, and says so and nothing more", () => {
    expect(otherSide("for")).toBe("against");
    expect(otherSide("against")).toBe("for");
    expect(TAKE_A_SIDE).toBe("Take a side. I’ll take the other.");
    expect(takesOther("for")).toBe("Then I’m against it.");
    expect(takesOther("against")).toBe("Then I’m for it.");
    expect(openWith("against")).toBe("You’re against it. Say so, then say why.");
  });

  it("gives the opening a minute and each answer forty five seconds", () => {
    expect([turnSeconds(0), turnSeconds(1), turnSeconds(2)]).toEqual([TAKE_SECONDS, ANSWER_SECONDS, ANSWER_SECONDS]);
    expect([turnPlace(0), turnPlace(1), turnPlace(2)]).toEqual(["your opening", "your first answer", "your second answer"]);
  });

  it("says whose question it is, and which of how many", () => {
    expect(HOSTILE_ROUNDS).toBe(2);
    expect([questionNote(1), questionNote(2)]).toEqual(["1 of 2, AI-generated", "2 of 2, AI-generated"]);
  });
});

describe("over the key", () => {
  it("is nothing, unless the phone is asking for its mic or an answer will have to wait", () => {
    expect(overKey({ waiting: false, online: true })).toEqual({ text: "" });
    expect(overKey({ waiting: true, online: false }).kind).toBe("wait");
    expect(overKey({ waiting: false, online: false }).text.replace(/\u00a0/g, " ")).toBe("You’re offline. It sends itself when you’re online");
  });
});

describe("as big as it can be said", () => {
  /* a claim in letters half as wide as they are tall, near enough */
  const wide = (text: string) => ({ words: text.split(" ").map((w) => w.length * 0.6), space: 0.24 });
  const claim = { w: 297, h: 190, most: 56, least: 26, leading: 1.1 };

  it("fills the box it has and never runs out of it", () => {
    for (const t of ["Zoos should exist", "Cash should disappear", "AI will create more jobs than it destroys", "Fast fashion should be taxed like tobacco"]) {
      const set = biggest(wide(t), claim);
      expect(set.height, t).toBeLessThanOrEqual(190);
      expect(set.size, t).toBeGreaterThanOrEqual(26);
      expect(set.size, t).toBeLessThanOrEqual(56);
      /* a size bigger would not have fitted */
      if (set.size < 56) expect(biggest(wide(t), { ...claim, least: set.size + 1, most: set.size + 1 }).height, t).toBeGreaterThan(190);
    }
  });

  it("never cuts a word, and is no smaller than somebody can read", () => {
    expect(biggest(wide("Overgeneralisation"), claim).size).toBeLessThan(30);
    expect(biggest(wide("x".repeat(400)), claim).size).toBe(26);
  });

  it("goes down a little further rather than leave one short word alone", () => {
    const harm = "Mass tourism does more harm than good";
    const [plain, tidy] = [biggest(wide(harm), claim), biggest(wide(harm), { ...claim, tidy: 0.95 })];
    expect([plain.lines, tidy.lines]).toEqual([4, 3]);
    expect(tidy.size).toBeGreaterThanOrEqual(plain.size * 0.8);
    /* and one that is a word to a line, all much of a length, stays as big as it goes */
    for (const t of ["Cash should disappear", "Zoos should exist"]) expect(biggest(wide(t), { ...claim, tidy: 0.95 }), t).toEqual(biggest(wide(t), claim));
  });

  it("keeps a question to its six lines, and gives up a size where that saves a whole one", () => {
    const asks = { w: 361, h: 260, most: 30, least: 17, leading: 1.2, lines: 6 };
    const long = biggest(wide("If the best thing about an office is what people overhear in it why does nearly every team put its senior people in rooms with a door that shuts"), asks);
    expect(long.lines).toBeLessThanOrEqual(6);
    for (const t of ["What do they pick up by osmosis that nobody could write down?", "Who counted forty, and how many of them were about lunch?", "Which one survives?"]) {
      const [plain, tidy] = [biggest(wide(t), asks), biggest(wide(t), { ...asks, tidy: 0.86 })];
      expect(tidy.lines).toBeLessThanOrEqual(plain.lines);
      if (tidy.lines === plain.lines) expect(tidy.size).toBe(plain.size);
      else expect(tidy.size).toBeGreaterThanOrEqual(Math.floor(plain.size * 0.86));
    }
  });
});

describe("a round that comes to nothing", () => {
  it("none left: that they are had, and when the next one is", () => {
    expect(todaysRounds("tomorrow at 7:24 am")).toEqual({ title: "You’ve had today’s rounds", line: "The next one is tomorrow at 7:24 am." });
  });

  it("one turned away is said to be lost there and then, and goes only if a round opens while they look at it", () => {
    expect(turnedAway("tomorrow at 3:32 am")).toBe("I can’t hear this one until tomorrow at 3:32 am, and it isn’t kept.");
    /* later the same day: it said "until at 9:00 pm" */
    expect(turnedAway("at\u00a09:00\u00a0pm")).toBe("I can’t hear this one until 9:00\u00a0pm, and it isn’t kept.");
    const page = readFileSync("app/hostile/page.tsx", "utf8");
    expect(page).toMatch(/setAway\(rec\)/);
    expect(page).toMatch(/if \(away && !spent\) goes\.current\(\);/);
    expect(page.match(/void submit\(away\)/g)).toHaveLength(1);
    /* and it can be heard */
    expect(readFileSync("components/hostile/NoRound.tsx", "utf8")).toMatch(/<Player sound=\{sound\} name="your opening"/);
  });

  it("stopped before there was anything to hear: nothing was sent", () => {
    expect(stoppedShort(1.2)).toBe("That was 0:01. Nothing was sent.");
    expect(stoppedShort(0.3)).toBe("That was 0:01. Nothing was sent.");
  });

  it("too few words is not the mic, and no words is", () => {
    expect(notEnough({ words: 3, seconds: 9 })).toEqual({ title: "Say more than 3 words", line: null });
    expect(notEnough({ words: 1, seconds: 9 }).title).toBe("Say more than 1 word");
    const silent = notEnough({ words: 0, seconds: 9 });
    expect(silent.title).toBe("9 seconds of nothing");
    expect(silent.line).not.toBeNull();
    /* the server that did not count them is not a mic that heard nothing */
    expect(notEnough({ words: null, seconds: 9 })).toEqual({ title: "Say more than that", line: null });
  });

  it("nothing anywhere asks them to keep a screen open for hours", () => {
    for (const f of ["app/hostile/page.tsx", "components/hostile/NoRound.tsx", "components/hostile/Floor.tsx", "lib/hostile-view.ts"]) expect(readFileSync(f, "utf8")).not.toMatch(/keep this screen open/i);
  });
});

describe("while he thinks", () => {
  const at = (ms: number, about: "question" | "verdict" = "question", lost: { at: number; why: "hidden" | "mic" } | null = null) => thinks({ about, ms, lost });

  it("says one thing, and owns up once it has been long", () => {
    expect(at(0)).toEqual({ title: "Thinking of a nasty one", line: null });
    expect(at(WAIT_LONG_MS - 1).title).toBe("Thinking of a nasty one");
    expect(at(WAIT_LONG_MS)).toEqual({ title: "Still thinking", line: null });
    expect(at(0, "verdict").title).toBe("Weighing it up");
    expect(at(80_000, "verdict").title).toBe("Still weighing it up");
  });

  it("says that the mic went, and that what came before it is here", () => {
    expect(at(0, "question", { at: 23, why: "mic" }).line).toBe("The mic cut out at 0:23. I have everything before that.");
  });

  it("goes through what they said, never backwards, never all of it before he has his question", () => {
    let was = 0;
    for (let ms = 0; ms < 60_000; ms += 80) {
      const n = readSoFar(ms, LIKELY_MS, 48);
      expect(n).toBeGreaterThanOrEqual(was);
      expect(n).toBeLessThan(48);
      was = n;
    }
    expect(readSoFar(0, LIKELY_MS, 48)).toBe(0);
    expect(readSoFar(-200, LIKELY_MS, 48)).toBe(0);
    /* most of it by the time he usually has one, and there is still some to go */
    expect(readSoFar(LIKELY_MS, LIKELY_MS, 48)).toBeGreaterThan(38);
    expect(readSoFar(LIKELY_MS, LIKELY_MS, 48)).toBeLessThan(46);
  });
});

describe("one that did not go", () => {
  const send = (p: Partial<Parameters<typeof notSent>[0]> = {}) => notSent({ status: 500, data: { error: "x" }, online: true, now: NOW, seconds: 41, clock, leave: PAGE, ...p });

  it("offline: it is on this screen and goes by itself, so there is nothing to press", () => {
    const o = send({ status: 0, data: null, online: false });
    expect(o.kept).toBe(true);
    expect(o.title).toBe("Your 0:41 isn’t sent yet");
    expect(o.tap).toMatchObject({ label: "Waiting for a signal", disabled: true });
    expect(o.links.map((l) => l.kind)).toEqual(["record"]);
  });

  it("a server that failed: send it now, or record a new one, and nothing else on the page", () => {
    const o = send();
    expect(o.kept).toBe(true);
    expect(o.tap).toMatchObject({ kind: "send", label: "Send it now" });
    expect(o.links.map((l) => l.kind)).toEqual(["record"]);
    expect(`${o.title} ${o.body}`).not.toMatch(/server|times|tries/);
  });

  it("a limit says when, and it is sent then", () => {
    const o = send({ status: 429, data: { error: "That’s a lot of practice in one hour. It opens again in about 40 minutes.", retryAfterS: 2400 } });
    expect(o.sendsAt?.getTime()).toBe(NOW.getTime() + 2_400_000);
    expect(o.tap).toMatchObject({ label: "Sends at 9:40", disabled: true });
    expect(o.body).toBe("That’s a lot of talking in one hour. It sends at 9:40, if you’re still here.");
    /* and nobody is asked to keep a screen open until tomorrow */
    const day = send({ status: 429, data: { window: "day", error: "x", retryAfterS: 66_000 }, clock: (d) => `${clock(d)} am` });
    expect(day.body).toMatch(/^That’s [^.]+\. It sends [^.]+ am, if you’re still here\.$/);
    /* a new one would be turned away as well */
    expect(o.links).toEqual([]);
  });

  it("no room for somebody without an account: the way on is one, and the way there asks first, because this is nowhere else", () => {
    const o = send({ status: 429, data: { guestFull: true, error: "Ethos is full of guests right now.", retryAfterS: 600 } });
    expect(o.tap).toMatchObject({ kind: "go", href: "/signup" });
    expect(o.links).toEqual([]);
    /* and it is not lost if they would rather wait */
    expect(o.body).toBe("Ethos is full of guests right now. It sends at 9:10, if you’re still here.");
    expect(o.sendsAt?.getTime()).toBe(NOW.getTime() + 600_000);
    const page = readFileSync("app/hostile/page.tsx", "utf8");
    expect(page).toMatch(/const door = keep\.tap\.kind === "go" \? keep\.tap\.href : undefined;/);
    expect(page).toMatch(/onTap=\{\(\) => \(door \? wayOut\(door\) : again\(\)\)\}/);
  });

  it("is set with real quote marks, like everything else on the screen", () => {
    for (const o of [send(), send({ status: 0, data: null, online: false }), send({ status: 0, data: null }), send({ status: 429, data: { retryAfterS: 60 } }), send({ status: 400 }), send({ status: 503 })]) expect(`${o.title} ${o.body}`).not.toMatch(/'/);
  });

  it("never says it is on the phone for later: one of these is on this screen and nowhere else", () => {
    for (const o of [send(), send({ status: 0, data: null, online: false }), send({ status: 429, data: { retryAfterS: 60 } }), send({ status: 503 })]) {
      expect(o.held).toBe(false);
      expect(`${o.title} ${o.body}`).not.toMatch(/on this phone|in your Log|when you come back/i);
    }
  });

  it("the verdict: every recording is with him, so it is only asked for again", () => {
    const on = noVerdict({ online: true });
    expect(on).toMatchObject({ kept: true, title: "The verdict didn’t come back", tap: { kind: "send", label: "Get the verdict", disabled: false } });
    expect(on.links).toEqual([]);
    const later = noVerdict({ online: true, status: 429, data: { error: "That’s a lot of practice in one hour.", retryAfterS: 2400 }, now: NOW, clock });
    expect(later).toMatchObject({ kept: true, body: "That’s a lot of talking in one hour. It comes at 9:40, if you’re still here.", tap: { label: "Comes at 9:40", disabled: true }, links: [] });
    expect(later.sendsAt?.getTime()).toBe(NOW.getTime() + 2_400_000);
    const off = noVerdict({ online: false });
    expect(off.tap).toMatchObject({ label: "Waiting for a signal", disabled: true });
    expect(off.links).toEqual([]);
  });
});

describe("leaving", () => {
  const go = (p: Partial<Parameters<typeof leaveRound>[0]> = {}) => leaveRound({ turn: 0, at: "live", counted: true, inLog: null, ...p });

  it("an opening goes and the round is kept, until it is on its way to him", () => {
    expect(go()).toEqual({ title: "Leave without this one?", line: "This recording goes. You keep the round.", stay: "Keep talking" });
    expect(go({ at: "kept" }).line).toBe("It’s only on this screen, so it goes. You keep the round.");
    expect(go({ at: "sending" }).line).toBe("This recording goes. He’s reading it now, so the round is used.");
  });

  it("later, the round is used and the opening is safe if it is", () => {
    expect(go({ turn: 1, at: "his", inLog: true }).line).toBe("You’d go without a verdict, and the round is used. Your opening stays in your Log.");
    expect(go({ turn: 1, at: "his", inLog: null }).line).toBe("You’d go without a verdict, and the round is used. Your opening still goes to your Log.");
    /* and says nothing about it when it did not get there */
    expect(go({ turn: 2, at: "live", inLog: false })).toEqual({ title: "Leave this round?", line: "You’d go without a verdict, and the round is used.", stay: "Keep talking" });
  });

  it("never talks about rounds to somebody who is not counting them", () => {
    for (const at of ["live", "sending", "kept", "his"] as const) for (const turn of [0, 1, 2]) for (const inLog of [true, false, null]) {
      expect(go({ counted: false, at, turn, inLog }).line).not.toMatch(/used|keep the round/);
    }
    expect(go({ counted: false, turn: 1, at: "his", inLog: true }).line).toBe("You’d go without a verdict. Your opening stays in your Log.");
  });
});

/* ---------------------------------------------------------- the verdict */
const said = [
  { transcript: "I think remote work makes teams worse because juniors learn by osmosis and you cannot do that on a call", seconds: 44, words: ["I", "think", "remote", "work", "makes", "teams", "worse", "because", "juniors", "learn", "by", "osmosis"].map((word, i) => ({ word, start: i * 0.5, end: i * 0.5 + 0.4 })) },
  { transcript: "A junior hears forty conversations a week", seconds: 31 },
  { transcript: "Fair, but writing it down is a second job", seconds: 27 },
];
const verdict = (over: Partial<HostileVerdict> = {}): HostileVerdict => ({
  held: { score: 74, citedMoment: "You never let go of “juniors learn by osmosis”.", improve: "Say it once more at the very end." },
  answered: { score: 61, citedMoment: "I asked who counted, and you went to 'writing it down is a second job'.", improve: "Give me a number, or say you do not have one." },
  composed: { score: 68, citedMoment: "\"Fair, but\" bought you a second.", improve: "Take that pause without the word." },
  coachLine: "You held the claim.",
  ...over,
});
const held = (score: number) => outcome(verdict({ held: { ...verdict().held, score } }));

describe("how it went", () => {
  it("is won where the sound says it is, and says so in four ways", () => {
    expect(held(70).won).toBe(true);
    expect(held(69).won).toBe(false);
    expect([held(100), held(95), held(94), held(70), held(69), held(50), held(49), held(0)].map((o) => o.title)).toEqual([
      "You didn’t give an inch", "You didn’t give an inch", "You held your ground", "You held your ground",
      "You held most of it", "You held most of it", "You gave some ground", "You gave some ground",
    ]);
  });

  it("says it where it is the most they have ever held, and never of a first, nor of the same again", () => {
    expect(bestYet(74, 61)).toBe("Your best yet, past 61");
    for (const past of [null, 74, 80]) expect(bestYet(74, past)).toBeNull();
  });

  it("is never smug about one that was not held", () => {
    for (let s = 0; s < 70; s++) expect(held(s).title).not.toMatch(/lost|beat|fail|weak|bad|easy|wrong/i);
  });

  it("the push ends exactly where the verdict says, and every move is on the line", () => {
    for (let s = 0; s <= 100; s++) {
      const moves = tug(s);
      expect(moves).toHaveLength(HOSTILE_ROUNDS * 2);
      expect(moves.at(-1)).toBe(s);
      for (const m of moves) { expect(m).toBeGreaterThanOrEqual(0); expect(m).toBeLessThanOrEqual(100); }
      /* he takes ground, and they take some back */
      if (s >= 40) { expect(moves[0]).toBeLessThan(moves[1]); expect(moves[2]).toBeLessThan(moves[3]); expect(moves[2]).toBeLessThan(moves[1]); }
    }
  });
});

describe("his notes", () => {
  const notes = notesOf(verdict(), said);

  it("each is a number, how it went, the words it is about and where they were said", () => {
    expect(notes.map((n) => [n.name, n.score, n.went.word])).toEqual([["Holding your side", 74, "Strong"], ["Answering the question", 61, "Okay"], ["Staying steady", 68, "Okay"]]);
    expect(notes[0].where).toEqual({ turn: 0, at: 4, until: 5.9 });
    expect(notes[1].where).toEqual({ turn: 2, at: null, until: null });
    expect(notes[2].where).toEqual({ turn: 2, at: null, until: null });
  });

  it("the one thing to do is about whatever went worst, and is only one", () => {
    expect(nextTime(notes)).toBe("Give me a number, or say you do not have one.");
    /* a tie goes to the first of them: holding their side is what the game is */
    const even = notesOf(verdict({ answered: { ...verdict().answered, score: 74 }, composed: { ...verdict().composed, score: 74 } }), said);
    expect(nextTime(even)).toBe("Say it once more at the very end.");
  });

  it("plays those words where it knows the second, and the whole answer where it does not", () => {
    const known = noteMoment({ turn: 0, at: 4, until: 5.9 }, 44);
    expect(known).toMatchObject({ kind: "word", t: 4, clock: "0:04", label: "Hear it at 0:04 in your opening" });
    expect(known.from).toBeLessThan(4);
    expect(known.until).toBeGreaterThan(5.9);
    expect(noteMoment({ turn: 0, at: 0.1, until: 43.9 }, 44)).toMatchObject({ from: 0, until: 44 });
    expect(noteMoment({ turn: 2, at: null, until: null }, 27)).toMatchObject({ kind: "all", from: 0, until: 27, label: "Hear your second answer" });
  });

  it("says nothing about where, when nothing it quotes was said", () => {
    expect(whereSaid("You got “a phrase nobody said” in.", said)).toBeNull();
    expect(whereSaid("You sounded sure of it.", said)).toBeNull();
    /* an apostrophe is not a quote */
    expect(whereSaid("You didn't say why it's better.", said)).toBeNull();
  });

  it("finds words said again after them, and never half of a word", () => {
    const twice = [{ transcript: "a dog and a doghouse", seconds: 5, words: ["a", "doghouse", "and", "a", "dog"].map((word, i) => ({ word, start: i, end: i + 0.5 })) }];
    expect(whereSaid("“a dog” came late", twice)).toEqual({ turn: 0, at: 3, until: 4.5 });
  });
});

/* The verdict was stored on the opening from the start (migration 0026) and only the Log's row ever read it. */
describe("a round opened again from the Log", () => {
  it("has its verdict on it, in the words his notes had, and what he asked", () => {
    const html = renderToStaticMarkup(createElement(StoredVerdict, { record: hostileRecord("zoos", verdict(), [{ question: "Which team, exactly?", quoted: "teams" }, { question: "" }]), id: "r1" }));
    const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    expect(text).toContain("You held the claim.");
    for (const n of notesOf(verdict(), [])) expect(text).toContain(`${n.name} ${n.score} ${n.score} out of 100 ${n.heard} ${n.next}`);
    expect(text).toContain("What Demos asked Which team, exactly?");
    expect(text).toMatch(/AI-generated feedback\. Report this/);
  });

  it("is on its page and on no other recording's", () => {
    const page = readFileSync("app/rep/[id]/page.tsx", "utf8");
    expect(page).toMatch(/const round = hostileRecordOf\(rep\.round\);/);
    expect(page).toMatch(/verdict=\{round \? <StoredVerdict record=\{round\} id=\{rep\.id\} \/> : null\}/);
  });
});

describe("what is written in what room", () => {
  it("cuts a long quote of theirs between two words, and never leaves a stop or a quote mark hanging", () => {
    expect(quoteOf("juniors learn by osmosis")).toBe("juniors learn by osmosis");
    expect(quoteOf("“it's slower.”")).toBe("it’s slower");
    const long = quoteOf("a junior who sits next to somebody hears forty conversations a week and picks up how a hard call goes");
    expect(long.length).toBeLessThanOrEqual(62);
    expect(long).toMatch(/[a-z]…$/);
    expect("a junior who sits next to somebody hears forty conversations a week and picks up").toContain(long.slice(0, -1));
  });

  it("the opening in a row: how long it was, and what it scored, or where it is where there was no score left for it", () => {
    expect(openingLine(62, 746)).toBe("1:02, scored 746");
    expect(openingLine(62)).toBe("1:02, in your Log");
  });
});

/*
 * The copy rules, on every line this file can come to: no em dash, no straight
 * apostrophe, no banned word, one negation at most, no full stop on a title or a key.
 */
describe("every line of it keeps the copy rules", () => {
  const lines: string[] = [];
  const titles: string[] = [];
  for (const side of ["for", "against"] as const) lines.push(takesOther(side), openWith(side));
  lines.push(TAKE_A_SIDE, AI_WROTE, questionNote(1), bestYet(74, 61)!, turnedAway("at 9:00 pm"), todaysRounds("at 9:00 pm").line, stoppedShort(1), openingLine(62));
  titles.push(SWITCH, todaysRounds("at 9:00 pm").title);
  for (const waiting of [true, false]) for (const online of [true, false]) titles.push(overKey({ waiting, online }).text.split(". ")[0]);
  for (const words of [null, 0, 1, 3]) { const n = notEnough({ words, seconds: 9 }); titles.push(n.title); if (n.line) lines.push(n.line); }
  for (const turn of [0, 1, 2]) {
    for (const at of ["live", "sending", "kept", "his"] as const) for (const counted of [true, false]) for (const inLog of [true, false, null]) { const l = leaveRound({ turn, at, counted, inLog }); titles.push(l.title, l.stay); lines.push(l.line); }
  }
  for (const about of ["question", "verdict"] as const) for (let ms = 0; ms < 20_000; ms += 1000) { const t = thinks({ about, ms }); titles.push(t.title); if (t.line) lines.push(t.line); }
  for (const online of [true, false]) { const o = noVerdict({ online }); titles.push(o.title, o.tap?.label ?? ""); lines.push(o.body); }
  for (const s of [0, 50, 70, 95]) titles.push(held(s).title);

  it("says enough of them to be worth reading", () => { expect(new Set([...lines, ...titles]).size).toBeGreaterThan(30); });

  for (const s of new Set([...lines, ...titles].filter(Boolean))) {
    it(s, () => {
      expect(s).not.toMatch(/—|'/);
      expect(s).not.toMatch(/\b(gym|workout|drill|reps?|training|exercise|journey|unlock)\b/i);
      expect(s).not.toMatch(/!.*!/);
      /* two facts about one recording, and both of them have to be said before they leave it */
      if (/^I can’t hear this one until/.test(s)) return;
      for (const part of s.split(/(?<=\.) /)) expect((part.match(/\b(not|never|no|nothing|none|didn’t|don’t|isn’t|can’t|won’t)\b/gi) ?? []).length, part).toBeLessThanOrEqual(1);
    });
  }
  it("titles and keys take no full stop", () => { for (const t of titles) expect(t, t).not.toMatch(/\.$/); });
});
