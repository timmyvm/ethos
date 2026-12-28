import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RepRow } from "./client-data";
import { groovesOf, markWord } from "./life";

vi.mock("./supabase-browser", () => ({ supabaseBrowser: () => null, sessionToken: async () => null, currentSession: async () => null }));

/* The phone's own storage, by hand. */
const disk = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, String(v)), removeItem: (k: string) => void disk.delete(k) },
});
const { GROOVES_KEY, KEPT_STORE, forgetRecordings, held, heldFor, heldMark, resetHeld, restoreHeld } = await import("./held");
const { asHeard, heldGrooves, keepGrooves, keepLoud, packGrooves, unpackGrooves, weakestOf } = await import("./kept-grooves");

/*
 * The record on Today in the first frame of an open (lib/held.ts, rule 4). It is on the
 * phone between opens, so what is in it is somebody's: numbers and moments, and never a
 * word they said.
 */
const SAID = "So like the plan was basically to tell my manager about the redundancies on Friday";
const row = (n: number, over: Partial<RepRow> = {}): RepRow => ({
  id: `r${n}`, lesson_id: "lesson:the-landing:1", created_at: new Date(Date.UTC(2026, 10, 1) + n * 86_400_000).toISOString(), duration_s: 61.482,
  transcript: SAID, wpm: 145, filler_count: 2, fillers: [{ word: "um", t: 3.14159 }, { word: "uh", t: 30.2 }], pauses: [{ t: 12.3456, len: 1.25, kind: "pre" }],
  stars: 2, focus: SAID, strength: SAID, supply: { original: "like", upgrade: SAID, note: SAID }, ethos_index: 600, audio_path: `u/${n}.webm`,
  dimensions: { tier1: { repairs: 40 }, anchors: {}, tier2: null }, scorable: true, word_count: 120, distinct_words: 70, voice: Array.from({ length: 48 }, (_, i) => i), ...over,
}) as unknown as RepRow;
const rows = Array.from({ length: 100 }, (_, i) => row(i, i % 3 ? {} : { fillers: [{ word: "basically", t: 5 }] as RepRow["fillers"], voice: null }));

beforeEach(() => { disk.clear(); resetHeld(); heldFor("user-a"); });

describe("the record, kept between opens", () => {
  it("is drawn the same from the phone as from what was read", () => {
    const now = keepGrooves(rows, heldMark());
    expect(now.rows).toHaveLength(90);
    expect(now.rows.at(-1)!.id).toBe("r99");
    resetHeld();
    expect(restoreHeld("user-a")).toBe(true);
    const kept = heldGrooves()!;
    const ids = now.rows.map((r) => r.id);
    const [a, b] = [now, kept].map((from) => groovesOf(ids, from.rows));
    const seen = (g: (typeof a)[number]) => ({ hue: g.hue, nicks: g.nicks, quiet: g.bars.flatMap((v, i) => (v ? [] : [i])) });
    expect(b.map(seen)).toEqual(a.map(seen));
    /* a hundredth of a second is what is rounded off, and no bar is a hair taller for it */
    a.forEach((g, k) => g.bars.forEach((v, i) => expect(Math.abs(v - b[k].bars[i])).toBeLessThan(0.02)));
    expect(kept.weakest).toEqual(weakestOf(rows));
    expect(kept.weakest).toHaveLength(5);
  });

  it("keeps no word anybody said, and nothing about them but times, lengths and loudness", () => {
    keepGrooves(rows, heldMark());
    const text = disk.get(KEPT_STORE)!;
    for (const w of ["so", "like", "plan", "basically", "tell", "manager", "redundancies", "friday"]) expect(text.toLowerCase(), w).not.toMatch(new RegExp(`\\b${w}\\b`));
    expect(text).not.toMatch(/\bum\b|\buh\b|webm|transcript|dimensions/);
    expect(text.length, "a year of it is still small").toBeLessThan(60_000);
  });

  it("still calls the white marks what they are called once the rows are read", () => {
    const back = (r: RepRow[]) => unpackGrooves(JSON.parse(JSON.stringify(packGrooves({ rows: r, weakest: [] }))))!.rows;
    expect(markWord(back([row(1)]), 2)).toBe("ums");
    const said = (...words: string[]) => row(3, { fillers: words.map((word, t) => ({ word, t })) as RepRow["fillers"] });
    for (const words of [["um", "uh"], ["um", "like"], ["like", "like"], ["um", "basically", "like"], ["you know"]]) expect(markWord(back([said(...words)]), 2)).toBe(markWord([said(...words)], 2));
    expect(markWord(back([row(1), said("like")]), 2)).toBe("ums and likes");
    /* what a phone kept before there were four names */
    const old = JSON.parse(JSON.stringify(packGrooves({ rows: [said("um", "like")], weakest: [] })));
    old.r[0][5] = 0;
    expect(markWord(unpackGrooves(old)!.rows, 2)).toBe("filler words");
    expect(markWord(back([row(1, { fillers: [] })]), 1)).toBe("um");
  });

  it("leaves out one too short to score, which is on no record", () => {
    expect(keepGrooves([row(1), row(2, { scorable: false })], heldMark()).rows.map((r) => r.id)).toEqual(["r1"]);
  });

  it("goes with the next recording, a sign-out, and anybody else signing in", () => {
    keepGrooves(rows, heldMark());
    expect(held(GROOVES_KEY)).toBeDefined();
    forgetRecordings();
    expect(heldGrooves()).toBeNull();
    expect(disk.get(KEPT_STORE) ?? "").not.toContain("r99");
    keepGrooves(rows, heldMark());
    resetHeld();
    expect(restoreHeld("user-b")).toBe(false);
    expect(heldGrooves()).toBeNull();
    expect(disk.get(KEPT_STORE) ?? null).toBeNull();
  });

  it("is nothing kept in any other shape, never a record drawn wrong", () => {
    const good = JSON.parse(JSON.stringify(packGrooves({ rows: [row(1)], weakest: ["pause"] })));
    expect(unpackGrooves(good)).not.toBeNull();
    const at = (i: number, v: unknown) => ({ ...good, r: [good.r[0].map((x: unknown, k: number) => (k === i ? v : x))] });
    const wrong = [null, 7, {}, { w: [], r: null }, { ...good, w: ["pausing"] }, { ...good, r: [[1]] }, at(0, 7), at(1, "yesterday"), at(2, 7), at(3, "61"), at(4, [null]), at(6, [1]), at(7, ["loud"])];
    for (const raw of wrong) expect(unpackGrooves(raw), JSON.stringify(raw)?.slice(0, 80)).toBeNull();
  });
});

describe("the skill that needs most", () => {
  it("is off the newest recording that measured something, as far back as the reminder looks", () => {
    expect(weakestOf([])).toEqual([]);
    const flat = (n: number) => row(n, { scorable: false, word_count: 2, distinct_words: 2, transcript: "Um hello." });
    expect(weakestOf([row(1), flat(2)])).toEqual(weakestOf([row(1)]));
    expect(weakestOf([row(1), ...Array.from({ length: 29 }, (_, i) => flat(2 + i))])).toEqual(weakestOf([row(1)]));
    expect(weakestOf([row(1), ...Array.from({ length: 30 }, (_, i) => flat(2 + i))])).toEqual([]);
  });
});

describe("how loud it was, where the database keeps no such thing", () => {
  const voice = Array.from({ length: 48 }, (_, i) => (i * 7) % 90);
  it("is what the phone heard, so the groove on Today is the one they saw cut", () => {
    keepLoud("just-cut", voice);
    const [mute, own] = [row(1, { id: "just-cut", voice: null }), row(2, { voice: voice.map((v) => v + 1) })];
    expect(asHeard([mute, own]).map((r) => r.voice)).toEqual([voice, own.voice]);
    expect(groovesOf(["just-cut"], asHeard([mute]))[0].bars).toEqual(groovesOf(["just-cut"], [{ ...mute, voice }])[0].bars);
    /* and on the phone for the next open */
    keepGrooves([mute], heldMark());
    resetHeld();
    restoreHeld("user-a");
    expect(groovesOf(["just-cut"], heldGrooves()!.rows)[0].bars).toEqual(groovesOf(["just-cut"], [{ ...mute, voice }])[0].bars);
  });
  it("is never put over one the database has, or made up for one nobody heard", () => {
    keepLoud("read-back", voice);
    expect(asHeard([row(3, { id: "read-back", voice: [5, 6] })])[0].voice).toEqual([5, 6]);
    expect(asHeard([row(4, { voice: null })])[0].voice).toBeNull();
    keepLoud("nothing", null);
    expect(asHeard([row(5, { id: "nothing", voice: null })])[0].voice).toBeNull();
  });
});
