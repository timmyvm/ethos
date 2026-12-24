import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PREMIUM_IN_APP,
  checkoutHere,
  codeAccepted,
  codeHere,
  ladderHere,
  portalHere,
  premiumOffered,
  priceHere,
  trialCopyOn,
} from "./app-money";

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

describe("priceHere: what About says Premium costs", () => {
  it("names our price only where somebody can pay it, and never in the app", () => {
    expect(priceHere(false, true)).toBe("web");
    expect(priceHere(false, false)).toBe("shut");
    for (const flag of [true, false]) expect(priceHere(true, flag)).toBe(PREMIUM_IN_APP ? "app" : "none");
  });
  it("is what the page asks, and the line it draws while Checkout is shut has no price in it", () => {
    const page = readFileSync("app/(marketing)/about/Price.tsx", "utf8");
    expect(page).toMatch(/setHere\(priceHere\(isNativeApp\(\), process\.env\.NEXT_PUBLIC_CHECKOUT_OPEN === "1"\)\)/);
    expect(page).toMatch(/here === "shut" \? "Premium isn’t on sale here yet\. Until it is, it’s by invite code\." : null/);
    expect(page.match(/formatAud\((FIRST|FLOOR)_PRICE_CENTS\)/g)).toHaveLength(2);
    expect(page.slice(page.indexOf('here === "web"'), page.indexOf('here === "shut"'))).toMatch(/FIRST_PRICE_CENTS[\s\S]*FLOOR_PRICE_CENTS/);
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

/* The one switch left over what the app's sheet says: the free trial can be taken back by itself. */
describe("trialCopyOn", () => {
  it("is on unset, as this build has it, and for any value but off", () => {
    expect(trialCopyOn()).toBe(true);
    expect(trialCopyOn(undefined)).toBe(true);
    expect(trialCopyOn("")).toBe(true);
    expect(trialCopyOn("on")).toBe(true);
  });

  it("off turns the trial copy off", () => {
    expect(trialCopyOn("off")).toBe(false);
    expect(trialCopyOn(" OFF ")).toBe(false);
  });
});

describe("the switch as a build inlines it", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  const load = async (env: Record<string, string>) => {
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    vi.resetModules();
    return import("./app-money");
  };

  it("NEXT_PUBLIC_APP_TRIAL_COPY: the trial is said unless it is off", async () => {
    expect((await load({})).trialCopyOn()).toBe(true);
    expect((await load({ NEXT_PUBLIC_APP_TRIAL_COPY: "off" })).trialCopyOn()).toBe(false);
  });

  it("moves nothing else: Premium in the app, and every answer about where money is taken", async () => {
    const m = await load({ NEXT_PUBLIC_APP_TRIAL_COPY: "off" });
    expect(m.PREMIUM_IN_APP).toBe(true);
    expect(m.premiumOffered(true)).toBe(true);
    expect(m.checkoutHere(true, true)).toBe(false);
    expect(m.ladderHere(true)).toBe(false);
    expect(m.portalHere(true)).toBe(false);
    expect(m.codeHere(true)).toBe(false);
  });

  it("the old sheet's switch is gone with the old sheet: no value of it changes anything", async () => {
    const names = Object.keys(await load({ NEXT_PUBLIC_APP_PAYWALL_V2: "off" }));
    expect(names.filter((n) => /v2/i.test(n))).toEqual([]);
  });
});
