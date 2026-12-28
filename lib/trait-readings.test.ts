import { describe, expect, it } from "vitest";
import { PLACE_FROM, fmtRaw, placeWords } from "./trait-readings";

describe("fmtRaw", () => {
  it("keeps one decimal under ten and drops it above", () => {
    expect(fmtRaw(1.83)).toBe("1.8");
    expect(fmtRaw(155.4)).toBe("155");
    expect(fmtRaw(9.94)).toBe("9.9");
    expect(fmtRaw(9.97)).toBe("10");
  });
  /* "1.8 a minute, up from 1" is two kinds of number */
  it("keeps it on a whole one too, and only none at all is a bare nought", () => {
    expect(fmtRaw(2)).toBe("2.0");
    expect(fmtRaw(1)).toBe("1.0");
    expect(fmtRaw(0)).toBe("0");
    expect(fmtRaw(NaN)).toBe("0");
  });
});

describe("a percentile says which way is up, and what it is against (#471)", () => {
  const place = (id: Parameters<typeof placeWords>[0]["id"], percentile: number) => placeWords({ id, percentile });
  it("says where you sit in words, the right way up for every trait", () => {
    expect(place("fillers", 93)).toBe("Fewer ums than 93 in 100 people");
    expect(place("repairs", 60)).toBe("Fewer sentences started twice than 60 in 100 people");
    expect(place("pause", 58)).toBe("More clean pauses than 58 in 100 people");
    expect(place("range", 68)).toBe("More varied words than 68 in 100 people");
    expect(place("pace", 72)).toBe("Nearer an easy pace than 72 in 100 people");
  });
  it("never claims everyone or no one", () => {
    expect(place("fillers", 100)).toContain("than 99 in 100");
    expect(place("fillers", 0)).toContain("than 1 in 100");
  });
  it("is an estimate, from research and not from the people on Ethos", () => {
    expect(PLACE_FROM).toBe("Estimated from published research");
    for (const id of ["fillers", "repairs", "pause", "range", "pace"] as const) expect(place(id, 80)).not.toMatch(/leaderboard|rank|users|percentile/i);
  });
});
