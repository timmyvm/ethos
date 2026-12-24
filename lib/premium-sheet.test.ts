import { readFileSync, readdirSync } from "node:fs";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { GIVE_ART } from "@/components/premium/Gives";
import { Price } from "@/components/premium/Price";
import { PriceLine, barHeight, monthForKey, TALL } from "@/components/premium/PriceLine";
import { FIRST_PRICE_CENTS, LADDER_CENTS } from "./pricing";
import { APP, PLAN, WEB, html, read } from "./test-stubs/premium-sheets";

/**
 * How the sheets about money behave, whatever they look like: which one is drawn
 * where, that each has one way on, that nothing on them was earned, that Demos is
 * never beside a price, and that nothing is sold twice. What they say is
 * lib/premium-words.test.ts.
 */
const src = (f: string) => readFileSync(f, "utf8");
/** Comments out, so the reason for a rule can be written beside the code it holds. */
const code = (f: string) => src(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const DOOR = code("components/Paywall.tsx");
const BUYS = code("components/premium/AppSheet.tsx");
const SAYS = code("components/premium/AppPages.tsx");
const CSS = src("app/globals.css");
const EVERY = [...Object.entries(WEB).map(([k, el]) => [`web ${k}`, el] as const), ...Object.entries(APP).map(([k, el]) => [`app ${k}`, el] as const)];

describe("which sheet (components/Paywall.tsx; App Review 3.1.1)", () => {
  it("is decided once, as it opens: ours on the web, the App Store's where it sells, and one that sells nothing anywhere else", () => {
    expect(DOOR).toMatch(/const \[where\] = useState\(\(\) => \(!isNativeApp\(\) \? "web" : storeAvailable\(\) && premiumOffered\(true\) \? "app" : "closed"\)\);/);
    expect(DOOR).toMatch(/if \(where === "web"\) return <WebSheet /);
    expect(DOOR).toMatch(/if \(where === "app"\) return <AppSheet /);
    expect(DOOR.match(/<WebSheet\b/g)).toHaveLength(1);
    expect(DOOR.match(/<AppSheet\b/g)).toHaveLength(1);
  });

  it("the app's knows nothing of Stripe, a code or a price of ours: every price on it is StoreKit's", () => {
    for (const half of [BUYS, SAYS]) {
      expect(half).not.toMatch(/checkoutHere|startCheckout|openPortal|ladderHere|\/api\/redeem|PriceLine|WebSheet|WebPages/);
      expect(half).not.toMatch(/lib\/pricing|formatAud|FIRST_PRICE|LADDER_CENTS/);
    }
    expect(SAYS).toMatch(/product\.displayPrice/);
    for (const f of [BUYS, SAYS, code("lib/paywall-v2-copy.ts")]) expect(f).not.toMatch(/\$0\b|\b0\.00\b/);
  });

  it("the web asks where it is again at the press, so whatever drew the key, the app never reaches Stripe or a code", () => {
    const web = code("components/premium/WebSheet.tsx");
    expect(web).toMatch(/const inApp = isNativeApp\(\);\s*if \(!checkoutHere\(inApp, CHECKOUT_OPEN\)\) \{\s*if \(codeHere\(inApp\)\) openCode\(\);\s*return;\s*\}/);
    expect(web).toMatch(/if \(phase === "busy" \|\| !portalHere\(isNativeApp\(\)\)\) return;/);
    expect(web).toMatch(/if \(!code\.trim\(\) \|\| redeeming \|\| !codeHere\(isNativeApp\(\)\)\) return;/);
  });
});

describe("a code that is accepted after its sheet has been put away", () => {
  it("is said by the page it was over reading again: never by a sheet that has gone, and never under somebody who has moved on or is in the middle of something", () => {
    const web = code("components/premium/WebSheet.tsx");
    const yes = web.slice(web.indexOf('keptCode = "";\n      field'), web.indexOf("The server didn’t answer. Try again."));
    expect(yes).toMatch(/forgetProfile\(\);\s*if \(!gone\.current\) \{[\s\S]*setUnlocked\(true\);\s*return;\s*\}\s*if \(!onUnlocked && window\.location\.pathname === over\) moveOn\(\);/);
    expect(web).toMatch(/onLeave=\{\(\) => \{\s*gone\.current = true;\s*attempts\.abandon\(\);\s*\}\}/);
  });
});

describe("the way out of a purchase", () => {
  const keys = (el: Parameters<typeof html>[0]) => [...html(el).matchAll(/<(?:button|a)[^>]*class="key[^"]*"[^>]*data-tone="(\w+)"[^>]*>(.*?)<\/(?:button|a)>/g)].map((m) => `${m[1]}: ${m[2].replace(/<[^>]+>/g, "")}`);
  it("is a key of its own under the one that buys, on the web and in the app, never the last of a row of small links", () => {
    for (const el of [APP.trial, APP.noTrial, APP.loading, APP.failed, APP.noProduct]) expect(keys(el).slice(-3)).toEqual([expect.stringMatching(/^card: /), "quiet: Restore", "quiet: Not now"]);
    expect(keys(WEB.rest).at(-1)).toBe("quiet: Not now");
  });
  it("what the key agrees to is over it and always in sight: the price, how it renews and ends, and the two documents (App Review 3.1.2)", () => {
    for (const el of [APP.trial, APP.noTrial, APP.failed]) {
      const foot = html(el).split('class="shelf ')[1];
      const at = ['data-look="paywall-terms"', "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/", 'href="/privacy"', 'data-look="paywall-subscribe"', ">Restore<"].map((s) => foot.indexOf(s));
      expect(at.every((i) => i > 0)).toBe(true);
      expect([...at].sort((a, b) => a - b)).toEqual(at);
    }
  });
});

describe("the one coloured ground (DESIGN.md: royal means paid)", () => {
  it("every state of it stands on royal, and has one white key and no orange one", () => {
    for (const [name, el] of EVERY) {
      const drawn = html(el);
      expect(drawn, name).toMatch(/class="[^"]*\broyal\b/);
      expect(drawn.match(/data-tone="card"/g), name).toHaveLength(1);
      expect(drawn, name).not.toMatch(/data-tone="(go|royal|good|gold|bad)"/);
    }
  });

  it("your plan is not being sold: the page's own ground, and at most one orange key", () => {
    for (const [name, el] of Object.entries(PLAN)) {
      expect(html(el), name).not.toMatch(/\broyal\b(?!-)/);
      expect((html(el).match(/data-tone="go"/g) ?? []).length, name).toBeLessThanOrEqual(1);
    }
    expect(code("components/premium/PremiumHave.tsx")).not.toMatch(/royal|coloured/);
  });

  it("nothing on it was earned: no green anywhere, and what is gold on a picture is silver here", () => {
    const hue = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
      const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
      if (d < 0.25) return null;
      return (60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4)) % 360;
    };
    const drawn = Object.values(GIVE_ART).map((art) => html(createElement("i", null, art))).join("");
    const fills = [...new Set([...drawn.matchAll(/(?:fill|stroke)="(#[0-9a-f]{6})"/g)].map((m) => m[1]))];
    expect(fills.length).toBeGreaterThan(8);
    const earned = fills.filter((f) => { const h = hue(f); return h !== null && ((h > 38 && h < 70) || (h > 90 && h < 165)); });
    for (const f of earned) expect(CSS, f).toContain(`.royal [fill="${f}"]`);
    for (const [name, el] of EVERY) expect(html(el), name).not.toMatch(/\b(text|bg|border)-(good|gold)\b|--good|--gold/);
  });

  it("there is nothing to hurry anybody: no clock, no countdown, no crossed-out price", () => {
    for (const f of ["components/premium/WebPages.tsx", "components/premium/AppPages.tsx"]) expect(code(f)).not.toMatch(/setInterval|countdown|line-through|<del|<s>/i);
  });
});

describe("Demos on it", () => {
  it("comes once, when it is true, and is never beside a price", () => {
    for (const [name, el] of EVERY) {
      const him = (html(el).match(/data-demos=/g) ?? []).length;
      expect(him, name).toBe(/ in(Trial\w*)?$/.test(name) ? 1 : 0);
      if (him) expect(read(el, true).join(" "), name).not.toMatch(/\$\d/);
    }
    for (const [name, el] of Object.entries(PLAN)) expect(html(el), name).not.toMatch(/data-demos=/);
    expect(code("components/premium/Moments.tsx")).not.toMatch(/<Demos\b/);
  });

  it("whoever is on the page under it steps off while he is up", () => {
    const win = code("components/premium/Win.tsx");
    expect(win).toMatch(/if \(!on\) return;\s*document\.documentElement\.setAttribute\("data-premium-moment", ""\);\s*return \(\) => document\.documentElement\.removeAttribute\("data-premium-moment"\);/);
    expect(CSS).toMatch(/:root\[data-premium-moment\] \.demos:not\(\.win \.demos\) \{ visibility: hidden; \}/);
  });

  it("the way on comes last: Done is down until everything has come, and it is the only way the win ends", () => {
    for (const el of [WEB.in, APP.in, APP.inTrial]) {
      expect(html(el)).toMatch(/<button[^>]*data-look="paywall-done"[^>]*aria-disabled="true"/);
      expect(html(el)).not.toMatch(/data-look="sheet-done"/);
    }
    /* once, by whichever way they leave */
    for (const f of [BUYS, code("components/premium/WebSheet.tsx")]) expect(f).toMatch(/if \(moved\.current\) return;\s*moved\.current = true;/);
  });
});

describe("nothing is sold twice", () => {
  it("once a purchase is out, or Premium is theirs, there is no key that buys, no plan to pick and no trial", () => {
    for (const k of ["pending", "kept", "checking", "refused", "other", "account", "have", "haveHeld", "haveCode", "in", "inTrial"]) {
      expect(html(APP[k]), k).not.toMatch(/data-look="paywall-(subscribe|plans|timeline|no-payment)"/);
      expect(read(APP[k], true).join(" "), k).not.toMatch(/Subscribe|free trial|\$\d/);
    }
  });

  it("the key goes down with the press, before the account is read, and Apple is asked only through lib/bought.ts, which asks once", () => {
    const press = BUYS.slice(BUYS.indexOf("function subscribe()"), BUYS.indexOf("const sale ="));
    expect(press.indexOf('setStore("busy")')).toBeGreaterThan(0);
    expect(press.indexOf('setStore("busy")')).toBeLessThan(press.indexOf("void buy(async () => {"));
    expect(press.indexOf("void buy(async () => {")).toBeLessThan(press.indexOf("await accountId()"));
    /* put away before Apple was asked: Apple is not asked */
    expect(press).toMatch(/await accountId\(\);\s*if \(!attempts\.live\(id\)\) return \{ status: "cancelled" \};\s*return me \? buyPremium\(/);
    expect(BUYS.match(/buyPremium\(/g)).toHaveLength(1);
  });

  it("a sheet put away does not take the purchase with it: the answer is read where the purchase is kept, by a sheet that is not on its way out", () => {
    const lands = BUYS.slice(BUYS.indexOf("const sale ="), BUYS.indexOf("async function restore()"));
    expect(lands).toMatch(/if \(!sale\?\.out \|\| going\.current \|\| bought\(\) !== sale\) return;\s*told\(\);/);
    expect(lands).toMatch(/going\.current = true;\s*attempts\.abandon\(\);/);
    /* and one opened while it is still out holds its key down */
    expect(BUYS).toMatch(/bought\(\) \? "busy" : "ready"/);
    expect(BUYS).not.toMatch(/live\(id\)\) land\(/);
  });

  it("restoring while it waits for approval says it still waits: it never goes back to selling", () => {
    const restore = BUYS.slice(BUYS.indexOf("async function restore()"), BUYS.indexOf("async function checkAgain()"));
    expect(restore).toMatch(/const waiting = storeLine\?\.kind === "pending";/);
    expect(restore).toMatch(/if \(waiting && out\.status === "none"\) \{[\s\S]{0,120}return;/);
  });

  it("kept is felt as a warning, never an error, and Check again sends what is held by Restore's way: it never buys", () => {
    const land = BUYS.slice(BUYS.indexOf("function land("), BUYS.indexOf("async function subscribe()"));
    expect(land).toMatch(/case "kept":\s*haptic\("warning"\);/);
    expect(land).toMatch(/case "refused":\s*haptic\("error"\);/);
    const check = BUYS.slice(BUYS.indexOf("async function checkAgain()"), BUYS.indexOf("const keptNow ="));
    expect(check).toMatch(/await restorePlan\(\)/);
    expect(check).not.toMatch(/haptic\("error"\)|buyPremium/);
  });

  it("a failure is an alert, the rest are said quietly, and where our side may be wrong there is a person to email", () => {
    const line = (el: Parameters<typeof html>[0]) => /<p role="(alert|status)" data-look="paywall-store-line"/.exec(html(el))?.[1];
    expect([APP.failed, APP.restoreFailed, APP.noProduct].map(line)).toEqual(["alert", "alert", "alert"]);
    expect([APP.none, APP.testOnly, APP.pending, APP.kept].map(line)).toEqual(["status", "status", "status", "status"]);
    for (const k of ["failed", "none", "restoreFailed", "noProduct", "kept", "refused"]) expect(html(APP[k]), k).toMatch(/data-look="paywall-email"[^>]*href="mailto:|href="mailto:[^>]*data-look="paywall-email"/);
    for (const k of ["offline", "testOnly", "pending"]) expect(html(APP[k]), k).not.toMatch(/mailto:/);
  });
});

describe("the trial is said only where it is true", () => {
  it("offered only as StoreKit offers it, behind the one switch that takes it back", () => {
    expect(BUYS).toMatch(/const \[copyOn\] = useState\(\(\) => trialCopyOn\(\)\);/);
    expect(SAYS).toMatch(/export const offered = \(product: StoreProduct \| null, copyOn: boolean\) => \(copyOn && product \? trialOffer\(product\) : null\);/);
  });

  it("the trial's own \"You’re in\" comes from the server's verified answer alone", () => {
    expect(code("lib/paywall-v2-copy.ts")).toMatch(/if \(trial\?\.offer !== "free_trial"\) return \{ kind: "plain" \};/);
    expect(BUYS).toMatch(/length: PeriodLike \| null = offer\?\.length \?\? null\) \{/);
    expect(BUYS).toMatch(/setUnlocked\(youreInFor\(out, length, new Date\(\)\)\);/);
    expect(BUYS).not.toMatch(/kind: "trial"/);
  });

  it("every date on the sheet comes through sheetDates, which has none once nothing here can start a trial", () => {
    expect(SAYS).toMatch(/const dates = sheetDates\(\{ kind, cancelBy: trial\?\.cancelBy \?\? null, endShort: trial\?\.endShort \?\? null \}\);/);
    expect(SAYS.match(/trial\??\.(cancelBy|endShort)/g)).toHaveLength(2);
  });

  it("its reminder books itself once, only on that answer, only where iOS allows it or may be asked, and only in time", () => {
    expect(BUYS.match(/bookTrialReminder\(/g)).toHaveLength(1);
    const effect = BUYS.slice(BUYS.indexOf("const booking = useRef(false);"), BUYS.indexOf("}, [unlocked, reach]);"));
    expect(effect).toMatch(/if \(unlocked\?\.kind !== "trial" \|\| !unlocked\.end \|\| !unlocked\.cancelBy \|\| unlocked\.booking \|\| booking\.current\) return;/);
    expect(effect).toMatch(/if \(reach !== "granted" && reach !== "prompt"\) return;/);
    expect(effect).toMatch(/trialReminderAt\(\{ end, cancelBy: by, now: new Date\(\) \}\) === null\) return;/);
    const plan = code("app/settings/plan/page.tsx");
    expect(plan.match(/bookTrialReminder\(/g)).toHaveLength(1);
  });
});

describe("the price line (components/premium/PriceLine.tsx)", () => {
  const props = { size: "l" as const, label: "Your price by month", names: ["Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun+"] };
  const slider = (at: number) => html(createElement(PriceLine, { ...props, at, onPick: () => {}, valueText: (n: number) => `Month ${n}` }));
  const picture = (at: number | null, never = false) => html(createElement(PriceLine, { ...props, at, never }));
  const states = (drawn: string) => [...drawn.matchAll(/data-month="\d" data-state="(\w+)"/g)].map((m) => m[1]);

  it("a bar is as tall as its price, from zero, so a drop looks like the drop it is", () => {
    for (const cents of LADDER_CENTS) expect(barHeight("l", cents) / TALL.l).toBeCloseTo(cents / FIRST_PRICE_CENTS, 1);
    const tall = LADDER_CENTS.map((c) => barHeight("l", c));
    expect([...tall].sort((a, b) => b - a)).toEqual(tall);
    expect(new Set(tall).size).toBe(tall.length);
  });

  it("is one slider for a keyboard and a screen reader: a name, a value, what the value means, and one place to stop", () => {
    const drawn = slider(3);
    expect(drawn).toMatch(/role="slider" tabindex="0" aria-label="Your price by month" aria-valuemin="1" aria-valuemax="7" aria-valuenow="3" aria-valuetext="Month 3" aria-orientation="horizontal"/);
    expect(drawn.match(/tabindex=/g)).toHaveLength(1);
    expect(states(drawn)).toEqual(["next", "next", "now", "next", "next", "next", "next"]);
  });

  it("its keys: the arrows a month at a time, Home and End to the two ends, and never past them", () => {
    expect(["ArrowRight", "ArrowUp", "ArrowLeft", "ArrowDown", "Home", "End"].map((k) => monthForKey(k, 4))).toEqual([5, 5, 3, 3, 1, 7]);
    expect([monthForKey("ArrowLeft", 1), monthForKey("ArrowRight", 7)]).toEqual([1, 7]);
    expect([monthForKey("Tab", 4), monthForKey("a", 4)]).toEqual([null, null]);
  });

  it("is a picture everywhere else: it says itself in a sentence and takes no stop", () => {
    const drawn = picture(3);
    expect(drawn).toMatch(/role="img" aria-label="Your price by month"/);
    expect(drawn).not.toMatch(/tabindex|role="slider"|data-press-ok/);
    expect(states(drawn)).toEqual(["paid", "paid", "now", "next", "next", "next", "next"]);
    expect(states(picture(null))).toEqual(Array(7).fill("next"));
  });

  it("a month a cancelled plan will not reach is a dot with no price on it", () => {
    const drawn = picture(3, true);
    expect(states(drawn)).toEqual(["paid", "paid", "now", "never", "never", "never", "never"]);
    expect(drawn.match(/<b>/g)).toHaveLength(3);
  });

  it("the price beside it turns from the price it was to the price it is: no other price is ever on the screen on the way", () => {
    expect(html(createElement(Price, { cents: 899, roll: true })).replace(/<[^>]+>/g, "|").replace(/\|+/g, "|")).toBe("|A$|8.99|8|.|9|9|");
    /* the kit's Reel passes three wrong digits, which is right for a number arriving and wrong for money */
    expect(code("components/premium/Price.tsx")).not.toMatch(/<Reel\b/);
    expect(code("components/premium/RollNumber.tsx")).toMatch(/className="roll-out">\{old\}/);
  });

  it("answers only where a month can be looked at: the web's sheet", () => {
    for (const f of ["components/premium/PlanPages.tsx", "components/premium/PlanCard.tsx", "components/premium/Moments.tsx"]) expect(code(f)).not.toMatch(/onPick/);
    expect(code("components/premium/WebPages.tsx").match(/<PriceLine\b[^>]*onPick=/g)).toHaveLength(1);
  });
});

describe("your plan, and the month it drops (components/premium/)", () => {
  it("Cancel plan is a row in plain sight on every plan that renews: red words, no chevron, since it opens nothing", () => {
    for (const k of ["running", "lowest", "declined", "unpaid", "app"]) {
      const row = /<button[^>]*data-look="cancel-plan"[^>]*>(.*?)<\/button>/.exec(html(PLAN[k]));
      expect(row, k).not.toBeNull();
      expect(row![0], k).toMatch(/data-danger=""/);
      expect(row![1], k).toBe("Cancel plan");
    }
    /* one that is set to end offers Keep, never a cancel the server would turn away */
    for (const k of ["ending", "declinedEnding", "unpaidEnding"]) expect(html(PLAN[k]), k).not.toMatch(/data-look="cancel-plan"/);
  });

  it("cancelling asks once, on its own page with no cross, and Keep and Cancel are two whole keys, one over the other", () => {
    for (const k of ["asking", "askingFailed", "appAsking"]) {
      const drawn = html(PLAN[k]);
      expect(drawn, k).not.toMatch(/data-look="sheet-done"/);
      const keys = [...drawn.matchAll(/<button[^>]*class="key[^"]*"[^>]*>/g)].map((m) => m[0]);
      expect(keys.map((b) => /data-look="([^"]+)"/.exec(b)?.[1]), k).toEqual(["cancel-keep", "cancel-now"]);
      for (const b of keys) expect(b, k).not.toMatch(/data-size=/);
    }
  });

  it("a sheet that is only read has its name and a cross at the top", () => {
    for (const k of ["running", "lowest", "pending", "over", "cancelled", "apple"]) expect(html(PLAN[k]), k).toMatch(/<h2[^>]*>[^<]+<\/h2><button[^>]*data-look="sheet-done"/);
    expect(code("components/ui/SheetPage.tsx")).toMatch(/<SheetHead\b/);
    for (const f of ["components/premium/Moments.tsx", "components/premium/PremiumHave.tsx"]) expect(code(f)).toMatch(/<SheetPage\b/);
  });

  it("the cross is a whole one beside a name of two lines: the name gives way, never the thing to press", () => {
    expect(code("components/ui/SheetHead.tsx")).toMatch(/<h2 className="min-w-0 /);
    expect(code("components/ui/SheetHead.tsx")).toMatch(/className="ico shrink-0"/);
  });
});

describe("the names a camera and a gate find things by", () => {
  it("are all there", () => {
    const drawn = EVERY.map(([, el]) => html(el)).join("") + Object.values(PLAN).map(html).join("");
    for (const look of [
      "paywall-app", "paywall-allowance", "paywall-benefits", "paywall-plans", "paywall-plan-price", "paywall-plan-year", "paywall-plan-month", "paywall-plan-week", "paywall-save", "paywall-per-month",
      "paywall-timeline", "paywall-questions", "paywall-q-worth", "paywall-q-refund", "paywall-q-forget", "paywall-q-cancel", "paywall-closing", "paywall-no-payment", "paywall-subscribe", "paywall-terms",
      "paywall-links", "paywall-store-line", "paywall-email", "paywall-pending", "paywall-kept", "paywall-check-again", "paywall-refused", "paywall-other", "paywall-youre-in", "paywall-cancel-by",
      "paywall-reminder-set", "paywall-done", "paywall-start", "paywall-price", "paywall-held", "paywall-error", "plan-sheet", "plan-cancel", "plan-came", "plan-error", "plan-done", "cancel-plan", "cancel-keep", "cancel-now",
    ])
      expect(drawn, look).toContain(`data-look="${look}"`);
    expect(src("app/settings/plan/page.tsx")).toContain('data-look="plan-trial-remind"');
  });
});

describe("the free Log's days have one home", () => {
  it("lib/allowance-copy.ts, which what Premium gives and what the Log hides both read", () => {
    const files = ["app", "components", "lib"].flatMap((d) => (readdirSync(d, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f)).map((f) => `${d}/${f}`));
    expect(files.filter((f) => /\bconst FREE_DAYS\b/.test(src(f)))).toEqual(["lib/allowance-copy.ts"]);
    expect(src("lib/allowance-copy.ts")).toMatch(/export const FREE_DAYS = 7;/);
    const reads = files.filter((f) => /import \{[^}]*\bFREE_DAYS\b[^}]*\} from "(@\/lib|\.)\/allowance-copy"/.test(src(f)));
    expect(reads).toContain("lib/paywall-gives.ts");
    expect(reads.some((f) => /log|history/i.test(f))).toBe(true);
  });
});
