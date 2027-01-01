import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dayKey } from "./days";
import { badgeOwed, coinsLine } from "./round-owed";
import type { RepRow, RepSpine } from "./client-data";
import type { AnalyzeResponse } from "@/app/api/analyze/route";

/*
 * Somebody played Hostile Q&A before anything else that day. Their day went from 11 to 12 and a badge was
 * on You, and the game told them neither.
 */
const NOW = new Date(2026, 11, 25, 9);
const at = (daysAgo: number) => new Date(2026, 11, 25 - daysAgo, 8).toISOString();
const row = (id: string, daysAgo: number, index: number) => ({ id, client_id: id, created_at: at(daysAgo), lesson_id: "topic:t1", duration_s: 62, wpm: 150, filler_count: 9, fillers: [], pauses: [], repair_count: 2, stars: 1, ethos_index: index, scorable: true, mode: "daily", transcript: "" });
const take = (id: string, ethosIndex: number, over = {}) => ({ repId: id, scorable: true, ethosIndex, metrics: { durationS: 62, fillers: [], pauses: [] }, ...over }) as unknown as AnalyzeResponse;

describe("what the opening of a round is owed", () => {
  it("is what the day paid, in the words the page of the stripe has", () => {
    expect(coinsLine({ granted: ["d"], cameBack: [] }, NOW)).toBe("+1 coin");
    expect(coinsLine({ granted: ["d"], cameBack: [dayKey(NOW)] }, NOW)).toBe("3 coins for coming back");
    expect(coinsLine({ granted: [], cameBack: [] }, NOW)).toBeNull();
  });

  it("is a badge, on the record it went on, where it won one and nowhere else", () => {
    const rows = [row("a", 3, 610), row("b", 2, 640), { ...row("now", 0, 812), lesson_id: "hostile-take" }];
    const owed = badgeOwed({ take: take("now", 812), lessonId: "hostile-take", reps: rows as unknown as RepRow[], spine: rows as unknown as RepSpine[], voice: null });
    expect(owed?.recordings).toBe(3);
    expect(owed?.note.turned).toEqual({ kind: "badge", id: "eight" });
    const plain = rows.map((r) => (r.id === "now" ? { ...r, ethos_index: 612 } : r));
    expect(badgeOwed({ take: take("now", 612), lessonId: "hostile-take", reps: plain as unknown as RepRow[], spine: plain as unknown as RepSpine[], voice: null })).toBeNull();
    /* one too short to score is not on the record */
    expect(badgeOwed({ take: take("now", 812, { scorable: false }), lessonId: "hostile-take", reps: rows as unknown as RepRow[], spine: rows as unknown as RepSpine[], voice: null })).toBeNull();
  });
});

describe("the page that owes it", () => {
  const page = readFileSync("app/hostile/page.tsx", "utf8");
  it("pays on the way out, whichever way that is, the stripe first and then the badge, and each of them once", () => {
    expect(page).toContain('if (going || pay("stripe") || pay("badge")) return;');
    expect(page).toContain("owed[what] = null;");
    /* and not between two rounds */
    expect(page).toContain("if (bank.current) debts.current.push(bank.current);");
  });
  it("reads what there was before anybody had said anything, and again for the next round", () => {
    expect(page).toContain("before.current = readBefore();");
    expect(page).toContain("b.owed = owed; before.current = readBefore();");
  });
  it("owes nothing once the support line has come up, and he has nothing on from there: nothing is won after words like those", () => {
    expect(page).toMatch(/if \(data\.support \|\| needsSupport\(data\.transcript\)\) \{\n {6}startAgain\(\);\n {6}setPlain\(true\);\n {6}setSupport\(true\);/);
    expect(page).toContain('const owes = (what: "stripe" | "badge") => (plain ? null : ');
    expect(page.match(/bare=\{plain\}/g)).toHaveLength(2);
    for (const f of ["Floor", "Verdict"]) {
      const drawn = readFileSync(`components/hostile/${f}.tsx`, "utf8");
      expect(drawn.match(/<Demos /g)!.length, f).toBe(drawn.match(/<Demos [^>]*bare=\{bare\}/g)!.length);
    }
  });

  it("owes it by the recorder's own rules", () => {
    const src = readFileSync("lib/round-owed.ts", "utf8");
    for (const rule of ["streakMoment(", "badgeNow(", "grooveNote(", "syncFreezes(", "momentShownOn()"]) expect(src).toContain(rule);
  });
});
