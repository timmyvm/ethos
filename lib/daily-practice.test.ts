import { describe, expect, it } from "vitest";
import { PATH } from "@/content/path";
import { LESSONS } from "@/content/lessons";
import { TOPICS } from "@/lib/topics";
import { recordingText, repKey, resolveRepConfig } from "@/lib/rep-config";
import { repHref } from "@/lib/rep-href";
import { tipLabel } from "@/lib/tip-labels";

/*
 * A link to one of the 1,645 practices of content/path.ts (E52). Nothing makes a new
 * one now (Talk opens a lesson, lib/next-practice.ts), and reminders already on a
 * phone hold them, so each still opens what it opened, with its own tips.
 */
const daily = (item: (typeof PATH)[number]) =>
  resolveRepConfig({ topic: item.topicId, item: item.id });

describe("Today’s practice on the recording screen", () => {
  it("leads every path item with its own tactic", () => {
    for (const item of PATH) {
      const c = daily(item);
      expect(c.tips[0], item.id).toBe(item.tips[0]);
      expect(tipLabel(c.tips[0]), item.id).toBe(tipLabel(item.tips[0]));
      expect(c.tips, item.id).toEqual(item.tips);
    }
  });

  it("heads with the practice's own title, and files the take as the topic's", () => {
    for (const item of PATH) {
      const c = daily(item);
      expect(recordingText(c), item.id).toEqual({ topic: item.prompt, heading: item.title });
      expect(c.lessonId, item.id).toBe(`topic:${item.topicId}`);
      expect(c.maxSeconds).toBe(90);
    }
  });

  it("ignores an item whose topic is not the one on screen", () => {
    const item = PATH[0];
    const other = TOPICS.find((t) => t.id !== item.topicId)!;
    const c = resolveRepConfig({ topic: other.id, item: item.id });
    expect(c.tips).not.toEqual(item.tips);
  });

  it("is carried on Start's address, and a new item resets the screen", () => {
    const item = PATH[0];
    const href = repHref({ topic: item.topicId, item: item.id });
    const u = new URL(href, "http://ethos.local");
    expect(u.searchParams.get("item")).toBe(item.id);
    expect(u.searchParams.get("topic")).toBe(item.topicId);
    const bare = new URL(repHref({ topic: item.topicId }), "http://ethos.local");
    expect(repKey(u.searchParams)).not.toBe(repKey(bare.searchParams));
    // An item never rides without its topic.
    expect(repHref({ lesson: "f1", item: item.id })).toBe("/rep?lesson=f1");
  });
});

/*
 * E50's guard: the heading over the tiles never repeats a tile. "Name
 * it once" over a tile reading "Name it once" says one thing twice and
 * leaves the screen a line short.
 */
describe("the heading over the tiles", () => {
  const faces = (tips: string[]) => tips.map((t) => tipLabel(t).toLowerCase());

  it("is never a tile's face on a lesson's recording", () => {
    for (const lesson of LESSONS) {
      lesson.practices.forEach((_, i) => {
        const c = resolveRepConfig({ lesson: lesson.id, q: String(i + 1) });
        const { heading } = recordingText(c);
        expect(faces(c.tips), `${lesson.id}:${i + 1} "${heading}"`).not.toContain(heading.toLowerCase());
      });
    }
  });

  it("is never a tile's face on Today’s practice", () => {
    for (const item of PATH) {
      const c = daily(item);
      const { heading } = recordingText(c);
      expect(faces(c.tips), `${item.id} "${heading}"`).not.toContain(heading.toLowerCase());
    }
  });
});

describe("a spun topic", () => {
  it("never says 'You didn't pick', and gives the length as its heading", () => {
    for (const t of TOPICS) {
      const c = resolveRepConfig({ topic: t.id });
      const { heading } = recordingText(c);
      expect(heading).toBe("Sixty to ninety seconds");
      expect(`${c.title} ${c.prompt}`).not.toMatch(/didn.t pick/i);
    }
  });
});
