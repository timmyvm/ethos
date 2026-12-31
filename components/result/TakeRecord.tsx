"use client";

/**
 * One recording as a record of its own, and it plays. The deck is lit, so it is the key:
 * press it and the needle swings over, drops, crackles and it is them. One turn is the whole
 * recording, so a white mark comes under the needle as they hear the um, and a finger that
 * turns it goes through it. Press again and the needle lifts and it runs down.
 *
 * Where no sound was kept the deck is grey and flat and the label is paper: it is a picture,
 * and it says so under it. One whose sound is only out of reach says that, and can be tried again.
 *
 * The groove is the one it is on their big record (lib/record.ts): a gap is a pause, a white
 * mark is an um, its colour is the skill it was for. It is laid the way a record is, against the
 * way it turns.
 */

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { still } from "@/components/press/still";
import { useAlong, type Playable } from "@/components/press/Player";
import { useTurn } from "@/components/record/use-turn";
import type { TakeAudio } from "@/components/TakeAudio";
import { ErrorLine } from "@/components/ui/ErrorState";
import { TapTick } from "@/components/ui/TapTick";
import { clock } from "@/lib/glance";
import { type Groove } from "@/lib/record";
import { playBlips } from "@/lib/sound";

/** where the needle meets the record, in degrees from the right, and where it hangs from, on a grid of 400 */
const NEEDLE = -30;
const PIVOT = [388, 30] as const;
/** the middle of the groove, how wide it is, and the label inside it */
const RING = 153;
const WIDE = 50;
const LABEL = 116;
const point = (r: number, deg: number) => [200 + r * Math.cos((deg * Math.PI) / 180), 200 + r * Math.sin((deg * Math.PI) / 180)] as const;
const [X, Y] = point(RING, NEEDLE);
const ARM = Math.hypot(X - PIVOT[0], Y - PIVOT[1]);
const ON = (Math.atan2(Y - PIVOT[1], X - PIVOT[0]) * 180) / Math.PI;
/** clear of the record, over the edge of the deck */
const OFF = 82;

const SWING_MS = 160;
const CRACKLE_MS = 120;
const DOWN_MS = 420;
/** how far it goes on once the needle is off it */
const RUNS_ON = 26;
/** slower than this many turns a second nobody sees it still going round */
const SEEN = 0.25;
/** what a needle says as it lands: seven specks of dust */
const CRACKLE = [0, 0.017, 0.029, 0.052, 0.066, 0.089, 0.108].map((at, i) => { const freq = [1900, 2500, 1500, 2300, 1700, 2600, 2100][i]; return { type: "triangle" as const, freq, endFreq: freq * 0.6, peak: [0.05, 0.02, 0.034, 0.016, 0.028, 0.014, 0.02][i], attackS: 0.001, decayS: 0.007, at }; });

/** A stored recording is played from a link that is asked for, and is good for an hour. */
export interface SoundLink {
  /** there is a sound, and the link to it did not come */
  lost: boolean;
  /** ask for another */
  ask: () => Promise<unknown>;
}

export function TakeRecord({ take, link, sound, groove, seconds, no = 0, waits = false }: {
  take: TakeAudio;
  link?: SoundLink;
  /** the whole of it, which the words on the same page play as well */
  sound: Playable;
  groove: Groove;
  seconds: number;
  /** which recording of theirs it is, from nought: every forty five are pressed in another colour */
  no?: number;
  /** whether there is a sound is not known yet: it is grey, and says nothing about it */
  waits?: boolean;
}) {
  const { on, coming } = sound;
  const lit = take.playable;

  const disc = useRef<HTMLButtonElement>(null);
  const far = useRef<HTMLSpanElement>(null);
  /** pressed, and the needle is on its way: it does not sound yet */
  const [starts, setStarts] = useState(false);
  const timers = useRef<number[]>([]);
  const wait = () => { timers.current.forEach((id) => window.clearTimeout(id)); timers.current = []; };
  useEffect(() => wait, []);
  /** how far it has run on past where the needle left it, in degrees */
  const ran = useRef(0);
  const drift = (to: number, ms: number, easing: string) => {
    const face = disc.current?.querySelector<HTMLElement>(".rc-spin");
    const from = face && getComputedStyle(face).rotate;
    ran.current = to;
    face?.getAnimations().forEach((a) => a.cancel());
    if (!face || (still() && !to)) return;
    face.animate([{ rotate: from && from !== "none" ? from : "0deg" }, { rotate: `${to}deg` }], { duration: still() ? 0 : ms, easing, fill: "forwards" });
  };

  /* A finger put down on it while it goes round only holds it (components/record/use-turn.ts). But the last of its running on is seconds long, and by then it stands still for anybody who looks: a press on it is a press. */
  const goes = useRef(0), stands = useRef(true);
  const turn = useTurn({ under: on, onGrab: () => { stands.current = Math.abs(goes.current) < SEEN; }, onTurn: ({ by, speed, finger }) => { goes.current = speed; if (finger) stands.current = false; sound.to(Math.min(seconds - 0.05, Math.max(0, sound.at() + (by / 360) * seconds))); show(sound.at()); } });
  const { put } = turn;
  /** how far round it is, and what its label says of it */
  const show = useCallback((at: number) => { if (far.current) far.current.textContent = clock(on || at > 0.3 ? at : seconds); }, [on, seconds]);
  useAlong(sound, (at) => { if (disc.current) put((at / Math.max(0.1, seconds)) * 360, disc.current); show(at); });

  const press = () => {
    if (on || starts) {
      wait();
      setStarts(false);
      sound.stop();
      /* it runs down: a record does not stop because the needle has left it */
      if (on) drift(RUNS_ON, DOWN_MS, "cubic-bezier(0.2, 0.7, 0.4, 1)");
      return;
    }
    /* and is brought back to where they were while the needle is on its way, so that an um is still under it as it is heard */
    if (ran.current) drift(0, SWING_MS, "ease-in-out");
    setStarts(true);
    /* it can be on its way while the needle is */
    if (take.ref.current) take.ref.current.preload = "auto";
    /* Both from the press itself: a phone lets a sound start a moment after a finger, and not from a timer that another timer set. */
    const swing = still() ? 0 : SWING_MS;
    timers.current = [window.setTimeout(() => playBlips(CRACKLE), swing), window.setTimeout(() => { setStarts(false); sound.play(); }, swing + CRACKLE_MS)];
  };

  const face = (
    <>
      <span className="rc-spin">
        <svg viewBox="0 0 400 400" aria-hidden="true" fill="none" strokeLinecap="round">
          <circle cx="200" cy="200" r="184" fill="var(--well)" stroke="var(--edge)" strokeWidth="4" />
          {[72, 108, 148, 112, 84].map((h, i) => <rect key={i} x={118 + i * 36} y={200 - h / 2} width="16" height={h} rx="8" fill="var(--ink-2)" />)}
        </svg>
      </span>
      <span className="tr-label" style={{ "--label": `${(LABEL / 200) * 100}%` } as CSSProperties}>
        {!lit ? null : coming ? <span className="dots" aria-hidden="true"><i /><i /><i /></span> : <Mark on={on || starts} />}
        <span ref={far} className="figures-fixed">{clock(seconds)}</span>
      </span>
    </>
  );
  const what = `${clock(seconds)}${groove.nicks.length ? `, ${groove.nicks.length} white mark${groove.nicks.length === 1 ? "" : "s"}` : ""}`;
  return (
    <div className="take-record" data-lit={lit ? "" : undefined} data-needle={on || starts ? "on" : undefined}>
      {lit
        ? <button ref={disc} type="button" className="tr-disc" data-press="" data-no-swipe="" aria-pressed={on} aria-label={`${on ? "Stop" : "Hear it"}, ${what}`} {...turn.bind} onClick={(e) => { if (!turn.turned(e) || stands.current) press(); }} style={{ ["--face" as string]: "var(--sleeve)", ["--on-label" as string]: "var(--ink)", ["--label-face" as string]: "var(--sleeve)", color: "var(--ink)" }}>{face}<TapTick moment="primary" /></button>
        : <div className="tr-disc" role="img" aria-label={`Its groove, ${what}`}>{face}</div>}
      {lit || waits ? null
        : link && (link.lost || take.failed) ? <ErrorLine className="tr-none" onRetry={link.ask}>The sound didn’t load.</ErrorLine>
        : take.failed ? <p className="tr-none" role="status">{sound.failed > 1 ? "Still nothing. Look again later." : <>The sound didn’t load. <button type="button" className="text-link" onClick={() => sound.play()}>Try again</button></>}</p>
        : <p className="tr-none">No sound was kept for this one.</p>}
    </div>
  );
}

const Mark = ({ on }: { on: boolean }) => <svg className="tr-mark" viewBox="0 0 28 28" fill="currentColor" aria-hidden="true">{on ? <><rect x="5" y="3" width="7" height="22" rx="2.6" /><rect x="16" y="3" width="7" height="22" rx="2.6" /></> : <path d="M6.500 4.600v18.800a2 2 0 0 0 3.100 1.700l14.400-9.400a2 2 0 0 0 0-3.400L9.600 2.900a2 2 0 0 0-3.100 1.700z" />}</svg>;
