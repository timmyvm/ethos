import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useTake, type Heard, type Taken } from "@/components/hostile/use-take";
import { runHook } from "./test-stubs/hook";

/**
 * The mic of every spoken game (components/hostile/use-take.ts), at every moment a
 * recording can be called off. Nobody is ever recorded without being told: a mic that
 * opens after somebody has thought better of it is let go before it has heard anything,
 * and what is being asked about is never sent while it is being asked.
 */
const { felt, phone } = vi.hoisted(() => ({ felt: [] as string[], phone: { apple: true } }));
vi.mock("@/lib/haptics", () => ({ haptic: (what: string) => void felt.push(what), warmHaptics() {} }));
vi.mock("@/lib/sound", () => ({ silenceAll() {}, unlockSound() {}, closeSound() {}, openSound() {} }));
/* what is playing on the page is another file's, and there is no page here */
vi.mock("@/components/press/playing", () => ({ hushFloor() {} }));
vi.mock("@/lib/pose-client", () => ({ onAppleMobile: () => phone.apple }));

class Track extends EventTarget {
  readyState = "live";
  muted = false;
  stop() { this.readyState = "ended"; }
}
class Mic {
  track = new Track();
  getTracks() { return [this.track]; }
  getAudioTracks() { return [this.track]; }
}
/** what a browser records with; `pauses` is false for one that cannot */
class Recorder extends EventTarget {
  static made: Recorder[] = [];
  static pauses = true;
  static isTypeSupported = () => true;
  state: "inactive" | "recording" | "paused" = "inactive";
  mimeType = "audio/webm";
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor(readonly mic: Mic) { super(); Recorder.made.push(this); }
  start() { this.state = "recording"; }
  pause() { if (Recorder.pauses) this.state = "paused"; else throw new Error("NotSupportedError"); }
  resume() { if (this.state !== "paused") throw new Error("InvalidStateError"); this.state = "recording"; }
  stop() {
    this.state = "inactive";
    queueMicrotask(() => { this.ondataavailable?.({ data: new Blob(["heard"]) }); this.onstop?.(); this.dispatchEvent(new Event("stop")); });
  }
}

/** the phone being asked for its mic, one entry an ask: it answers when a test says so */
let asks: { yes: () => Mic; no: () => void }[] = [];
let at = 0;
let page: EventTarget & { visibilityState: string };
let told: string[] = [];
let taken: Taken[] = [];

beforeEach(() => {
  asks = []; told = []; taken = []; felt.length = 0; at = 1000; phone.apple = true;
  Recorder.made = []; Recorder.pauses = true;
  page = Object.assign(new EventTarget(), { visibilityState: "visible", documentElement: { dataset: { motion: "reduce" } } });
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
  vi.spyOn(performance, "now").mockImplementation(() => at);
  vi.stubGlobal("document", page);
  vi.stubGlobal("MediaRecorder", Recorder);
  vi.stubGlobal("requestAnimationFrame", () => 0);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.stubGlobal("navigator", {
    mediaDevices: { getUserMedia: () => new Promise<Mic>((yes, no) => { const mic = new Mic(); asks.push({ yes: () => (yes(mic), mic), no: () => no(new DOMException("Permission denied", "NotAllowedError")) }); }) },
  });
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const CAP = 60;
const open = () => runHook(() => useTake({
  cap: CAP,
  onStop: (h: Heard) => void told.push(`stopped at ${h.seconds}${h.lost ? `, ${h.lost.why} at ${h.lost.at}` : ""}`),
  onTaken: (t: Taken) => { told.push("sent"); taken.push(t); },
  onShort: (s: number) => void told.push(`too short, ${s}`),
  onDropped: (s: number) => void told.push(`dropped at ${s}`),
}));
type Screen = Awaited<ReturnType<typeof open>>;
/** Record, the phone says yes, and they have talked for this long. */
async function talking(screen: Screen, seconds = 5): Promise<Mic> {
  let mic!: Mic;
  await screen.does(() => screen.now.start());
  await screen.does(() => { mic = asks.at(-1)!.yes(); });
  expect(screen.now.state).toBe("live");
  at += seconds * 1000;
  return mic;
}
const putAway = (screen: Screen) => screen.does(() => { page.visibilityState = "hidden"; page.dispatchEvent(new Event("visibilitychange")); });

describe("a recording that nobody calls off", () => {
  it("is what was said from Record to Stop, sent once, and the mic is let go", async () => {
    const screen = await open();
    const mic = await talking(screen, 5);
    await screen.does(() => screen.now.stop());
    expect(told).toEqual(["stopped at 5", "sent"]);
    expect(taken[0].blob.size).toBeGreaterThan(0);
    expect([screen.now.state, mic.track.readyState]).toEqual(["ready", "ended"]);
  });
});

describe("called off while the phone is still opening its mic", () => {
  it("is let go the moment it opens: nothing records, and nothing is told", async () => {
    const screen = await open();
    await screen.does(() => screen.now.start());
    expect(screen.now.state).toBe("opening");
    await screen.does(() => screen.now.discard());
    expect(screen.now.state).toBe("ready");
    let mic!: Mic;
    await screen.does(() => { mic = asks[0].yes(); });
    expect(mic.track.readyState).toBe("ended");
    expect(Recorder.made).toEqual([]);
    expect([screen.now.state, told]).toEqual(["ready", []]);
  });

  it("and pressed again: the second press is the one recording, whichever the phone answers first", async () => {
    for (const first of [0, 1]) {
      asks = []; Recorder.made = [];
      const screen = await open();
      await screen.does(() => screen.now.start());
      await screen.does(() => screen.now.discard());
      await screen.does(() => screen.now.start());
      expect(asks).toHaveLength(2);
      const mics: Mic[] = [];
      for (const i of [first, 1 - first]) await screen.does(() => { mics[i] = asks[i].yes(); });
      expect(mics.map((m) => m.track.readyState), `the phone answers ${first} first`).toEqual(["ended", "live"]);
      expect(Recorder.made.map((r) => r.mic)).toEqual([mics[1]]);
      expect(screen.now.state).toBe("live");
      await screen.leave();
    }
  });

  it("a third press while the second is still opening is still one recording", async () => {
    const screen = await open();
    await screen.does(() => screen.now.start());
    await screen.does(() => screen.now.discard());
    await screen.does(() => screen.now.start());
    /* the first one's answer is in, and must not make way for another */
    await screen.does(() => { asks[0].yes(); });
    await screen.does(() => screen.now.start());
    expect(asks).toHaveLength(2);
  });

  it("and then refused: a no to a press that was called off is not said", async () => {
    const screen = await open();
    await screen.does(() => screen.now.start());
    await screen.does(() => screen.now.discard());
    felt.length = 0;
    await screen.does(() => asks[0].no());
    expect([screen.now.state, screen.now.blocked, felt]).toEqual(["ready", null, []]);
    /* and the next press asks again, and is told */
    await screen.does(() => screen.now.start());
    await screen.does(() => asks[1].no());
    expect(screen.now.blocked).toEqual({ missing: false });
  });

  it("by leaving the screen", async () => {
    const screen = await open();
    await screen.does(() => screen.now.start());
    await screen.leave();
    const mic = asks[0].yes();
    await Promise.resolve();
    await vi.waitFor(() => expect(mic.track.readyState).toBe("ended"));
    expect([Recorder.made, told]).toEqual([[], []]);
  });

  it("by putting the phone away, any phone: it does not open where nobody is looking", async () => {
    for (const apple of [true, false]) {
      phone.apple = apple; asks = []; page.visibilityState = "visible";
      const screen = await open();
      await screen.does(() => screen.now.start());
      await putAway(screen);
      let mic!: Mic;
      await screen.does(() => { mic = asks[0].yes(); });
      expect([mic.track.readyState, screen.now.state, Recorder.made, told]).toEqual(["ended", "ready", [], []]);
      page.visibilityState = "visible";
      await talking(screen);
      await screen.leave();
      Recorder.made = [];
    }
  });
});

describe("called off while it records", () => {
  it("Start over throws it away here, and nothing is sent", async () => {
    const screen = await open();
    const mic = await talking(screen, 20);
    await screen.does(() => screen.now.discard());
    expect([mic.track.readyState, screen.now.state, screen.now.seconds, told]).toEqual(["ended", "ready", 0, []]);
  });

  it("leaving the screen lets the mic go, and nothing is sent", async () => {
    const screen = await open();
    const mic = await talking(screen, 20);
    await screen.leave();
    expect([mic.track.readyState, told]).toEqual(["ended", []]);
  });
});

/* The sheet says "This recording goes" or that nothing said here is kept. It was sent all the same when the phone took the mic away under it. */
describe("while they are being asked whether they are leaving", () => {
  const asked = async (seconds = 5) => {
    const screen = await open();
    const mic = await talking(screen, seconds);
    await screen.does(() => screen.now.hold());
    return { screen, mic };
  };
  const endings: Record<string, (s: { screen: Screen; mic: Mic }) => Promise<void>> = {
    "the phone is put away": ({ screen }) => putAway(screen),
    "a call takes the mic": ({ screen, mic }) => screen.does(() => { mic.track.muted = true; mic.track.dispatchEvent(new Event("mute")); }),
    "the mic is pulled out": ({ screen, mic }) => screen.does(() => { mic.track.stop(); mic.track.dispatchEvent(new Event("ended")); }),
    "the recorder stops by itself": ({ screen }) => screen.does(() => Recorder.made[0].stop()),
  };
  for (const [what, ends] of Object.entries(endings)) {
    for (const pauses of [true, false]) {
      it(`${what}${pauses ? "" : ", in a browser that cannot wait"}: it goes, as the sheet says, and the page is told so that the sheet goes too`, async () => {
        Recorder.pauses = pauses;
        const s = await asked(24);
        await ends(s);
        expect(told).toEqual(["dropped at 24"]);
        expect([s.mic.track.readyState, s.screen.now.state]).toEqual(["ended", "ready"]);
        /* and pressing the way back a moment later brings nothing of it back */
        await s.screen.does(() => s.screen.now.goOn());
        expect(told).toEqual(["dropped at 24"]);
      });
    }
  }

  it("a browser that cannot wait runs on to the end of its time under the sheet: that goes too", async () => {
    Recorder.pauses = false;
    const { screen } = await asked(58);
    at += 3000;
    await screen.does(() => vi.advanceTimersByTimeAsync(200));
    expect(told).toEqual(["dropped at 60"]);
  });

  it("the time it waited is not time they talked", async () => {
    const { screen } = await asked(5);
    at += 40_000;
    await putAway(screen);
    expect(told).toEqual(["dropped at 5"]);
  });

  it("a computer or an Android phone goes on waiting behind another page: its mic is still there", async () => {
    phone.apple = false;
    const { screen } = await asked(5);
    await putAway(screen);
    expect([told, screen.now.state]).toEqual([[], "live"]);
  });

  it("and once they have stayed, one that the phone ends is theirs: kept, sent, and said", async () => {
    const { screen } = await asked(5);
    at += 9000;
    await screen.does(() => screen.now.goOn());
    at += 7000;
    await putAway(screen);
    expect(told).toEqual(["stopped at 12, hidden at 12", "sent"]);
  });

  it("stayed, and it will not go on: what was said goes to him", async () => {
    const { screen } = await asked(5);
    Recorder.made[0].state = "inactive";
    await screen.does(() => screen.now.goOn());
    expect(told).toEqual(["stopped at 5", "sent"]);
  });
});
