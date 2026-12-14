/**
 * Where an iPhone sends a take's sound (the playback bug, 12 Nov, #458).
 *
 * Timothy: "Playback doesnt work." His phone's own record of it (he is
 * a tester) reads: Play on a stored take, Pause four seconds later, Play
 * again, and no error. The recording had loaded and the player's clock
 * ran, with nothing to hear. That is what an iPhone does once a page has
 * used the microphone: the audio session stays set up as for a call, and
 * what plays next comes out of the earpiece at a call's volume, or obeys
 * the silent switch, until the page says otherwise.
 *
 * `navigator.audioSession` (WebKit, iOS 16.4 on) is how a page says
 * otherwise. A take being played asks for "playback": the speaker, at
 * media volume, whatever the silent switch says. Everything else is
 * "auto", the browser's own choice, and it has to be: a page left on
 * "playback" records silence, because that session has no microphone.
 * So a take asks only while it sounds (components/TakeAudio.tsx), and a
 * recorder says "auto" again before it opens the mic.
 *
 * Not heard on a phone from here. If a stored take still plays silent
 * with this in, the next suspect is the recording's format: WebM from
 * the iPhone's own recorder, played through Safari's newer WebM path.
 *
 * "ambient" is the room's (#475, lib/room-sound.ts): the pops under a
 * streamed line mix with whatever else is playing and stay quiet when
 * the silent switch is on. Like "playback" it has no microphone, so the
 * room says "auto" before every turn opens the mic and "ambient" again
 * once the turn has closed it.
 *
 * And the other way round (the YAY wave, plan.md section 4): the kit
 * never plays over the person's own voice. `takePlaying` says whether a
 * take asked for "playback" or any page <audio> or <video> is sounding,
 * on every browser, the ones with no session included; `onTakePlaying`
 * tells lib/sound.ts the moment one starts, and it drops what it has
 * waiting, sound and haptic alike.
 */
export type AudioSessionType = "auto" | "playback" | "ambient";

const pageNavigator = (): unknown => (typeof navigator === "undefined" ? undefined : navigator);

/**
 * What the page last asked for, whether or not the browser has the API
 * to take it: Chrome and Android have no session, and a take playing
 * there is still a take playing (`takePlaying`).
 */
let asked: AudioSessionType | null = null;
const onPlay = new Set<() => void>();

/**
 * Ask for a session type. True when the browser has the API and took
 * the value; false everywhere else (Chrome, Android, a server), where
 * there is nothing to set and nothing is wrong.
 */
export function setAudioSession(type: AudioSessionType, nav: unknown = pageNavigator()): boolean {
  if (nav === pageNavigator()) {
    asked = type;
    if (type === "playback") tellPlaying();
  }
  const session = (nav as { audioSession?: unknown } | undefined)?.audioSession;
  if (!session || typeof session !== "object") return false;
  try {
    (session as { type: string }).type = type;
    return (session as { type: string }).type === type;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* A take playing: the kit never plays over the person's voice          */
/* ------------------------------------------------------------------ */

/** The page's media elements, as far as this file needs them. */
type MediaLike = { paused: boolean; ended: boolean; muted: boolean; volume: number };

/** Whether a media element is sounding now: playing, not muted, not at zero. */
export function mediaSounding(m: MediaLike): boolean {
  return !m.paused && !m.ended && !m.muted && m.volume > 0;
}

/**
 * Whether the person's own sound is playing (plan.md section 4: the kit
 * drops its cues then, sound and haptic alike): a take that asked for
 * "playback" (components/TakeAudio.tsx), or any <audio> or <video> on
 * the page sounding, as `soundsOver` counts one (the Playback card's
 * video, a round's answer, the say test's line). The camera's self-view
 * and Demos's clips are muted and never count.
 */
export function takePlaying(doc: unknown = typeof document === "undefined" ? undefined : document): boolean {
  if (asked === "playback") return true;
  const d = doc as { querySelectorAll?: (q: string) => Iterable<MediaLike> } | undefined;
  if (!d || typeof d.querySelectorAll !== "function") return false;
  try {
    for (const m of d.querySelectorAll("audio, video")) if (mediaSounding(m)) return true;
  } catch {}
  return false;
}

function tellPlaying(): void {
  for (const fn of [...onPlay]) {
    try {
      fn();
    } catch {}
  }
}

let listening = false;
/* Media events do not bubble: the document hears every element's "play" in the capture phase. */
function onMediaPlay(e: Event): void {
  const m = e.target as Partial<MediaLike> | null;
  if (m && typeof m.paused === "boolean" && mediaSounding(m as MediaLike)) tellPlaying();
}

/**
 * Call `fn` each time the person's own sound starts: a take asking for
 * "playback", or a sounding <audio> or <video> starting to play. Returns
 * the unsubscribe. lib/sound.ts and lib/haptics.ts drop what is waiting.
 */
export function onTakePlaying(fn: () => void): () => void {
  onPlay.add(fn);
  if (!listening && typeof document !== "undefined" && typeof document.addEventListener === "function") {
    listening = true;
    document.addEventListener("play", onMediaPlay, true);
  }
  return () => {
    onPlay.delete(fn);
  };
}

/** Tests only: forget what was asked and who listens. */
export function resetAudioSessionForTests(): void {
  asked = null;
  onPlay.clear();
  if (listening && typeof document !== "undefined" && typeof document.removeEventListener === "function") document.removeEventListener("play", onMediaPlay, true);
  listening = false;
}
