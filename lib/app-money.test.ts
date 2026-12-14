import { describe, expect, it } from "vitest";
import { PREMIUM_IN_APP, checkoutHere, codeAccepted, codeHere, ladderHere, portalHere, premiumOffered } from "./app-money";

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

describe("the web's payments", () => {
  it("keeps Stripe's portal and Keep my plan on the web only", () => {
    expect(portalHere(false)).toBe(true);
    expect(portalHere(true)).toBe(false);
  });
});

describe("codeAccepted", () => {
  const SAFARI =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
  const SHELL =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0";

  it("takes a code from a browser, and from a request with no agent", () => {
    expect(codeAccepted(SAFARI)).toBe(true);
    expect(codeAccepted(null)).toBe(true);
    expect(codeAccepted("")).toBe(true);
  });

  it("refuses one from the app's shell, whatever version it names", () => {
    expect(codeAccepted(SHELL)).toBe(false);
    expect(codeAccepted(SHELL.replace("EthosApp/1.0", "EthosApp/1.1"))).toBe(false);
  });
});
