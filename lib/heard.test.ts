import { describe, expect, it } from "vitest";
import type { TraitId } from "@/content/traits";
import type { CueAnswer, CueKind, CueStep } from "./carried-cue";
import { answerFact, heardOf, leansOn, youAt, type Heard, type HeardPart } from "./heard";
import { computeMetrics, type Pause, type RepMetrics, type Word } from "./metrics";
import { transcriptPieces, type TranscriptUnit } from "./transcript-words";

/** Somebody saying it: a third of a second a word and a breath between, a second after a full stop (or `stop`, for somebody who goes straight through them), and "(1.4)" where they said nothing for so long. */
function talk(transcript: string, stop = 1.3): { words: Word[]; transcript: string; metrics: RepMetrics; seconds: number } {
  const words: Word[] = [];
  let t = 0.5;
  for (const raw of transcript.split(" ")) {
    const quiet = raw.match(/^\(([\d.]+)\)$/);
    if (quiet) { t += Number(quiet[1]); continue; }
    words.push({ word: raw, start: t, end: t + 0.3 });
    t += /[.?!]$/.test(raw) ? stop : 0.38;
  }
  const seconds = Math.ceil(t) + 1;
  return { words, transcript: transcript.replace(/ \([\d.]+\)/g, ""), metrics: computeMetrics(words, seconds), seconds };
}
type Said = ReturnType<typeof talk>;
const hears = (of: Said, trait: TraitId = "fillers", more: Partial<Parameters<typeof heardOf>[0]> = {}): Heard | null => heardOf({ trait, scorable: true, ...of, ...more });
/** as it is read: a space that holds two words together is a space */
const plain = (s: string | null | undefined) => (s ?? "").replace(/\u00a0/g, " ");
const inside = (part: HeardPart, words: readonly Word[]) => words.filter((w) => w.start >= part.from - 0.01 && w.end <= part.until + 0.01).map((w) => w.word).join(" ");

const HABITS = "So the thing about habits is, um, they compound. You do not notice it in a week. You notice it in a year. Most people stop in the second week. The ones who keep going never talk about it.";

describe("what he heard is the one thing to do, over them not doing it", () => {
  const said = talk(HABITS), h = hears(said)!;
  it("says what to do, in the words tomorrow’s recorder will use", () => {
    expect(h).toMatchObject({ kind: "next", title: "Next time, pause where the “um” was", other: "The same, without it" });
  });
  it("plays the sentence it was in, whole, and the same one with the um cut out of it", () => {
    expect(inside(h.part!, said.words)).toBe("So the thing about habits is, um, they compound.");
    const um = said.words.find((w) => w.word === "um,")!;
    expect(h.part).toMatchObject({ at: um.start, cut: { from: um.start, until: um.end } });
    expect(youAt(h.part!)).toBe("You, at 0:02");
  });
  it("picks one that stands alone, because another in the same few seconds would still be there", () => {
    const two = talk("It is, um, a plan and, um, a good one. We begin in May and finish it by June. The best part of it is, um, the garden.");
    expect(inside(hears(two)!.part!, two.words)).toContain("The best part of it is, um, the garden.");
  });
  it("never cuts one the word list gave no time to, because then nothing would be gone: the other one, or only them", () => {
    const flat = (of: Said, which: (i: number) => boolean) => { let n = 0; return { ...of, words: of.words.map((w) => (w.word === "um," && which(n++) ? { ...w, end: w.start } : w)) }; };
    const two = talk("The plan is, um, a good one and we begin in May. The best part of it is, um, the garden behind the house.");
    const [one, other] = two.words.filter((w) => w.word === "um,");
    expect(hears(two)!.part!.at).toBe(one.start);
    expect(hears(flat(two, (i) => i === 0))!.part).toMatchObject({ at: other.start, cut: { from: other.start, until: other.end } });
    expect(hears(flat(two, () => true))).toMatchObject({ title: "Next time, pause where the “um” was", other: null, part: { at: one.start, cut: null } });
  });
  it("of a sentence nobody could sit through plays only what is round it, and never from the middle of a word", () => {
    const long = talk(`${"we went on and on about the river and the road ".repeat(4)}and then, um, we sat down ${"and talked about the river and the road ".repeat(4)}for once.`);
    const { part } = hears(long)!;
    expect(part!.until - part!.from).toBeLessThanOrEqual(7.2);
    expect(part!.until - part!.from).toBeGreaterThanOrEqual(2.4);
    for (const w of long.words) for (const edge of [part!.from, part!.until]) expect(edge > w.start + 0.001 && edge < w.end - 0.001, `${edge} is in “${w.word}”`).toBe(false);
  });
  it("where the few seconds are not to be cut plays them once, and calls nothing the same without it", () => {
    const quick = talk("We begin now (0.1) and end soon. It is a good plan and everybody in the room said so.");
    const h = heardOf({ trait: "pace", scorable: true, ...quick, metrics: { ...quick.metrics, wpm: 194 } })!;
    expect(h).toMatchObject({ kind: "next", title: "Next time, pause at every full stop", other: null });
    expect(h.part!.cut).toBeNull();
  });
  it("a sentence started twice is played as it was, and then said once", () => {
    const twice = talk("I went to I went to the market on Sunday with my brother. It rained all day. We bought four oranges and a lamp that never worked.");
    const h = hears(twice, "repairs")!;
    expect(h).toMatchObject({ kind: "next", title: "Next time, pause and finish the sentence", other: "The same, said once" });
    const left = twice.words.filter((w) => w.start < h.part!.cut!.from - 0.01 || w.start >= h.part!.cut!.until - 0.01).map((w) => w.word).join(" ");
    expect(left).toMatch(/^I went to the market/);
  });
  it("a word that was meant twice is not a stumble, whatever the count makes of it: said once it says something else", () => {
    const strong = { pause: 95, fillers: 100, repairs: 20, pace: 96, range: 90 };
    const meant = talk("Do not write what you did. If you want to start, start tonight. Then close it and go to bed.");
    expect(meant.metrics.repairCount).toBeGreaterThan(0);
    expect(hears(meant, "repairs", { tier1: strong })?.title ?? "").not.toMatch(/finish the sentence/);
    expect(hears(talk("Do not write what you did. If you want to start then the, the best of it is tonight. Then close it and go to bed."), "repairs", { tier1: strong })?.other).toBe("The same, said once");
  });
  it("says the thing and plays nothing where the words have no seconds, and never “not one” when there was one", () => {
    expect(heardOf({ trait: "fillers", scorable: true, metrics: said.metrics, transcript: said.transcript, words: null })).toMatchObject({ kind: "next", title: "Next time, pause where the “um” was", part: null, other: null });
    /* counted, and nobody kept which */
    const only = { ...computeMetrics([], 62), durationS: 62, wpm: 145, fillerCount: 5, fillers: [], pauses: [{ t: 9, len: 1, kind: "pre", verdict: "landing" }] as unknown as Pause[] };
    expect(heardOf({ trait: "fillers", scorable: true, metrics: only, transcript: "", words: null })).toBeNull();
  });
});

describe("the cue they carry", () => {
  const step = (kind: CueKind, word: string | null): CueStep => ({ cue: { kind, word, last: 3 } as CueStep["cue"], answer: null } as CueStep);
  it("is the one he says, whatever this one was for", () => {
    expect(hears(talk(HABITS), "pause", { cue: step("filler", "um") })!.title).toBe("Next time, pause where the “um” was");
  });
  it("where this one has none of it, he plays what this one does have: never a title over nothing", () => {
    const h = hears(talk(HABITS), "fillers", { cue: step("filler", "like") })!;
    expect(h.title).toBe("Next time, pause where the “um” was");
    expect(h.part).not.toBeNull();
  });
  it("five in a row under their usual, what did move stands under it", () => {
    expect(hears(talk(HABITS), "fillers", { plateau: { sentence: "Your ums went from 9 to 4 in the same five.", cue: null } })!.under).toBe("Your ums went from 9 to 4 in the same five.");
  });
});

describe("a lesson", () => {
  const SAID = "The part of the city I love most is (1.6) the market on a Saturday. You can get breakfast there for three dollars, um, and nobody minds. I go every single week with my brother.";
  const carried: CueStep = { answer: null, cue: { kind: "filler", word: "um", from: 3, last: 3, givenOn: "2026-12-01", answeredOn: null, tries: 0, line: null }, fresh: false, next: null };
  it("has what it was about said about it, whatever they were carrying", () => {
    expect(plain(hears(talk(SAID), "pause", { cue: carried })?.title)).toBe("Next time, pause where the “um” was");
    expect(plain(hears(talk(SAID), "pause", { cue: carried, lesson: "the-landing", tier1: { pause: 40, fillers: 60, repairs: 100, pace: 90, range: 80 } })?.title)).toBe("Next time, save the pause for the full stop");
  });
  it("and where that went well, it is what they carry", () => {
    expect(plain(hears(talk(SAID), "pause", { cue: carried, lesson: "the-landing", tier1: { pause: 90, fillers: 60, repairs: 100, pace: 90, range: 80 } })?.title)).toBe("Next time, pause where the “um” was");
  });
});

/* Two judges were told to pause between sentences over a sentence they had paused after (25 Dec). */
describe("every advice can be heard twice, as it was and as it could have been", () => {
  const zone = { pause: 60, fillers: 60, repairs: 100, pace: 60, range: 80 };
  const held = (kind: CueKind, over: Partial<CueStep["cue"] & object> = {}): CueStep => ({ answer: null, cue: { kind, word: null, from: 2, last: 2, givenOn: "2026-12-01", answeredOn: null, tries: 0, line: null, ...over }, fresh: false, next: null });
  const RUN_ON = "The part of the city I love most is the market on a Saturday. You can get breakfast there for three dollars and nobody minds at all. I go every single week with my brother.";
  it("a pause in the middle of a sentence, and the same in one go", () => {
    const h = hears(talk("The part of the city I love most is (1.6) the market on a Saturday. I go every single week with my brother."), "pause", { cue: held("searching"), tier1: zone })!;
    expect(plain(h.title)).toBe("Next time, save the pause for the full stop");
    expect(h.other).toBe("The same, in one go");
    /* the quiet itself is what goes, and never a piece of a word */
    expect(h.part!.cut!.until - h.part!.cut!.from).toBeGreaterThan(1.4);
    expect(h.part!.quiet).toBeLessThan(0.2);
  });
  it("a pause after a very short sentence is not one in the middle of one", () => {
    const pauses = [{ t: 3, len: 1.3, kind: "pre", verdict: "hesitation" }] as unknown as Pause[], t = talk(RUN_ON);
    const h = hears({ ...t, metrics: { ...t.metrics, pauses } }, "pause", { cue: held("searching"), tier1: zone })!;
    expect(plain(h.title)).not.toBe("Next time, save the pause for the full stop");
  });
  it("a full stop nobody stopped at, and the same with a pause", () => {
    const h = hears(talk(RUN_ON, 0.45), "pause", { cue: held("unheld", { from: 0, last: 0 }), tier1: zone })!;
    expect(plain(h.title)).toBe("Next time, pause once after a full sentence");
    expect(h.other).toBe("The same, with a pause");
    expect(h.part!.quiet).toBe(0.9);
    expect(h.part!.cut!.until - h.part!.cut!.from).toBeLessThan(0.8);
  });
  it("and never one they did stop at", () => {
    const t = talk("The part of the city I love most is the market on a Saturday. (1.2) You can get breakfast there for three dollars and nobody minds at all. (1.4) I go every single week with my brother.");
    const pauses = t.metrics.pauses.map((p) => ({ ...p, verdict: "landing" })) as unknown as Pause[];
    expect(hears({ ...t, metrics: { ...t.metrics, pauses } }, "pause", { cue: held("unheld", { from: 0, last: 0 }), tier1: { ...zone, pause: 95 } })?.title ?? "").not.toMatch(/pause once/);
  });
  it("too fast, and the same with a pause at the stop", () => {
    const t = talk(RUN_ON, 0.45), h = hears({ ...t, metrics: { ...t.metrics, wpm: 190 } }, "pace", { cue: held("fast", { from: 190, last: 190 }), tier1: zone })!;
    expect(plain(h.title)).toBe("Next time, pause at every full stop");
    expect(h).toMatchObject({ other: "The same, with a pause", part: { quiet: 0.9 } });
  });
});

/* "Not one um. I listened hard." on the score, and a whole screen and a whole press to say it again (three judges, 25 Dec). */
describe("where there is nothing to do about it", () => {
  const clean = talk("The river is lower this year. Farmers noticed it first. A dry spring did most of that, and the rest was us. We can fix the part that was us.");
  const pauses = [{ t: 4.2, len: 1.1, kind: "pre", verdict: "landing" }, { t: 9, len: 1.6, kind: "pre", verdict: "landing" }, { t: 14, len: 1.2, kind: "pre", verdict: "landing" }] as unknown as Pause[];
  it("there is no such screen, whatever the recording was for", () => {
    const well = { ...clean, metrics: { ...clean.metrics, pauses, wpm: 146, fillerCount: 0, fillers: [], repairCount: 0 } };
    for (const trait of ["fillers", "pause", "repairs", "pace", "range"] as const) expect(hears(well, trait, { cue: null, tier1: { pause: 95, fillers: 100, repairs: 100, pace: 96, range: 90 } }), trait).toBeNull();
  });
  it("and somebody with no ums still hears of the next thing there is to mend", () => {
    const quick = { ...clean, metrics: { ...clean.metrics, pauses, wpm: 196, fillerCount: 0, fillers: [], repairCount: 0 } };
    expect(hears(quick, "fillers", { cue: null, tier1: { pause: 95, fillers: 100, repairs: 100, pace: 20, range: 90 } })?.kind).toBe("next");
  });
});

/* It is all that stands beside it in a chat, so it says what the two of them are (the designer and the 17 year old would both send exactly this). */
describe("the two of them as one file", () => {
  it("is called what a friend would call it, and is only there where there are two", () => {
    expect(hears(talk(HABITS))!.file).toBe("Me with the um, then without it");
    expect(hears(talk("I went to I went to the market on Sunday with my brother. It rained all day. We bought four oranges and a lamp that never worked."), "repairs")!.file).toBe("Me saying it twice, then once");
    const none = talk(HABITS);
    expect(heardOf({ trait: "fillers", scorable: true, metrics: none.metrics, transcript: none.transcript, words: null })!.file).toBeNull();
  });
  it("has nothing in its name that a phone will not have in one", () => {
    for (const name of ["Me with the um, then without it", "Me saying it twice, then once"]) expect(name).toMatch(/^[\w ,]+$/);
  });
});

describe("the lesson about the word they lean on", () => {
  const of = (transcript: string) => { const s = talk(transcript); return hears(s, "range", { lesson: "the-crutch" })!; };
  it("is the word and how often, with one of them to hear and the same without it", () => {
    const h = of("So basically we moved. It was basically a week of boxes. Then it rained, and basically nobody slept. We are basically fine now, and the house is warm.");
    expect(plain(h.title)).toBe("basically, 4 times");
    expect(h).toMatchObject({ kind: "word", other: "The same, without it" });
  });
  it("and where no word stood out, says so with the most there was of one", () => {
    expect(plain(of("The river is low this year. Farmers saw it first, near the river mouth. A dry spring did most of that.").title)).toBe("No word stood out. The most you said was river, 2 times.");
  });
  it("leaves out the ums and the words that hold a sentence together", () => {
    const top = (s: string) => { const t = talk(s); return leansOn(transcriptPieces(t.transcript, t.words, t.metrics.fillers).filter((u): u is TranscriptUnit => u.kind === "word")); };
    expect(top("um the um and the um and the lamp and the lamp")).toMatchObject({ word: "lamp", n: 2, filler: false });
  });
});

describe("a phrase they had saved, said", () => {
  it("is the whole of the screen, and is played where they said it", () => {
    const said = talk("I think that we should wait. The numbers point to spring. After that it is easy, and nobody will thank us for hurrying it.");
    const at = said.words.findIndex((w) => w.word === "point");
    const h = hears(said, "fillers", { proof: { better: "the numbers point to", said: "I feel like maybe", at: said.words[at - 2].start, end: said.words[at + 1].end } })!;
    expect(h).toMatchObject({ kind: "said", title: "You said it", better: "the numbers point to", struck: "I feel like maybe", other: null });
    expect(inside(h.part!, said.words)).toContain("The numbers point to spring.");
    /* also after a game, where he has nothing else to add */
    expect(hears(said, "fillers", { round: true, proof: { better: "x", said: null, at: 1, end: 2 } })?.kind).toBe("said");
  });
});

it("is not there after a round, which was a screen of its own, nor for one too short to score", () => {
  expect(hears(talk(HABITS), "fillers", { round: true })).toBeNull();
  expect(hears(talk(HABITS), "fillers", { scorable: false })).toBeNull();
});

/* Four ums were told five times on the way home. How many there were is the score's to say. */
it("never says again how many there were, and never tells anybody off", () => {
  const sets = [HABITS, `Um, um, so um, ${HABITS}`, `Like, ${HABITS} It is, like, a lot, and, like, I know.`];
  for (const s of sets) for (const trait of ["fillers", "pause", "repairs", "pace", "range"] as const) {
    const h = hears(talk(s), trait)!;
    if (h.kind !== "well") expect(h.title, h.title).not.toMatch(/\d/);
    expect(`${h.title} ${h.other}`).not.toMatch(/!|—|\b(reps?|drills?|workout|training|gym|bad|poor|fail(ed)?|wrong)\b/i);
  }
});

describe("yesterday’s cue, answered", () => {
  const a = (kind: CueKind, now: number, before: number, word: string | null = null) => { const f = answerFact({ kind, word, now, before, held: now < before } as CueAnswer); return `${f.value} ${f.label}, ${f.means}`; };
  it("is the count of the one thing they were asked to change, against the last one", () => {
    expect(a("filler", 4, 9, "like")).toBe("4 “like”, down from 9");
    expect(a("filler", 11, 9, "like")).toBe("11 “like”, up from 9");
    expect(a("filler", 9, 9, "like")).toBe("9 “like”, the same as last time");
    expect(a("searching", 1, 3)).toBe("1 pause mid-sentence, down from 3");
    expect(a("filled", 2, 3)).toBe("2 pauses with an um, down from 3");
    expect(a("unheld", 2, 0)).toBe("2 pauses after a sentence, up from none");
    expect(a("restarts", 2, 5)).toBe("2 sentences started twice, down from 5");
    expect(a("fast", 152, 178)).toBe("152 words a minute, down from 178");
  });
});
