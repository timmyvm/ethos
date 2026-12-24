import { readFileSync } from "node:fs";
import { createElement as h, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PictureKey, PictureRow } from "@/components/press/PictureKey";
import { LinkRow } from "@/components/settings/Rows";
import { dayKey } from "./days";
import { askedIdsFrom, gameById, gameOfTheDay, GAMES, needsPremium, type Game } from "./games";
import {
  bossFact,
  dayState,
  freeAgainLine,
  hostileKey,
  lessonIdsNewestFirst,
  levelFact,
  MENU,
  NEEDS_NET,
  nextFreeDay,
  premiumAsk,
  premiumFact,
  roundsLeft,
  tomorrowLine,
  UPLOAD_ROW,
} from "./games-menu";
import { HOSTILE_FREE_ROUNDS, HOSTILE_TAKE_ID } from "./hostile";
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
    expect(levelFact(all, "rush", on(9))).toEqual({ say: "Mastered", tone: "good" });
  });
  it("is never said while it is unknown: unread, not loaded, or no clock yet", () => {
    expect(levelFact(null, "qa", NOW)).toBeNull();
    expect(levelFact("failed", "qa", NOW)).toBeNull();
    expect(levelFact([], "qa", null)).toBeNull();
  });
});

describe("the boss's fact", () => {
  it("is the number to beat, and then what came of it: no countdown, no days left (#486)", () => {
    expect(bossFact("open", 621)).toEqual({ say: "621 to beat", tone: "plain" });
    expect(bossFact("done", 621)).toEqual({ say: "Done this week", tone: "good" });
    expect(bossFact("beaten", 621)).toEqual({ say: "Beaten this week", tone: "gold" });
  });
  it("is not there on a first, or while anything about it is unread", () => {
    for (const last of [null, undefined]) expect(bossFact("open", last)).toBeNull();
    expect(bossFact(null, 621)).toBeNull();
  });
});

describe("Hostile Q&A's key", () => {
  const take = (hour: number, day = 6) => ({ lesson_id: HOSTILE_TAKE_ID, created_at: on(day, hour).toISOString() });
  const clock = (d: Date) => `${d.getHours()}:00`;
  it("counts what is left of the free rounds, of any 24 hours", () => {
    expect(hostileKey({ now: NOW, premium: false, rows: [] }).fact).toEqual({ say: `${HOSTILE_FREE_ROUNDS} rounds left`, tone: "plain" });
    expect(hostileKey({ now: NOW, premium: false, rows: [take(9), take(10)] }).fact?.say).toBe("1 round left");
    /* yesterday at noon is more than a day ago at six */
    expect(hostileKey({ now: NOW, premium: false, rows: [take(12, 5)] }).fact?.say).toBe("3 rounds left");
    expect(roundsLeft(2)).toBe("2 rounds left");
  });
  it("says when the next one opens once there are none, in the line and never as a lock", () => {
    const none = hostileKey({ now: NOW, premium: false, rows: [take(9), take(10), take(11)], clock });
    expect(none).toEqual({ line: "Next round tomorrow at 9:00", fact: null });
    expect(JSON.stringify(none)).not.toMatch(/Premium|locked/i);
  });
  it("has no count on Premium, and says nothing before the plan, the recordings and the clock are known", () => {
    for (const p of [{ premium: true, rows: [take(9), take(10), take(11)], now: NOW }, { premium: null, rows: [], now: NOW }, { premium: false, rows: null, now: NOW }, { premium: false, rows: [], now: null }]) {
      expect(hostileKey(p)).toEqual({ line: MENU.hostile.line, fact: null });
    }
  });
});

describe("the game of the day (the games plan, 12)", () => {
  it("is Interview on Friday 6 November and Speed rush tomorrow", () => {
    expect(gameOfTheDay(dayKey(NOW))).toBe("interview");
    expect(tomorrowLine(NOW)).toBe("Speed rush is free tomorrow");
    expect(tomorrowLine(on(7))).toBe("Interview is free tomorrow");
  });
  it("is open until today's round is taken, then says when it is free again", () => {
    const iv = game("interview");
    const today = dayKey(NOW);
    expect(dayState(iv, { dayKey: today, rows: [], now: NOW })).toBe("open");
    expect(dayState(iv, { dayKey: today, rows: [row(6, round("interview", 1))], now: NOW })).toBe("spent");
    // A round not measured still spends it: the lesson id is the record.
    expect(dayState(iv, { dayKey: today, rows: [row(6, null, "game:interview:iv2")], now: NOW })).toBe("spent");
    expect(nextFreeDay("interview", NOW)?.getDate()).toBe(8);
    expect(freeAgainLine("interview", NOW)).toBe("Free Sunday");
    expect(freeAgainLine("rush", NOW)).toBe("Free tomorrow");
    expect(freeAgainLine("qa", NOW)).toBeNull();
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

describe("a Premium game's fact", () => {
  const free = { premium: false, rounds: [] as LadderRow[], now: NOW };
  it("is Free today on its day, and when it is free again once it is played", () => {
    expect(premiumFact(game("interview"), free)).toEqual({ say: "Free today", tone: "now" });
    expect(premiumFact(game("interview"), { ...free, rounds: [row(6, round("interview", 1))] })).toEqual({ say: "Free Sunday", tone: "plain" });
  });
  it("is Premium on every other day, in royal, which is what it costs and not a lock", () => {
    expect(premiumFact(game("rush"), free)).toEqual({ say: "Premium", tone: "royal" });
  });
  it("is its level for somebody who has Premium: they are never told what they already have", () => {
    for (const g of GAMES.filter(needsPremium)) expect(premiumFact(g, { ...free, premium: true })).toEqual({ say: "Level 1", tone: "plain" });
  });
  it("is nothing while the plan is unread, so a paying account never sees the word go by (#146)", () => {
    expect(premiumFact(game("rush"), { ...free, premium: null })).toBeNull();
    expect(premiumFact(game("interview"), { ...free, premium: null })).toBeNull();
  });
});

/* "Premium opens everything" said neither what was pressed nor that it is free tomorrow. */
describe("what the Premium sheet says over a game that is not free today", () => {
  it("is the game's name, and the day it is theirs without paying", () => {
    expect(premiumAsk(game("rush"), NOW)).toEqual({ reason: "Speed rush", headline: "Speed rush, any day", taste: "With Premium, or play it free tomorrow.", first: "games" });
    /* today's own, once its round is taken */
    expect(premiumAsk(game("interview"), NOW).taste).toBe("With Premium, or play it free on Sunday.");
    for (let d = 1; d <= 14; d++) for (const g of GAMES.filter(needsPremium)) expect(premiumAsk(g, on(d)).taste).toMatch(/^With Premium, or play it free (tomorrow|on [A-Z][a-z]+day)\.$/);
  });
  it("has the row that was pressed first, and all of the others", () => {
    for (const first of ["games", "boss", "log"] as const) {
      expect(webGives(false, first).map((g) => g.id)[0]).toBe(first);
      expect(appGives(null, NOW, first).map((g) => g.id)[0]).toBe(first);
      expect(webGives(false, first).map((g) => g.id).sort()).toEqual(webGives(false).map((g) => g.id).sort());
    }
    /* what the app's sheet does not list (no iPhone records video) moves nothing */
    expect(appGives(null, NOW, "video")).toEqual(appGives(null, NOW));
  });
  it("is asked by the page, and by the boss's for a topic of their own", () => {
    expect(readFileSync("app/games/page.tsx", "utf8")).toContain("return setPaywall(premiumAsk(pressed, now));");
    /* and by the recorder's own key, on a game left open past its day */
    expect(readFileSync("app/rep/page.tsx", "utf8")).toContain("locked && game ? setPaywall(premiumAsk(game, new Date()))");
    const boss = readFileSync("app/boss/page.tsx", "utf8");
    expect(boss.match(/setPaywall\(ANY_TOPIC\)/g)).toHaveLength(2);
    expect(boss).toMatch(/headline: "Any topic you like", taste: "With Premium, or keep this one\.", first: "boss"/);
  });
});

describe("the draw's memory from the rounds", () => {
  it("hands drawFresh the asked ids newest first", () => {
    const rows = [row(1, null, "game:qa:qa3"), row(2, null, "game:qa:qa7"), row(3, null, "game:rush:ru1")];
    expect(askedIdsFrom(lessonIdsNewestFirst(rows), game("qa"))).toEqual(["qa7", "qa3"]);
  });
});

describe("what Games says (COPY-RULES)", () => {
  const lines = [...Object.values(MENU).flatMap((m) => [m.name, m.line]), UPLOAD_ROW, NEEDS_NET, tomorrowLine(NOW), freeAgainLine("interview", NOW)!, roundsLeft(3)];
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
  /* "Give your take. Demos cuts in" and "Take a side. Demos argues back" were read as one game, and so were two called an interview. */
  it("says what is different about doing each: no two lines share the word that tells them apart", () => {
    const small = /^(a|and|before|he|in|it|no|says|sell|the|then|this|to|your|me|hold|does)$/;
    const told = Object.values(MENU).map((m) => m.line.toLowerCase().match(/[a-z]+/g)!.filter((w) => !small.test(w) && w !== "demos"));
    for (const [i, one] of told.entries()) for (const two of told.slice(i + 1)) expect(one.filter((w) => two.includes(w)), `${one} | ${two}`).toEqual([]);
    expect(Object.values(MENU).filter((m) => /interview/i.test(`${m.name} ${m.line}`))).toHaveLength(1);
    expect(Object.values(MENU).filter((m) => /\bhe\b/i.test(m.line)).map((m) => m.name)).toEqual(["Sell me this pen"]);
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
  const draw = (p: Partial<ComponentProps<typeof PictureKey>>) => renderToStaticMarkup(h(PictureKey, { art: "x", title: "Q&A", line: "Give your take", ...p }));
  it("is a link when it goes to a page and a button when it does something", () => {
    expect(draw({ href: "/hostile" })).toMatch(/^<a class="choice pk"/);
    expect(draw({ href: "/hostile" })).toContain('href="/hostile"');
    expect(draw({ onClick: () => {} })).toMatch(/^<button type="button" class="choice pk"/);
  });
  it("says its fact in the colour of what kind of fact it is", () => {
    expect(draw({ fact: "Premium", tone: "royal" })).toMatch(/text-royal-ink">Premium</);
    expect(draw({ fact: "Done this week", tone: "good" })).toMatch(/text-good-ink">Done this week</);
    expect(draw({ fact: "Free today", tone: "now" })).toMatch(/text-ink">Free today</);
  });
  it("off is down and out of reach, and nothing opens: not even its page", () => {
    const off = draw({ href: "/hostile", off: true, line: NEEDS_NET });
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
  it("on the ground, with a key of its own at its end, it is not a key: a lip never sits inside a lip", () => {
    const flat = renderToStaticMarkup(h(PictureRow, { art: "x", title: "A freeze", line: "Keeps a day", end: "5" }));
    expect(flat).not.toMatch(/choice|<button|<a /);
  });
});

/** What the page may not do, read off its source: these were faults once. */
describe("the page", () => {
  const page = readFileSync("app/games/page.tsx", "utf8");
  it("takes every word and fact from here, so no state is worked out twice", () => {
    for (const f of ["hostileKey(", "premiumFact(", "levelFact(", "bossCardTopic("]) expect(page).toContain(f);
    expect(page).not.toMatch(/>\s*Premium\s*</);
  });
  it("counts the boss and Hostile from every recording, so a busy week never pushes one out of the count", () => {
    expect(page).toContain("fetchRepSpine()");
    expect(page).toMatch(/takeThisWeek\(spine, now\) !== null/);
  });
  it("never opens the Premium sheet for somebody whose plan is not known", () => {
    expect(page).toMatch(/if \(premium === null\) return;/);
    expect(page).toMatch(/off=\{stuck\}/);
  });
  it("has Upload beside the scores and not among the games, and says why when it is no use", () => {
    const [column, foot] = page.split('<section aria-label="Premium"');
    expect(column).not.toContain("/upload");
    expect(foot).toMatch(/<LinkRow href="\/upload" label=\{UPLOAD_ROW\} off=\{online \? undefined : NEEDS_NET\} \/>\s*<LinkRow href=\{GAMES_LOG_HREF\}/);
    const row = renderToStaticMarkup(h(LinkRow, { href: "/upload", label: UPLOAD_ROW, off: NEEDS_NET }));
    expect(row).toMatch(/^<button type="button" aria-disabled="true"/);
    expect(row).toContain(NEEDS_NET);
    expect(row).not.toContain("href=");
  });
  it("has one way to start each game", () => {
    for (const to of ['href="/hostile"', 'href="/interview"', 'href="/upload"']) expect(page.split(to)).toHaveLength(2);
    expect(page.match(/<BossKey\b/g)).toHaveLength(1);
  });
});
