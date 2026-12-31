import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crossOff, crossTo, isComing, isCrossing, leaveAt, partners, poseWas, sameLines, within, wordsIn, type Box } from "@/components/press/carry";

/*
 * Today, the recorder and the record are the same few things in other places
 * (components/press/carry.ts). What a browser does with that, frame by frame, is
 * scripts/check-carry.mjs. This is the arithmetic of it, and who may begin one.
 */
const read = (f: string) => readFileSync(path.join(__dirname, "..", f), "utf8");
const at = (left: number, top: number, width: number, height = 24): Box => ({ left, top, width, height });

describe("the words of the topic, on their way between two sizes", () => {
  it("go one by one as a line can break after them: a hyphen too", () => {
    expect(wordsIn("A time you were wrong").map((w) => w.word)).toEqual(["A", "time", "you", "were", "wrong"]);
    expect(wordsIn("Pitch a four-day week").map((w) => w.word)).toEqual(["Pitch", "a", "four-", "day", "week"]);
    expect(wordsIn("A half-open door, left as it-is").map(({ word, at }) => word.length + at)).toEqual([1, 7, 11, 17, 22, 25, 29, 31]);
    /* and every one of them is where it says it is */
    const said = "Explain your morning routine, step by step";
    for (const { word, at } of wordsIn(said)) expect(said.slice(at, at + word.length)).toBe(word);
  });

  /* "to" landed on "remember" and "what" on "you" for a fifth of a second, on three topics of five (25 Dec) */
  it("go as one block where every line ends at the same word, and only there", () => {
    const today = [at(16, 100, 20), at(40, 100, 50), at(94, 100, 90), at(16, 126, 60), at(80, 126, 20)];
    const bigger = [at(16, 90, 26, 34), at(48, 90, 66, 34), at(118, 90, 116, 34), at(16, 124, 80, 34), at(102, 124, 26, 34)];
    const elsewhere = [at(16, 90, 26, 34), at(48, 90, 66, 34), at(16, 124, 116, 34), at(138, 124, 80, 34), at(16, 158, 26, 34)];
    expect(sameLines(today, bigger)).toBe(true);
    expect(sameLines(today, elsewhere)).toBe(false);
    expect(sameLines(elsewhere, today)).toBe(false);
    /* another topic, or none */
    expect(sameLines(today, today.slice(1))).toBe(false);
    expect(sameLines([], [])).toBe(false);
  });
  it("and are never set again on the way: nothing takes the sentence apart", () => {
    const carry = read("components/press/carry.ts");
    expect(carry).toMatch(/if \(topic\[0\] && topic\[1\]\) moveTitle\(topic\[1\], said\[0\], said\[1\]\);/);
    expect(carry).not.toMatch(/replaceChildren|createElement\("span"\);\s*span\.textContent/);
  });
});

/* A game's card is the cover of the room it is played in (components/press/PictureKey.tsx, components/rep/Room.tsx). */
describe("the cover of a card", () => {
  let now = 0;
  const card = { querySelector: () => null, getBoundingClientRect: () => at(16, 400, 84, 84) } as unknown as Element;
  beforeEach(() => {
    now = 0;
    vi.stubGlobal("performance", { now: () => now });
    vi.stubGlobal("window", { matchMedia: () => ({ matches: false }), scrollY: 120 });
    vi.stubGlobal("document", { documentElement: { dataset: {} }, querySelector: () => null });
    crossOff();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("goes to whatever page the press opens, and never to a tab", () => {
    expect(isCrossing("/rep")).toBe(false);
    leaveAt("cover", card);
    for (const page of ["/rep", "/hostile", "/interview"]) expect(isCrossing(page), page).toBe(true);
    for (const tab of ["/", "/games", "/history", "/you"]) expect(isCrossing(tab), tab).toBe(false);
  });
  it("is forgotten when they go somewhere else, or when the page took eight seconds", () => {
    leaveAt("cover", card);
    now = 8100;
    expect(isCrossing("/rep")).toBe(false);
    leaveAt("cover", card);
    crossOff();
    expect(isComing("cover")).toBe(false);
  });
});

describe("something inside something that is moving", () => {
  it("is where it was as the one it is in will draw it", () => {
    const [from, to] = [at(100, 400, 100, 100), at(120, 600, 200, 200)];
    /* the middle of one is the middle of the other */
    expect(within(at(140, 440, 20, 20), from, to)).toEqual(at(200, 680, 40, 40));
    expect(within(from, from, to)).toEqual(to);
    expect(within(at(7, 8, 9, 10), from, from)).toEqual(at(7, 8, 9, 10));
  });
});

describe("the ring that opens into a row", () => {
  it("leaves no dot of either out, and none goes past another", () => {
    for (const [ring, row] of [[52, 48], [48, 48], [40, 48], [1, 48], [58, 40]]) {
      const pairs = partners(ring, row);
      expect(new Set(pairs.map(([a]) => a)).size, `${ring} into ${row}`).toBe(ring);
      expect(new Set(pairs.map(([, b]) => b)).size, `${ring} into ${row}`).toBe(row);
      for (let i = 1; i < pairs.length; i++) for (const k of [0, 1]) expect(pairs[i][k]).toBeGreaterThanOrEqual(pairs[i - 1][k]);
    }
  });
});

describe("a move is only carried where somebody said so", () => {
  let now = 0, calm = false;
  beforeEach(() => {
    now = 0; calm = false;
    vi.stubGlobal("performance", { now: () => now });
    vi.stubGlobal("window", { matchMedia: () => ({ matches: calm }) });
    vi.stubGlobal("document", { documentElement: { dataset: {} }, querySelector: (what: string) => (what === ".flow .demos" ? { dataset: { pose: "hello" }, querySelector: () => null } : null) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("to that page, with the face he had", () => {
    crossTo("/rep");
    expect(isCrossing("/rep")).toBe(true);
    expect(isCrossing("/")).toBe(false);
    expect(poseWas()).toBe("hello");
  });
  it("while it is still the same move: a page that took eight seconds is a new page", () => {
    crossTo("/rep");
    now = 7900;
    expect(isCrossing("/rep")).toBe(true);
    now = 8100;
    expect(isCrossing("/rep")).toBe(false);
    expect(poseWas()).toBeNull();
  });
  it("and not once they have gone somewhere else instead", () => {
    crossTo("/rep");
    crossOff();
    expect(isCrossing("/rep")).toBe(false);
    expect(poseWas()).toBeNull();
  });
  it("and never for somebody who asked for less motion", () => {
    calm = true;
    crossTo("/rep");
    expect(isCrossing("/rep")).toBe(false);
    expect(poseWas()).toBeNull();
  });

  /* one place forgotten is a blank white page again */
  it("which Talk, Start recording, Not now and the last Continue all do, before they go", () => {
    for (const [file, says] of [
      ["components/home/Today.tsx", /crossTo\("\/rep"\); router\.push\(href\)/],
      /* on a computer the first run is wider than the recorder is, so there it is a page like any other */
      ["app/welcome/FirstRun.tsx", /if \(!window\.matchMedia\("\(min-width: 900px\)"\)\.matches\) crossTo\("\/rep"\);\s*router\.push\(recorder\);/],
      ["app/rep/page.tsx", /if \(backHref === "\/"\) crossTo\("\/"\); leave\(\);/],
      ["components/result/ResultFlow.tsx", /crossTo\("\/"\)/],
    ] as const) expect(read(file), file).toMatch(says);
  });
  it("and the record is the last thing they see only where the next page has it on it", () => {
    const flow = read("components/result/ResultFlow.tsx");
    expect(flow).toContain('const order = way.key.does.do === "leave" && way.key.does.href === "/" ? HOME : ORDER;');
    /* and none of them goes home through a blank page, whichever screen it is from */
    expect(flow).toContain('if (href === "/") crossTo("/");');
  });
  it("and the page change is the one place that makes one: not for a back the phone has drawn already, and with no push of its own", () => {
    const page = read("components/PageTransition.tsx");
    expect(page).toMatch(/const crosses = !cold && \(move === null \|\| move\.own\) && isCrossing\(path\);/);
    expect(page).toMatch(/still: cold \|\| next === "swap" \|\| .*\|\| crosses \|\| lessMotion\(\), crosses \}/);
    expect(page).toMatch(/if \(!was \|\| !is \|\| !arrived\.current\?\.crosses\) return crossOff\(\);[^;]*return cross\(was, is\) \?\? undefined;/);
  });
});

/* Laid out by the same rules, so the record is in one place on both. If either changes alone, it jumps. */
describe("the record a groove is cut into, and Today’s", () => {
  const css = read("app/globals.css");
  it("stand under the same height and over the same foot", () => {
    expect(read("components/result/Groove.tsx")).toMatch(/className="over-record[^"]*"/);
    expect(read("components/result/Groove.tsx")).toContain('className="under-record"');
    for (const rule of [/\.flow:has\(> \.over-record\) \{ padding-bottom: calc\(var\(--nav-h\) \+ var\(--safe-b\)\); \}/, /\.today \.rc-deck, \.over-record \+ \.rc-deck \{/]) expect(css).toMatch(rule);
  });
});
