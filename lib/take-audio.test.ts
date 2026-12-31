import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { hushOthers, shouldStop, soundsOver } from "@/components/TakeAudio";

/*
 * The take's one audio element (components/TakeAudio.tsx, #424), the
 * playback side the review of #424 found untested: a moment stops at its
 * end, one sound plays at a time on the screen, every screen that holds
 * the take renders its element, and the results walk stops it on a step
 * change. The decisions are pure helpers tested here; their wiring is
 * read off the source, the way lib/walk-regressions.test.ts reads the walk.
 */
const root = path.resolve(__dirname, "..");
const src = (f: string) => readFileSync(path.join(root, f), "utf8");

/** A stand-in for an <audio> or <video>: what the helpers read, and whether pause() was called. */
function media(o: { muted?: boolean; paused?: boolean } = {}) {
  const m = { muted: o.muted ?? false, paused: o.paused ?? false, paused_by_us: false, pause() {
    m.paused = true;
    m.paused_by_us = true;
  } };
  return m;
}

describe("a moment stops where its pause has played", () => {
  it("never stops a play that was given no end", () => {
    expect(shouldStop(0, null)).toBe(false);
    expect(shouldStop(999, null)).toBe(false);
  });
  it("plays on until its end, and stops there or past it", () => {
    expect(shouldStop(16.2, 17.4)).toBe(false);
    expect(shouldStop(17.4, 17.4)).toBe(true);
    expect(shouldStop(17.65, 17.4)).toBe(true);
  });
  it("stops a moment that starts at 0", () => {
    expect(shouldStop(0, 2.2)).toBe(false);
    expect(shouldStop(2.25, 2.2)).toBe(true);
  });
});

describe("one sound on the screen at a time", () => {
  it("counts any other player that is not muted as sounding over the take", () => {
    const take = media();
    expect(soundsOver(media(), take)).toBe(true);
    expect(soundsOver(take, take)).toBe(false);
    // The camera's self-view is muted and never stops the take.
    expect(soundsOver(media({ muted: true }), take)).toBe(false);
    expect(soundsOver(null, take)).toBe(false);
    expect(soundsOver({ tagName: "DIV" }, take)).toBe(false);
  });

  it("pauses every other player that is playing when a moment plays, and nothing else", () => {
    const take = media();
    const video = media();
    const selfView = media({ muted: true });
    const idle = media({ paused: true });
    hushOthers([take, video, selfView, idle], take);
    expect(video.paused_by_us).toBe(true);
    expect(take.paused_by_us).toBe(false);
    expect(selfView.paused_by_us).toBe(false);
    expect(idle.paused_by_us).toBe(false);
  });

  it("is wired both ways in the hook: a play hushes the others, another's play stops the take", () => {
    const hook = src("components/TakeAudio.tsx");
    // play() hushes the page's other media before it starts the take.
    const play = hook.slice(hook.indexOf("const play = useCallback"), hook.indexOf("const pause = useCallback"));
    expect(play).toMatch(/hushOthers\(document\.querySelectorAll<HTMLMediaElement>\("audio, video"\), a\);\s*(\/\*[\s\S]*?\*\/\s*)?(setAudioSession\("playback"\);\s*)?a\.play\(\)/);
    // And asks the phone for its speaker first, giving it back whenever
    // the take stops sounding (#458, lib/audio-session.ts): a session
    // left on "playback" has no microphone for the next recording. But
    // never when another player has taken over: it has asked for the
    // speaker by then, and this one's stopping is told after that.
    expect(play).toMatch(/setAudioSession\("playback"\);\s*a\.play\(\)\.catch\(\(e: unknown\) => \{\s*if \(!takePlaying\(\)\) setAudioSession\("auto"\);/);
    expect(hook).toMatch(/const stopped = useCallback\(\(\) => \{\s*if \(!takePlaying\(\)\) setAudioSession\("auto"\);\s*endSpan\(\);/);
    for (const f of ["components/TakeAudio.tsx", "components/press/playing.tsx"]) expect(src(f).match(/(?<!if \(!takePlaying\(\)\) )setAudioSession\("auto"\)/g), f).toBeNull();
    expect(hook).toMatch(/onPause=\{stopped\}\s*onEnded=\{stopped\}/);
    for (const file of ["app/rep/page.tsx", "components/hostile/use-take.ts"]) {
      expect(src(file), file).toMatch(/setAudioSession\("auto"\);[\s\S]{0,120}getUserMedia\(/);
      /* The mic rule (plan section 4): the take's start is felt on the
         press, before the mic opens, never in the answer's first frames. */
      const at = src(file).indexOf('haptic("recordStart")');
      expect(at, file).toBeGreaterThan(-1);
      expect(src(file).indexOf("getUserMedia(", at), file).toBeGreaterThan(at);
      expect(src(file).slice(0, at), file).not.toMatch(/getUserMedia\(|\.start\(1000\)/);
    }
    // Media events do not bubble: the document listens in the capture phase.
    expect(hook).toMatch(/document\.addEventListener\("play", onPlay, true\)/);
    expect(hook).toMatch(/document\.removeEventListener\("play", onPlay, true\)/);
    expect(hook).toMatch(/if \(soundsOver\(e\.target, ref\.current\)\) ref\.current\?\.pause\(\);/);
    // The span's end is the helper's decision.
    expect(hook).toMatch(/onTimeUpdate=\{\(e\) => \{\s*if \(shouldStop\(e\.currentTarget\.currentTime, stopAt\.current\)\) e\.currentTarget\.pause\(\);/);
  });

  it("the Premium Playback card is a video with sound on the moments' step, so it must give way", () => {
    // The clip records the whole stream, voice included (app/rep/page.tsx),
    // and its <video> is not muted: without the rule above it plays over a moment.
    expect(src("app/rep/page.tsx")).toMatch(/videoRecorder = new MediaRecorder\(stream\)/);
    const card = src("components/PresenceCard.tsx");
    const video = card.slice(card.indexOf("<video"), card.indexOf("/>", card.indexOf("<video")));
    expect(video).toMatch(/\bcontrols\b/);
    expect(video).not.toMatch(/\bmuted\b/);
  });
});

describe("every screen that holds the take renders it, and the walk stops it", () => {
  const holders = globSync("{app,components}/**/*.tsx", { cwd: root }).filter(
    (f) => f !== "components/TakeAudio.tsx" && /useTakeAudio\(/.test(src(f))
  );

  it("is held by the live results, a stored recording, an upload, and the recorder's own Play", () => {
    /* and by the key on Today that plays the ums of the one they have just made */
    expect(holders.sort()).toEqual(["app/rep/[id]/page.tsx", "app/upload/page.tsx", "components/result/ResultFlow.tsx", "components/result/UmsKey.tsx"]);
    expect(src("components/result/UmsKey.tsx").match(/take\.element/g)?.length).toBeGreaterThan(0);
  });

  it("Hostile's notes play the turn each one is about, with the app's own key for it", () => {
    const notes = src("components/hostile/Rows.tsx");
    expect(notes).toMatch(/note\.where && source \? <Hear where=\{note\.where\} source=\{source\} \/> : null/);
    expect(notes).toMatch(/const sound = useRecording\(source\.url, m\.until - m\.from, \{ from: m\.from, until: m\.until \}\);/);
    expect(notes).toMatch(/<HearIt sound=\{sound\} label=\{m\.label\} \/>/);
  });

  for (const f of ["app/rep/[id]/page.tsx", "app/upload/page.tsx"]) {
    it(`${f} renders the take's element once and hands the take to the one page that plays it`, () => {
      const page = src(f);
      expect(page.match(/\{take\.element\}/g)).toHaveLength(1);
      expect(page).toMatch(/<RepResult[\s\S]*?take=\{take\}/);
    });
  }

  it("that page plays it from the record and from the words, which are the one sound", () => {
    const page = src("components/RepResult.tsx");
    expect(page).toMatch(/const sound = useTakeSound\(take, seconds\);/);
    expect(page).toMatch(/<TakeRecord take=\{take\} link=\{link\} sound=\{sound\} /);
    expect(page).toMatch(/<Words [^>]*take=\{take\} sound=\{sound\} /);
  });

  const flow = src("components/result/ResultFlow.tsx");
  it("the results render it once, outside the screens, so none of them going stops it by accident or keeps a second one", () => {
    expect(flow).toMatch(/const take = useTakeAudio\(audioUrl, metrics\.durationS\);/);
    expect(flow.match(/\{take\.element\}/g)).toHaveLength(1);
    expect(flow.indexOf("{take.element}")).toBeGreaterThan(flow.indexOf("</Flow>"));
    for (const part of [/<Heard [\s\S]*?take=\{take\}/, /<Score [\s\S]*?take=\{take\}/, /<Round [\s\S]*?take=\{take\}/, /<RepResult[\s\S]*?take=\{take\}/]) expect(flow).toMatch(part);
  });

  /* #427: whatever is sounding stops as its screen goes. Opening Every number does
     not stop it, so a second started on what he heard keeps playing with the words
     open; closing it does, because nothing behind it could. Between two of their ums
     nothing sounds and the next is on its way, so the ums are ended by name: under the
     sheet as well, where nothing could stop them. */
  it("a screen going stops it, opening the sheet does not, and closing the sheet does", () => {
    expect(flow).toMatch(/const ums = useUms\(take, clips\);/);
    expect(flow).toMatch(/const quiet = \(\) => \{ ums\.stop\(\); hushFloor\(\); \};/);
    expect(flow).toMatch(/const turn = \(next: \(\) => void, stays: Stays \| null = "him"\) => \{\s*quiet\(\);/);
    expect(flow).toMatch(/const leave = \(href: string\) => \{\s*if \(going \|\| out\.current\.gone\) return;\s*quiet\(\);/);
    expect(flow).toMatch(/const pull = \(at: "top" \| "said"\) => \{ ums\.stop\(\); if \(take\.ref\.current\?\.paused !== false\) hushFloor\(\); setSheet\(at\); \};/);
    expect(flow.match(/setSheet\("(said|top)"\)/g)).toBeNull();
    expect(flow).toMatch(/onClose=\{\(\) => \{ quiet\(\); setSheet\(null\); \}\}/);
  });

  it("nothing is handed a take it cannot play", () => {
    expect(src("components/result/Words.tsx")).toMatch(/const plays = take\.playable;/);
    expect(src("components/result/Words.tsx")).toMatch(/const part = plays \? heardFrom\(w, seconds\) : null;/);
    expect(src("components/result/Heard.tsx")).toMatch(/const plays = part !== null && take\.playable;/);
    expect(src("components/result/TakeRecord.tsx")).toMatch(/const lit = take\.playable;/);
  });
});
