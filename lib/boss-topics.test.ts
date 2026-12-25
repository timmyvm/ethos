import { describe, expect, it } from "vitest";
import { findTopics, TOPIC_GROUPS } from "./boss-topics";
import { COLD_TOPICS } from "./cold-topics";

const rows = TOPIC_GROUPS.flatMap((g) => g.rows);

/* Fifty two bold names in alphabetical order, which said nothing to anybody who had not met them. */
describe("the boss's topics, to choose from", () => {
  it("has every one of them once, under five plain names", () => {
    expect(TOPIC_GROUPS.map((g) => g.name)).toEqual(["Money and power", "How the world works", "Bodies and minds", "History", "Ideas"]);
    expect(rows.map((r) => r.topic.id).sort()).toEqual(COLD_TOPICS.map((t) => t.id).sort());
    for (const g of TOPIC_GROUPS) expect(g.rows.length, g.name).toBeGreaterThanOrEqual(8);
  });

  it("says what each is in one short line, which is not its name and gives none of him away", () => {
    for (const { topic, line } of rows) {
      expect(line, topic.title).toBeTruthy();
      /* one line at 320 wide: node scripts/look-games.mjs fit measures them */
      expect(line.length, line).toBeLessThanOrEqual(38);
      expect(line, topic.title).not.toMatch(/\.$|\u2014|'|"/);
      expect(line).not.toMatch(/\b(gym|workout|drill|reps?|training)\b/i);
      expect(line.toLowerCase()).not.toContain(topic.title.toLowerCase().replace(/^the /, ""));
      for (const fact of [...topic.truth, ...topic.told]) expect(fact.toLowerCase()).not.toContain(line.toLowerCase());
    }
    expect(new Set(rows.map((r) => r.line)).size).toBe(rows.length);
  });

  it("is in order by what each is called, and \"The\" is not that", () => {
    const [money] = TOPIC_GROUPS;
    expect(money.rows.map((r) => r.topic.title).slice(4, 8)).toEqual(["Gerrymandering", "The Gini coefficient", "The Jevons paradox", "The market for lemons"]);
  });
});

describe("looking for one", () => {
  const found = (q: string) => findTopics(q).flatMap((g) => g.rows.map((r) => r.topic.title));
  it("finds it by its name, by what it is about, or by where it is", () => {
    expect(found("nino")).toEqual(["El Niño"]);
    expect(found("dunning kruger")).toEqual(["The Dunning–Kruger effect"]);
    expect(found("internet")).toEqual(["Submarine cables"]);
    expect(found("phone")).toEqual(["The Global Positioning System"]);
    expect(found("money").length).toBeGreaterThan(8);
  });
  it("is all of them for nothing, and nothing for what is not there", () => {
    expect(findTopics("  ")).toBe(TOPIC_GROUPS);
    expect(findTopics("pancakes")).toEqual([]);
  });
});
