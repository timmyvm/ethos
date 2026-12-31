import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PREMIUM_IN_APP,
  carriesStore,
  checkoutHere,
  codeAccepted,
  codeHere,
  ladderHere,
  onSaleHere,
  portalHere,
  premiumOffered,
  priceHere,
  trialCopyOn,
} from "./app-money";
import { STORE_PLUGIN, storeAvailable } from "./native-store";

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
  it("is what the page asks, and while nothing is on sale About says what you get, and has no word about more", () => {
    const page = readFileSync("app/(marketing)/about/Price.tsx", "utf8"), plans = readFileSync("app/(marketing)/about/Plans.tsx", "utf8");
    expect(page).toMatch(/setHere\(priceHere\(isNativeApp\(\), process\.env\.NEXT_PUBLIC_CHECKOUT_OPEN === "1"\)\)/);
    expect(page).not.toMatch(/invite code|isn’t on sale/);
    expect(plans).toMatch(/const sells = useOnSale\(\);/);
    /* one panel has all there is about it, the price with it, and it is there only where it is sold */
    const [free, sold] = plans.split("const Premium = ");
    expect(free).toMatch(/\{sells \? <Premium adds=\{adds\} \/> : null\}/);
    expect(free.slice(free.indexOf("return (")).replace("<Premium adds={adds} />", "")).not.toMatch(/Premium|premium|<Price/);
    expect(sold.match(/<Price \/>/g)).toHaveLength(1);
    expect(sold).toContain("<dd>{premium}</dd>");
    expect(page.match(/formatAud\((FIRST|FLOOR)_PRICE_CENTS\)/g)).toHaveLength(2);
    expect(page.slice(page.indexOf('here === "web"'), page.indexOf('here === "app"'))).toMatch(/FIRST_PRICE_CENTS[\s\S]*FLOOR_PRICE_CENTS/);
  });
});

describe("onSaleHere: what every door to Premium asks first", () => {
  it("is where somebody can pay: a browser once Checkout is open, and a build of the app that carries the App Store's purchase", () => {
    expect(onSaleHere(false, true)).toBe(true);
    expect(onSaleHere(false, false)).toBe(false);
    for (const flag of [true, false]) {
      expect(onSaleHere(true, flag, true)).toBe(PREMIUM_IN_APP);
      /* a build with no store in it sells nothing, whatever the web does: it is the free plan's page and no more */
      expect(onSaleHere(true, flag, false)).toBe(false);
    }
  });
  it("asks the bridge whether the store is there, and answers as lib/native-store.ts does", () => {
    const shell = (platform: string, more: object) => ({ Capacitor: { isNativePlatform: () => platform !== "web", getPlatform: () => platform, ...more } });
    const listed = { PluginHeaders: [{ name: "LocalNotifications" }, { name: STORE_PLUGIN }] };
    for (const [w, there] of [
      [null, false],
      [{}, false],
      [shell("web", listed), false],
      [shell("ios", {}), false],
      [shell("ios", { PluginHeaders: [{ name: "LocalNotifications" }] }), false],
      [shell("ios", listed), true],
      [shell("ios", { isPluginAvailable: (name: string) => name === STORE_PLUGIN }), true],
    ] as const) {
      expect(carriesStore(w), JSON.stringify(w)).toBe(there);
      expect(storeAvailable(w ?? {}), JSON.stringify(w)).toBe(there);
    }
  });
  it("never sells where a page may not say what it costs", () => {
    for (const native of [true, false]) for (const flag of [true, false]) expect(onSaleHere(native, flag, true)).toBe(["web", "app"].includes(priceHere(native, flag)));
  });
  it("is the build's own answer where nobody passes one, and shut unset, as production is", () => {
    expect(onSaleHere(false)).toBe(false);
  });
  it("is asked the same way by every component, so the app and a browser hydrate the same page", () => {
    expect(readFileSync("lib/use-on-sale.ts", "utf8")).toMatch(/return onSaleHere\(useNativeApp\(\)\);/);
  });
});

describe("the web's payments", () => {
  it("keeps Stripe's portal, and keeping a plan that was cancelled, on the web only", () => {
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
