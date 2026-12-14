import { describe, expect, it } from "vitest";
import { PREMIUM_IN_APP, checkoutHere, codeHere, ladderHere, premiumOffered } from "./app-money";

/* Money in the app against the web (plan 3.1, Wave 0; P1 wires it in). */
describe("checkoutHere", () => {
  it("never opens Stripe in the app, with the flag on or off", () => {
    expect(checkoutHere(true, true)).toBe(false);
    expect(checkoutHere(true, false)).toBe(false);
  });

  it("follows the flag on the web", () => {
    expect(checkoutHere(false, true)).toBe(true);
    expect(checkoutHere(false, false)).toBe(false);
  });
});

describe("the web's own ways to Premium", () => {
  it("keeps the invite code and the price ladder on the web only", () => {
    expect(codeHere(false)).toBe(true);
    expect(codeHere(true)).toBe(false);
    expect(ladderHere(false)).toBe(true);
    expect(ladderHere(true)).toBe(false);
  });
});

describe("premiumOffered", () => {
  it("always offers Premium on the web", () => {
    expect(premiumOffered(false)).toBe(true);
  });

  it("offers it in the app on the target path, and fallback B is the one switch", () => {
    expect(PREMIUM_IN_APP).toBe(true);
    expect(premiumOffered(true)).toBe(PREMIUM_IN_APP);
  });
});
