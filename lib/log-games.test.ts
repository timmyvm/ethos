import { describe, expect, it } from "vitest";
import { HOSTILE_TAKE_LESSON } from "./client-data";
import { COLD_TOPICS, weeklyTopic } from "./cold-topics";
import { GAMES, gameById, type Game } from "./games";
import { HOSTILE_TAKE_ID, hostileRecord } from "./hostile";
import { bossWeeks, everyGame, gamesCaption, gamesLine, playedGames, roundWent, type GameTake } from "./log-games";
import type { InterviewRound, QaRound, RushRound } from "./round";
import { roundReveal } from "./round-copy";

const NOW = new Date(2026, 11, 20, 9);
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

  it("says it in words and in the game's own number, and the number is never the Ethos one", () => {
    expect(roundWent(G.rush, rush)).toEqual({ verdict: "Beat the clock", number: "5.0s", won: true });
    expect(roundWent(G.qa, qa)).toEqual({ verdict: "Held it", number: "1.2s", won: true });
    expect(roundWent(G.interview, iv)).toEqual({ verdict: "Right on time", number: "1:13", won: true });
  });

  it("says every way one is lost, and which it was", () => {
    expect(roundWent(G.rush, { ...rush, stoppedBy: "clock", lastWord: 45, spare: 0, landed: false })).toEqual({ verdict: "The clock got you", number: "0:45", won: false });
    expect(roundWent(G.rush, { ...rush, lastWord: 15, spare: 30, landed: false })).toEqual({ verdict: "Stopped too early", number: "30.0s", won: false });
    expect(roundWent(G.rush, { ...rush, lastWord: 44.7, spare: 0.3, landed: false })).toEqual({ verdict: "Cut it too fine", number: "0.3s", won: false });
    expect(held({ verdict: "breath", gap: 0.5 })).toEqual({ verdict: "Came back too soon", number: "0.5s", won: false });
    expect(held({ verdict: "long", gap: 4.1 })).toEqual({ verdict: "Paused too long", number: "4.1s", won: false });
    expect(held({ verdict: "filled", gap: 1.4, fillerAt: 8.2, fillerWord: "um" })).toEqual({ verdict: "Filled it with an um", number: "1.4s", won: false });
    expect(held({ verdict: "filled", gap: 1.4, fillerAt: 8.2, fillerWord: "like" }).verdict).toBe("Filled it with “like”");
    expect(held({ verdict: "filled", gap: 1.4, fillerAt: 8.2, fillerWord: null }).verdict).toBe("Filled it with a sound");
    expect(held({ verdict: "through", gap: null })).toEqual({ verdict: "Talked over Demos", number: "0s", won: false });
    expect(held({ at: null })).toEqual({ verdict: "Stopped before he cut in", number: null, won: false });
    expect(held({ spokeAfter: 2 })).toEqual({ verdict: "Held it, then stopped", number: "1.2s", won: false });
    expect(roundWent(G.interview, { ...iv, inWindow: false, lastWord: 48 })).toEqual({ verdict: "Too short", number: "0:48", won: false });
    expect(roundWent(G.interview, { ...iv, inWindow: false, lastWord: 89.7 })).toEqual({ verdict: "Too long", number: "1:29.7", won: false });
    expect(roundWent(G.interview, { ...iv, inWindow: false, stoppedBy: "clock", lastWord: 89.9 })).toEqual({ verdict: "Too long", number: "1:30", won: false });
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
    for (const r of [null, undefined, "x", { game: "rush" }, { game: "qa" }, { game: "qa", cutIns: null }]) expect(roundWent(G.qa, r)).toEqual({ verdict: null, number: null, won: false });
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

  it("says how many of his points, and whether he was beaten: on all of them, or over the last one's number", () => {
    const [game] = playedGames([boss("a", at(9, 5), 600, 2), boss("b", at(9, 13), 612, 3), boss("c", at(9, 20), 590, 3), boss("d", at(9, 27), 580, POINTS)], NOW);
    expect(game).toMatchObject({ id: "boss", name: "Weekly boss", fact: null });
    expect(game.rows.map((r) => [r.id, r.verdict, r.number, r.won])).toEqual([
      ["d", "Beat him", `${POINTS} of ${POINTS}`, true],
      ["c", "He’s still standing", `3 of ${POINTS}`, false],
      ["b", "Beat him", `3 of ${POINTS}`, true],
      ["a", "He’s still standing", `2 of ${POINTS}`, false],
    ]);
    expect(game.rows.filter((r) => r.best).map((r) => r.id)).toEqual(["d"]);
  });

  it("has only its own number where nobody checked the points, and none where it was too short", () => {
    const rows = playedGames([boss("a", at(9, 5), 600), boss("b", at(9, 13), null)], NOW)[0].rows;
    expect(rows).toMatchObject([{ id: "b", verdict: "Too short to count", number: null, won: false }, { id: "a", number: "600" }]);
  });

  /* The topic turns on a Monday, so what the calendar works out for a week is not always what was taken in it. */
  it("is called what its recording was about, and never what the week's topic would be now", () => {
    const monday = new Date(2026, 10, 2, 9);
    const stored = COLD_TOPICS.find((t) => t.id !== weeklyTopic(monday).id)!;
    expect(playedGames([boss("x", monday.toISOString(), 640, 1, stored.id)], NOW)[0].rows[0].title).toBe(stored.title);
    expect(playedGames([boss("x", at(10, 3), 600, 1, "gone-topic")], NOW)[0].rows[0].title).toBe("Weekly boss");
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

  it("has them in the order Games does, leaves out one nobody has played, and nothing that is not a game", () => {
    const games = playedGames(all, NOW);
    expect(games.map((g) => g.id)).toEqual(["boss", "qa", "hostile", "rush"]);
    expect(games.flatMap((g) => g.rows.map((r) => r.id))).not.toContain("d");
    expect(games.find((g) => g.id === "qa")!.name).toBe(GAMES.find((g) => g.id === "qa")!.name);
  });

  it("calls each one what they talked about, newest first, whatever the game is called", () => {
    const games = playedGames(all, NOW);
    expect(games.find((g) => g.id === "rush")!.rows.map((r) => [r.id, r.title])).toEqual([["r2", "Give the plot of the last film you watched"], ["r1", "Explain what you do all day"]]);
    for (const g of games) for (const r of g.rows) expect(r.title).not.toBe(g.name);
  });

  it("has Hostile Q&A under the claim they held, with how well they held it", () => {
    const hostile = playedGames(all, NOW).find((g) => g.id === "hostile")!;
    expect(hostile.rows).toMatchObject([
      { id: "h2", title: "Zoos should exist", verdict: "Held your ground", number: "74", won: true, best: true },
      { id: "h1", title: "Zoos should exist", verdict: "Gave some ground", number: "58", won: false, best: false },
    ]);
    expect(HOSTILE_TAKE_LESSON).toBe(HOSTILE_TAKE_ID);
  });

  it("says which level is open, and nothing about games that have none", () => {
    const day = (d: number, id: string) => take({ id, created_at: at(10, d), lesson_id: "game:rush:ru1", ethos_index: 640, round: rush });
    expect(playedGames([day(1, "a")], NOW)[0].fact).toBe("Level 1");
    expect(playedGames([day(1, "a"), day(2, "b")], NOW)[0].fact).toBe("Level 2");
    expect(playedGames(all, NOW).filter((g) => g.fact === null).map((g) => g.id)).toEqual(["boss", "hostile"]);
  });

  it("marks no best where one round cannot be better than another by its number, or where there is only the one", () => {
    const games = playedGames(all, NOW);
    expect(games.filter((g) => g.rows.some((r) => r.best)).map((g) => g.id)).toEqual(["hostile"]);
  });

  it("counts a row that came in both reads once", () => {
    expect(playedGames([...all, ...all], NOW).find((g) => g.id === "rush")!.rows).toHaveLength(2);
  });

  it("has one from before there were rounds by what it was about, and says nothing about how it went", () => {
    expect(playedGames([take({ id: "o", created_at: at(10, 1), lesson_id: "game:qa:qa2", ethos_index: 600 })], NOW)[0].rows[0]).toMatchObject({ title: "Would you rather be respected or liked?", verdict: null, number: null, won: false });
  });

  it("says everything in the copy rules' words", () => {
    for (const g of playedGames(all, NOW)) for (const r of g.rows) {
      const said = `${r.title} ${r.verdict} ${r.number}`;
      expect(said).not.toMatch(/\u2014|\btake\b|\brep\b|\bscore\b/i);
      expect(r.verdict ?? "").not.toMatch(/\.$/);
    }
  });
});

describe("the line over them", () => {
  const some = (won: boolean[]) => won.map((w, i) => take({ id: `g${i}`, created_at: at(10, 1 + i), lesson_id: "game:rush:ru1", ethos_index: 600, round: w ? rush : { ...rush, landed: false, stoppedBy: "clock" as const } }));
  const played = (won: boolean[]) => everyGame(playedGames(some(won), NOW));

  it("is every time they played, the oldest first, tall where they won", () => {
    const { bars, places } = gamesLine(played([false, true, false, true]));
    expect(bars.map((b) => b.r.id)).toEqual(["g0", "g1", "g2", "g3"]);
    expect(bars.map((b) => b.h === 1)).toEqual([false, true, false, true]);
    expect(places).toBe(7);
    expect(bars.every((b) => b.r.game === "Speed rush")).toBe(true);
  });

  it("says how many there are and how many were won, and never a nought", () => {
    const says = (w: boolean[]) => `${w.length} ${gamesCaption(w.map((won) => ({ won })))}`;
    expect(says([true])).toBe("1 game. You won it.");
    expect(says([false])).toBe("1 game so far");
    expect(says([false, false])).toBe("2 games so far");
    expect(says([true, false, true])).toBe("3 games. You won 2.");
    expect(says([true, true])).toBe("2 games. You won them all.");
  });
});
