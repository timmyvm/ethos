import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAINS } from "@/content/portfolio";
import type { RepRow } from "./client-data";
import { EMPTY_ANSWERS, writeOnboarding } from "./answers";
import { talkNow, todayHrefOn } from "./home";
import { weakestOf } from "./kept-grooves";
import { lifeOf } from "./life";
import { focusOf } from "./next-practice";
import { poolFor, poolForRow, poolHere } from "./pool";
import { resolveRepConfig } from "./rep-config";
import { TOPICS } from "./topics";

/*
 * One recording, whoever offers it. The record on Today, the command menu (and every
 * page that hands somebody back to practice) and the reminder each work out what is
 * next: the page from what it read, the menu from what this visit holds and this
 * phone's own answers, the server from the stored rows and the account's row. All
 * three have to open the same thing, and none may ask somebody who may be under 18
 * about a job (#489).
 *
 * Walked the way a person meets it: they press Talk, what they said is filed as what
 * the recorder filed it as, and they come back the next day.
 */
const visit = vi.hoisted(() => ({ spine: null as unknown[] | null, rows: null as unknown[] | null }));
vi.mock("./client-data", async (real) => ({ ...(await real<typeof import("./client-data")>()), heldSpine: () => visit.spine, heldReps: () => visit.rows }));
const { todayHrefHere } = await import("./today-here");

/** Every topic the school pool drops, read from the topics, not listed by hand. */
const NOT_SCHOOL = new Set(TOPICS.filter((t) => t.not?.includes("school")).map((t) => t.id));
const params = (href: string) => new URL(href, "http://ethos.local").searchParams;

/** A stored recording that measured something: `ums` and `wpm` move which skill needs most. */
const row = (lesson_id: string, at: Date, n: number, over: Partial<RepRow> = {}): RepRow => ({
  id: `r${n}`, lesson_id, created_at: at.toISOString(), duration_s: 62, transcript: Array.from({ length: 120 }, (_, i) => `word${i % 70}`).join(" "),
  wpm: 145, filler_count: 3, fillers: Array.from({ length: 3 }, (_, i) => ({ word: "um", t: i * 9 })), pauses: [{ t: 12, len: 1, kind: "pre" }],
  stars: 2, focus: null, strength: null, supply: null, ethos_index: 600, audio_path: null, dimensions: { tier1: { repairs: 0 }, anchors: {}, tier2: null }, mode: "daily", mods: [], ...over,
}) as unknown as RepRow;

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
});
afterEach(() => vi.unstubAllGlobals());

const PEOPLE = [
  ["someone under 18", { ageBand: "u18", goal: "present" }, "school"],
  ["someone who never gave an age", { ageBand: null }, "school"],
  ["a grown-up", { ageBand: "18_24", goal: "feet" }, "all"],
  ["somebody at work", { ageBand: null, context: "work" }, "work"],
] as const;

describe("what the record, the command menu and the reminder open", () => {
  for (const [who, given, pool] of PEOPLE) for (const pain of [PAINS[1].id, PAINS[3].id]) {
    it(`is one recording for ${who} who said "${pain}", every day for a hundred days, and one that fits them`, () => {
      const answers = { ...EMPTY_ANSWERS, ...given, pains: [pain] };
      writeOnboarding({ answers, done: true, synced: true });
      const account = { age_band: given.ageBand, context: "context" in given ? given.context : null };
      expect([poolHere(), poolForRow(account)]).toEqual([pool, pool]);
      const rows: RepRow[] = [];
      const skills = new Set<string>();
      for (let d = 0; d < 100; d++) {
        const now = new Date(2026, 10, 1 + d, 9);
        const life = lifeOf(rows, { focus: focusOf(answers.pains), weakest: weakestOf(rows) });
        const { talk, href: record } = talkNow(life.next, rows, now, { pool, goal: answers.goal });
        if (rows.length) {
          visit.spine = rows;
          visit.rows = rows;
          const menu = todayHrefHere(now);
          const reminder = todayHrefOn(rows, now, now.getTimezoneOffset(), { pool: poolForRow(account), focus: focusOf(answers.pains), goal: answers.goal, weakest: weakestOf(rows) });
          expect([d, menu, reminder]).toEqual([d, record, record]);
        }
        if (pool === "school") expect([d, NOT_SCHOOL.has(talk.topic.id)]).toEqual([d, false]);
        const q = params(record);
        const config = resolveRepConfig({ lesson: q.get("lesson"), q: q.get("q"), topic: q.get("topic"), pool });
        expect([d, config.prompt]).toEqual([d, talk.topic.prompt]);
        skills.add(talk.skill);
        rows.push(row(config.lessonId, now, d, { wpm: 120 + (d % 5) * 25, filler_count: d % 7 }));
      }
      expect(rows[0].lesson_id).toContain(`lesson:${lifeOf([], { focus: focusOf([pain]) }).next.lesson.id}:1`);
      expect(skills.size).toBe(5);
    });
  }

  it("is what the phone kept, in the menu, before this visit has read anything whole", () => {
    writeOnboarding({ answers: { ...EMPTY_ANSWERS, ageBand: "18_24" }, done: true, synced: true });
    visit.spine = null;
    visit.rows = null;
    expect(todayHrefHere()).toBe("/");
    /* the recordings are known and what they measured is not: the skill they are part way through needs no measuring */
    visit.spine = [row("lesson:the-landing:1", new Date(2026, 10, 1), 1)];
    expect(Object.fromEntries(params(todayHrefHere(new Date(2026, 10, 2))))).toEqual({ lesson: "the-landing", q: "2", ready: "1", back: "/" });
  });

  it("is ready to go on a day nobody has spoken, and not once they have, on the person's own calendar", () => {
    const rows = [row("lesson:the-landing:1", new Date("2026-11-03T22:30:00Z"), 1)];
    const who = { pool: "all" as const, focus: null };
    /* half past nine in the morning of the 4th in Melbourne, and still the 3rd in London */
    const later = new Date("2026-11-04T08:00:00Z");
    expect(params(todayHrefOn(rows, later, -660, who)).has("ready")).toBe(false);
    expect(params(todayHrefOn(rows, later, 0, who)).get("ready")).toBe("1");
  });
});

describe("the pool itself (#489)", () => {
  it("is read the same from the phone's answers and from the account's row", () => {
    for (const ageBand of [null, "u18", "18_24", "25_34", "35_plus"] as const) for (const context of [null, "class", "work", "social", "online"] as const) {
      writeOnboarding({ answers: { ...EMPTY_ANSWERS, ageBand, context }, done: true, synced: true });
      expect([ageBand, context, poolHere()]).toEqual([ageBand, context, poolForRow({ age_band: ageBand, context })]);
      expect(poolHere()).toBe(poolFor({ ...EMPTY_ANSWERS, ageBand, context }));
    }
  });
});
