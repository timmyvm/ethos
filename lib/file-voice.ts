/**
 * How loud a file is, all the way through, as the recorder measures a voice
 * (lib/envelope.ts: 20 a second, four times the RMS). An upload has no mic to
 * listen to, so its line (components/press/Line.tsx) is read off the file
 * itself, on the phone, and never sent: the route scores a file without it
 * (#122, absent evidence is not guessed).
 *
 * It is a picture and nothing more, so anything that goes wrong is no picture:
 * a sound this browser cannot open, or a phone with no room to open it in.
 */
import { ENVELOPE_RATE } from "./envelope";

/** Eight thousand a second is plenty to tell loud from quiet, and holds six minutes in about 12 MB. */
const RATE = 8000;

/** The loudness of one channel of samples, `ENVELOPE_RATE` numbers a second, each 0 to 1. */
export function loudness(samples: ArrayLike<number>, rate: number): number[] {
  const each = rate / ENVELOPE_RATE;
  const out: number[] = [];
  for (let i = 0; (i + 1) * each <= samples.length; i++) {
    const from = Math.floor(i * each);
    const to = Math.floor((i + 1) * each);
    let sum = 0;
    for (let k = from; k < to; k++) sum += samples[k] * samples[k];
    out.push(Math.min(1, Math.sqrt(sum / Math.max(1, to - from)) * 4));
  }
  return out;
}

export async function fileVoice(file: Blob): Promise<number[]> {
  try {
    const Offline = window.OfflineAudioContext;
    if (!Offline) return [];
    const sound = await new Offline(1, 1, RATE).decodeAudioData(await file.arrayBuffer());
    return loudness(sound.getChannelData(0), sound.sampleRate);
  } catch {
    return [];
  }
}
