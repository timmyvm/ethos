import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FREE_DAYS, freeFrom } from "./allowance-copy";
import { GAMES } from "./games";
import { DAILY_GRANT } from "./metering";
import { FREE_GIVES, appGives, webGives, type Given } from "./paywall-gives";
import { spineFacts } from "./paywall-v2-copy";
import { JUDGED, skillName } from "./trait-sheet";

/**
 * What Premium gives, in words, on every sheet that says it. Each line is a claim
 * about what somebody pays for: it names only what free does not have, and it is
 * drawn from the numbers the app keeps.
 */
const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);
const NOW = new Date(2026, 11, 16, 10);
const rows = (dates: Date[]) => dates.map((d) => ({ created_at: d.toISOString() }));
/** So many recordings, one a day, the last of them yesterday. */
const days = (n: number) => spineFacts(rows(Array.from({ length: n }, (_, i) => at(2026, 12, 15 - i))));
const ids = (g: Given) => [g.crate, g.rest].map((list) => list.map((x) => x.id));
const flat = (g: Given) => [...g.crate, ...g.rest];
const log = (g: Given) => flat(g).find((x) => x.id === "log")!;

describe("the web's lines", () => {
  it("are four that stand in the crate and what did not fit in it, and each second line finishes the first", () => {
    expect(webGives(true)).toEqual({
      crate: [
        { id: "scored", name: "Every recording scored", more: "The free plan scores 3 a\u00a0day" },
        { id: "games", name: "Every game, every day", more: "Speed rush, Interview, and more Hostile\u00a0Q&A" },
        { id: "log", name: "Your whole Log", more: "Every recording, back to day\u00a01" },
        { id: "skills", name: "Four more skills", more: "How clear, believable, gripping and steady you\u00a0are" },
      ],
      rest: [
        { id: "boss", name: "The weekly boss, any day", more: "You pick the topic" },
        { id: "video", name: "What the camera saw", more: "You on video, to the second" },
      ],
    });
  });
  it("leave video out where this device cannot record it", () => {
    expect(ids(webGives(false))).toEqual([["scored", "games", "log", "skills"], ["boss"]]);
  });
  it("say first what somebody pressed to get here, and nothing twice", () => {
    expect(ids(webGives(true, "skills"))).toEqual([["skills", "scored", "games", "log"], ["boss", "video"]]);
    expect(ids(webGives(true, "boss"))).toEqual([["boss", "scored", "games", "log"], ["skills", "video"]]);
    expect(ids(webGives(true, "scored"))).toEqual(ids(webGives(true)));
    /* asked for by a door this device has nothing behind */
    expect(ids(webGives(false, "video"))).toEqual(ids(webGives(false)));
  });
  it("say what each of the four skills is, for somebody who has never met their names: those are on You, where they are kept", () => {
    const { name, more } = flat(webGives(true)).find((g) => g.id === "skills")!;
    const plain: Record<(typeof JUDGED)[number], RegExp> = { structure: /\bclear\b/, credibility: /\bbelievable\b/, engagement: /\bgripping\b/, confidence: /\bsteady\b/ };
    for (const k of JUDGED) expect(more, k).toMatch(plain[k]);
    expect(more).not.toMatch(new RegExp(JUDGED.map((k) => skillName(k)).join("|"), "i"));
    expect(readFileSync("components/you/Five.tsx", "utf8")).toContain(`>${name}<`);
  });
  it("say of video what its own section is headed", () => {
    const head = /What the camera saw/;
    expect(flat(webGives(true)).find((g) => g.id === "video")!.name).toMatch(head);
    expect(readFileSync("components/PresenceCard.tsx", "utf8")).toMatch(head);
  });
  it("say what free gives from the numbers the app keeps, and never as less than it is", () => {
    expect(FREE_GIVES.replaceAll("\u00a0", " ")).toBe(`Free: ${DAILY_GRANT} scores a day, ${FREE_DAYS} days of your Log`);
    expect(webGives(true).crate[0].more).toContain(`${DAILY_GRANT} a`);
    expect(FREE_GIVES).not.toMatch(/only|just/i);
  });
});

describe("the app's lines", () => {
  it("are the web's without the camera's, in the same words, whichever sheet somebody met first", () => {
    expect(appGives(null, NOW)).toEqual(webGives(false));
    expect(ids(appGives(null, NOW, "skills"))).toEqual(ids(webGives(false, "skills")));
  });
  it("do not say again what the sheet is called: the boss stands in the crate for it", () => {
    expect(ids(appGives(null, NOW, undefined, "scored"))).toEqual([["games", "log", "skills", "boss"], []]);
  });
  it("say how many recordings the whole Log holds from ten on, once the free one hides some of them", () => {
    expect(log(appGives(days(10), NOW)).count).toBe("10 recordings");
    expect(log(appGives(days(82), NOW)).count).toBe("82 recordings");
    for (const spine of [days(9), days(2), days(1), spineFacts([]), null]) expect(log(appGives(spine, NOW)).count).toBeUndefined();
    /* ten in the free Log's own days are theirs already */
    expect(log(appGives(spineFacts(rows(Array.from({ length: 12 }, () => at(2026, 12, 15)))), NOW)).count).toBeUndefined();
  });
  it("cut where the Log cuts: at the midnight seven days back, so no day is half open", () => {
    const edge = freeFrom(NOW).getTime();
    expect(new Date(edge).getHours()).toBe(0);
    expect(Math.round((NOW.getTime() - edge) / 86_400_000 - 0.5)).toBe(FREE_DAYS);
    const since = (ms: number) => spineFacts(rows([new Date(ms), ...Array.from({ length: 11 }, () => at(2026, 12, 15))]));
    expect(log(appGives(since(edge + 60_000), NOW)).count).toBeUndefined();
    expect(log(appGives(since(edge - 60_000), NOW)).count).toBe("12 recordings");
  });
});

describe("every line", () => {
  const all = [webGives(true), appGives(null, NOW), appGives(days(366), NOW)].flatMap(flat);
  it("names the games Premium opens by their own names, and Hostile Q&A only as more of it: it is free (#478), and never unlimited", () => {
    for (const list of [webGives(true), appGives(null, NOW)].map(flat)) {
      const games = list.find((g) => g.id === "games")!;
      for (const g of GAMES.filter((x) => x.premium)) expect(games.more).toContain(g.name);
      expect(`${games.name} ${games.more}`.replaceAll("\u00a0", " ").match(/\S+ Hostile Q&A/g)).toEqual(["more Hostile Q&A"]);
    }
  });
  it("never sells what is free: Say it better, or a word they kept", () => {
    for (const g of all) expect(`${g.name} ${g.more}`).not.toMatch(/word|Say it better|kept|unlimited/i);
  });
  it("is what the boss page gives: a topic of their own, and no week's limit", () => {
    const boss = readFileSync("app/boss/page.tsx", "utf8");
    expect(boss).toMatch(/takenThisWeek && premium === false/);
  });
  it("is a name and what it means: no full stop, no trial, no shouting, and no second name for a score", () => {
    for (const g of all) {
      for (const s of [g.name, g.more]) {
        expect(s).not.toMatch(/[.!]$|trial|\u2014|\bnumbers?\b/);
        expect(s[0]).toBe(s[0].toUpperCase());
      }
      expect(g.name.split(/\s+/).length, g.name).toBeLessThanOrEqual(5);
      expect(g.more.split(/\s+/).length, g.more).toBeLessThanOrEqual(8);
    }
  });
});
