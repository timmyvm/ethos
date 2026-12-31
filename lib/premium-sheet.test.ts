import { readFileSync, readdirSync } from "node:fs";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Crate } from "@/components/premium/Crate";
import { Leaf } from "@/components/premium/Leaf";
import { PlanBody, mends } from "@/components/premium/PlanBody";
import { Price } from "@/components/premium/Price";
import { PriceLine, TALL, monthForKey, stepHeight } from "@/components/premium/PriceLine";
import { Steps } from "@/components/premium/Steps";
import { StandsOn } from "@/components/ui/StandsOn";
import { planSays, planView } from "./plan-view";
import { MENU } from "./games-menu";
import { FIRST_PRICE_CENTS, LADDER_CENTS } from "./pricing";
import { webGives } from "./paywall-gives";
import { ACTS, APP, PLAN, TODAY, WEB, apple, html, read, row } from "./test-stubs/premium-sheets";

/**
 * How the sheets about money behave, whatever they look like: which one is drawn where
 * and that none is where nothing is for sale, that each has one way on, that nothing on
 * them was earned, that Demos is never beside a price that asks for something, and that
 * nothing is sold twice. What they say is lib/premium-words.test.ts.
 */
const src = (f: string) => readFileSync(f, "utf8");
/** Comments out, so the reason for a rule can be written beside the code it holds. */
const code = (f: string) => src(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const DOOR = code("components/Paywall.tsx");
const LAZY = code("components/LazyPaywall.tsx");
const BUYS = code("components/premium/AppSheet.tsx");
const SAYS = code("components/premium/AppPages.tsx");
const PAYS = code("components/premium/WebSheet.tsx");
const CODE = code("components/premium/Code.tsx");
const YOU = code("components/you/PlanPlace.tsx");
const CSS = src("app/globals.css");
const EVERY = [...Object.entries(WEB).map(([k, el]) => [`web ${k}`, el] as const), ...Object.entries(APP).map(([k, el]) => [`app ${k}`, el] as const)];
const keys = (el: Parameters<typeof html>[0]) => [...html(el).matchAll(/<(?:button|a)[^>]*class="key[^"]*"[^>]*data-tone="(\w+)"[^>]*>(.*?)<\/(?:button|a)>/g)].map((m) => `${m[1]}: ${m[2].replace(/<[^>]+>/g, "")}`);

describe("which sheet (components/Paywall.tsx; App Review 3.1.1)", () => {
  it("is decided once, as it opens: ours on the web, the App Store's in the app", () => {
    expect(DOOR).toMatch(/const \[native\] = useState\(isNativeApp\);\s*return native \? <AppSheet \{\.\.\.props\} \/> : <WebSheet \{\.\.\.props\} \/>;/);
    expect(DOOR.match(/<WebSheet\b/g)).toHaveLength(1);
    expect(DOOR.match(/<AppSheet\b/g)).toHaveLength(1);
  });

  it("is none at all where nothing is for sale: it draws nothing, and gives back at once what opened it", () => {
    expect(LAZY).toMatch(/const \[sells\] = useState\(\(\) => onSaleHere\(isNativeApp\(\)\)\);/);
    expect(LAZY).toMatch(/if \(!sells\) onClose\(\);/);
    expect(LAZY).toMatch(/return sells \? <Sheet \{\.\.\.props\} \/> : null;/);
    /* and its code is not even fetched there */
    expect(LAZY).toMatch(/if \(onSaleHere\(isNativeApp\(\)\)\) void import\("@\/components\/Paywall"\)/);
    /* the one way in: whoever draws it, draws it through there */
    const files = ["app", "components"].flatMap((d) => (readdirSync(d, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => `${d}/${f}`));
    expect(files.filter((f) => /import \{[^}]*\bPaywall\b[^}]*\} from "@\/components\/Paywall"/.test(src(f)))).toEqual([]);
  });

  it("the app's knows nothing of Stripe, a code or a price of ours: every price on it is StoreKit's", () => {
    for (const half of [BUYS, SAYS]) {
      expect(half).not.toMatch(/checkoutHere|startCheckout|openPortal|ladderHere|\/api\/redeem|PriceLine|WebSheet|WebPages|useCode/);
      expect(half).not.toMatch(/lib\/pricing|formatAud|FIRST_PRICE|LADDER_CENTS/);
    }
    expect(SAYS).toMatch(/product\.displayPrice/);
    for (const f of [BUYS, SAYS, code("lib/paywall-v2-copy.ts")]) expect(f).not.toMatch(/\$0\b|\b0\.00\b/);
  });

  it("the web asks where it is again at the press, so whatever drew the key, the app never reaches Stripe or a code", () => {
    expect(PAYS).toMatch(/if \(!checkoutHere\(isNativeApp\(\), CHECKOUT_OPEN\) \|\| phase === "busy"\) return;/);
    expect(PAYS).toMatch(/if \(phase === "busy" \|\| !portalHere\(isNativeApp\(\)\)\) return;/);
    expect(CODE).toMatch(/if \(!code\.trim\(\) \|\| busy \|\| !codeHere\(isNativeApp\(\)\)\) return;/);
  });
});

describe("a code that is accepted after its sheet has been put away", () => {
  it("is said by the page it was over reading again: never by a sheet that has gone, and never under somebody who has moved on or is in the middle of something", () => {
    const yes = CODE.slice(CODE.indexOf('keptCode = "";\n      field'), CODE.indexOf("} catch {"));
    expect(yes).toMatch(/forgetProfile\(\);\s*onIn\?\.\(\);\s*if \(!gone\.current\) return setTaken\(true\);\s*if \(!onUnlocked && window\.location\.pathname === over\) moveOn\(\);/);
    expect(PAYS).toMatch(/onLeave=\{\(\) => \{\s*code\.leave\(\);\s*attempts\.abandon\(\);\s*\}\}/);
    expect(CODE).toMatch(/onLeave=\{it\.leave\}/);
  });
});

describe("the way out of a purchase", () => {
  it("is a key of its own under the one that buys, and nothing comes between them", () => {
    for (const el of [APP.trial, APP.noTrial, APP.loading, APP.failed, WEB.rest, WEB.error, WEB.code]) {
      expect(keys(el)).toHaveLength(2);
      expect(keys(el)[0]).toMatch(/^card: /);
      expect(keys(el)[1]).toBe("quiet: Not now");
    }
  });

  it("Restore is the last of what can be asked, its answer is its own second line, and what it says moves no key", () => {
    for (const el of [APP.trial, APP.noTrial, APP.restoredNone]) {
      const drawn = html(el);
      expect(drawn.indexOf('data-look="restore"')).toBeGreaterThan(drawn.lastIndexOf('data-look="paywall-q-'));
      expect(drawn.indexOf('data-look="restore"')).toBeLessThan(drawn.indexOf('class="shelf '));
    }
    expect(html(APP.restoredNone)).toMatch(/<small role="status" data-look="restore-line">Nothing to restore/);
    expect(html(APP.trial)).toMatch(/<small role="status" data-look="restore-line"><\/small>/);
  });

  it("what the key agrees to is over it and always in sight: the price, how it renews and ends, and the two documents (App Review 3.1.2)", () => {
    for (const el of [APP.trial, APP.noTrial, APP.failed]) {
      const foot = html(el).split('class="shelf ')[1];
      const at = ['data-look="paywall-terms"', "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/", 'href="/privacy"', 'data-look="paywall-store-line"', 'data-look="paywall-subscribe"', ">Not now<"].map((s) => foot.indexOf(s));
      expect(at.every((i) => i > 0)).toBe(true);
      expect([...at].sort((a, b) => a - b)).toEqual(at);
    }
  });

  it("the line for what went wrong is there before anything has, so nothing moves to make it room", () => {
    for (const [name, el] of [["app", APP.trial], ["app, no trial", APP.noTrial], ["web", WEB.rest]] as const) expect(html(el), name).toMatch(/<p class="plan-said" data-look="[^"]+" role="status"><\/p>/);
    for (const [name, el] of [["app", APP.failed], ["web", WEB.error]] as const) expect(html(el), name).toMatch(/<p class="plan-said" data-look="[^"]+" data-wrong="" role="alert">[^<]/);
    expect(CSS).toMatch(/\.plan-said \{ min-height: 20px;/);
  });

  it("the offer is one size: how long it is free is never bigger than what it costs after", () => {
    expect(html(APP.trial)).toMatch(/<span data-look="paywall-offer" class="offer" style="--chars:20"><span>2 weeks free,<\/span> <span>then A\$<span class="roll-num">/);
    /* one size for both lines, and the same one whichever plan is picked: the longest's */
    expect(html(APP.monthly)).toContain('class="offer" style="--chars:20"');
    expect(CSS.match(/\n\.offer[^{\n]*\{[^}]*font-size/g)).toHaveLength(1);
    expect(CSS).toMatch(/\n\.offer \{[^}]*font-size: min\(1em, /);
    expect(CSS).not.toMatch(/paywall-offer/);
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
      expect(html(el), name).not.toMatch(/class="[^"]*\broyal\b/);
      expect((html(el).match(/data-tone="go"/g) ?? []).length, name).toBeLessThanOrEqual(1);
    }
    for (const f of ["components/premium/Moments.tsx", "components/premium/ManageSheet.tsx", "components/premium/PlanBody.tsx"]) expect(code(f)).not.toMatch(/PremiumSheet\b(?!")|coloured/);
  });

  it("nothing on it was earned: no gold and no green, in any state, nor on what stands in the crate", () => {
    for (const [name, el] of EVERY) expect(html(el), name).not.toMatch(/\b(text|bg|border)-(good|gold)\b|--good|--gold/);
    expect(code("components/premium/Crate.tsx")).not.toMatch(/#ffc21a|#e09e00|#f5600a/i);
  });

  it("there is nothing to hurry anybody: no clock, no countdown, no crossed-out price", () => {
    for (const f of ["components/premium/WebPages.tsx", "components/premium/AppPages.tsx"]) expect(code(f)).not.toMatch(/setInterval|countdown|line-through|<del|<s>/i);
  });
});

describe("what Premium opens, as a crate of records (components/premium/Crate.tsx)", () => {
  const drawn = html(createElement(Crate, { rows: webGives(true).crate, title: "Ethos Premium", id: "crate" }));
  it("is the first thing on what is for sale, on both sheets, under the price and over the plans; and on no other page", () => {
    for (const el of [APP.trial, APP.noTrial, APP.loading, WEB.rest]) {
      const at = ["<h2", 'data-look="paywall-crate"', "<h3", el === WEB.rest ? 'role="slider"' : 'data-look="paywall-plans"', 'class="shelf '].map((what) => html(el).indexOf(what));
      expect(at.every((i) => i > 0)).toBe(true);
      expect([...at].sort((a, b) => a - b)).toEqual(at);
    }
    for (const k of ["lost", "pending", "kept", "refused", "other", "account", "have", "in", "inTrial"]) expect(html(APP[k]), k).not.toMatch(/paywall-crate/);
  });

  it("four sleeves, each a key that says whether it is up, and its second line is heard only then", () => {
    expect(drawn.match(/<button type="button" data-press="row"[^>]* aria-expanded="false" class="sleeve"/g)).toHaveLength(4);
    expect(drawn.match(/<small aria-hidden="true">/g)).toHaveLength(4);
    expect(code("components/premium/Crate.tsx")).toMatch(/<small aria-hidden=\{open === i \? undefined : "true"\}>/);
    /* a judge would never have pressed one: the first comes up by itself, where there is room for the others beside it, and each has the mark of a row that opens */
    expect(code("components/premium/Crate.tsx")).toMatch(/if \(!touched\.current && \(list\.current\?\.offsetHeight \?\? 0\) > ROOM_PX\) up\(0\);/);
    expect(drawn.match(/class="sleeve-more"/g)).toHaveLength(4);
  });

  it("the subscription's own title is painted on it, and names the plans (App Review 3.1.2)", () => {
    expect(html(APP.trial)).toMatch(/<h3 id="paywall-plans-head" class="crate-front">.*?<span>Ethos Premium<\/span>/);
    expect(html(APP.trial)).toMatch(/data-look="paywall-plans" aria-labelledby="paywall-plans-head"/);
  });

  it("what a narrow phone has no room for in it is a line further down, and only there", () => {
    expect(CSS).toMatch(/@media \(max-width: 349px\) \{ \.crate \{ --n: 3 !important; \}.*\.crate li:nth-child\(n \+ 4\) \{ display: none; \}.*\.sell-line\[data-fourth\] \{ display: block; \} \}/);
    expect(CSS).toMatch(/\n\.sell-line\[data-fourth\] \{ display: none; \}/);
  });
});

describe("Demos on it", () => {
  const him = (el: Parameters<typeof html>[0]) => /data-demos="?([\w-]*)/.exec(html(el))?.[1] ?? null;
  it("stands on the one key of a page with one thing to say, and never beside a price that asks for something", () => {
    const there = EVERY.filter(([, el]) => him(el) !== null).map(([name]) => name);
    expect(there).toEqual(["web unpaid", "web unpaidFailed", "web pending", "web in", "web inGoes", "app lost", "app lostAgain", "app pending", "app kept", "app checking", "app looked", "app refused", "app have", "app in", "app inGoes", "app inTrial", "app inTrialAsking", "app inTrialDenied", "app inTrialAbsent", "app inTrialNoDate"]);
    for (const [name, el] of EVERY.filter(([, el]) => him(el) !== null)) expect(read(el, true).join(" "), name).not.toMatch(/\$\d/);
    expect(Object.entries(PLAN).filter(([, el]) => him(el) !== null).map(([name]) => name)).toEqual(["declined", "unpaid", "pending", "appDeclined", "appleGrace", "appleRetry"]);
    for (const [name, el] of [...EVERY, ...Object.entries(PLAN)]) expect((html(el).match(/data-demos=/g) ?? []).length, name).toBeLessThanOrEqual(1);
  });

  it("the crate's sleeves are paper with ink on them, on a page that is purple", () => {
    /* A coloured ground makes its paper its own colour (`.royal, [data-room]`). From 25 to 31 Dec that reached the
       crate too: dark grey words on purple sleeves, and "Ethos Premium" in purple on a black board. */
    const rule = CSS.match(/\n\.crate \{([^}]*)\}/)?.[1] ?? "";
    const hex = (name: string) => rule.match(new RegExp(`--${name}: (#[0-9a-f]{6})`))?.[1] ?? "#000000";
    const light = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const against = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    expect(against(hex("sleeve"), hex("ink"))).toBeGreaterThan(7);
    /* the one line of small words on a sleeve, and the words on the front board, which are the sleeves' own colour on the booth's ink, in either theme */
    expect(CSS).toMatch(/\.sleeve small \{[^}]*color: #4b423d;/);
    expect(against(hex("sleeve"), "#4b423d")).toBeGreaterThan(7);
    expect(CSS).toMatch(/\n\.crate-front \{[^}]*background: var\(--booth\); color: var\(--sleeve\);/);
    const booths = [...CSS.matchAll(/--booth: (#[0-9a-f]{6});/g)].map((m) => m[1]);
    expect(booths).toHaveLength(2);
    for (const ink of booths) expect(against(hex("sleeve"), ink), ink).toBeGreaterThan(7);
  });

  /* Four strips of plain paper that leaned each its own way were the only picture on the sheet that asks for money. */
  it("each sleeve has what it opens at its left, on one edge, and a picture of it is only that", () => {
    const all = webGives(true);
    const every = html(createElement(Crate, { rows: [...all.crate, ...all.rest], title: "Ethos Premium", id: "crate" }));
    const art = [...every.matchAll(/<span class="sleeve-art" data-of="(\w+)" aria-hidden="true">(.*?)<\/span><span class="sleeve-name"/g)];
    expect(art.map((m) => m[1])).toEqual([...all.crate, ...all.rest].map((g) => g.id));
    for (const [, of, drawn] of art) {
      expect(drawn, of).toMatch(/^<svg /);
      /* nobody reads a number of his or theirs off it, and he is not on it */
      expect(drawn, of).not.toMatch(/<text|data-demos/);
    }
    /* the game is on the wall of its own room */
    expect(CSS).toMatch(new RegExp(`\\.sleeve-art\\[data-of="games"\\] \\{ background: ${MENU.rush.cover.toLowerCase()}; \\}`));
    expect(CSS).toMatch(/\n\.crate li \{ position: absolute; top: 0; left: 0; right: 0;/);
  });

  it("whoever is on the page under it steps off while “You’re in” is up", () => {
    const win = code("components/premium/YoureIn.tsx");
    expect(win).toMatch(/setAttribute\("data-premium-moment", ""\);[\s\S]*return \(\) => \{\s*document\.documentElement\.removeAttribute\("data-premium-moment"\);/);
    expect(CSS).toMatch(/:root\[data-premium-moment\] \.demos:not\(\[role="dialog"\] \.demos\) \{ visibility: hidden; \}/);
    /* and where he has a key of his own there he waits behind it, and is never seen under it on his way up */
    expect(CSS).toMatch(/:root\[data-premium-moment\] \.plan-page \.stands-him \{ translate: 0 100%; transition: none; \}/);
    expect(CSS).toMatch(/:root\[data-premium-moment\] \.plan-page \.stands-room \{ clip-path: inset\(-100vh -100vw 0\); transition: none; \}/);
  });

  it("nobody waits for him: the key that ends it is up from the first frame, and it ends once, by whichever way they leave", () => {
    for (const el of [WEB.in, APP.in, APP.inTrial]) {
      expect(html(el)).toMatch(/<button[^>]*data-look="paywall-done"/);
      expect(html(el)).not.toMatch(/data-look="paywall-done"[^>]*aria-disabled|data-look="sheet-done"/);
    }
    for (const f of [BUYS, CODE]) expect(f).toMatch(/if \(moved\.current\) return;\s*moved\.current = true;/);
  });

  it("it is felt as his feet come down, and only there", () => {
    expect(code("components/premium/YoureIn.tsx")).toMatch(/hapticAt\("purchaseDone", LANDS_MS\)/);
    for (const f of [BUYS, PAYS, CODE, YOU]) expect(f).not.toMatch(/purchaseDone/);
  });
});

describe("nothing is sold twice", () => {
  it("once a purchase is out, or Premium is theirs, or there is nothing to buy, there is no plan to pick, no trial and no price", () => {
    for (const k of ["lost", "lostAgain", "pending", "kept", "checking", "looked", "refused", "other", "account", "have", "in", "inTrial"]) {
      expect(html(APP[k]), k).not.toMatch(/data-look="paywall-(plans|timeline|no-payment|terms)"/);
      expect(read(APP[k], true).join(" "), k).not.toMatch(/Subscribe|weeks free|\$\d/);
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
    /* and one opened while it is still out holds its key down, whether or not it had the plans already */
    expect(BUYS.match(/bought\(\) \? "busy" : "ready"/g)).toHaveLength(2);
    expect(BUYS).not.toMatch(/live\(id\)\) land\(/);
  });

  it("kept is felt as a warning, never an error, and Look again sends what is held by Restore's way: it never buys", () => {
    const land = BUYS.slice(BUYS.indexOf("function land("), BUYS.indexOf("function subscribe()"));
    expect(land).toMatch(/case "kept":\s*haptic\("warning"\);/);
    expect(land).toMatch(/case "refused":\s*haptic\("error"\);/);
    const check = BUYS.slice(BUYS.indexOf("async function checkAgain()"), BUYS.indexOf("const keptNow ="));
    expect(check).toMatch(/await restorePlan\(\)/);
    expect(check).not.toMatch(/haptic\("error"\)|buyPremium/);
  });

  it("what turns on while it waits for a yes is seen here, without a press", () => {
    expect(BUYS).toMatch(/const keptNow = kind === "kept" \|\| kind === "pending";/);
    expect(BUYS).toMatch(/window\.addEventListener\(STORE_CONFIRMED_EVENT, heard\);/);
    expect(PAYS).toMatch(/const pending = held\?\.kind === "incomplete";[\s\S]{0,200}window\.setInterval\(\(\) => void look\(true\), LOOK_MS\);/);
  });

  it("where our side may be wrong there is a person to write to, with what happened in the letter; where it is the phone's, there is not", () => {
    for (const k of ["failedAgain", "lostAgain", "kept", "looked", "refused"]) expect(html(APP[k]), k).toMatch(/data-look="paywall-email"[^>]*href="mailto:|href="mailto:[^>]*data-look="paywall-email"/);
    for (const k of ["failed", "lost", "offline", "testOnly", "pending"]) expect(html(APP[k]), k).not.toMatch(/mailto:/);
    expect(decodeURIComponent(/mailto:[^"]+/.exec(html(APP.kept))![0])).toContain("a Premium purchase that is not confirmed, 23 December 2026");
  });
});

describe("the trial is said only where it is true", () => {
  it("offered only as StoreKit offers it, behind the one switch that takes it back", () => {
    expect(BUYS).toMatch(/const \[copyOn\] = useState\(\(\) => trialCopyOn\(\)\);/);
    expect(SAYS).toMatch(/export const offered = \(product: StoreProduct \| null, copyOn: boolean\) => \(copyOn && product \? trialOffer\(product\) : null\);/);
  });

  it("the trial's own line on “You’re in” comes from the server's verified answer alone", () => {
    expect(code("lib/paywall-v2-copy.ts")).toMatch(/if \(trial\?\.offer !== "free_trial"\) return \{ kind: "plain" \};/);
    expect(BUYS).toMatch(/length: PeriodLike \| null = offer\?\.length \?\? null\) \{/);
    expect(BUYS).toMatch(/setUnlocked\(youreInFor\(came, length, new Date\(\)\)\);/);
    expect(BUYS).not.toMatch(/kind: "trial"/);
  });

  it("every date on the sheet comes through sheetDates, which has none once nothing here can start a trial", () => {
    expect(SAYS).toMatch(/const dates = sheetDates\(\{ kind, cancelBy: /);
    expect(SAYS).toMatch(/const when = dates && byDate && end \? trialDates\(/);
  });

  it("its reminder books itself once, only on that answer, only where iOS allows it or may be asked, and only in time", () => {
    expect(BUYS.match(/bookTrialReminder\(/g)).toHaveLength(1);
    const effect = BUYS.slice(BUYS.indexOf("const booking = useRef(false);"), BUYS.indexOf("}, [unlocked, reach]);"));
    expect(effect).toMatch(/if \(unlocked\?\.kind !== "trial" \|\| !unlocked\.end \|\| !unlocked\.cancelBy \|\| unlocked\.booking \|\| booking\.current\) return;/);
    expect(effect).toMatch(/if \(reach !== "granted" && reach !== "prompt"\) return;/);
    expect(effect).toMatch(/trialReminderAt\(\{ end, cancelBy: by, now: new Date\(\) \}\) === null\) return;/);
    /* and by a press on your plan, for whoever put that sheet away first */
    expect(code("components/premium/TrialReminder.tsx").match(/bookTrialReminder\(/g)).toHaveLength(1);
  });
});

describe("the staircase that is pressed (components/premium/PriceLine.tsx)", () => {
  const slider = (at: number) => html(createElement(PriceLine, { label: "Your price by month", names: ["Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun on"], at, onPick: () => {}, valueText: (n: number) => `Month ${n}`, summary: "All of it." }));
  const states = (drawn: string) => [...drawn.matchAll(/data-month="\d" data-state="(\w+)"/g)].map((m) => m[1]);

  it("a step is as tall as its price, from zero, so a drop looks like the drop it is", () => {
    for (const cents of LADDER_CENTS) expect(stepHeight(TALL, cents) / TALL).toBeCloseTo(cents / FIRST_PRICE_CENTS, 1);
    const tall = LADDER_CENTS.map((c) => stepHeight(TALL, c));
    expect([...tall].sort((a, b) => b - a)).toEqual(tall);
    expect(new Set(tall).size).toBe(tall.length);
  });

  it("is whole: seven steps inside the margins, each with its price and its month, and the one that goes on the widest", () => {
    const drawn = slider(1);
    expect(states(drawn)).toHaveLength(7);
    expect(drawn.match(/<b>\d+\.99<\/b>/g)).toHaveLength(7);
    expect(CSS).toMatch(/\.months-bars, \.stairs-bars, \.months-names \{ display: grid; grid-template-columns: repeat\(6, minmax\(0, 1fr\)\) minmax\(0, 1\.25fr\)/);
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

  it("the price beside it turns from the price it was to the price it is: no other price is ever on the screen on the way", () => {
    expect(html(createElement(Price, { cents: 899, roll: true })).replace(/<[^>]+>/g, "|").replace(/\|+/g, "|")).toBe("|A$|8.99|8|.|9|9|");
    /* the kit's Reel passes three wrong digits, which is right for a number arriving and wrong for money */
    expect(code("components/premium/Price.tsx")).not.toMatch(/<Reel\b/);
    expect(code("components/premium/RollNumber.tsx")).toMatch(/className="roll-out">\{old\}/);
  });
});

describe("your own staircase (components/premium/Steps.tsx)", () => {
  const picture = (at: number, cents: number) => html(createElement(Steps, { at, cents, names: ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr on"], label: "Month 3. A$10.99 now." }));
  it("is a picture: it says itself in a sentence and takes no stop", () => {
    const drawn = picture(3, 1099);
    expect(drawn).toMatch(/role="img" aria-label="Month 3\. A\$10\.99 now\."/);
    expect(drawn).not.toMatch(/tabindex|role="slider"/);
  });
  it("theirs is the only step that is filled, and what they pay stands on it, once", () => {
    for (const at of [1, 3, 7]) {
      const drawn = picture(at, LADDER_CENTS[at - 1]);
      expect(drawn.match(/data-state="now"/g)).toHaveLength(1);
      expect(drawn.match(/data-state="paid"/g) ?? []).toHaveLength(at - 1);
      expect(drawn.match(/A\$\d+\.99<\/b>/g)).toHaveLength(1);
    }
    /* near its end the price ends where the step does, or it would run off the page */
    expect(picture(7, 699)).toMatch(/<b data-ends=""/);
    expect(picture(3, 1099)).not.toMatch(/data-ends/);
  });
});

describe("your plan (components/premium/PlanBody.tsx)", () => {
  const RENEWS = ["running", "lowest", "declined", "unpaid", "app", "appDeclined"];
  it("Cancel Premium is a row in plain sight on every plan that renews, the last of them", () => {
    for (const k of RENEWS) {
      const drawn = html(PLAN[k]);
      expect(drawn, k).toMatch(/<button[^>]*data-look="cancel-plan"[^>]*>/);
      const rows = drawn.slice(drawn.indexOf('class="plan-rows"'));
      expect(rows.lastIndexOf('class="go-row'), k).toBeLessThanOrEqual(rows.indexOf('data-look="cancel-plan"') + 200);
    }
    /* one that is set to end offers to keep it, never a cancel the server would turn away; Apple's is Apple's */
    for (const k of ["ending", "declinedEnding", "unpaidEnding", "apple", "appleTrial"]) expect(html(PLAN[k]), k).not.toMatch(/data-look="cancel-plan"/);
  });

  it("asks once, as every “are you sure” does: what goes, what stays, the key that does it over the quiet way out, and no cross", () => {
    for (const k of ["asking", "askingDeclined", "appAsking"]) {
      const drawn = html(PLAN[k]);
      expect(drawn, k).not.toMatch(/data-look="sheet-done"/);
      expect(keys(PLAN[k]).map((s) => s.split(": ")[1]), k).toEqual(["Cancel it", "Keep Premium"]);
    }
    /* what can be taken back is orange, and what cannot is red */
    expect(keys(PLAN.asking)[0]).toMatch(/^go:/);
    expect(keys(PLAN.askingDeclined)[0]).toMatch(/^bad:/);
    expect(code("components/premium/PlanBody.tsx")).toMatch(/<RedRow look="cancel-plan" onPress=\{onCancel\}>/);
    /* on its page the question is the page's own: the plan has changed before it has gone, and it went with its row, in one frame */
    const page = code("app/settings/plan/page.tsx");
    expect(page).toMatch(/\{asking \? <Confirm \{\.\.\.asking\} onClose=\{\(\) => setAsking\(null\)\} \/> : null\}/);
    expect(page).toMatch(/const page = \(title: ReactNode, children: ReactNode\) => \([\s\S]*?\{asking \?/);
  });

  it("where something is the matter there is one key, and it is the one that mends it; in the app none says it can, for a plan bought on the web: it is only looked for again", () => {
    const view = (status: string) => planView(null, row({ status }), TODAY);
    const key = (v: ReturnType<typeof view>, native: boolean) => { const it = mends(v, planSays(v, TODAY, native).stands, native, ACTS); return it && `${it.pose}: ${html(it.key).replace(/<[^>]+>/g, "")}`; };
    expect(key(view("past_due"), false)).toBe("unplugged: Update card");
    expect(key(view("incomplete"), false)).toBe("listen: One moment");
    expect(key(view("active"), false)).toBeNull();
    for (const status of ["past_due", "unpaid"]) expect(key(view(status), true)).toBe("unplugged: Look again");
    /* and that asks for the plan as it now is, and for nothing else */
    expect(code("components/premium/plan-acts.ts")).toMatch(/const looks = useLooks\(async \(\) => \{\s*setWrong\(null\);\s*const r = await syncPlan\(\);/);
    const retry = apple({ status: 3, billing_retry: true, expires_at: new Date(2026, 11, 20).toISOString() });
    for (const native of [true, false]) expect(key(retry, native)).toBe("unplugged: Manage it with Apple");
  });

  it("on its page, one with no price of ours to show is about a day, and that is its picture; one that is declined is about nothing else", () => {
    const page = (v: Parameters<typeof planSays>[0], native: boolean) => { const it = mends(v, planSays(v, TODAY, native).stands, native, ACTS); return html(createElement(PlanBody, { view: v, says: planSays(v, TODAY, native), today: TODAY, native, acts: ACTS, onCancel: () => {}, page: true }, it ? createElement(StandsOn, { pose: it.pose, no: it.no, children: it.key }) : null)); };
    expect(page(apple(), false)).toMatch(/data-look="plan-leaf"[\s\S]*January[\s\S]*Thursday[\s\S]*>14</);
    /* a trial's is the day to stop it by, not the day it is too late */
    expect(page(apple({ in_trial: true } as never), true)).toMatch(/data-look="plan-leaf"[\s\S]*>11</);
    expect(page(apple({ auto_renew: false }), true)).toMatch(/data-look="plan-leaf" data-over=""/);
    expect(page(planView(null, row(), TODAY), false)).toMatch(/class="stairs /);
    expect(page(planView(null, row(), TODAY), true)).toMatch(/data-look="plan-leaf"/);
    for (const native of [true, false]) {
      const declined = page(planView(null, row({ status: "past_due" }), TODAY), native);
      expect(declined).not.toMatch(/plan-leaf|class="stairs /);
      /* he is on it, and never on nothing */
      expect(declined).toMatch(/data-demos=[\s\S]*<button[^>]*data-look="plan-(look|card)"/);
    }
  });

  it("the day is drawn from under the first letter of its month to under the last of the weekday, whichever it is", () => {
    for (let d = 1; d <= 31; d++) {
      const [, wide, x, day] = /viewBox="0 0 ([\d.]+) 134"[\s\S]*<text x="(-[\d.]+)"[^>]*>(\d+)</.exec(html(createElement(Leaf, { day: new Date(2027, 0, d) }))) ?? [];
      expect(Number(day)).toBe(d);
      /* its ink, and not the space our figures carry round them: a 1 begins 11 in, a 2 one */
      expect(Number(x), `the ${d}`).toBe(-({ 1: 11, 2: 1, 3: 4, 4: 2, 5: 5, 6: 5, 7: 7, 8: 6, 9: 5 } as Record<string, number>)[String(d)[0]]);
      expect(Number(wide), `the ${d}`).toBeGreaterThan(d > 9 ? 180 : 80);
      expect(Number(wide), `the ${d}`).toBeLessThan(d > 9 ? 230 : 120);
    }
  });

  it("a plan that moved under us is asked for again and shown as it is: a 409 is never the last word", () => {
    const acts = code("components/premium/plan-acts.ts");
    expect(acts).toMatch(/return r\.status === 409 \? resync\(r\.error\) : r\.error;/);
    expect(acts).toMatch(/setWrong\(r\.status === 409 \? await resync\(r\.error\) : r\.error\)/);
  });
});

/* Somebody on none (components/premium/PlanLink.tsx, FreeSheet.tsx; app/settings/plan). */
describe("the free plan", () => {
  const LINK = code("components/premium/PlanLink.tsx"), FREE = code("components/premium/FreeSheet.tsx"), PAGE = code("app/settings/plan/page.tsx");
  it("is a sheet over Settings and never a page: its row opens it, and the address of the page goes there", () => {
    expect(LINK).toMatch(/const free = known && onFree\(view, settled\);/);
    /* and it stays while its sheet is up, whatever the plan becomes under it: "You’re in" went away before it was read */
    expect(LINK).toMatch(/if \(free \|\| open\) return <FreeRow says=\{free \? "Free" : "Premium"\} onUp=\{setOpen\} \/>;/);
    expect(LINK).toMatch(/if \(!open && first !== \(at === "top"\)\) return null;/);
    /* nobody is sent away from the page on what the phone remembers: a plan that did not load says so there */
    expect(PAGE).toMatch(/const free = known && onFree\(view, settled\);/);
    expect(PAGE).toMatch(/if \(free && !selling\) router\.replace\(sold\.current \? BACK\.href : FREE_PLAN_HREF\);/);
    expect(LINK).toMatch(/if \(!url\.searchParams\.has\("plan"\)\) return;/);
  });
  it("says what somebody has, and no word about Premium, a price or a code where nothing is for sale", () => {
    expect(FREE).toMatch(/foot=\{onSale \? <Key tone="royal" data-look="premium-door" onClick=\{onSell\}>/);
    expect(FREE.replace(/import .*/g, "")).not.toMatch(/"[^"]*(Premium|A\$|code)[^"]*"|`[^`]*(Premium|A\$|code)[^`]*`/);
  });
  it("has Restore purchases in the app, on a build that carries the App Store's purchase, and so has the page of a plan", () => {
    for (const f of [FREE, PAGE]) expect(f).toMatch(/setStore\(carriesStore\(\) && premiumOffered\(true\)\)/);
    /* once it finds one, what this visit had read of them is let go of, or their plan's own page would send them back here */
    expect(FREE).toMatch(/if \(out\.status === "on"\) \{\s*forgetProfile\(\);\s*return onIn\(\);/);
  });
  it("a code is asked for in one place outside the sheet that sells: the foot of Help, in a browser alone, and not of somebody who has Premium", () => {
    expect(CODE).toMatch(/if \(!codeHere\(native\) \|\| \(has && !open\)\) return null;/);
    for (const f of [LINK, FREE, PAGE]) expect(f).not.toMatch(/CodeSheet|CODE_COPY/);
  });
});

/* On You (components/you/PlanPlace.tsx). */
describe("the plan's place on You", () => {
  const rowSrc = YOU.slice(YOU.indexOf("export function PlanRow("), YOU.indexOf("export function PlanSheets("));
  it("a payment on its way is the first thing said, and while it is, no row sells one to somebody who has just paid", () => {
    expect(rowSrc.indexOf("if (news) return null;")).toBeGreaterThan(0);
    expect(rowSrc.indexOf("if (news) return null;")).toBeLessThan(rowSrc.indexOf('look="premium-door"'));
  });
  it("Premium from a code keeps Timothy's line, with Explore, and it opens “You’re in”", () => {
    expect(rowSrc).toMatch(/if \(view\.kind === "code"\) return <Row look="premium-explore" label=\{CODE_LINE\} value=\{CODE_EXPLORE\} onOpen=\{\(\) => money\.open\(\{ is: "in" \}\)\} \/>;/);
  });
  it("nobody is offered Premium before the plan is known, nor where nothing is for sale", () => {
    expect(rowSrc.indexOf("if (!known)")).toBeLessThan(rowSrc.indexOf('look="premium-door"'));
    expect(rowSrc).toMatch(/return onSale \? <Row look="premium-door" /);
  });
  it("it turns on by itself: their own row is read until it is there, and after two minutes it says who to write to", () => {
    expect(YOU).toMatch(/const LOOK_MS = 4000;\s*const LONG_MS = 120_000;/);
    expect(YOU).toMatch(/window\.setInterval\(\(\) => void reread\(\), LOOK_MS\)/);
    expect(YOU).toMatch(/window\.setTimeout\(\(\) => setSlow\(true\), LONG_MS\)/);
    /* Stripe is asked once: every look after that is at our own row */
    expect(YOU).not.toMatch(/syncPlan/);
  });
});

describe("the names a camera and a gate find things by", () => {
  it("are all there", () => {
    const drawn = EVERY.map(([, el]) => html(el)).join("") + Object.values(PLAN).map(html).join("");
    for (const look of [
      "paywall-app", "paywall-web", "paywall-offer", "paywall-allowance", "paywall-benefits", "paywall-crate", "paywall-more", "paywall-plans", "paywall-plan-price", "paywall-plan-year", "paywall-plan-month", "paywall-plan-week", "paywall-save", "paywall-per-month",
      "paywall-timeline", "paywall-questions", "paywall-q-worth", "paywall-q-refund", "paywall-q-forget", "paywall-q-cancel", "paywall-closing", "paywall-no-payment", "paywall-subscribe", "paywall-terms", "restore", "restore-line",
      "paywall-links", "paywall-store-line", "paywall-email", "paywall-lost", "paywall-pending", "paywall-kept", "paywall-check-again", "paywall-refused", "paywall-other", "paywall-youre-in", "paywall-in-line",
      "paywall-done", "paywall-start", "paywall-price", "paywall-month", "paywall-code", "paywall-held", "paywall-card", "paywall-said", "plan-sheet", "plan-cancel", "plan-line", "plan-drops", "plan-trial-line", "plan-error", "plan-done", "plan-card", "plan-keep", "plan-receipts", "plan-apple", "cancel-plan", "cancel-keep", "cancel-now",
    ])
      expect(drawn, look).toContain(`data-look="${look}"`);
    expect(src("components/premium/TrialReminder.tsx")).toContain('data-look="plan-trial-remind"');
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
