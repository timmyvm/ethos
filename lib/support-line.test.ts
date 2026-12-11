import { describe, expect, it } from "vitest";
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
