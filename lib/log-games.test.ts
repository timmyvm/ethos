import { describe, expect, it } from "vitest";
import { HOSTILE_TAKE_LESSON } from "./client-data";
import { COLD_TOPICS, weeklyTopic } from "./cold-topics";
import { gameById, type Game } from "./games";
import { HOSTILE_TAKE_ID, hostileRecord } from "./hostile";
import { bossWeeks, gameBar, gamesCaption, gamesLine, gamesPlayed, roundWent, type GameTake } from "./log-games";
import type { InterviewRound, QaRound, RushRound } from "./round";
import { roundReveal } from "./round-copy";

const at = (m: number, d: number, h = 9) => new Date(2026, m, d, h).toISOString();
const take = (over: Partial<GameTake> & { id: string; created_at: string }): GameTake => ({ lesson_id: null, ethos_index: null, ...over });
const POINTS = COLD_TOPICS.find((t) => t.id === "great-vowel-shift")!.truth.length;
const boss = (id: string, created_at: string, ethos_index: number | null, covered?: number, topic = "great-vowel-shift") =>
  take({ id, created_at, lesson_id: `boss:${topic}`, ethos_index, accuracy: covered === undefined ? null : { score: 80, coverage: Math.round((covered / POINTS) * 100) / 100 } });

const qa: QaRound = {
  game: "qa", v: 1, level: 2, cap: 90, durationS: 49, stoppedBy: "you", lastWord: 48.4, stars: 3, scorable: true, counted: true, best: 31,
  cutIns: [{ at: 7.4, line: "Says who?", gap: 1.2, gapFrom: 7.6, gapTo: 8.8, verdict: "held", fillerAt: null, fillerWord: null, cleanAfter: 31, spokeAfter: 33.2 }],
};
const rush: RushRound = { game: "rush", v: 1, level: 1, cap: 45, durationS: 40, stoppedBy: "you", lastWord: 40, stars: 3, scorable: true, counted: true, best: null, spare: 5, landed: true };
const iv: InterviewRound = { game: "interview", v: 1, level: 1, cap: 90, durationS: 74, stoppedBy: "you", lastWord: 73.4, stars: 2, scorable: true, counted: true, best: 712, firstWord: 0.6, inWindow: true, numberAtEnd: null, cutIns: [] };
const verdict = (score: number) => hostileRecord("zoos", { held: { score, citedMoment: "kept the claim", improve: "Name the cost." }, answered: { score: 64, citedMoment: "kept the claim", improve: "Name the cost." }, composed: { score: 70, citedMoment: "kept the claim", improve: "Name the cost." }, coachLine: "You held it." }, []);
const G = Object.fromEntries(["qa", "rush", "interview"].map((id) => [id, gameById(id)!])) as Record<string, Game>;

describe("how a round went", () => {
  const cut = qa.cutIns[0];
  const held = (over: Partial<typeof cut>) => roundWent(G.qa, { ...qa, cutIns: [{ ...cut, ...over }] });

  it("says it in words and in the game's own number, and that is never the score", () => {
    expect(roundWent(G.rush, rush)).toMatchObject({ verdict: "Beat the clock", number: "5.0s", won: true });
    expect(roundWent(G.qa, qa)).toMatchObject({ verdict: "Held it", number: "1.2s", won: true });
    expect(roundWent(G.interview, iv)).toMatchObject({ verdict: "Right on time", number: "1:13", won: true });
  });

  it("is as much of what the game asks for as they had, for the bar it is", () => {
    /* forty of the forty five seconds, seventy four of the ninety, and 1.2 seconds of the longest pause that counts */
    expect(roundWent(G.rush, rush).much).toBeCloseTo(40 / 45);
    expect(roundWent(G.interview, iv).much).toBeCloseTo(73.4 / 90);
    expect(roundWent(G.qa, qa).much).toBeCloseTo(1.2 / 3.5);
    expect(held({ verdict: "long", gap: 6 }).much).toBe(1);
    expect(held({ verdict: "through", gap: null }).much).toBe(0);
  });

  it("says every way one is lost, and which it was", () => {
    expect(roundWent(G.rush, { ...rush, stoppedBy: "clock", lastWord: 45, spare: 0, landed: false })).toMatchObject({ verdict: "The clock got you", number: "0:45", won: false });
    expect(roundWent(G.rush, { ...rush, lastWord: 15, spare: 30, landed: false })).toMatchObject({ verdict: "Stopped too early", number: "30.0s", won: false });
    expect(roundWent(G.rush, { ...rush, lastWord: 44.7, spare: 0.3, landed: false })).toMatchObject({ verdict: "Cut it too fine", number: "0.3s", won: false });
    expect(held({ verdict: "breath", gap: 0.5 })).toMatchObject({ verdict: "Came back too soon", number: "0.5s", won: false });
    expect(held({ verdict: "long", gap: 4.1 })).toMatchObject({ verdict: "Paused too long", number: "4.1s", won: false });
    expect(held({ verdict: "filled", gap: 1.4, fillerAt: 8.2, fillerWord: "um" })).toMatchObject({ verdict: "Filled it with an um", number: "1.4s", won: false });
    expect(held({ verdict: "filled", gap: 1.4, fillerAt: 8.2, fillerWord: "like" }).verdict).toBe("Filled it with “like”");
    expect(held({ verdict: "filled", gap: 1.4, fillerAt: 8.2, fillerWord: null }).verdict).toBe("Filled it with a sound");
    expect(held({ verdict: "through", gap: null })).toMatchObject({ verdict: "Talked over me", number: "0s", won: false });
    expect(held({ at: null })).toMatchObject({ verdict: "Stopped before I cut in", number: null, won: false });
    expect(held({ spokeAfter: 2 })).toMatchObject({ verdict: "Held it, then stopped", number: "1.2s", won: false });
    expect(roundWent(G.interview, { ...iv, inWindow: false, lastWord: 48 })).toMatchObject({ verdict: "Too short", number: "0:48", won: false });
    expect(roundWent(G.interview, { ...iv, inWindow: false, lastWord: 89.7 })).toMatchObject({ verdict: "Too long", number: "1:29.7", won: false });
    expect(roundWent(G.interview, { ...iv, inWindow: false, stoppedBy: "clock", lastWord: 89.9 })).toMatchObject({ verdict: "Too long", number: "1:30", won: false });
  });

  it("is won where the result said so, and nowhere else", () => {
    for (const r of [qa, rush, iv, { ...rush, landed: false }, { ...qa, scorable: false }, { ...iv, scorable: false }]) expect(roundWent(G[r.game], r).won).toBe(roundReveal(G[r.game], r).win);
  });

  it("never writes a number that is on the other side of what it says", () => {
    /* 0.77 is too short, and "0.8s" is where long enough starts */
    expect(held({ verdict: "breath", gap: 0.77 }).number).toBe("0.77s");
    expect(held({ verdict: "long", gap: 3.52 }).number).toBe("3.52s");
  });

  it("says nothing about one it cannot read, and never something wrong", () => {
    for (const r of [null, undefined, "x", { game: "rush" }, { game: "qa" }, { game: "qa", cutIns: null }]) expect(roundWent(G.qa, r)).toEqual({ verdict: null, number: null, much: 0, won: false });
  });
});

describe("the boss", () => {
  it("is one a week: the first of it that scored, newest first, and no row for a week without one", () => {
    const weeks = bossWeeks([boss("old", at(9, 13), 612), boss("short", at(10, 3), null), boss("scored", at(10, 4), 684), boss("later", at(10, 5), 690)]);
    expect(weeks.map((w) => w.id)).toEqual(["scored", "old"]);
    expect(bossWeeks([boss("short", at(10, 3), null)]).map((w) => w.id)).toEqual(["short"]);
    expect(bossWeeks([take({ id: "d", created_at: at(10, 3), lesson_id: "topic:t1", ethos_index: 700 })])).toEqual([]);
  });

  it("files Sunday night and Monday morning in their own weeks, on the phone's calendar", () => {
    const weeks = bossWeeks([boss("sun", new Date(2026, 10, 1, 23, 59).toISOString(), 650), boss("mon", new Date(2026, 10, 2, 0, 0).toISOString(), 684)]);
    expect(weeks.map((w) => w.id)).toEqual(["mon", "sun"]);
  });

  /* "All points covered" stood beside "3 of 4" (31 Dec, #989): he is beaten by every point or by a score over the last one, and the Log says which in the words Games and his own page have */
  it("says how many of his points, and whether he was beaten: on all of them, or over the last one's number", () => {
    const rows = gamesPlayed([boss("a", at(9, 5), 600, 2), boss("b", at(9, 13), 612, 3), boss("c", at(9, 20), 590, 3), boss("d", at(9, 27), 580, POINTS)]);
    expect(rows.every((r) => r.game === "boss" && r.name === "The boss")).toBe(true);
    expect(rows.map((r) => [r.id, r.verdict, r.number, r.won])).toEqual([
      ["d", "All points covered", `${POINTS} of ${POINTS}`, true],
      ["c", "Some points were missed", `3 of ${POINTS}`, false],
      ["b", "Won on score", `3 of ${POINTS}`, true],
      ["a", "Some points were missed", `2 of ${POINTS}`, false],
    ]);
    expect(rows.filter((r) => r.best).map((r) => r.id)).toEqual(["d"]);
    expect(rows.map((r) => Math.round(r.much * 100))).toEqual([100, 75, 75, 50]);
  });

  it("has only its own number where nobody checked the points, and none where it was too short", () => {
    /* and nothing is said to have been missed by somebody nobody checked */
    const rows = gamesPlayed([boss("a", at(9, 5), 600), boss("b", at(9, 13), null), boss("c", at(9, 20), 640)]);
    expect(rows).toMatchObject([{ id: "c", verdict: "Won on score", number: "640", won: true }, { id: "b", verdict: "Too short to count", number: null, won: false }, { id: "a", verdict: null, number: "600", won: false }]);
  });

  /* The topic turns on a Monday, so what the calendar works out for a week is not always what was taken in it. */
  it("is called what its recording was about, and never what the week's topic would be now", () => {
    const monday = new Date(2026, 10, 2, 9);
    const stored = COLD_TOPICS.find((t) => t.id !== weeklyTopic(monday).id)!;
    expect(gamesPlayed([boss("x", monday.toISOString(), 640, 1, stored.id)])[0].title).toBe(stored.title);
    expect(gamesPlayed([boss("x", at(10, 3), 600, 1, "gone-topic")])[0].title).toBe("Weekly boss");
  });
});

describe("the games they have played", () => {
  const all: GameTake[] = [
    take({ id: "q", created_at: at(10, 3), lesson_id: "game:qa:qa14", ethos_index: 652, round: qa }),
    take({ id: "r1", created_at: at(10, 1), lesson_id: "game:rush:ru1", ethos_index: 620, round: rush }),
    take({ id: "r2", created_at: at(10, 8), lesson_id: "game:rush:ru4", ethos_index: 640, round: { ...rush, stoppedBy: "clock", landed: false } }),
    take({ id: "h1", created_at: at(10, 5), lesson_id: HOSTILE_TAKE_ID, ethos_index: 641, round: verdict(58) }),
    take({ id: "h2", created_at: at(10, 6), lesson_id: HOSTILE_TAKE_ID, ethos_index: 601, round: verdict(74) }),
    boss("b", at(10, 4), 684, 3),
    take({ id: "d", created_at: at(10, 9), lesson_id: "topic:t1", ethos_index: 700 }),
  ];

  it("has all of them in one list, the newest first, and nothing that is not a game", () => {
    expect(gamesPlayed(all).map((r) => r.id)).toEqual(["r2", "h2", "h1", "b", "q", "r1"]);
    expect(gamesPlayed([])).toEqual([]);
  });

  it("calls each one what they talked about, and says which game it was", () => {
    const by = Object.fromEntries(gamesPlayed(all).map((r) => [r.id, r]));
    expect([by.r2.title, by.r1.title]).toEqual(["Give the plot of the last film you watched", "Explain what you do all day"]);
    expect([by.q.name, by.r1.name, by.h1.name, by.b.name]).toEqual(["Interrupted", "Speed rush", "Hostile Q&A", "The boss"]);
    for (const r of Object.values(by)) expect(r.title).not.toBe(r.name);
  });

  /* "I beat him in an argument about zoos and it's not written down anywhere that I did, or that it was about zoos." */
  it("has Hostile Q&A under the claim they held, with how well they held it", () => {
    expect(gamesPlayed(all).filter((r) => r.game === "hostile")).toMatchObject([
      { id: "h2", title: "Zoos should exist", verdict: "Held your ground", number: "74", much: 0.74, won: true, best: true },
      { id: "h1", title: "Zoos should exist", verdict: "Gave some ground", number: "58", much: 0.58, won: false, best: false },
    ]);
    expect(HOSTILE_TAKE_LESSON).toBe(HOSTILE_TAKE_ID);
  });

  it("marks no best where one round cannot be better than another by its number, or where there is only the one", () => {
    expect(gamesPlayed(all).filter((r) => r.best).map((r) => r.id)).toEqual(["h2"]);
  });

  it("counts a row that came in both reads once", () => {
    expect(gamesPlayed([...all, ...all]).filter((r) => r.game === "rush")).toHaveLength(2);
  });

  it("has one from before there were rounds by what it was about, and says nothing about how it went", () => {
    expect(gamesPlayed([take({ id: "o", created_at: at(10, 1), lesson_id: "game:qa:qa2", ethos_index: 600 })])[0]).toMatchObject({ title: "Would you rather be respected or liked?", verdict: null, number: null, won: false });
  });

  it("says everything in the copy rules' words", () => {
    for (const r of gamesPlayed(all)) {
      const said = `${r.title} ${r.verdict} ${r.number}`;
      expect(said).not.toMatch(/\u2014|\btake\b|\brep\b|\bnumber\b/i);
      expect(r.verdict ?? "").not.toMatch(/\.$/);
    }
  });
});

describe("the line over them", () => {
  const some = (won: boolean[]) => gamesPlayed(won.map((w, i) => take({ id: `g${i}`, created_at: at(10, 1 + i), lesson_id: "game:rush:ru1", ethos_index: 600, round: w ? rush : { ...rush, landed: false, lastWord: 15, spare: 30 } })));

  it("is every time they played, the oldest first, and how it went comes before how much: the taller, the closer", () => {
    const { bars, places } = gamesLine(some([false, true, false, true]));
    expect(bars.map((b) => b.r.id)).toEqual(["g0", "g1", "g2", "g3"]);
    expect(places).toBe(7);
    const [lost, won] = [0.2 + 0.4 * (15 / 45), 0.7 + 0.3 * (40 / 45)];
    for (const [i, b] of bars.entries()) expect(b.h).toBeCloseTo(i % 2 ? won : lost);
    /* and one that came to nothing is there all the same: nobody's worst is nothing */
    expect(gamesLine(gamesPlayed([take({ id: "o", created_at: at(10, 1), lesson_id: "game:qa:qa2" })])).bars[0].h).toBeCloseTo(0.2);
  });

  /* A lost game stood as tall as the tallest won one, and nobody could read anything off the picture but its colour (31 Dec, #989). */
  it("never stands one they lost over one they won, whatever each asked for", () => {
    const much = [0, 0.01, 0.25, 0.5, 0.99, 1, 7, -3];
    for (const lost of much) for (const won of much) expect(gameBar({ won: false, much: lost }), `${lost} / ${won}`).toBeLessThan(gameBar({ won: true, much: won }));
    /* inside each, more of what the game asks for is taller, and all of it is on the line */
    for (const won of [true, false]) {
      expect(gameBar({ won, much: 0.8 })).toBeGreaterThan(gameBar({ won, much: 0.3 }));
      for (const m of much) { expect(gameBar({ won, much: m })).toBeGreaterThanOrEqual(0.2); expect(gameBar({ won, much: m })).toBeLessThanOrEqual(1); }
    }
  });

  it("says how many they won, and where that is none how many there have been, and never a nought", () => {
    const says = (w: boolean[]) => { const { number, is, back } = gamesCaption(w.map((won) => ({ won }))); return [`${number} ${is}`, back]; };
    expect(says([true, false, true])).toEqual(["2 won of 3 games", "2 won"]);
    expect(says([true])).toEqual(["1 game, and you won it", "1 won"]);
    expect(says([true, true])).toEqual(["2 games, and you won them all", "2 won"]);
    expect(says([false])).toEqual(["1 game so far", "1 game"]);
    expect(says([false, false])).toEqual(["2 games so far", "all 2"]);
  });
});
