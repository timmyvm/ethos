import { describe, expect, it } from "vitest";
import { PATH, pathItemById } from "@/content/path";
import { TRAITS } from "@/content/traits";
import { fitsPool, topicById, TOPICS } from "./topics";

/*
 * content/path.ts, the 1,645 practices the daily card used to draw from. Nothing
 * chooses from them any more: Talk opens the next practice of a lesson
 * (lib/next-practice.ts). They stay because recordings are filed by them and links
 * in old reminders carry them, so each has to go on opening what it opened.
 */
describe("the path", () => {
  /* Five traits, each walking its own twelve of the first sixty and
     then every topic since at its tier (#481): 165 at tier 1, 164 at
     tier 2. */
  it("is 1,645", () => {
    expect(PATH.length).toBe(1645);
  });

  it("gives every trait 165 at tier 1 and 164 at tier 2", () => {
    for (const t of TRAITS) {
      for (const [tier, want] of [[1, 165], [2, 164]] as const) {
        const n = PATH.filter((p) => p.trait === t.id && p.tier === tier).length;
        expect([t.id, tier, n]).toEqual([t.id, tier, want]);
      }
    }
  });

  it("has no two items sharing an id", () => {
    expect(new Set(PATH.map((p) => p.id)).size).toBe(PATH.length);
  });

  /*
   * The guard that makes the path affordable honest: nothing here is new
   * copy at the sentence level. Every prompt is a topic that already
   * shipped and was already reviewed.
   */
  it("takes every prompt from a topic that already existed", () => {
    for (const p of PATH) {
      const topic = TOPICS.find((t) => t.id === p.topicId);
      expect([p.id, topic?.prompt]).toEqual([p.id, p.prompt]);
    }
  });

  it("gives every item three tips and a title", () => {
    for (const p of PATH) {
      expect([p.id, p.tips.length]).toEqual([p.id, 3]);
      expect([p.id, p.tips.every((t) => t.trim().length > 0)]).toEqual([p.id, true]);
      expect([p.id, p.title.trim().length > 0]).toEqual([p.id, true]);
    }
  });

  /* Twelve angles a trait, taken in turn: no angle twice inside twelve
     days, and never the same angle on the same topic. */
  it("never repeats a title inside twelve days of one trait", () => {
    for (const t of TRAITS) {
      for (const tier of [1, 2] as const) {
        const items = PATH.filter((p) => p.trait === t.id && p.tier === tier);
        for (let i = 0; i + 12 <= items.length; i++) {
          const titles = items.slice(i, i + 12).map((p) => p.title);
          expect([t.id, tier, i, new Set(titles).size]).toEqual([t.id, tier, i, 12]);
        }
        const pairs = items.map((p) => `${p.title}|${p.topicId}`);
        expect(new Set(pairs).size).toBe(items.length);
      }
    }
  });

  it("finds one by id", () => {
    expect(pathItemById(PATH[7].id)?.title).toBe(PATH[7].title);
    expect(pathItemById("nope")).toBeNull();
  });
});

describe("the six a school account was given in place of a topic about a job (#489)", () => {
  it.each([
    ["pause-1-10", "t42"],
    ["pause-2-5", "t40"],
    ["repairs-2-4", "t27"],
    ["repairs-2-11", "t40"],
    ["pace-1-4", "t42"],
    ["range-2-10", "t27"],
  ])("%s-school still opens, on a topic somebody at school can answer", (id, topicId) => {
    const base = pathItemById(id)!;
    const item = pathItemById(`${id}-school`)!;
    expect(fitsPool(topicById(base.topicId)!, "school")).toBe(false);
    expect(fitsPool(topicById(topicId)!, "school")).toBe(true);
    expect(item).toMatchObject({ trait: base.trait, tier: base.tier, title: base.title, topicId, prompt: topicById(topicId)!.prompt });
    expect(item.tips).toHaveLength(3);
  });
});
