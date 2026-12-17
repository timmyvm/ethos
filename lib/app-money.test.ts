import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PREMIUM_IN_APP,
  V2_SHELL,
  checkoutHere,
  codeAccepted,
  codeHere,
  ladderHere,
  paywallV2Here,
  paywallV2Mode,
  portalHere,
  premiumOffered,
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

/* Paywall v2's two switches (docs/paywall-v2/plan.md, section 6; WP4). */
describe("paywallV2Here", () => {
  const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
  const shell = (v: string) => `${IPHONE} EthosApp/${v}`;
  const SAFARI = `${IPHONE} Safari/604.1`;

  it("is v2 in every app shell with the flag unset, as this build has it, and never on the web (17 Dec: the 1.0.0 shell's sheet)", () => {
    // Under vitest NEXT_PUBLIC_APP_PAYWALL_V2 is unset: the build's own reading.
    for (const ua of [shell("1.0"), shell("1.0.1"), shell("2.0"), IPHONE, ""]) expect(paywallV2Here(true, ua)).toBe(true);
    for (const ua of [shell("1.0"), shell("1.0.1"), SAFARI, ""]) expect(paywallV2Here(false, ua)).toBe(false);
    expect(paywallV2Mode(undefined)).toBe("all");
    expect(paywallV2Mode(null)).toBe("all");
    expect(paywallV2Mode("")).toBe("all");
  });

  it("the rollback values give v1 in every shell", () => {
    for (const v of ["off", "OFF", " v1 ", "V1", "false", "0", "no"]) {
      expect(paywallV2Mode(v)).toBe("off");
      expect(paywallV2Here(true, shell("1.0"), paywallV2Mode(v))).toBe(false);
      expect(paywallV2Here(true, shell("1.0.1"), paywallV2Mode(v))).toBe(false);
    }
  });

  it("new-shell: off in the 1.0 shell, on in 1.0.1 and every later one", () => {
    expect(V2_SHELL).toBe("1.0.1");
    expect(paywallV2Here(true, shell("1.0"), "new-shell")).toBe(false);
    expect(paywallV2Here(true, shell("1.0.0"), "new-shell")).toBe(false);
    for (const v of ["1.0.1", "1.0.2", "1.0.10", "1.1", "2", "2.0.0"]) {
      expect(paywallV2Here(true, shell(v), "new-shell")).toBe(true);
    }
  });

  it("new-shell: off in an app whose agent names no version, or no shell", () => {
    expect(paywallV2Here(true, `${IPHONE} EthosApp/`, "new-shell")).toBe(false);
    expect(paywallV2Here(true, IPHONE, "new-shell")).toBe(false);
    expect(paywallV2Here(true, "", "new-shell")).toBe(false);
  });

  it("all: on in any app shell, the 1.0 shell included", () => {
    for (const ua of [shell("1.0"), shell("1.0.1"), IPHONE, ""]) expect(paywallV2Here(true, ua, "all")).toBe(true);
  });

  it("is never on the web, on any stage, whatever the agent says", () => {
    for (const mode of ["off", "new-shell", "all"] as const) {
      for (const ua of [SAFARI, shell("1.0.1"), shell("9.9")]) expect(paywallV2Here(false, ua, mode)).toBe(false);
    }
  });

  it("reads new-shell forgivingly, a rollback value as off, and anything else as the default, all", () => {
    expect(paywallV2Mode("new-shell")).toBe("new-shell");
    expect(paywallV2Mode(" ALL ")).toBe("all");
    expect(paywallV2Mode("New-Shell")).toBe("new-shell");
    for (const other of ["on", "1", "true", "v2", "newshell", "new_shell", "al"]) expect(paywallV2Mode(other)).toBe("all");
  });
});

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

describe("the switches as a build inlines them", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  const load = async (env: Record<string, string>) => {
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    vi.resetModules();
    return import("./app-money");
  };
  const SHELL_1_0 = "Mozilla/5.0 (iPhone) Mobile/15E148 EthosApp/1.0";
  const SHELL_1_0_1 = "Mozilla/5.0 (iPhone) Mobile/15E148 EthosApp/1.0.1";

  it("NEXT_PUBLIC_APP_PAYWALL_V2 unset: v2 in every app shell, v1 on the web", async () => {
    const m = await load({});
    expect(m.paywallV2Here(true, SHELL_1_0)).toBe(true);
    expect(m.paywallV2Here(true, SHELL_1_0_1)).toBe(true);
    expect(m.paywallV2Here(false, SHELL_1_0)).toBe(false);
    expect(m.trialCopyOn()).toBe(true);
  });

  it("NEXT_PUBLIC_APP_PAYWALL_V2=off or v1: v1 in every shell, the rollback", async () => {
    for (const flag of ["off", "v1"]) {
      const m = await load({ NEXT_PUBLIC_APP_PAYWALL_V2: flag });
      expect(m.paywallV2Here(true, SHELL_1_0)).toBe(false);
      expect(m.paywallV2Here(true, SHELL_1_0_1)).toBe(false);
      expect(m.paywallV2Here(false, SHELL_1_0)).toBe(false);
    }
  });

  it("NEXT_PUBLIC_APP_PAYWALL_V2=new-shell: v2 in 1.0.1, v1 in 1.0 and on the web", async () => {
    const m = await load({ NEXT_PUBLIC_APP_PAYWALL_V2: "new-shell" });
    expect(m.paywallV2Here(true, SHELL_1_0_1)).toBe(true);
    expect(m.paywallV2Here(true, SHELL_1_0)).toBe(false);
    expect(m.paywallV2Here(false, SHELL_1_0_1)).toBe(false);
  });

  it("NEXT_PUBLIC_APP_PAYWALL_V2=all: v2 in every shell, v1 on the web", async () => {
    const m = await load({ NEXT_PUBLIC_APP_PAYWALL_V2: "all" });
    expect(m.paywallV2Here(true, SHELL_1_0)).toBe(true);
    expect(m.paywallV2Here(false, SHELL_1_0)).toBe(false);
  });

  it("NEXT_PUBLIC_APP_TRIAL_COPY=off: no trial copy, and v2's stage untouched", async () => {
    const m = await load({ NEXT_PUBLIC_APP_TRIAL_COPY: "off", NEXT_PUBLIC_APP_PAYWALL_V2: "all" });
    expect(m.trialCopyOn()).toBe(false);
    expect(m.paywallV2Here(true, SHELL_1_0)).toBe(true);
  });

  it("neither switch moves Premium in the app, or any other answer here", async () => {
    const m = await load({ NEXT_PUBLIC_APP_PAYWALL_V2: "all", NEXT_PUBLIC_APP_TRIAL_COPY: "off" });
    expect(m.PREMIUM_IN_APP).toBe(true);
    expect(m.premiumOffered(true)).toBe(true);
    expect(m.checkoutHere(true, true)).toBe(false);
    expect(m.ladderHere(true)).toBe(false);
    expect(m.codeHere(true)).toBe(false);
  });
});
