import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ComparisonCard } from "@/components/ComparisonCard";
import { LESSONS } from "@/content/lessons";
import type { RepRow } from "./client-data";
import { DRILLS } from "./drills";
import { lastScore } from "./home";
import { hostileRecord } from "./hostile";
import {
  bestRecording,
  byMonth,
  dayWords,
  LINE_MOST,
  LOG_BARS,
  NO_TOPIC,
  lineSaid,
  lineScale,
  logCaption,
  logLine,
  logSum,
  madeFor,
  logList,
  placesFor,
  recordingName,
  recordingTopic,
  recordingTrait,
  shareOut,
  shortDay,
  sinceDayOne,
  upSaid,
} from "./log";
import { yourLine } from "./your-line";

/*
 * The Log's reads: what a recording is called and what it was about, the line of
 * it all, the best there has been, the list, its months and a day in words.
 */
/** Enough words to score (`measured`): the rows below are real takes. */
const SAID =
  "The best part of my week was a long walk by the river with my sister after work on Friday, talking about nothing much.";

function rep(over: Partial<RepRow>): RepRow {
  return {
    id: "r",
    lesson_id: "f1",
    created_at: "2026-08-19T09:00:00Z",
    duration_s: 60,
    transcript: SAID,
    wpm: 140,
    filler_count: 4,
    fillers: [],
    pauses: [],
    stars: 1,
    focus: null,
    strength: null,
    supply: null,
    ethos_index: 512,
    audio_path: null,
    dimensions: null,
    mode: "daily",
    mods: [],
    xp_multiplier: 1,
    boss_topic_id: null,
    accuracy: null,
    capture_mode: "voice",
    delivery_metrics: null,
    presence_score: null,
    delivery_moments: null,
    ...over,
  } as RepRow;
}

describe("recordingName", () => {
  it("names the lesson, or the boss, never the id", () => {
    // The boss's one name (#494 review), filed under its topic or not.
    expect(recordingName({ lesson_id: null, mode: "boss" })).toBe("Weekly boss");
    expect(recordingName({ lesson_id: "boss:great-vowel-shift", mode: "daily" })).toBe("Weekly boss");
    expect(recordingName({ lesson_id: "nope", mode: "daily" })).toBe(NO_TOPIC);
    expect(recordingName({ lesson_id: "upload", mode: "daily" })).toBe("Uploaded recording");
    expect(recordingTopic({ lesson_id: "upload", mode: "daily" })).toBe("Uploaded recording");
  });

  /* #493, the morning tour (17 Nov): the Log and the stored recording
     named a road lesson ("Punctuate with silence", lib/drills.ts) that
     the Lessons tab does not list. The road was the day's practice. */
  it("names a road lesson's take Today’s practice, never by the road's title", () => {
    expect(recordingName({ lesson_id: "f1", mode: "daily" })).toBe("Today’s practice");
    const lessonTitles = new Set(LESSONS.map((l) => l.title));
    for (const d of DRILLS) {
      const name = recordingName({ lesson_id: d.id, mode: "daily" });
      if (!lessonTitles.has(d.title)) expect(name).not.toBe(d.title);
      expect(name).toBe("Today’s practice");
    }
  });
});

describe("recordingName, every stored shape", () => {
  it("names a lesson practice, a path item and a game by title", () => {
    expect(recordingName({ lesson_id: "lesson:the-landing:2", mode: "daily" })).toBe("Finish, then go quiet");
    expect(recordingName({ lesson_id: "pause-1-1", mode: "daily" })).not.toBe(NO_TOPIC);
    expect(recordingName({ lesson_id: "game:qa:x", mode: "daily" })).toBe("Interrupted");
  });

  /* The games plan, item 15 and map 2.4: Hostile's take was "Recording",
     and a game round names the rung it was played at. */
  it("names Hostile Q&A's take, and a measured round's level", () => {
    expect(recordingName({ lesson_id: "hostile-take", mode: "daily" })).toBe("Hostile Q&A");
    const level = (game: string, n: unknown) => ({ game, level: n });
    expect(recordingName({ lesson_id: "game:qa:qa2", mode: "daily", round: level("qa", 2) })).toBe("Interrupted, level 2");
    expect(recordingName({ lesson_id: "game:rush:ru1", mode: "daily", round: level("rush", 1) })).toBe("Speed rush, level 1");
    expect(recordingName({ lesson_id: "game:interview:iv3", mode: "daily", round: level("interview", 3) })).toBe("Interview, level 3");
    // Before 0026 there is no round, so no level to name.
    expect(recordingName({ lesson_id: "game:qa:qa2", mode: "daily", round: null })).toBe("Interrupted");
    // A round of another game, or a level out of range, names none.
    expect(recordingName({ lesson_id: "game:qa:qa2", mode: "daily", round: level("rush", 2) })).toBe("Interrupted");
    expect(recordingName({ lesson_id: "game:qa:qa2", mode: "daily", round: level("qa", 7) })).toBe("Interrupted");
  });
});

/* Regression review, edges F6: Today's own take (`topic:<id>`) and a
   trait's walk (`practice:trait-<id>`) read "Recording" among named lessons. */
describe("recordingName, Today's take and a trait's walk", () => {
  it("names Today's take by its card and a walk by its trait", () => {
    expect(recordingName({ lesson_id: "topic:t4", mode: "daily" })).toBe("Today’s practice");
    expect(recordingName({ lesson_id: "practice:trait-pause", mode: "daily" })).toBe("Pausing");
    expect(recordingName({ lesson_id: "practice:trait-range", mode: "daily" })).toBe("Variety");
    // One that was filed under nothing we can name was still somebody talking: "Recording" is the name of all of them.
    expect(recordingName({ lesson_id: "topic:nope", mode: "daily" })).toBe(NO_TOPIC);
    expect(recordingName({ lesson_id: "practice:trait-nope", mode: "daily" })).toBe(NO_TOPIC);
  });

  it("gives a trait's walk its trait's tone, and Today's take none", () => {
    expect(recordingTrait({ lesson_id: "practice:trait-pause" })).toBe("pause");
    expect(recordingTrait({ lesson_id: "practice:trait-nope" })).toBeNull();
    expect(recordingTrait({ lesson_id: "topic:t4" })).toBeNull();
  });
});

/* Regression review, edges F5: a take too short to score is stored with
   no fillers, 73 wpm and no pauses, and Day 1 vs now read it as "now". */
describe("sinceDayOne", () => {
  it("reads the first and the latest recordings that measured something", () => {
    const first = rep({ id: "a", filler_count: 9, wpm: 128 });
    const scored = rep({ id: "b", filler_count: 3, wpm: 141 });
    const unscored = rep({ id: "c", transcript: "um so yeah", filler_count: 0, wpm: 73, ethos_index: null });
    const ends = sinceDayOne([first, scored, unscored])!;
    expect(ends.first.id).toBe("a");
    expect(ends.last.id).toBe("b");
    // A meter-capped take is measured but carries no Index: it is still "now".
    const capped = rep({ id: "d", ethos_index: null });
    expect(sinceDayOne([first, scored, capped])!.last.id).toBe("d");
    expect(sinceDayOne([first, unscored])).toBeNull();
  });

  it("keeps the progress moment's card on the last measured recording", () => {
    const reps = [
      rep({ id: "a", filler_count: 9, wpm: 128, duration_s: 60, created_at: "2026-10-10T09:00:00Z" }),
      rep({ id: "b", filler_count: 3, wpm: 141, duration_s: 60, created_at: "2026-11-05T09:00:00Z" }),
      rep({ id: "c", transcript: "um so yeah", filler_count: 0, wpm: 73, duration_s: 4.1, ethos_index: null, created_at: "2026-11-06T09:00:00Z" }),
    ];
    const html = renderToStaticMarkup(createElement(ComparisonCard, { reps }));
    // The claim's two days (#526), by the calendar and not by a count of recordings.
    expect(html).toMatch(/Day 1 to day 27/);
    expect(html).toContain(">3.0<");
    expect(html).not.toContain(">0.0<");
    expect(html).toContain(">141<");
    expect(html).not.toContain(">73<");
    expect(html).toContain(", 3 recordings<");
  });
});

/*
 * The log's rows wear their trait's tone (the colour pass), so the
 * mapping has to say the same trait the lesson or the path item says,
 * and say nothing for a recording that practised no one trait.
 */
describe("recordingTrait", () => {
  it("reads the trait from a lesson, a path item or a road unit", () => {
    expect(recordingTrait({ lesson_id: "lesson:the-cold-open:1" })).toBe("fillers");
    expect(recordingTrait({ lesson_id: "lesson:change-gear:3" })).toBe("pace");
    expect(recordingTrait({ lesson_id: "range-2-4" })).toBe("range");
    expect(recordingTrait({ lesson_id: "h1" })).toBe("pause");
    expect(recordingTrait({ lesson_id: "f2" })).toBe("fillers");
    expect(recordingTrait({ lesson_id: "p3" })).toBe("pace");
  });

  it("is null where no single trait was practised", () => {
    expect(recordingTrait({ lesson_id: null })).toBeNull();
    expect(recordingTrait({ lesson_id: "s1" })).toBeNull();
    expect(recordingTrait({ lesson_id: "boss:jevons" })).toBeNull();
    expect(recordingTrait({ lesson_id: "game:qa:x" })).toBeNull();
    expect(recordingTrait({ lesson_id: "lesson:nope:1" })).toBeNull();
  });
});


/*
 * #506: a row is titled by what was talked about, and a tap lands on a
 * page that names the same thing. Read from the stored id alone.
 */
describe("recordingTopic", () => {
  it("names a lesson practice by the topic its pool was shown (#492)", () => {
    // Pause between sentences: t6, t12, t4.
    expect(recordingTopic({ lesson_id: "lesson:inside-or-after:3", mode: "daily" })).toBe("Whether being busy is a choice");
    expect(recordingTopic({ lesson_id: "lesson:inside-or-after:1", mode: "daily" }, "work")).toBe(
      "A time you were completely wrong in public"
    );
    // The closed mouth's third (t10) needs a job: school gets its stand-in,
    // a grown-up the topic itself, and no pool means school.
    expect(recordingTopic({ lesson_id: "lesson:closed-mouth:3", mode: "daily" }, "school")).toBe("A deadline you only just made");
    expect(recordingTopic({ lesson_id: "lesson:closed-mouth:3", mode: "daily" }, "work")).toBe("The worst job you've ever done");
    expect(recordingTopic({ lesson_id: "lesson:closed-mouth:3", mode: "daily" })).toBe("A deadline you only just made");
  });

  it("names Today’s practice, a road lesson, the boss and a game by their topic", () => {
    expect(recordingTopic({ lesson_id: "topic:t4", mode: "daily" })).toBe("Whether being busy is a choice");
    /* a lesson's practice on a topic they swapped to is titled by what they talked about, and is still that lesson */
    expect(recordingTopic({ lesson_id: "lesson:the-landing:2:t4", mode: "daily" })).toBe("Whether being busy is a choice");
    expect(recordingName({ lesson_id: "lesson:the-landing:2:t4", mode: "daily" })).toBe(recordingName({ lesson_id: "lesson:the-landing:2", mode: "daily" }));
    expect(recordingTrait({ lesson_id: "lesson:the-landing:2:t4" })).toBe("pause");
    // A road lesson's prompt says the topic, then how: the first sentence, no full stop.
    expect(recordingTopic({ lesson_id: "h4", mode: "daily" })).toBe("Argue that one everyday habit is underrated");
    expect(recordingTopic({ lesson_id: "f1", mode: "daily" })).toBe("Introduce yourself and what you're building");
    expect(recordingTopic({ lesson_id: "t2", mode: "daily" })).toBe("What should more people be doing?");
    // The two that open on how to speak name their topic outright.
    expect(recordingTopic({ lesson_id: "h3", mode: "daily" })).toBe("A rule you live by");
    expect(recordingTopic({ lesson_id: "t3", mode: "daily" })).toBe("The last object you touched");
    expect(recordingTopic({ lesson_id: "boss:great-vowel-shift", mode: "boss" })).toBe("The Great Vowel Shift");
    expect(recordingTopic({ lesson_id: "game:qa:qa2", mode: "daily" })).toBe("Would you rather be respected or liked?");
  });

  it("names Hostile Q&A by its claim, from the stored verdict", () => {
    const verdict = {
      held: { score: 72, citedMoment: "kept the claim", improve: "Name the cost." },
      answered: { score: 64, citedMoment: "answered it", improve: "Shorter." },
      composed: { score: 70, citedMoment: "steady", improve: "Slow down." },
      coachLine: "You held it.",
    };
    const round = hostileRecord("zoos", verdict, []);
    expect(recordingTopic({ lesson_id: "hostile-take", mode: "daily", round })).toBe("Zoos should exist");
    expect(recordingTopic({ lesson_id: "hostile-take", mode: "daily", round: null })).toBe("Hostile Q&A");
  });

  it("falls back to the recording's name, never an empty or raw id", () => {
    expect(recordingTopic({ lesson_id: "practice:trait-pause", mode: "daily" })).toBe("Pausing");
    expect(recordingTopic({ lesson_id: "lesson:nope:1", mode: "daily" })).toBe(NO_TOPIC);
    expect(recordingTopic({ lesson_id: "topic:nope", mode: "daily" })).toBe(NO_TOPIC);
    expect(recordingTopic({ lesson_id: "game:qa:nope", mode: "daily" })).toBe("Interrupted");
    expect(recordingTopic({ lesson_id: null, mode: "boss" })).toBe("Weekly boss");
  });

  it("gives every road lesson a topic with no full stop and no instruction's opening", () => {
    for (const id of ["f1", "f2", "f3", "f4", "p1", "p2", "p3", "p4", "h1", "h2", "h3", "h4", "s1", "s2", "s3", "s4", "s5", "c1", "c2", "c3", "c4", "c5", "t1", "t2", "t3", "t4", "t5"]) {
      const t = recordingTopic({ lesson_id: id, mode: "daily" });
      expect(t, id).not.toBe(recordingName({ lesson_id: id, mode: "daily" }));
      expect(t, id).not.toMatch(/\.$/);
      expect(t, id).not.toMatch(/^(No think time|Hold one full second)/);
      expect(t.length, id).toBeGreaterThan(8);
    }
  });
});

/*
 * The line of it all: every bar is a recording, as tall as its score, so a climb is seen
 * to climb and any of them can be opened. The page has it in one ink, and needs to know two of
 * them: the best, which is gold, and the one the number over it is about.
 */
describe("logLine", () => {
  const rows = (n: readonly (number | null)[], lesson: (i: number) => string | null = () => null) => n.map((ethos_index, i) => ({ id: `r${i}`, created_at: new Date(Date.UTC(2026, 10, 1 + i)).toISOString(), lesson_id: lesson(i), ethos_index }));
  const tall = (n: readonly number[]) => logLine(rows(n))!.bars.map((b) => b.h);
  /* The look loop's person, oldest first: 611 to 662, their best 690. */
  const WEEKS = [611, 627, 643, 644, 660, 631, 632, 648, 664, 665, 636, 652, 653, 669, 685, 641, 657, 673, 674, 690, 661, 662];

  it("is nothing until something has a number", () => {
    expect(logLine([])).toBeNull();
    expect(logLine(rows([null, null]))).toBeNull();
  });

  it("is one bar as tall as the line for one recording, and no best to beat", () => {
    const one = logLine(rows([604]))!;
    expect(one).toMatchObject({ first: 604, last: 604, top: null, best: null, now: 0, of: 1, places: 7 });
    expect(one.bars).toMatchObject([{ r: { id: "r0" }, n: 604, h: 1 }]);
  });

  it("has seven places at first, then always one more than they have filled, and never more than a record holds", () => {
    expect([1, 3, 6, 7, 12, 44, 45, 372].map((n) => logLine(rows(Array.from({ length: n }, (_, i) => 600 + (i % 9))))!.places)).toEqual([7, 7, 7, 8, 13, 45, 45, 45]);
    expect(placesFor(0)).toBe(7);
    expect(LINE_MOST).toBe(45);
  });

  it("says the scores at its two ends, and which is the best, as tall as the line", () => {
    const line = logLine(rows(WEEKS))!;
    expect(line).toMatchObject({ first: 611, last: 662, top: 690, of: 22, now: 21, best: 19 });
    expect(line.bars).toHaveLength(22);
    expect(line.bars[19]).toMatchObject({ n: 690, h: 1 });
  });

  /* Today says "658, last score" and opens this page: it has to be the same one. */
  it("is at their last score as Today has it: a topic's or a lesson's, and not what they have played since", () => {
    const ids = ["lesson:the-cold-open:1", "topic:t4", "lesson:the-landing:2", "boss:crispr", "game:rush:ru1", "hostile-take"];
    const all = rows([600, 610, 658, 651, 640, 700], (i) => ids[i]);
    expect(logLine(all)).toMatchObject({ now: 2, last: 658, best: 5, top: 700, of: 6 });
    expect(logLine(all)!.last).toBe(lastScore(all));
    /* with nothing but games there is only what they came to */
    expect(logLine(rows([651, 640], (i) => ids[3 + i]))).toMatchObject({ now: 1, last: 640 });
    /* and it has a bar of its own in the longest line there is */
    const year = rows(Array.from({ length: 300 }, (_, i) => (i === 290 ? 611 : 700 + (i % 7))), (i) => (i > 290 ? "boss:crispr" : "topic:t4"));
    const line = logLine(year)!;
    expect(line.bars[line.now]).toMatchObject({ r: { id: "r290" }, n: 611 });
    expect(line.last).toBe(611);
  });

  it("stands a taller bar on a higher number and the same bar on the same one, whatever is between", () => {
    const h = tall(WEEKS);
    for (const [i, a] of WEEKS.entries()) for (const [j, b] of WEEKS.entries()) expect(Math.sign(h[i] - h[j])).toBe(Math.sign(a - b));
    const two = tall([640, 655, 640]);
    expect(two[0]).toBe(two[2]);
  });

  it("stands the lowest a third as tall as the best, and a few points apart nearly level", () => {
    expect(Math.min(...tall([548, 700, 868]))).toBeCloseTo(1 / 3);
    expect(Math.min(...tall([0, 1000]))).toBeCloseTo(1 / 3);
    const flat = tall([650, 653, 651]);
    expect(Math.max(...flat) - Math.min(...flat)).toBeLessThan(0.03);
    /* thirty five points down is a slope and not a cliff */
    expect(Math.min(...tall([690, 684, 677, 681, 669, 662, 655]))).toBeGreaterThan(0.7);
    /* and a month's climb is seen */
    expect(tall([611, 662, 690])[0]).toBeLessThan(0.5);
  });

  /* It kept the newest forty eight: a year from 548 to 846 was a flat wall under "up 298 since your first". */
  it("is the whole way from day 1 however many there are, and every bar of it is still a recording", () => {
    const year = Array.from({ length: 372 }, (_, i) => Math.round(548 + 298 * (i / 371)));
    const line = logLine(rows(year))!;
    expect(line.bars).toHaveLength(LINE_MOST);
    expect(line).toMatchObject({ first: 548, last: 846, of: 372 });
    expect([line.bars[0].r.id, line.bars[LINE_MOST - 1].r.id]).toEqual(["r0", "r371"]);
    for (const [i, b] of line.bars.entries()) {
      expect(b.n).toBe(year[Number(b.r.id.slice(1))]);
      if (i) expect(Number(b.r.id.slice(1))).toBeGreaterThan(Number(line.bars[i - 1].r.id.slice(1)));
    }
  });

  it("stands the middle one of a few for all of them, and the best always for itself", () => {
    const n = Array.from({ length: 200 }, (_, i) => (i === 70 ? 900 : i % 5 === 2 ? 700 : 600));
    const line = logLine(rows(n))!;
    expect(line.bars[line.best!]).toMatchObject({ r: { id: "r70" }, n: 900, h: 1 });
    /* one good day in five is not what the week was */
    expect(line.bars.filter((b) => b.n === 700).length).toBeLessThan(4);
    /* one that is day 1's, or the newest, is at that end */
    expect(logLine(rows([900, ...Array(60).fill(600)]))).toMatchObject({ best: 0, now: LINE_MOST - 1 });
    expect(logLine(rows([...Array(60).fill(600), 900]))).toMatchObject({ best: LINE_MOST - 1, now: LINE_MOST - 1, last: 900 });
  });

  it("shares every one of them out once, in order, and as evenly as it can", () => {
    for (const many of [1, 47, 48, 49, 95, 372, 1000]) {
      const all = Array.from({ length: many }, (_, i) => i);
      const out = shareOut(all);
      expect(out.flat()).toEqual(all);
      expect(out).toHaveLength(Math.min(many, LOG_BARS));
      expect([out[0].length, out[out.length - 1].length]).toEqual([1, 1]);
      const between = out.slice(1, -1).map((p) => p.length);
      if (between.length) expect(Math.max(...between) - Math.min(...between)).toBeLessThanOrEqual(1);
    }
  });

  it("says in words what a bar is", () => {
    const said = (n: number[]) => lineSaid(logLine(rows(n))!);
    expect(said([604])).toBe("One bar, for your first score");
    expect(said([611, 690, 662])).toBe("A bar for each of your 3 scores, from 611 to 662. The best is 690");
    expect(said(Array.from({ length: 372 }, (_, i) => 500 + i))).toBe("372 scores in 45 bars, day 1 to now, from 500 to 871. The best is 871");
  });
});

/*
 * What stands under the score: what it is, and the one thing there is to say about it. How far they have come is a
 * figure of its own, across from the score, and their best is held in a pane under the line: so neither is a sentence
 * here, and nothing on the page is said twice (31 Dec, #989: "Your best is 690" stood over a pane that said 690, your best).
 */
describe("logCaption", () => {
  const says = (n: number[]) => logCaption(logLine(n.map((ethos_index, i) => ({ id: `r${i}`, created_at: new Date(Date.UTC(2026, 10, 1 + i)).toISOString(), lesson_id: null, ethos_index })))!);
  it("says what it is, and how far up they are as a figure, which is the one thing that is green", () => {
    expect(says([611, 690, 662])).toEqual({ is: "your last score, out of 1000", news: null, up: 51 });
    expect(upSaid(51)).toBe("up 51 since day\u00a01");
    /* not where they are nearer day 1 than their best, not where they are level with it, and never for a first score */
    for (const n of [[690, 684, 655], [611, 858, 662], [640, 610, 640], [640, 655, 640], [604]]) expect(says(n).up, String(n)).toBeUndefined();
  });
  it("says in gold that the last one is their best, and how far up that is beside it", () => {
    expect(says([611, 640, 690])).toEqual({ is: "your last score, out of 1000", news: "Your best", gold: true, up: 79 });
    expect(says([640, 610, 640])).toEqual({ is: "your last score, out of 1000", news: "That’s your best", gold: true });
    expect(says([611, 690, 662]).gold).toBeUndefined();
    /* the most a score can be has four places, and no room beside it for another figure: there it is said in the sentence */
    expect(says([611, 640, 1000])).toEqual({ is: "your last score, out of 1000", news: "Your best, up 389 since day\u00a01", gold: true });
  });
  it("leaves their best to its pane where they are not up, and never says that they are down", () => {
    /* what stands there is the day of this score and what it was for, which the page knows (components/log/LogTop.tsx) */
    for (const n of [[690, 684, 655], [640, 655, 640], [611, 858, 662], [600, 640, 610]]) expect(says(n), String(n)).toEqual({ is: "your last score, out of 1000", news: null });
    for (const n of [[690, 655], [640, 640], [500, 900, 499], [500, 900, 510]]) expect(`${says(n).news} ${says(n).up ?? ""}`).not.toMatch(/down|under|fell|-\d|−/);
  });
  it("gives a first one something to beat", () => {
    expect(says([604])).toEqual({ is: "your first score, out of 1000", news: "This is the one to beat" });
  });
});

/*
 * What the line is read against (31 Dec, #989): it had no scale, so a run of 611 to 690 was a flat grey comb.
 * Round scores somebody would count in, their usual score, and nothing that stands on anything else.
 */
describe("lineScale", () => {
  const bars = (n: readonly number[]) => logLine(n.map((ethos_index, i) => ({ id: `r${i}`, created_at: new Date(Date.UTC(2026, 10, 1 + i)).toISOString(), lesson_id: null, ethos_index })))!.bars;
  /* The look loop's person: 611 to 662, their best 690, their usual 662. */
  const WEEKS = [611, 627, 643, 644, 660, 631, 632, 648, 664, 665, 636, 652, 653, 669, 685, 641, 657, 673, 674, 690, 661, 662];

  it("has three rules at the most, on round scores, each as high as a bar with that score would stand", () => {
    const { lines } = lineScale(bars(WEEKS));
    expect(lines.map((l) => l.v)).toEqual([600, 650, 700]);
    /* a bar is a third as tall at a hundred under their best, and the rules go by the same reckoning */
    const tall = new Map(bars(WEEKS).map((b) => [b.n, b.h]));
    expect(lines[1].at).toBeGreaterThan(tall.get(648)!);
    expect(lines[1].at).toBeLessThan(tall.get(652)!);
    expect(lineScale(bars([590, 690])).lines.find((l) => l.v === 590 + 10)!.at).toBeCloseTo(1 / 3 + (2 / 3) * 0.1);
    for (const n of [[604], [611, 690, 662], WEEKS, [548, 700, 868], [0, 1000], [990, 1000], [12, 40], Array.from({ length: 372 }, (_, i) => Math.round(548 + 298 * (i / 371)))]) {
      const got = lineScale(bars(n)).lines;
      expect(got.length, String(n.slice(0, 4))).toBeGreaterThanOrEqual(2);
      expect(got.length).toBeLessThanOrEqual(3);
      for (const l of got) {
        expect(l.v % 10).toBe(0);
        expect(l.v).toBeGreaterThanOrEqual(0);
        expect(l.v).toBeLessThanOrEqual(1000);
        /* clear of the floor, and no further over their best than there is room over the line */
        expect(l.at).toBeGreaterThanOrEqual(0.14);
        expect(l.at).toBeLessThanOrEqual(1.1);
      }
      /* evenly, so it reads as a scale */
      if (got.length === 3) expect(got[2].v - got[1].v).toBe(got[1].v - got[0].v);
    }
  });

  it("draws their usual score where a bar with it would end, and no rule so near it that the two figures touch", () => {
    const usual = yourLine(WEEKS.map((ethos_index, i) => ({ ethos_index, created_at: new Date(Date.UTC(2026, 10, 1 + i)).toISOString() })));
    expect(usual).toBe(662);
    const scale = lineScale(bars(WEEKS), usual);
    expect(scale.usual).toEqual({ v: 662, at: bars(WEEKS).find((b) => b.n === 662)!.h });
    /* 650 is twelve under it */
    expect(scale.lines.map((l) => l.v)).toEqual([600, 700]);
    for (const l of scale.lines) expect(Math.abs(l.at - scale.usual!.at)).toBeGreaterThanOrEqual(0.1);
  });

  it("has no usual to draw for one score, and nothing at all for none", () => {
    expect(lineScale(bars([604]), 604).usual).toBeNull();
    expect(lineScale(bars([604, 640]), 622).usual?.v).toBe(622);
    expect(lineScale(bars(WEEKS)).usual).toBeNull();
    expect(lineScale([], 600)).toEqual({ lines: [], usual: null });
  });
});

/*
 * The numbers under the line. They were worked out from the free plan's seven days while the line over them
 * was all of it, so the page said "Up 51 since day 1" and "+5 since day 1" at once. Now both are every recording.
 * And the middle one was an average, which COPY-RULES.md never says of a score, 230px under their usual score's own
 * figure: two middle numbers under two names. It is day 1's now, which is what "since day 1" is counted from.
 */
describe("logSum", () => {
  /* a Thursday */
  const now = new Date(2026, 11, 31, 9);
  const day = (ago: number, ethos_index: number | null, over: { scorable?: boolean; lesson_id?: string } = {}) => ({ id: `d${ago}`, created_at: new Date(2026, 11, 31 - ago, 18).toISOString(), ethos_index, ...over });
  /* as the panes say them (components/log/LogSides.tsx): "690 best score", "620 old best", "611 first score, day 1", and a first score made on a later day with its date and not "day 1" */
  const held = (rows: ReturnType<typeof day>[]) => { const sum = logSum(rows, now)!; return [sum.best && `${sum.best.score} ${sum.best.old ? "old best" : "best score"}`, sum.first && `${sum.first.score} first score${sum.first.dayOne ? ", day 1" : ""}`]; };

  it("is their best score and its day, day 1's score and its day, and this week's recordings", () => {
    const rows = [day(26, 611), day(6, 657), day(5, 673), day(4, 674), day(3, 690), day(2, 661), day(1, 662)];
    expect(logSum(rows, now)).toEqual({ best: { score: 690, at: rows[4].created_at, old: false }, first: { score: 611, at: rows[0].created_at, dayOne: true }, made: { n: 3, when: "this week" } });
    /* the same best the line has in gold, and the same first score "since day 1" is counted from */
    const line = logLine(rows.map((r) => ({ ...r, lesson_id: null })))!;
    expect(logSum(rows, now)!.best!.score).toBe(line.top);
    expect(logSum(rows, now)!.first!.score).toBe(line.first);
  });

  /* The lead's rule: no number is on the page twice. Over the month that is the score over the line and these. */
  it("never holds the number that is over the line again, nor one of its own twice", () => {
    /* their best is day 1's: one pane says it, in gold */
    expect(held([day(6, 690), day(5, 684), day(1, 655)])).toEqual(["690 best score", null]);
    /* level with day 1: that figure is over the line already */
    expect(held([day(2, 640), day(1, 655), day(0, 640)])).toEqual(["655 best score", null]);
    /* the last one is their best: the gold pane has the best before it, and day 1's is day 1's */
    expect(held([day(4, 604), day(3, 620), day(2, 598), day(0, 631)])).toEqual(["620 old best", "604 first score, day 1"]);
    /* and where the best before it was day 1's, it is said once, as day 1's */
    expect(held([day(4, 604), day(3, 598), day(0, 631)])).toEqual([null, "604 first score, day 1"]);
    /* they have reached their best a second time: the score over the line is that figure */
    expect(held([day(5, 611), day(3, 690), day(0, 690)])).toEqual([null, "611 first score, day 1"]);
    expect(held([day(1, 640), day(0, 640)])).toEqual([null, null]);
    for (const rows of [[day(6, 690), day(5, 684), day(1, 655)], [day(4, 604), day(3, 598), day(0, 631)], [day(5, 611), day(3, 690), day(0, 690)], [day(26, 611), day(3, 690), day(1, 662)]]) {
      const sum = logSum(rows, now)!, over = logLine(rows.map((r) => ({ ...r, lesson_id: null })))!.last;
      const figures = [over, sum.best?.score, sum.first?.score].filter((n) => n !== undefined);
      expect(new Set(figures).size, JSON.stringify(figures)).toBe(figures.length);
    }
  });

  it("holds what is over the line against the score on Today, not against a game played since", () => {
    /* a good morning and a game after it: the line's score is the morning's (lib/log.ts `logLine`), so that is the one a pane must not repeat */
    const rows = [day(5, 600), day(1, 640), day(0, 700, { lesson_id: "game:rush:ru1" })];
    expect(logLine(rows.map((r) => ({ lesson_id: null, ...r })))!.last).toBe(640);
    expect(held(rows)).toEqual(["700 best score", "600 first score, day 1"]);
  });

  it("calls a first score that was not made on the day of their first recording what it is", () => {
    /* day 1 had stars and no score (it was past the day's scores): the first score is two days later */
    expect(held([day(9, null), day(7, 611), day(3, 690), day(1, 662)])).toEqual(["690 best score", "611 first score"]);
    /* one too short to score is not their first recording: it is on no record */
    expect(held([day(9, null, { scorable: false }), day(7, 611), day(3, 690), day(1, 662)])).toEqual(["690 best score", "611 first score, day 1"]);
  });

  it("begins the week on Monday, as the month under it does, and counts what is on the record", () => {
    /* Monday the 28th is three days ago; Sunday the 27th is last week's */
    expect(logSum([day(4, 600), day(3, 610)], now)!.made).toEqual({ n: 1, when: "this week" });
    expect(logSum([day(4, 600), day(3, 610), day(0, null), day(0, null, { scorable: false })], now)).toMatchObject({ made: { n: 2, when: "this week" } });
  });

  /* "0 this week" on a Monday morning was a jab, and a nought is never said */
  it("says this month's, this year's or all of them in a week with none yet, and never a nought", () => {
    const rows = [day(400, 590), day(40, 600), day(20, 610), day(10, 620)];
    /* Thursday 31 December: nothing since Monday the 28th, two in December */
    expect(logSum(rows, now)!.made).toEqual({ n: 2, when: "this month" });
    /* Monday 4 January, at seven: nothing this week, this month or this year yet */
    expect(logSum(rows, new Date(2027, 0, 4, 7))!.made).toEqual({ n: 4, when: "so far" });
    /* in February, what there is of this year */
    expect(logSum([...rows, day(-10, 630)], new Date(2027, 1, 10, 7))!.made).toEqual({ n: 1, when: "this year" });
    for (const at of [now, new Date(2027, 0, 4, 7), new Date(2030, 5, 1)]) expect(logSum(rows, at)!.made.n).toBeGreaterThan(0);
  });

  it("is nothing under two scores: a best of one is only the number", () => {
    expect(logSum([], now)).toBeNull();
    expect(logSum([day(1, 640)], now)).toBeNull();
    expect(logSum([day(2, 640), day(1, null)], now)).toBeNull();
  });
});

describe("shortDay", () => {
  it("is the day and the month, and the year once it is so far back that it could be another one's", () => {
    const now = new Date(2026, 11, 31, 9);
    expect(shortDay(new Date(2026, 11, 5, 18).toISOString(), now)).toMatch(/^(5 Dec|Dec 5)$/);
    expect(shortDay(new Date(2025, 11, 5, 18).toISOString(), now)).toMatch(/2025/);
    /* the day after, "31 Dec" is yesterday and nobody would read it as another: it says no year, and nor does November (31 Dec, the last review) */
    const next = new Date(2027, 0, 1, 9);
    for (const [m, d] of [[11, 31], [10, 2], [2, 20]]) expect(shortDay(new Date(2026, m, d, 18).toISOString(), next)).not.toMatch(/20\d\d/);
    expect(shortDay(new Date(2026, 1, 20, 18).toISOString(), next)).toMatch(/2026/);
  });
});

/* What a bar says once it is pressed: the judges could not tell what its colour meant, so it has none, and says it. */
describe("madeFor", () => {
  it("is the skill, the game, or that it was a topic, as it is said after a day", () => {
    const says = (lesson_id: string | null, mode = "daily") => madeFor({ lesson_id, mode });
    expect(["lesson:the-landing:2", "lesson:the-cold-open:1", "practice:trait-pace", "topic:t4", null].map((id) => says(id))).toEqual(["Pausing", "Fillers", "Pace", "a topic", "a topic"]);
    expect([says("boss:crispr", "boss"), says("game:rush:ru1"), says("game:qa:qa2"), says("hostile-take"), says("upload")]).toEqual(["the boss", "Speed rush", "Interrupted", "Hostile Q&A", "an upload"]);
  });
});

/* The one to beat. */
describe("bestRecording", () => {
  const at = (d: number, ethos_index: number | null) => ({ created_at: `2026-11-${String(d).padStart(2, "0")}T09:00:00Z`, ethos_index });

  it("is the highest Ethos over every recording, the first to reach it", () => {
    expect(bestRecording([at(1, 611), at(2, 690), at(3, 662)])?.created_at).toBe(at(2, 0).created_at);
    expect(bestRecording([at(1, 690), at(2, null), at(3, 690)])?.created_at).toBe(at(1, 0).created_at);
  });

  it("is none under two scored recordings", () => {
    expect(bestRecording([at(1, 604)])).toBeNull();
    expect(bestRecording([at(1, 604), at(2, null)])).toBeNull();
    expect(bestRecording([])).toBeNull();
  });
});

describe("logList", () => {
  const at = (n: number) => new Date(Date.UTC(2026, 8, 1) + n * 86_400_000).toISOString();
  /* A hundred recordings, a day apart, oldest first, as the spine reads them. */
  const spine = Array.from({ length: 100 }, (_, i) => ({ id: `r${i}`, created_at: at(i), lesson_id: "f1", ethos_index: 600 + i }));
  /* The newest 90 whole reads, each with something the spine does not hold. */
  const whole = spine.slice(10).map((r) => ({ ...r, round: { game: "qa", level: 2 } }));

  it("lists every recording, past the newest 90 whole reads (#506 review)", () => {
    const { rows, hidden } = logList(spine, whole);
    expect(rows).toHaveLength(100);
    expect(hidden).toBe(0);
    expect(rows[0].id).toBe("r99");
    expect(rows[rows.length - 1].id).toBe("r0");
    // Every row is a door: one id each, none twice.
    expect(new Set(rows.map((r) => r.id)).size).toBe(100);
  });

  it("draws a recording from its whole read where the newest 90 hold it", () => {
    const { rows } = logList<{ id: string; created_at: string; round?: unknown }>(spine, whole);
    expect(rows.find((r) => r.id === "r50")?.round).toEqual({ game: "qa", level: 2 });
    expect(rows.find((r) => r.id === "r5")?.round).toBeUndefined();
  });

  it("holds back what the cutoff holds back, all but day one, and counts it", () => {
    const { rows, hidden } = logList(spine, whole, new Date(at(93)).getTime());
    expect(rows.map((r) => r.id)).toEqual(["r99", "r98", "r97", "r96", "r95", "r94", "r93"]);
    expect(hidden).toBe(92);
  });

  it("lists the whole reads when no spine has landed", () => {
    expect(logList([], whole.slice(-3)).rows.map((r) => r.id)).toEqual(["r99", "r98", "r97"]);
    expect(logList([], []).rows).toEqual([]);
  });

  /* "In three months you can play day one back" is said to everybody, before
     anybody has a plan (app/welcome). It is true here or nowhere. */
  it("never holds day one back, and does not count it among the ones it does", () => {
    const { rows, hidden, first, back, dayOne } = logList(spine, whole, new Date(at(93)).getTime());
    expect(dayOne).toBe("r0");
    expect(first?.id).toBe("r0");
    expect(rows.some((r) => r.id === "r0")).toBe(false);
    expect(hidden).toBe(92);
    expect(back).toBe(at(1));
    /* inside the days, or with nothing held back, it is in the list like any other */
    expect(logList(spine, whole)).toMatchObject({ first: null, hidden: 0, back: null, dayOne: "r0" });
    expect(logList(spine.slice(0, 3), [], new Date(at(1)).getTime())).toMatchObject({ hidden: 0, first: { id: "r0" }, back: null });
  });

  /* Somebody back after two weeks had "13 older recordings, Premium" where the last thing they said should have been. */
  it("never holds the newest back either, so the number at the top can always be opened", () => {
    const { rows, hidden, first, back } = logList(spine, whole, new Date(at(500)).getTime());
    expect(rows.map((r) => r.id)).toEqual(["r99"]);
    expect(first?.id).toBe("r0");
    expect(hidden).toBe(98);
    expect(back).toBe(at(1));
    /* the newest with something in it: one too short to count does not take its place */
    const tried = [...spine.slice(0, 20).map((r) => ({ ...r, scorable: true })), { ...spine[20], scorable: false }];
    expect(logList(tried, [], new Date(at(20)).getTime()).rows.map((r) => r.id)).toEqual(["r20", "r19"]);
    /* with only the one it is day one's, and it is in the list as any other is */
    expect(logList(spine.slice(0, 1), [], new Date(at(500)).getTime())).toMatchObject({ rows: [{ id: "r0" }], first: null, hidden: 0 });
  });

  it("lists one too short to score like any other, and day one is the first with something in it", () => {
    const some = spine.slice(0, 4).map((r, i) => ({ ...r, scorable: i !== 0 && i !== 2 }));
    expect(logList(some, []).dayOne).toBe("r1");
    expect(logList(some, []).rows).toHaveLength(4);
    expect(logList(some.map((r) => ({ ...r, scorable: false })), [])).toMatchObject({ dayOne: null, first: null });
    /* a database from before the column says nothing, and nothing is taken off */
    expect(logList(spine.slice(0, 4).map((r) => ({ ...r, scorable: null })), []).dayOne).toBe("r0");
  });
});

describe("byMonth", () => {
  const on = (y: number, m: number, d: number) => ({ created_at: new Date(y, m, d, 18).toISOString() });
  it("keeps the order, and gives each month its name once, with the year when it is another one", () => {
    const now = new Date(2027, 0, 20);
    const months = byMonth([on(2027, 0, 19), on(2027, 0, 2), on(2026, 11, 31), on(2026, 11, 1), on(2026, 9, 4)], now);
    expect(months.map((m) => m.rows.length)).toEqual([2, 2, 1]);
    expect(months[0].name).not.toMatch(/2027/);
    expect(months[1].name).toMatch(/2026/);
    expect(new Set(months.map((m) => m.key)).size).toBe(3);
    expect(byMonth([], now)).toEqual([]);
  });
  it("does not run a December into the one before it", () => {
    expect(byMonth([on(2026, 11, 3), on(2025, 11, 30)], new Date(2026, 11, 4))).toHaveLength(2);
  });
});

describe("dayWords", () => {
  const now = new Date(2026, 10, 18, 10, 0);
  it("says Today and Yesterday, then the weekday and the date", () => {
    expect(dayWords(new Date(2026, 10, 18, 8, 0).toISOString(), now)).toBe("Today");
    expect(dayWords(new Date(2026, 10, 17, 23, 30).toISOString(), now)).toBe("Yesterday");
    const older = dayWords(new Date(2026, 10, 15, 18, 0).toISOString(), now);
    expect(older).toMatch(/Sun/);
    expect(older).toMatch(/15/);
    expect(older).not.toMatch(/2026/);
    expect(older).not.toMatch(/,/);
    /* the year, and then not the weekday as well: together they pushed "beaten" off the end of a boss's row from the first of January */
    const lastYear = dayWords(new Date(2025, 10, 15, 18, 0).toISOString(), now);
    expect(lastYear).toMatch(/2025/);
    expect(lastYear).not.toMatch(/Sat|Sun/);
    /* "November 2025" is over it already */
    expect(dayWords(new Date(2025, 10, 15, 18, 0).toISOString(), now, true)).not.toMatch(/2025/);
  });
});
