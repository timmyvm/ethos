import { describe, expect, it } from "vitest";
import { keptTile } from "./home-modes";
import { KEEP_FROM_S, keepable, keptClock, keptToday, type KeptTake } from "./kept-take";

const take = (id: string, keptOn: string, createdAt: number): KeptTake => ({
  id,
  href: "/rep?lesson=f1&from=today",
  name: "Today's practice",
  seconds: 34.2,
  keptOn,
  rep: { id, createdAt, audio: new Blob(["x"]), filename: "rep.webm", fields: { lessonId: "f1" }, owner: null },
});

describe("a recording kept (#551)", () => {
  it("keeps a take left from 10 seconds, never a game's round or the boss", () => {
    expect(KEEP_FROM_S).toBe(10);
    expect(keepable({ seconds: KEEP_FROM_S, game: false, boss: false })).toBe(true);
    expect(keepable({ seconds: 20, game: false, boss: false })).toBe(true);
    expect(keepable({ seconds: 9.9, game: false, boss: false })).toBe(false);
    expect(keepable({ seconds: 50, game: true, boss: false })).toBe(false);
    expect(keepable({ seconds: 50, game: false, boss: true })).toBe(false);
  });

  it("offers it until its midnight, the newest if two", () => {
    const takes = [take("a", "2026-12-03", 1), take("b", "2026-12-03", 2), take("c", "2026-12-02", 3)];
    expect(keptToday(takes, "2026-12-03")?.id).toBe("b");
    expect(keptToday([take("c", "2026-12-02", 3)], "2026-12-03")).toBeNull();
  });

  it("says its length as the recording clock does", () => {
    expect(keptClock(34.2)).toBe("0:34");
    expect(keptClock(75)).toBe("1:15");
  });

  it("is a row that opens the same practice to score it, its words plain", () => {
    const tile = keptTile(take("1733-f1-ab", "2026-12-03", 1));
    expect(tile.id).toBe("kept");
    expect(tile.href).toBe("/rep?lesson=f1&from=today&kept=1733-f1-ab");
    expect([tile.name, tile.subject, tile.line]).toEqual(["Recording kept", "0:34 of Today's practice", "Score it before midnight"]);
    expect(JSON.stringify(tile)).not.toMatch(/—|workout|drill|gym|\\brep\\b(?!\\?)/i);
  });
});
