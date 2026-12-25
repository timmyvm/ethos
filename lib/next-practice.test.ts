import { describe, expect, it } from "vitest";
import { LESSONS, lessonFor } from "@/content/lessons";
import { GOALS, PAINS, type Pool } from "@/content/portfolio";
import { TRAITS, type TraitId } from "@/content/traits";
import { SKILLS, lifeOf, type Filed } from "./life";
import { cameFor, focusOf, lastTopicOf, practiceOf, standInFor, standing, talkHref, talkOf, topicIdOf, weakestFirst } from "./next-practice";
import { repKey, resolveRepConfig } from "./rep-config";
import { TOPICS, fitsPool, topicById } from "./topics";
import type { TraitReading } from "./trait-readings";

const reading = (id: TraitId, raw: number): TraitReading => ({ id, raw, percentile: 50, fraction: 0.5 });
const POOLS = ["all", "school", "work", "social", "online"] as const satisfies readonly Pool[];
const params = (href: string) => new URL(href, "http://ethos.local").searchParams;

let n = 0;
const filed = (lesson_id: string | null, over: Partial<Filed> = {}): Filed => ({ id: `r${++n}`, created_at: new Date(Date.UTC(2026, 0, 1) + n * 3_600_000).toISOString(), lesson_id, ...over });
/** Somebody who only ever presses Talk: what each press opened, and what the recorder filed it as. */
function talks(times: number, pool: Pool, who: { focus?: TraitId | null; weakest?: readonly TraitId[] } = {}) {
  const rows: Filed[] = [];
  return Array.from({ length: times }, () => {
    const talk = talkOf(lifeOf(rows, who).next, { pool, last: lastTopicOf(rows, pool) });
    const q = params(talkHref(talk));
    const config = resolveRepConfig({ lesson: q.get("lesson"), q: q.get("q"), topic: q.get("topic"), pool });
    rows.push(filed(config.lessonId));
    return { talk, config };
  });
}

/*
 * Talk is the front page's one key, so what it opens is the app. Every surface that
 * offers a recording goes through this file: the record, the command menu, both
 * reminders (lib/today-pool.test.ts holds them to one address).
 */
describe("what Talk opens", () => {
  it("is the next practice of a lesson, filed as that practice, on its own topic", () => {
    const [first] = talks(1, "all");
    expect(first.talk).toMatchObject({ practice: 1, skill: "fillers", swapped: false });
    expect(first.config.lessonId).toBe("lesson:the-cold-open:1");
    expect(first.config.prompt).toBe(first.talk.topic.prompt);
    expect(first.config.title).toBe("Your first sentence");
  });

  it("takes somebody who only ever presses Talk through all forty five, and then round again", () => {
    for (const pool of ["all", "school"] as const) {
      const said = talks(90, pool, { focus: "pace", weakest: ["range", "pause"] });
      const practice = (i: number) => said[i].config.lessonId.split(":").slice(0, 3).join(":");
      expect(new Set(Array.from({ length: 45 }, (_, i) => practice(i))).size).toBe(45);
      expect(new Set(Array.from({ length: 45 }, (_, i) => practice(45 + i))).size).toBe(45);
      expect(said[0].talk.skill).toBe("pace");
      expect(said[9].talk.skill).toBe("range");
    }
  });

  it("never asks the same thing twice running, and only then leaves a practice's own topic", () => {
    let stood = 0;
    for (const pool of POOLS) for (const focus of [null, ...SKILLS.map((k) => k.id)]) {
      const said = talks(90, pool, { focus });
      said.forEach(({ talk }, i) => {
        const own = lessonFor(talk.lesson, pool).practices[talk.practice - 1].topicId;
        const before = i ? said[i - 1].talk.topic.id : null;
        expect(talk.topic.id).not.toBe(before);
        expect(talk.swapped).toBe(own === before);
        expect(fitsPool(talk.topic, pool)).toBe(true);
        if (talk.swapped) stood++;
      });
    }
    /* Pausing ends on t3 and Restarts begins on it, so it does happen */
    expect(stood).toBeGreaterThan(0);
  });

  it("asks something else for a practice that has to be done again because it was too short", () => {
    const rows = [filed("lesson:the-cold-open:1", { scorable: false })];
    const talk = talkOf(lifeOf(rows).next, { pool: "all", last: lastTopicOf(rows, "all") });
    expect(talk).toMatchObject({ practice: 1, swapped: true });
    expect(talk.lesson.id).toBe("the-cold-open");
    expect(talk.topic.shape).toBe(topicById("t1")!.shape);
  });
});

describe("a topic they swapped to", () => {
  const next = lifeOf([]).next;
  it("keeps the lesson, its practice and its two tactics, and is what the recording is filed about", () => {
    const talk = talkOf(next, { pool: "all", swap: "t212" });
    const q = params(talkHref(talk, { ready: true }));
    expect(Object.fromEntries(q)).toEqual({ lesson: "the-cold-open", q: "1", topic: "t212", ready: "1", back: "/" });
    const config = resolveRepConfig({ lesson: q.get("lesson"), q: q.get("q"), topic: q.get("topic"), pool: "all" });
    const own = resolveRepConfig({ lesson: "the-cold-open", q: "1", pool: "all" });
    expect(config).toMatchObject({ lessonId: "lesson:the-cold-open:1:t212", title: own.title, prompt: topicById("t212")!.prompt });
    expect(config.tips.slice(0, 2)).toEqual(own.tips.slice(0, 2));
    /* and it counts for the lesson all the same */
    expect(lifeOf([filed(config.lessonId)]).practices["the-cold-open"]).toEqual([1]);
    expect(topicIdOf(config.lessonId, "all")).toBe("t212");
  });
  it("is another recording to the recorder, so it starts again on the new topic", () => {
    const [a, b] = [talkHref(talkOf(next, { pool: "all" })), talkHref(talkOf(next, { pool: "all", swap: "t212" }))].map((h) => repKey(params(h)));
    expect(a).not.toBe(b);
  });
  it("says nothing about a topic when it is the practice's own", () => {
    const own = talkOf(next, { pool: "all", swap: "t1" });
    expect(own.swapped).toBe(false);
    expect(params(talkHref(own)).has("topic")).toBe(false);
    expect(resolveRepConfig({ lesson: "the-cold-open", q: "1", topic: "t1", pool: "all" }).lessonId).toBe("lesson:the-cold-open:1");
  });
});

describe("what they came for", () => {
  const day = (d: number, h = 9) => new Date(2026, 5, d, h);
  /** somebody who talks once a day on whatever today asks, and what each day asked of them */
  const days = (goal: (typeof GOALS)[number]["id"] | null, many: number) => {
    const rows: Filed[] = [];
    return Array.from({ length: many }, (_, i) => {
      const now = day(i + 1), asks = cameFor(goal, rows, now, "all"), talk = talkOf(lifeOf(rows).next, { pool: "all", last: lastTopicOf(rows, "all"), asks });
      rows.push(filed(`lesson:${talk.lesson.id}:${talk.practice}${talk.swapped ? `:${talk.topic.id}` : ""}`, { created_at: now.toISOString() }));
      return talk;
    });
  };
  it("is their own four on the first four days they talk, and one more every second day after that", () => {
    for (const g of GOALS) {
      const said = days(g.id, 30).map((t) => t.topic);
      expect(said.slice(0, 4).map((t) => t.goal), g.label).toEqual([g.id, g.id, g.id, g.id]);
      said.slice(4).forEach((t, i) => expect([g.id, i, !!t.goal]).toEqual([g.id, i, i % 2 === 1]));
      /* all sixteen before any of them again */
      const real = said.filter((t) => t.goal).map((t) => t.id);
      expect(new Set(real.slice(0, 16)).size).toBe(16);
      expect(real[16]).toBe(real[0]);
    }
  });
  it("changes the topic and nothing else: the lessons go on in their order", () => {
    const lesson = (t: ReturnType<typeof talkOf>) => `${t.lesson.id}:${t.practice}`;
    expect(days("feet", 45).map(lesson)).toEqual(days(null, 45).map(lesson));
    expect(days(null, 45).some((t) => t.topic.goal)).toBe(false);
  });
  it("is asked once a day: one more today is the lesson's own", () => {
    const rows = [filed("lesson:the-cold-open:1:t366", { created_at: day(3, 8).toISOString() })];
    expect(cameFor("present", rows, day(3, 20), "all")).toBeNull();
    expect(cameFor("present", rows, day(4), "all")).toBe("t367");
    /* one they swapped away from is still to come */
    expect(cameFor("present", [filed("lesson:the-cold-open:1:t5", { created_at: day(3).toISOString() })], day(4), "all")).toBe("t366");
  });
  it("is nothing for somebody who never said", () => {
    for (const goal of [null, undefined]) expect(cameFor(goal, [], day(1), "all")).toBeNull();
  });
});

describe("the topic somebody talked about last", () => {
  it("is read from what the recording was filed as", () => {
    expect(topicIdOf("lesson:the-cold-open:2", "all")).toBe("t13");
    expect(topicIdOf("lesson:the-cold-open:2:t99", "all")).toBe("t99");
    expect(topicIdOf("topic:t40", "all")).toBe("t40");
    /* what a school pool was asked is not what the lesson says */
    expect(topicIdOf("lesson:closed-mouth:3", "school")).toBe("t262");
    for (const id of [null, undefined, "f1", "game:qa:q1", "boss:x", "lesson:gone:1"]) expect(topicIdOf(id, "all"), String(id)).toBeNull();
  });
  it("is the newest one's, in whatever order they come, too short or not", () => {
    const rows = [filed("topic:t5"), filed("topic:t6"), filed("topic:t7", { scorable: false })];
    expect(lastTopicOf([rows[2], rows[0], rows[1]], "all")).toBe("t7");
    expect(lastTopicOf([], "all")).toBeNull();
  });
  it("has a stand-in that is the same everywhere, of the same shape, that fits them, and that no lesson uses", () => {
    const taught = new Set(LESSONS.flatMap((l) => (["all", "school"] as const).flatMap((p) => lessonFor(l, p).practices.map((x) => x.topicId))));
    for (const pool of POOLS) for (const t of TOPICS) {
      const other = standInFor(t, pool);
      expect(other).toBe(standInFor(t, pool));
      expect([t.id, other.id === t.id, other.shape, fitsPool(other, pool), taught.has(other.id)]).toEqual([t.id, false, t.shape, true, false]);
    }
  });
});

describe("where a record starts, and where it goes next", () => {
  it("starts on the first thing they said they notice", () => {
    for (const p of PAINS) expect(focusOf([p.id, "fillers"])).toBe(p.trait);
    for (const none of [[], null, undefined, ["unsure"], ["not a pain"]]) expect(focusOf(none)).toBeNull();
  });
  it("puts the skill that needs most first, whatever units they are in", () => {
    expect(weakestFirst([reading("pace", 148), reading("fillers", 14), reading("pause", 3.5)])).toEqual(["fillers", "pause", "pace"]);
    expect(weakestFirst([])).toEqual([]);
    /* a tie goes by name, so a phone and the server cannot differ */
    expect(weakestFirst([reading("range", NaN), reading("pause", NaN), reading("fillers", NaN)])).toEqual(["fillers", "pause", "range"]);
  });
  it("opens a lesson they pick at the first of its three that is not done, and from the top once all are", () => {
    const l = LESSONS[0];
    expect([[], [1], [1, 3], [2, 3], [1, 2, 3]].map((done) => practiceOf(l, done))).toEqual([1, 2, 2, 1, 1]);
  });
});

describe("standing", () => {
  it("puts the population median in the middle", () => {
    expect(standing("fillers", 3)).toBeCloseTo(0.5, 1);
  });

  it("scores inside the pace band as clear", () => {
    expect(standing("pace", 145)).toBe(1);
    expect(standing("pace", 60)).toBeLessThan(0.5);
  });

  it("reads fewer fillers as better and more as worse", () => {
    expect(standing("fillers", 1)).toBeGreaterThan(standing("fillers", 6));
  });

  it("never leaves 0 to 1, whatever it is handed", () => {
    for (const t of TRAITS) {
      for (const raw of [0, 0.001, 1, 50, 5000, NaN, Infinity]) {
        const s = standing(t.id, raw);
        expect([t.id, raw, s >= 0 && s <= 1]).toEqual([t.id, raw, true]);
      }
    }
  });
});
