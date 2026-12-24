import { describe, expect, it } from "vitest";
import { LESSONS, lessonById, lessonFor } from "@/content/lessons";
import { TRAITS } from "@/content/traits";
import { ALL_DONE, MEASURES, doneOf, lessonView, nextOf, ringsLabel } from "./lesson-view";
import { lifeOf, type Filed } from "./life";
import { resolveRepConfig } from "./rep-config";

/*
 * One lesson's own page. It says what the sheet under Today's record says, off the
 * same recordings, and what is beside a practice is what the recorder will ask.
 */
let n = 0;
const filed = (lesson_id: string | null, over: Partial<Filed> = {}): Filed => ({ id: `r${++n}`, created_at: new Date(Date.UTC(2026, 0, 1) + n * 3_600_000).toISOString(), lesson_id, ...over });
const lesson = lessonById("the-landing")!;
const view = (rows: Filed[] | null, over: Partial<Parameters<typeof lessonView>[1]> = {}) => lessonView(lesson, { filed: rows, pool: "all", back: "/lessons/the-landing", ...over });
const asks = (href: string) => { const q = new URL(href, "http://ethos.local").searchParams; return resolveRepConfig({ lesson: q.get("lesson"), q: q.get("q"), topic: q.get("topic"), pool: "all" }); };
const every = LESSONS.flatMap((l) => l.practices.map((_, i) => `lesson:${l.id}:${i + 1}`));

describe("what is done of a lesson", () => {
  it("is what the sheet under the record counts, for every lesson, wherever they are", () => {
    const rows = [filed("lesson:the-landing:2"), filed("lesson:the-landing:2:t40"), filed("lesson:closed-mouth:1"), filed("lesson:the-landing:3", { scorable: false })];
    for (const l of LESSONS) expect([l.id, doneOf(rows, l)]).toEqual([l.id, lifeOf(rows).practices[l.id]]);
    expect(doneOf(rows, lesson)).toEqual([2]);
  });
  it("is all of it on the recording that finishes the forty five, and starts again with the next", () => {
    const all = every.map((id) => filed(id));
    expect(doneOf(all, lesson)).toEqual([1, 2, 3]);
    expect(doneOf([...all, filed("lesson:closed-mouth:1")], lesson)).toEqual([]);
  });
});

describe("the page", () => {
  it("says nothing it does not know: no nought, nothing next and nowhere to go until it is read", () => {
    const v = view(null, { pool: null });
    expect(v).toMatchObject({ done: null, all: false });
    expect(v.practices.map((p) => [p.next, p.done, p.href])).toEqual([[false, false, null], [false, false, null], [false, false, null]]);
  });
  it("still opens all three where what they have done could not be read", () => {
    const v = view(null);
    expect(v.done).toBeNull();
    for (const p of v.practices) expect(asks(p.href!).lessonId).toBe(`lesson:the-landing:${p.n}`);
  });
  it("starts the first that is not done, and files it as that practice", () => {
    const v = view([filed("lesson:the-landing:1")]);
    expect(v.practices.map((p) => [p.done, p.next])).toEqual([[true, false], [false, true], [false, false]]);
    expect(v.done).toBe(1);
    expect(asks(v.practices[1].href!)).toMatchObject({ lessonId: "lesson:the-landing:2", prompt: v.practices[1].topic });
  });
  it("comes back here afterwards", () => {
    for (const p of view([]).practices) expect(new URL(p.href!, "http://ethos.local").searchParams.get("back")).toBe("/lessons/the-landing");
  });
  it("only the last is said from memory", () => {
    expect(view([]).practices.map((p) => p.memory)).toEqual([false, false, true]);
  });
  it("once all three are done says so, and Again goes round: the one they did longest ago", () => {
    const rows = [filed("lesson:the-landing:2"), filed("lesson:the-landing:3"), filed("lesson:the-landing:1")];
    expect(view(rows)).toMatchObject({ done: 3, all: true });
    expect(nextOf(rows, lesson, [1, 2, 3])).toBe(2);
    rows.push(filed("lesson:the-landing:2"));
    expect(view(rows).practices.find((p) => p.next)?.n).toBe(3);
    expect(ALL_DONE).toBe(`All ${lesson.practices.length} done`);
  });
  it("says what they talked about beside one that is done, and opens that again", () => {
    const v = view([filed("lesson:the-landing:1:t40"), filed("lesson:closed-mouth:1")]);
    const c = asks(v.practices[0].href!);
    expect(c.lessonId).toBe("lesson:the-landing:1:t40");
    expect(v.practices[0].topic).toBe(c.prompt);
    expect(v.practices[0].topic).not.toBe(lesson.practices[0].prompt);
  });
  it("never asks what they have just talked about, and what is on the page is what the recorder asks", () => {
    const own = lesson.practices[0].topicId;
    const v = view([filed(`topic:${own}`)]);
    expect(v.practices[0].topic).not.toBe(lesson.practices[0].prompt);
    for (const p of v.practices) expect(asks(p.href!).prompt, String(p.n)).toBe(p.topic);
  });
  it("shows a school pool the topics that pool is given (#492)", () => {
    const l = lessonById("closed-mouth")!;
    const v = lessonView(l, { filed: [], pool: "school", back: "/x" });
    expect(v.practices.map((p) => p.topic)).toEqual(lessonFor(l, "school").practices.map((p) => p.prompt));
    expect(lessonView(l, { filed: null, pool: null, back: "/x" }).practices.map((p) => p.topic)).toContain(null);
  });
  it("points at the newest recording of each, never one too short to count", () => {
    const [a, b, short] = [filed("lesson:the-landing:1"), filed("lesson:the-landing:1"), filed("lesson:the-landing:1", { scorable: false })];
    expect(view([a, b, short]).practices[0].rep).toBe(b.id);
    expect(view([short]).practices[0]).toMatchObject({ rep: null, done: false });
  });
});

describe("its words", () => {
  it("there are fifteen of three, which is what they say", () => {
    expect(LESSONS).toHaveLength(15);
    for (const l of LESSONS) expect(l.practices, l.id).toHaveLength(3);
  });
  it("tells somebody who cannot see the record how much of it is done", () => {
    expect(ringsLabel({ done: 0, all: false })).toBe("0 of 3 practices done");
    expect(ringsLabel({ done: 3, all: true })).toBe("All 3 practices done");
  });
  it("names what each skill's number is of, in plain words", () => {
    for (const t of TRAITS) expect(MEASURES[t.id], t.id).toMatch(/^[a-z][a-z ]+$/);
    expect(MEASURES.repairs).toContain("sentence restarts");
  });
});
