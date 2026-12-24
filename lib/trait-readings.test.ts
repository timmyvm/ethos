import { describe, expect, it } from "vitest";
import { fmtRaw } from "./trait-readings";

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
