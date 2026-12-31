import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { at, stripeOf, weave } from "@/components/demos/tail";
import { tailRun } from "@/components/demos/tail-days";
import { EARNED, HUE } from "@/components/you/pictures";
import { heroLies, heroMarkup } from "@/components/you/tail-hero";
import { achievements, tallyOf, type Achievement } from "./achievements";
import type { RepRow } from "./client-data";
import { skillHue } from "./trait-sheet";
import { bestScore, coinsHeld, coinsValue, earnedFirst, figSize, recordedSince, recordingsHeld, sayNote, sayValue, stillToCome, tailFigure, tailSays, wonOn } from "./you";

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
  it("is the count as a figure set on it, with what it is beside it, and no figure where there is none", () => {
    expect(tailFigure({ days: 6 })).toEqual({ n: "6", of: "days in a row" });
    expect(tailFigure({ days: 1 })).toEqual({ n: "1", of: "day" });
    expect(tailFigure({ days: 128 })).toEqual({ n: "128", of: "days in a row" });
    /* never a nought on his tail */
    expect(tailFigure({ days: 0 })).toBeNull();
    /* and it says what the line said: nothing is counted a second way */
    for (const days of [1, 2, 6, 40]) { const f = tailFigure({ days })!; expect(`${f.n} ${f.of}`).toBe(tailSays({ days, best: days }).says); }
  });
  it("is as tall as it will be in the first frame of a tab that comes in under a thumb", () => {
    expect(src("components/you/Tail.tsx")).toMatch(/useState<Size>\(\(\) => \(warm \? sizeHere\(\) : TALL\)\)/);
  });
  it("is one thing to press and opens whole; one that is not known is dots, and never a tail with nothing on it", () => {
    const tail = src("components/you/Tail.tsx");
    expect(tail.match(/<button\b/g)).toHaveLength(1);
    expect(tail).toMatch(/if \(!run\) \{/);
    expect(tail).toMatch(/<Skeleton className="you-tail-dots" \/>/);
    expect(src("app/you/page.tsx")).toMatch(/<TailSheet run=\{you\.tail\} from="you"/);
    /* what a screen reader is told is the count once, in its words, and their best: the rim round the figure is a second drawing of it, and is not read out */
    expect(tail).toContain('aria-label={aside ? `${says.replace(/\\.$/, "")}. ${aside}` : says}');
  });
  /* "Demos appears at moments, never as furniture" (CLAUDE.md), and a tab at rest is not a moment (DESIGN.md, section 6) */
  it("has him on it only where something happened: nothing gold on it yet, and where it did not come", () => {
    const tail = src("components/you/Tail.tsx");
    /* where it could not be read he holds the end of his own headphones, and while it is only on its way he is not there */
    expect(tail.match(/<Demos\b/g)).toHaveLength(1);
    expect(tail).toMatch(/\{failed \? <span className="you-tail-him"><Demos pose="unplugged" size=\{\(HIM \/ 430\) \* 420\} days=\{-1\} \/><\/span> : null\}/);
    /* with no gold stripe he stands at the root of his own four, as tall as he is anywhere he stands */
    expect(tail).toMatch(/: <><TailStrip run=\{run\} height=\{BARE\} him=\{HIM\} \/>/);
    expect(tail).toMatch(/const HIM = 120;/);
    /* and with one, the tail is there without him */
    expect(tail).toMatch(/\{count\s*\? <Lies run=\{run\} \{\.\.\.size\}>/);
  });
  it("never lets the tabs cut a line of words in two: it is as tall as ends the first screen on a whole row", () => {
    const tail = src("components/you/Tail.tsx");
    expect(tail).toMatch(/for \(const rows of \[under\.lessons, under\.names\]\) \{ const h = room - rows - AIR; if \(h >= MIN\) return Math\.min\(MAX, h\); \}/);
    expect(tail).toMatch(/return sized\(h === MAX \? unsliced\(main, el, h, fold\) : h\);/);
  });
});

describe("where his tail lies on the page", () => {
  const lengths = [1, 2, 4, 7, 12, 13, 27, 28, 29, 40, 60, 71, 100, 314, 366, 391, 1000];
  const points = (d: string) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  const blocks = [[320, 144, 43], [393, 208, 62], [440, 232, 66]] as const;
  it("is all in its block from top to foot however long it is, and comes in from the left edge as thick as it gets", () => {
    for (const [w, h, band] of blocks) for (const n of lengths) {
      const l = heroLies(n, w, h, band);
      const say = `${n} days, ${w} by ${h}`;
      for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 9))) for (const [x, y] of points(stripeOf(l.shape, i))) {
        expect(y, say).toBeGreaterThan(-2);
        expect(y, say).toBeLessThan(h + 3);
        /* nothing of theirs is behind the left edge: the first gold stripe is on the page */
        expect(x, say).toBeGreaterThan(0);
        /* and the bend is the only thing the right edge cuts */
        expect(x, say).toBeLessThan(w + 24);
      }
      /* the end of it too, dark tip and all */
      expect(at(l.shape, n) + l.shape.tip * 0.5, say).toBeLessThan(l.shape.way.s.at(-1)! + 4);
      /* the count stands on the band, in the lower half of the block */
      expect(l.floor, say).toBeGreaterThan(h / 2);
      expect(l.floor, say).toBeLessThan(h - band + 2);
    }
  });
  it("never bends so sharply that its stripes would fold over each other", () => {
    for (const [w, h, band] of blocks) for (const n of [12, 71, 314]) {
      const { way, wide } = heroLies(n, w, h, band).shape;
      for (let i = 1; i < way.pts.length - 1; i++) {
        const [a, b, c] = [way.pts[i - 1], way.pts[i], way.pts[i + 1]];
        const [p, q] = [Math.atan2(b[1] - a[1], b[0] - a[0]), Math.atan2(c[1] - b[1], c[0] - b[0])];
        const turn = Math.abs(Math.atan2(Math.sin(q - p), Math.cos(q - p)));
        const long = (Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1])) / 2;
        if (turn > 0.01) expect(long / turn, `${n} days, ${w} wide, ${Math.round(way.s[i])} along`).toBeGreaterThan(wide * 0.5);
      }
    }
  });
  it("keeps a day at three across and a band at eighteen, and the oldest go in behind: thirteen at the most", () => {
    for (const [w, h, band] of blocks) for (const n of lengths.filter((n) => n >= 28)) {
      const { shape } = heroLies(n, w, h, band);
      const say = `${n} days, ${w} wide`;
      expect(shape.band, say).toBeGreaterThanOrEqual(18);
      expect(shape.band, say).toBeLessThanOrEqual(64);
      if (weave(n).at(-1) !== n) expect(shape.stripe, say).toBeGreaterThanOrEqual(3);
      const seen = shape.cuts.length - shape.behind;
      expect(seen, say).toBeGreaterThan(0);
      expect(seen, say).toBeLessThanOrEqual(13);
    }
  });
  it("gives every day that is a stripe of its own an edge at both ends, so seven of them can be counted, and a day nobody spoke none", () => {
    const of = (svg: string, key: string) => [...svg.matchAll(new RegExp(`data-t="${key}" d="([^"]*)"`, "g"))].at(-1)![1].match(/Z/g)?.length ?? 0;
    const seven = heroMarkup(heroLies(7, 393, 208, 62), 7, "t");
    expect([of(seven, "gold"), of(seven, "keyline"), of(seven, "shine")]).toEqual([7, 14, 7]);
    /* today, not yet spoken, is only its gold edge: it has nothing to count */
    const open = heroMarkup(heroLies(7, 393, 208, 62, [6]), 7, "t", [6]);
    expect([of(open, "keyline"), of(open, "edge"), of(open, "inside")]).toEqual([12, 1, 1]);
    /* four weeks that are woven have a pattern of their own; only the days since have edges */
    const woven = heroMarkup(heroLies(31, 393, 208, 62), 31, "t");
    expect(of(woven, "keyline")).toBe(6);
    for (const svg of [seven, open, woven]) expect(svg).not.toMatch(/NaN|undefined|Infinity/);
  });
  it("is light enough to be on You, a year of it too", () => {
    for (const n of lengths) expect(heroMarkup(heroLies(n, 393, 208, 62), n, "t").length, String(n)).toBeLessThan(40_000);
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

  it("has every one they have on a shelf, the newest first, and after them the nearest of the rest and no other; all of them behind the heading, drawn the same", () => {
    const earned = src("components/you/Earned.tsx");
    const page = earned.slice(earned.indexOf("export function Earned("), earned.indexOf("function Won("));
    expect(page).toMatch(/data-look="you-all" [^\n]*onClick=\{onAll\}/);
    expect(page).toMatch(/\{have\.map\(\(a\) => <Won /);
    expect(page).toMatch(/const \[next\] = stillToCome\(all\);/);
    expect(page).toMatch(/\{next \? <Next a=\{next\} /);
    /* what they have not done is never put in front of them: one, the nearest (DECISIONS #153) */
    expect(page).not.toMatch(/\ball\.map\(/);
    /* it goes along under a thumb, and the tabs stay where they are (components/TabSwipe.tsx) */
    expect(page).toMatch(/<ul ref=\{mark\} role="list" className="you-shelf" data-no-swipe="">/);
    const all = earned.slice(earned.indexOf("function All("));
    expect(all).toMatch(/have\.map\(\(a\) => <Won /);
    expect(all).toMatch(/rest\.map\(\(a\) => <ToCome /);
  });
  it("says no number on the page that another part of it says: the nearest one's count is one press away", () => {
    const earned = src("components/you/Earned.tsx");
    const next = earned.slice(earned.indexOf("function Next("), earned.indexOf("function ToCome("));
    expect(next).not.toMatch(/a\.far|a\.sofar|a\.rule/);
    /* and somebody who cannot see that it is grey is told */
    expect(next).toMatch(/aria-label=\{`\$\{a\.name\}\. Not yet`\}/);
  });

  it("has names that stand on one line under a picture, but for the one that has to say what it counted, and rules on one line of a row", () => {
    for (const a of achievements(null)) {
      if (a.id !== "under3") expect(a.name.length, a.name).toBeLessThanOrEqual(13);
      expect(a.rule.length, a.rule).toBeLessThanOrEqual(31);
    }
  });

  /* gold is earned, and a skill's colour is what was measured (DESIGN.md, section 3) */
  it("is a mark on an ink disc in the colour of what earned it: a skill's own for a skill, and gold for days, scores and recordings", () => {
    const all = achievements(null);
    expect(Object.keys(HUE).sort()).toEqual(Object.keys(EARNED).sort());
    expect(Object.keys(EARNED).sort()).toEqual(all.map((a) => a.id).sort());
    for (const a of all) expect(HUE[a.id], a.id).toBe(a.skill ? skillHue(a.skill) : "gold");
    const pictures = src("components/you/pictures.tsx");
    /* the disc is the booth's ink in both themes, and one not yet earned is the same disc in what is not there yet */
    expect(pictures).toMatch(/<circle cx="24" cy="24" r="24" fill="var\(--disc, var\(--booth, #1c1a19\)\)" \/>/);
    expect(readFileSync("app/look/you.css", "utf8")).toMatch(/\.you-not \{ --disc: var\(--off\); --disc-rim: var\(--off\); --m: var\(--off-ink\);/);
    /* nothing in one is orange: orange is pressed, and a mark is looked at */
    expect(pictures).not.toMatch(/#f5600a|var\(--go/i);
  });
});

/* "Level 4, 190 XP to level 5": nobody knew what it was for, and pressed it opened a box for another name. */
describe("under their name", () => {
  const now = new Date(2026, 11, 25);
  const from = (n: number, first: Date) => Array.from({ length: n }, (_, i) => ({ created_at: new Date(first.getTime() + i * 3_600_000).toISOString() }));
  const says = (n: number, first: Date) => recordedSince(from(n, first), now).replace(/\u00a0/g, " ");
  it("says since when they have recorded, and the year where it was not this one", () => {
    expect(says(82, new Date(2026, 9, 16, 9))).toBe("Since 16 October");
    expect(says(1, new Date(2026, 11, 25, 9))).toBe("Since 25 December");
    expect(says(1366, new Date(2025, 1, 3, 9))).toBe("Since 3 February 2025");
    expect(recordedSince([], now)).toBe("Nothing recorded yet");
  });
  /* "22 recordings" was under the name and in a box under that: how many is a figure of its own now, and is said once */
  it("says no count: how many there have been is held in a pane, and no number is on the page twice", () => {
    expect(recordedSince(from(82, new Date(2026, 9, 16, 9)), now)).not.toMatch(/82|recording/);
    expect(recordingsHeld(from(82, new Date(2026, 9, 16, 9)))).toEqual({ n: "82", of: "recordings" });
    expect(recordingsHeld(from(1, now))).toEqual({ n: "1", of: "recording" });
    expect(recordingsHeld(from(1366, new Date(2025, 1, 3, 9)))).toEqual({ n: "1,366", of: "recordings" });
  });
  it("is one short line, and never turns", () => {
    expect(recordedSince(from(82, new Date(2025, 9, 16, 9)), now)).not.toMatch(/ /);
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
  it("are the first row under the five, whatever else there is, and open the sheet Today opens", () => {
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

describe("the numbers that are held", () => {
  it("has their best score as the one out of 1000 it is, and none where nothing has been scored: never a nought", () => {
    expect(bestScore([{ ethos_index: 612 }, { ethos_index: null }, { ethos_index: 690 }, { ethos_index: 655 }])).toEqual({ n: "690", of: "best score" });
    expect(bestScore([{ ethos_index: null }])).toBeNull();
    expect(bestScore([])).toBeNull();
  });
  it("says a coin as one and coins as many, and none of them as a number: it was read", () => {
    expect([0, 1, 9, 1280].map((n) => coinsHeld(n))).toEqual([{ n: "0", of: "coins" }, { n: "1", of: "coin" }, { n: "9", of: "coins" }, { n: "1,280", of: "coins" }]);
  });
  it("steps a figure of four places down, so it stands in the pane a small one did", () => {
    expect(["9", "22", "128", "1,366", "1000"].map(figSize)).toEqual(["m", "m", "m", "s", "s"]);
  });
  it("is three panes, and each number in them is nowhere else on the page: the days in a row are the tail's, and the Shop's row says no coins", () => {
    const page = src("app/you/page.tsx");
    const held = page.slice(page.indexOf('<div className="bento you-held"'), page.indexOf('<div className="you-halves">'));
    expect(held.match(/className="pane"/g)).toHaveLength(3);
    expect(held).not.toMatch(/tail|days/);
    expect(page).toMatch(/<LinkRow href="\/shop" label="Shop" look="shop-door" \/>/);
    /* with nothing recorded there is nothing to hold, and no row of noughts */
    expect(page).toMatch(/\{none \? null : \(\s*<div className="bento you-held"/);
    /* and somebody with no score yet has no pane for one */
    expect(held).toMatch(/\{best === null \? null : <div className="pane" data-dark="">/);
    /* the one that goes somewhere says where, to somebody who cannot see that it dips */
    expect(held).toContain('aria-label={coins ? `${coins.n} ${coins.of}. Shop` : "Shop"}');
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
    expect(page).toMatch(/const coins = typeof you\.coins === "number" \? coinsHeld\(you\.coins\) : null;/);
    /* a figure that is not known is dots where it will be */
    expect(page).toMatch(/\{of \? of\.n : <Skeleton type="" lines=\{\[big \? 72 : 40\]\} \/>\}/);
    expect(page).toMatch(/const best = you\.spine \? bestScore\(you\.spine\) : undefined;/);
    expect(page).toMatch(/const made = you\.spine \? recordingsHeld\(you\.spine\) : null;/);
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

  /* the bar held nothing else, and 48 of nothing over the name. On a phone it takes no room now, as it never did on a computer, and what goes up under the phone's clock goes behind a strip of the ground */
  it("the gear is the icon alone, named, at the right end of the name's own row", () => {
    expect(who).toMatch(/<Link href="\/settings" aria-label="Settings" data-look="settings-gear" className="ico"><GearIcon \/><\/Link>/);
    expect(page).toMatch(/barTrailing=\{<Gear \/>\}/);
    const look = readFileSync("app/look/you.css", "utf8");
    expect(look).toMatch(/\[data-page="\/you"\] > main > \.screen-bar \{ position: relative; z-index: 1; height: 0; margin: 0; padding: 0; border: 0; background: none; \}/);
    expect(look).toMatch(/\[data-page="\/you"\] > main::before \{ content: ""; position: sticky; top: 0; z-index: 30; display: block; height: var\(--safe-t\);/);
    /* and its place in the bar is as wide as it is, so nothing of the bar lies over the name and its pencil (scripts/check-every-sheet.mjs name --size 320x568) */
    expect(look).toMatch(/\[data-page="\/you"\] > main > \.screen-bar > \.screen-bar-side:last-child \{ justify-self: end; \}/);
  });
});
