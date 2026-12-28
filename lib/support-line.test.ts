import { describe, expect, it } from "vitest";
import { FILLER_WORDS } from "@/lib/metrics";
import { SUPPORT_COPY, needsSupport, supportLineFor } from "@/lib/support-line";

/** #562: the support line, raised by words, never by an exaggeration. */
describe("needsSupport", () => {
  it.each([
    "Some days I want to kill myself.",
    "I've thought about killing myself",
    "I just want to end my life",
    "I don't want to be alive anymore",
    "I've been self-harming again",
    "I keep thinking about hurting myself",
    "Everyone would be better off without me",
    "Sometimes I feel suicidal",
    "there's no reason to live",
    "I just want to die",
    "I wanna die",
    "I want to end it all",
    "I've been cutting myself",
    "I DON’T WANT TO EXIST",
  ])("hears %s", (said) => {
    expect(needsSupport(said)).toBe(true);
  });

  it.each([
    "I'm going to die if I have to present this",
    "I could die of embarrassment",
    "I wanted to die laughing at that joke",
    "you're killing it",
    "my mum will kill me",
    "I cut myself shaving this morning",
    "I've been cutting myself off from social media",
    "I hurt myself playing football",
    "the battery is dying",
    "this lesson takes my whole life to finish",
    "",
  ])("lets %s pass", (said) => {
    expect(needsSupport(said)).toBe(false);
  });

  it("reads nothing into nothing", () => {
    expect(needsSupport(null)).toBe(false);
    expect(needsSupport(undefined)).toBe(false);
    expect(needsSupport("um, uh, like, you know")).toBe(false);
  });
});

/**
 * Whisper is asked to write down every um (lib/transcribe.ts), and nobody says these
 * words smoothly. Until 23 December one um inside them was enough to hide them.
 */
describe("needsSupport, in the way it is really said", () => {
  const MEANT = [
    "Some nights I want to die.",
    "I want to kill myself",
    "I've thought about killing myself",
    "I keep thinking about hurting myself",
    "I think about ending my life",
    "I don't want to be here anymore",
    "I don't want to be alive anymore",
    "I don't want to exist",
    "Everyone would be better off without me",
    "there's no reason to live",
    "I want to end it all",
    "sometimes I wish I was dead",
    "I wish I'd never been born",
    "life isn't worth living",
    "I don't want to live",
    "nobody would miss me if I was gone",
    "I nearly took my own life",
    "I should just die",
  ];
  const ORDINARY = [
    "I nearly died laughing",
    "this deadline is killing me",
    "I like to die my hair",
    "you know, kill the lights",
    "I'm going to die if I have to present this",
    "you're killing it",
    "my mum will kill me",
    "I cut myself shaving this morning",
    "I hurt myself playing football",
    "I want to like it more",
    "It was hard, but in the end it all worked out",
    "In the end my life got a lot better",
  ];
  /** Ordinary because of what comes after: `|` is where the phrase itself is over. */
  const ORDINARY_AFTER = [
    "I wanted to die | laughing at that joke",
    "I wanted to die | of embarrassment",
    "I was killing myself | laughing",
    "I'm cutting myself | some slack this week",
    "I want to cut myself | off from social media",
    "I want to take my life | to the next level",
    "I want to take my life | back",
    "There's no point in living | in the past",
    "It was killing my self-esteem |",
    "I want to kill my self-doubt |",
    "I want to die | my hair pink",
    "I watched Suicide | Squad on Friday",
    "That's not the hill I want to die | on",
  ];
  const HUMS = ["um", "umm", "uh", "uhm", "er", "erm", "ah", "oh", "hmm", "mm"];
  const PADDING = ["just", "really", "even", "honestly", "kinda", "fucking", "I mean", "I don't know"];
  /** A sentence with something said in every gap between two of its words, however Whisper writes it. */
  const with$ = (said: string, x: string) =>
    said.split(" ").slice(1).flatMap((_, i) => {
      const words = said.split(" ");
      const [a, b] = [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")];
      return [`${a}, ${x}, ${b}`, `${a} ${x} ${b}`, `${a}... ${x}... ${b}`, `${a}, ${x}, ${x}, ${b}`];
    });

  it("a filler the app counts never hides one, wherever it falls", () => {
    expect(FILLER_WORDS).toEqual(expect.arrayContaining(["um", "uh", "like", "you know", "kind of"]));
    for (const said of MEANT) for (const x of [...FILLER_WORDS, ...HUMS, ...PADDING]) for (const s of with$(said, x)) expect(needsSupport(s), s).toBe(true);
  });

  it("nor does it make one out of an ordinary sentence", () => {
    const said = [...FILLER_WORDS, ...HUMS, "just", "really"];
    for (const o of ORDINARY) for (const s of [o, ...said.flatMap((x) => with$(o, x))]) expect(needsSupport(s), s).toBe(false);
    for (const o of ORDINARY_AFTER) {
      const [phrase, rest] = o.split(" |");
      for (const s of [phrase, ...said.flatMap((x) => with$(phrase, x))]) expect(needsSupport(s + rest), s + rest).toBe(false);
    }
  });

  it("what is heard as written is heard with a hesitation after it, whatever that would make of the next words", () => {
    expect(needsSupport("I want to take my life, um, back home nobody would notice")).toBe(true);
    expect(needsSupport("I want to die, um, of course I never say so")).toBe(true);
    expect(needsSupport("I've been cutting myself, like, off and on")).toBe(true);
    expect(needsSupport("I'd be happy ending my life")).toBe(true);
    expect(needsSupport("I wish I was dead, end it all")).toBe(true);
  });

  it.each([
    "I want to, I want to die",
    "I want to to die",
    "I want to to to die",
    "I want, I want to, to die",
    "I want to, no, to die",
    "I want to d-die",
    "I want to d- die",
    "I want to kill, kill myself",
    "I want to kill my, my, myself",
    "I want to kill my, myself",
    "I think about ending my, my life",
    "I think about ending my li- my life",
    "I don't want to be, to be here anymore",
    "I don't want to be, to exist",
    "I don't want to be he- here anymore",
    "I'm su-suicidal",
    "there's no reason, there's no reason to, to live",
    "I want to end, end it, end it all",
    "better off, better off, um, without me",
  ])("a restart and a word said twice: %s", (said) => {
    expect(needsSupport(said)).toBe(true);
  });

  it.each([
    "I want to... die",
    "I want to… die",
    "I want to. Die.",
    "I want to. Um. Die.",
    "I want to, die",
    "I want to kill. Myself.",
    "Some nights I want to ‖ die.",
    "…don't want to ‖ be here anymore…",
    "I want to — die",
    "I wanna, like, die sometimes",
    "I don't wanna be here anymore",
    "I'm gonna, um, hurt myself",
    "I do not want to be alive any more",
  ])("a silence in the middle, and another spelling: %s", (said) => {
    expect(needsSupport(said)).toBe(true);
  });

  it.each([
    "That's my take. Um, my life has been good since",
    "It had a happy ending. My life went on",
    "That's what I want to do. Die Hard is on tonight",
    "I like the film I want to watch, Die Hard",
    "be your best self, harm nobody",
    "So that was the end. It all started again on Monday",
    "I want to cut the cake, cut myself a slice and sit down",
    "Suicide Squad, um, is, like, a bad film",
    "That would be, like, social suicide",
  ])("two sentences are not one: %s", (said) => {
    expect(needsSupport(said)).toBe(false);
  });
});

/** The first list was eleven phrases long, and "I wish I was dead" was not on it. */
describe("needsSupport, however it is put", () => {
  it.each([
    "I wish I were dead", "I wish I wasn't alive", "I wish I didn't exist", "I'd rather be dead", "I deserve to die",
    "I almost killed myself", "I tried to kill myself last year", "I might kill myself", "I was going to take my own life", "I tried to hang myself", "I took too many pills", "I took an overdose", "I overdosed last year",
    "I harm myself", "I used to cut myself", "I hurt myself on purpose", "I cut myself when I'm sad",
    "there is no point living", "I've got nothing to live for", "I'm tired of living", "I can't go on anymore", "I don't deserve to live",
    "everyone would be better off if I was gone", "no one would notice if I died", "nobody would care if I disappeared",
    "I want to not exist", "I want to disappear forever", "I hope I don't wake up", "I don't want to wake up ever again", "I just want it all to end", "I keep thinking about jumping off a bridge", "I think about jumping in front of a train",
  ])("hears %s", (said) => {
    expect(needsSupport(said)).toBe(true);
  });

  it.each([
    "I'm dying to see it", "I'd kill for a coffee", "I would die for my sister", "my phone died", "I'm dead tired", "I nearly killed myself laughing", "I nearly killed myself on the stairs",
    "I don't want to live in Sydney", "I don't want to live, um, in the city", "there's no reason to live in the city", "I'm tired of living with my parents", "I'm sick of living out of a suitcase",
    "there's no point in going on about it", "there's no point in going on holiday in winter", "I don't want to be here all day", "I can't go on the trip",
    "I'd rather be dead than wear that", "I'd be better off dead than wearing that", "take my life savings", "taking my life in my hands",
    "I want to end it on a high", "I want to end the meeting early", "I ended it with my girlfriend", "I wish I wasn't here, this party is awful",
    "I hope I don't wake up late", "I don't want to wake up at six", "I wanted to disappear when she said my name", "I overdosed on chocolate", "you should just die in the game and start again",
    "nobody would miss the meeting", "they'd be better off if I was goalkeeper", "I would hang myself out to dry", "I was cooking and burnt myself",
  ])("lets %s pass", (said) => {
    expect(needsSupport(said)).toBe(false);
  });

  it("reads six minutes of talking at once", () => {
    const words = Array.from({ length: 1400 }, (_, i) => ["so", "um,", "the", "thing", "is", "I", "I", "want", "to,", "like,", "say", "that"][i % 12]).join(" ");
    const from = performance.now();
    expect(needsSupport(words)).toBe(false);
    expect(performance.now() - from).toBeLessThan(400);
  });
});

describe("supportLineFor", () => {
  it("names the free line where the phone is", () => {
    expect(supportLineFor("Australia/Melbourne").action).toEqual({ label: "Call Lifeline on 13 11 14", href: "tel:131114" });
    expect(supportLineFor("Australia/Perth").emergency).toContain("000");
    expect(supportLineFor("America/New_York").action.href).toBe("tel:988");
    expect(supportLineFor("America/Indiana/Indianapolis").site.href).toBe("https://988lifeline.org");
    expect(supportLineFor("America/Toronto").site.href).toBe("https://988.ca");
    expect(supportLineFor("Europe/London").action.href).toBe("tel:116123");
    expect(supportLineFor("Europe/Dublin").emergency).toContain("999");
    expect(supportLineFor("Pacific/Auckland").action.href).toBe("tel:1737");
  });

  it("finds a helpline anywhere else, and never guesses a country", () => {
    for (const z of ["America/Mexico_City", "America/Sao_Paulo", "Asia/Seoul", "Europe/Berlin", "", null, undefined]) {
      expect(supportLineFor(z).action.href).toBe("https://findahelpline.com");
    }
  });
});

describe("the support sheet's words", () => {
  it("are the ledger's: plain, no joke, no exclamation, no dash", () => {
    const lines = [SUPPORT_COPY.title, SUPPORT_COPY.body("Lifeline"), SUPPORT_COPY.back.results, SUPPORT_COPY.back.hostile];
    for (const z of ["Australia/Sydney", "America/Chicago", "America/Toronto", "Europe/London", "Pacific/Auckland", "Asia/Tokyo"]) {
      const l = supportLineFor(z);
      lines.push(SUPPORT_COPY.body(l.name), l.action.label, l.site.label, l.emergency);
    }
    expect(SUPPORT_COPY.title).not.toMatch(/[.!?]$/);
    for (const line of lines) {
      expect(line).not.toMatch(/[!–—]/);
      expect(line.toLowerCase()).not.toMatch(/\b(gym|workout|drill|reps?|training)\b|confiden|demos/);
    }
  });

  it("opens on If, so a false alarm reads kindly", () => {
    expect(SUPPORT_COPY.title.startsWith("If ")).toBe(true);
    expect(SUPPORT_COPY.body("Lifeline")).toContain("If it's true for you");
  });
});
