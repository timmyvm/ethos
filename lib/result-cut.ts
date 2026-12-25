/**
 * The same few seconds with the um left out (components/result/Heard.tsx): what is between the
 * two cuts goes, and there is a short quiet in its place. It is sums on samples and nothing else,
 * so it can be tested as sums (lib/result-cut.test.ts); reading the recording and making a sound
 * of what comes back is components/result/use-without.ts.
 *
 * A word list says when a word began to a few hundredths of a second, and a cut a few hundredths
 * into a word is heard as a click with half a letter in it. So each cut is moved to the quietest
 * place near where it was asked for. And a quiet that is nothing at all is heard as the sound
 * going off: it is filled with the room they were in, out of one of their own pauses.
 */

/** how long the quiet is in its place */
export const QUIET_S = 0.45;
/** how long one sound takes to go under the other at a cut */
export const FADE_S = 0.03;
/** how far a cut may move to find somewhere quiet */
export const NEAR_S = 0.08;
/** how much is listened to at once to say how loud it is there */
const EAR_S = 0.01;
/** the least of a pause that is a room and not the end of a word */
const ROOM_S = 0.2;

const at = (s: number, rate: number) => Math.round(s * rate);
/** how loud a stretch is: its mean square. Half of an odd number of samples is no sample, and one that is not there makes a loudness of nothing at all, so it begins at a whole one. */
function loud(x: Float32Array, from: number, until: number): number {
  let sum = 0, n = 0;
  for (let i = Math.max(0, Math.round(from)); i < Math.min(x.length, until); i++) { sum += x[i] * x[i]; n++; }
  return n ? sum / n : Infinity;
}

/** The quietest second within reach of this one. Where nothing is quieter it is the one that was asked for. */
export function quietNear(x: Float32Array, rate: number, t: number, near = NEAR_S): number {
  const ear = Math.max(1, at(EAR_S, rate)), step = Math.max(1, ear >> 1), mid = at(t, rate), reach = at(near, rate);
  let best = mid, least = loud(x, mid - ear / 2, mid + ear / 2);
  for (let d = step; d <= reach; d += step) for (const i of [mid - d, mid + d]) {
    if (i < 0 || i >= x.length) continue;
    const v = loud(x, i - ear / 2, i + ear / 2);
    /* a hair quieter is not worth moving for */
    if (v < least * 0.9) { least = v; best = i; }
  }
  return best / rate;
}

/** The quietest piece of one of their pauses, or, with none long enough, of all of it: null where there is no quiet in it at all. */
export function roomIn(x: Float32Array, rate: number, pauses: readonly { t: number; len: number }[]): Float32Array | null {
  const long = at(ROOM_S, rate);
  if (x.length < long) return null;
  const from: number[] = [];
  for (const p of pauses) for (let i = at(p.t + 0.08, rate); i + long <= at(p.t + p.len - 0.08, rate); i += long >> 1) from.push(i);
  if (!from.length) for (let i = 0; i + long <= x.length; i += long >> 1) from.push(i);
  let best = -1, least = Infinity;
  for (const i of from) { const v = loud(x, i, i + long); if (v < least) { least = v; best = i; } }
  return best < 0 ? null : x.slice(best, best + long);
}

/** So much of the room as is wanted: there and back again, so it never jumps where it starts over. */
function filled(room: Float32Array | null, long: number): Float32Array {
  const out = new Float32Array(long);
  if (!room?.length) return out;
  const n = room.length, round = Math.max(1, 2 * n - 2);
  for (let i = 0; i < long; i++) { const k = i % round; out[i] = room[k < n ? k : round - k]; }
  return out;
}

export interface Stretch { from: number; until: number }

/**
 * A stretch of a recording with a piece of it left out. All of the seconds that come in are the
 * recording's, and `quietAt` in what goes out is counted from the start of the stretch. `cut` is
 * what was really left out, on the recording's own clock.
 */
export function without(x: Float32Array, rate: number, { part, cut, pauses = [], quiet = QUIET_S }: { part: Stretch; cut: Stretch; pauses?: readonly { t: number; len: number }[]; quiet?: number }): { samples: Float32Array; seconds: number; quietAt: number; cut: Stretch } {
  const clamp = (t: number) => Math.min(x.length / rate, Math.max(0, t));
  const from = at(clamp(part.from), rate), until = Math.max(from, at(clamp(part.until), rate));
  const a = Math.min(until, Math.max(from, at(quietNear(x, rate, clamp(cut.from)), rate)));
  const b = Math.min(until, Math.max(a, at(quietNear(x, rate, clamp(cut.until)), rate)));
  const gap = at(quiet, rate), head = a - from, tail = until - b;
  const out = new Float32Array(head + gap + tail);
  out.set(x.subarray(from, a), 0);
  out.set(x.subarray(b, until), head + gap);
  /* the room comes in under the end of the one and goes out under the start of the other */
  const fade = at(FADE_S, rate), under = Math.min(fade, head), over = Math.min(fade, tail);
  const room = filled(roomIn(x, rate, pauses), under + gap + over);
  for (let i = 0; i < room.length; i++) {
    const k = head - under + i;
    const voice = i < under ? 1 - (i + 1) / under : i >= under + gap ? (i - under - gap + 1) / over : 0;
    out[k] = out[k] * voice + room[i] * (1 - voice);
  }
  /* and neither end of it begins or stops in the middle of a sound */
  for (let i = 0; i < Math.min(fade, out.length); i++) { const v = (i + 1) / fade; out[i] *= v; out[out.length - 1 - i] *= v; }
  return { samples: out, seconds: out.length / rate, quietAt: head / rate, cut: { from: a / rate, until: b / rate } };
}

/** how long it is quiet between the two of them, in the one sound that has both */
export const BETWEEN_S = 0.5;
/** Them, and then the same few seconds said better: one after the other, with half a second of the room they were in between. It is what somebody sends to a friend. */
export function both(x: Float32Array, rate: number, part: Stretch, better: Float32Array, pauses: readonly { t: number; len: number }[] = []): Float32Array {
  const first = x.slice(at(Math.max(0, part.from), rate), Math.min(x.length, at(part.until, rate))), gap = at(BETWEEN_S, rate), fade = Math.min(at(FADE_S, rate), first.length);
  for (let i = 0; i < fade; i++) { const v = (i + 1) / fade; first[i] *= v; first[first.length - 1 - i] *= v; }
  const out = new Float32Array(first.length + gap + better.length);
  out.set(first, 0);
  out.set(filled(roomIn(x, rate, pauses), gap), first.length);
  out.set(better, first.length + gap);
  return out;
}

/** As a file any phone plays: 16 bits, one channel. */
export function wavOf(x: Float32Array, rate: number): ArrayBuffer {
  const buf = new ArrayBuffer(44 + x.length * 2), v = new DataView(buf);
  const put = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  put(0, "RIFF"); v.setUint32(4, 36 + x.length * 2, true); put(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); put(36, "data"); v.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), true);
  return buf;
}
