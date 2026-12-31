import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PresenceCard } from "@/components/PresenceCard";
import { RepResult, type ResultView } from "@/components/RepResult";
import { Heard } from "@/components/result/Heard";
import { TakeRecord } from "@/components/result/TakeRecord";
import { Words } from "@/components/result/Words";
import type { Playable } from "@/components/press/Player";
import type { TakeAudio } from "@/components/TakeAudio";
import { Ask } from "@/components/press/Bubble";
import { heardOf, type Heard as Says } from "./heard";
import { INDEX_WEIGHTS } from "./index-score";
import { grooveFor } from "./life";
import type { RepMetrics, Word } from "./metrics";
import type { DeliveryMetrics, DeliveryMoment } from "./presence";
import { umClips } from "./result-ums";
import { restartsSaid, spoken } from "./result-words";
import { said } from "./said";

/*
 * All of one recording on one page (components/RepResult.tsx): from the Log, pulled up over
 * the score, and of a file that was sent in. The words of each line have tests of their own
 * (lib/score-view, lib/heard, lib/numbers, lib/result-words): here is what is on the page,
 * once, and what is not.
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
const still: TakeAudio = { ...sound, playable: false };
const page = (v: ResultView, o: Partial<Parameters<typeof RepResult>[0]> = {}) => renderToStaticMarkup(createElement(RepResult, { result: v, take: sound, ...o }));
const words = (h: string) => h.replace(/<span[^>]*class="sr-only"[^>]*>[^<]*<\/span>/g, "").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/[\u00a0\u2060]/g, " ").replace(/\s+/g, " ").trim();
const count = (h: string, x: RegExp) => (h.match(x) ?? []).length;
/** One row that folds, shut and open: its name and what stands beside it, and what is under it. */
const row = (h: string, name: string) => { const one = h.slice(h.indexOf(`<span data-row-name="">${name}</span>`)); const end = one.indexOf("</section>"); const all = one.slice(0, end < 0 ? undefined : end); const cut = all.indexOf("</button>"); return { shut: words(all.slice(0, cut)), open: words(all.slice(cut)) }; };

/* Whatever it scored: it is theirs to hear, to read and to delete, and that is all that is on it. */
describe("a stored recording whose words the support line came up for", () => {
  const theirs = "Some days I want to, um, kill myself and I do not know who to tell about it, so I talk to my phone in the car instead.";
  const dark: ResultView = { ...view, transcript: theirs, words: [], day: "that day", metrics: { ...metrics, stars: 3 } };
  /* under the sheet, which is over it */
  const under = (v: ResultView, o = {}) => { const html = page(v, o); return html.slice(html.indexOf('<div class="take-top"')); };
  const html = under(dark, { best: true, rulesNote: "About 20 of that is the scoring.", camera: "See Premium", verdict: "All points covered" });
  const text = words(html);
  it("has its score and what it is, and nothing it won", () => {
    expect(text).toMatch(/^665 Score that day, out of 1000/);
    expect(html).not.toContain('class="stars"');
    expect(text).not.toMatch(/best|over your|scoring|gold|beat/i);
  });
  it("counts what was counted and claims nothing about it, asks for nothing and offers nothing", () => {
    expect(html).toContain('class="tr-disc"');
    expect(text).toContain(theirs);
    expect(count(html, /data-row-name/g)).toBe(5);
    expect(html).not.toMatch(/data-band-word|data-better|data-word-mark/);
    expect(text).not.toMatch(/third star|Premium|How it came across|Press a|instead of|out of 100\b|AI-generated/);
  });
  it("says it is kept where it has no number, and never how much more it would take", () => {
    expect(words(under({ ...short, transcript: "I want to die." }))).toMatch(/^It’s kept This one isn’t scored\./);
    expect(words(under({ ...dark, ethosIndex: null, capped: true }))).toMatch(/^It’s kept This one isn’t scored\./);
  });
});

describe("a stored recording, coached", () => {
  const that: ResultView = { ...view, day: "that day" };
  const html = page(that);
  const text = words(html);
  it("has its number once, with its stars said in words for somebody who cannot see them, and when it was", () => {
    /* and once more in each of the nine that made it, which open under themselves */
    expect(count(text.replace(/\d+ of your 665 came from this\./g, ""), /\b665\b/g)).toBe(1);
    /* the one that is theirs now is at the top of the Log: this is that day's */
    expect(text).toMatch(/^665 Score that day, out of 1000/);
    expect(text).not.toMatch(/Ethos (number|score)/);
    expect(readFileSync("app/rep/[id]/page.tsx", "utf8")).toMatch(/day: dayKey\(new Date\(rep\.created_at\)\) === dayKey\(new Date\(\)\) \? "today" : "that day"/);
    expect(html).toContain('aria-label="2 of 3 stars"');
    expect(words(page(that, { best: true }))).toMatch(/^665 Score that day, out of 1000 Your best yet/);
  });
  it("has every number it had, one to a row: what was counted, and how much of the score it brought of how much it can", () => {
    /* seven of the nine said "Okay", and nobody could see where the 665 came from: only the two ends of how it went are words now */
    for (const [name, value, brought] of [["Fillers", "4", "55 of 100"], ["Restarts", "1", "33 of 50"], ["Pausing", "1 of 2 Strong", "108 of 150"], ["Pace", "145 Strong", "93 of 100"], ["Variety", "62%", "66 of 100"]]) expect(row(html, name).shut).toBe(`${name} ${value} ${brought}`);
    /* what is judged is its mark and nothing else, so its share is that mark, said once */
    for (const [name, brought] of [["Structure", "96 of 150"], ["Credibility", "87 of 150"], ["Engagement", "61 of 100"], ["Steadiness", "66 of 100"]]) expect(row(html, name).shut).toBe(`${name} ${brought}`);
    expect(count(html, /data-row-name/g)).toBe(9);
  });
  it("draws each as a bar as long as its points, on one scale for all nine, and together they are the score", () => {
    const bars = [...html.matchAll(/class="num-share" style="--got:([\d.]+);--can:([\d.]+);--bar:([^"]+)"><i aria-hidden="true"><\/i><span><b>(\d+)<\/b> of (\d+)</g)].map(([, got, can, bar, n, of]) => ({ got: Number(got), can: Number(can), bar, n: Number(n), of: Number(of) }));
    expect(bars).toHaveLength(9);
    expect(bars.reduce((sum, b) => sum + b.n, 0)).toBe(665);
    expect(bars.reduce((sum, b) => sum + b.of, 0)).toBe(1000);
    const most = Math.max(...Object.values(INDEX_WEIGHTS));
    /* a bar never says more than its number does */
    for (const b of bars) { expect(b.got).toBeCloseTo(b.n / most, 5); expect(b.can).toBeCloseTo(b.of / most, 5); expect(b.got).toBeLessThanOrEqual(b.can); }
    expect(bars.map((b) => b.bar)).toEqual(expect.arrayContaining(["var(--dot-pink)", "var(--dot-amber)", "var(--dot-blue)", "var(--dot-teal)", "var(--dot-violet)", "var(--ink)"]));
  });
  it("has no bar and no share where there is no score, or where the parts of an old one do not add up to it; then the word is there, whichever it is", () => {
    for (const v of [{ ...that, coach: null, ethosIndex: null }, { ...that, ethosIndex: 700 }]) { const h = page(v); expect(h).not.toContain("num-share"); expect(row(h, "Fillers").shut).toBe("Fillers 4 Okay"); expect(row(h, "Pace").shut).toBe("Pace 145 Strong"); }
    expect(row(page({ ...that, ethosIndex: 700 }), "Structure").shut).toBe("Structure 64 / 100 Okay");
  });
  it("opens each under itself: what it is, what was heard, what to do about it once, and what it was of the score", () => {
    expect(row(html, "Pace").open).toBe("How fast you talk. 145 words a minute. 130 to 160 is easy to follow. 93 of your 665 came from this.");
    expect(row(html, "Structure").open).toMatch(/^A point, a reason and an ending\. .*the mistake people make is waiting to feel ready.* Open with the claim, then the example\. 96 of your 665 came from this\.$/);
    /* a question keeps its own mark */
    expect(row(html, "Engagement").open).toMatch(/^Would they stay to the end\? /);
    /* all four were told the same thing: it is said by the first */
    expect(count(text, /Open with the claim, then the example\./g)).toBe(1);
    /* shut until it is pressed, and out of the way of the keyboard while it is */
    expect(count(html, /aria-expanded="false"/g)).toBe(9);
    expect(count(html, /class="folds"[^>]*inert=""/g)).toBe(9);
  });
  it("says once that a model wrote some of it, under what it wrote, with the way to say it is wrong", () => {
    expect(count(html, /AI-generated feedback/g)).toBe(1);
    expect(count(html, /data-ai-report/g)).toBe(1);
    expect(html.indexOf("Steadiness")).toBeLessThan(html.indexOf("AI-generated feedback"));
  });
  it("pulled up over its score it answers the key that opened it: what made it first, and the score not again", () => {
    const over = page(that, { over: true }), said = over.indexOf("data-said"), made = over.indexOf("data-skills");
    expect(made).toBeGreaterThan(-1);
    expect(made).toBeLessThan(said);
    expect(over).not.toContain("data-came");
    expect(words(over)).toContain("What you said");
    /* and on its own page the words come before what they made */
    expect(html.indexOf("data-said")).toBeLessThan(html.indexOf("data-skills"));
    expect(html).toContain("data-came");
  });
  it("is the record, their words and the numbers, and none of what only explained them", () => {
    expect(text).not.toMatch(/What went well|How it came across|Say this instead|What to try next|The most to gain|Hear it back|\blevel\b|added up|Ethos Index/i);
    expect(readFileSync("components/RepResult.tsx", "utf8")).not.toMatch(/levelUp|leveled/i);
  });
  it("says inside Pausing, and nowhere else, that part of a jump is the new scoring", () => {
    const note = "Part of this jump comes from new pause scoring.";
    const with_ = page(that, { rulesNote: note });
    expect(row(with_, "Pausing").open).toContain(note);
    expect(count(words(with_), /new pause scoring/g)).toBe(1);
  });
  it("holds a new one against the one before it, and never says it is under anything", () => {
    for (const was of [662, 700]) expect(words(page({ ...view, previousIndex: was }))).toContain(`Your last score was ${was}`);
    expect(text).not.toMatch(/last score/);
  });
});

describe("a stored recording with something missing", () => {
  it("one his read never came back for says so, and keeps everything that was counted", () => {
    const uncoached = page({ ...view, coach: null, ethosIndex: null });
    expect(words(uncoached)).toMatch(/^No score this time: my read of it didn’t come through\./);
    /* its stars stand where the score would */
    expect(uncoached).toMatch(/aria-label="2 of 3 stars"[^>]*><span style="width:36px">/);
    expect(uncoached).not.toContain("AI-generated");
    expect(count(uncoached, /data-row-name/g)).toBe(5);
  });
  it("one past that day’s scored recordings says that, and never that his read failed (#542)", () => {
    const capped = words(page({ ...view, day: "that day", coach: null, ethosIndex: null, capped: true }));
    expect(capped).toMatch(/^Stars only: you’d had your 3 scores that day\./);
    expect(capped).not.toMatch(/come through/);
  });
  it("one too short to score has its words and how many a score needs, and no scores, stars or claims (P3)", () => {
    const html = page({ ...short, day: "that day" });
    const text = words(html);
    expect(text).toMatch(/^12 words\. A score needs 20\./);
    expect(html).not.toMatch(/data-skills|data-band|of 3 stars|out of 100\b/);
    expect(count(html, /data-word-mark="filler"/g)).toBeGreaterThan(0);
    const few = words(page({ ...short, metrics: { ...short.metrics, substance: { wordCount: 40, distinctRatio: 0.2, repeatShare: 0.6 } } as RepMetrics }));
    expect(few).toContain("It was mostly the same few words.");
  });
  it("one with nothing in it says nothing was picked up, and asks nobody to press a word", () => {
    const html = page({ ...short, transcript: "", words: null, metrics: { ...short.metrics, fillers: [], fillerCount: 0, substance: { wordCount: 0, distinctRatio: 0, repeatShare: 0 } } as RepMetrics });
    expect(words(html)).toContain("Nothing was picked up.");
    expect(html).not.toMatch(/Press a/);
  });
});

const pieces = said({ transcript: TRANSCRIPT, words: WORDS, fillers: metrics.fillers, pauses: metrics.pauses });
const quiet: Playable = { on: false, at: () => 0, seconds: 62, play: () => {}, stop: () => {}, to: () => {}, coming: false, failed: 0, retry: () => {} } as unknown as Playable;
describe("their words", () => {
  const draw = (take: TakeAudio) => renderToStaticMarkup(createElement(Words, { words: spoken(pieces, { clips: umClips(metrics.fillers, WORDS, 62) }), take, sound: quiet, seconds: 62 }));
  const pressed = (h: string) => count(h, /role="button"/g);
  it("are each a key where there is a sound to play them, and the ums and the good pauses are marked", () => {
    const html = draw(sound);
    expect(pressed(html)).toBeGreaterThanOrEqual(WORDS.length - 2);
    expect(count(html, /data-word-mark="filler"/g)).toBe(4);
    /* the pause that came in the middle of a sentence did nothing for them, so nothing points at it */
    expect(count(html, /data-pause-moment/g)).toBe(1);
    expect(words(html).replace(/ ([,.])/g, "$1")).toContain("um,");
  });
  it("draw a filler as a mark where nothing can play it: a key that does nothing is never drawn", () => {
    const html = draw(still);
    expect(count(html, /data-word-mark="filler"/g)).toBe(4);
    expect(html).not.toMatch(/data-word-mark="filler"[^>]*role="button"|role="button"[^>]*data-word-mark="filler"/);
    /* one that may have a better one can still be asked about */
    expect(pressed(html)).toBe(count(html, /data-better=""/g));
  });
  it("have a line under three of them at the most, and his own pair is always one", () => {
    const html = renderToStaticMarkup(createElement(Words, { words: spoken(pieces, { pair: { original: "the thing about", upgrade: "what matters about" }, clips: umClips(metrics.fillers, WORDS, 62) }), take: sound, sound: quiet, seconds: 62 }));
    expect(count(html, /data-better=""/g)).toBeLessThanOrEqual(3);
    expect(html).toMatch(/data-better=""[^>]*><u>the thing about<\/u>/);
  });
  it("ask about one only when it is pressed, and never open a sheet to say that it was the right word", () => {
    /* a page that asks by itself asks the service that writes the feedback once a word, for somebody who is only looking (25 December) */
    const src = readFileSync("components/result/Words.tsx", "utf8");
    expect(src).toMatch(/if \(answer\) setOpen\(\{ better, answer, part, i \}\);\s*else if \(answer === null\) setOpen\(\(was\) => \(was\?\.i === i \? null : was\)\);/);
    expect(src).toMatch(/setAsking\(i\);\s*return void look\(i, better, alone\);/);
    /* and where nobody could say, that is said on the sheet, with a way to try again: a line under a word that did nothing was a dead thing on the page */
    expect(src).toMatch(/onRetry=\{\(\) => look\(open\.i, open\.better, open\.part\)\}/);
    expect(readFileSync("components/WordSheet.tsx", "utf8")).toMatch(/\{missed \? <ErrorLine className="mt-5 mb-2" onRetry=\{onRetry \?\? close\}>\{missed\}<\/ErrorLine> : <>/);
    expect(src.match(/answerFor\(/g)).toHaveLength(1);
    expect(src).not.toMatch(/useEffect\([^;]*ask\(/);
  });
  it("have a chip round every restart that was counted, and it says so to somebody who cannot see it", () => {
    const counted = restartsSaid(WORDS), html = renderToStaticMarkup(createElement(Words, { words: spoken(pieces, { clips: umClips(metrics.fillers, WORDS, 62), restarts: counted }), take: sound, sound: quiet, seconds: 62 }));
    expect(counted.length).toBeGreaterThan(0);
    expect(count(html, /data-word-mark="restart"/g)).toBe(counted.length);
    expect(html).toMatch(/data-restart=""[^>]*>ready<\/span><span class="sr-only">, said again<\/span>/);
  });
  it("are one stop for Tab, whatever there is of them", () => {
    expect(count(draw(sound), /tabindex="0"/g)).toBe(1);
  });
});

describe("the record it is", () => {
  const groove = grooveFor({ id: "rep-22", created_at: "2026-12-20T09:00:00Z", lesson_id: "lesson:the-landing:1", duration_s: 62, fillers: metrics.fillers, pauses: metrics.pauses } as never);
  const draw = (take: TakeAudio, o = {}) => renderToStaticMarkup(createElement(TakeRecord, { take, sound: quiet, groove, seconds: 62, ...o }));
  it("is the key that plays it, named for what it does and how long it is", () => {
    const html = draw(sound);
    expect(html).toMatch(/<button[^>]*class="tr-disc"[^>]*aria-pressed="false"[^>]*aria-label="Hear it, 1:02, 4 white marks"/);
    expect(html).toContain('data-lit=""');
  });
  it("is a picture where no sound was kept, and says so under it", () => {
    const html = draw(still);
    expect(html).not.toMatch(/<button/);
    expect(html).toContain('role="img" aria-label="Its groove, 1:02, 4 white marks"');
    expect(words(html)).toContain("No sound was kept for this one.");
    /* and says nothing about it while that is not known yet */
    expect(words(draw(still, { waits: true }))).not.toContain("No sound");
  });
  it("says so where the sound would not load, with a way to ask again", () => {
    const html = draw({ ...still, failed: true });
    expect(words(html)).toContain("The sound didn’t load. Try again");
    expect(html).toMatch(/role="status"[\s\S]*<button/);
  });
  it("one that is only out of reach never says it was not kept: its link is asked for again, and so is one whose hour is up", () => {
    const ask = () => Promise.resolve();
    for (const [take, lost] of [[still, true], [{ ...still, failed: true }, false]] as const) {
      const html = draw(take, { link: { lost, ask } });
      expect(words(html)).toContain("The sound didn’t load. Try again");
      expect(words(html)).not.toContain("No sound");
      expect(html).toContain("data-error-line");
    }
    /* and one that never had any says so, with nothing to press */
    expect(words(draw(still, { link: { lost: false, ask } }))).toContain("No sound was kept for this one.");
  });
});

describe("what he heard, drawn", () => {
  const without = { link: () => Promise.resolve("blob:x"), off: false } as unknown as Parameters<typeof Heard>[0]["without"];
  const heard = heardOf({ trait: "fillers", metrics, words: WORDS, transcript: TRANSCRIPT, scorable: true })!;
  const draw = (o: Partial<Parameters<typeof Heard>[0]> = {}) => renderToStaticMarkup(createElement(Heard, { heard, take: sound, pieces, fillers: metrics.fillers, pauses: metrics.pauses, without, go: { label: "Continue", onClick: () => {} }, ...o }));
  it("is the one thing to do, them, and the same few seconds without the um", () => {
    const html = draw();
    expect(words(html)).toMatch(/^Next time, pause where the “um” was You, at 0:0\d .*um, .* The same, without it /);
    /* the second one has a quiet where the um was, and no um */
    const second = html.slice(html.indexOf("The same, without it"));
    expect(words(second)).toContain("0.5s");
    expect(words(second)).not.toMatch(/\bum\b/);
  });
  it("has all of their words in the second one however far the cuts moved to be somewhere quiet", () => {
    const { cut } = heard.part!, second = (html: string) => words(html.slice(html.indexOf("The same, without it")));
    const wide = { from: cut!.from - 0.08, until: cut!.until + 0.08 };
    expect(second(draw({ without: { ...without, cut: wide } }))).toBe(second(draw()));
  });
  it("a piece cut out of a longer sentence says so, and a whole one does not", () => {
    expect(words(draw())).not.toContain("…");
    const part = { ...heard.part!, until: at("habits") + 0.45 };
    expect(words(draw({ heard: { ...heard, part, other: null } }))).toMatch(/So the thing about habits is…/);
  });
  it("is only them where the second one could not be made, and only the words where nothing can be played", () => {
    expect(words(draw({ without: { ...without, off: true } }))).not.toContain("The same, without it");
    const html = draw({ take: still });
    expect(words(html)).toBe("Next time, pause where the “um” was Continue");
  });
  it("shows a phrase they had saved and said, and nothing else", () => {
    const proof: Says = heardOf({ trait: "fillers", metrics, words: WORDS, transcript: TRANSCRIPT, scorable: true, proof: { better: "waiting to feel ready", said: "being ready", at: at("waiting"), end: at("waiting") + 1.4 } })!;
    const html = draw({ heard: proof });
    /* what they used to say first, struck through, and then what they said (31 Dec, #989) */
    expect(words(html)).toMatch(/^You said it “?being ready”? “?waiting to feel ready”? You, at/);
    expect(html).toContain("<s>");
    expect(words(html)).not.toMatch(/Next time|The same|AI-generated/);
  });
});

describe("what the camera saw", () => {
  const cam: DeliveryMetrics = { presenceScore: 720, gestureRate: 6.4, postureDrift: 0.12, headStability: 0.9, eyeLinePct: 82, headLift: null, neckGap: null };
  const moments = [{ t: 12, kind: "eyes-down", seconds: 3, note: "0:12, looked down for 3 seconds" }] as unknown as DeliveryMoment[];
  const draw = (o: Partial<Parameters<typeof PresenceCard>[0]> = {}) => renderToStaticMarkup(createElement(PresenceCard, { metrics: cam, moments, premium: true, videoUrl: null, onUpgrade: () => {}, ...o }));
  it("has the moments first, each a key that plays it, and the figures folded under them", () => {
    const html = draw({ take: sound });
    expect(html).toContain('aria-label="Play from 0:12, looked down for 3 seconds"');
    expect(html.indexOf("data-moment")).toBeLessThan(html.indexOf("data-row-name"));
    expect(row(html, "Presence").shut).toMatch(/^Presence 720 /);
    expect(row(draw({ previous: 680 }), "Presence").open).toBe("Out of 1000. 40 over your last video.");
    expect(row(draw({ previous: 760 }), "Presence").open).toBe("Out of 1000. Your last video was 760.");
  });
  it("has nothing to press on a moment that nothing can play, and the clip only while it is still here", () => {
    expect(draw()).not.toMatch(/data-moment|<video/);
    expect(words(draw({ videoUrl: "blob:x" }))).toContain("The clip is only here. Leave this screen and it’s gone.");
  });
  it("gives away no number to somebody without Premium, and tells nobody of Premium where nothing is for sale", () => {
    expect(draw({ premium: false })).toBe("");
  });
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
