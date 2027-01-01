import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cover } from "@/components/press/art";
import { crossOff, crossTo, inkGoes, isComing, isCrossing, leaveAt, partners, sameLines, within, wordsIn, type Box } from "@/components/press/carry";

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

/* A tile is its room in small: a door, a lamp, two people and a clock, a pen. They were thrown to places somebody had typed, and in all four rooms there were two of them for a third of a second (31 Dec). */
describe("what stands on a tile, and in its room", () => {
  const names = (html: string) => [...html.matchAll(/data-lands="([a-z]+)"/g)].map((m) => m[1]);
  const ROOMS = { qa: "components/rep/sets/Door.tsx", rush: "components/rep/sets/Glass.tsx", interview: "components/rep/sets/Panel.tsx", hostile: "components/hostile/Room.tsx", room: "components/room/art/Scene.tsx" } as const;
  it("goes by one name in both of them, and is the one thing on the tile that anybody would look for", () => {
    const on = Object.fromEntries(Object.entries(cover).map(([id, art]) => [id, names(renderToStaticMarkup(art))]));
    expect(on).toEqual({ qa: ["door"], hostile: ["lamp"], room: ["pen"], interview: ["window", "clock", "bun", "broad"], rush: ["glass"] });
    for (const [id, file] of Object.entries(ROOMS)) for (const name of on[id]) expect(read(file), `${name} in ${file}`).toMatch(new RegExp(`data-lands=(?:"${name}"|\\{[^}]*"${name}"[^}]*\\})`));
  });
  it("ends where the room's is measured to be: no place is typed, in the stylesheet or in the code", () => {
    expect(read("app/globals.css") + read("app/look/games.css")).not.toMatch(/--lands|\.game-room\[data-of="[a-z]+"\] \{ --/);
    for (const file of [ROOMS.hostile, "components/rep/sets/index.tsx"]) expect(read(file), file).toMatch(/landIn\(\w+\.current\)/);
  });
  it("and every wall that grows out of a tile says which, so that it goes back into that one", () => {
    for (const [file, id] of [["components/rep/Room.tsx", "{set.game}"], [ROOMS.hostile, '"hostile"'], ["components/room/Room.tsx", '"room"']]) expect(read(file), file).toContain(`data-grows=${id}`);
  });
  /* the door was a third of its size for two frames: it was drawn before anybody had measured its room */
  it("is drawn once the ledge it stands on has its place", () => {
    const room = read("components/rep/Room.tsx");
    expect(room).toMatch(/\{placed \? <GameSet \{\.\.\.set\} free=\{free\} \/> : null\}/);
    expect(room.indexOf("setPlaced(true)")).toBeGreaterThan(room.indexOf('room.style.setProperty("--ledge-top"'));
    expect(read("app/globals.css")).toMatch(/:is\(\.game-set, \.game-front, \.hq-front\) \{ transition: none; \}/);
  });
});

describe("out of a room again", () => {
  const up = (is: boolean) => {
    vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
    vi.stubGlobal("document", { documentElement: { dataset: {} }, querySelector: (what: string) => (is && what.startsWith("[data-grows]") ? {} : null) });
    crossOff();
  };
  afterEach(() => vi.unstubAllGlobals());
  it("goes back into its tile on Games, and nowhere else, and only a room that is up does", () => {
    up(true);
    expect(isCrossing("/games")).toBe(true);
    for (const page of ["/", "/history", "/you", "/rep", "/boss"]) expect(isCrossing(page), page).toBe(false);
    up(false);
    expect(isCrossing("/games")).toBe(false);
  });
  it("and is a cut for somebody who asked for less motion", () => {
    up(true);
    vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
    expect(isCrossing("/games")).toBe(false);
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
    vi.stubGlobal("document", { documentElement: { dataset: {} }, querySelector: () => null });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("to that page and no other", () => {
    crossTo("/rep");
    expect(isCrossing("/rep")).toBe(true);
    expect(isCrossing("/")).toBe(false);
  });
  it("while it is still the same move: a page that took eight seconds is a new page", () => {
    crossTo("/rep");
    now = 7900;
    expect(isCrossing("/rep")).toBe(true);
    now = 8100;
    expect(isCrossing("/rep")).toBe(false);
  });
  it("and not once they have gone somewhere else instead", () => {
    crossTo("/rep");
    crossOff();
    expect(isCrossing("/rep")).toBe(false);
  });
  it("and never for somebody who asked for less motion", () => {
    calm = true;
    crossTo("/rep");
    expect(isCrossing("/rep")).toBe(false);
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

/* A white blink between two black panels, at nearly every step of the daily loop (31 Dec). That it does not is filmed: scripts/check-carry.mjs, `booth` and every crossing. */
describe("one booth, from Today to the last page", () => {
  const moves: { frames: Keyframe[]; of?: string }[] = [];
  const layer = (box: Box, light: Record<string, string> | null) => {
    vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
    vi.stubGlobal("document", { documentElement: { dataset: {} } });
    vi.stubGlobal("getComputedStyle", (_: unknown, which?: string) => (which ? { content: which === "::before" && light ? '""' : "none", ...light } : { top: "0px", right: "0px", bottom: "0px", left: "0px", borderTopLeftRadius: "28px", getPropertyValue: () => "linear" }));
    return { offsetWidth: box.width, getBoundingClientRect: () => box, animate: (frames: Keyframe[], how: KeyframeAnimationOptions) => { moves.push({ frames, of: how.pseudoElement ?? undefined }); return {}; } } as unknown as HTMLElement;
  };
  beforeEach(() => { moves.length = 0; });
  afterEach(() => vi.unstubAllGlobals());

  it("goes by its four edges, and is never scaled: from Today's to the recorder's, and out of a key", () => {
    inkGoes(layer(at(16, 236, 361, 525), null), at(16, 341, 361, 328));
    expect(moves).toEqual([{ frames: [{ top: "105px", right: "0px", bottom: "92px", left: "0px" }, { top: "0px", right: "0px", bottom: "0px", left: "0px" }], of: undefined }]);
    moves.length = 0;
    inkGoes(layer(at(16, 236, 361, 525), null), at(20, 748, 353, 54), { corners: "14px" });
    expect(moves[0].frames[0]).toEqual({ top: "512px", right: "4px", bottom: "-41px", left: "4px", borderRadius: "14px" });
    expect(JSON.stringify(moves)).not.toMatch(/scale|transform/);
  });
  it("has nothing to do where it is in the very same place", () => {
    inkGoes(layer(at(16, 68, 361, 670), null), at(16, 68, 361, 670));
    expect(moves).toEqual([]);
  });
  it("takes the light along where it is round the same thing, and otherwise has it where it will be, for the edges to open over", () => {
    const [was, is] = [{ left: "180px", top: "148px", width: "306px" }, { left: "180px", top: "450px", width: "193px" }];
    inkGoes(layer(at(16, 236, 361, 525), is), at(16, 341, 361, 328), { lights: [was, null] });
    expect(moves[1]).toMatchObject({ of: "::before", frames: [was, is] });
    moves.length = 0;
    inkGoes(layer(at(16, 236, 361, 525), is), at(16, 341, 361, 328));
    /* its ink begins 105 lower, so the light begins 105 higher in it: on the page it does not move */
    expect(moves[1]).toMatchObject({ of: "::before", frames: [{ ...is, top: "345px" }, is] });
  });
  it("stays while what stood in it goes, and the next page is there as soon as that has gone", () => {
    const flow = read("components/result/ResultFlow.tsx"), css = read("app/look/result.css");
    expect(flow).toContain("leaveStep(flow.current, stays, true);");
    expect(css).toContain(`.flow[data-results] { --goes-ms: ${/const GOES_MS = (\d+);/.exec(flow)![1]}ms; }`);
  });
  it("is what the wait, the score, what he heard and a round each stand in, and tell the next one where it was", () => {
    for (const file of ["app/rep/page.tsx", "components/rep/Wait.tsx", "components/result/Score.tsx", "components/result/Heard.tsx", "components/result/Round.tsx", "components/games/BossRound.tsx"]) expect(read(file), file).toMatch(/<Booth (on=\{!game\} ref=\{roomEl\} )?className=/);
    /* and in the two whose page is not the ink's colour, what is on it is white and only ever seen on it */
    for (const file of ["components/result/Score.tsx", "components/result/Heard.tsx"]) expect(read(file), file).toMatch(/<Booth className="[a-z-]+" holds/);
  });
  it("is the recorder's again too: nobody is put back in front of the microphone by a cut", () => {
    const flow = read("components/result/ResultFlow.tsx"), rep = read("app/rep/page.tsx");
    expect(flow).toContain("const again = () => turn(p.onRetake, null);");
    expect(flow.match(/onRetake/g)).toHaveLength(2);
    expect(rep).toContain('if (phase === "idle") queueMicrotask(() => arriveStep(roomEl.current?.closest<HTMLElement>(".flow") ?? null));');
    /* what is white on it is only seen on it there as well, and the key is as good on the page */
    expect(rep).toMatch(/<Booth on=\{!game\} ref=\{roomEl\} [^>]* rings holds>/);
  });
  it("comes to the page a name goes on by itself, with nothing on the label until that has opened", () => {
    const carry = read("components/press/carry.ts"), print = /face\.querySelector\(":scope > \.([\w-]+)"\)\?\.animate\(\[\{ opacity: 0 \}/.exec(carry)?.[1];
    expect(read("components/account/PutYourName.tsx")).toContain(`<span className="${print}"`);
    /* that page is laid out in one of two ways, and says which only once it has been drawn: so it is not measured before that */
    expect(carry).toContain('if (booth && next && !(left && is.querySelector("[data-carries]"))) {');
    expect(read("app/welcome/name/page.tsx")).toContain("queueMicrotask(() => arriveStep(flow.current));");
  });
  it("is never faded in or out by a stylesheet on the way", () => {
    for (const file of ["app/globals.css", "app/look/today.css", "app/look/recorder.css", "app/look/result.css"]) {
      const css = read(file).replace(/\/\*[\s\S]*?\*\//g, "");
      for (const [rule] of css.matchAll(/[^{}]*data-crossing[^{}]*\{[^{}]*\}/g)) if (/booth-(rings|fill)/.test(rule)) expect(rule, file).not.toMatch(/animation|opacity/);
    }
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

/* Four that were filmed on 31 Dec (the last reading of the branch), each in one hand's reach on an ordinary day. */
describe("what is taken along, and what is left", () => {
  const src = (file: string) => readFileSync(file, "utf8");
  it("a booth taken away on its way hands on where its ink has got to, and not where it set out from: Stop with no signal hopped", () => {
    expect(src("components/rep/Room.tsx")).toMatch(/at: new DOMRect\(h\.at\.left \+ by\("left"\), h\.at\.top \+ by\("top"\), h\.at\.width - by\("left"\) - by\("right"\), h\.at\.height - by\("top"\) - by\("bottom"\)\)/);
  });
  it("a tile pressed again while its room is still shutting goes with what is on it", () => {
    expect(src("components/press/carry.ts")).toContain('for (const it of [rest, ...[...things.values()].map((t) => t.is)]) it.style.visibility = "";');
  });
  it("his tail on You is laid out by where the booth stands, whatever the page is on its way from", () => {
    const tail = src("components/you/Tail.tsx"), here = tail.slice(tail.indexOf("function blockHere"), tail.indexOf("const hollow"));
    expect(here).toMatch(/right \+= e\.offsetLeft;/);
    expect(here).not.toMatch(/getBoundingClientRect/);
  });
  it("a phrase that is skipped takes its light off the row, which is the next one's as well", () => {
    const first = src("app/say/test/page.tsx").split("function First({")[1];
    expect(first).toMatch(/const lit = useRef\(-2\);/);
    expect(first).toMatch(/if \(far === lit\.current\) return;/);
  });
});
