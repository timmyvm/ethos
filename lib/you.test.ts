import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { tailRun } from "@/components/demos/tail-days";
import { EARNED, EDGE } from "@/components/you/pictures";
import { achievements, tallyOf, type Achievement } from "./achievements";
import type { RepRow } from "./client-data";
import { coinsValue, earnedFirst, recordedSince, sayNote, sayValue, stillToCome, tailSays, wonOn } from "./you";

/*
 * You, worked out (lib/you.ts): what each number on it is, and that it is the one
 * the rest of the app says.
 */
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const src = (path: string) => strip(readFileSync(path, "utf8"));

describe("his tail", () => {
  it("says how many days, and the most there have been where that is more", () => {
    expect(tailSays({ days: 6, best: 7 })).toEqual({ says: "6 days in a row", aside: "Best 7" });
    expect(tailSays({ days: 1, best: 4 })).toEqual({ says: "1 day", aside: "Best 4" });
    /* the run they are on is the best there has been, and that is worth more than the same number twice */
    expect(tailSays({ days: 12, best: 12 })).toEqual({ says: "12 days in a row", aside: "Your longest yet" });
    expect(tailSays({ days: 1, best: 1 })).toEqual({ says: "1 day", aside: null });
  });
  it("with none on it says what puts the first one on, and never a nought", () => {
    expect(tailSays({ days: 0, best: 0 })).toEqual({ says: "Talk today and the first stripe goes on.", aside: null });
    /* a run that has ended is not said to have; what it came to still is, once it was a week */
    expect(tailSays({ days: 0, best: 40 })).toEqual({ says: "Talk today and the first stripe goes on.", aside: "Best 40" });
    expect([1, 2, 6, 7].map((best) => tailSays({ days: 0, best }).aside)).toEqual([null, null, null, "Best 7"]);
  });
  it("is the days the recordings came to, and not before it is known which of them something covered", () => {
    const now = new Date(2026, 11, 25, 12);
    const spine = [2, 1, 0].map((n) => ({ id: `r${n}`, created_at: new Date(2026, 11, 25 - n, 9).toISOString() }));
    expect(tailSays(tailRun({ spine, best: 9, now }))).toEqual({ says: "3 days in a row", aside: "Best 9" });
    expect(src("components/you/useYou.ts")).toMatch(/spine && run \? tailRun\(\{ spine, rows, frozenDays: run\.frozenDays, keptDays: run\.keptDays, best: run\.streak\.longest, premium \}\) : null/);
  });
  it("is as tall as it will be in the first frame of a tab that comes in under a thumb", () => {
    expect(src("components/you/Tail.tsx")).toMatch(/useState<Size>\(\(\) => \(warm \? sizeHere\(\) : TALL\)\)/);
  });
  it("is one thing to press and opens whole; one that is not known is dots, and never a tail with nothing on it", () => {
    const tail = src("components/you/Tail.tsx");
    expect(tail.match(/<button\b/g)).toHaveLength(1);
    expect(tail).toMatch(/if \(!run\) \{/);
    expect(tail).toMatch(/pose=\{failed \? "unplugged" : "neutral"\}/);
    expect(src("app/you/page.tsx")).toMatch(/<TailSheet run=\{you\.tail\} from="you"/);
  });
});

describe("what they have earned", () => {
  const badge = (id: string, progress: number, day = 0): Achievement => ({ id, name: id, requirement: "", rule: "", earned: progress >= 1, progress, sofar: null, far: null, skill: null, won: progress >= 1 ? { rep: id, at: new Date(2026, 5, day).toISOString(), n: 1 } : null });
  const all = [badge("a", 1, 3), badge("b", 0.2), badge("c", 1, 9), badge("d", 0.9), badge("e", 0.9), badge("f", 1, 1)];
  it("stands the newest at the front, and none they have not got", () => {
    expect(earnedFirst(all).map((a) => a.id)).toEqual(["c", "a", "f"]);
  });
  it("puts one this phone has not shown them yet where they are looking", () => {
    expect(earnedFirst(all, "f").map((a) => a.id)).toEqual(["f", "c", "a"]);
  });
  it("has the rest after them, the nearest first, the easier of two as near", () => {
    expect(stillToCome(all).map((a) => a.id)).toEqual(["d", "e", "b"]);
    expect(stillToCome([badge("a", 1, 1)])).toEqual([]);
  });
  it("says the day under each, and the year where it was not this one", () => {
    const now = new Date(2026, 11, 25);
    expect(wonOn(new Date(2026, 11, 14).toISOString(), now)).not.toMatch(/2026/);
    expect(wonOn(new Date(2025, 11, 14).toISOString(), now)).toMatch(/2025/);
  });
  it("says how near in a number they can check", () => {
    const rep = { id: "r", lesson_id: null, created_at: new Date(2026, 7, 9).toISOString(), duration_s: 48, transcript: "The best part of my week was a long walk by the river with my sister after work on Friday, talking about nothing much.", wpm: 145, filler_count: 5, fillers: [], pauses: [], stars: 2, ethos_index: 690, dimensions: null, mode: "daily", mods: [] } as unknown as RepRow;
    /* six days, a day missed, and then more: one a day */
    const many = Array.from({ length: 22 }, (_, i) => ({ ...rep, id: `r${i}`, created_at: new Date(2026, 7, 1 + i + Math.floor(i / 6)).toISOString() }));
    const by = Object.fromEntries(achievements(tallyOf(many)).map((a) => [a.id, a]));
    expect(by.seven).toMatchObject({ requirement: "Score 700 or higher", sofar: "Your best is 690", far: "690 of 700", earned: false });
    expect([by.thirty.sofar, by.thirty.far]).toEqual(["22 so far", "22 of 30"]);
    expect([by.week.sofar, by.week.far]).toEqual(["Your best run is 6", "6 of 7"]);
    expect([by.minute.sofar, by.minute.far]).toEqual(["Your longest is 48", "48 of 60"]);
    /* one that is not a count of anything has nothing at its right */
    expect([by.clean.far, by.under3.far, by.nolike.far]).toEqual([null, null, null]);
  });

  it("is worked out from every recording there is: past ninety, the ones before are read once, and until they are nothing is said", () => {
    const counted = src("components/you/useCounted.ts");
    expect(counted).toMatch(/return isWhole\(rows, spine, was\) \? \{ rows, was \} : \("part" as const\);/);
    expect(counted).toMatch(/if \(all !== "part" \|\| !oldest \|\| unread\) return;/);
    expect(counted).toMatch(/fetchRepsBefore\(at\), LONG_READ_MS/);
    expect(counted).toMatch(/void read\(oldest, \(\) => live\);/);
    expect(counted).toMatch(/const late = all === "part" && unread \? "failed" : null;/);
    expect(counted).toMatch(/if \(tally && ways\) keepCount\(phoneAccount\(\), \{ \.\.\.tally, ways \}\);/);
    /* and one that did not come keeps its place, and is asked for again with everything else */
    expect(src("app/you/page.tsx")).toMatch(/earned \? <Earned [^\n]*: <EarnedComing \/>/);
    expect(src("components/you/useYou.ts")).toMatch(/counted\.badges === "failed" \? counted\.retry\(\) : null/);
  });

  it("says when each was earned and plays the recording that did it, as long as it is still there", () => {
    const earned = src("components/you/Earned.tsx");
    expect(earned).toMatch(/\$\{earnedLine\(of\.id, of\.won\)\}\./);
    expect(earned).toMatch(/of\.won && here\(of\.won\.rep\) \? <KeyLink href=\{withFrom\(`\/rep\/\$\{of\.won\.rep\}`, "you"\)\}>Hear that one<\/KeyLink> : null/);
    expect(src("app/you/page.tsx")).toMatch(/here=\{\(rep\) => !!you\.spine\?\.some\(\(r\) => r\.id === rep\)\}/);
  });

  it("has the newest three on the page and the nearest of the rest, and all of them behind the heading, drawn the same", () => {
    const earned = src("components/you/Earned.tsx");
    const page = earned.slice(earned.indexOf("export function Earned("), earned.indexOf("function Won("));
    expect(earned).toMatch(/const ON_PAGE = 3;/);
    expect(page).toMatch(/data-look="you-all" [^\n]*onClick=\{onAll\}/);
    expect(page).toMatch(/have\.slice\(0, ON_PAGE\)\.map\(\(a\) => <Won /);
    expect(page).toMatch(/\{next \? <ToCome /);
    expect(page).not.toMatch(/\ball\.map\(/);
    const all = earned.slice(earned.indexOf("function All("));
    expect(all).toMatch(/have\.map\(\(a\) => <Won /);
    expect(all).toMatch(/rest\.map\(\(a\) => <ToCome /);
  });

  it("has names that stand on one line under a picture, but for the one that has to say what it counted, and rules on one line of a row", () => {
    for (const a of achievements(null)) {
      if (a.id !== "under3") expect(a.name.length, a.name).toBeLessThanOrEqual(13);
      expect(a.rule.length, a.rule).toBeLessThanOrEqual(31);
    }
  });

  it("stands every drawing on its own ink, so a shelf of them starts at one edge", () => {
    expect(Object.keys(EDGE).sort()).toEqual(Object.keys(EARNED).sort());
    for (const at of Object.values(EDGE)) { expect(at).toBeGreaterThan(0); expect(at).toBeLessThan(12); }
    expect(readFileSync("app/globals.css", "utf8")).toMatch(/\.you-thing > span, \.you-close-up \{ translate: calc\(var\(--ink-at, 0\) \/ 48 \* -100%\) 0; \}/);
  });
});

/* "Level 4, 190 XP to level 5": nobody knew what it was for, and pressed it opened a box for another name. */
describe("under their name", () => {
  const now = new Date(2026, 11, 25);
  const from = (n: number, first: Date) => Array.from({ length: n }, (_, i) => ({ created_at: new Date(first.getTime() + i * 3_600_000).toISOString() }));
  const says = (n: number, first: Date) => recordedSince(from(n, first), now).replace(/\u00a0/g, " ");
  it("says how much they have recorded and since when, and the year where it was not this one", () => {
    expect(says(82, new Date(2026, 9, 16, 9))).toBe("82 recordings since 16 October");
    expect(says(1, new Date(2026, 11, 25, 9))).toBe("1 recording since 25 December");
    expect(says(1366, new Date(2025, 1, 3, 9))).toBe("1,366 recordings since 3 February 2025");
    expect(recordedSince([], now)).toBe("Nothing recorded yet");
  });
  it("turns after the count and nowhere else, on a phone where it is two lines", () => {
    expect(recordedSince(from(82, new Date(2026, 9, 16, 9)), now).match(/ /g)).toHaveLength(1);
  });
  it("is only read: the pencil beside the name is the way to change that, and no level and no XP is on the page", () => {
    const who = src("components/you/Who.tsx");
    expect(who).toMatch(/<p className="you-line" data-look="you-since">\{recordedSince\(spine\)\}<\/p>/);
    for (const f of ["app/you/page.tsx", "app/you/layout.tsx", ...["Avatar", "Earned", "Five", "Tail", "Who"].map((n) => `components/you/${n}.tsx`), "components/you/useYou.ts"]) expect(src(f), f).not.toMatch(/\bXP\b|\bxp\b|[Ll]evel/);
  });
});

/* A designer used the app for an hour and never found the lessons: they were one row on Today, on some days. */
describe("the lessons", () => {
  const five = src("components/you/Five.tsx");
  it("are the first row under Your skills, whatever else there is, and open the sheet Today opens", () => {
    expect(five).toMatch(/<Lessons life=\{life\} onOpen=\{onLessons\} \/>\s*\{rows && !none/);
    expect(src("app/you/page.tsx")).toMatch(/sheet\?\.is === "lessons" && life \? <LessonsSheet life=\{life\}/);
  });
  it("say how many are done of how many there are, and before any is, how many there are", () => {
    expect(five).toMatch(/done \? `\$\{done\} of \$\{LESSONS\.length\}` : LESSONS\.length/);
  });
  it("say no where there is nothing to open yet, and are never dead under a thumb", () => {
    expect(five).toMatch(/aria-disabled=\{life \? undefined : true\} data-no=\{life \? undefined : ""\}/);
  });
});

describe("somebody with recordings and no account", () => {
  const who = src("components/you/Who.tsx");
  it("is told what an account is for, in the one sentence there is for it, and once they have given an email, which letter to open", () => {
    expect(who).toMatch(/import \{ NEXT_ONE \} from "@\/lib\/auth-words";/);
    expect(who).toMatch(/if \(!asked\) return <p className="you-line text-balance">\{NEXT_ONE\}<\/p>;/);
    expect(who).toMatch(/Open the link I sent to <Address strong>\{asked\.email\}<\/Address>/);
    /* it comes from what the phone holds of the session, the way the gate reads it */
    expect(src("components/you/useYou.ts")).toMatch(/is \? readAccountState\(\)\.then\(\(a\) => \{ if \(a\?\.pendingEmail\) setAsked\(emailAsked\(\) \?\? /);
  });
  it("has one key, and it does what it says: the name's own page, or the same letter again, a minute after the last one", () => {
    expect(who).toMatch(/<KeyLink href=\{`\$\{NAME_PAGE\}\?next=\/you`\} className="mt-5">Create an account<\/KeyLink>/);
    expect(who).toMatch(/await createAccount\(asked\.email, "", "\/you"\)/);
    expect(who).toMatch(/useSecondsLeft\(from \+ AGAIN_MS\)/);
    expect(who).toMatch(/<Counting left=\{left\}>Send it again<\/Counting>/);
  });
});

describe("the rows at the foot", () => {
  it("say what each page holds", () => {
    expect(sayValue(5)).toBe("5 phrases");
    expect(sayValue(1)).toBe("1 phrase");
    expect(sayNote(5, 3)).toBe("3 to say out loud today");
    expect(sayNote(5, 0)).toBeNull();
    /* before there is anything on it, the row says what it is */
    expect(sayValue(0)).toBeUndefined();
    expect(sayNote(0, 0)).toBe("Better words for what you said");
    expect([0, 1, 9].map(coinsValue)).toEqual(["No coins", "1 coin", "9 coins"]);
  });
});

/* ------------------------------------------------------------- the page itself */


describe("You", () => {
  const page = src("app/you/page.tsx");
  const who = src("components/you/Who.tsx");
  const hook = src("components/you/useYou.ts");

  it("counts nothing a second way: the record's own reading, and the streak the days off have been into", () => {
    expect(hook).toMatch(/lifeOf\(spine, \{ focus: me\.focus, weakest: weakestOf\(rows \?\? \[\]\) \}\)/);
    expect(hook).toMatch(/syncFreezes\(all\)/);
  });

  it("draws nothing it has not read: what did not come keeps its place as dots, and no nought", () => {
    expect(hook).toMatch(/if \(!drawn\.current\) setFailed\(true\);/);
    expect(page).not.toMatch(/\?\? 0/);
    expect(who).toMatch(/if \(!spine\) return <p className="you-line" aria-hidden="true"><Skeleton /);
    /* the coins are paid from the recordings, so with those unread they are not known either */
    expect(hook).toMatch(/if \(!read\.ok\) \{\s*setCoins\(\(was\) => was \?\? "failed"\);/);
    expect(page).toMatch(/value=\{typeof you\.coins === "number" \? coinsValue\(you\.coins\) : null\}/);
  });

  it("says it once, under his tail, and one press asks for all of it again and stays until it has answered", () => {
    expect(page.match(/didn’t load/g)).toHaveLength(1);
    expect(page).toMatch(/\{you\.missing \? <ErrorLine className="mt-3" onRetry=\{you\.retry\}>Some of this didn’t load\.<\/ErrorLine> : null\}/);
    expect(hook).toMatch(/const retry = \(\) => Promise\.all\(\[/);
    /* nothing says it has loaded because it is being tried again: the line fell off the page and climbed back */
    expect(hook).not.toMatch(/was === "failed" \? (null|"loading") : was/);
    expect(page).toMatch(/failed: you\.missing/);
  });

  it("says the days in a row once the days off have been into them, never a smaller number that jumps", () => {
    expect(hook).toMatch(/warm && heldSpine\(\) \? heldFreezes\(\) : null/);
    expect(hook.match(/computeStreak\(/g)).toHaveLength(1);
    expect(hook).toMatch(/f\.ok \? f\.data : was \?\? \{ streak: computeStreak\(/);
  });

  it("never stands \"Add your name\" over a name that has only not arrived", () => {
    expect(who).toMatch(/if \(!known\) return/);
    expect(who.indexOf("if (!known) return")).toBeLessThan(who.indexOf('"Add your name"'));
  });

  it("is the same page from the first day, with the one key that changes it", () => {
    expect(page).toMatch(/const none = life\?\.recordings === 0;/);
    expect(page).toMatch(/\{none \? <KeyLink href="\/" className="mt-4">Talk for a minute<\/KeyLink> : null\}/);
    expect(page).toMatch(/const nobodys = you\.guest === true && !!life && !none;/);
  });

  it("has one sheet up at a time, and what comes up by itself waits for all of them", () => {
    expect(page).toMatch(/const \[sheet, setSheet\] = useState<Sheet \| null>\(null\);/);
    expect(page).toMatch(/const clear = sheet === null && !avatar\.sheet;/);
    expect(page).toMatch(/useYourPlan\(\{ [^\n]*\bclear\b/);
  });

  it("has no card on it, no progress bar and no road", () => {
    for (const f of ["app/you/page.tsx", ...["Avatar", "Earned", "Five", "Tail", "Who"].map((n) => `components/you/${n}.tsx`)]) {
      expect(src(f), f).not.toMatch(/className="[^"]*\b(card|flat|elev-\d|eyebrow)\b/);
      expect(src(f), f).not.toMatch(/LevelMeter|LevelLine|xp-fill|The road|<Ring\b/);
    }
  });

  /* A shop with nothing for sale is a row that opens a wall. */
  it("says nothing of the four Premium has where nothing is for sale", () => {
    expect(src("components/you/Five.tsx")).toMatch(/premium === false && onSale \? \(/);
    expect(page).toMatch(/<Five you=\{you\} onSale=\{money\.onSale\}/);
  });

  it("the gear is the icon alone, named, in the bar, so it is there however far down the page is", () => {
    expect(who).toMatch(/<Link href="\/settings" aria-label="Settings" data-look="settings-gear" className="ico"><GearIcon \/><\/Link>/);
    expect(page).toMatch(/barTrailing=\{<Gear \/>\}/);
  });
});
