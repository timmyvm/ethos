import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NO_INDEX_LINE, RepResult, type ResultView } from "@/components/RepResult";
import { CAPPED_PAST } from "@/lib/allowance-copy";
import type { RepMetrics, Word } from "./metrics";

/*
 * The Log's stored recording (`/rep/[id]`) and an upload render RepResult
 * with section="all". The glance and its sheet (DECISIONS #427) gave the
 * live results their own sections; this holds "all" to its markup, so a
 * change meant for the live results never moves the Log's page.
 *
 * The baseline moved once, on purpose (Timothy, 12 Nov, #458): the pause
 * map and the three stat tiles went, their numbers became one line under
 * "Every dimension", and a stored line that names a tomorrow is drawn in
 * two parts. The tests under the snapshots say those three in words.
 *
 * It moved again on purpose (#471, the 14-day test: "did it mean i was
 * good in it or bad in it"): every dimension row is out of 100 with its
 * band's word, named for the skill, a headline in words over the rows
 * and the Index with its weights under them. The last tests say that.
 *
 * And again (#484, Timothy 16 Nov, two marked shots of this page): the
 * level-up line under the Ethos number, the line under "Every dimension"
 * and the rows' foot are gone, the coach's strength is headed "What
 * went well", not "Kept", and the rows' head is "Your scores" (the
 * #484 review: "dimension" is a word a first-time reader stops on).
 *
 * The markup moved once more without anything a person sees moving
 * (paywall v2, WP5): DemosArt's root carries `data-demos`, the mark the
 * Premium sheet's step-off finds every other Demos by (app/globals.css).
 *
 * And the unscored snapshot moved on purpose (P3, the premium-states
 * plan's S3): a take too short to score is titled with its count against
 * the bar ("12 of 20 words"), the bar under it, its numbers as one ledger
 * line and no rows of scores, as the glance and Every number tell it.
 */
const TRANSCRIPT =
  "So the thing about habits is, um, they compound. You do the small version every day and, like, it builds on its own. Um, the mistake people make is waiting to feel ready. You know, ready is a feeling that shows up after you start.";
const WORDS: Word[] = (() => {
  const raw = TRANSCRIPT.match(/[A-Za-z0-9']+/g) ?? [];
  const spaced = TRANSCRIPT.split(/\s+/);
  let t = 0.4;
  return raw.map((word, i) => {
    const w = { word, start: Math.round(t * 100) / 100, end: Math.round((t + 0.3) * 100) / 100 };
    t += 0.38 + (/[.?!]/.test(spaced[i] ?? "") ? 0.9 : 0);
    return w;
  });
})();
const metrics = {
  durationS: 62,
  wordCount: WORDS.length,
  wpm: 145,
  fillerCount: 4,
  fillersPerMin: 3.9,
  fillers: [
    { word: "um", t: 2.68 },
    { word: "like", t: 7.9 },
    { word: "um", t: 10.6 },
    { word: "you know", t: 15.9 },
  ],
  fillerCounts: { um: 2, like: 1, "you know": 1 },
  topFiller: "um",
  filledPauseCount: 2,
  filledPer100: 4,
  repairCount: 1,
  repairsPerMin: 1,
  unvoicedHesitations: 1,
  disfluenciesPerMin: 4.8,
  pauses: [
    { t: 2.1, len: 1.2, kind: "pre", verdict: "opening" },
    { t: 20, len: 0.9, kind: "mid" },
    { t: 41, len: 1.5, kind: "pre", verdict: "landing" },
    { t: 58, len: 1.1, kind: "pre" },
  ],
  heldPauses: 4,
  composedPauses: 3,
  midSentencePauses: 1,
  stars: 2,
  substance: { wordCount: WORDS.length, distinctRatio: 0.62, repeatShare: 0.05 },
} as unknown as RepMetrics;
const dim = (score: number, citedMoment: string) => ({ score, citedMoment, improve: "Open with the claim, then the example." });
const view: ResultView = {
  transcript: TRANSCRIPT,
  words: WORDS,
  repId: "rep-22",
  metrics,
  tier1: { pause: 72, fillers: 55, repairs: 66, pace: 93, range: 66 },
  anchors: { hedgeCount: 2, restartCount: 1 },
  coach: {
    focus: "Kill ‘um’. 2 of your 4 fillers.",
    strength: "Held the pause before ‘the mistake people make’.",
    supply: { original: "the thing about", upgrade: "what matters about", note: "Names the point instead of pointing at it." },
    coachLine: "",
    dimensions: {
      structure: dim(64, '"the mistake people make is waiting to feel ready"'),
      credibility: dim(58, '"ready is a feeling that shows up after you start"'),
      engagement: dim(61, '"the big version arrives on its own"'),
      confidence: dim(66, '"you do the small version every day"'),
    },
  } as unknown as ResultView["coach"],
  ethosIndex: 665,
  previousIndex: 662,
  scorable: true,
  pauseHeadline: "3 pauses between sentences.",
};

describe("RepResult section=\"all\", the Log's page (#427)", () => {
  /* Updated for #493: "Your Ethos" over the number as the Log's stage
     draws it, the change under the row (it read "616 your Ethos /1000"
     with the change beside), and each skill row's 8px trait swatch in
     place of its 3px tick. Nothing else moved. */
  it("renders exactly as it did at #484", () => {
    expect(renderToStaticMarkup(createElement(RepResult, { result: view, section: "all" }))).toMatchSnapshot();
  });
  /* #504: its "1 star, nothing measured" row went with the star handed
     for showing up; the title says it, and nothing names a star. */
  it("and a stored recording that could not be scored, likewise, with no star text", () => {
    const unscored: ResultView = {
      ...view,
      metrics: { ...metrics, substance: { wordCount: 12, distinctRatio: 0.9, repeatShare: 0 }, stars: 1 } as RepMetrics,
      ethosIndex: null,
      coach: null,
      scorable: false,
    };
    const out = renderToStaticMarkup(createElement(RepResult, { result: unscored, section: "all" }));
    expect(out).not.toMatch(/\bstars?\b/i);
    expect(out).toMatchSnapshot();
  });

  /* Timothy, 12 Nov (#458), each in his words. */
  const html = (v: ResultView) => renderToStaticMarkup(createElement(RepResult, { result: v, section: "all" }));
  const text = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;/g, "'").replace(/\s+/g, " ");

  it("draws no pause map (\"the recording lines. get rid of it\")", () => {
    const h = html(view);
    // The map's own key, a swatch and a word each, is nowhere on the page.
    expect(h).not.toMatch(/>\s*searching\s*</);
    expect(h).not.toMatch(/>\s*landed a point\s*</);
    // The sentence that read off the map went from under it; the Pausing
    // row still opens on it, once.
    expect(text(h).split("3 pauses between sentences.").length - 1).toBe(1);
  });

  it("draws no tiles, and since #484 no line under the rows' head either", () => {
    const h = html(view);
    expect(h).not.toContain("label-micro whitespace-nowrap");
    expect(h).not.toContain(">WPM<");
    expect(h).not.toContain(">Held pauses<");
    // Timothy, 16 Nov: "60 seconds at 115 words a minute, with 8 held pauses." underlined, remove.
    expect(h).not.toContain("data-take-line");
    expect(text(h)).not.toMatch(/words a minute, with \d+ held pause/);
    expect(text(h)).not.toMatch(/held pause/i);
    // The head is followed straight by the rows' headline.
    expect(h).toMatch(/<h2 class="section-head">Your scores<\/h2><div class="mt-3"><p data-dimension-headline/);
  });

  /* Timothy, 16 Nov (#484): underlined, remove. */
  it("says no level-up under the Ethos number (\"Fillers leveled twice\")", () => {
    // The fixture's Pace at 93 levels Pace twice on You; the page no longer says so.
    expect(text(html(view))).not.toMatch(/level/i);
  });

  it("draws a stored line's tomorrow as its own statement, under its own label", () => {
    const told: ResultView = {
      ...view,
      coach: {
        ...(view.coach as object),
        focus: "7 mid-sentence pauses against 1 composed pause. Tomorrow: finish each sentence in one breath, then pause.",
      } as unknown as ResultView["coach"],
    };
    const h = html(told);
    expect(h).toContain('<p class="text-balance">7 mid-sentence pauses against 1 composed pause.</p>');
    expect(h).toContain('<span class="eyebrow block">Tomorrow</span>');
    expect(h).toContain('<span class="mt-0.5 block font-semibold text-balance">Finish each sentence in one breath, then pause.</span>');
    // The word is the label now, so the line does not say it twice.
    expect(text(h)).not.toContain("Tomorrow:");
  });

  it("leaves a line that names no tomorrow as one paragraph", () => {
    const h = html(view);
    expect(h).not.toContain(">Tomorrow<");
    expect(text(h)).toContain("Kill ‘um’. 2 of your 4 fillers.");
  });
});

describe("the Log's dimension rows read at a glance (#471)", () => {
  const html = renderToStaticMarkup(createElement(RepResult, { result: view, section: "all" }));
  const text = html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;/g, "'").replace(/\s+/g, " ");

  it("prints every row out of 100, never a weighted max", () => {
    expect(html).not.toMatch(/\/(150|50)\b/);
    expect(text).not.toContain("added up");
    expect(text).toMatch(/Pausing Strong 72 out of 100/);
    expect(text).toMatch(/Filler control Okay 55 out of 100/);
  });

  it("names a fault's row for its skill, and Sentence restarts by its one name (#502)", () => {
    expect(text).toContain("Filler control");
    expect(text).toContain("Sentence restarts");
    expect(text).not.toMatch(/\bRestart control\b|(?<!Sentence )\bRestarts\b/);
  });

  it("fills a Strong row's bar in sage and every other in the plain neutral, never terracotta", () => {
    const bars = [...html.matchAll(/<details[^>]*data-band="(\w+)"[\s\S]*?data-bar="true" class="([^"]+)"/g)].map((m) => [m[1], m[2]]);
    expect(bars).toHaveLength(9);
    for (const [band, cls] of bars) {
      expect(cls).toContain(band === "strong" ? "bg-sage-600" : "bg-bar-plain");
      expect(cls).not.toContain("terracotta");
    }
  });

  it("leads with one headline in words and ends on its last row: no foot (#484)", () => {
    expect(text).toContain("You spoke at a good pace and paused between sentences. Filler control has the most room to grow.");
    // Timothy, 16 Nov: the foot underlined, remove. The Ethos number over
    // the page says the total once; the rows say nothing more about it.
    expect(html).not.toContain("data-dimension-foot");
    expect(text).not.toContain("Rows are out of 100");
    expect(text).not.toContain("count up to");
    expect(text).not.toContain("Ethos Index");
    expect(text.split("665").length - 1).toBe(1);
    const card = html.slice(html.indexOf('<div class="card px-4 py-1">'));
    expect(card.slice(card.lastIndexOf("</details>") + "</details>".length)).toMatch(/^<\/div>/);
  });

  it("and a recording the coach never read has no foot either, one line under its head saying why there is no Ethos number", () => {
    const measured: ResultView = { ...view, coach: null, ethosIndex: null };
    const h = renderToStaticMarkup(createElement(RepResult, { result: measured, section: "all" }));
    expect(h).not.toContain("data-dimension-foot");
    expect(h).not.toContain("The coach didn");
    // The #484 review: with the old foot gone, nothing said why the top
    // shows "4 fillers" where 616 stands on every other recording.
    expect(h).toContain(
      `<h2 class="section-head">Your scores</h2><p data-no-index="true" class="mt-1 text-caption text-stone-500">${NO_INDEX_LINE.replace("'", "&#x27;")}</p>`
    );
    expect(h).not.toMatch(/dimension<\/h2>/i);
  });

  it("and a capped take says the day's scored recordings were used, never that Demos skipped it (#542)", () => {
    const capped: ResultView = { ...view, coach: null, ethosIndex: null, capped: true };
    const h = renderToStaticMarkup(createElement(RepResult, { result: capped, section: "all" }));
    expect(h).toContain(CAPPED_PAST.replace("'", "&#x27;"));
    expect(h).toContain("It was past that day&#x27;s 3 scored recordings");
    expect(h).not.toContain("didn&#x27;t judge");
  });

  it("and only there: a coached recording and a take too short to score say nothing of it", () => {
    expect(html).not.toContain("data-no-index");
    const unscored: ResultView = { ...view, ethosIndex: null, coach: null, scorable: false };
    expect(renderToStaticMarkup(createElement(RepResult, { result: unscored, section: "all" }))).not.toContain("data-no-index");
  });

  it("claims nothing in words for a take too short to score", () => {
    const unscored: ResultView = { ...view, ethosIndex: null, coach: null, scorable: false };
    const h = renderToStaticMarkup(createElement(RepResult, { result: unscored, section: "all" }));
    expect(h).not.toContain("data-dimension-headline");
    expect(h).not.toContain("You spoke at a good pace");
  });

  /* P3 (the premium-states plan, S3; L1-06, L1-07): a take too short to
     score has no score to list. Its rows printed "Pausing 72 out of 100"
     for a take the server never scored (app/api/analyze/route.ts gives no
     partial score); its count against the bar, the bar and its measured
     numbers stand in their place, as on the glance and in Every number. */
  it("and no rows at all on a take too short to score: its count, the bar, and its numbers as one ledger line", () => {
    const short = {
      ...metrics,
      durationS: 9,
      wpm: 80,
      fillerCount: 1,
      fillersPerMin: 6.7,
      fillers: [{ word: "um", t: 2.68 }],
      stars: 0,
      substance: { wordCount: 12, distinctRatio: 0.9, repeatShare: 0 },
    } as RepMetrics;
    const unscored: ResultView = { ...view, ethosIndex: null, coach: null, scorable: false, metrics: short };
    const h = renderToStaticMarkup(createElement(RepResult, { result: unscored, section: "all" }));
    const t = h.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
    expect(t).toContain("12 of 20 words A score needs 20 words. Length 9s, 1 filler, 80 words a minute.");
    expect(h).toContain('<h2 class="font-display text-title ">12 of 20 words</h2>');
    expect(t).toContain("Next time, keep going past 20 words.");
    expect(h).not.toContain("out of 100");
    expect(h).not.toContain("Your scores");
    expect(h).not.toContain("data-band");
    expect(t).not.toMatch(/Demos's read is missing|60 to 90|Not scored/);
    /* 20 or more words, mostly the same few: Not scored, and its own cause. */
    const repeats: ResultView = { ...unscored, metrics: { ...short, substance: { wordCount: 40, distinctRatio: 0.2, repeatShare: 0.6 } } as RepMetrics };
    const r = renderToStaticMarkup(createElement(RepResult, { result: repeats, section: "all" })).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    expect(r).toContain("Not scored Too few different words to score. Length 9s, 1 filler, 80 words a minute.");
  });
});
