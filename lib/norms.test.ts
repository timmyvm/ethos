import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NORMS } from "@/content/norms";
import { TRAITS } from "@/content/traits";
import { percentile } from "./percentile";

/**
 * The gate (#256). A percentile is a claim about the whole population,
 * so this file refuses to let one ship without something behind it.
 *
 * The failure this prevents is specific and it is the worst one
 * available: a distribution that was made up, shipped, and then looked
 * exactly like a working feature on a phone.
 */
describe("the norms", () => {
  it("has one for every trait", () => {
    for (const t of TRAITS) expect(NORMS[t.id]).toBeDefined();
  });

  /* To call one better than provisional, put its spread's source in docs/percentiles.md first. */
  it("never claims evidence it does not have", () => {
    for (const [id, n] of Object.entries(NORMS)) expect([id, n.quality]).toEqual([id, "provisional"]);
  });

  it("has what each rests on written down, with a link", () => {
    const doc = readFileSync("docs/percentiles.md", "utf8").split("## What each number in the code rests on")[1];
    for (const id of Object.keys(NORMS)) {
      const part = doc.split(/^### /m).find((p) => p.includes(`\`${id}\``)) ?? "";
      expect([id, part.includes("Assumptions:")]).toEqual([id, true]);
      if (id !== "range") expect([id, /https?:\/\/|doi/i.test(part)]).toEqual([id, true]);
    }
  });

  it("needs a band when it says it is banded, and not otherwise", () => {
    for (const [id, n] of Object.entries(NORMS)) {
      expect([id, n.direction === "band"]).toEqual([id, n.band !== undefined]);
      if (n.band) expect([id, n.band.lo < n.band.hi]).toEqual([id, true]);
    }
  });

  /* A distribution that puts nobody in the middle is a distribution
     fitted wrong, and it is invisible until somebody scores 98th on
     their first recording. */
  it("puts its own centre near the middle of the scale", () => {
    for (const [id, n] of Object.entries(NORMS)) {
      const centre =
        n.direction === "band"
          ? (n.band!.lo + n.band!.hi) / 2
          : n.shape === "lognormal"
            ? Math.exp(n.mu)
            : n.mu;
      const p = percentile(centre, n);
      const floor = n.direction === "band" ? 60 : 40;
      expect([id, p >= floor && p <= 100]).toEqual([id, true]);
    }
  });
});
