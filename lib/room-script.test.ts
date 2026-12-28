import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { INTERVIEW, keptHim, ROOM_COPY, ruleOf, saysNow, TURN, type RoomBeat, type RoomScript } from "./room-script";
import { POP, popTone } from "./room-sound";
import { rms } from "./room-media";

/*
 * The room's script (#475): Timothy's lines, word for word, as data, so
 * a second scene is a second object of the same shape.
 */
describe("the interview, as Timothy wrote it", () => {
  const lines = INTERVIEW.beats.flatMap((b) => (b.kind === "line" ? [b.text] : []));

  it("is his four lines, in order, word for word", () => {
    expect(lines).toEqual([
      "Sell me this pen.",
      "What are you even saying?",
      "Why would I need this pen?",
      "I’m sorry, but you’re not who we’re looking for.",
    ]);
  });

  it("gives you two turns: after the ask, and after the push back", () => {
    expect(INTERVIEW.beats.map((b) => (b.kind === "turn" ? "you" : b.id))).toEqual([
      "open",
      "you",
      "push",
      "why",
      "you",
      "verdict",
    ]);
  });

  it("ends on Demos, in words, from the level alone", () => {
    expect(INTERVIEW.verdict).toEqual({ alright: "That was alright.", horrible: "That was horrible." });
    /* Timothy's line, then the guide's (#501): what Ethos is for. */
    expect(INTERVIEW.after).toEqual(["What if that was real?", "Let’s get you ready for it."]);
    /* It was a joke about freezing, and somebody who freezes was told it. */
    expect(INTERVIEW.froze).toBe("Everybody freezes on this one. Open with a question.");
  });

  it("opens on one press, and says what becomes of what you say in there", () => {
    expect(ROOM_COPY.enter).toBe("Step in");
    expect(ROOM_COPY.quiet).toBe("Nothing you say in there is recorded or sent.");
  });

  it("says, before anything is asked of you, what is in there and what you do in it (#501)", () => {
    /* Not "interview": Games has one of those, under this one, and it is another game. */
    expect(ROOM_COPY.guide).toMatch(/sell him a pen/);
    expect(ROOM_COPY.guide).not.toMatch(/interview/i);
    expect(ROOM_COPY.guide).toMatch(/out loud/);
    /* And at your turn, the press that ends it. */
    expect(ROOM_COPY.turnHint).toMatch(/Done/);
  });

  it("moves him from at ease, to unimpressed, to his verdict", () => {
    expect(INTERVIEW.beats.map((b) => b.mood)).toEqual(["idle", "listening", "unimpressed", "unimpressed", "listening", "verdict"]);
  });
});

describe("what he says this time", () => {
  type Line = Extract<RoomBeat, { kind: "line" }>;
  const lines = INTERVIEW.beats.filter((b): b is Line => b.kind === "line");
  const scene = (p: { spoke: boolean; go: number }) => lines.map((l) => saysNow(l, p).text);

  it("is Timothy's lines to whoever speaks to him the first time", () => {
    expect(scene({ spoke: true, go: 1 })).toEqual(["Sell me this pen.", "What are you even saying?", "Why would I need this pen?", "I’m sorry, but you’re not who we’re looking for."]);
  });

  it("to silence he waits, and never says that they make no sense", () => {
    for (const go of [1, 2, 5]) {
      expect(scene({ spoke: false, go })).toEqual(["Sell me this pen.", "Hello?", "Take your time. I’ve got till five.", "I’m sorry, but you’re not who we’re looking for."]);
    }
    expect(lines.map((l) => saysNow(l, { spoke: false, go: 1 }).mood)).toEqual(["idle", "listening", "idle", "verdict"]);
  });

  it("from the second go on the two in the middle change, and no two goes running are the same", () => {
    expect(scene({ spoke: true, go: 2 }).slice(1, 3)).toEqual(["Sorry, was that it?", "I’ve got a pen. Look."]);
    expect(scene({ spoke: true, go: 3 }).slice(1, 3)).toEqual(["What are you even saying?", "What’s wrong with a pencil?"]);
    for (let go = 1; go < 12; go++) {
      const [now, next] = [scene({ spoke: true, go }), scene({ spoke: true, go: go + 1 })];
      expect(now[1]).not.toBe(next[1]);
      expect(now[2]).not.toBe(next[2]);
      /* and he always opens and always ends the same way */
      expect([now[0], now[3]]).toEqual([next[0], next[3]]);
    }
  });
});

describe("any script", () => {
  /* the one that ships: a second scene goes in here with it */
  const scripts: RoomScript[] = [INTERVIEW];
  const turnsOf = (s: RoomScript) => s.beats.filter((b): b is Extract<RoomBeat, { kind: "turn" }> => b.kind === "turn");

  it("has unique ids, a line first and a line last", () => {
    for (const s of scripts) {
      const ids = s.beats.map((b) => b.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(s.beats[0].kind).toBe("line");
      expect(s.beats[s.beats.length - 1].kind).toBe("line");
    }
  });

  it("never gives you two turns in a row, and gives you at least one", () => {
    for (const s of scripts) {
      expect(turnsOf(s).length).toBeGreaterThan(0);
      for (let i = 1; i < s.beats.length; i++) {
        expect(s.beats[i].kind === "turn" && s.beats[i - 1].kind === "turn").toBe(false);
      }
    }
  });

  it("says no number, no em dash and nothing from the banned room", () => {
    for (const s of scripts) {
      const words = [
        s.name,
        ...s.beats.flatMap((b) => (b.kind === "line" ? [b.text, ...(b.more ?? []), ...(b.silence ? [b.silence.text] : [])] : [])),
        ...Object.values(s.verdict),
        s.froze,
        ...s.after,
        ...Object.values(ROOM_COPY),
      ];
      for (const w of words) {
        expect(w).not.toMatch(/\d/);
        expect(w).not.toMatch(/—/);
        expect(w.toLowerCase()).not.toMatch(/\b(gym|workout|drill|reps?|training|confidence)\b/);
      }
    }
  });

  it("takes a turn's rule from the defaults, with its own values over them", () => {
    const [first] = turnsOf(INTERVIEW);
    expect(ruleOf(first)).toEqual(TURN);
    expect(ruleOf({ ...first, rule: { capMs: 12_000 } })).toEqual({ ...TURN, capMs: 12_000 });
    expect(TURN.silenceMs).toBe(2500);
    expect(TURN.capMs).toBe(25_000);
  });
});

/* He says the same whatever they do, so this is what shows that somebody was listening. */
describe("the one thing that was measured in there", () => {
  it("is how long they kept him, and how much of that was quiet", () => {
    expect(keptHim({ kept: 41_200, quiet: 6_100 })).toBe("You kept him 0:41. 0:06 of it was silence.");
    expect(keptHim({ kept: 72_000, quiet: 300 })).toBe("You kept him 1:12. None of it was silence.");
    expect(keptHim({ kept: 20_000, quiet: 20_000 })).toBe("You kept him 0:20. All of it was silence.");
  });
  it("is not said of nothing", () => {
    expect(keptHim({ kept: 400, quiet: 400 })).toBeNull();
  });
  it("is said by the page and kept nowhere, and whoever froze is sent back in and not on to the next thing", () => {
    const room = readFileSync("components/room/Room.tsx", "utf8");
    expect(room).toMatch(/const times = roomTimes\(traces\), fact = keptHim\(times\), froze = times\.froze;/);
    expect(room).toMatch(/const lines = froze \? \[script\.froze\] : \[script\.verdict\[roomVerdict\(traces\)\], \.\.\.script\.after\];/);
    expect(room).toMatch(/<Key ref=\{onKey\}[^\n]*onClick=\{demos\.froze \? enter : talk\}>\{demos\.froze \? ROOM_COPY\.again : ROOM_COPY\.talk\}<\/Key>/);
    for (const f of ["components/room/Room.tsx", "lib/room-verdict.ts", "lib/room-script.ts"]) expect(readFileSync(f, "utf8"), f).not.toMatch(/localStorage|sessionStorage|indexedDB|phoneStore|tabStore|fetch\(/);
  });
});

describe("the room's sounds", () => {
  it("are short, quiet pops, his brighter than Demos's", () => {
    for (const v of ["him", "demos"] as const) {
      expect(POP[v].attackS).toBeLessThan(0.01);
      expect(POP[v].decayS).toBeGreaterThan(0.03);
      expect(POP[v].decayS).toBeLessThan(0.07);
      expect(POP[v].peak).toBeLessThan(0.1);
      expect(POP[v].endFreq).toBeLessThan(POP[v].freq);
    }
    expect(POP.demos.freq).toBeLessThan(POP.him.freq);
    expect(POP.demos.peak).toBeLessThan(POP.him.peak);
  });

  it("move their pitch a little each time, never far", () => {
    const lo = popTone("him", () => 0);
    const hi = popTone("him", () => 0.999999);
    expect(lo.freq).toBeCloseTo(POP.him.freq * (1 - POP.him.spread), 3);
    expect(hi.freq).toBeCloseTo(POP.him.freq * (1 + POP.him.spread), 1);
    expect(hi.endFreq / hi.freq).toBeCloseTo(POP.him.endFreq / POP.him.freq, 6);
  });

  it("come from no file: the room ships no audio", () => {
    const sound = readFileSync("lib/room-sound.ts", "utf8");
    const room = readFileSync("components/room/Room.tsx", "utf8");
    for (const f of [sound, room]) {
      expect(f).not.toMatch(/\.(mp3|wav|m4a|ogg|aac)\b/);
      expect(f).not.toMatch(/speechSynthesis|new Audio\(/);
    }
  });
});

describe("what the room hears", () => {
  it("is a level, the RMS of a frame", () => {
    expect(rms([])).toBe(0);
    expect(rms([0, 0, 0])).toBe(0);
    expect(rms([0.5, -0.5, 0.5, -0.5])).toBeCloseTo(0.5, 6);
  });

  it("is listened to with the cross where it always is, and only in your turns", () => {
    const room = readFileSync("components/room/Room.tsx", "utf8");
    /* one way out, on the first frame and on the last, microphone open or not; but for the moment iOS asks about the mic (5.1.1(iv)) */
    expect(room).toMatch(/<FlowBar onClose=\{\(\) => leave\(\)\} label=\{ROOM_COPY\.out\} hidden=\{iosAsks\} \/>/);
    expect(room.match(/setIosAsks\(/g)).toHaveLength(2);
    expect(room).toMatch(/setIosAsks\(isNativeApp\(\)\);/);
    /* leaving ends the turn, and that closes the mic */
    expect(room).toMatch(/const leave = [\s\S]{0,120}abort\.current\?\.abort\(\);\s*endTurn\.current\?\.\(\);/);
    /* in the app what it is for is on the screen as it is asked for (5.1.1(iv)) */
    expect(room).toMatch(/setTurn\(b\.id\);[\s\S]{0,400}await sleep\(TURN_ASK_MS, signal\);[\s\S]{0,200}ask\(askMic\(\)\);/);
    /* the web asks inside the press; the app never does */
    expect(room).toMatch(/const micAnswer = isNativeApp\(\) \? null : askMic\(\);/);
    /* one way to end a turn, and it closes the mic */
    expect(room).toMatch(/const finish = \(why\?: "hidden"\) => \{[\s\S]{0,160}m\.close\(\);/);
    expect(room.match(/openMic\(/g)).toHaveLength(1);
  });

  /* He used to go on and turn down somebody he had never let speak: 12.6 seconds before a word about the mic. */
  it("with no mic stops there, on the page the whole app has for it: none of his other lines is said to somebody who had no turn", () => {
    const room = readFileSync("components/room/Room.tsx", "utf8");
    const direct = room.slice(room.indexOf("const direct = async"), room.indexOf("const enter = "));
    /* the phone said no, or its mic would not open */
    expect(direct).toMatch(/if \(a !== "granted"\) return nobody\(a === "unavailable"\);/);
    expect(direct).toMatch(/if \(!got\) return nobody\(true\);/);
    expect(room).toMatch(/<MicBlocked \{\.\.\.blocked\} onAgain=\{\(\) => void tryMic\(\)\}/);
  });

  it("leads on: the key under him is the next recording, and it is up from his first word", () => {
    const room = readFileSync("components/room/Room.tsx", "utf8");
    const keys = room.slice(room.indexOf('data-room-ending=""'));
    expect(room).toMatch(/const talk = \(\) => \{ setOn\(true\); leave\(todayHrefHere\(\)\); \};/);
    /* and under it the same scene, on a small key: it is a way further in, and grey words are only ever a way out */
    expect(keys).toMatch(/<Under><Key tone="plain" size="s"[^>]*onClick=\{demos\.froze \? talk : enter\}>/);
    expect(ROOM_COPY.talk).toBe("Talk for a minute");
    const says = room.slice(room.indexOf("for (let k = 0; k < lines.length; k++)"), room.indexOf("const enter = "));
    expect(says.indexOf("setReady(true)")).toBeLessThan(says.indexOf("stepFor(n)"));
  });

  it("is never recorded or sent", () => {
    const media = readFileSync("lib/room-media.ts", "utf8");
    const room = readFileSync("components/room/Room.tsx", "utf8");
    for (const f of [media, room]) {
      expect(f).not.toMatch(/MediaRecorder|fetch\(|sendBeacon|XMLHttpRequest|supabase/);
    }
  });
});
