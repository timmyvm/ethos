import { readFileSync } from "node:fs";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push() {}, replace() {}, prefetch() {} }), useSearchParams: () => new URLSearchParams(""), usePathname: () => "/rep" }));

import { Groove } from "@/components/result/Groove";
import { Results } from "@/components/result/ResultFlow";
import { computeMetrics, type RepMetrics } from "./metrics";
import { grooveOf, PER_RECORD } from "./record";

/*
 * The screens after a recording as somebody sees them the moment each is there. What
 * each says and in what order has tests of its own (lib/result-steps, lib/way-on,
 * lib/score-view, lib/heard, lib/groove-note); walking them is scripts/look-results.mjs.
 */
type Props = ComponentProps<typeof Results>;
const SAID = "So, um, the thing about habits is that they compound. You do the small version every day and it builds on its own.";
const DARK = "Some days I want to, um, kill myself and I do not know who to tell about it, so I talk to my phone in the car instead.";
const metrics = { ...computeMetrics([], 62), durationS: 62, wpm: 145, fillerCount: 1, fillers: [{ word: "um", t: 2.1 }], pauses: [], repairCount: 0, stars: 3, substance: { wordCount: 121, distinctRatio: 0.62, repeatShare: 0 } } as unknown as RepMetrics;
const result = (transcript: string, o = {}) => ({ transcript, words: [], metrics, tier1: { pause: 72, fillers: 95, repairs: 90, pace: 93, range: 66 }, anchors: { hedgeCount: 0, restartCount: 0 }, coach: null, ethosIndex: 905, previousIndex: 662, repId: "rep-1", scorable: true, judged: { ran: true, unlimited: false, remaining: 2, capped: false }, xp: 10, xpMultiplier: 1, mods: [], accuracy: null, round: null, ...o }) as unknown as Props["result"];
const page = (r: Props["result"], o: Partial<Props> = {}) =>
  renderToStaticMarkup(createElement(Results, {
    result: r, config: { lessonId: "lesson:the-cold-open:1", kind: "daily" } as unknown as Props["config"], bests: [{ headline: "Best score yet", detail: "past your 660" }] as Props["bests"], rulesNote: null, presence: null, tester: null, resultKey: "k", wave: [], clipUrl: null, audioUrl: null,
    premium: false, coined: 1, comeback: false, rideTo: null, plateau: null, anonymous: false, repCountBefore: 22, line: 662, takesBefore: 0, streakNow: 7, repair: null, repsNow: [], spineNow: [], settled: true, firstToday: true, cueBefore: null, onCue() {}, say: null, startedAt: Date.UTC(2026, 11, 23, 9), walkRows: null,
    streakMoment: null, onStreakShown() {}, onUpgrade() {}, onRetake() {}, lost: null, support: false, ...o,
  }));
const text = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const keys = (h: string) => [...h.matchAll(/<button[^>]*class="key[^>]*>(.*?)<\/button>/g)].map((m) => text(m[1]));

describe("the score of any other recording", () => {
  it("has its stars, what it is against, and everything behind one key", () => {
    const html = page(result(SAID));
    expect(html).toContain('aria-label="3 of 3 stars"');
    expect(text(html).replace(/\u00a0/g, " ")).toContain("Your best score yet, past 660");
    /* the way on says what it is waiting for, until the number has landed */
    expect(keys(html).slice(-2)).toEqual(["Adding it up", "What made 905"]);
    expect(html).toMatch(/data-um=""/);
  });
});

/* #562. They have been shown Lifeline and have closed it. */
describe("after words the support line came up for", () => {
  it("nothing is on the screen until the sheet over it is closed", () => {
    const html = page(result(DARK), { support: true });
    expect(html).not.toContain("data-glance");
    expect(keys(html)).toEqual([]);
  });

  it("the score is there, and what it is: no star, no best, nothing counted at them, nothing to press but the way on", () => {
    const html = page(result(DARK));
    expect(text(html).replace(/\u00a0/g, " ")).toMatch(/905 Your score, out of 1000/);
    expect(html).not.toMatch(/data-star|class="stars"|data-um=""|role="slider"/);
    /* what it is called for somebody who hears the page is not a thing said of it */
    expect(text(html.replace(/<h1[\s\S]*?<\/h1>/, ""))).not.toMatch(/best|usual|slip|filler|\bums?\b|words a minute|better/i);
    expect(html).not.toContain("kill");
    /* he is on the score only when something went up (31 Dec, #989): after words like those he is not on it at all */
    expect(html).not.toContain("data-pose");
    expect(keys(html)).toEqual(["Continue"]);
  });

  it("asks for nothing more where it was too short to score, or the day’s are used", () => {
    for (const o of [{ scorable: false, ethosIndex: null, metrics: { ...metrics, stars: 0, substance: { wordCount: 4, distinctRatio: 1 } } }, { ethosIndex: null, judged: { ran: false, unlimited: false, remaining: 0, capped: true } }]) {
      const html = page(result(DARK, o));
      expect(text(html)).toContain("It’s kept This one isn’t scored.");
      expect(keys(html)).toEqual(["Continue"]);
      expect(text(html)).not.toMatch(/It takes 20|midnight|Premium|Try again|Leave it|What you said/);
      expect(html).not.toContain('role="slider"');
    }
  });

  it("wins nothing and has no page about its record, and Today is not told to cut it", () => {
    const flow = readFileSync("components/result/ResultFlow.tsx", "utf8");
    expect(flow).toMatch(/const note = record && !heavy \? grooveNote\(/);
    expect(flow).toMatch(/const cutThere = result\.repId && scorable && !heavy \? result\.repId : null;/);
  });
});

/* Decision 3 of the second round: the fourth time in an evening they only want to go again. */
describe("a recording that won something", () => {
  const grooves = Array.from({ length: PER_RECORD }, (_, i) => grooveOf({ seconds: 60, pauses: [], ums: [] }, i, "pink"));
  const draw = (note: ComponentProps<typeof Groove>["note"], n = 45) => renderToStaticMarkup(createElement(Groove, { recordings: n, grooves: grooves.slice(0, n), golds: [], note, lands: "groove", go: { label: "Continue", onClick() {} } }));
  it("has a way on from the first frame, that says so: nobody waits for a groove", () => {
    expect(keys(draw({ title: "That’s gone gold", line: "45 recordings." }))).toEqual(["Continue"]);
    expect(draw({ title: "That’s gone gold", line: "45 recordings." })).not.toMatch(/Cutting|data-wants/);
    expect(draw({ title: "That’s gone gold", line: "45 recordings." })).toContain("rc-leaf");
  });
  it("ticks a lesson only where the last was better than the first, and lights its three rings where it was not", () => {
    const lesson = (better: boolean) => draw({ title: better ? "That’s a lesson done" : "All three done", line: "x.", turned: { kind: "lesson", better, hue: "blue" } }, 12);
    expect(lesson(true)).toContain('data-ticked=""');
    expect(lesson(false)).not.toContain("data-ticked");
    expect(lesson(false).match(/<circle[^>]*stroke-width="17"/g)).toHaveLength(3);
  });
});

/* The same words opened from the Log on another day, or out of a file: the page itself hands RepResult what stands under it. */
it("offers nothing again, and asks nothing, on a stored recording or an upload of such words", () => {
  const stored = readFileSync("app/rep/[id]/page.tsx", "utf8"), upload = readFileSync("app/upload/page.tsx", "utf8");
  for (const page of [stored, upload]) expect(page).toMatch(/const heavy = useMemo\(\(\) => needsSupport\(/);
  expect(stored).toMatch(/\{!heavy && rep\.client_id && showsMatchCheck\(/);
  expect(stored).toMatch(/\{!heavy && pausedTester\(tester\) /);
  expect(stored).toMatch(/best=\{!heavy && /);
  expect(upload).toMatch(/\{heavy \? null : <Under><Door onClick=\{another\}>/);
});

/* It was drawn from what the page still owes, which is nothing the moment it has been shown: so the record came back over it for as long as Today took. */
it("draws the stripe from its own copy, until the page it hands on to is there", () => {
  const flow = readFileSync("components/result/ResultFlow.tsx", "utf8");
  expect(flow).toMatch(/beat === "stripe" && out\.current\.stripe \? <Stripe key="stripe" moment=\{out\.current\.stripe\}/);
  /* taken once, with everything else that is owed, and never let go of */
  expect(flow).toMatch(/if \(out\.current\.owed\) return out\.current\.owed;[\s\S]*?out\.current\.stripe = owed;\s*return \(out\.current\.owed = leaving\(/);
  expect(flow.match(/out\.current\.stripe = /g)).toHaveLength(1);
  expect(flow).not.toMatch(/moment=\{owed\}/);
});
