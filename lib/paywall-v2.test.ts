import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * The app's Premium sheet v2 (docs/paywall-v2/plan.md, WP5), held by its
 * source: the rules the plan, DESIGN.md and COPY-RULES.md put on every
 * line of it, the gate that keeps v1 whole, and the contract its cameras
 * and gates read (scripts/check-app-money.mjs, WP6).
 */

const read = (f: string) => readFileSync(f, "utf8");
/** Comments out, so the reasons for a rule can be written beside the code it holds. */
const code = (f: string) =>
  read(f)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
    .replace(/^\s*\/\/.*$/gm, "");

const SHEET = "components/premium/AppSheetV2.tsx";
const COPY = "lib/paywall-v2-copy.ts";
const sheet = code(SHEET);
const copy = code(COPY);

/** The shelf's switch: each state's branch, by its case name. */
function shelfCases(): Map<string, string> {
  const body = sheet.slice(sheet.indexOf("function shelf()"), sheet.indexOf("const worth = worthAnswer"));
  const parts = body.split(/\n\s*case "(\w+)":/);
  const out = new Map<string, string>();
  for (let i = 1; i < parts.length; i += 2) out.set(parts[i], parts[i + 1]);
  return out;
}

describe("the gate (plan section 6)", () => {
  const paywall = code("components/Paywall.tsx");

  it("decides once, at mount: the app, a store build, Premium offered, the flag's stage for this shell", () => {
    expect(paywall).toMatch(
      /export function Paywall\(p: PaywallProps\) \{\s*const \[v2\] = useState\(\s*\(\) => isNativeApp\(\) && storeAvailable\(\) && premiumOffered\(true\) && paywallV2Here\(true, navigator\.userAgent\)\s*\);\s*return v2 \? <AppSheetV2 \{\.\.\.p\} \/> : <PaywallV1 \{\.\.\.p\} \/>;\s*\}/
    );
  });

  it("keeps v1 whole in the same file, renamed, so v1's own source rules still read it", () => {
    expect(paywall).toMatch(/\nfunction PaywallV1\(\{\n  headline = "Premium opens everything",/);
    expect(paywall.match(/<AppSheetV2\b/g)).toHaveLength(1);
    expect(paywall.match(/<PaywallV1\b/g)).toHaveLength(1);
    // v1's five taps (lib/tap.test.ts) and its plum (lib/premium-mark.test.ts) are where they were.
    expect(paywall.match(/ACTION_TONAL_CLASS\}/g)).toHaveLength(5);
    expect(paywall).toContain("card-premium");
  });

  it("never reaches the web: the sheet is drawn only where the app's store sells", () => {
    expect(sheet).not.toMatch(/checkoutHere|startCheckout|openPortal|ladderHere|\/api\/redeem|<Stair\b/);
  });
});

describe("the sheet's materials (DESIGN.md rules 2 and 9)", () => {
  it("is plum, marked, and free of sage", () => {
    expect(sheet).toContain("card-premium");
    expect(sheet).toMatch(/<PremiumMark\b/);
    expect(sheet).not.toMatch(/sage-/);
  });

  it("never draws the page's ink tap: every tap is cut from the plum", () => {
    expect(sheet).not.toMatch(/\bACTION_CLASS\b/);
    expect(sheet).not.toMatch(/\bACTION_ARROW_CLASS\b/);
  });

  it("has exactly one filled tap in every state, kept and pending included; v1's own You're in, which moves on by itself, has none", () => {
    const cases = shelfCases();
    expect([...cases.keys()].sort()).toEqual(["account", "have", "inPaid", "inTrial", "kept", "other", "refused", "sell"]);
    for (const [kind, branch] of cases) {
      const taps = (branch.match(/ACTION_TONAL_CLASS/g) ?? []).length;
      expect(taps, kind).toBe(kind === "inPaid" ? 0 : 1);
    }
    // Pending is the sell shelf with its store line, its one tap Done (ShelfTap).
    expect(cases.get("sell")).toMatch(/storeLine &&/);
    expect(cases.get("sell")).toMatch(/<ShelfTap\s+done=\{pending\}/);
  });

  it("brings Demos once, at the trial's You're in, and nowhere else on the sheet", () => {
    expect(sheet.match(/<DemosArt\b/g)).toHaveLength(1);
    const cases = shelfCases();
    expect(cases.get("inTrial")).toMatch(/<DemosArt pose="hello" size=\{112\}/);
    expect(cases.get("inTrial")).toMatch(/max-\[359px\]:!h-\[88px\]/);
    expect(cases.get("inTrial")).toMatch(/material="plum"/);
  });

  it("steps every other Demos off while the trial's You're in is up", () => {
    expect(sheet).toMatch(/if \(!trialIn\) return;\s*const root = document\.documentElement;\s*root\.setAttribute\("data-premium-moment", ""\);\s*return \(\) => root\.removeAttribute\("data-premium-moment"\);/);
    expect(read("components/DemosArt.tsx")).toMatch(/data-demos=""/);
    const css = read("app/globals.css");
    expect(css).toMatch(/:root\[data-premium-moment\] :is\(\[data-demos\], \.demos, \[data-clip\]\):not\(\[data-look="paywall-v2"\] \*\) \{\s*opacity: 0;\s*visibility: hidden;/);
  });
});

describe("the money states (the premium-states plan, P4; S5)", () => {
  const cases = shelfCases();

  it("kept is its own state, as the other account's is: Apple took it, so the sheet stops selling", () => {
    expect(sheet).toMatch(/: storeLine\?\.kind === "kept"\s*\? "kept"\s*: storeLine\?\.kind === "refused"\s*\? "refused"\s*: "sell";/);
    const kept = cases.get("kept") ?? "";
    expect(kept).toContain("MONEY_COPY.keptHead");
    expect(kept).toContain("MONEY_COPY.kept}");
    expect(kept).toMatch(/onClick=\{\(\) => void checkAgain\(\)\}/);
    expect(kept).toMatch(/<EmailUs where=\{MONEY_KEPT_HELP\}/);
    expect(kept).toMatch(/<NotYet onClose=\{onClose\} label=\{MONEY_COPY\.close\}/);
    expect(kept).not.toMatch(/subscribe\(\)|trial\.tap|STORE_COPY\.subscribe/);
    // No plans, no timeline (dates are null while it is out) and no Questions under it.
    expect(sheet).toMatch(/\{selling && !outstanding && store !== "noProduct" && <PlanPicker/);
    expect(sheet).toMatch(/\{kind !== "kept" && kind !== "refused" && <Questions /);
  });

  it("kept is felt as a warning, never an error, and Check again goes through Restore's path to the held transaction", () => {
    const land = sheet.slice(sheet.indexOf("function landStore("), sheet.indexOf("async function checkAgain("));
    expect(land).toMatch(/case "kept":\s*haptic\("warning"\);/);
    const check = sheet.slice(sheet.indexOf("async function checkAgain("), sheet.indexOf("const keptNow ="));
    expect(check).toMatch(/await restorePlan\(\)/);
    expect(check).not.toMatch(/haptic\("error"\)/);
    expect(check).not.toMatch(/buyPremium/);
  });

  it("every line stands in the one slot, in cream, never terracotta, with a person to email where it offers one", () => {
    expect(sheet).not.toMatch(/terracotta/);
    const view = sheet.slice(sheet.indexOf("function MoneyLineView("), sheet.indexOf("const INLINE_LINK"));
    expect(view).toMatch(/role=\{line\.alert \? "alert" : "status"\}/);
    expect(view).toMatch(/text-cream\/80/);
    expect(sheet).toMatch(/href=\{problemMailto\(where\)\}/);
    const sell = cases.get("sell") ?? "";
    expect(sell).toMatch(/store === "noProduct" && <MoneyLineView line=\{MONEY_LINES\.noProduct\}/);
    expect(sell).toMatch(/storeLine && <MoneyLineView line=\{storeLine\}/);
    // The sheet's own words, never v1's lines (STORE_COPY's stay v1's, for the golden).
    expect(sheet).not.toMatch(/STORE_COPY\.(none|pending|kept|failed|restoreFailed|noProduct|testOnly)\b/);
  });

  it("Ask to Buy's tap is Done, which closes the sheet: a second purchase is never invited", () => {
    const tap = sheet.slice(sheet.indexOf("function ShelfTap("), sheet.indexOf("function EmailUs("));
    expect(tap).toMatch(/const close = useOverlayClose\(onClose\);/);
    expect(tap).toMatch(/onClick=\{done \? close : onTap\}/);
    expect(tap).toMatch(/\{done \? MONEY_COPY\.done : children\}/);
    expect(sheet).toMatch(/\{!pending && <NotYet onClose=\{onClose\} className=\{STORE_LINK\} \/>\}/);
  });
});

describe("the sheet's words (COPY-RULES.md)", () => {
  const texts = (src: string) =>
    [...src.matchAll(/"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)].map((m) => (m[1] ?? m[2]).replace(/\$\{[^}]*\}/g, " "));
  /** What a person reads off the sheet's own JSX: the text between tags. */
  const jsxText = [...sheet.matchAll(/>([^<>{}]+)</g)].map((m) => m[1].trim()).filter(Boolean);

  /** Strings a person reads: not an import path, a table or column name, or a class. */
  const said = (src: string) => texts(src).filter((s) => !/^(\.\/|@\/|[a-z_-]+$|[a-z_]+, )/.test(s));

  it("reads the words it holds to (so a bad pattern can't pass silently)", () => {
    expect(said(copy)).toContain("Full access");
    expect(said(copy)).toContain("No payment due now");
    expect(said(copy)).toContain("Questions");
    expect(said(copy).length).toBeGreaterThan(20);
    expect(said(copy)).not.toContain("reps");
  });

  it("no em dash, no banned word, no confidence", () => {
    for (const s of [...said(copy), ...jsxText]) {
      expect(s).not.toMatch(/—/);
      expect(s).not.toMatch(/\b(gym|workout|drill|reps?|training)\b/i);
      expect(s).not.toMatch(/confiden/i);
    }
  });

  it("no $0 and no 0.00 anywhere in it: a trial is said in words", () => {
    for (const f of [sheet, copy]) expect(f).not.toMatch(/\$0|0\.00/);
  });

  it("every number on it comes from a token: no figure typed into a string", () => {
    for (const s of said(copy)) expect(s, s).not.toMatch(/\d/);
    for (const s of jsxText) expect(s, s).not.toMatch(/\d/);
  });

  it("prices only from StoreKit: the sheet types none and reads none of lib/pricing.ts", () => {
    expect(sheet).not.toMatch(/lib\/pricing|formatAud|FIRST_PRICE|aud\(/);
    expect(sheet).toMatch(/product\.displayPrice/);
  });

  it("the headline is the opener's or the sheet's own benefit line, never a figure of theirs", () => {
    expect(copy).toMatch(/export function headlineFor\(p: \{ opener\?: string \| null \}\): string \{\s*return p\.opener \|\| SHEET_V2_COPY\.headline;\s*\}/);
    expect(sheet).toMatch(/const title = headline \?\? headlineFor\(\{\}\);/);
  });

  it("the sheet keeps one negation: \"No payment due now\" beside the trial's tap, the mantra wherever that line is not shown", () => {
    expect(sheet).toMatch(/const reassure = kind === "sell" && !!trial && !!dates;/);
    const sell = shelfCases().get("sell") ?? "";
    expect(sell).toMatch(/\{reassure && \(/);
    expect(sell).toContain("SHEET_V2_COPY.noPaymentNow");
    expect(sheet.match(/SHEET_V2_COPY\.noPaymentNow/g)).toHaveLength(1);
    expect(sheet).toMatch(/\{!reassure && \(\s*<p[^>]*>\{PAYWALL_COPY\.closing\}<\/p>/);
  });
});

describe("the first screen (Charles Liu's four tests, 18 Dec)", () => {
  it("says what Premium adds, then the plans, then when you are charged, in that order", () => {
    const at = (s: string) => sheet.indexOf(s);
    expect(at("<Benefits ")).toBeGreaterThan(0);
    expect(at("<Benefits ")).toBeLessThan(at("<PlanPicker"));
    expect(at("<PlanPicker")).toBeLessThan(at("<Timeline "));
    expect(at("<Timeline ")).toBeLessThan(at("<Questions "));
  });

  it("draws three benefit lines from benefitLines, the Log's with their own count, and no section head over them", () => {
    expect(sheet).toMatch(/benefitLines\(spine \?\? null, now\)/);
    expect(sheet).not.toMatch(/SHEET_V2_COPY\.adds/);
    expect(copy).not.toMatch(/adds: "/);
  });

  it("the picked plan wears the cream ring and a filled check; the others a quiet ring", () => {
    const picker = sheet.slice(sheet.indexOf("function PlanPicker("), sheet.indexOf("/** Not yet (and Not now)"));
    expect(picker).toMatch(/on \? "plan-row-on/);
    expect(picker).toMatch(/<IconCheck size=\{14\} \/>/);
  });

  it("the free plan's allowance stands under the sheet's own headline while it sells, and never under an opener's", () => {
    expect(sheet).toMatch(/\{!headline && selling && \(\s*<p data-look="paywall-allowance"[^>]*>\s*\{SHEET_V2_COPY\.allowance\}/);
    expect(sheet.match(/SHEET_V2_COPY\.allowance/g)).toHaveLength(1);
  });

  it("rhythm belongs to the parent (DESIGN rule 7): no section is pushed down by a spacer kept for one height", () => {
    const section = (from: string, to: string) => sheet.slice(sheet.indexOf(from), sheet.indexOf(to));
    for (const [name, body] of [
      ["Questions", section("function Questions(", "function QuestionRow(")],
      ["Timeline", section("function Timeline(", "function TimelineHold(")],
      ["TimelineHold", section("function TimelineHold(", "const BENEFIT_GLYPHS")],
    ]) {
      const outer = /<(section|div)\b[^>]*className="([^"]*)"/.exec(body)?.[2] ?? "";
      expect(outer, name).toMatch(/\bmt-\d/);
      expect(outer, name).not.toMatch(/height:\d+px\)\]:mt-/);
    }
  });

  it("one pale filled object, the tap: the Save tab and the tier's chip are drawn on the plum, not filled with cream", () => {
    const picker = sheet.slice(sheet.indexOf("function PlanPicker("), sheet.indexOf("/** Not yet (and Not now)"));
    const save = /<span\s+data-look="paywall-save"\s+className="([^"]*)"/.exec(picker)?.[1] ?? "";
    expect(save).toMatch(/\btext-cream\b/);
    expect(save).not.toMatch(/\bbg-cream\b/);
    expect(sheet).toMatch(/<PremiumMark variant="chip" tone="plum" \/>/);
    expect(code("components/PremiumMark.tsx")).toMatch(/tone === "plum"/);
  });
});

describe("the trial's lines only on the server's free_trial (plan 3.4)", () => {
  it("the trial's You're in comes from youreInFor alone, which reads the verified answer", () => {
    expect(copy).toMatch(/if \(trial\?\.offer !== "free_trial"\) return \{ kind: "plain" \};/);
    expect(sheet).toMatch(/const youreIn = youreInFor\(out, offer\?\.length \?\? null, new Date\(\)\);/);
    expect(sheet).not.toMatch(/kind: "trial"/);
  });

  it("the shelf offers a trial only from StoreKit's offer, behind the rollback switch", () => {
    expect(sheet).toMatch(/const \[copyOn\] = useState\(\(\) => trialCopyOn\(\)\);/);
    expect(sheet).toMatch(/const offer = copyOn && product \? trialOffer\(product\) : null;/);
  });

  it("a purchase still out (Ask to Buy) or kept unconfirmed says no date about it, in the shelf or the Questions", () => {
    expect(sheet).toMatch(/const outstanding = !!storeLine\?\.kind;/);
    // Every date the sheet says comes through `dates`, which is null while a purchase is out,
    // and wherever nothing on the sheet can start a trial (lib/paywall-v2-copy.ts `sheetDates`, #784).
    expect(sheet).toMatch(/const dates = sheetDates\(\{ kind, outstanding, cancelBy: trial\?\.cancelBy \?\? null, endShort: trial\?\.endShort \?\? null \}\);/);
    expect(sheet.match(/trial\??\.(cancelBy|endShort)/g)).toHaveLength(2);
    expect(sheet).toMatch(/dates && product && trial\s*\? timelineSteps\(\{ \.\.\.dates,/);
    expect(sheet).toMatch(/worthAnswer\(\{ busy, trial: trial\?\.words \?\? null, cancelBy: dates\?\.cancelBy \?\? null \}\)/);
    expect(sheet).toMatch(/: dates\s*\? \{ look: "forget", q: SHEET_V2_COPY\.forget, a: forgetAnswer\(dates\.cancelBy, reach, formatHour\(TRIAL_REMINDER_HOUR\)\) \}/);
    // Its place taken by "How do I cancel?" in the trial's words while the shelf offered one,
    // and with Premium already on, by where it came from (#792, #796), held while that is read;
    // "Can I get a refund?" likewise, by who took the payment (#796).
    expect(sheet).toMatch(/const wayHeld = kind === "have" && way === undefined;/);
    expect(sheet).toMatch(/const cancel = sheetCancelAnswer\(kind, !!trial, way\?\.cancel\);/);
    expect(sheet).toMatch(/const refundSaid = sheetRefundAnswer\(kind, way\?\.source\);/);
    expect(sheet).toMatch(/loading \|\| wayHeld\s*\? null/);
    expect(sheet).toMatch(/: cancel\s*\? \{ look: "cancel", q: SHEET_V2_COPY\.cancel, a: cancel \}\s*: undefined;/);
    expect(sheet).toMatch(/: refundSaid\s*\? \{ look: "refund", q: SHEET_V2_COPY\.refund, a: refundSaid \}\s*: undefined;/);
    // The refund row never says Apple's answer on its own any more.
    expect(sheet).not.toMatch(/a: SHEET_V2_COPY\.refundAnswer/);
  });

  it("the day-12 reminder books itself once the server verified a free trial (Timothy, 17 Dec), once, where iOS allows or may be asked", () => {
    expect(sheet.match(/bookTrialReminder\(/g)).toHaveLength(1);
    expect(sheet).not.toMatch(/async function remind\(\)/);
    const effect = sheet.slice(sheet.indexOf("const booking = useRef(false);"), sheet.indexOf("}, [unlocked, reach]);"));
    // Only on the trial's You're in (the server's free_trial, youreInFor), with its dates, once.
    expect(effect).toMatch(/if \(unlocked\?\.kind !== "trial" \|\| !unlocked\.end \|\| !unlocked\.cancelBy \|\| unlocked\.booking \|\| booking\.current\) return;/);
    // Denied or no plugin: nothing asked, nothing booked; the line says the date to keep.
    expect(effect).toMatch(/if \(reach !== "granted" && reach !== "prompt"\) return;/);
    // Too late to ring (under an hour, or inside Apple's 24 hours): nothing booked.
    expect(effect).toMatch(/trialReminderAt\(\{ end, cancelBy: by, now: new Date\(\) \}\) === null\) return;/);
    expect(effect).toMatch(/void bookTrialReminder\(\{ end, cancelBy: by, now: new Date\(\), environment \}\)/);
    // The trial's You're in has one tap, Done; no Remind me, no Not now.
    expect(sheet).not.toMatch(/paywall-remind"/);
    const plan = code("app/settings/plan/page.tsx");
    expect(plan.match(/bookTrialReminder\(/g)).toHaveLength(1);
    expect(plan).toMatch(/onClick=\{\(\) => \{\s*if \(state === "busy"\) return;\s*setState\("busy"\);\s*void bookTrialReminder\(/);
  });
});

describe("the contract the cameras and gates read (plan WP5)", () => {
  it("names every part", () => {
    for (const look of [
      "paywall-v2",
      "paywall-v2-headline",
      "paywall-benefits",
      "paywall-no-payment",
      "paywall-questions",
      "paywall-plans",
      "paywall-plan-price",
      "paywall-per-month",
      "paywall-save",
      "paywall-terms",
      "paywall-subscribe",
      "paywall-cancel-by",
      "paywall-links",
      "paywall-youre-in",
      "paywall-done",
      "paywall-reminder-set",
      "paywall-timeline",
    ]) {
      expect(read(SHEET), look).toContain(`"${look}"`);
    }
    expect(read(SHEET)).toContain("data-look={`paywall-q-${row.look}`}");
    for (const q of ["worth", "refund", "forget", "cancel"]) expect(read(SHEET)).toContain(`look: "${q}"`);
    expect(read("app/settings/plan/page.tsx")).toContain('data-look="plan-trial-remind"');
  });

  it("Settings, Plan stays neutral: no plum and no Premium surface there", () => {
    expect(code("app/settings/plan/page.tsx")).not.toMatch(/plum|card-premium/);
  });
});

describe("FREE_DAYS has one home (plan 3.2)", () => {
  it("the Log reads it from lib/allowance-copy.ts and keeps no copy of its own", () => {
    const log = code("app/history/page.tsx");
    expect(log).toMatch(/import \{ FREE_DAYS \} from "@\/lib\/allowance-copy";/);
    expect(log).not.toMatch(/const FREE_DAYS\b/);
    expect(read("lib/allowance-copy.ts")).toMatch(/export const FREE_DAYS = 7;/);
  });
});
