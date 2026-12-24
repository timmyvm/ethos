import { describe, expect, it } from "vitest";
import {
  ROW_ORDER,
  askLine,
  betterWords,
  bossOpens,
  bossWords,
  clock,
  dayTurned,
  daysWords,
  failedWords,
  frozenWords,
  guestWords,
  headOf,
  hereWords,
  initialOf,
  keptWords,
  lessonWords,
  offlineWords,
  rowOf,
  spentWords,
  spokenOn,
  talkLabel,
  talkNow,
  waitingWords,
  whenOf,
  type RowKind,
  type RowWords,
} from "./home";
import { LESSONS } from "@/content/lessons";
import { COLD_TOPICS } from "./cold-topics";
import { heldWords, waitingState } from "./home-modes";
import { lifeOf, type Filed, type Said } from "./life";
import { TOPICS } from "./topics";

/*
 * Today, worked out (lib/home.ts). The page is one thing to do, so this file holds
 * its words: what the number at the top may say, what stands over the topic, and
 * which one thing takes the row under the record. Every number on the page is one of
 * the person's own, or it is not there.
 */
const SHAPES = [...new Set(TOPICS.map((t) => t.shape))];
/** What the copy rules ask of anything on a screen (COPY-RULES.md). `title`s and keys also end without a full stop. */
const BANNED = /[\u2013\u2014]|\b(gyms?|workouts?|drills?|reps?|training|exercises?|journeys?|unlock|AI)\b/i;
const GUILT = /\b(broke|broken|missed|failed you|falling behind|don.t lose|you lost|forgot|again already)\b/i;
function reads(...lines: string[]) {
  for (const l of lines) {
    expect(l).not.toMatch(BANNED);
    expect(l).not.toMatch(GUILT);
    expect(l, "the quotes are turned").not.toMatch(/['"]/);
    expect((l.match(/!/g) ?? []).length).toBeLessThanOrEqual(1);
    expect(l.trim()).toBe(l);
    expect(l).not.toBe("");
  }
}
const readsRow = (w: RowWords) => {
  reads(w.title, w.line);
  expect(w.title).not.toMatch(/\.$/);
  /* one line each on every phone from 360 wide, so the record is the same size whatever the row says (scripts/look-today.mjs measures it) */
  expect(w.title.length, w.title).toBeLessThanOrEqual(34);
  expect(w.line.length, w.line).toBeLessThanOrEqual(37);
};

/** Six in the evening on the 9th of November 2026, a Monday. */
const NOW = new Date(2026, 10, 9, 18, 0);
const at = (d: number, h = 9) => new Date(2026, 10, d, h).toISOString();
const said = (id: string, over: Partial<Said> = {}): Said => ({ id, created_at: at(9), lesson_id: "lesson:the-landing:1", duration_s: 60, fillers: [], pauses: [], ...over });
const ums = (n: number, word = "um") => Array.from({ length: n }, (_, i) => ({ word, t: i * 3 + 1 }));

describe("the number at the top", () => {
  it("is the newest one there is, and how far up it is on the first", () => {
    const rows = [{ created_at: at(3), ethos_index: 641 }, { created_at: at(1), ethos_index: 612 }, { created_at: at(5), ethos_index: 656 }];
    expect(headOf(rows)).toEqual({ number: 656, up: 44 });
    expect(headOf([...rows].reverse())).toEqual({ number: 656, up: 44 });
  });
  it("never says how far down, and says nothing about a recording that had no score", () => {
    expect(headOf([{ created_at: at(1), ethos_index: 700 }, { created_at: at(2), ethos_index: 640 }])).toEqual({ number: 640, up: 0 });
    expect(headOf([{ created_at: at(1), ethos_index: null }, { created_at: at(2), ethos_index: 640 }, { created_at: at(3), ethos_index: null }])).toEqual({ number: 640, up: 0 });
    expect(headOf([])).toEqual({ number: null, up: 0 });
    expect(headOf([{ created_at: at(1), ethos_index: null }])).toEqual({ number: null, up: 0 });
  });
});

describe("what stands over the topic", () => {
  it("counts what was said today, on their own calendar, without the ones too short to score", () => {
    const rows = [said("a", { duration_s: 31.4 }), said("b", { created_at: at(8, 23), duration_s: 50 }), said("c", { duration_s: 6, scorable: false }), said("d", { created_at: at(9, 0), duration_s: 20.2 })];
    expect(spokenOn(rows, NOW)).toBe(52);
    expect(spokenOn([], NOW)).toBe(0);
    expect([0, 31, 60, 605, -3].map(clock)).toEqual(["0:00", "0:31", "1:00", "10:05", "0:00"]);
  });
  it("asks before they have spoken, in words that fit what the topic is", () => {
    expect(askLine({ shape: "story" })).toBe("Talk for a minute about");
    expect(askLine({ shape: "opinion" })).toBe("Talk for a minute about");
    expect(askLine({ shape: "explain" })).toBe("Take a minute to");
    expect(askLine({ shape: "pitch" })).toBe("Take a minute to");
    /* the easy first one is half of one (lib/welcome-steps.ts) */
    expect(askLine({ shape: "explain", seconds: 30 })).toBe("Take 30 seconds to");
    expect(askLine({ shape: "opinion", seconds: 60 })).toBe("Talk for a minute about");
    /* because every one of those two is written as something to do, and none of the others is */
    for (const t of TOPICS) expect([t.id, /^(Explain|Pitch) /.test(t.prompt)]).toEqual([t.id, t.shape === "explain" || t.shape === "pitch"]);
  });
  it("then says how much of the minutes they chose is done, and asks for one more", () => {
    expect(askLine({ shape: "story", spoken: 31 })).toBe("0:31 of 1:00 today. One more?");
    expect(askLine({ shape: "story", spoken: 31, minutes: 2 })).toBe("0:31 of 2:00 today. One more?");
    expect(askLine({ shape: "story", spoken: 95, minutes: 5 })).toBe("1:35 of 5:00 today. One more?");
    /* a minute that stopped at 0:58 is a minute */
    expect(askLine({ shape: "story", spoken: 58 })).toBe("That’s today done. One more?");
    expect(askLine({ shape: "story", spoken: 57 })).toBe("0:57 of 1:00 today. One more?");
  });
  it("meets somebody who has been away, and never says how long it was", () => {
    expect(askLine({ shape: "story", back: true })).toBe("There you are. A minute about");
    expect(askLine({ shape: "explain", back: true })).toBe("There you are. A minute to");
    for (const shape of SHAPES) expect(askLine({ shape, back: true })).not.toMatch(/\d|day|week|while|miss|back/i);
  });
  it("is a question again for a topic they swapped to", () => {
    expect(askLine({ shape: "story", spoken: 31, back: true, swapped: true })).toBe("Talk for a minute about");
  });
  it("keeps to the copy rules, whatever it says", () => {
    for (const shape of SHAPES) for (const spoken of [0, 31, 90]) for (const back of [false, true]) for (const swapped of [false, true]) reads(askLine({ shape, spoken, back, swapped }));
  });
  it("is said whole to somebody who cannot see it: what pressing the record does", () => {
    expect(talkLabel("The best thing you own under $50", "opinion")).toBe("Talk for a minute about: The best thing you own under $50");
    expect(talkLabel("Explain what makes a good friend", "explain")).toBe("Talk for a minute: Explain what makes a good friend");
  });
});

/*
 * One thing at a time takes the row. The order is ROW_ORDER, and this is every pair
 * of it: whichever two things are true at once, the one named first is the one there.
 */
describe("the one thing under the record", () => {
  it("is the first of these that is so", () => {
    expect([...ROW_ORDER]).toEqual(["waiting", "kept", "failed", "test", "frozen", "spent", "offline", "boss", "guest", "lessons"]);
    for (const [i, first] of ROW_ORDER.entries()) {
      const rest = Object.fromEntries(ROW_ORDER.slice(i).map((k) => [k, true])) as Partial<Record<RowKind, boolean>>;
      expect(rowOf(rest)).toBe(first);
    }
    expect(rowOf({})).toBe("lessons");
    expect(rowOf({ waiting: false, boss: true, lessons: true })).toBe("boss");
  });
  it("puts what is only on this phone before anything that is only news", () => {
    for (const mine of ["waiting", "kept"] as const) for (const news of ROW_ORDER.slice(2)) expect(rowOf({ [mine]: true, [news]: true })).toBe(mine);
  });
});

describe("the way to the lessons", () => {
  /** somebody who has pressed Talk `n` times and nothing else */
  const talked = (n: number, who: Parameters<typeof lifeOf>[1] = {}) => {
    const rows: Filed[] = [];
    for (let i = 0; i < n; i++) { const { lesson, practice } = lifeOf(rows, who).next; rows.push({ id: `r${i}`, created_at: new Date(2026, 0, 1, 9, i).toISOString(), lesson_id: `lesson:${lesson.id}:${practice}` }); }
    return { rows, life: lifeOf(rows, who) };
  };
  it("is the lesson Talk opens, by its name", () => {
    for (const n of [0, 1, 7, 12, 30, 44, 46]) {
      const { rows, life } = talked(n);
      const opens = new URL(talkNow(life.next, rows, NOW, { pool: "all" }).href, "http://x").searchParams.get("lesson");
      expect(lessonWords(life).title).toBe(LESSONS.find((l) => l.id === opens)!.title);
    }
  });
  it("says that there are fifteen, on the first day and on any other", () => {
    expect(lessonWords(talked(0).life)).toEqual({ title: "Your first sentence", line: "Lesson 1 of 15" });
    /* whichever skill they said they notice first */
    expect(lessonWords(talked(0, { focus: "pause" }).life)).toEqual({ title: "Finish, then go quiet", line: "Lesson 1 of 15" });
    expect(lessonWords(talked(3).life)).toEqual({ title: "The closed mouth", line: "Fillers, 3 of 9. See all 15 lessons" });
    /* recordings from before there were lessons are for none of them */
    expect(lessonWords(lifeOf([{ id: "old", created_at: at(1), lesson_id: "topic:t2" }])).line).toBe("Fillers, 0 of 9. See all 15 lessons");
  });
  it("says so when all of them are done, until they next speak", () => {
    expect(lessonWords(talked(45).life)).toEqual({ title: "All 15 lessons done", line: "The next one starts them again" });
    expect(lessonWords(talked(46).life).line).toMatch(/, 1 of 9\. See all 15 lessons$/);
  });
  it("fits its line on every one of them, and never counts what the record already shows", () => {
    for (let n = 0; n < 92; n++) {
      const words = lessonWords(talked(n).life);
      readsRow(words);
      expect(`${words.title} ${words.line}`).not.toMatch(/recording|gold|ring\b/);
    }
  });
});

describe("the day of a recording: the marks in it, beside the marks in the first", () => {
  const first = said("first", { created_at: at(1), fillers: ums(7) });
  const line = "7 on day 1. See all 15 lessons";
  it("says so when there are truly fewer, and what they are", () => {
    expect(betterWords(said("now", { fillers: ums(4) }), first, true)).toEqual({ title: "4 ums today", line });
    expect(betterWords(said("now", { fillers: ums(1) }), first, true)).toEqual({ title: "1 um today", line });
    expect(betterWords(said("now"), first, true)).toEqual({ title: "No ums today", line });
    /* a "like" among them, in either, and they are not all ums */
    expect(betterWords(said("now", { fillers: ums(4, "like") }), first, true)?.title).toBe("4 fillers today");
    expect(betterWords(said("now", { fillers: ums(4) }), said("first", { fillers: ums(7, "like") }), true)?.title).toBe("4 fillers today");
    readsRow(betterWords(said("now", { fillers: ums(38, "like") }), said("first", { fillers: ums(41, "like") }), false)!);
  });
  it("says last time, not today, when there have been two today", () => {
    expect(betterWords(said("now", { fillers: ums(4) }), first, false)?.title).toBe("4 ums last time");
  });
  it("says nothing when it is not better, or is only shorter, or is their first", () => {
    expect(betterWords(said("now", { fillers: ums(7) }), first, true)).toBeNull();
    expect(betterWords(said("now", { fillers: ums(9) }), first, true)).toBeNull();
    /* 4 in 20 seconds is more than 7 in a minute */
    expect(betterWords(said("now", { fillers: ums(4), duration_s: 20 }), first, true)).toBeNull();
    expect(betterWords(first, first, true)).toBeNull();
    expect(betterWords(null, first, true)).toBeNull();
    expect(betterWords(said("now"), null, true)).toBeNull();
    expect(betterWords(said("now"), said("first", { fillers: [] }), true)).toBeNull();
  });
});

describe("what there is of one skill, over its three lessons", () => {
  it("counts the marks that are that skill's, in their own words", () => {
    expect(hereWords([said("a", { fillers: ums(9) }), said("b", { fillers: ums(5) }), said("c")], false, "fillers")).toBe("14 ums in your 3 recordings here.");
    expect(hereWords([said("a", { fillers: ums(1) }), said("b")], false, "fillers")).toBe("1 um in your 2 recordings here.");
    expect(hereWords([said("a", { fillers: ums(2, "like") })], false, "fillers")).toBe("2 fillers in your one recording here.");
    expect(hereWords([said("a"), said("b")], false, "fillers")).toBe("No ums in your 2 recordings here.");
    expect(hereWords([], false, "pause")).toBe("Nothing recorded here yet.");
  });
  it("never counts ums at somebody who came for something else", () => {
    const pauses = [{ t: 3, len: 1.2, kind: "pre", verdict: "landing" }, { t: 9, len: 1, kind: "pre", verdict: "filled" }, { t: 14, len: 1.4, kind: "pre" }];
    expect(hereWords([said("a", { fillers: ums(9), pauses } as never), said("b", { fillers: ums(5) })], false, "pause")).toBe("2 clean pauses in your 2 recordings here.");
    for (const skill of ["repairs", "pace", "range"] as const) expect(hereWords([said("a", { fillers: ums(9) }), said("b")], false, skill)).toBe("2 recordings here.");
    expect(hereWords([said("a")], false, "pace")).toBe("One recording here.");
  });
  it("says it is this record's, once there are gold ones behind it that it does not count", () => {
    expect(hereWords([said("a", { fillers: ums(1) }), said("b")], true, "fillers")).toBe("1 um in your 2 recordings on this record.");
    expect(hereWords([], true, "fillers")).toBe("Nothing on this record yet.");
    for (const skill of ["fillers", "pause", "repairs", "pace", "range"] as const) for (const gold of [false, true]) for (const n of [0, 1, 9]) reads(hereWords(Array.from({ length: n }, (_, i) => said(`${i}`, { fillers: ums(i) })), gold, skill));
  });
});

describe("the days in a row, for somebody who cannot see his tail", () => {
  it("say whether today is one of them yet", () => {
    expect(daysWords(11, true)).toBe("11 days in a row");
    expect(daysWords(11, false)).toBe("11 days in a row, not yet today");
    expect(daysWords(1, true)).toBe("1 day in a row");
    /* made and not sent: it counts from when it was made, and nobody is told they have not spoken */
    expect(daysWords(11, false, true)).toBe("11 days in a row. Today counts once it’s sent");
    for (const held of [false, true]) for (const today of [false, true]) reads(daysWords(12, today, held));
  });
});

describe("a row that opens the lessons", () => {
  it("says so, whatever else it has to say", () => {
    for (const w of [spentWords(), frozenWords(1, 1), frozenWords(1, 12), frozenWords(3, 40)]) expect(w.line).toMatch(/\. See all 15 lessons$/);
    /* but with no network, where what becomes of a recording is worth more than that */
    expect(offlineWords()).toEqual({ title: "You’re offline", line: "Talk anyway. It sends itself later" });
    /* and one that opens something else does not */
    for (const w of [keptWords(14), guestWords(3), bossWords("El Niño"), waitingWords(62, "Not sent yet"), failedWords(true, true)]) expect(w.line).not.toMatch(/lesson/);
  });
});

describe("what the row says about anything else", () => {
  it("a recording that has not been sent: where it is, and what is happening to it", () => {
    expect(waitingWords(62, "Not sent yet")).toEqual({ title: "1:02 is safe here", line: "Not sent yet" });
    expect(waitingWords(null, "Not sent yet")).toEqual({ title: "A recording is safe here", line: "Not sent yet" });
    for (const consent of [false, true]) for (const online of [false, true]) for (const sending of [false, true]) for (const failed of [false, true]) {
      readsRow(waitingWords(62, heldWords(waitingState({ consent, online, sending, failed })).line));
    }
  });
  it("one they left: that it is here, and until when", () => {
    expect(keptWords(14)).toEqual({ title: "0:14 is still here", line: "Score it before midnight" });
    readsRow(keptWords(14));
  });
  it("a freeze that covered a day says what still stands, and never what was missed", () => {
    expect(frozenWords(1, 12)).toEqual({ title: "You had a day off", line: "Still 12 days. See all 15 lessons" });
    expect(frozenWords(2, 12).title).toBe("You had 2 days off");
    /* a run of one is not a run */
    expect(frozenWords(1, 1).line).toBe("It’s covered. See all 15 lessons");
    for (const w of [frozenWords(1, 1), frozenWords(1, 2), frozenWords(2, 1311)]) readsRow(w);
  });
  it("out of scored recordings: the record still presses, and it says what happens then", () => {
    expect(spentWords()).toEqual({ title: "3 of 3 scored today", line: "More at midnight. See all 15 lessons" });
    readsRow(spentWords());
    expect(`${spentWords().title} ${spentWords().line}`).not.toMatch(/premium|upgrade|plan|\$/i);
  });
  it("no network, and a read that did not come: what is so, and nothing that its key says", () => {
    const failed = [true, false].flatMap((online) => [true, false].map((drawn) => failedWords(online, drawn)));
    for (const w of [offlineWords(), ...failed]) readsRow(w);
    for (const w of failed) expect(w.line).not.toMatch(/try/i);
    expect(failedWords(true, false)).toEqual({ title: "Your record didn’t load", line: "Nothing’s lost" });
    /* what is drawn from last time is not a failure of what is drawn */
    expect(failedWords(true, true)).toEqual({ title: "This is from last time", line: "The rest didn’t load" });
  });
  it("a guest's recordings are only here, said as what would keep them", () => {
    expect(guestWords(1)).toEqual({ title: "1 recording, only here", line: "Put your name on it to keep it" });
    expect(guestWords(12)).toEqual({ title: "12 recordings, only here", line: "Put your name on them to keep them" });
    for (const n of [1, 12, 365]) readsRow(guestWords(n));
    expect(guestWords(3, "on this phone").title).toBe("3 recordings, only on this phone");
  });
  it("the week's boss, on the Monday it opens", () => {
    expect(bossOpens(NOW)).toBe(true);
    for (let d = 10; d < 16; d++) expect(bossOpens(new Date(2026, 10, d, 9))).toBe(false);
    /* the topic, over a line that says what it is: under "Weekly boss" by itself a topic read as the boss's own name (#558) */
    expect(bossWords("El Niño")).toEqual({ title: "El Niño", line: "Weekly boss. Read it, explain it" });
    /* two of them are two people's names, with the dash that goes between */
    for (const t of COLD_TOPICS) readsRow({ ...bossWords(t.title), title: t.title.replace(/(\w)–(\w)/, "$1 and $2") });
  });
});

describe("when a gold one was made, on the shelf", () => {
  it("is its months, and the year once that is not this one", () => {
    const now = new Date(2026, 10, 9);
    const w = (a: [number, number], b: [number, number]) => whenOf(new Date(a[0], a[1], 4).toISOString(), new Date(b[0], b[1], 20).toISOString(), now);
    expect(w([2026, 7], [2026, 7])).toBe("Aug");
    expect(w([2026, 0], [2026, 1])).toBe("Jan and Feb");
    expect(w([2026, 0], [2026, 3])).toBe("Jan to Apr");
    expect(w([2025, 11], [2026, 0])).toBe("Dec and Jan");
    expect(w([2025, 8], [2025, 10])).toBe("Sep to Nov 2025");
  });
});

/*
 * Today left open across midnight kept yesterday's date, a lit streak
 * and "One more" (progress-5): a return on a new local day reads again.
 */
describe("the day turning over", () => {
  it("turns at local midnight, and never before the first read", () => {
    const night = new Date(2026, 10, 5, 23, 50);
    expect(dayTurned(night, new Date(2026, 10, 5, 23, 59))).toBe(false);
    expect(dayTurned(night, new Date(2026, 10, 6, 0, 10))).toBe(true);
    expect(dayTurned(new Date(2026, 10, 6, 0, 1), new Date(2026, 10, 6, 8, 20))).toBe(false);
    expect(dayTurned(null, new Date(2026, 10, 6, 0, 10))).toBe(false);
  });
});

describe("the initial on their picture", () => {
  it("is the first letter of the name they gave, or nothing for the neutral one", () => {
    expect(initialOf("mara")).toBe("M");
    expect(initialOf("Émile")).toBe("É");
    expect(initialOf(null)).toBeNull();
  });
});
