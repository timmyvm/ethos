"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Flow, FlowBar, FlowBody, Foot } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { Demos } from "@/components/demos/Demos";
import { KeyRow } from "@/components/settings/Rows";
import { StandsOn } from "@/components/ui/StandsOn";
import { backRetraces, goBack } from "@/lib/back";
import { loadPose, samplePose, type PoseSampler } from "@/lib/pose-client";
import { PRESENCE_CONSTANTS, scorePresence, type DeliveryMetrics, type PoseFrame, type PresenceResult } from "@/lib/presence";
import { proposeConstants, type LabeledTake, type TakeLabel } from "@/lib/presence-fit";
import { playSound } from "@/lib/sound";
import { holdAwake } from "@/lib/wake-lock";

/**
 * The camera check (DECISIONS #187). Every constant in lib/presence.ts was a
 * guess until it met a real body: this runs four labelled 20 second takes
 * through the real sampler and the real scorer, then proposes the constants
 * they come to. It is a tool for whoever tunes the camera and not a setting, so
 * it is off the tabs and the iPhone app has no door to it.
 *
 * One instruction a screen. The person is two steps back from the phone for
 * most of it, so the seconds left are as big as the picture allows, and the end
 * of a take is heard.
 */

const TAKE_SECONDS = 20;
const SETTINGS = "/settings";
/** Wander this size on any take usually means the phone moved, and a handheld take poisons the fit. Said while doing it again is cheap. */
const WANDERED = 0.08;

/** Before the camera: what has to be true of the room. A phone in a hand made every number of the first real session wrong, so it is asked for and not diagnosed after. */
const FIRST: { title: string; line: string; key: string }[] = [
  { title: `Four recordings, ${TAKE_SECONDS} seconds each`, line: "They tune the camera score to you. Nothing leaves this phone.", key: "Let’s go" },
  { title: "Put some notes off to one side", line: "Anything you can read from. They’re for the third one.", key: "They’re there" },
  { title: "Prop the phone at face height", line: "It has to stand still by itself, so not in your hand.", key: "It’s propped" },
];

const TAKES: { label: TakeLabel; name: string; title: string; line: string }[] = [
  { label: "composed", name: "Composed", title: "Talk about anything, and look at the lens", line: "Use your hands like you mean it." },
  { label: "slouch", name: "Slouch", title: "Slump, and keep talking", line: "Lean, shift and sag, on purpose." },
  { label: "look-away", name: "Look away", title: "Read your notes out loud", line: "Don’t look at the lens at all." },
  { label: "hands-hidden", name: "Hands hidden", title: "Hide your hands, and keep talking", line: "In your pockets or under the desk. Hold still." },
];

const MEASURED: { name: string; of: (m: DeliveryMetrics) => string | number }[] = [
  { name: "Gestures a minute", of: (m) => m.gestureRate },
  { name: "Torso wander", of: (m) => m.postureDrift },
  { name: "Head wander", of: (m) => m.headStability },
  { name: "Eyes on the lens, %", of: (m) => m.eyeLinePct },
  { name: "Head height", of: (m) => m.headLift ?? "none" },
  { name: "Neck showing", of: (m) => m.neckGap ?? "none" },
];

interface DoneTake {
  label: TakeLabel;
  result: PresenceResult;
  frames: PoseFrame[];
}

export default function CalibratePage() {
  const router = useRouter();
  /** how far through what comes before the camera; past the end, the camera is what it is about */
  const [first, setFirst] = useState(0);
  const [camera, setCamera] = useState<"off" | "opening" | "on" | "failed">("off");
  /** the take that is on, once they are in the frame; null at the frame and once all four are done */
  const [take, setTake] = useState<number | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [done, setDone] = useState<DoneTake[]>([]);
  /** something about the take that has just been made, and whether it was kept */
  const [note, setNote] = useState<{ says: string; kept: boolean } | null>(null);
  const [copied, setCopied] = useState(false);

  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const sampler = useRef<PoseSampler | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  /** which press on Start the camera counts: one they have gone back from opens it for nobody */
  const asked = useRef(0);

  const teardown = useCallback(() => {
    asked.current++;
    if (timer.current) clearInterval(timer.current);
    sampler.current?.stop();
    sampler.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);
  useEffect(() => teardown, [teardown]);
  const on = camera === "on";
  /* Two steps back from the phone, nobody is touching it. */
  useEffect(() => (on ? holdAwake() : undefined), [on]);

  async function open() {
    const mine = ++asked.current;
    setCamera("opening");
    try {
      const [s, landmarker] = await Promise.all([
        navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" } }),
        loadPose(),
      ]);
      const el = video.current;
      if (mine !== asked.current || !landmarker || !el) {
        s.getTracks().forEach((t) => t.stop());
        return mine === asked.current ? setCamera("failed") : undefined;
      }
      stream.current = s;
      el.srcObject = s;
      await el.play().catch(() => {});
      setCamera("on");
    } catch {
      if (mine === asked.current) setCamera("failed");
    }
  }

  async function record() {
    const landmarker = await loadPose();
    if (!video.current || !landmarker || !stream.current) return;
    setNote(null);
    setLeft(TAKE_SECONDS);
    sampler.current = samplePose(video.current, landmarker);
    timer.current = setInterval(() => setLeft((s) => (s === null ? null : Math.max(0, s - 1))), 1000);
  }
  useEffect(() => {
    if (left === 0) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left]);

  function finish() {
    if (timer.current) clearInterval(timer.current);
    const frames = sampler.current?.stop() ?? [];
    sampler.current = null;
    setLeft(null);
    if (take === null) return;
    playSound("ding");
    const result = scorePresence(frames);
    if (!result.scorable) {
      /* No frames at all is ours (the video never arrived), not how they stood. */
      return setNote({ kept: false, says: frames.length === 0 ? "The camera never reached the engine. Reload the page and start again." : `Only ${result.usableFrames} usable frames. Fill the frame, head and shoulders, and go again.` });
    }
    const { label } = TAKES[take];
    setDone((d) => [...d.filter((x) => x.label !== label), { label, result, frames }]);
    if (result.metrics.postureDrift > WANDERED) return setNote({ kept: true, says: `You wandered ${result.metrics.postureDrift}, which usually means the phone did. Prop it, and do that one again.` });
    next();
  }

  /** On to the next one that has not been made, or to what they came to. */
  function next() {
    setNote(null);
    setTake((t) => {
      const from = t ?? -1;
      const after = TAKES.findIndex((x, i) => i > from && !done.some((d) => d.label === x.label));
      return after < 0 ? null : after;
    });
  }

  const recording = left !== null;
  const asking = first < FIRST.length;
  const finished = !asking && on && take === null && done.length === TAKES.length;
  const back = () => {
    if (recording) return;
    if (finished || (take !== null && done.length === TAKES.length)) return leave();
    if (take !== null) { setNote(null); return setTake(take > 0 ? take - 1 : null); }
    /* What comes before the camera is without one, and says nothing about one that is on. */
    if (first > 0) { teardown(); setCamera("off"); return setFirst((n) => n - 1); }
    leave();
  };
  function leave() {
    if (backRetraces(SETTINGS)) goBack();
    else router.push(SETTINGS);
  }

  const labeled: LabeledTake[] = done.map((d) => ({ label: d.label, metrics: d.result.metrics }));
  const proposal = finished ? proposeConstants(labeled) : null;
  const constants = proposal
    ? [
        `const GESTURE_ZONE: [number, number] = [${proposal.gestureZone[0]}, ${proposal.gestureZone[1]}];`,
        `const POSTURE_GOOD = ${proposal.postureGood};`,
        `const POSTURE_BAD = ${proposal.postureBad};`,
        `const HEAD_GOOD = ${proposal.headGood};`,
        `const HEAD_BAD = ${proposal.headBad};`,
        `const EYE_GOOD = ${proposal.eyeGood};`,
        `const EYE_BAD = ${proposal.eyeBad};`,
        `const NECK_GOOD = ${proposal.neckGood};`,
        `const NECK_BAD = ${proposal.neckBad};`,
      ].join("\n")
    : "";
  function copy() {
    navigator.clipboard?.writeText(constants).then(() => setCopied(true)).catch(() => {});
  }
  function download() {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            recordedAt: new Date().toISOString(),
            current: PRESENCE_CONSTANTS,
            proposal,
            takes: done.map((d) => ({ label: d.label, metrics: d.result.metrics, usableFrames: d.result.usableFrames, frames: d.frames })),
          },
          null,
          2
        ),
      ],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "presence-calibration.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  /* How far through: three asks, the frame, and four takes, and the one that is on as it goes. */
  const at = asking ? first : 3 + (on ? 1 : 0) + (take ?? (finished ? TAKES.length : 0)) + (recording ? 1 - left / TAKE_SECONDS : 0);
  const now = take === null ? null : TAKES[take];
  const ask = asking
    ? FIRST[first]
    : finished
      ? { title: "What it measured", line: "Do any of them again and the numbers follow." }
      : now
        ? now
        : camera === "failed"
          ? { title: "The camera didn’t start", line: "See that this site may use it, or try another browser." }
          : { title: "Step back until your head, shoulders and hands are in it", line: "" };

  const bar = <FlowBar onBack={back} label="Back" hidden={recording} progress={at / (FIRST.length + 1 + TAKES.length)} />;
  const words = (
    <div key={ask.title} className="rise">
      <h1 className="head">{ask.title}</h1>
      {ask.line ? <p className="tip mt-2">{ask.line}</p> : null}
    </div>
  );
  /* he is putting something together, from the first word of it to the last */
  if (asking) return (
    <Flow>
      {bar}
      <div className="flow-stands">
        <div className="flow-stands-words">{words}</div>
        <StandsOn pose="build"><Key onClick={() => setFirst((n) => n + 1)}>{FIRST[first].key}</Key></StandsOn>
      </div>
    </Flow>
  );
  return (
    <Flow>
      {bar}
      <FlowBody>
        {words}
        {/* The video is always in the page: the camera is attached to it before it is shown, and one that came later was a camera nobody was watching. */}
        <div className="frame" hidden={finished}>
          {/* until there is a picture he is in the place of it, looking over the edge */}
          {!on ? <span className="frame-him"><Demos pose={camera === "failed" ? "unplugged" : "build"} size="100%" /></span> : null}
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <video ref={video} autoPlay muted playsInline hidden={!on} />
          {on && take === null ? <Where /> : null}
          {recording ? <p role="timer" aria-label={`${left} seconds left`} className="frame-left">{left}</p> : null}
          {note ? <p role="alert" className="frame-note">{note.says}</p> : null}
        </div>

        {finished ? (
          <>
            <div className="mt-4">
              {TAKES.map((t, i) => (
                <KeyRow key={t.label} label={t.name} value={done.find((d) => d.label === t.label)?.result.metrics.presenceScore} action="Again" name={`Do ${t.name} again`} onClick={() => { setCopied(false); setTake(i); }} />
              ))}
            </div>
            <table className="bench">
              <thead><tr><th scope="col"><span className="sr-only">Measured</span></th>{TAKES.map((t) => <th key={t.label} scope="col">{t.name}</th>)}</tr></thead>
              <tbody>
                {MEASURED.map((row) => (
                  <tr key={row.name}>
                    <th scope="row">{row.name}</th>
                    {TAKES.map((t) => { const d = done.find((x) => x.label === t.label); return <td key={t.label}>{d ? row.of(d.result.metrics) : ""}</td>; })}
                  </tr>
                ))}
              </tbody>
            </table>
            <h2 className="section-head mt-8">For lib/presence.ts</h2>
            {proposal?.warnings.map((w) => <p key={w} role="alert" className="mt-2 text-body text-bad-ink">{w}</p>)}
            <pre className="tint mt-3 flex-none overflow-x-auto p-4 text-caption">{constants}</pre>
            <p className="mt-3 text-caption text-ink-2">Paste it over the constants there. The download has every raw frame, so other numbers can be tried without standing here again.</p>
          </>
        ) : null}
      </FlowBody>
      <Foot>
        {finished ? (
          <>
            <Key onClick={copy}>{copied ? "Copied" : "Copy the constants"}</Key>
            <Key tone="quiet" onClick={download}>Download everything</Key>
          </>
        ) : !on ? (
          <Key busy={camera === "opening"} onClick={() => void open()}>{camera === "failed" ? "Try again" : "Start the camera"}</Key>
        ) : take === null ? (
          <Key onClick={next}>I’m in it</Key>
        ) : note?.kept ? (
          <>
            <Key onClick={() => void record()}>Do it again</Key>
            <Key tone="quiet" onClick={next}>Keep it</Key>
          </>
        ) : (
          <Key busy={recording} onClick={() => void record()}>Record {TAKE_SECONDS} seconds</Key>
        )}
      </Foot>
    </Flow>
  );
}

/** Where to stand: a head and shoulders, drawn over the picture until they are in it. */
function Where() {
  return (
    <svg className="where" viewBox="0 0 300 300" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <circle cx="150" cy="112" r="52" />
      <path d="M38 300c0-72 44-112 112-112s112 40 112 112z" />
    </svg>
  );
}
