import { describe, expect, it } from "vitest";
import {
  ROW_ORDER,
  againLabel,
  askLine,
  bossWords,
  clock,
  dayTurned,
  daysWords,
  doneWords,
  failedWords,
  frozenWords,
  initialOf,
  isDaily,
  keptWords,
  lastScore,
  leftToday,
  lessonWords,
  offlineWords,
  rowOf,
  signLabel,
  signWords,
  spentWords,
  spokenOn,
  talkLabel,
  talkNow,
  todayWords,
  unheardWords,
  waitingWords,
  whoseWords,
  whenOf,
  type RowKind,
  type RowWords,
} from "./home";
import { LESSONS } from "@/content/lessons";
import { COLD_TOPICS } from "./cold-topics";
import { waitingState } from "./home-modes";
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
const readsRow = (w: RowWords, longest = 40) => {
  reads(w.title, w.line);
  expect(w.title).not.toMatch(/\.$/);
  /* two sentences keep both their stops, and one that stands alone has none */
  expect(w.line, w.line).toMatch(/\. .*\.$|^[^.]*$|^It’s safe\.$/);
  /* one line each on every phone from 360 wide, so the record is the same size whatever the row says (scripts/check-today.mjs measures it) */
  expect(w.title.length, w.title).toBeLessThanOrEqual(34);
  expect(w.line.length, w.line).toBeLessThanOrEqual(longest);
};

/** Six in the evening on the 9th of November 2026, a Monday. */
const NOW = new Date(2026, 10, 9, 18, 0);
const at = (d: number, h = 9) => new Date(2026, 10, d, h).toISOString();
const said = (id: string, over: Partial<Said> = {}): Said => ({ id, created_at: at(9), lesson_id: "lesson:the-landing:1", duration_s: 60, fillers: [], pauses: [], ...over });
const ums = (n: number, word = "um") => Array.from({ length: n }, (_, i) => ({ word, t: i * 3 + 1 }));

describe("the score at the top", () => {
  it("is what the newest one made here came to", () => {
    const rows = [{ created_at: at(3), ethos_index: 641 }, { created_at: at(1), ethos_index: 612 }, { created_at: at(5), ethos_index: 656 }];
    expect(lastScore(rows)).toBe(656);
    expect(lastScore([...rows].reverse())).toBe(656);
    /* one that had no score leaves the one before it there */
    expect(lastScore([...rows, { created_at: at(6), ethos_index: null }])).toBe(656);
    expect(lastScore([])).toBeNull();
    expect(lastScore([{ created_at: at(1), ethos_index: null }])).toBeNull();
  });
  it("is never moved by a game, the boss, Hostile Q&A or a file from elsewhere", () => {
    const best = { created_at: at(5), ethos_index: 752, lesson_id: "lesson:the-landing:1" };
    for (const lesson_id of ["game:rush:3", "game:qa:1", "game:interview:2", "boss:el-nino", "hostile-take", "upload"]) {
      expect(lastScore([best, { created_at: at(6), ethos_index: 642, lesson_id }]), lesson_id).toBe(752);
      /* with only those so far there is none there */
      expect(lastScore([{ created_at: at(6), ethos_index: 642, lesson_id }]), lesson_id).toBeNull();
    }
    /* a boss from before his topic was filed */
    expect(isDaily({ lesson_id: null, mode: "boss" })).toBe(false);
    for (const lesson_id of ["lesson:the-landing:1:t12", "topic:t4", "practice:trait-pace", "pause-1-3", "f1", null]) expect(isDaily({ lesson_id }), String(lesson_id)).toBe(true);
  });
});

describe("what is left of today", () => {
  it("is lit until they have spoken, and one recording is a minute a day however long it came to", () => {
    expect(leftToday({ spoken: 0 })).toBe("lit");
    for (const spoken of [21, 31, 58, 90]) expect(leftToday({ spoken, minutes: 1 })).toBe("done");
  });
  it("counts what two or three minutes have come to, and a thumb's two seconds are forgiven", () => {
    expect(leftToday({ spoken: 35, minutes: 3 })).toBe("lit");
    expect(leftToday({ spoken: 117, minutes: 2 })).toBe("lit");
    expect(leftToday({ spoken: 118, minutes: 2 })).toBe("done");
    expect(leftToday({ spoken: 178, minutes: 3 })).toBe("done");
  });
  it("is not done while one more would keep a run that was missed a day", () => {
    expect(leftToday({ spoken: 60, saves: 5 })).toBe("lit");
    expect(leftToday({ spoken: 200, minutes: 3, saves: 5 })).toBe("lit");
  });
  it("is a name to be put on it, for a guest the gate would stop, whatever else is so", () => {
    for (const spoken of [0, 31, 200]) for (const minutes of [1, 3]) expect(leftToday({ signs: true, spoken, minutes, saves: 5 })).toBe("sign");
  });
});

describe("what stands over the topic", () => {
  it("counts what was said today, on their own calendar, without the ones too short to score", () => {
    const rows = [said("a", { duration_s: 31.4 }), said("b", { created_at: at(8, 23), duration_s: 50 }), said("c", { duration_s: 6, scorable: false }), said("d", { created_at: at(9, 0), duration_s: 20.2 })];
    // each cut to the second, as its own page has it, and never rounded up between them
    expect(spokenOn(rows, NOW)).toBe(51);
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
    /* because every one of those two is written as something to do, and none of the others is (and so are the sixteen they came for, lib/topics.test.ts) */
    for (const t of TOPICS.filter((x) => !x.goal)) expect([t.id, /^(Explain|Pitch|Sell|Make the case for|Talk [^,]+ into) /.test(t.prompt)]).toEqual([t.id, t.shape === "explain" || t.shape === "pitch"]);
  });
  it("says how far, part of the way through two or three minutes", () => {
    expect(askLine({ shape: "story", spoken: 35, minutes: 3 })).toBe("0:35 of 3:00 so far");
    expect(askLine({ shape: "explain", spoken: 62, minutes: 2 })).toBe("1:02 of 2:00 so far");
  });
  it("and what one more is for, on the one day it is for something", () => {
    expect(askLine({ shape: "story", spoken: 62, minutes: 3, saves: 5 })).toBe("One more keeps your 5 days");
  });
  it("meets somebody who has been away, and never says how long it was", () => {
    expect(askLine({ shape: "story", back: true })).toBe("There you are. A minute about");
    expect(askLine({ shape: "explain", back: true })).toBe("There you are. A minute to");
    for (const shape of SHAPES) expect(askLine({ shape, back: true })).not.toMatch(/\d|day|week|while|miss|back/i);
  });
  it("keeps to the copy rules, whatever it says", () => {
    for (const shape of SHAPES) for (const spoken of [0, 31, 90]) for (const back of [false, true]) for (const saves of [0, 6]) reads(askLine({ shape, spoken, back, minutes: 3, saves }));
  });
  it("is said whole to somebody who cannot see it: what pressing the record does", () => {
    expect(talkLabel("The best thing you own under $50", "opinion")).toBe("Talk for a minute about: The best thing you own under $50");
    expect(talkLabel("Explain what makes a good friend", "explain")).toBe("Talk for a minute: Explain what makes a good friend");
    expect(againLabel("The best thing you own under $50", "opinion")).toBe("One more, a minute about: The best thing you own under $50");
    expect(againLabel("Explain what makes a good friend", "explain")).toBe("One more, a minute: Explain what makes a good friend");
    /* it begins with the word that is on it, for somebody who presses by voice */
    expect(signLabel()).toMatch(/^Sign up/);
  });
});

describe("where the topic was", () => {
  it("says that today is done, and which groove of their record what they said is", () => {
    expect(doneWords({ seconds: 87.4, groove: 14 })).toEqual({ title: "That’s today done", line: "Your 1:27 is groove 14 of 45." });
    expect(doneWords({ seconds: 63, groove: 45 }).line).toBe("Your 1:03 is groove 45 of 45. It’s gold now.");
    /* made and not sent yet, it is not on it, and nobody is told that it is */
    expect(doneWords(null).line).toBe("It goes on the record once it’s sent.");
    expect(doneWords({ seconds: 63, groove: 14 }, { quiet: true })).toEqual({ title: "That’s today done", line: null });
  });
  it("says what the next one takes, to a guest who has had their one, and leaves the line about their name to the page behind it", () => {
    expect(signWords()).toEqual({ title: "The next one needs an account", line: "It’s free, and it keeps your first one too." });
  });
  it("keeps to the copy rules", () => {
    for (const w of [doneWords({ seconds: 63, groove: 1 }), doneWords({ seconds: 63, groove: 45 }), doneWords(null), signWords()]) { reads(w.title, w.line!); expect(w.title).not.toMatch(/\.$/); }
  });
});

/*
 * One thing at a time takes the row. The order is ROW_ORDER, and this is every pair
 * of it: whichever two things are true at once, the one named first is the one there.
 */
describe("the one thing under the record", () => {
  it("is the first of these that is so", () => {
    expect([...ROW_ORDER]).toEqual(["unheard", "waiting", "kept", "failed", "frozen", "spent", "offline", "boss", "today", "lessons"]);
    for (const [i, first] of ROW_ORDER.entries()) {
      const rest = Object.fromEntries(ROW_ORDER.slice(i).map((k) => [k, true])) as Partial<Record<RowKind, boolean>>;
      expect(rowOf(rest)).toBe(first);
    }
    expect(rowOf({})).toBe("lessons");
    expect(rowOf({ waiting: false, boss: true, lessons: true })).toBe("boss");
  });
  it("puts what is only on this phone before anything that is only news", () => {
    for (const mine of ["unheard", "waiting", "kept"] as const) for (const news of ROW_ORDER.slice(3)) expect(rowOf({ [mine]: true, [news]: true })).toBe(mine);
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
  it("says whether it is their next or their first, and counts nothing", () => {
    expect(lessonWords(talked(0).life)).toEqual({ title: "Your first sentence", line: "Your first lesson" });
    /* whichever skill they said they notice first */
    expect(lessonWords(talked(0, { focus: "pause" }).life)).toEqual({ title: "Finish, then go quiet", line: "Your first lesson" });
    expect(lessonWords(talked(3).life)).toEqual({ title: "The closed mouth", line: "Your next lesson" });
    /* recordings from before there were lessons are for none of them */
    expect(lessonWords(lifeOf([{ id: "old", created_at: at(1), lesson_id: "topic:t2" }])).line).toBe("Your next lesson");
  });
  it("says so when all of them are done, until they next speak", () => {
    expect(lessonWords(talked(45).life)).toEqual({ title: "All 15 lessons done", line: "The next one starts them again" });
    expect(lessonWords(talked(46).life).line).toBe("Your next lesson");
  });
  it("fits its line on every one of them, and never counts what the record already shows", () => {
    for (let n = 0; n < 92; n++) {
      const words = lessonWords(talked(n).life);
      readsRow(words);
      expect(`${words.title} ${words.line}`).not.toMatch(/recording|gold|ring\b| of \d/);
    }
  });
});

describe("once they have spoken: how many ums there were", () => {
  const first = said("first", { created_at: at(1), fillers: ums(7) });
  it("says how many, by the words that were counted, and what the rest of the row opens", () => {
    expect(todayWords(said("now", { fillers: ums(7), duration_s: 87.9 }), first, true)).toEqual({ title: "7 ums today", line: "Your 1:27, word for word" });
    expect(todayWords(said("now", { fillers: ums(1) }), null, true).title).toBe("1 um today");
    expect(todayWords(said("now"), null, true)).toEqual({ title: "Not one um today", line: "Your 1:00, word for word" });
    /* a "like" among them, and they are not all ums; and nothing is named that is not in it (lib/life.ts fillerWord) */
    expect(todayWords(said("now", { fillers: [...ums(6), ...ums(1, "like")] }), first, true).title).toBe("7 ums and likes today");
    expect(todayWords(said("now", { fillers: ums(7, "like") }), first, true).title).toBe("7 likes today");
    expect(todayWords(said("now", { fillers: [...ums(3), ...ums(3, "basically"), ...ums(1, "like")] }), first, true).title).toBe("7 filler words today");
    for (const [n, word] of [[38, "like"], [138, "um"], [0, "like"]] as const) for (const alone of [true, false]) readsRow(todayWords(said("now", { fillers: ums(n, word) }), said("first", { fillers: ums(141, "like") }), alone));
  });
  it("says last time, not today, when there have been two today", () => {
    expect(todayWords(said("now", { fillers: ums(4) }), first, false).title).toBe("4 ums last time");
  });
  it("sets day 1 beside it where there are truly fewer, and never says that there are more", () => {
    expect(todayWords(said("now", { fillers: ums(4) }), first, true).line).toBe("7 on day 1");
    /* 4 in 20 seconds is more than 7 in a minute */
    for (const now of [said("now", { fillers: ums(7) }), said("now", { fillers: ums(9) }), said("now", { fillers: ums(4), duration_s: 20 }), first]) expect(todayWords(now, first, true).line).toMatch(/word for word$/);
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

describe("what the row says about anything else", () => {
  it("a recording that has not been sent: that it is one, that it is safe, and what is happening to it", () => {
    expect(waitingWords(62, "offline")).toEqual({ title: "Your 1:02 recording is safe", line: "It sends itself when you’re online" });
    expect(waitingWords(null, "send").title).toBe("Your recording is safe");
    for (const consent of [false, true]) for (const online of [false, true]) for (const sending of [false, true]) for (const failed of [false, true]) {
      readsRow(waitingWords(62, waitingState({ consent, online, sending, failed })));
    }
  });
  it("one they left: that it is a recording, until when, and what it is for", () => {
    expect(keptWords(14)).toEqual({ title: "Your 0:14 recording is still here", line: "Score it by midnight and it counts for today" });
    /* one line on a phone of today, and two on a small one, in a row that has the room for it */
    readsRow(keptWords(14), 44);
  });
  it("one nobody was heard in: that it is gone, and that today is still to do", () => {
    expect(unheardWords(14)).toEqual({ title: "I couldn’t hear your 0:14", line: "Say it again and it counts" });
    expect(unheardWords(null).title).toBe("I couldn’t hear that one");
    readsRow(unheardWords(14));
  });
  it("a day off that covered a day says what still stands, and never what was missed", () => {
    expect(frozenWords(1, 12)).toEqual({ title: "You had a day off", line: "Still 12 days" });
    expect(frozenWords(2, 12).title).toBe("You had 2 days off");
    /* a run of one is not a run */
    expect(frozenWords(1, 1).line).toBe("It’s covered");
    for (const w of [frozenWords(1, 1), frozenWords(1, 2), frozenWords(2, 1311)]) readsRow(w);
  });
  it("out of scores for today: they can talk anyway, and it says what that gets", () => {
    expect(spentWords()).toEqual({ title: "You’ve had today’s 3 scores", line: "Talk anyway, it gets stars" });
    readsRow(spentWords());
    expect(`${spentWords().title} ${spentWords().line}`).not.toMatch(/premium|upgrade|plan|number|\$/i);
  });
  it("no network, and a read that did not come: what is so, and that nothing is lost", () => {
    expect(offlineWords(true)).toEqual({ title: "You’re offline, but talk anyway", line: "It sends itself when you’re online" });
    /* without their yes to the two services it waits for them, so it is not promised */
    expect(offlineWords(false)).toEqual({ title: "You’re offline, but talk anyway", line: "It’s kept safe here" });
    expect(failedWords(true)).toEqual({ title: "Your record didn’t load", line: "It’s safe." });
    for (const w of [offlineWords(true), offlineWords(false), failedWords(true), failedWords(false)]) readsRow(w);
    /* the way to ask again is a word that is pressed, and is not said by the line as well */
    for (const online of [true, false]) expect(failedWords(online).line).not.toMatch(/try/i);
  });
  it("the week's boss, by the name of what he is about, and nobody's new manager", () => {
    expect(bossWords("El Niño")).toEqual({ title: "This week’s boss: El\u00a0Niño", line: "Read it, then say it from memory" });
    for (const t of COLD_TOPICS) { const { title, line } = bossWords(t.title); reads(title.replace(/(\w)–(\w)/, "$1 and $2"), line); expect(title.length, title).toBeLessThanOrEqual(52); }
  });
  it("and what is only news does not say that it can be pressed", () => {
    for (const w of [frozenWords(1, 12)]) expect(`${w.title} ${w.line}`).not.toMatch(/\bsee\b|\bopen\b|\btalk\b|lesson/i);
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

describe("a finger that rests on a ring", () => {
  const on = (d: Date, lesson_id: string | null, now = new Date(2026, 11, 9, 20)) => whoseWords({ created_at: d.toISOString(), lesson_id }, now);
  it("is told the day, and the skill it was for", () => {
    expect(on(new Date(2026, 11, 8, 9), "lesson:the-landing:2")).toEqual({ when: "Yesterday", what: "Pausing" });
    expect(on(new Date(2026, 11, 9, 0, 1), "lesson:the-cold-open:1:t12")).toEqual({ when: "Today", what: "Fillers" });
    /* the date never parts from its month */
    expect(on(new Date(2026, 11, 1, 23, 59), "practice:trait-pace")).toEqual({ when: "Tue 1\u00a0Dec", what: "Pace" });
    expect(on(new Date(2025, 11, 31, 9), "lesson:the-landing:1").when).toBe("31\u00a0Dec 2025");
  });
  it("and one that was for none says what it was", () => {
    for (const [id, what] of [["boss:el-nino", "The boss"], ["game:interview:3", "A game"], ["hostile-take", "Hostile Q&A"], ["topic:t2", "A topic"], [null, "A topic"], ["pause-9-9", "A topic"]] as const) expect(on(new Date(2026, 11, 3), id).what, String(id)).toBe(what);
  });
  it("in words that fit across a label", () => {
    for (let d = 0; d < 400; d++) expect(on(new Date(2025, 10, 20 + d, 12), null).when.length).toBeLessThanOrEqual(11);
  });
});
