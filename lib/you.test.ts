import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { at, stripeOf, tailMarkup, weave } from "@/components/demos/tail";
import { tailRun } from "@/components/demos/tail-days";
import { EARNED, HUE } from "@/components/you/pictures";
import { heroLies } from "@/components/you/tail-hero";
import { achievements, tallyOf, type Achievement } from "./achievements";
import type { RepRow } from "./client-data";
import { skillHue } from "./trait-sheet";
import { bestScore, coinsHeld, coinsValue, earnedFirst, figSize, recordedSince, recordingsHeld, saidPlaces, sayToday, sayValue, skillHeld, stillToCome, tailFigure, tailSays, toWorkOn, wonOn } from "./you";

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
    /* somebody whose hundred days have ended was told how to get their first stripe. A run that has ended is not said to have; what it came to is, from two days up, and what is next is a new one */
    expect(tailSays({ days: 0, best: 100 })).toEqual({ says: "Talk today and a new run starts.", aside: "Best 100" });
    expect([1, 2, 6, 7].map((best) => tailSays({ days: 0, best }).aside)).toEqual([null, "Best 2", "Best 6", "Best 7"]);
    for (const best of [1, 2, 40]) expect(tailSays({ days: 0, best }).says).not.toMatch(/first|lost|broke|ended|missed/i);
  });
  it("never tells somebody who has to sign up before the next one to talk today, nor to sign up where the link is on its way", () => {
    expect(tailSays({ days: 0, best: 1 }, "Sign up")).toEqual({ says: "Sign up, talk, and a new run starts.", aside: null });
    expect(tailSays({ days: 0, best: 3 }, "Open the link")).toEqual({ says: "Open the link, talk, and a new run starts.", aside: "Best 3" });
    /* and with one on it there is nothing to say but how many */
    expect(tailSays({ days: 1, best: 1 }, "Sign up")).toEqual({ says: "1 day", aside: null });
    const page = src("app/you/page.tsx");
    expect(page).toMatch(/const needs = !nobodys \? null : you\.asked \? "Open the link" : "Sign up";/);
    expect(page).toMatch(/<Tail run=\{you\.tail\}.* needs=\{needs\} onOpen/);
    expect(page).toMatch(/<TailSheet run=\{you\.tail\} from="you" needs=\{needs\}/);
  });
  it("opens on the best run once one has ended, and on no stripes only where there has never been one", () => {
    const sheet = src("components/demos/TailSheet.tsx");
    expect(sheet).toMatch(/const before = tail\.days === 0 && tail\.best > 0;/);
    expect(sheet).toMatch(/before \? `Best run, \$\{tail\.best === 1 \? "1 day" : `\$\{tail\.best\} days`\}` : tail\.days === 0 \? "No stripes yet"/);
    expect(sheet).toContain("Talk today and a new one starts.");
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
    expect(src("components/you/Tail.tsx")).toMatch(/useState<Size>\(\(\) => \(warm \? sizeHere\(\) : FIRST_FRAME\)\)/);
    /* and in the server's own drawing of it, on a phone of 393 by 852: the tabs cut nothing there either */
    expect(src("components/you/Tail.tsx")).toMatch(/const FIRST_FRAME = sized\(fitted\(745 - 59 - OVER\)\);/);
  });
  it("is one thing to press and opens whole; one that is not known is dots, and never a tail with nothing on it", () => {
    const tail = src("components/you/Tail.tsx");
    expect(tail.match(/<button\b/g)).toHaveLength(1);
    expect(tail).toMatch(/if \(!run && failed\) \{/);
    expect(tail).toMatch(/<Skeleton className="you-tail-dots" \/>/);
    expect(src("app/you/page.tsx")).toMatch(/<TailSheet run=\{you\.tail\} from="you"/);
    /* what a screen reader is told is the count once, in its words, and their best: the rim round the figure is a second drawing of it, and is not read out */
    expect(tail).toContain('aria-label={aside ? `${says.replace(/\\.$/, "")}. ${aside}` : says}');
  });
  /* "Demos appears at moments, never as furniture" (CLAUDE.md), and a tab at rest is not a moment (DESIGN.md, section 6) */
  it("has him on it only where something happened: where it did not come, and asleep on the one key where nothing is recorded yet", () => {
    const tail = src("components/you/Tail.tsx");
    /* where it could not be read he holds the end of his own headphones, half as big again as he is anywhere, with what did not load beside him in the booth and the way to try again; and while it is only on its way he is not there */
    expect(tail.match(/<Demos\b/g)).toHaveLength(1);
    expect(tail).toMatch(/<span className="you-tail-him" aria-hidden="true"><Demos pose=\{UNPLUGGED\} size="100%" days=\{-1\} \/><\/span>\s*<ErrorLine className="you-tail-lost" onRetry=\{onRetry\}>Your days didn’t load\.<\/ErrorLine>/);
    expect(tail).toMatch(/const HIM = 154;/);
    /* said once: the line under the booth is for what is missing and is not the days */
    expect(src("app/you/page.tsx")).toMatch(/\{you\.missing && !you\.nothing \? <ErrorLine/);
    /* a run that has ended is the tail without him: his own four and the place the first stripe goes, which is today's. A small panda beside a bare tail was the page a new or lapsed person met first */
    expect(tail).not.toMatch(/TailStrip/);
    expect(tail).toMatch(/const FIRST = \[0\] as const;/);
    expect(tail).toMatch(/run\.days \? hollow\(run\) : FIRST/);
    /* nothing recorded yet is an empty page: he is asleep on the key that changes it (DESIGN.md, section 7), and there is no tail beside him but his own */
    expect(tail).toMatch(/<OnKey pose="asleep" size="min\(196px, 62%\)">\{first\}<\/OnKey>/);
    expect(tail).toMatch(/run && !first \? heroLies\(/);
    /* and with a stripe on it, the tail is there without him */
    expect(tail).toMatch(/\{count\s*\? <span className="you-tail-says"><b className="you-tail-n" /);
  });
  it("stands in the page's one booth, and what is on it reads the booth's own ink", () => {
    const tail = src("components/you/Tail.tsx");
    /* once in each of the four ways it is drawn: on its way, not come, nothing recorded yet, and his tail */
    expect(tail.match(/className="you-tail booth" data-dark=""/g)).toHaveLength(4);
    /* the count is the page's ink on ink: no rim round it, and nothing of it sunk into the band */
    const look = readFileSync("app/look/you.css", "utf8");
    expect(look.match(/\.you-tail-n \{([^}]*)\}/)?.[1]).toMatch(/color: var\(--voice\)/);
    expect(look).not.toMatch(/\.you-tail-n::before|text-stroke/);
  });
  it("never lets the tabs cut a thing in two: it is as tall as it can be with the names of the five on the first screen and a whole thing at the foot of it", () => {
    const tail = src("components/you/Tail.tsx");
    expect(tail).toMatch(/const whole = \(h: number\) => \{ const left = room - h; return !then\.some\(\(\[top, foot\]\) => top < left && foot > left - air\); \};/);
    expect(tail).toMatch(/const h = down\(Math\.min\(most, named\), least\) \?\? up\(Math\.max\(most \+ 1, least\), named\) \?\? \(room - names >= least \? null : down\(most, least\) \?\? up\(Math\.max\(most \+ 1, least\), MOST\)\);/);
    /* with nothing recorded yet it is as tall as what is in it, and the least taller that keeps the tabs from cutting what is under it; and where it did not come it is no shorter than him */
    expect(tail).toMatch(/for \(const \[air, far\] of \[\[AIR, 24\], \[2, SPARE\]\] as const\) for \(let h = own; h <= own \+ far; h\+\+\) \{ const left = room - h; if \(!then\.some\(\(\[top, foot\]\) => top < left && foot > left - air\)\) return h; \}/);
    expect(tail).toMatch(/data-tail="first" style=\{\{ minHeight: size\.height \}\}/);
    expect(tail).toMatch(/said \? leastFor\(said\) : how === "failed" \? BARE : MIN/);
    /* and it is as big as the page allows: two thirds of how wide it is, on a phone that has the room */
    expect(tail).toMatch(/const mostFor = \(wide: number\) => Math\.min\(MOST, Math\.max\(MIN, Math\.round\(wide \* 0\.66\)\)\);/);
    /* with no day on it, it holds two lines of words and his own four: no taller than they need */
    expect(tail).toMatch(/const bare = !!run && !run\.days && !first;/);
    expect(tail).toMatch(/const most = bare \? MOST_BARE : mostFor\(/);
    /* and never shorter than its words need to stand on it with the booth's room over them */
    expect(tail).toMatch(/if \(h >= PAD \+ said \+ is\.inset \+ Math\.min\(is\.band, BARE_BAND\)\) return h;/);
    expect(tail).toMatch(/return sized\(fitted\(fold - el\.getBoundingClientRect\(\)\.top - window\.scrollY, underHere\(main, el\), most, least\)\);/);
    /* a line of words, the record beside a row, a pane, and a disc on the shelf: a picture cut at four fifths is as wrong as half a word */
    expect(tail).toMatch(/main\.querySelectorAll\("\.you-held > \.pane, \.you-skill > \.pane, \.you-lessons-disc, \.you-shelf \.you-thing > :first-child"\)/);
  });
});

describe("where his tail lies on the page", () => {
  const lengths = [1, 2, 4, 7, 12, 13, 27, 28, 29, 40, 60, 71, 100, 314, 366, 391, 1000];
  const points = (d: string) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  /* a booth as wide as a phone leaves it, as tall as that phone has it, with its band and how much of the booth is under and over it */
  const blocks = [[288, 136, 35, 5], [361, 240, 66, 8], [408, 240, 66, 8]] as const;
  const lies = (n: number, [w, h, band, inset]: (typeof blocks)[number], hollow: readonly number[] = []) => heroLies(n, w, h, band, hollow, { inset });
  it("is all in its booth from top to foot however long it is, and comes in at the booth's left edge as thick as it gets", () => {
    for (const block of blocks) for (const n of lengths) {
      const [w, h, band, inset] = block;
      const l = lies(n, block);
      const say = `${n} days, ${w} by ${h}`;
      for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 9))) for (const [x, y] of points(stripeOf(l.shape, i))) {
        /* the booth's own ink is under it and over it */
        expect(y, say).toBeGreaterThan(inset - 2);
        expect(y, say).toBeLessThan(h - inset + 3);
        /* nothing of theirs is behind the left edge: the first gold stripe is in the booth */
        expect(x, say).toBeGreaterThan(0);
        /* and the bend is the only thing that goes out of it: a gutter to the phone's edge, and 22 that the phone cuts */
        expect(x, say).toBeLessThan(w + 40);
      }
      /* the end of it too, dark tip and all */
      expect(at(l.shape, n) + l.shape.tip * 0.5, say).toBeLessThan(l.shape.way.s.at(-1)! + 4);
      /* the count stands on the band, in the lower half of the booth */
      expect(l.floor, say).toBeGreaterThan(h / 2);
      expect(l.floor, say).toBeLessThan(h - inset - band + 2);
    }
  });
  it("with no day on it lies along the foot, all of it: his own four, the place for the first, and its tip, and none of it up the bend where the words are", () => {
    for (const block of [...blocks, [288, 226, 66, 8] as const]) {
      const [w, h, band, inset] = block;
      const l = heroLies(1, w, h, band, [0], { inset, flat: true });
      expect(l.top, `${w} by ${h}`).toBeGreaterThan(l.floor - band * 0.45);
      expect(at(l.shape, 1) + l.shape.tip, `${w} by ${h}`).toBeLessThan(w + band * 2);
    }
  });
  it("never bends so sharply that its stripes would fold over each other", () => {
    for (const block of blocks) for (const n of [12, 71, 314]) {
      const { way, wide } = lies(n, block).shape;
      for (let i = 1; i < way.pts.length - 1; i++) {
        const [a, b, c] = [way.pts[i - 1], way.pts[i], way.pts[i + 1]];
        const [p, q] = [Math.atan2(b[1] - a[1], b[0] - a[0]), Math.atan2(c[1] - b[1], c[0] - b[0])];
        const turn = Math.abs(Math.atan2(Math.sin(q - p), Math.cos(q - p)));
        const long = (Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1])) / 2;
        if (turn > 0.01) expect(long / turn, `${n} days, ${block[0]} wide, ${Math.round(way.s[i])} along`).toBeGreaterThan(wide * 0.5);
      }
    }
  });
  it("keeps a day at three across and a band at eighteen, and the oldest go in behind: thirteen at the most", () => {
    for (const block of blocks) for (const n of lengths.filter((n) => n >= 28)) {
      const { shape } = lies(n, block);
      const say = `${n} days, ${block[0]} wide`;
      expect(shape.band, say).toBeGreaterThanOrEqual(18);
      if (weave(n).at(-1) !== n) expect(shape.stripe, say).toBeGreaterThanOrEqual(3);
      const seen = shape.cuts.length - shape.behind;
      expect(seen, say).toBeGreaterThan(0);
      expect(seen, say).toBeLessThanOrEqual(13);
    }
  });
  /* four weeks woven are a day and a half long anywhere else, and here the tail was at its shortest on its best day: day 28 ended short of where day 2 did */
  it("never lies shorter than the day before once it has gone round: the bands have all of the way the days since leave, and say their pattern again along it", () => {
    for (const block of blocks) {
      const long = (n: number) => { const l = lies(n, block); return at(l.shape, n); };
      const way = (n: number) => { const { shape } = lies(n, block); return shape.way.s.at(-1)! - shape.tip * 0.95; };
      for (const n of [28, 29, 30, 35, 56, 57, 84, 100]) expect(long(n), `${n} days, ${block[0]} wide`).toBeGreaterThan(way(n) - 2);
      expect(long(28), `${block[0]} wide`).toBeGreaterThanOrEqual(long(27) - 2);
      /* one band on a long way is its figure many times over, and never one figure pulled out of shape */
      const { shape } = lies(28, block);
      expect(shape.band, `${block[0]} wide`).toBeGreaterThan(shape.wide * 3);
      const threads = (n: number) => (/data-t="thread" d="([^"]*)"/.exec(tailMarkup(lies(n, block).shape, n, "t"))?.[1].match(/M/g) ?? []).length;
      expect(threads(28), `${block[0]} wide`).toBeGreaterThanOrEqual(4);
    }
  });
  it("leaves what is said the room the tail does not take: a first day's figure is as tall as the booth lets it be, and once the tail has come back over it the count stands under it", () => {
    const tail = src("components/you/Tail.tsx");
    expect(tail).toMatch(/const room = !lies \|\| !count \|\| count\.n\.length > 1 \|\| lies\.back < PAD \+ big \* 0\.68 \+ PAD \? null : lies\.top >= lies\.floor - band \? "all" : "figure";/);
    const block = blocks[1];
    /* it has not gone up the bend: the words beside the figure step up as well */
    for (const n of [1, 2]) { const l = lies(n, block); expect(l.top, `${n} days`).toBeGreaterThanOrEqual(l.floor - block[2]); }
    for (const n of [4, 7, 12]) { const l = lies(n, block); expect(l.top, `${n} days`).toBeLessThan(l.floor - block[2]); }
    /* and it has not come back over the top until it has gone round the bend: then it is nearer the left edge every day, until it is over the count */
    for (const n of [1, 2, 3, 4]) expect(lies(n, block).back, `${n} days`).toBe(Infinity);
    const back = [6, 7, 8, 9].map((n) => lies(n, block).back);
    for (let i = 1; i < back.length; i++) expect(back[i]).toBeLessThan(back[i - 1]);
    expect(back.at(-1)).toBeLessThan(16 + 168 * 0.68 + 16);
  });
  /* one drawing of a day wherever his tail is: the edges are the shared hand's (components/demos/tail.ts), and this page adds nothing of its own */
  it("gives every day that is a stripe of its own an edge at both ends, so seven of them can be counted, and a day nobody spoke none", () => {
    const of = (svg: string, key: string) => [...svg.matchAll(new RegExp(`data-t="${key}" d="([^"]*)"`, "g"))].at(-1)![1].match(/Z/g)?.length ?? 0;
    const drawn = (n: number, hollow: readonly number[] = []) => tailMarkup(lies(n, blocks[1], hollow).shape, n, "t", hollow);
    const seven = drawn(7);
    expect([of(seven, "gold"), of(seven, "keyline"), of(seven, "shine")]).toEqual([7, 14, 7]);
    /* today, not yet spoken, is only its gold edge: it has nothing to count */
    const open = drawn(7, [6]);
    expect([of(open, "keyline"), of(open, "edge"), of(open, "inside")]).toEqual([12, 1, 1]);
    /* four weeks that are woven have a pattern of their own; only the days since have edges */
    const woven = drawn(31);
    expect(of(woven, "keyline")).toBe(6);
    for (const svg of [seven, open, woven]) expect(svg).not.toMatch(/NaN|undefined|Infinity/);
    expect(src("components/you/tail-hero.ts")).not.toMatch(/heroMarkup|#[0-9A-Fa-f]{6}/);
    expect(src("components/you/Tail.tsx")).toMatch(/tailMarkup\(lies\.shape, days, uid, empty\)/);
  });
  it("is light enough to be on You, a year of it too", () => {
    for (const block of blocks) for (const n of lengths) expect(tailMarkup(lies(n, block).shape, n, "t").length, `${n} days, ${block[0]} wide`).toBeLessThan(40_000);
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
    expect(readFileSync("app/look/you.css", "utf8")).toMatch(/\.you-not, :root\[data-theme="dark"\] \.you-not \{ --disc: var\(--off\); --disc-rim: var\(--off\); --m: var\(--off-ink\);/);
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
  it("are the first row under the five, whatever else there is, and open the sheet Today opens; Say it better is the row under them", () => {
    expect(five).toMatch(/<div className="mt-2">\s*<Lessons life=\{life\} onOpen=\{onLessons\} \/>\s*<Say saying=\{you\.saying\} \/>/);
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
  it("is three panes, and each number in them is nowhere else on the page: the days in a row are the tail's, and the coins are the one door to the Shop", () => {
    const page = src("app/you/page.tsx");
    const held = page.slice(page.indexOf('<div className="bento you-held"'), page.indexOf('<div className="you-halves">'));
    expect(held.match(/className="pane"/g)).toHaveLength(3);
    expect(held).not.toMatch(/tail|days/);
    /* the Shop has one door, and it says where it goes as the end of a row would: there is no second row to it at the foot of the page */
    expect(page.match(/href="\/shop"/g)).toHaveLength(1);
    expect(held).toMatch(/<span className="you-door" aria-hidden="true"><span>Shop<\/span><Chevron \/><\/span>/);
    /* with nothing recorded there is nothing to hold, and no row of noughts */
    expect(page).toMatch(/\{none \? null : \(\s*<div className="bento you-held"/);
    /* and somebody with no score yet has no pane for one. A best was earned: it is held in gold, as it is in the Log, and not in a pane of its own make */
    expect(held).toMatch(/\{best === null \? null : <div className="pane" data-hue="gold">/);
    /* the one that goes somewhere says where, to somebody who cannot see that it dips */
    expect(held).toContain('aria-label={coins ? `${coins.n} ${coins.of}. Shop` : "Shop"}');
  });
});

describe("the rows under the skills", () => {
  it("say what each page holds", () => {
    expect(sayValue(5)).toBe("5 phrases");
    expect(sayValue(1)).toBe("1 phrase");
    /* the one fact at the end of Say it better's row is what there is to say today, and else how many are on it */
    expect([sayToday(5, 3), sayToday(5, 0), sayToday(0, 0), sayToday(0, 2)]).toEqual([3, 0, 0, 0]);
    /* before there is anything on it, the row is its name and its picture */
    expect(sayValue(0)).toBeUndefined();
    expect([0, 1, 9].map(coinsValue)).toEqual(["No coins", "1 coin", "9 coins"]);
  });
  it("say a number of phrases with what it is a number of, to somebody who cannot see the row as well", () => {
    const five = src("components/you/Five.tsx");
    expect(five).toMatch(/<>\{today\}<span className="sr-only"> to say out loud<\/span>\{"\\u00a0today"\}<\/>/);
    expect(five).toMatch(/<Link href="\/say" className="go-row you-lessons" data-look="say-door"/);
  });
  it("draw Say it better's phrases as the line: a bar for one they say now, and never all bars while one is still to say", () => {
    expect([[0, 0], [0, 5], [1, 10], [3, 10], [5, 10], [9, 10], [10, 10], [1, 1], [4, 5]].map(([said, of]) => saidPlaces(said, of))).toEqual([0, 0, 1, 2, 4, 6, 7, 7, 6]);
  });
});

describe("the skills' numbers", () => {
  /* COPY-RULES.md: the ledger always names its unit. "2.8" stood on a pane with nothing saying of what */
  it("never stand without what they are a number of, in the words their sheet says it in", () => {
    const of = (key: string, value: string | null) => { const h = skillHeld(key, value); return h && [h.n, h.of.replace(/\u00a0/g, " ")]; };
    expect(of("fillers", "2.8")).toEqual(["2.8", "a min"]);
    expect(of("pause", "1.8")).toEqual(["1.8", "a min"]);
    expect(of("repairs", "0.9")).toEqual(["0.9", "a min"]);
    expect(of("pace", "155")).toEqual(["155", "a min"]);
    /* a share is a figure and its sign with what it is a share of */
    expect(of("range", "62%")).toEqual(["62", "% new"]);
    for (const key of ["structure", "credibility", "engagement", "confidence"]) expect(of(key, "64")).toEqual(["64", "of 100"]);
    /* and where no recording has one there is no figure, and no unit for nothing */
    expect(of("fillers", null)).toBeNull();
    const five = src("components/you/Five.tsx");
    expect(five).toMatch(/const held = skillHeld\(row\.key, row\.value\);/);
    expect(five).toMatch(/<span className="cap">\{held\?\.of \?\? "\\u00a0"\}<\/span>/);
  });
  it("say how many there are to work on in words, at the head of them: a ring by itself is what is chosen", () => {
    expect([0, 1, 2].map(toWorkOn)).toEqual([null, "1 to work on", "2 to work on"]);
    const five = src("components/you/Five.tsx");
    expect(five).toMatch(/<h2 id="your-five" className="section-head">Your skills<\/h2>\{work \? <span data-look="you-work">\{work\}<\/span> : null\}/);
    expect(five).toMatch(/data-work=\{row\.band === "work" \? "" : undefined\}/);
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
    expect(page).toMatch(/const best = resting\(\) \? null : you\.spine \? bestScore\(you\.spine\) : undefined;/);
    expect(page).toMatch(/const made = you\.spine \? recordingsHeld\(you\.spine\) : null;/);
  });

  it("says it once, in his tail’s booth where the days are what is missing and under it where they are not, and one press asks for all of it again and stays until it has answered", () => {
    expect(page.match(/didn’t load/g)).toHaveLength(1);
    expect(page).toMatch(/\{you\.missing && !you\.nothing \? <ErrorLine className="mt-3" onRetry=\{you\.retry\}>Some of this didn’t load\.<\/ErrorLine> : null\}/);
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
    expect(page).toMatch(/first=\{none \? <KeyLink href="\/">Talk for a minute<\/KeyLink> : null\}/);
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
