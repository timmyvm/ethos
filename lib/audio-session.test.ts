import { describe, expect, it } from "vitest";
import { onTakePlaying, resetAudioSessionForTests, setAudioSession, takePlaying } from "./audio-session";

/* The playback bug (#458): an iPhone that has just recorded plays a take
   through the earpiece until the page asks for the speaker. */
describe("setAudioSession", () => {
  it("asks an iPhone for the speaker, and for its own choice again", () => {
    const nav = { audioSession: { type: "auto" } };
    expect(setAudioSession("playback", nav)).toBe(true);
    expect(nav.audioSession.type).toBe("playback");
    expect(setAudioSession("auto", nav)).toBe(true);
    expect(nav.audioSession.type).toBe("auto");
  });

  it("does nothing, quietly, where there is no such thing", () => {
    expect(setAudioSession("playback", {})).toBe(false);
    expect(setAudioSession("playback", undefined)).toBe(false);
    expect(setAudioSession("playback", { audioSession: null })).toBe(false);
  });

  it("says so when the browser refuses the value", () => {
    const frozen = { audioSession: Object.freeze({ type: "auto" }) };
    expect(setAudioSession("playback", frozen)).toBe(false);
    const throwing = {
      audioSession: {
        get type() {
          return "auto";
        },
        set type(_v: string) {
          throw new Error("InvalidStateError");
        },
      },
    };
    expect(setAudioSession("playback", throwing)).toBe(false);
  });
});

/* The room (#475): its pops follow the silent switch, and the mic gets
   the browser's own session back before it opens. */
describe("the room's session", () => {
  it("asks for ambient, then for the browser's own choice", () => {
    const nav = { audioSession: { type: "auto" } };
    expect(setAudioSession("ambient", nav)).toBe(true);
    expect(nav.audioSession.type).toBe("ambient");
    expect(setAudioSession("auto", nav)).toBe(true);
    expect(nav.audioSession.type).toBe("auto");
  });
});

/* The YAY wave (plan.md section 4): the kit never plays over the person's voice. */
describe("takePlaying", () => {
  it("is true while a take asked for the speaker, on a browser with no session too", () => {
    resetAudioSessionForTests();
    expect(takePlaying(undefined)).toBe(false);
    setAudioSession("playback");
    expect(takePlaying(undefined)).toBe(true);
    setAudioSession("auto");
    expect(takePlaying(undefined)).toBe(false);
  });

  it("is true while any page <audio> or <video> sounds, and never for a muted, paused, ended or silent one", () => {
    resetAudioSessionForTests();
    const media = [
      { paused: false, ended: false, muted: true, volume: 1 },
      { paused: true, ended: false, muted: false, volume: 1 },
      { paused: false, ended: true, muted: false, volume: 1 },
      { paused: false, ended: false, muted: false, volume: 0 },
    ];
    const doc = { querySelectorAll: () => media };
    expect(takePlaying(doc)).toBe(false);
    media.push({ paused: false, ended: false, muted: false, volume: 0.5 });
    expect(takePlaying(doc)).toBe(true);
  });

  it("a page with nothing sounding is not playing, whatever was last asked (the say test's line, ended)", () => {
    resetAudioSessionForTests();
    const line = { paused: false, ended: false, muted: false, volume: 1 };
    const doc = { querySelectorAll: () => [line] };
    setAudioSession("playback");
    expect(takePlaying(doc)).toBe(true);
    line.ended = true;
    expect(takePlaying(doc)).toBe(false);
    expect(takePlaying({ querySelectorAll: () => [] })).toBe(false);
    /* With no page to read, the ask still decides. */
    expect(takePlaying(undefined)).toBe(true);
    resetAudioSessionForTests();
  });

  it("tells its listeners when a take asks for the speaker, until they leave", () => {
    resetAudioSessionForTests();
    let told = 0;
    const off = onTakePlaying(() => told++);
    setAudioSession("playback");
    setAudioSession("auto");
    expect(told).toBe(1);
    off();
    setAudioSession("playback");
    expect(told).toBe(1);
    resetAudioSessionForTests();
  });
});
