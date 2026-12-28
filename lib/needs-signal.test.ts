import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { askedFor, needsSignal } from "./needs-signal";

describe("a page this phone never kept, with no signal", () => {
  it("says which one it is", () => {
    expect(needsSignal("/shop")).toBe("The Shop needs a signal");
    expect(needsSignal("/settings/account/email")).toBe("Your account needs a signal");
    expect(needsSignal("/settings/appearance/")).toBe("Settings need a signal");
    expect(needsSignal("/rep/6f1d2c3a?from=today")).toBe("That recording needs a signal");
    expect(needsSignal("/lesson/the-landing")).toBe("That lesson needs a signal");
    expect(needsSignal("/lessons")).toBe("The lessons need a signal");
    /* the practice interview goes by its first line, so it is never taken for the Premium game called Interview (lib/games-menu.ts) */
    expect(needsSignal("/interview")).toBe("Sell me this pen needs a signal");
    expect(needsSignal("/nothing/like/it")).toBe("That page needs a signal");
  });

  it("goes on to a page of this app and to nothing else", () => {
    expect(askedFor("?for=%2Frep%2F6f1d2c3a%3Ffrom%3Dtoday")).toBe("/rep/6f1d2c3a?from=today");
    for (const no of ["", "?for=", "?for=https%3A%2F%2Fexample.com", "?for=%2F%2Fexample.com", "?for=%2F%5Cexample.com", "?for=%2Foffline", "?for=%2Foffline%3Ffor%3D%2Fshop", "?for=javascript%3Aalert(1)"]) expect(askedFor(no), no).toBeNull();
  });

  it("names pages that are there", () => {
    const named = [...readFileSync("lib/needs-signal.ts", "utf8").matchAll(/^ {2}\["(\/[^"]+)"/gm)].map((m) => m[1]);
    expect(named.length).toBeGreaterThan(10);
    for (const p of named) expect(existsSync(`app${p}`) || existsSync(`app/(marketing)${p}`), p).toBe(true);
  });
});
