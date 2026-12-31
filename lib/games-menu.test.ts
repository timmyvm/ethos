import { readFileSync } from "node:fs";
import { createElement as h, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PictureKey } from "@/components/press/PictureKey";
import { LinkRow } from "@/components/settings/Rows";
import { dayKey } from "./days";
import { askedIdsFrom, gameById, gameOfTheDay, GAMES, needsPremium, type Game } from "./games";
import { COLD_TOPICS, inSentence } from "./cold-topics";
import {
  askFit,
  askTurned,
  BEST_SCORE,
  bossSays,
  bossWeek,
  BOSS_GO,
  BOSS_HERE,
  BOSS_WENT,
  dayState,
  figureFirst,
  gamesCount,
  hostileKey,
  lessonIdsNewestFirst,
  levelFact,
  MENU,
  GAMES_NEED_NAME,
  NEEDS_NAME,
  NEEDS_NET,
  nextFreeDay,
  opensLine,
  premiumAsk,
  premiumKey,
  scoresLine,
  tileStats,
  UPLOAD_ROW,
  WON_ON_SCORE,
} from "./games-menu";
import { HOSTILE_TAKE_ID } from "./hostile";
import type { LadderRow } from "./ladder";
import { appGives, webGives } from "./paywall-gives";
import type { GameRound } from "./round";

/** Noon on day `d` of November 2026, on the device's calendar. Fri 6 Nov is Interview's day. */
const on = (d: number, hour = 12) => new Date(2026, 10, d, hour);
const NOW = on(6, 18);
const game = (id: string) => gameById(id) as Game;

function round(gameId: GameRound["game"], level: 1 | 2 | 3, over: Record<string, unknown> = {}): GameRound {
  const base = { v: 1 as const, level, cap: 90, durationS: 40, stoppedBy: "you" as const, lastWord: 39.5, stars: 3, scorable: true, counted: true, best: null };
  if (gameId === "qa") return { ...base, game: "qa", cutIns: [], best: 31, ...over } as GameRound;
  if (gameId === "rush") return { ...base, game: "rush", cap: 45, spare: 2, landed: true, ...over } as GameRound;
  return { ...base, game: "interview", firstWord: 1, inWindow: true, numberAtEnd: null, cutIns: [], best: 712, ...over } as GameRound;
}
const row = (day: number, r: GameRound | null, lesson?: string): LadderRow => ({
  created_at: on(day).toISOString(),
  lesson_id: lesson ?? (r ? `game:${r.game}:q${day}` : "game:qa:qa1"),
  stars: r?.stars ?? 3,
  ethos_index: 640,
  round: r,
});
const climbed = [1, 2].map((d) => row(d, round("rush", 1))).concat([3, 4].map((d) => row(d, round("rush", 2))));

describe("a game's level", () => {
  it("is Level 1 for one never played, and the highest that is open after that", () => {
    expect(levelFact([], "qa", NOW)).toEqual({ say: "Level 1", tone: "plain" });
    expect(levelFact([row(1, round("qa", 1)), row(2, round("qa", 1))], "qa", NOW)).toEqual({ say: "Level 2", tone: "plain" });
    expect(levelFact(climbed, "rush", NOW)).toEqual({ say: "Level 3", tone: "plain" });
  });
  it("becomes Mastered, which is earned, after three three-star days at level 3", () => {
    const all = [...climbed, ...[5, 6, 7].map((d) => row(d, round("rush", 3)))];
    expect(levelFact(all, "rush", on(9))).toEqual({ say: "Mastered", tone: "gold" });
  });
  it("is never said while it is unknown: unread, not loaded, or no clock yet", () => {
    expect(levelFact(null, "qa", NOW)).toBeNull();
    expect(levelFact("failed", "qa", NOW)).toBeNull();
    expect(levelFact([], "qa", null)).toBeNull();
  });
});

/* A tile said what its game was to somebody who had played it forty times, and nothing of how they had got on (31 Dec, #989). */
describe("what a tile says once its game has a score", () => {
  const spine = [{ lesson_id: HOSTILE_TAKE_ID, ethos_index: 641 }, { lesson_id: HOSTILE_TAKE_ID, ethos_index: 598 }, { lesson_id: "topic:t1", ethos_index: 900 }, { lesson_id: "boss:crispr", ethos_index: 880 }];
  it("is the best score a round of it had, and never another game's, the boss's or a day's own", () => {
    expect(tileStats("hostile", { rows: spine, rounds: [], now: NOW })).toEqual({ best: 641, level: null });
    const rounds = [{ ...row(1, round("qa", 1)), ethos_index: 588 }, { ...row(2, round("qa", 1)), ethos_index: 652 }, { ...row(3, round("rush", 1)), ethos_index: 700 }];
    expect(tileStats("qa", { rows: spine, rounds, now: NOW })).toEqual({ best: 652, level: { open: 2, mastered: false } });
    expect(tileStats("rush", { rows: null, rounds, now: NOW })?.best).toBe(700);
  });
  it("has its level where the game has levels and they are read, and says mastered when it is", () => {
    const all = [...climbed, ...[5, 6, 7].map((d) => row(d, round("rush", 3)))];
    expect(tileStats("rush", { rows: null, rounds: all, now: on(9) })).toEqual({ best: 640, level: { open: 3, mastered: true } });
    /* the rounds did not load, but every recording did: the score is known and the level is not */
    expect(tileStats("rush", { rows: [{ lesson_id: "game:rush:ru1", ethos_index: 640 }], rounds: "failed", now: NOW })).toEqual({ best: 640, level: null });
  });
  it("is nothing until then: never played, played and not scored, or not read. A nought is never said", () => {
    expect(tileStats("qa", { rows: [], rounds: [], now: NOW })).toBeNull();
    expect(tileStats("qa", { rows: null, rounds: null, now: null })).toBeNull();
    expect(tileStats("qa", { rows: null, rounds: [{ ...row(1, round("qa", 1)), ethos_index: null }], now: NOW })).toBeNull();
    /* the pen keeps nothing, so it never has one */
    expect(tileStats("room", { rows: spine, rounds: climbed, now: NOW })).toBeNull();
  });
  it("is drawn where the line was: the figure, what it is a figure of, and the level as the line. A score is a score", () => {
    expect(BEST_SCORE).toBe("best score");
    const draw = (p: Partial<ComponentProps<typeof PictureKey>>) => renderToStaticMarkup(h(PictureKey, { cover: "#1F4A44", title: "Interrupted", line: "I cut in. Hold your nerve", onClick: () => {}, ...p }));
    const played = draw({ stats: { best: 652, is: BEST_SCORE, level: { open: 2, mastered: false } }, fact: "Level 2" });
    expect(played).toMatch(/<b class="fig" data-size="s">652<\/b> <span class="cap">best score<\/span>/);
    expect(played).not.toContain("I cut in");
    expect(played).toContain('data-played=""');
    /* two of its three levels are open: two bars and a dot, and the word for it is said once, by the fact */
    expect(played.match(/<i data-up=""/g)).toHaveLength(2);
    expect(played.match(/Level 2/g)).toHaveLength(1);
    /* nobody has a score on it yet: what the game is */
    expect(draw({ stats: null })).toContain("I cut in. Hold your nerve");
    /* shut, it keeps the best score it has, and under that says when it opens: three of five rooms were grey boxes with their numbers gone, every evening. Its level is not there: there is nothing to play it at */
    const shut = draw({ stats: { best: 652, is: BEST_SCORE, level: { open: 2, mastered: false } }, shut: true, line: "Opens tomorrow" });
    expect(shut).toMatch(/<b class="fig" data-size="s">652<\/b> <span class="cap">best score<\/span><\/span><small data-why="">Opens tomorrow</);
    expect(shut).not.toMatch(/data-up|pk-level/);
    /* and one nobody has a score on says only when, as it did */
    expect(draw({ stats: null, shut: true, line: "Opens tomorrow" })).not.toMatch(/pk-best|data-played/);
  });
  /* "I cut in. Hold / your nerve" turned inside a sentence, and "Sell me this / pen" left one word alone */
  it("turns a tile's line between its two sentences, and says what costs money as the last line of its front", () => {
    const tile = (p: Partial<ComponentProps<typeof PictureKey>>) => renderToStaticMarkup(h(PictureKey, { cover: "#1F4A44", set: "qa", title: "Interrupted", line: MENU.qa.line, onClick: () => {}, ...p }));
    expect(tile({})).toContain('<small><span class="inline-block">I cut in.</span> <span class="inline-block">Hold your nerve</span></small>');
    /* one sentence is one line of words, as it was, and so is any line where it is not a tile */
    expect(tile({ line: MENU.rush.line })).toContain(`<small>${MENU.rush.line}</small>`);
    expect(tile({ set: undefined })).toContain(`<small>${MENU.qa.line}</small>`);
    /* Premium was a tag on the wall, over half of the picture: it is under everything else the front says, and still said once */
    const sold = tile({ fact: "Premium", tone: "royal", stats: { best: 668, is: BEST_SCORE, level: null } });
    expect(sold).toMatch(/best score<\/span><\/span><span class="pk-fact pk-sold text-royal-ink">Premium<\/span><\/span>/);
    expect(sold.match(/Premium/g)).toHaveLength(1);
    expect(readFileSync("app/look/games.css", "utf8")).not.toMatch(/\.pk-fact\.text-royal-ink \{[^}]*position: absolute/);
  });
});

describe("the line of the page's name", () => {
  it("is the figure first, then what it is a figure of; a line with none is all words", () => {
    expect(figureFirst(scoresLine({ premium: false, used: 1 })!)).toEqual({ figure: "2", is: "scores left today" });
    expect(figureFirst("648 to beat")).toEqual({ figure: "648", is: "to beat" });
    expect(figureFirst("Stars only until midnight")).toEqual({ figure: null, is: "Stars only until midnight" });
    expect(figureFirst(GAMES_NEED_NAME).figure).toBeNull();
  });
});

describe("the boss's poster", () => {
  /* He was an orange slab with two lines on it, and then a card that said nothing of what pressing it did. As the boss he is him. */
  it("has a key that says what pressing it does, in two to four words, and he is him", () => {
    expect(BOSS_GO).toBe("Take him on");
    expect(BOSS_WENT).toBe("See how it went");
    for (const says of [BOSS_GO, BOSS_WENT]) { expect(says.split(" ").length).toBeGreaterThanOrEqual(2); expect(says.split(" ").length).toBeLessThanOrEqual(4); expect(says).not.toMatch(/\bme\b|[.!—]/); }
  });
  /* Beside him there is a column a little over half the poster wide. "Explain superconductivity" at the size of "Explain CRISPR" ran under his chin. */
  it("says every topic there is as big as leaves its longest word whole beside him, and never bigger", () => {
    const sizes = COLD_TOPICS.map((t) => askFit(askTurned(`Explain ${inSentence(t.title)}`)));
    expect(askFit("Explain CRISPR")).toBe("l");
    expect(askFit("Explain plate tectonics")).toBe("l");
    /* three lines at the biggest, and four a step under it: nothing is said smaller than that (thirteen were, seven of them at 22) */
    expect(askFit("Explain the cosmic microwave background")).toBe("m");
    expect(sizes.filter((s) => s !== "l" && s !== "m")).toEqual([]);
    /* a word that is wider than the column whatever its size is turned where a dictionary turns it, and so it is not said small */
    expect(askFit("Explain superconductivity")).toBe("xs");
    expect(askTurned("Explain superconductivity")).toBe("Explain super\u00adconductivity");
    expect(askFit(askTurned("Explain superconductivity"))).toBe("l");
    expect(askTurned("Explain the Dunning\u2013Kruger effect")).toBe("Explain the Dunning\u2013Kruger effect");
    expect(sizes).not.toContain("xs");
    /* most of them are said at the biggest, and what it says once he is taken always is */
    expect(sizes.filter((s) => s === "l").length).toBeGreaterThan(COLD_TOPICS.length / 2);
    for (const went of ["All points covered", WON_ON_SCORE, "Some points were missed", "Done this week", "A new topic"]) expect(askFit(went), went).toBe("l");
  });
});

describe("the boss's key", () => {
  /* "New boss" is a new manager to somebody at work, and "Weekly boss" is a name nobody asked for. */
  it("calls him this week's", () => {
    expect(BOSS_HERE).toBe("This week’s boss");
    expect(readFileSync("components/games/BossKey.tsx", "utf8")).toContain('<span className="cap">{BOSS_HERE}</span>');
  });
  const free = { asks: "Explain El Niño", premium: false };
  it("is what he asks, and the number to beat where there is one: no countdown, no days left (#486)", () => {
    expect(bossSays("open", { ...free, last: 621 })).toEqual({ says: "Explain El Niño", fact: "621 to beat" });
    for (const last of [null, undefined]) expect(bossSays("open", { ...free, last }).fact).toBeNull();
    expect(bossSays(null, { ...free, last: 621 })).toEqual({ says: "Explain El Niño", fact: null });
  });
  it("is how it went once he is taken, in the result's own words, and when there is another", () => {
    expect(bossSays("beaten", { ...free, all: true })).toEqual({ says: "All points covered", fact: "New one on Monday" });
    /* he is beaten by every point or by a score over the last one, and only the first is said to be all of them: it stood over "3 of 4 points" */
    expect(WON_ON_SCORE).toBe("Won on score");
    expect(bossSays("beaten", free)).toEqual({ says: WON_ON_SCORE, fact: "New one on Monday" });
    expect(bossSays("beaten", { ...free, all: false }).says).not.toMatch(/all|every/i);
    expect(bossSays("standing", free)).toEqual({ says: "Some points were missed", fact: "New one on Monday" });
    expect(bossSays("done", free)).toEqual({ says: "Done this week", fact: "New one on Monday" });
    /* Premium has another whenever they like, and nobody is told a plan nobody has read */
    for (const premium of [true, null]) expect(bossSays("beaten", { ...free, premium }).fact).toBeNull();
  });
  it("never says he is standing where nobody checked his points, or it has been deleted", () => {
    expect(bossWeek(null, { beaten: false, share: null })).toBe("open");
    expect(bossWeek({ id: "a" }, { beaten: true, share: null })).toBe("beaten");
    expect(bossWeek({ id: "a" }, { beaten: false, share: 0.5 })).toBe("standing");
    expect(bossWeek({ id: "a" }, { beaten: false, share: null })).toBe("done");
    expect(bossWeek({}, { beaten: false, share: 0.5 })).toBe("done");
  });
});

/* It looked with none left exactly as it did with three, and opened on a microphone nobody could press. */
describe("Hostile Q&A's key", () => {
  const take = (hour: number, day = 6) => ({ lesson_id: HOSTILE_TAKE_ID, created_at: on(day, hour).toISOString() });
  const clock = (d: Date) => `${d.getHours()}:00`;
  const up = { line: MENU.hostile.line, off: false };
  it("is up for as long as there is a round of any 24 hours, and says nothing of how many", () => {
    for (const rows of [[], [take(9), take(10)], [take(12, 5), take(12, 5), take(12, 5)]]) expect(hostileKey({ now: NOW, premium: false, rows })).toEqual(up);
  });
  it("is down once they are had, and says when it comes up", () => {
    expect(hostileKey({ now: NOW, premium: false, rows: [take(9), take(10), take(11)], clock })).toEqual({ line: "Opens tomorrow at 9:00", off: true, at: on(7, 9) });
    // where Premium is for sale the page behind it offers more rounds, so it can be pressed
    expect(hostileKey({ now: NOW, premium: false, rows: [take(9), take(10), take(11)], clock, sells: true })).toEqual({ line: "Opens tomorrow at 9:00", off: false, at: on(7, 9) });
    /* one of yesterday evening's: the same day */
    expect(hostileKey({ now: NOW, premium: false, rows: [take(20, 5), take(10), take(11)], clock })).toEqual({ line: "Opens at 20:00", off: true, at: on(6, 20) });
  });
  it("is never down on Premium, nor before the plan, the recordings and the clock are known", () => {
    const three = [take(9), take(10), take(11)];
    for (const p of [{ premium: true, rows: three, now: NOW }, { premium: null, rows: three, now: NOW }, { premium: false, rows: null, now: NOW }, { premium: false, rows: three, now: null }]) expect(hostileKey(p)).toEqual(up);
  });
});

/* Three goes and a number each, and the fourth was only stars: nothing on this page had said that a game takes one. */
describe("what is left of the day's scores", () => {
  const free = (used: number | null) => scoresLine({ premium: false, used });
  it("is said once one is gone, and what comes instead once they all are", () => {
    expect([1, 2, 3, 4].map(free)).toEqual(["2 scores left today", "1 score left today", "Stars only until midnight", "Stars only until midnight"]);
  });
  it("is not said where it changes nothing, or nobody knows it", () => {
    for (const p of [{ premium: false, used: 0 }, { premium: false, used: null }, { premium: true, used: 2 }, { premium: null, used: 2 }]) expect(scoresLine(p)).toBeNull();
  });
});

describe("the game of the day (the games plan, 12)", () => {
  it("is Interview on Friday 6 November and Speed rush tomorrow", () => {
    expect(gameOfTheDay(dayKey(NOW))).toBe("interview");
    expect(gameOfTheDay(dayKey(on(7)))).toBe("rush");
  });
  it("is open until today's round is taken, then says when it opens, and never that it is free: that was read as a price", () => {
    const iv = game("interview");
    const today = dayKey(NOW);
    expect(dayState(iv, { dayKey: today, rows: [], now: NOW })).toBe("open");
    expect(dayState(iv, { dayKey: today, rows: [row(6, round("interview", 1))], now: NOW })).toBe("spent");
    // A round not measured still spends it: the lesson id is the record.
    expect(dayState(iv, { dayKey: today, rows: [row(6, null, "game:interview:iv2")], now: NOW })).toBe("spent");
    expect(nextFreeDay("interview", NOW)?.getDate()).toBe(8);
    expect(opensLine("interview", NOW)).toBe("Opens on Sunday");
    expect(opensLine("rush", NOW)).toBe("Opens tomorrow");
    expect(opensLine("qa", NOW)).toBeNull();
  });
  it("is unknown until the day and the rounds are read, and a failed read opens it", () => {
    const iv = game("interview");
    expect(dayState(iv, { dayKey: null, rows: [], now: NOW })).toBe("unknown");
    expect(dayState(iv, { dayKey: dayKey(NOW), rows: null, now: NOW })).toBe("unknown");
    expect(dayState(iv, { dayKey: dayKey(NOW), rows: "failed", now: NOW })).toBe("open");
  });
  it("a game that is not today's is never open to a free account", () => {
    expect(dayState(game("rush"), { dayKey: dayKey(NOW), rows: [], now: NOW })).toBe("spent");
  });
});

describe("a Premium game's key", () => {
  const free = { premium: false, rounds: [] as LadderRow[], now: NOW, sells: false };
  const played = [row(6, round("interview", 1))];
  it("is any other game's on the day it is free: its own line, and its level", () => {
    expect(premiumKey(game("interview"), free)).toEqual({ line: MENU.interview.line, off: false, fact: { say: "Level 1", tone: "plain" }, sells: false });
  });
  it("is down until its next day, says which that is, and comes up at its midnight", () => {
    expect(premiumKey(game("rush"), free)).toEqual({ line: "Opens tomorrow", off: true, at: on(7, 0), fact: null, sells: false });
    expect(premiumKey(game("interview"), { ...free, rounds: played })).toMatchObject({ line: "Opens on Sunday", off: true, fact: null });
  });
  it("is up and says Premium, in royal, only where that is for sale", () => {
    for (const [g, rounds] of [["rush", []], ["interview", played]] as const) expect(premiumKey(game(g), { ...free, rounds, sells: true })).toEqual({ line: MENU[g].line, off: false, fact: { say: "Premium", tone: "royal" }, sells: true });
    for (let d = 1; d <= 14; d++) for (const g of GAMES.filter(needsPremium)) expect(JSON.stringify(premiumKey(g, { ...free, now: on(d) }))).not.toMatch(/Premium|royal/);
  });
  it("is its level for somebody who has Premium: they are never told what they already have", () => {
    for (const g of GAMES.filter(needsPremium)) for (const sells of [true, false]) expect(premiumKey(g, { ...free, premium: true, sells })).toMatchObject({ off: false, fact: { say: "Level 1", tone: "plain" }, sells: false });
  });
  it("says nothing while the plan or the rounds are unread, so a paying account never sees the word go by (#146)", () => {
    for (const g of ["rush", "interview"]) expect(premiumKey(game(g), { ...free, premium: null, sells: true })).toMatchObject({ off: false, fact: null, sells: false });
    expect(premiumKey(game("interview"), { ...free, rounds: null, sells: true })).toMatchObject({ off: false, fact: null, sells: false });
  });
});

/* "Premium opens everything" said neither what was pressed nor that it is free tomorrow. */
describe("what the Premium sheet says over a game that is not free today", () => {
  it("is the game's name, and the day it is theirs without paying", () => {
    expect(premiumAsk(game("rush"), NOW)).toEqual({ reason: "Speed rush", headline: "Speed rush, any day", taste: "With Premium, or play it free tomorrow.", first: "games" });
    /* today's own, once its round is taken */
    expect(premiumAsk(game("interview"), NOW).taste).toBe("With Premium, or play it free on Sunday.");
    for (let d = 1; d <= 14; d++) for (const g of GAMES.filter(needsPremium)) expect(premiumAsk(g, on(d)).taste).toMatch(/^With Premium, or play it free (tomorrow|on [A-Z][a-z]+day)\.$/);
    /* and once they are in, the game is what its key does */
    expect(premiumAsk(game("rush"), NOW, "/rep?game=rush").go).toEqual({ label: "Play Speed rush", href: "/rep?game=rush" });
  });
  it("has the row that was pressed first, and all of the others", () => {
    const ids = (g: ReturnType<typeof webGives>) => Object.values(g).flat().map((x) => x.id);
    for (const first of ["games", "boss", "log"] as const) {
      expect(ids(webGives(false, first))[0]).toBe(first);
      expect(ids(appGives(null, NOW, first))[0]).toBe(first);
      expect(ids(webGives(false, first)).sort()).toEqual(ids(webGives(false)).sort());
    }
    /* what the app's sheet does not list (no iPhone records video) moves nothing */
    expect(appGives(null, NOW, "video")).toEqual(appGives(null, NOW));
  });
  it("is asked by the page only where it is for sale, and by the boss's for a topic of their own", () => {
    expect(readFileSync("app/games/page.tsx", "utf8")).toContain("return sells ? setPaywall(premiumAsk(pressed, now, roundOf(pressed))) : undefined;");
    const boss = readFileSync("app/boss/page.tsx", "utf8");
    expect(boss).toMatch(/headline: "Any topic you like", taste: "With Premium, or keep this one\.", first: "boss"/);
    /* each of its doors asks first */
    for (const door of boss.match(/[^\n]*setSelling\(\{ ask: (?:ANY_TOPIC|ANY_DAY), then[^\n]*/g)!) expect(door).toMatch(/onSale \?|&& onSale/);
  });
});

describe("the draw's memory from the rounds", () => {
  it("hands drawFresh the asked ids newest first", () => {
    const rows = [row(1, null, "game:qa:qa3"), row(2, null, "game:qa:qa7"), row(3, null, "game:rush:ru1")];
    expect(askedIdsFrom(lessonIdsNewestFirst(rows), game("qa"))).toEqual(["qa7", "qa3"]);
  });
});

describe("what Games says (COPY-RULES)", () => {
  const lines = [...Object.values(MENU).flatMap((m) => [m.name, m.line]), UPLOAD_ROW, NEEDS_NET, NEEDS_NAME, BOSS_HERE, opensLine("rush", NOW)!, opensLine("interview", NOW)!, ...[1, 2, 3].map((used) => scoresLine({ premium: false, used })!)];
  it("has no em dash, no banned word and no full stop at the end of anything", () => {
    for (const l of lines) {
      expect(l).not.toMatch(/\u2014/);
      expect(l).not.toMatch(/\b(reps?|gym|workout|drill|training|exercise)\b/i);
      expect(l).not.toMatch(/\.$/);
    }
  });
  /* 237 to spare at 375, and the longest of them measures 236 */
  it("is one line a key: short enough not to wrap on a 375 phone", () => {
    for (const m of Object.values(MENU)) expect(m.line.length, m.line).toBeLessThanOrEqual(32);
  });
  /* "Give your take. Demos cuts in" and "Take a side. Demos argues back" were read as one game, and so were two called an interview. He says them himself, so he is never talked about. */
  it("says what is different about doing each: no two lines share the word that tells them apart", () => {
    const small = /^(a|and|before|finish|he|i|in|is|it|no|says|sell|the|then|this|to|your|me|m|hold|does)$/;
    const told = Object.values(MENU).map((m) => m.line.toLowerCase().match(/[a-z]+/g)!.filter((w) => !small.test(w)));
    for (const [i, one] of told.entries()) for (const two of told.slice(i + 1)) expect(one.filter((w) => two.includes(w)), `${one} | ${two}`).toEqual([]);
    expect(Object.values(MENU).filter((m) => /interview/i.test(`${m.name} ${m.line}`))).toHaveLength(1);
    expect(Object.values(MENU).filter((m) => /\bhe\b/i.test(m.line)).map((m) => m.name)).toEqual(["Sell me this pen"]);
    for (const m of Object.values(MENU)) expect(m.line).not.toMatch(/Demos/);
  });
  it("calls every game what its own screens and the Log call it", () => {
    for (const g of GAMES) expect(MENU[g.id as keyof typeof MENU].name).toBe(g.name);
  });
  it("never gives two keys one name: the practice interview is not the Premium game", () => {
    const names = Object.values(MENU).map((m) => m.name);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("the key itself", () => {
  const draw = (p: Partial<ComponentProps<typeof PictureKey>>) => renderToStaticMarkup(h(PictureKey, { art: "x", title: "Interrupted", line: "Give your take", ...p }));
  it("is a link when it goes to a page and a button when it does something", () => {
    expect(draw({ href: "/hostile" })).toMatch(/^<a class="choice pk"/);
    expect(draw({ href: "/hostile" })).toContain('href="/hostile"');
    expect(draw({ onClick: () => {} })).toMatch(/^<button type="button" class="choice pk"/);
  });
  it("says its fact in the colour of what kind of fact it is", () => {
    expect(draw({ fact: "Premium", tone: "royal" })).toMatch(/text-royal-ink">Premium</);
    expect(draw({ fact: "Mastered", tone: "gold" })).toMatch(/text-gold-ink">Mastered</);
    expect(draw({ fact: "Level 2" })).toMatch(/text-ink-2">Level 2</);
  });
  it("shut is down and out of reach, and nothing opens: not even its page. Pressed, it says no, and its line says when", () => {
    const off = draw({ href: "/hostile", shut: true, line: NEEDS_NET });
    expect(off).toMatch(/data-no=""/);
    expect(off).toMatch(new RegExp(`data-why="">${NEEDS_NET}<`));
    expect(off).toMatch(/^<button/);
    expect(off).toContain('aria-disabled="true"');
    expect(off).not.toContain("href=");
    expect(off).toContain(NEEDS_NET);
  });
  it("busy is down with three dots where its fact was", () => {
    const busy = draw({ busy: true, fact: "Level 2" });
    expect(busy).toContain('aria-busy="true"');
    expect(busy.match(/<i aria-hidden="true"><\/i>/g)).toHaveLength(3);
    expect(busy).not.toContain("Level 2");
  });
});

/** What the page may not do, read off its source: these were faults once. */
describe("the page", () => {
  const page = readFileSync("app/games/page.tsx", "utf8");
  it("takes every word and fact from here, so no state is worked out twice", () => {
    for (const f of ["hostileKey(", "premiumKey(", "levelFact(", "bossCardTopic(", "bossWeek("]) expect(page).toContain(f);
    /* and names nothing that is not for sale, to somebody who only hears it either */
    expect(page).not.toMatch(/>\s*Premium\s*<|aria-label="Premium"/);
  });
  it("counts the boss and Hostile from every recording, so a busy week never pushes one out of the count", () => {
    expect(page).toContain("fetchRepSpine()");
    expect(page).toMatch(/const take = spine && now \? takeThisWeek\(spine, now\) : null;/);
  });
  it("never opens the Premium sheet for somebody whose plan is not known", () => {
    expect(page).toMatch(/if \(premium === null\) return;/);
    expect(page).toMatch(/shut=\{stuck \|\| key\.off\}/);
  });
  it("has a key that is down come up at its hour, with nobody pressing anything", () => {
    expect(page).toMatch(/const comesUp = Math\.min\(\.\.\.\[hostile, \.\.\.paid\.map\(\(p\) => p\.key\)\]/);
    expect(page).toMatch(/window\.setTimeout\(\(\) => setNow\(new Date\(\)\), Math\.min\(2_147_483_647, Math\.max\(0, comesUp - Date\.now\(\)\) \+ 250\)\)/);
  });
  it("has what is shut last of them, and says how many scores are left on the line of the page's name, only to whoever counts them", () => {
    expect(page).toMatch(/\{hostile\.off \? null : qanda\}/);
    expect(page).toMatch(/\{!walled && hostile\.off \? qanda : null\}\s*<\/section>/);
    expect(page).toMatch(/const left = walled \? GAMES_NEED_NAME : !now \? null : scoresLine\(\{ premium, used: scoredUsedToday\(/);
  });
  it("stands them two to a row, and lays the one that would be alone on its row across both", () => {
    /* the page says which: the last of an odd number, and the one over the line that says the plan did not load */
    expect(page).toMatch(/const across = \{ room: split && first % 2 === 1, last: \(split \? rest : first \+ rest\) % 2 === 1 \}/);
    expect(page).toMatch(/const split = stuck && online && !roundsFailed;/);
    expect(page).toMatch(/<div key=\{g\.id\} data-across=\{wide \? "" : undefined\}/);
    const draw = (across: boolean) => renderToStaticMarkup(h(PictureKey, { cover: "#1F4A44", title: "Interview", line: "Finish while the clock is green", onClick: () => {}, across }));
    expect(draw(true)).toContain('data-across=""');
    expect(draw(false)).not.toContain("data-across");
    const look = readFileSync("app/look/games.css", "utf8");
    expect(look).toMatch(/\.game-keys > :is\(\[data-across\], \[data-error-line\]\) \{ grid-column: 1 \/ -1; \}/);
    /* and two beside each other end on one line: the ones in a box of their own were a lip taller */
    expect(look).toMatch(/\.game-keys > div > \.pk \{ height: calc\(100% - var\(--depth\)\); \}/);
  });
  it("has their best score in gold on one that can be played, as a best is everywhere, and in grey on one that is shut", () => {
    const look = readFileSync("app/look/games.css", "utf8");
    expect(look).toMatch(/\n\.pk-best > \.fig \{ color: #ffd062; \}/);
    expect(look).toMatch(/\[aria-disabled="true"\] \.pk-best > :is\(\.fig, \.cap\) \{ color: var\(--ink-2\); \}/);
  });
  /* The tabs cut "clock is green" in two on a phone of 430, and the games' names on an iPhone 11. It was measured on 23 sizes of phone (31 Dec), and on none of them do they cut a line now. Here is who gives way, and that it is never by more than a line. */
  it("ends its first screen on a whole line: the poster gives way by what one line needs, and no picture on a tile does", () => {
    const look = readFileSync("app/look/games.css", "utf8");
    expect(look).toMatch(/\.boss-key:not\(\.pk\) \{ --him: calc\(53cqw - var\(--give, 0px\)\);[^}]*--room: calc\(38\.830cqw \+ 22px - var\(--give, 0px\)\);/);
    const gives = [...look.matchAll(/--give: calc\((.*)\);/g)].map((m) => [...m[1].matchAll(/min\(([\d.]+)px - var\(--at\), 99 \* \(var\(--at\) - ([\d.]+)px\)\)/g)].map(([, foot, top]) => Number(foot) - Number(top)));
    expect(gives.map((g) => g.length)).toEqual([3, 3]);
    for (const most of gives.flat()) { expect(most).toBeGreaterThan(0); expect(most).toBeLessThanOrEqual(20); }
  });
  it("has each of them in the sleeve of its own room, in the colour its wall is", () => {
    const walls = readFileSync("app/globals.css", "utf8") + ["index", "Door", "Glass", "Panel"].map((f) => { try { return readFileSync(`components/rep/sets/${f}.tsx`, "utf8"); } catch { return ""; } }).join("") + readFileSync("lib/game-sets.ts", "utf8");
    for (const id of ["qa", "rush", "interview", "room"] as const) expect(walls.toLowerCase(), id).toContain(MENU[id].cover.toLowerCase());
  });
  it("has Upload beside the scores and not among the games, and says why when it is no use", () => {
    const [column, foot] = page.split("</section>");
    expect(column).not.toContain("/upload");
    expect(foot).toMatch(/<LinkRow href=\{wall\("\/upload"\) \?\? "\/upload"\} label=\{UPLOAD_ROW\} [^>]*off=\{online \? undefined : NEEDS_NET\} \/>\s*<LinkRow href=\{GAMES_LOG_HREF\}/);
    const row = renderToStaticMarkup(h(LinkRow, { href: "/upload", label: UPLOAD_ROW, off: NEEDS_NET }));
    expect(row).toMatch(/^<button type="button" aria-disabled="true"/);
    expect(row).toContain(NEEDS_NET);
    expect(row).not.toContain("href=");
  });
  it("has one way to start each game", () => {
    for (const to of ['href="/hostile"', 'href="/interview"']) expect(page.split(to)).toHaveLength(2);
    expect(page.match(/<BossKey\b/g)).toHaveLength(1);
  });
  /* how many times they have played is on the row that leads to them, as the rows on You say what is behind them */
  it("says how many scores are behind the row that leads to them, as many as the Log's games side lists, and never a nought", () => {
    const at = (day: number) => on(day).toISOString();
    /* a boss a week, however many goes it had; every round of Hostile Q&A; every round of a game; and nothing else */
    const rows = [
      { lesson_id: "boss:crispr", created_at: at(2) }, { lesson_id: "boss:el-nino", created_at: at(3) }, { lesson_id: "boss:crispr", created_at: at(10) },
      { lesson_id: HOSTILE_TAKE_ID, created_at: at(4) }, { lesson_id: HOSTILE_TAKE_ID, created_at: at(4) },
      { lesson_id: "game:qa:qa1", created_at: at(5) }, { lesson_id: "topic:t1", created_at: at(5) }, { lesson_id: null, created_at: at(6) },
    ];
    expect(gamesCount(rows)).toBe(5);
    /* not read is not none: null while it is read, and where there are none there is nothing to say */
    expect(gamesCount(null)).toBeNull();
    expect(gamesCount([{ lesson_id: "topic:t1", created_at: at(5) }])).toBeUndefined();
    expect(page).toMatch(/<LinkRow href=\{GAMES_LOG_HREF\} label=\{GAMES_LOG_LABEL\} value=\{played \? String\(played\) : undefined\} \/>/);
    const row = renderToStaticMarkup(h(LinkRow, { href: "/history?view=games", label: "Your game scores", value: "5" }));
    expect(row).toContain('<span class="aside">5</span>');
  });
  /* "3 rounds left" was said to somebody who could have none. */
  it("says once, over the games it is about, that they need an account, to somebody with none who has had theirs, and is otherwise the page that everybody has", () => {
    expect(GAMES_NEED_NAME).toBe("All but the pen one need an account. It’s\u00a0free.");
    expect(page).toContain("const left = walled ? GAMES_NEED_NAME : ");
    /* a sentence, so it is not at the end of the page's name, where a figure stands: it was two small grey lines there, and the page was 13 lower under them */
    expect(page).toMatch(/const fact = left && !walled \? figureFirst\(left\) : null;/);
    expect(page).toMatch(/\{walled \? <p className="games-need">\{left\}<\/p> : null\}/);
    expect(page.indexOf('className="games-need"')).toBeGreaterThan(page.indexOf("<BossKey "));
    expect(page.indexOf('className="games-need"')).toBeLessThan(page.indexOf('className="game-keys"'));
    expect(readFileSync("app/look/games.css", "utf8")).toMatch(/\.games-left \{[^}]*white-space: nowrap;/);
    expect(page.match(/line=\{(?:MENU\.\w+\.line|MENU\[id\]\.line)\} href=\{wall\(/g)).toHaveLength(3);
    expect(page).toMatch(/<BossKey [^>]*href=\{wall\("\/boss"\) \?\? "\/boss"\} \/>/);
    expect(page.match(/\{NEEDS_NAME\}|\? NEEDS_NAME/g)).toHaveLength(1);
    expect(page).not.toMatch(/>[^<]*Put your name on it/);
  });
});
