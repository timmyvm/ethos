import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AudioScrubber } from "@/components/AudioScrubber";
import { PresenceCard } from "@/components/PresenceCard";
import { RepResult, type ResultView } from "@/components/RepResult";
import { Heard } from "@/components/result/Heard";
import { CoachRead, Said, Skills } from "@/components/result/Numbers";
import type { TakeAudio } from "@/components/TakeAudio";
import { CAPPED_PAST } from "./allowance-copy";
import { Ask } from "@/components/press/Bubble";
import { heardOf, pauseMoment, savedMoment } from "./heard";
import type { RepMetrics, Word } from "./metrics";
import type { DeliveryMetrics, DeliveryMoment } from "./presence";
import { said } from "./said";

/*
 * A recording as a page to read (components/RepResult.tsx: one from the Log, and
 * an upload), and the parts it shares with the screens after a recording. The
 * words of each line have tests of their own (lib/score-view, lib/heard,
 * lib/numbers, lib/said): here is what is on the page, once, and what is not.
 */
const TRANSCRIPT = "So the thing about habits is, um, they compound. You do the small version every day and, like, it builds on its own. Um, the mistake people make is waiting to feel ready. You know, ready is a feeling that shows up after you start.";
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
const at = (word: string, nth = 0) => WORDS.filter((w) => w.word.toLowerCase() === word)[nth].start;
const metrics = {
  durationS: 62, wordCount: WORDS.length, wpm: 145, fillerCount: 4, fillersPerMin: 3.9,
  fillers: [{ word: "um", t: at("um") }, { word: "like", t: at("like") }, { word: "um", t: at("um", 1) }, { word: "you know", t: at("you", 1) }],
  fillerCounts: { um: 2, like: 1, "you know": 1 }, topFiller: "um", repairCount: 1, repairsPerMin: 1, unvoicedHesitations: 1,
  pauses: [{ t: 4.6, len: 1.2, kind: "pre", verdict: "landing" }, { t: 11.4, len: 0.9, kind: "mid" }],
  stars: 2, substance: { wordCount: WORDS.length, distinctRatio: 0.62, repeatShare: 0.05 },
} as unknown as RepMetrics;
const dim = (score: number, citedMoment: string) => ({ score, citedMoment, improve: "Open with the claim, then the example." });
const view: ResultView = {
  transcript: TRANSCRIPT, words: WORDS, repId: "rep-22", metrics,
  tier1: { pause: 72, fillers: 55, repairs: 66, pace: 93, range: 66 },
  anchors: { hedgeCount: 2, restartCount: 1 },
  coach: {
    focus: "7 pauses mid-sentence and 1 between sentences. Tomorrow: finish each sentence in one breath, then pause.",
    strength: "Held the pause before 'the mistake people make'.",
    supply: { original: "the thing about", upgrade: "what matters about", note: "Names the point instead of pointing at it." },
    coachLine: "",
    dimensions: { structure: dim(64, '"the mistake people make is waiting to feel ready"'), credibility: dim(58, '"ready is a feeling"'), engagement: dim(61, '"it builds on its own"'), confidence: dim(66, '"you do the small version every day"') },
  } as unknown as ResultView["coach"],
  ethosIndex: 665, scorable: true,
};
const short: ResultView = { ...view, coach: null, ethosIndex: null, scorable: false, metrics: { ...metrics, durationS: 9, wpm: 80, fillerCount: 1, fillers: [{ word: "um", t: at("um") }], pauses: [], stars: 0, substance: { wordCount: 12, distinctRatio: 0.9, repeatShare: 0 } } as RepMetrics };
const sound: TakeAudio = { element: null, ref: { current: null }, playable: true, failed: false, retry: () => {}, span: null, play: () => {}, pause: () => {} };
const page = (v: ResultView, o: Partial<Parameters<typeof RepResult>[0]> = {}) => renderToStaticMarkup(createElement(RepResult, { result: v, ...o }));
const words = (h: string) => h.replace(/<span[^>]*class="sr-only"[^>]*>[^<]*<\/span>/g, "").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/[\u00a0\u2060]/g, " ").replace(/\s+/g, " ").trim();
const count = (h: string, x: RegExp) => (h.match(x) ?? []).length;

/* Whatever it scored: it is theirs to hear, to read and to delete, and that is all that is on it. */
describe("a stored recording whose words the support line came up for", () => {
  const said = "Some days I want to, um, kill myself and I do not know who to tell about it, so I talk to my phone in the car instead.";
  const dark: ResultView = { ...view, transcript: said, words: [], metrics: { ...metrics, stars: 3 } };
  /* under the sheet, which is over it */
  const under = (v: ResultView, o = {}) => { const html = page(v, o); return html.slice(html.indexOf('<div class="flex items-start"')); };
  const html = under(dark, { best: true, rulesNote: "About 20 of that is the scoring.", camera: "See Premium", player: "the player" });
  const text = words(html);
  it("has its number and what it is, and nothing it won", () => {
    expect(text).toMatch(/^665 Your Ethos number, out of 1000/);
    expect(html).not.toContain("stars");
    expect(text).not.toMatch(/best|over your|scoring|gold/i);
  });
  it("counts what was counted and claims nothing about it, asks for nothing and offers nothing", () => {
    expect(text).toContain("the player");
    expect(text).toContain(said);
    expect(count(html, /data-row-name/g)).toBe(5);
    expect(html).not.toContain("data-band-word");
    expect(text).not.toMatch(/most to gain|third star|Premium|How it came across|better|Press |instead of/);
  });
  it("says it is kept where it has no number, and never how much more it would take", () => {
    expect(words(under({ ...short, transcript: "I want to die." }))).toMatch(/^It’s kept This one isn’t scored\./);
    expect(words(under({ ...dark, ethosIndex: null, capped: true }))).toMatch(/^It’s kept This one isn’t scored\./);
  });
});

describe("a stored recording, coached", () => {
  const html = page(view);
  const text = words(html);
  it("has its number once, with its stars said in words for somebody who cannot see them", () => {
    expect(count(text, /\b665\b/g)).toBe(1);
    expect(text).toContain("Your Ethos number, out of 1000");
    /* and out of the Log it is that day's: the one that is theirs now is at the top of the Log */
    const then = words(page({ ...view, day: "that day" }));
    expect(then).toMatch(/665 Out of 1000, that day/);
    expect(then).not.toContain("Your Ethos number");
    expect(readFileSync("app/rep/[id]/page.tsx", "utf8")).toMatch(/day: dayKey\(new Date\(rep\.created_at\)\) === dayKey\(new Date\(\)\) \? "today" : "that day"/);
    expect(html).toContain('aria-label="2 of 3 stars"');
  });
  it("has every number it had: what was counted, a word for how each went, and the score that word is about", () => {
    for (const [name, value, went] of [["Fillers", "4", "Okay, 55 of 100"], ["Restarts", "1", "Okay, 66"], ["Pausing", "1 of 2", "Strong, 72"], ["Pace", "145", "Strong, 93"], ["Variety", "62%", "Okay, 66"], ["Structure", "64", "of 100, okay"], ["Credibility", "58", "Okay"], ["Engagement", "61", "Okay"], ["Steadiness", "66", "Okay"]]) {
      const row = html.slice(html.indexOf(`<b data-row-name="">${name}</b>`));
      const one = words(row.slice(0, row.indexOf("</small>")));
      expect(one.startsWith(name), one).toBe(true);
      expect(one.endsWith(`${value} ${went}`), one).toBe(true);
    }
    expect(count(html, /data-row-name/g)).toBe(9);
    /* what they are out of is on the first of each list, where everybody sees it, and aloud on every one */
    expect(count(text, /of 100\b/g)).toBe(2);
    expect(count(html, /of 100\b/g)).toBe(9);
    expect(text).toContain("You spoke at a good pace and paused between sentences. The most to gain is in Fillers.");
  });
  it("keeps what the coach said of it, and what to do next apart from it (#458)", () => {
    expect(html).toContain("7 pauses mid-sentence and 1 between sentences.</p>");
    expect(html).toMatch(/What to try next<\/b><p[^>]*>Finish each sentence in one breath, then pause\.<\/p>/);
    /* the word is the label now, so the line does not say it twice */
    expect(text).not.toMatch(/Tomorrow/);
    expect(text).toContain("What went well Held the pause before ‘the mistake people make’.");
    expect(text).toContain("Say this instead “what matters about” Not “the thing about”. Names the point instead of pointing at it.");
    const run: ResultView = { ...view, coach: { ...view.coach!, focus: "2 of your 4 fillers were 'um'." } };
    expect(words(page(run))).toContain("2 of your 4 fillers were ‘um’.");
    expect(page(run)).not.toContain("What to try next");
  });
  it("says once that a model wrote that part, right where it starts, with the way to say it is wrong", () => {
    expect(count(html, /AI-generated feedback/g)).toBe(1);
    expect(count(html, /data-ai-report/g)).toBe(1);
    expect(html.indexOf("AI-generated feedback")).toBeLessThan(html.indexOf("What went well"));
    expect(html.indexOf("How it came across")).toBeLessThan(html.indexOf("AI-generated feedback"));
  });
  it("says nothing it cannot: no levels, no weights, no total added up, and nothing out of 150", () => {
    expect(text).not.toMatch(/\blevel|added up|Rows are out of 100|\/ ?(150|50)\b|Ethos Index/i);
  });
  it("holds a new one against the one before it, and a stored one stands alone", () => {
    expect(words(page({ ...view, previousIndex: 662 }))).toContain("3 over your last one");
    expect(words(page({ ...view, previousIndex: 700 }))).toContain("35 under your last one");
    expect(text).not.toMatch(/your last one/);
    expect(words(page(view, { best: true }))).toContain("Your best yet");
  });
});

describe("a stored recording with something missing", () => {
  it("is without the better way to say it when there is none, and without the heading for it (#429)", () => {
    const none = page({ ...view, coach: { ...view.coach!, supply: null } });
    expect(none).toContain("What went well");
    expect(none).not.toContain("Say this instead");
    const strengthless = page({ ...view, coach: { ...view.coach!, supply: null, strength: "" } });
    expect(strengthless).not.toContain("What went well");
    expect(strengthless).toContain("How it came across");
  });
  it("one his read never came back for says so, and keeps everything that was counted", () => {
    const uncoached = page({ ...view, coach: null, ethosIndex: null });
    expect(words(uncoached)).toContain("No number this time My read of it didn’t come through. Everything I counted is here.");
    expect(uncoached).not.toContain("AI-generated");
    expect(uncoached).not.toContain("How it came across");
    expect(count(uncoached, /data-row-name/g)).toBe(5);
  });
  it("one past that day's scored recordings says that, and never that his read failed (#542)", () => {
    const capped = words(page({ ...view, coach: null, ethosIndex: null, capped: true }));
    expect(capped).toContain(`That one’s not scored ${CAPPED_PAST}`);
    expect(capped).not.toMatch(/come through/);
  });
  it("one too short to score has its words, how many more it needed, and no scores, stars or claims (P3)", () => {
    const html = page(short);
    const text = words(html);
    expect(text).toContain("12 words. 8 more and I can score it.");
    expect(html).toContain("data-said");
    expect(html).not.toMatch(/data-skills|data-band|data-coach|of 3 stars| of 100\b/);
    expect(text).not.toMatch(/You spoke at a good pace|60 to 90|Not scored/);
    const few = words(page({ ...short, metrics: { ...short.metrics, substance: { wordCount: 40, distinctRatio: 0.2, repeatShare: 0.6 } } as RepMetrics }));
    expect(few).toContain("I can’t score that one Mostly the same few words. Try new ones.");
  });
  it("one with nothing in it says nothing was picked up, and asks nobody to press a word", () => {
    const html = page({ ...short, transcript: "", words: null, metrics: { ...short.metrics, fillers: [], fillerCount: 0, substance: { wordCount: 0, distinctRatio: 0, repeatShare: 0 } } as RepMetrics });
    expect(words(html)).toContain("What you said Nothing was picked up.");
    expect(html).not.toMatch(/Press a word/);
  });
});

describe("Every number, on one just made", () => {
  it("too short: the counts, and nothing said about how they went", () => {
    const html = renderToStaticMarkup(createElement(Skills, { metrics: short.metrics, tier1: short.tier1, coach: null, scored: false }));
    expect(words(html)).toContain("Fillers");
    expect(html).not.toMatch(/data-band-word| of 100\b|data-dimension-headline|third star/);
  });
  it("says why there is no Ethos number where there is none", () => {
    const html = renderToStaticMarkup(createElement(Skills, { metrics, tier1: view.tier1, coach: null, scored: true, note: "My read of it is missing, so this one has no Ethos number." }));
    expect(html).toContain('data-no-index=""');
  });
  it("has no line of the coach's own: on the way through he has said his, from what was counted", () => {
    const html = renderToStaticMarkup(createElement(CoachRead, { coach: view.coach!, tier1: view.tier1, anchors: view.anchors, metrics, where: "Results, How it came across" }));
    expect(html).not.toMatch(/data-coach-own|What to try next/);
  });
});

describe("their words", () => {
  const draw = (take: TakeAudio | null) => renderToStaticMarkup(createElement(Said, { transcript: TRANSCRIPT, words: WORDS, metrics, take }));
  it("play every filler and every pause that was counted, and open every other word", () => {
    const html = draw(sound);
    expect(count(html, /role="button"[^>]*aria-label="Hear “(um|like|you know)” at \d:\d\d"/g)).toBeGreaterThanOrEqual(4);
    expect(count(html, /aria-label="Hear the pause at \d:\d\d, [\d.]+ seconds, (between sentences|mid-sentence)"/g)).toBe(2);
    expect(count(html, /data-pause-moment/g)).toBe(2);
    expect(count(html, /data-miss=""/g)).toBe(1);
    expect(html).toMatch(/aria-haspopup="dialog"/);
  });
  it("draw a filler and a pause as marks where nothing can play them: a key that does nothing is never drawn", () => {
    const html = draw(null);
    expect(html).not.toMatch(/aria-label="Hear/);
    expect(count(html, /data-word-mark="filler"/g)).toBeGreaterThanOrEqual(4);
    expect(html).toContain(", filler</span>");
    expect(html).toContain(" pause, mid-sentence</span>");
  });
  it("are one stop for Tab, whatever there is of them", () => {
    expect(count(draw(sound), /tabindex="0"/g)).toBe(1);
  });
});

describe("what is playing", () => {
  it("presses the one chip whose stretch is sounding, and nothing when the whole of it is", () => {
    const m = pauseMoment(metrics.pauses[1] as never);
    const one = renderToStaticMarkup(createElement(Said, { transcript: TRANSCRIPT, words: WORDS, metrics, take: { ...sound, span: { from: m.from, until: m.until } } }));
    expect(count(one, /aria-pressed="true"/g)).toBe(1);
    expect(one).toMatch(new RegExp(`aria-label="${m.label}" aria-pressed="true"|aria-pressed="true"[^>]*aria-label="${m.label}"`));
    expect(renderToStaticMarkup(createElement(Said, { transcript: TRANSCRIPT, words: WORDS, metrics, take: sound }))).not.toContain('aria-pressed="true"');
  });
  it("is the line itself: a slider that says where it is, with every filler on it pink", () => {
    const html = renderToStaticMarkup(createElement(AudioScrubber, { take: sound, durationS: 62, fillers: metrics.fillers, pauses: metrics.pauses }));
    expect(html).toMatch(/<input type="range"[^>]*aria-label="Where it is"[^>]*aria-valuetext="0:00 of 1:02"/);
    expect(html).toContain('aria-label="Play"');
    expect(words(html)).toContain("Hear it back");
  });
  it("says so where the sound would not load, with a way to ask again, and nothing to press that would do nothing", () => {
    const html = renderToStaticMarkup(createElement(AudioScrubber, { take: { ...sound, playable: false, failed: true }, durationS: 62, fillers: metrics.fillers, pauses: metrics.pauses, marks: [{ t: 17, label: "Says who?" }] }));
    expect(html).toContain("The sound didn’t load.");
    expect(html).toMatch(/role="alert"[\s\S]*Try again/);
    expect(html).not.toMatch(/aria-label="Play"|type="range"|Says who/);
    /* where the fillers were is not the sound's to lose */
    expect(html.match(/data-um=""/g)).toHaveLength(metrics.fillers.length);
  });
  it("shows none of it as heard before any of it is: its measure is a name nothing else has registered", () => {
    const css = ["app/globals.css", "components/record/record.css", "components/demos/demos.css"].map((f) => readFileSync(f, "utf8")).join("\n");
    const name = /setProperty\("(--[\w-]+)"/.exec(readFileSync("components/AudioScrubber.tsx", "utf8"))![1];
    expect(css).toContain(`calc(100% - var(${name}, 0%))`);
    /* a registered one is a number of its own and starts where it was told to: the record's `--gone` is one, and the line came up all played */
    expect(css).not.toMatch(new RegExp(`@property ${name}\\b`));
  });
  it("has his face where he cut in, and what he said as a key that plays from just before it", () => {
    const html = renderToStaticMarkup(createElement(AudioScrubber, { take: sound, durationS: 62, fillers: [], pauses: [], marks: [{ t: 24.2, label: "Says who?" }] }));
    expect(html).toContain('aria-label="Says who? 0:24, from a second before I cut in"');
    expect(words(html)).toContain("“Says who?”");
  });
});

describe("what he heard, drawn", () => {
  const heard = heardOf({ trait: "fillers", metrics, words: WORDS, transcript: TRANSCRIPT, scorable: true })!;
  const base = { heard, pieces: said({ transcript: TRANSCRIPT, words: WORDS, fillers: metrics.fillers, pauses: null }), cut: false, take: sound, onAll: () => {}, go: { label: "Continue", onClick: () => {} } };
  const proof = { say: "making the habit small", not: "making the thing small", moment: savedMoment({ word: "making the habit small", t: 34 }), onOpen: () => {} };
  it("has a key for every one of them, each named for what it plays", () => {
    const html = renderToStaticMarkup(createElement(Heard, base));
    for (const m of heard.moments) expect(html).toContain(`aria-label="${m.label}"`);
  });
  it("has none of them where the recording cannot be played", () => {
    const html = renderToStaticMarkup(createElement(Heard, { ...base, take: { ...sound, playable: false } }));
    expect(html).not.toMatch(/data-kind="um"/);
    expect(words(html)).not.toContain("Listen");
  });
  it("shows one better way to say something at most: the one they had saved and said, before a new one", () => {
    const better = { say: "an impossible week", not: "a week nobody could really do" };
    const both = renderToStaticMarkup(createElement(Heard, { ...base, better, proof }));
    expect(both).toContain('data-say-token=""');
    expect(both).not.toContain('data-better=""');
    const one = renderToStaticMarkup(createElement(Heard, { ...base, better }));
    expect(one).toContain('data-better=""');
    expect(words(one)).toContain("“an impossible week” Not “a week nobody could really do”. AI-generated feedback. Report this");
  });
  it("the one they had saved can be heard, and opened: two keys side by side, never one inside the other", () => {
    const html = renderToStaticMarkup(createElement(Heard, { ...base, proof }));
    const part = html.slice(html.indexOf('data-say-token=""'));
    expect(part).toContain(`aria-label="${proof.moment.label}"`);
    expect(part).toMatch(/<button[^>]*data-say-token-door=""[^>]*aria-haspopup="dialog"/);
    expect(part).not.toMatch(/<button[^>]*>(?:(?!<\/button>)[\s\S])*<button/);
    /* they wrote it, not a model: nothing says otherwise */
    expect(part).not.toContain("AI-generated");
  });
});

describe("what the camera saw", () => {
  const cam: DeliveryMetrics = { presenceScore: 720, gestureRate: 6.4, postureDrift: 0.12, headStability: 0.9, eyeLinePct: 82, headLift: null, neckGap: null };
  const moments = [{ t: 12, note: "0:12, looked down for 3 seconds" }] as unknown as DeliveryMoment[];
  const draw = (o: Partial<Parameters<typeof PresenceCard>[0]> = {}) => renderToStaticMarkup(createElement(PresenceCard, { metrics: cam, moments, premium: true, videoUrl: null, onUpgrade: () => {}, ...o }));
  it("has its number, what that is out of, and the change in words with no sign", () => {
    expect(words(draw())).toContain("Presence Out of 1000, and apart from your Ethos number 720");
    expect(words(draw({ previous: 680 }))).toContain("Out of 1000. 40 over your last video 720");
    expect(words(draw({ previous: 760 }))).toContain("Out of 1000. 40 under your last video 720");
    expect(words(draw())).toMatch(/Gestures A minute 6\.4 Posture How far you drifted, against the width of your shoulders\. Lower is steadier 12%/);
  });
  it("on a free plan says what was measured and how many moments, and gives away no number", () => {
    const door = draw({ premium: false });
    expect(words(door)).toContain("measured on this device. 1 moment in it. See it with Premium");
    expect(door).not.toMatch(/720|82%|6\.4|looked down/);
  });
  it("has a key for each moment only while the clip is still here to play it on", () => {
    expect(draw({ videoUrl: "blob:x" })).toContain('aria-label="Go to 0:12: 0:12, looked down for 3 seconds"');
    expect(words(draw({ videoUrl: "blob:x" }))).toContain("The video never left this device.");
    expect(draw()).not.toMatch(/<button|<video/);
  });
});

/* A star, a level, a best: said by the screen that is about it, and not again in the sheet. */
it("keeps the levels out of Every number and off a stored recording (#484)", () => {
  for (const f of ["components/result/Numbers.tsx", "components/RepResult.tsx", "lib/numbers.ts"]) expect(readFileSync(f, "utf8"), f).not.toMatch(/levelUp|leveled/i);
});

describe("his line", () => {
  it("never starts a line with a comma: it is held to the word it is after", () => {
    const html = renderToStaticMarkup(createElement(Ask, { say: "Last word at **1:05**, and you ended on **a number**." })).replace(/ style="[^"]*"/g, "");
    expect(html).toContain('<span class="whitespace-nowrap"><span class="word"><b>1:05</b></span><span class="word">,</span></span>');
    expect(html).toContain('<span class="whitespace-nowrap"><span class="word"><b>number</b></span><span class="word">.</span></span>');
    /* and nothing else is held to anything */
    expect(html.match(/whitespace-nowrap/g)).toHaveLength(2);
  });
});
