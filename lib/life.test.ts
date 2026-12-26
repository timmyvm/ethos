import { describe, expect, it } from "vitest";
import { LESSONS } from "@/content/lessons";
import { SKILLS, grooveFor, groovesOf, isOnRecord, lifeOf, markWord, skillFor, type Filed, type Said } from "./life";
import { BAND, PER_RECORD } from "./record";

let day = 0;
const filed = (lesson_id: string | null, over: Partial<Filed> = {}): Filed => ({ id: `r${++day}`, created_at: new Date(Date.UTC(2026, 0, 1) + day * 86_400_000).toISOString(), lesson_id, ...over });
const said = (over: Partial<Said> = {}): Said => ({ ...filed("lesson:the-cold-open:1"), duration_s: 60, fillers: [], pauses: [], ...over });
const every = LESSONS.flatMap((l) => l.practices.map((_, i) => `lesson:${l.id}:${i + 1}`));

describe("a life of recordings", () => {
  it("starts somebody on the skill they said, and on Fillers if they said nothing", () => {
    expect(lifeOf([]).next).toMatchObject({ skill: "fillers", practice: 1, left: 9 });
    const pace = lifeOf([], { focus: "pace" });
    expect(pace.next.skill).toBe("pace");
    expect(pace.next.lesson.trait).toBe("pace");
    expect(pace).toMatchObject({ recordings: 0, gold: 0, cut: 0 });
  });

  it("takes somebody who only ever presses Talk through all forty five, nine of a skill at a time, and round again", () => {
    const rows: Filed[] = [];
    const order: string[] = [];
    for (let i = 0; i < 50; i++) {
      const { next } = lifeOf(rows, { focus: "pause", weakest: ["range", "pace"] });
      rows.push(filed(`lesson:${next.lesson.id}:${next.practice}`));
      order.push(next.skill);
    }
    expect(new Set(rows.slice(0, 45).map((r) => r.lesson_id))).toEqual(new Set(every));
    expect([0, 9, 18, 27, 36].map((i) => new Set(order.slice(i, i + 9)).size)).toEqual([1, 1, 1, 1, 1]);
    expect([0, 9, 18].map((i) => order[i])).toEqual(["pause", "range", "pace"]);
    expect(lifeOf(rows.slice(0, 45))).toMatchObject({ round: 1, recordings: 45, gold: 0, cut: 45 });
    expect(lifeOf(rows)).toMatchObject({ round: 1, recordings: 50, gold: 1, cut: 5 });
    expect(Object.values(lifeOf(rows).skills).reduce((a, b) => a + b)).toBe(5);
  });

  it("stays on a skill until its nine are done, even one they went to by themselves", () => {
    const rows = [filed("lesson:the-cold-open:1"), filed("lesson:change-gear:2")];
    expect(lifeOf(rows, { focus: "fillers" }).next).toMatchObject({ skill: "pace", practice: 1, left: 8 });
    expect(lifeOf(rows, { focus: "fillers" }).next.lesson.id).toBe("change-gear");
    expect(lifeOf([...rows, filed("topic:t4")], { focus: "fillers" }).next.skill).toBe("pace");
  });

  it("never counts the same practice twice towards a ring, and still puts both on the record", () => {
    const life = lifeOf([filed("lesson:the-cold-open:1"), filed("lesson:the-cold-open:1"), filed("lesson:the-cold-open:3")]);
    expect(life).toMatchObject({ recordings: 3, cut: 3 });
    expect(life.practices["the-cold-open"]).toEqual([1, 3]);
    expect(life.next).toMatchObject({ practice: 2, left: 7 });
  });

  it("leaves one too short to score off the record, and off the lesson", () => {
    expect(isOnRecord({ scorable: false })).toBe(false);
    for (const scorable of [true, null, undefined]) expect(isOnRecord({ scorable })).toBe(true);
    const life = lifeOf([filed("lesson:the-cold-open:1", { scorable: false }), filed("lesson:the-cold-open:2")]);
    expect(life).toMatchObject({ recordings: 1, cut: 1 });
    expect(life.practices["the-cold-open"]).toEqual([2]);
  });

  it("keeps every gold record as it was, whatever order the rows came in", () => {
    const rows = Array.from({ length: PER_RECORD * 2 + 3 }, () => filed("topic:t1"));
    const life = lifeOf([...rows].reverse());
    expect(life).toMatchObject({ gold: 2, cut: 3 });
    expect(life.golds.map((g) => g.length)).toEqual([PER_RECORD, PER_RECORD]);
    expect([...life.golds.flat(), ...life.on]).toEqual(rows.map((r) => r.id));
    /* a full one stays on until they next speak */
    expect(lifeOf(rows.slice(0, PER_RECORD))).toMatchObject({ gold: 0, cut: PER_RECORD });
  });

  it("colours a groove by what the recording was for, and by nothing else", () => {
    expect(skillFor("lesson:one-gear-down:2")).toBe("pace");
    expect(skillFor("practice:trait-range")).toBe("range");
    for (const id of [null, undefined, "topic:t4", "game:qa", "f1", "lesson:gone:1", "boss", "practice:nothing"]) expect(skillFor(id), String(id)).toBeNull();
    for (const k of SKILLS) expect(grooveFor(said({ lesson_id: `lesson:${LESSONS.find((l) => l.trait === k.id)!.id}:1` })).hue).toBe(k.hue);
    expect(grooveFor(said({ lesson_id: "topic:t4" })).hue).toBe("cream");
  });

  it("cuts a boss they beat in gold, by what came before it, and leaves the rest as they were", () => {
    const boss = (n: number, ethos_index: number) => said({ id: `b${n}`, created_at: `2026-12-0${n}T08:00:00Z`, lesson_id: "boss:crispr", mode: "boss", stars: 2, ethos_index });
    const rows = [boss(1, 600), boss(2, 640), boss(3, 610)];
    const life = lifeOf(rows);
    expect([...life.beaten]).toEqual(["b2"]);
    expect(groovesOf(life.on, rows, life.beaten).map((g) => g.hue)).toEqual(["cream", "gold", "cream"]);
    /* gold is its colour and nothing else about it */
    expect(groovesOf(["b2"], rows, life.beaten)[0]).toEqual({ ...grooveFor(rows[1]), hue: "gold" });
  });

  it("draws only what was stored: a mark an um, a gap a pause, and how loud it was where that was kept", () => {
    const g = grooveFor(said({ fillers: [{ word: "um", t: 1 }, { word: "like", t: 30 }, { word: "um", t: 900 }], pauses: [{ t: 10, len: 2 }, { t: 40, len: 0.4 }] }));
    expect(g.nicks).toHaveLength(2);
    expect(g.bars.filter((b) => !b).length).toBeGreaterThan(0);
    expect(g.bars[Math.floor((41 / 60) * 96)]).toBeGreaterThan(0);
    const loud = grooveFor(said({ voice: Array.from({ length: 48 }, (_, i) => (i < 24 ? 90 : 15)) }));
    expect(Math.min(...loud.bars.slice(0, 40))).toBeGreaterThan(Math.max(...loud.bars.slice(56)));
    const none = grooveFor(said({ fillers: null, pauses: null, duration_s: 0 }));
    expect(none.nicks).toHaveLength(0);
  });

  it("is the same groove on every screen, and leaves out one it has not read", () => {
    const rows = [said(), said(), said()];
    expect(groovesOf([rows[2].id, "not-read", rows[0].id], rows)).toEqual([grooveFor(rows[2]), grooveFor(rows[0])]);
    expect(grooveFor(rows[0]).bars).not.toEqual(grooveFor(rows[1]).bars);
  });

  it("calls the marks what they are", () => {
    expect(markWord([{ fillers: [{ word: "um", t: 1 }, { word: "Uh", t: 2 }] }], 2)).toBe("ums");
    expect(markWord([{ fillers: [{ word: "um", t: 1 }] }], 1)).toBe("um");
    expect(markWord([{ fillers: [{ word: "um", t: 1 }, { word: "like", t: 2 }] }], 2)).toBe("ums and likes");
    expect(markWord([{ fillers: [{ word: "like", t: 1 }] }], 1)).toBe("like");
    /* the first score anybody saw said "7 ums and likes" over "3 um, 3 basically, 1 like" */
    expect(markWord([{ fillers: [{ word: "um", t: 1 }, { word: "basically", t: 2 }, { word: "like", t: 3 }] }], 3)).toBe("filler words");
    expect(markWord([], 0)).toBe("ums");
  });

  it("has nine to a skill, or the ring would never close", () => {
    for (const k of SKILLS) expect(LESSONS.filter((l) => l.trait === k.id).flatMap((l) => l.practices)).toHaveLength(BAND);
  });
});
