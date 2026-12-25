import { describe, expect, it } from "vitest";
import { BETWEEN_S, both, FADE_S, NEAR_S, QUIET_S, quietNear, roomIn, wavOf, without } from "./result-cut";

/*
 * Somebody talking, as sums: a tone is their voice, a burst twice as high is the um, and
 * under all of it is a room that is never quite silent. All of it at the 44,100 a second the
 * page reads a recording at (components/result/use-without.ts), where ten thousandths of a
 * second is an odd number of samples, and at one rate over it and one far under it.
 */
const VOICE = 220, UM = 900;
describe.each([8000, 44100, 48000])("at %i samples a second", (RATE) => {
function talk(seconds: number, voice: [number, number][], um: [number, number], room = 0.004) {
  const x = new Float32Array(seconds * RATE);
  let seed = 7;
  for (let i = 0; i < x.length; i++) { seed = (seed * 16807) % 2147483647; x[i] = ((seed / 2147483647) * 2 - 1) * room; }
  /* a mouth takes ten thousandths of a second to open and to shut */
  const tone = (hz: number, [from, until]: [number, number], loud: number) => { for (let i = Math.round(from * RATE); i < until * RATE; i++) x[i] += loud * Math.min(1, (i / RATE - from) / 0.01, (until - i / RATE) / 0.01) * Math.sin((2 * Math.PI * hz * i) / RATE); };
  voice.forEach((v) => tone(VOICE, v, 0.5));
  tone(UM, um, 0.5);
  return x;
}
/** how much of one note there is in a stretch (Goertzel) */
function note(x: Float32Array, hz: number, from: number, until: number): number {
  let [re, im] = [0, 0];
  const a = Math.round(from * RATE), z = Math.min(x.length, Math.round(until * RATE));
  for (let i = a; i < z; i++) { re += x[i] * Math.cos((2 * Math.PI * hz * i) / RATE); im += x[i] * Math.sin((2 * Math.PI * hz * i) / RATE); }
  return Math.hypot(re, im) / Math.max(1, z - a);
}
const rms = (x: Float32Array, from: number, until: number) => { let s = 0, n = 0; for (let i = Math.round(from * RATE); i < until * RATE; i++) { s += x[i] * x[i]; n++; } return Math.sqrt(s / n); };

/* they talk until 2.00, um from 2.05 to 2.40, and talk again from 2.47; the word list says 2.02 to 2.43 */
const X = talk(6, [[0.2, 2], [2.47, 4]], [2.05, 2.4]);
const CUT = { from: 2.02, until: 2.43 };
const PART = { from: 1, until: 4 };
const got = without(X, RATE, { part: PART, cut: CUT, pauses: [{ t: 4.2, len: 1.2 }] });

describe("the same, without the um", () => {
  it("is as long as it was, less the um and with 0.45 of quiet", () => {
    expect(got.seconds).toBeCloseTo(3 - (CUT.until - CUT.from) + QUIET_S, 1);
    expect(got.seconds).toBeGreaterThan(3 - (CUT.until - CUT.from) + QUIET_S - 2 * NEAR_S);
  });
  it("has the um nowhere in it, and their voice where it was", () => {
    expect(note(X, UM, 2.05, 2.4)).toBeGreaterThan(0.2);
    for (let t = 0; t + 0.2 <= got.seconds; t += 0.05) expect(note(got.samples, UM, t, t + 0.2), `at ${t.toFixed(2)}`).toBeLessThan(0.02);
    expect(note(got.samples, VOICE, 0.3, 0.8)).toBeGreaterThan(0.2);
    expect(note(got.samples, VOICE, got.quietAt + QUIET_S + 0.1, got.quietAt + QUIET_S + 0.6)).toBeGreaterThan(0.2);
  });
  it("has none of the um in it when the word list was late to it and early out of it, and none of their voice is gone", () => {
    /* it was from 2.05 to 2.40, and the list says 2.10 to 2.36 */
    const late = without(X, RATE, { part: PART, cut: { from: 2.1, until: 2.36 }, pauses: [{ t: 4.2, len: 1.2 }] });
    for (let t = 0; t + 0.03 <= late.seconds; t += 0.01) expect(note(late.samples, UM, t, t + 0.03), `at ${t.toFixed(2)}`).toBeLessThan(0.03);
    expect(note(late.samples, VOICE, late.quietAt - 0.2, late.quietAt - FADE_S - 0.05)).toBeGreaterThan(0.2);
    expect(note(late.samples, VOICE, late.quietAt + QUIET_S + FADE_S + 0.08, late.quietAt + QUIET_S + 0.4)).toBeGreaterThan(0.2);
  });
  it("says what was really left out, so the words under it can go by with what is heard", () => {
    expect(got.cut.from).toBeGreaterThan(2);
    expect(got.cut.until).toBeLessThan(2.47 + 0.01);
    expect(got.seconds).toBeCloseTo(PART.until - PART.from - (got.cut.until - got.cut.from) + QUIET_S, 3);
    expect(got.quietAt).toBeCloseTo(got.cut.from - PART.from, 3);
  });
  it("keeps the quiet as quiet as their own room, and never dead", () => {
    const hush = rms(got.samples, got.quietAt + 0.05, got.quietAt + QUIET_S - 0.05), room = rms(X, 4.4, 5.2);
    expect(hush).toBeGreaterThan(room * 0.7);
    expect(hush).toBeLessThan(room * 1.4);
  });
  it("never jumps at a cut: nothing in it is steeper than their own voice was", () => {
    const steepest = (x: Float32Array, from = 0, until = x.length) => { let m = 0; for (let i = Math.max(1, from); i < until; i++) m = Math.max(m, Math.abs(x[i] - x[i - 1])); return m; };
    const own = steepest(X, Math.round(1 * RATE), Math.round(1.9 * RATE));
    expect(steepest(got.samples)).toBeLessThanOrEqual(own * 1.05);
    /* and it begins and ends at nothing */
    expect(Math.abs(got.samples[0])).toBeLessThan(0.01);
    expect(Math.abs(got.samples[got.samples.length - 1])).toBeLessThan(0.01);
  });
});

describe("where a cut goes", () => {
  it("is the quietest place within reach of where it was asked for, and no further", () => {
    /* asked for in the middle of their last word, 40ms before it ends */
    const t = quietNear(X, RATE, 1.96);
    expect(t).toBeGreaterThan(2);
    expect(t - 1.96).toBeLessThanOrEqual(NEAR_S + 0.001);
    /* in the middle of a long word there is nowhere better */
    expect(Math.abs(quietNear(X, RATE, 1.2) - 1.2)).toBeLessThanOrEqual(NEAR_S + 0.001);
  });
  it("stays where it was asked for when it is as quiet there as anywhere", () => {
    expect(quietNear(new Float32Array(RATE), RATE, 0.5)).toBe(0.5);
  });
});

describe("the room", () => {
  it("is out of one of their pauses, the quietest of them", () => {
    const x = talk(6, [[0, 1], [2, 3]], [5, 5.4]);
    for (let i = Math.round(1.1 * RATE); i < 1.9 * RATE; i++) x[i] *= 6;
    const room = roomIn(x, RATE, [{ t: 1, len: 1 }, { t: 3, len: 1.5 }])!;
    expect(rms(room, 0, room.length / RATE)).toBeLessThan(0.004);
  });
  it("is the quietest of all of it where nobody has the pauses, and nothing where it is too short to have one", () => {
    expect(rms(roomIn(X, RATE, [])!, 0, 0.2)).toBeLessThan(0.004);
    expect(roomIn(new Float32Array(100), RATE, [])).toBeNull();
  });
});

describe("the edges of it", () => {
  it("leaves an um out that was their first sound, and one that was their last", () => {
    const first = without(X, RATE, { part: { from: 2.02, until: 3.5 }, cut: CUT });
    expect(first.quietAt).toBeLessThan(NEAR_S + 0.001);
    expect(note(first.samples, UM, 0, 0.3)).toBeLessThan(0.02);
    const last = without(X, RATE, { part: { from: 1, until: 2.43 }, cut: CUT });
    expect(last.seconds - last.quietAt).toBeCloseTo(QUIET_S, 1);
    expect(note(last.samples, UM, last.quietAt, last.seconds)).toBeLessThan(0.02);
  });
  it("never asks for more than there is", () => {
    const x = new Float32Array(RATE).fill(0.1);
    const out = without(x, RATE, { part: { from: -1, until: 9 }, cut: { from: 0.4, until: 0.6 } });
    expect(out.seconds).toBeCloseTo(1 - 0.2 + QUIET_S, 1);
    expect([...out.samples].every(Number.isFinite)).toBe(true);
  });
  it("fades over thirty thousandths of a second", () => {
    expect(FADE_S).toBe(0.03);
  });
});

describe("the two of them in one sound, to send to somebody", () => {
  const part = { from: 1, until: 3.5 }, better = without(X, RATE, { part, cut: CUT }), two = both(X, RATE, part, better.samples);
  it("is them, half a second of the room, and then them said better", () => {
    expect(two.length / RATE).toBeCloseTo(part.until - part.from + BETWEEN_S + better.seconds, 2);
    const second = part.until - part.from + BETWEEN_S;
    expect(note(two, UM, CUT.from - part.from, CUT.until - part.from)).toBeGreaterThan(0.05);
    expect(note(two, UM, second, second + better.seconds)).toBeLessThan(0.02);
    /* never dead air in between: that is heard as the sound going off */
    const gap = two.subarray(Math.round((part.until - part.from + 0.1) * RATE), Math.round((second - 0.1) * RATE));
    expect(Math.max(...gap.map(Math.abs))).toBeGreaterThan(0);
    expect(Math.max(...gap.map(Math.abs))).toBeLessThan(0.02);
  });
  it("leaves the recording it was made from as it was", () => {
    const was = X.slice(Math.round(part.from * RATE), Math.round(part.from * RATE) + 50);
    both(X, RATE, part, better.samples);
    expect(X.slice(Math.round(part.from * RATE), Math.round(part.from * RATE) + 50)).toEqual(was);
  });
});

it("is a file a phone can play: one channel, sixteen bits, nothing over the top", () => {
  const v = new DataView(wavOf(Float32Array.from([0, 1, -1, 2]), RATE));
  const text = (o: number) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
  expect([text(0), text(8), text(36)]).toEqual(["RIFF", "WAVE", "data"]);
  expect([v.getUint16(22, true), v.getUint32(24, true), v.getUint16(34, true), v.getUint32(40, true)]).toEqual([1, RATE, 16, 8]);
  expect([0, 1, 2, 3].map((i) => v.getInt16(44 + i * 2, true))).toEqual([0, 32767, -32767, 32767]);
});
});
