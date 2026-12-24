import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KEEP_FROM_S } from "./kept-take";
import { leaveSays, overSays } from "./rep-screen";
import { TAKE_START, takeNext, takeWanted, type Happened, type TakeAt, type TakeFacts, type TakeState } from "./take-state";

const STATES: TakeAt[] = ["idle", "thinking", "opening", "live", "leaving", "restarting", "finishing", "gone"];
const facts = (f: Partial<TakeFacts> = {}): TakeFacts => ({ said: 14, game: false, boss: false, thinks: false, ...f });
const at = (state: TakeAt, s: Partial<TakeState> = {}): TakeState => ({ ...TAKE_START, at: state, go: 3, ...s });
/** "finishing score", "idle drop leaves": where it goes, what is done, and whether they do. "." is nothing at all. */
const cell = (state: TakeAt, happened: Happened, f: Partial<TakeFacts> = {}, s: Partial<TakeState> = {}) => {
  const from = at(state, s);
  const { state: to, does, leaves } = takeNext(from, happened, facts(f));
  return to === from && !does && !leaves ? "." : [to.at, does, leaves ? "leaves" : null].filter(Boolean).join(" ");
};

/*
 * Every event in every state, for somebody fourteen seconds into a recording of their
 * own. A cell that is "." changes nothing, and is as much a decision as the others.
 */
const TABLE: Record<Happened, string[]> = {
  /*            idle            thinking           opening             live              leaving             restarting         finishing     gone */
  record:  ["opening open",  ".",               ".",                ".",              ".",                ".",               ".",          "."],
  ready:   [".",             "opening open",    ".",                ".",              ".",                ".",               ".",          "."],
  thought: [".",             "idle",            ".",                ".",              ".",                ".",               ".",          "."],
  opened:  [".",             ".",               "live begin",       ".",              ".",                ".",               ".",          "."],
  refused: [".",             ".",               "idle block",       "idle block",     ".",                ".",               ".",          "."],
  stop:    [".",             ".",               ".",                "finishing score", ".",               ".",               ".",          "."],
  cap:     [".",             ".",               ".",                "finishing score", "finishing score", "finishing score", ".",          "."],
  lost:    [".",             ".",               "idle shut",        "finishing score", "idle keep",       "idle keep",       ".",          "."],
  cross:   ["idle leaves",   "thinking leaves", "idle shut leaves", "leaving hold",   ".",                ".",               ".",          "."],
  over:    [".",             ".",               ".",                "restarting hold", ".",               ".",               ".",          "."],
  stay:    [".",             ".",               ".",                ".",              "live goOn",        "live goOn",       ".",          "."],
  yes:     [".",             ".",               ".",                ".",              "idle keep leaves", "idle drop",       ".",          "."],
  moved:   ["idle",          "idle",            "idle shut",        "idle keep",      "idle keep",        "idle keep",       "idle shut",  "."],
  left:    ["gone",          "gone",            "gone shut",        "gone keep",      "gone keep",        "gone keep",       "gone shut",  "."],
  handed:  [".",             ".",               ".",                ".",              ".",                ".",               "idle",       "."],
};
const EVENTS = Object.keys(TABLE) as Happened[];

describe("where a recording is, whatever happens", () => {
  for (const happened of EVENTS) it(`${happened}, in every state`, () => {
    expect(STATES.map((s) => cell(s, happened))).toEqual(TABLE[happened]);
  });

  it("thinks first where they asked to, and once: refused after it, trying again tries again", () => {
    const f = facts({ thinks: true });
    let s = takeNext(TAKE_START, "record", f).state;
    expect(s.at).toBe("thinking");
    s = takeNext(s, "ready", f).state;
    expect(s.at).toBe("opening");
    s = takeNext(s, "refused", f).state;
    /* it opened another half minute, and never asked for the mic again (record-12) */
    expect(takeNext(s, "record", f)).toMatchObject({ does: "open", state: { at: "opening" } });
    /* and so it is when the time ran out by itself */
    s = takeNext(takeNext(TAKE_START, "record", f).state, "thought", f).state;
    expect(takeNext(s, "record", f).does).toBe("open");
    /* the next one gets its own, and so does another recording on the same screen */
    const on = takeNext(takeNext(s, "record", f).state, "opened", f).state;
    expect(takeNext(takeNext(on, "over", facts({ thinks: true, said: 2 })).state, "record", f).does).toBe("think");
    expect(takeNext(takeNext(s, "moved", f).state, "record", f).does).toBe("think");
  });

  it("under a second and a half there was nothing in it: not sent, not kept, not asked about", () => {
    for (const happened of ["stop", "cap", "lost"] as const) expect(cell("live", happened, { said: 1.4 }), happened).toBe("idle short");
    expect(cell("live", "stop", { said: 1.5 })).toBe("finishing score");
    expect(cell("live", "cross", { said: 1.4 })).toBe("idle drop leaves");
    expect(cell("live", "cross", { said: 1.5 })).toBe("leaving hold");
  });

  it("starts over at once until there is something to lose, and asks from there (loop-4)", () => {
    expect(cell("live", "over", { said: KEEP_FROM_S - 0.1 })).toBe("idle drop");
    expect(cell("live", "over", { said: KEEP_FROM_S })).toBe("restarting hold");
  });

  it("never stops the clock of a round, or of the boss, to ask (record-10)", () => {
    for (const kind of [{ game: true }, { boss: true }]) {
      expect(cell("live", "cross", kind)).toBe("leaving ask");
      expect(cell("live", "over", kind)).toBe("restarting ask");
      /* and one that comes to its end there is finished and scored, as any other */
      expect(cell("leaving", "cap", kind)).toBe("finishing score");
      /* nothing of it is kept, because it only counts when it is finished */
      for (const happened of ["lost", "moved", "yes"] as const) expect(cell("leaving", happened, kind), happened).toMatch(/^idle drop/);
      expect(cell("live", "left", kind)).toBe("gone drop");
    }
  });
});

describe("a mic nobody is there for (record-2)", () => {
  it("is wanted only while the start that asked for it is still opening", () => {
    for (const s of STATES) expect(takeWanted(at(s), 3), s).toBe(s === "opening");
    /* Not now, and then Record again: the first mic to answer is still the first one's */
    expect(takeWanted(at("opening", { go: 4 }), 3)).toBe(false);
  });

  it("says nothing when it is late, whether it opens or refuses", () => {
    for (const s of STATES) for (const happened of ["opened", "refused", "lost", "handed"] as const) {
      const now = at(s, { go: 4 });
      expect(takeNext(now, happened, facts(), 3), `${happened} in ${s}`).toEqual({ state: now, does: null, leaves: false });
    }
  });

  /* Walked, not listed: every way of getting anywhere, with the mic followed as the page holds it. */
  it("is never open where nobody is being recorded, by any road", () => {
    const seen = new Set<string>();
    const met = new Set<TakeAt>();
    const walk = (s: TakeState, mic: boolean, f: TakeFacts) => {
      const key = JSON.stringify([s.at, s.thought, mic]);
      if (seen.has(key)) return;
      seen.add(key);
      met.add(s.at);
      if (["idle", "thinking", "opening", "gone"].includes(s.at)) expect(mic, key).toBe(false);
      if (["live", "leaving", "restarting"].includes(s.at)) expect(mic, key).toBe(true);
      for (const happened of EVENTS) {
        const { state, does } = takeNext(s, happened, f, s.go);
        /* the page lets go of it as it stops, before it says that it has handed over */
        const open = does === "begin" ? true : ["shut", "short", "score", "keep", "drop", "block"].includes(does ?? "") ? false : mic;
        walk({ ...state, go: 0 }, open, f);
      }
    };
    for (const said of [0, 1.5, 9.9, 10, 61]) for (const game of [true, false]) for (const thinks of [true, false]) { seen.clear(); walk(TAKE_START, false, facts({ said, game, thinks })); }
    expect([...met].sort()).toEqual([...STATES].sort());
  });
});

/*
 * The sheet says what will happen, and this is what does: the one they press for, and
 * the one nobody pressed because the phone took the mic while it stood there (record-5:
 * told "this one goes", they were sent and scored).
 */
describe("what the sheet says is what happens", () => {
  const kinds = [{ game: false, boss: false }, { game: true, boss: false }, { game: false, boss: true }];
  it("Leave, and a mic that goes while it asks", () => {
    for (const kind of kinds) for (let said = 1.5; said <= 90; said = Math.round((said + 0.1) * 10) / 10) {
      const says = leaveSays({ seconds: said, ...kind, here: "phone" });
      const does = says.goes ? "drop" : "keep";
      expect(/^Your \d:\d\d stays on this phone/.test(says.line), says.line).toBe(!says.goes);
      expect(cell("leaving", "yes", { said, ...kind }), `${said}`).toBe(`idle ${does} leaves`);
      expect(cell("leaving", "lost", { said, ...kind }), `${said}`).toBe(`idle ${does}`);
    }
  });
  it("Start over: it goes if they say so, and only then", () => {
    expect(overSays(14.6)).toEqual({ title: "Start this one over?", line: "Your 0:14 goes.", go: "Start over", goes: true });
    expect(cell("restarting", "yes")).toBe("idle drop");
    expect(cell("restarting", "lost")).toBe("idle keep");
  });
  it("and nothing but the end of its time sends one it has asked about", () => {
    for (const s of ["leaving", "restarting"] as const) for (const happened of EVENTS) expect(cell(s, happened).includes("score"), `${happened} in ${s}`).toBe(happened === "cap");
  });
});

/*
 * The page says what happened and does what it is told. It is held here because each of
 * these faults was one more place that had worked it out for itself.
 */
describe("the recorder asks, and never guesses", () => {
  const page = readFileSync("app/rep/page.tsx", "utf8");
  it("has one place that says where the take is, and one that moves it", () => {
    expect(page).not.toMatch(/phaseRef|startingRef|thoughtRef|lostRef/);
    /* the table, and React's second mount in development */
    expect(page.match(/takeState\.current = /g)).toHaveLength(2);
    expect(page).toMatch(/const step = takeNext\(takeState\.current, what,/);
  });

  it("asks whether anybody is still there before it does anything with a mic that has opened, each time it has waited", () => {
    const start = page.slice(page.indexOf("const startRep = useCallback("), page.indexOf('happens("opened", { go });'));
    const [asked, made] = [start.indexOf("if (!takeWanted(takeState.current, go))"), start.indexOf("const audioOnly = new MediaStream(")];
    expect(asked).toBeGreaterThan(start.indexOf("opened.stream = stream;"));
    expect(made).toBeGreaterThan(asked);
    for (const wait of ["await loadPose();", "await video.play()"]) {
      const after = start.slice(start.indexOf(wait));
      expect(after.slice(0, 260), wait).toContain("if (!takeWanted(takeState.current, go)) return;");
    }
  });

  it("files one that is left by going back as what it was, not as what they went back to", () => {
    expect(page).toContain("if (lessonKeyRef.current === lessonKey) configRef.current = config;");
    expect(page).toMatch(/happens\("moved"\);\s*configRef\.current = config;/);
  });

  it("feels nothing for a screen that has gone: a send that gave up behind Today buzzed there", () => {
    const score = page.slice(page.indexOf("const score = useCallback("), page.indexOf("const resend = useCallback("));
    expect(score).toContain('if (takeState.current.at !== "gone") haptic(moment);');
    expect(score.match(/haptic\(/g)).toHaveLength(1);
  });

  it("and Hostile Q&A asks before it starts one over, from the same second", () => {
    const hostile = readFileSync("app/hostile/page.tsx", "utf8");
    expect(hostile).toMatch(/said\.seconds < KEEP_FROM_S\) return throwAway\(\);\s*take\.hold\(\);/);
    expect(hostile).toMatch(/leaving\.over \? overSays\(leaving\.seconds\)/);
  });
});
