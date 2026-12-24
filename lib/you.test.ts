import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { onlyHere } from "@/components/you/Who";
import { EARNED, EDGE } from "@/components/you/pictures";
import { achievements, tallyOf, type Achievement } from "./achievements";
import type { RepRow } from "./client-data";
import { lifeOf } from "./life";
import { coinsValue, earnedFirst, factsOf, nearest, sayNote, sayValue } from "./you";

/*
 * You, worked out (lib/you.ts): what each number on it is, and that it is the one
 * the rest of the app says.
 */
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const src = (path: string) => strip(readFileSync(path, "utf8"));
const life = (recordings: number) => lifeOf(Array.from({ length: recordings }, (_, i) => ({ id: `r${i}`, created_at: new Date(Date.UTC(2026, 0, 1 + i)).toISOString(), lesson_id: null })));

describe("the three numbers", () => {
  it("are the days in a row, the recordings on the record and the gold ones", () => {
    expect(factsOf(life(311), 267, 267)).toEqual([
      { kind: "run", n: 267, words: "days in a row" },
      { kind: "recordings", n: 311, words: "recordings" },
      { kind: "gold", n: 6, words: "gold records" },
    ]);
  });
  it("say the best run while there is no gold one, so nobody is shown a nought for something they have not got to", () => {
    expect(factsOf(life(22), 6, 7)[2]).toEqual({ kind: "best", n: 7, words: "best run" });
    /* the run they are on can be the best before it has been stored as one */
    expect(factsOf(life(22), 9, 7)[2].n).toBe(9);
  });
  it("count a full record as gold from the recording that filled it, as Today does", () => {
    expect(factsOf(life(44), 1, 1)[2].kind).toBe("best");
    expect(factsOf(life(45), 1, 1)[2]).toEqual({ kind: "gold", n: 1, words: "gold record" });
    expect(factsOf(life(46), 1, 1)[2].n).toBe(1);
  });
  /* a star is what a score earns, and beside a 7 it read as seven of them */
  it("wear his tail for a run, the longest one coiled, and a star on none of them", () => {
    const facts = src("components/you/Facts.tsx");
    expect(facts).toMatch(/run: \(n\) => art\.tail\(n > 0\)/);
    expect(facts).toMatch(/best: \(\) => EARNED\.fortnight/);
    expect(facts).not.toMatch(/art\.star/);
  });
  it("say one of a thing as one", () => {
    expect(factsOf(life(1), 1, 1).map((f) => f.words)).toEqual(["day in a row", "recording", "best run"]);
    expect(factsOf(life(1), 0, 0).map((f) => f.words)[0]).toBe("days in a row");
  });
});

describe("what they have earned", () => {
  const badge = (id: string, progress: number): Achievement => ({ id, name: id, requirement: "", earned: progress >= 1, progress, sofar: null, skill: null, won: null });
  const all = [badge("a", 1), badge("b", 0.2), badge("c", 1), badge("d", 0.9), badge("e", 0.9)];
  it("stands the hardest at the front, and none they have not got", () => {
    expect(earnedFirst(all).map((a) => a.id)).toEqual(["c", "a"]);
  });
  it("puts one this phone has not shown them yet where they are looking", () => {
    expect(earnedFirst(all, "a").map((a) => a.id)).toEqual(["a", "c"]);
  });
  it("shows only the nearest of the rest, the easier of two as near", () => {
    expect(nearest(all)?.id).toBe("d");
    expect(nearest([badge("a", 1)])).toBeNull();
  });
  it("says how near in a number they can check", () => {
    const rep = { id: "r", lesson_id: null, created_at: new Date(2026, 7, 9).toISOString(), duration_s: 48, transcript: "The best part of my week was a long walk by the river with my sister after work on Friday, talking about nothing much.", wpm: 145, filler_count: 5, fillers: [], pauses: [], stars: 2, ethos_index: 690, dimensions: null, mode: "daily", mods: [] } as unknown as RepRow;
    /* six days, a day missed, and then more: one a day */
    const many = Array.from({ length: 22 }, (_, i) => ({ ...rep, id: `r${i}`, created_at: new Date(2026, 7, 1 + i + Math.floor(i / 6)).toISOString() }));
    const by = Object.fromEntries(achievements(tallyOf(many)).map((a) => [a.id, a]));
    expect(by.seven).toMatchObject({ requirement: "Score 700 or higher", sofar: "Your best is 690", earned: false });
    expect(by.thirty.sofar).toBe("22 so far");
    expect(by.week.sofar).toBe("Your best run is 6");
    expect(by.minute.sofar).toBe("Your longest is 48");
  });

  it("is worked out from every recording there is: past ninety, the ones before are read once, and until they are nothing is said", () => {
    const counted = src("components/you/useCounted.ts");
    expect(counted).toMatch(/return isWhole\(rows, spine, was\) \? \{ rows, was \} : \("part" as const\);/);
    expect(counted).toMatch(/if \(all !== "part" \|\| !oldest \|\| unread\) return;/);
    expect(counted).toMatch(/fetchRepsBefore\(oldest\)/);
    expect(counted).toMatch(/const late = all === "part" && unread \? "failed" : null;/);
    expect(counted).toMatch(/if \(tally && ways\) keepCount\(phoneAccount\(\), \{ \.\.\.tally, ways \}\);/);
    /* and one that did not come is said in its place, with its own way to ask again */
    expect(src("app/you/page.tsx")).toMatch(/<EarnedComing failed=\{you\.badges === "failed"\} onRetry=\{you\.retryCounted\} \/>/);
  });

  it("says when each was earned and plays the recording that did it, as long as it is still there", () => {
    const earned = src("components/you/Earned.tsx");
    expect(earned).toMatch(/\{earnedLine\(of\.id, of\.won\)\}/);
    expect(earned).toMatch(/\{here\(of\.won\.rep\) \? <div[^>]*><LinkRow href=\{withFrom\(`\/rep\/\$\{of\.won\.rep\}`, "you"\)\} label="Hear that one"/);
    expect(src("app/you/page.tsx")).toMatch(/here=\{\(rep\) => !!you\.spine\?\.some\(\(r\) => r\.id === rep\)\}/);
    expect(src("app/rep/[id]/page.tsx")).toMatch(/from === "you" \? BACK_YOU/);
  });

  it("has all of them behind the heading, and only the nearest of the rest on the page", () => {
    const earned = src("components/you/Earned.tsx");
    const page = earned.slice(earned.indexOf("export function Earned("), earned.indexOf("export function EarnedComing("));
    expect(page).toMatch(/data-look="you-all" [^\n]*onClick=\{onAll\}/);
    expect(page).toMatch(/have\.map\(/);
    expect(page).not.toMatch(/\ball\.map\(/);
    expect(earned.slice(earned.indexOf("function All("))).toMatch(/all\.map\(/);
  });

  it("stands every drawing on its own ink, so a shelf of them starts at one edge", () => {
    expect(Object.keys(EDGE).sort()).toEqual(Object.keys(EARNED).sort());
    for (const at of Object.values(EDGE)) { expect(at).toBeGreaterThan(0); expect(at).toBeLessThan(12); }
    expect(readFileSync("app/globals.css", "utf8")).toMatch(/\.you-thing > span, \.you-next-art \{ translate: calc\(var\(--ink-at, 0\) \/ 48 \* -100%\) 0; \}/);
  });
});

/* Weeks of talking came to one digit going bold in a grey line. */
describe("a level reached", () => {
  const up = src("components/you/LevelUp.tsx");
  it("comes up by itself, once, and only when nothing else is up", () => {
    const page = src("app/you/page.tsx");
    expect(page).toMatch(/useLevelUp\(you\.xp, clear && !drop\.open && you\.guest === false, \(\) => setSheet\(\{ is: "level" \}\)\)/);
    expect(up).toMatch(/owedLevelFrom\(level\) === null\) return;/);
    expect(up).toMatch(/if \(claimLevel\(level\)\) reached\.current\(\);/);
  });
  it("lands on the last note of its sound, and is there at once with motion off", () => {
    expect(up).toMatch(/LANDS_MS - Math\.round\(SOUND_HITS\.level\.land \* 1000\)/);
    expect(up).toMatch(/window\.setTimeout\(\(\) => setThere\(true\), LANDS_MS\)/);
    expect(up).toMatch(/useState\(still\)/);
  });
  it("is one thing on a sheet, with one key; and the way to the next is a line, there and under the name", () => {
    expect(up.match(/<Key\b/g)).toHaveLength(1);
    expect(up).not.toMatch(/<Demos\b/);
    expect(src("components/you/Who.tsx")).toMatch(/<LevelLine total=\{xp\?\.total \?\? null\} \/>/);
  });
});

describe("somebody with recordings and no account", () => {
  it("is told where they are, and once they have given an email, what is left to do", () => {
    expect(onlyHere(3, false)).toBe("3 recordings, only in this browser");
    expect(onlyHere(1, false)).toBe("1 recording, only in this browser");
    expect(onlyHere(3, true)).toBe("Open the link in your email to keep them");
    expect(onlyHere(1, true)).toBe("Open the link in your email to keep it");
    /* it comes from what the phone holds of the session, the way the gate reads it */
    expect(readFileSync("components/you/useYou.ts", "utf8")).toMatch(/is \? readAccountState\(\)\.then\(\(a\) => setAsked\(a\?\.pendingEmail \?\? false\)\)/);
  });
});

describe("the rows at the foot", () => {
  it("say what each page holds", () => {
    expect(sayValue(5)).toBe("5 saved");
    expect(sayNote(5, 3)).toBe("3 to try out loud today");
    expect(sayNote(5, 0)).toBeNull();
    /* before there is anything on it, the row says what it is */
    expect(sayValue(0)).toBeUndefined();
    expect(sayNote(0, 0)).toBe("Better words for what you said");
    expect([0, 1, 9].map(coinsValue)).toEqual(["No coins yet", "1 coin", "9 coins"]);
  });
});

/* ------------------------------------------------------------- the page itself */


describe("You", () => {
  const page = src("app/you/page.tsx");
  const who = src("components/you/Who.tsx");
  const hook = src("components/you/useYou.ts");

  it("counts nothing a second way: the record's own reading, the streak the freezes have been into, and one level curve", () => {
    expect(hook).toMatch(/lifeOf\(spine, \{ focus: me\.focus, weakest: weakestOf\(rows \?\? \[\]\) \}\)/);
    expect(hook).toMatch(/syncFreezes\(all\)/);
    expect(page).toMatch(/factsOf\(life, streak\.current, streak\.longest\)/);
    expect(who).toMatch(/xpStanding\(/);
  });

  it("draws nothing it has not read: no number while it is on its way, and a failure where the number would have been", () => {
    expect(page).toMatch(/you\.failed \? <ErrorState/);
    expect(who).toMatch(/if \(xp === "failed"\) return said \? <p className="you-line" \/> : <ErrorLine[^>]*onRetry=\{onRetry\}>/);
    expect(hook).toMatch(/if \(!drawn\.current\) setFailed\(true\);/);
    expect(page).not.toMatch(/\?\? 0/);
    /* a row that waits for something that is not coming says so: the coins are paid from the recordings */
    expect(hook).toMatch(/if \(!read\.ok\) \{\s*setCoins\(\(was\) => was \?\? "failed"\);/);
  });

  it("says a page that did not come once, and one key asks for all of it again", () => {
    expect(page).toMatch(/const again = \(\) => \{ you\.retry\(\); if \(plan\.failed\) plan\.retry\(\); \};/);
    expect(page).toMatch(/\{\.\.\.wentWrong\("Your numbers"\)\} onRetry=\{again\}/);
    expect(hook).toMatch(/retry: \(\) => \{ void load\(\); if \(xp === "failed"\) void loadXp\(\); if \(say === "failed"\) void loadSay\(\); if \(profile === "failed"\) void loadProfile\(\); \}/);
    expect(who).toMatch(/if \(xp === "failed"\) return said \?/);
    /* and the rows at the foot say nothing more: it was said four times */
    expect(page).toMatch(/const late = you\.failed \? undefined : "Didn’t load";/);
    expect(page.match(/=== "failed" \? late :/g)).toHaveLength(2);
    expect(page.match(/Didn’t load/g)).toHaveLength(1);
    expect(src("components/you/PlanPlace.tsx")).not.toMatch(/Didn’t load/);
  });

  it("says the days in a row once the freezes have been into them, never a smaller number that jumps", () => {
    expect(hook).toMatch(/warm && heldSpine\(\) \? heldFreezes\(\) : null/);
    expect(hook.match(/computeStreak\(/g)).toHaveLength(1);
    expect(hook).toMatch(/f\.ok \? f\.data : was \?\? \{ streak: computeStreak\(/);
  });

  it("never stands \"Add your name\" over a name that has only not arrived", () => {
    expect(who).toMatch(/if \(!known\) return/);
    expect(who.indexOf("if (!known) return")).toBeLessThan(who.indexOf('"Add your name"'));
  });

  it("asks somebody with recordings and no account to put their name on them, on the first run's own page, and comes back", () => {
    expect(page).toMatch(/const nobodys = you\.guest === true && !!life && life\.recordings > 0;/);
    /* and once they have given an email, to the page about its letter */
    expect(who).toMatch(/href=\{`\$\{asked \? "\/signup" : NAME_PAGE\}\?next=\/you`\}/);
  });

  it("has one sheet up at a time, and the month's price drop waits for all of them", () => {
    expect(page).toMatch(/const \[sheet, setSheet\] = useState<Sheet \| null>\(null\);/);
    expect(page).toMatch(/const clear = from !== undefined && from !== "checkout" && sheet === null && !avatar\.sheet && paywall === null;/);
    expect(page).toMatch(/usePriceDrop\(plan\.view, clear\)/);
  });

  it("has no card on it, no second progress bar and no road", () => {
    for (const f of ["app/you/page.tsx", ...["Avatar", "Earned", "Facts", "Five", "LevelUp", "PlanPlace", "Who"].map((n) => `components/you/${n}.tsx`)]) {
      expect(src(f), f).not.toMatch(/className="[^"]*\b(card|flat|elev-\d|eyebrow)\b/);
      expect(src(f), f).not.toMatch(/LevelMeter|xp-fill|The road|<Ring\b/);
    }
  });

  it("the gear is the icon alone, named, in the bar, so it is there however far down the page is", () => {
    expect(who).toMatch(/<Link href="\/settings" aria-label="Settings" data-look="settings-gear" className="ico"><GearIcon \/><\/Link>/);
    expect(page).toMatch(/barTrailing=\{<Gear \/>\}/);
  });
});

/*
 * Premium by invite code: Timothy's own words for it (#485), and the way to what it
 * gives, which is the Premium sheet's own list and sells nothing.
 */
describe("the plan's place", () => {
  const place = src("components/you/PlanPlace.tsx");
  it("says Timothy's line for a code, with Explore to what Premium gives", () => {
    expect(place).toMatch(/label=\{CODE_LINE\} value=\{CODE_EXPLORE\} onOpen=\{onExplore\}/);
    expect(src("app/you/page.tsx")).toMatch(/sheet\?\.is === "have" \? <PremiumHave onClose=\{shut\} \/>/);
    const have = src("components/premium/PremiumHave.tsx");
    expect(have).toMatch(/webGives\(!isNativeApp\(\) && videoOffered\(false\)\)/);
    expect(have).not.toMatch(/royal|coloured|Start at|PAYWALL_COPY|PriceLine|<Price/);
  });
  it("is never the door to buy one while it is not known, nor under a payment that has just gone through", () => {
    const row = place.slice(place.indexOf("const row = "), place.indexOf("return (\n    <div ref={place}"));
    expect(row.indexOf("plan.failed")).toBeGreaterThan(-1);
    expect(row.indexOf('plan.view.kind === "unknown"')).toBeLessThan(row.indexOf("See Premium"));
    expect(row).toMatch(/return late \?\? <Row look="premium-door"/);
  });
});
