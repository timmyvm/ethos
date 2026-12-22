import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NO_INDEX_LINE, RepResult, type GlanceView, type ResultView } from "@/components/RepResult";
import { countWords, fitGlance, glanceLine, GLANCE_WORDS, GLANCE_WORDS_KEPT, KEPT_LINE, OUTSIDE_CEILING, proofToken, sheetSections, starsBudget } from "./glance";
import { CAPPED_SHEET } from "./allowance-copy";
import type { TakeAudio } from "@/components/TakeAudio";
import { computeMetrics, starGoals, type RepMetrics } from "./metrics";

/*
 * The glance and its sheet (DECISIONS #427), rendered: what goes on the
 * first screen and what is behind the door, in order.
 */
const metrics: RepMetrics = {
  ...computeMetrics([], 62),
  durationS: 62,
  wpm: 145,
  fillerCount: 4,
  fillersPerMin: 3.9,
  fillers: [
    { word: "um", t: 2.68 },
    { word: "like", t: 7.9 },
    { word: "um", t: 10.6 },
    { word: "you know", t: 15.9 },
  ],
  topFiller: "um",
  stars: 2,
  substance: { wordCount: 121, distinctRatio: 0.62, repeatShare: 0.05 },
};
const dim = (score: number) => ({ score, citedMoment: '"a moment"', improve: "Open with the claim." });
const result: ResultView = {
  transcript: "So the thing about habits is, um, they compound.",
  words: null,
  metrics,
  tier1: { pause: 72, fillers: 55, repairs: 66, pace: 93, range: 66 },
  anchors: { hedgeCount: 2, restartCount: 1 },
  coach: {
    focus: "x",
    strength: "Held the pause before ‘the mistake people make’.",
    supply: { original: "making the thing small", upgrade: "making the habit small", note: "It says exactly what you meant." },
    coachLine: "4 fillers in 62s. Tomorrow: kill ‘um’.",
    dimensions: { structure: dim(64), credibility: dim(58), engagement: dim(61), confidence: dim(66) },
  } as unknown as ResultView["coach"],
  ethosIndex: 665,
  previousIndex: 662,
  scorable: true,
  pauseHeadline: "3 pauses between sentences.",
};
const g = glanceLine({ trait: "fillers", metrics, lead: "Practice 2:" });
const view: GlanceView = { parts: g.parts, moment: g.moment, cue: g.cue, earned: null };
/** Visible text: the markup without its tags and its screen-reader copies. */
const visible = (html: string) =>
  html
    .replace(/<span class="sr-only">[\s\S]*?<\/span>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

describe("the glance", () => {
  const html = renderToStaticMarkup(createElement(RepResult, { result, section: "glance", glance: view }));
  /* The #427 review: a bare "▲ 3" said nothing about what it was against;
     its words are on the screen again, paid for by "first ▶0:02". */
  it("holds the stars' goals, the score, the delta with its words, Demos's line with its moment and the cue, nothing else", () => {
    expect(visible(html)).toBe(
      "20+ words Under 12 slips 1 slip away 665 /1000 ▲ 3 since last time 4 fillers, first 0:02 Practice 2: under 4."
    );
    expect(html).not.toContain("sr-only\">Up 3");
  });
  it("binds the word before the chip to it, and leaves no stop floating after it", () => {
    expect(html).toMatch(/<span class="whitespace-nowrap">first\u00a0<span data-glance-chip/);
    expect(visible(html)).not.toMatch(/0:02 \./);
  });
  /* #490: "mid-" alone at the end of a line at 390, "sentence" under it. */
  it("never splits a hyphenated word at its hyphen, and the words stay the same", () => {
    const pause: GlanceView = {
      parts: [{ kind: "text", text: "3 of 5 pauses mid-sentence, first " }, { kind: "moment" }],
      moment: g.moment,
      cue: null,
      earned: null,
    };
    const out = renderToStaticMarkup(createElement(RepResult, { result, section: "glance", glance: pause }));
    expect(out).toContain('<span class="whitespace-nowrap">mid-sentence,</span>');
    expect(visible(out)).toContain("3 of 5 pauses mid-sentence, first 0:02");
  });
  it("sets Demos's line at his introduction's 20px", () => {
    expect(html).toContain("text-lead");
  });
  it("says nothing the coach wrote, so no caption, and no trait-gain line", () => {
    expect(html).not.toContain("AI-generated feedback");
    expect(html).not.toContain("leveled");
    expect(html).not.toContain("4 fillers in 62s");
  });
  /* #498: the levels this recording crossed, in the earned line. */
  it("names the levels a recording crossed, each trait behind its own colour, in the line's words", () => {
    const up: GlanceView = {
      ...view,
      cue: null,
      earned: {
        text: "Pace reached level 3, Structure level 2 and 1 more",
        tone: "earned",
        levelUp: {
          pieces: [{ key: "pace", name: "Pace" }, " reached level 3", ", ", { key: "structure", name: "Structure" }, " level 2 and 1 more"],
        },
      },
    };
    const out = renderToStaticMarkup(createElement(RepResult, { result, section: "glance", glance: up }));
    expect(visible(out)).toContain("Pace reached level 3, Structure level 2 and 1 more");
    // Pace wears its tone; Structure, which the lessons do not teach, You's stone mark.
    expect(out).toContain('<span aria-hidden="true" data-trait="pace" class="mr-1.5 inline-flex align-[0.08em]"><span class="trait-dot"></span></span>Pace');
    expect(out).toMatch(/<span aria-hidden="true" class="mr-1\.5 inline-flex align-\[0\.08em\]"><span class="size-2 shrink-0 rounded-\[2px\] bg-stone-200"><\/span><\/span>Structure/);
    expect(out.match(/<p data-earned="true" class="([^"]*)"/)?.[1]).toContain("text-sage-700");
  });
  it("draws the short form the budget kept, its one trait still marked (#498 review)", () => {
    const up: GlanceView = {
      ...view,
      earned: { text: "Pace: level 3", tone: "earned", levelUp: { pieces: [{ key: "pace", name: "Pace" }, ": level 3"] } },
    };
    const out = renderToStaticMarkup(createElement(RepResult, { result, section: "glance", glance: up }));
    // The name's span closes on the colon: no space between them on the screen.
    expect(out).toContain("Pace</span>: level 3");
    expect(out.match(/data-trait="pace"/g)).toHaveLength(1);
    expect(visible(out)).not.toContain("reached");
  });
  it("draws the moment as text, never a dead button, when nothing can play it", () => {
    expect(html).toContain("data-glance-chip");
    expect(html).not.toMatch(/<button[^>]*data-glance-chip/);
  });
  it("fits the budget with the header, the door and the tap, the delta's words counted", () => {
    const fixed = ["The cold open", "+1", "665", "/1000", "▲ 3 since last time", "Every number", "Practice 2 of 3", "Retake"];
    const fit = fitGlance({ fixed, line: g.sentence, cue: g.cue, earned: null });
    expect(fit.words).toBe(25);
    /* The stars' goals ride on the ceiling (#504): Demos's line keeps its cue. */
    const goals = starGoals(62);
    const withGoals = fitGlance({ fixed: [...fixed, ...goals], line: g.sentence, cue: g.cue, earned: null }, starsBudget(GLANCE_WORDS, goals));
    expect(withGoals.cue).toBe(g.cue);
    expect(withGoals.words).toBe(33);
    const shown = visible(html).replace("665 /1000 ▲ 3 since last time ", "");
    expect(countWords([...fixed, shown].join(" "))).toBeLessThanOrEqual(starsBudget(GLANCE_WORDS, goals));
  });
  /* #504: each star with its goal under it, lit where the take met it,
     and a screen reader told which, never by colour alone. */
  it("puts each star's goal under it, met or open, and says which", () => {
    expect(html.match(/data-star-goal="met"/g)).toHaveLength(2);
    /* 4 slips in 62s against "under 4": a close finish (#533), said in ink. */
    expect(html.match(/data-star-goal="close"/g)).toHaveLength(1);
    expect(html).toContain('aria-label="2 of 3 stars"');
    expect(html).toMatch(/Under 12 slips<span class="sr-only">, earned<\/span>/);
    expect(html).toMatch(/1 slip away<span class="sr-only">, not earned<\/span>/);
  });
  /* P3 (the premium-states plan, S3): a take too short to score tells one
     story, the video's Undertone case: never "nothing to show for it". */
  describe("on a take too short to score", () => {
    const short: RepMetrics = { ...metrics, durationS: 9, wpm: 80, fillerCount: 1, fillersPerMin: 6.7, fillers: [{ word: "um", t: 2.68 }], stars: 0, substance: { wordCount: 12, distinctRatio: 0.9, repeatShare: 0 } };
    const unscored: ResultView = { ...result, ethosIndex: null, scorable: false, coach: null, metrics: short, repId: "rep-1" };
    const u = glanceLine({ trait: "fillers", metrics: short, scorable: false, lead: "Practice 2:" });
    const glance: GlanceView = { parts: u.parts, moment: u.moment, cue: null, earned: null };
    const out = renderToStaticMarkup(createElement(RepResult, { result: unscored, section: "glance", glance }));

    it("titles it with its count against the bar, says it still counts, and Demos plays its first filler and says what a score needs", () => {
      /* (visible() puts a space where each tag was: the stop sits against the chip in the markup below.) */
      expect(visible(out)).toBe("20+ words 12 of 20 words This one still counts toward your streak. “um” at 0:02 . 8 more words and I can score it.");
      expect(out).toMatch(/<h2 class="font-display mt-3 text-title">12 of 20 words<\/h2>/);
      /* Stone, never sage: keeping the streak is a fact, not a thing earned. */
      expect(out).toMatch(/<p data-streak-line="true" class="[^"]*text-stone-500[^"]*">This one still counts toward your streak\.<\/p>/);
      expect(out).not.toMatch(/data-streak-line[^>]*sage/);
      /* The stop after the chip stays with it, never alone at a line's start. */
      expect(out).toMatch(/<span class="whitespace-nowrap">at\u00a0<span data-glance-chip="true" class="font-semibold tabular-nums">0:02<\/span>\.<\/span>/);
      expect(visible(out)).not.toMatch(/60 to 90|seconds|Not scored/);
    });
    it("asks only for star 1's 20+ words, open: no slip goal stands on it", () => {
      expect(out.match(/data-star-goal=/g)).toHaveLength(1);
      expect(out).toContain('data-star-goal="open"');
      expect(out).not.toMatch(/slips?\b/);
      expect(out).toContain('aria-label="0 of 3 stars"');
      expect(out).not.toContain("showing up");
      expect(out).not.toContain("nothing measured");
    });
    it("says it still counts only where it is stored: a take sent with no session never is", () => {
      const guest = renderToStaticMarkup(createElement(RepResult, { result: { ...unscored, repId: null }, section: "glance", glance }));
      expect(guest).not.toContain("data-streak-line");
      expect(visible(guest)).toBe("20+ words 12 of 20 words “um” at 0:02 . 8 more words and I can score it.");
    });
    it("holds the streak line back the day after a miss while the repair is open: a short take keeps nothing of that run", () => {
      const repairDay = renderToStaticMarkup(createElement(RepResult, { result: unscored, section: "glance", glance, streakLine: false }));
      expect(repairDay).not.toContain("data-streak-line");
      expect(visible(repairDay)).toBe("20+ words 12 of 20 words “um” at 0:02 . 8 more words and I can score it.");
    });
    it("keeps Not scored and the repeats' own line for 20 or more words that were mostly the same few", () => {
      const repeats: RepMetrics = { ...short, substance: { wordCount: 40, distinctRatio: 0.2, repeatShare: 0.6 } };
      const r = glanceLine({ trait: "fillers", metrics: repeats, scorable: false, lead: null });
      const html = renderToStaticMarkup(
        createElement(RepResult, { result: { ...unscored, metrics: repeats }, section: "glance", glance: { parts: r.parts, moment: r.moment, cue: null, earned: null } })
      );
      expect(visible(html)).toBe("20+ words Not scored This one still counts toward your streak. Mostly the same few words. Try new ones.");
    });
    it("holds the glance's ceiling with the streak line riding on it, as the repair's line does", () => {
      const fixed = ["Today's practice", "Every number", "Retake", "Done for today"];
      const kept = KEPT_LINE;
      const shown = visible(out);
      expect(countWords([...fixed, shown].join(" "))).toBeLessThanOrEqual(starsBudget(GLANCE_WORDS, ["20+ words"]) + Math.min(GLANCE_WORDS_KEPT, countWords(kept)));
    });

    /* Every number on the same take: its count against the bar and its
       measured numbers, never a score (the server's rule: no partial
       score, app/api/analyze/route.ts). */
    it("puts the count and the bar at the head of Every number, one ledger line, and no score out of 100", () => {
      const html = renderToStaticMarkup(
        createElement(RepResult, { result: unscored, section: "detail", sheet: { sections: ["dimensions", "words"], open: "fillers" } })
      );
      expect(html).toContain('<h2 class="section-head">12 of 20 words</h2>');
      expect(visible(html)).toContain("12 of 20 words A score needs 20 words. Length 9s, 1 filler, 80 words a minute.");
      expect(html).not.toContain("out of 100");
      expect(html).not.toContain("Your scores");
      expect(html).not.toMatch(/target|60 to 90/);
      expect(html).not.toContain("data-no-index");
      /* The transcript, with its marks, stays. */
      expect(html).toContain("What you said");
    });
  });
});

/* Say it better's proof token (#509): under the score, outside the
   ceiling, two targets side by side, and the glance's one playing chip. */
describe("the proof token", () => {
  const take: TakeAudio = { element: null, ref: { current: null }, playable: true, span: null, play: () => {}, pause: () => {} };
  const token = proofToken({ key: "c:1", said: "the thing is", better: "the point is", at: 11.3, end: 12.4 });
  const withProof: GlanceView = { ...view, proof: { ...token, open: () => {} } };
  const html = renderToStaticMarkup(createElement(RepResult, { result, section: "glance", glance: withProof, take }));
  const piece = html.slice(html.indexOf(`<span ${OUTSIDE_CEILING}`), html.indexOf("data-rules-note") > 0 ? html.indexOf("data-rules-note") : undefined);

  it("stands under the score as one named piece: the check, the better phrase over the struck one, the moment", () => {
    expect(html.match(new RegExp(`${OUTSIDE_CEILING}=""`, "g"))).toHaveLength(1);
    expect(visible(html)).toContain("665 /1000 ▲ 3 since last time the point is the thing is 0:11");
    expect(html).toContain('data-proof-said="always"');
    expect(html.indexOf(OUTSIDE_CEILING)).toBeGreaterThan(html.indexOf("since last time"));
    expect(html.indexOf(OUTSIDE_CEILING)).toBeLessThan(html.indexOf("data-glance-line"));
  });
  it("is two targets side by side, never one inside the other: the door, then the chip", () => {
    const door = /<button type="button" data-say-token-door="true" aria-haspopup="dialog" aria-label="the point is, instead of the thing is" class="proof-door">([\s\S]*?)<\/button>/.exec(html);
    expect(door).not.toBeNull();
    // Nothing inside the door is a control of its own.
    expect(door![1]).not.toContain("<button");
    expect(door![1]).not.toContain("data-say-chip");
    // The chip is the door's sibling, in its own column, and plays the better phrase.
    expect(html).toMatch(/<\/button><span class="proof-play"><button type="button" data-say-chip="" aria-label="0:11, play where you said it"/);
  });
  it("is the one chip that plays: Demos's moment stands as its time", () => {
    expect(html.match(/<button[^>]*data-say-chip/g)).toHaveLength(1);
    expect(html).not.toMatch(/<button[^>]*data-glance-chip/);
    expect(html).toMatch(/<span data-glance-chip="true" class="font-semibold tabular-nums">0:02<\/span>/);
    // Without a proof, Demos's chip plays as before.
    const plain = renderToStaticMarkup(createElement(RepResult, { result, section: "glance", glance: view, take }));
    expect(plain).toMatch(/<button[^>]*data-glance-chip/);
    expect(plain).not.toContain(OUTSIDE_CEILING);
  });
  it("draws the struck phrase only from 375 up where a narrow phone would take a third line, and not at all for the longest pair", () => {
    const wide = proofToken({ key: "c:7", said: "making the thing small", better: "making the habit small", at: 31, end: 32.5 });
    const w = renderToStaticMarkup(createElement(RepResult, { result, section: "glance", glance: { ...view, proof: { ...wide, open: () => {} } }, take }));
    expect(w).toMatch(/data-proof-said="wide" class="proof-said \[@media\(max-width:374px\)\]:hidden"/);
    const longest = proofToken({ key: "c:9", said: "a week that no person could actually do", better: "a week nobody could survive at all", at: 61, end: 63 });
    const l = renderToStaticMarkup(createElement(RepResult, { result, section: "glance", glance: { ...view, proof: { ...longest, open: () => {} } }, take }));
    expect(l).not.toContain("data-proof-said");
    // A screen reader still hears the pair: the name keeps the struck phrase.
    expect(l).toContain('aria-label="a week nobody could survive at all, instead of a week that no person could actually do"');
  });
  it("adds nothing to the glance's words but its own", () => {
    expect(visible(html).replace("the point is the thing is 0:11 ", "")).toBe(visible(renderToStaticMarkup(createElement(RepResult, { result, section: "glance", glance: view }))));
    expect(piece.length).toBeGreaterThan(0);
  });
});

describe("the sheet's body, in order", () => {
  it("draws every section it is given, in the order given, the closing note last", () => {
    const sections = sheetSections({
      bests: 1, accuracy: false, round: false, audio: false, fillers: 4,
      coach: true, capped: false, presence: false, closing: true, ladder: false,
    });
    const html = renderToStaticMarkup(
      createElement(RepResult, {
        result,
        section: "detail",
        sheet: { sections, open: "fillers", slots: { records: createElement("p", null, "Records broken"), closing: createElement("p", null, "3 landed pauses") } },
      })
    );
    const order = [...html.matchAll(/data-sheet-section="([a-z-]+)"/g)].map((m) => m[1]);
    /* The #427 review: the sheet opens on the coach, one head over both
       halves and the caption under it, so it covers both. */
    expect(order).toEqual(["coach", "records", "fillers", "dimensions", "words", "closing"]);
    expect(html.match(/AI-generated feedback/g)).toHaveLength(1);
    expect(html).toContain('<h2 class="section-head">Demos&#x27;s read</h2>');
    /* "Kept" failed the two-second test (#484): what the take did well is headed in those words. */
    expect(html).not.toContain("Kept");
    expect(html.indexOf("AI-generated feedback")).toBeLessThan(html.indexOf(">What went well<"));
    expect(html.indexOf(">What went well<")).toBeLessThan(html.indexOf("Say this instead"));
    expect(html).toContain('<h2 class="section-head">Your scores</h2>');
    expect(html).not.toMatch(/dimension<\/h2>/i);
    expect(html).toContain('<details open=""');
  });

  it("names the take's length under the dimensions, and says what the take did, not the scoring rule", () => {
    const html = renderToStaticMarkup(
      createElement(RepResult, { result, section: "detail", sheet: { sections: ["dimensions"], open: "fillers" } })
    );
    expect(visible(html)).toContain("Length 62s, target 60 to 90s");
    // How often, as people feel it (#471), then the filler said most.
    expect(visible(html)).toContain("4 fillers in 62 seconds, about one every 15 seconds. Most were “um”.");
    expect(html).toContain("↳ Replace it with silence");
    expect(html).not.toContain("scores 100");
    const rush = renderToStaticMarkup(
      createElement(RepResult, { result, section: "detail", lengthNote: "of 30s", sheet: { sections: ["dimensions"] } })
    );
    expect(visible(rush)).toContain("Length 62s of 30s");
  });

  it("says no level-up anywhere in the sheet, not even in the row the take levels (#484)", () => {
    /* A take a gate would score (repTraitXp re-runs the substance gate
       on the transcript), with Pace at 96: it pays Pace 96 XP on You.
       "Leveled twice" stood in that row and failed the two-second test
       on its own: no level is on this screen to read it against. */
    const strong = {
      ...result,
      transcript:
        "So the thing about habits is that they compound. You do the small version every day and it builds on its own. The mistake people make is waiting to feel ready. Ready is a feeling that shows up after you start. What changed was making the habit small enough that missing it felt stupid. Five minutes, standing in a kitchen.",
      tier1: { ...result.tier1, pace: 96 },
    };
    const html = renderToStaticMarkup(
      createElement(RepResult, { result: strong, section: "detail", sheet: { sections: ["dimensions"], open: "pace" } })
    );
    expect(html).toContain('<details open=""');
    expect(html).not.toMatch(/level/i);
  });

  it("says why there is no Ethos number where the coach did not run, once, and not on a capped take, which says so itself", () => {
    const measured: ResultView = { ...result, coach: null, ethosIndex: null };
    const failed = renderToStaticMarkup(
      createElement(RepResult, { result: measured, section: "detail", sheet: { sections: ["dimensions"] } })
    );
    expect(visible(failed)).toContain(`Length 62s, target 60 to 90s ${NO_INDEX_LINE}`);
    const capped = renderToStaticMarkup(
      createElement(RepResult, { result: measured, section: "detail", sheet: { sections: ["capped", "dimensions"] } })
    );
    expect(capped).not.toContain("data-no-index");
    const coached = renderToStaticMarkup(createElement(RepResult, { result, section: "detail", sheet: { sections: ["dimensions"] } }));
    expect(coached).not.toContain("data-no-index");
  });

  it("a capped take says its Ethos score and the read are back at midnight, and that it still counted (#514)", () => {
    const html = renderToStaticMarkup(createElement(RepResult, { result, section: "detail", sheet: { sections: ["capped"] } }));
    expect(visible(html)).toBe(CAPPED_SHEET);
  });
});

/*
 * #429: the coach may say none, or its upgrade may be dropped. Then
 * Demos's read is What went well alone (it read "Kept" until #484), and nothing else on the glance or the
 * sheet moves.
 */
describe("a take with no upgrade", () => {
  const coach = result.coach!;
  const none: ResultView = { ...result, coach: { ...coach, supply: null } };
  const sections = sheetSections({
    bests: 0, accuracy: false, round: false, audio: false, fillers: 4,
    coach: true, capped: false, presence: false, closing: false, ladder: false,
  });

  it("leaves the glance exactly as it is with one", () => {
    const withIt = renderToStaticMarkup(createElement(RepResult, { result, section: "glance", glance: view }));
    const without = renderToStaticMarkup(createElement(RepResult, { result: none, section: "glance", glance: view }));
    expect(without).toBe(withIt);
  });

  it("shows Demos's read with What went well alone: no Say this instead, no empty pair", () => {
    const html = renderToStaticMarkup(createElement(RepResult, { result: none, section: "detail", sheet: { sections, open: "fillers" } }));
    expect(html).toContain('<h2 class="section-head">Demos&#x27;s read</h2>');
    expect(html.match(/AI-generated feedback/g)).toHaveLength(1);
    expect(html).toContain(">What went well<");
    expect(visible(html)).toContain("Held the pause before ‘the mistake people make’.");
    expect(html).not.toContain("Say this instead");
    expect(html).not.toContain("line-through");
    // Everything after the coach is the sheet it was.
    const withIt = renderToStaticMarkup(createElement(RepResult, { result, section: "detail", sheet: { sections, open: "fillers" } }));
    const after = (h: string) => h.slice(h.indexOf('data-sheet-section="fillers"'));
    expect(after(html)).toBe(after(withIt));
  });

  it("shows the pair and its fixed note when there is one", () => {
    const html = renderToStaticMarkup(createElement(RepResult, { result, section: "detail", sheet: { sections, open: "fillers" } }));
    expect(visible(html)).toContain("Say this instead making the thing small making the habit small It says exactly what you meant.");
  });

  it("drops Demos's read altogether when there is nothing kept either", () => {
    const empty: ResultView = { ...result, coach: { ...coach, strength: "", supply: null } };
    const html = renderToStaticMarkup(createElement(RepResult, { result: empty, section: "detail", sheet: { sections, open: "fillers" } }));
    expect(html).not.toContain("Demos&#x27;s read");
    expect(html).not.toContain("AI-generated feedback");
    expect(html).toContain('data-sheet-section="fillers"');
  });

  it("on the Log's page, shows what went well and the dimensions and no Say this instead section", () => {
    const all = renderToStaticMarkup(createElement(RepResult, { result: none, section: "all" }));
    expect(all).toContain("What went well:");
    expect(all).not.toContain("Kept");
    expect(all).toContain("Your scores");
    expect(all).not.toContain("Say this instead");
    const withIt = renderToStaticMarkup(createElement(RepResult, { result, section: "all" }));
    expect(all).toBe(withIt.replace(/<section class="mt-7"><h2 class="section-head">Say this instead<\/h2>[\s\S]*?<\/section>/, ""));
  });
});
