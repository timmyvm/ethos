import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PAINS } from "@/content/portfolio";
import { traitForSaid } from "@/lib/lesson-up-next";

describe("the skill an answer points at", () => {
  it("is read off the answer itself, and is none where there was none", () => {
    for (const p of PAINS) expect([p.said, traitForSaid(p.said)]).toEqual([p.said, p.trait]);
    for (const none of [null, undefined, "", "something else"]) expect(traitForSaid(none)).toBeNull();
  });
});

/*
 * Every lesson is free (#269), and a first-time user still read the old gallery of
 * them as a paid course store. Nothing on the sheet they are in, or on a lesson's own
 * page, may wear the paid colour or the Premium mark, or a lock.
 */
describe("the lessons never look paid", () => {
  const root = path.resolve(__dirname, "..");
  for (const f of ["components/lessons/LessonsSheet.tsx", "app/lessons/[id]/page.tsx", "components/lessons/OneLesson.tsx", "components/lessons/SkillWalk.tsx", "components/record/Three.tsx"]) {
    it(`${f} wears no royal, no lock and no Premium mark`, () => {
      const src = readFileSync(path.join(root, f), "utf8");
      expect(src).not.toMatch(/\bplum-|--royal|--plum/);
      expect(src).not.toMatch(/PremiumMark|IconPremium|LockIcon|IconLock|usePlan/);
    });
  }
});
