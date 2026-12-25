"use client";

/**
 * The second of the two sounds on What he heard: the same few seconds without the um, or with the
 * pause where it belongs (lib/result-cut.ts). It is made on the phone out of the recording this screen already holds,
 * nothing is sent anywhere, and it goes when the page does.
 *
 * And both of them as one file, them and then them said better, for whoever wants a friend to hear it.
 * It is made with the other, because a phone opens its share sheet for a finger and not for something
 * that has to be waited for first; and it is only made where the phone can hand a sound over.
 *
 * It is worked out once, while they are still looking at their score, and never on a first frame:
 * reading a minute of sound takes a phone a moment. Pressed before it is there, it is asked for and
 * the key waits with its three dots, as any sound on its way does (components/press/playing.tsx).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type { HeardPart } from "@/lib/heard";
import { both, wavOf, without, type Stretch } from "@/lib/result-cut";
import { takes } from "./send-it";

/** The number has landed by now, and his line with it. */
const SOON_MS = 1200;

type Decoder = new (channels: number, length: number, rate: number) => BaseAudioContext;
const decoder = (): Decoder | null => (typeof window === "undefined" ? null : (window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext?: Decoder }).webkitOfflineAudioContext ?? null));

/** The recording as numbers, one channel of them. An older phone answers through the two callbacks and not with a promise. */
async function samplesOf(audio: Blob): Promise<{ x: Float32Array; rate: number } | null> {
  const Ctx = decoder();
  if (!Ctx) return null;
  const bytes = await audio.arrayBuffer();
  const sound = await new Promise<AudioBuffer>((yes, no) => { const p = new Ctx(1, 1, 44_100).decodeAudioData(bytes, yes, no); p?.then(yes, no); });
  if (sound.numberOfChannels === 1) return { x: sound.getChannelData(0), rate: sound.sampleRate };
  const x = new Float32Array(sound.length);
  for (let c = 0; c < sound.numberOfChannels; c++) { const d = sound.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] += d[i] / sound.numberOfChannels; }
  return { x, rate: sound.sampleRate };
}

export interface Without {
  /** where it can be played from, once it has been made: null where it cannot be */
  link: () => Promise<string | null>;
  /** it was tried, and this phone could not: there is only the one to hear */
  off: boolean;
  /** what was really left out, once it has been: a few hundredths either side of what was asked for, and every word after it is said that much sooner or later */
  cut: Stretch | null;
  /** the two of them as one file; null until it is made */
  both: File | null;
}
/** Whether this phone can send a sound at all, asked before there is one. */
export const sendsSound = (): boolean => typeof File !== "undefined" && typeof navigator !== "undefined" && takes(new File(["x"], "x.wav", { type: "audio/wav" }));

/** `audio` is the recording itself and not its address: a page of ours may play an address like that and may not read it back (lib/security-headers.ts, connect-src). */
export function useWithout(audio: Blob | null, part: HeardPart | null, pauses: readonly { t: number; len: number }[], /** what the file of both is called, as a friend will see it */ name: string | null = null): Without {
  const made = useRef<Promise<string | null> | null>(null);
  const url = useRef<string | null>(null);
  const live = useRef(true);
  const cut = part?.cut ?? null;
  const [off, setOff] = useState(!audio);
  const [went, setWent] = useState<Stretch | null>(null);
  const [two, setTwo] = useState<File | null>(null);
  const link = useCallback(() => {
    made.current ??= (async () => {
      if (!audio || !part || !cut) return null;
      const got = await samplesOf(audio).catch(() => null);
      if (!got || !live.current) { setOff(true); return null; }
      const { samples, cut: out } = without(got.x, got.rate, { part, cut, pauses, quiet: part.quiet });
      setWent(out);
      if (name && sendsSound()) setTwo(new File([wavOf(both(got.x, got.rate, part, samples, pauses), got.rate)], `${name}.wav`, { type: "audio/wav" }));
      return (url.current = URL.createObjectURL(new Blob([wavOf(samples, got.rate)], { type: "audio/wav" })));
    })();
    return made.current;
    // One recording, one cut: it is fixed as the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    live.current = true;
    const id = audio && cut ? window.setTimeout(() => void link(), SOON_MS) : 0;
    return () => { live.current = false; window.clearTimeout(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* a page that is drawn twice as it opens has left nothing by then */
  useEffect(() => () => { if (url.current) { URL.revokeObjectURL(url.current); url.current = null; made.current = null; } }, []);
  return { link, off, cut: went, both: two };
}
