/**
 * On-device pose sampling (decisions 11 Aug, §1).
 *
 * MediaPipe Pose as a WASM task, ~30fps, entirely in the browser. The
 * video element is never recorded to a blob, never uploaded and never
 * stored — this module turns a live <video> into `PoseFrame`s, and
 * `presence.ts` turns those into five numbers. The five numbers are the
 * only thing that persists.
 *
 * Load is lazy and failure is honest: if the assets aren't staged (see
 * scripts/fetch-pose-assets.mjs) the mode toggle reports Voice + Video
 * as unavailable rather than recording video it can't measure.
 *
 * Two questions, two costs (#216). "Can this browser do it" is
 * `poseCapable`, answered from feature detection in a microsecond.
 * "Load the runtime" is `loadPose`, ~15MB of WASM and model plus a
 * delegate warm-up, and it is only paid once somebody has picked Voice
 * + Video. The toggle used to wait on the second to answer the first.
 */

import type { PoseFrame, Point } from "./presence";

/** MediaPipe Pose landmark indices we actually read. */
const LM = {
  nose: 0,
  leftEye: 2,
  rightEye: 5,
  leftEar: 7,
  rightEar: 8,
  mouthLeft: 9,
  mouthRight: 10,
  leftShoulder: 11,
  rightShoulder: 12,
  leftWrist: 15,
  rightWrist: 16,
} as const;

const ASSET_BASE = "/pose";
const MODEL_FILE = "pose_landmarker_lite.task";
const TARGET_FPS = 30;

interface Landmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

interface LandmarkerResult {
  landmarks: Landmark[][];
}

interface Landmarker {
  detectForVideo(video: HTMLVideoElement, timestampMs: number): LandmarkerResult;
  close(): void;
}

let cached: Promise<Landmarker | null> | null = null;

/** What the capability probe reads. Split out so the rule is testable. */
interface PoseEnvironment {
  hasWindow: boolean;
  hasUserMedia: boolean;
  hasWasm: boolean;
}

/**
 * The rule behind `poseCapable`, with its inputs handed in. WASM is the
 * one hard requirement: the runtime is a WASM task and there is no JS
 * fallback to load. A camera API with nothing to hand the frames to is
 * not a capability either. The GPU is deliberately NOT on the list,
 * because `loadPose` falls back to the CPU delegate when the GPU one
 * refuses, so a missing WebGL context costs frame rate, not the mode.
 */
export function poseCapableIn(env: PoseEnvironment): boolean {
  return env.hasWindow && env.hasUserMedia && env.hasWasm;
}

/**
 * Can this browser do on-device pose at all? Synchronous and free:
 * feature detection only, no bytes fetched. This is what the mode
 * toggle asks, so it answers as soon as it is drawn. A true here can
 * still turn into a null from `loadPose` (assets not staged, WASM
 * blocked by policy), and the caller handles that flip.
 */
/**
 * An iPhone, iPad or iPod: WebKit underneath every browser on them, the
 * in-app ones included (Instagram's, where testers open the link). An
 * iPad asking for the desktop site says Macintosh, and its touch points
 * give it away.
 */
export function appleMobileIn(ua: string, maxTouchPoints = 0): boolean {
  return /\b(iPhone|iPad|iPod)\b/.test(ua) || (/\bMacintosh\b/.test(ua) && maxTouchPoints > 1);
}

export function onAppleMobile(): boolean {
  try {
    return appleMobileIn(navigator.userAgent, navigator.maxTouchPoints);
  } catch {
    return false;
  }
}

/**
 * Which delegates to try, in order (#412). On an iPhone the GPU delegate
 * is not tried at all: it runs MediaPipe's WebGL2 graph in the same
 * graphics process that draws the page and decodes the camera, and the
 * one Voice + Video start testers made under collection took the page
 * down with it. The CPU delegate is slower and only costs frames.
 */
export function poseDelegates(appleMobile: boolean): ("GPU" | "CPU")[] {
  return appleMobile ? ["CPU"] : ["GPU", "CPU"];
}

/**
 * Whether a take can be Voice + Video on this device at all: the
 * recorder's rule (#412, #431), named so the screens that point at
 * Video (Settings' bench row, #446) ask the same question. Not with
 * Lite graphics, not on an iPhone or iPad for now, and only where the
 * pose runtime can load.
 */
export function videoOffered(lite: boolean): boolean {
  return poseCapable() && !lite && !onAppleMobile();
}

function poseCapable(): boolean {
  return poseCapableIn({
    hasWindow: typeof window !== "undefined",
    hasUserMedia:
      typeof navigator !== "undefined" &&
      typeof navigator.mediaDevices?.getUserMedia === "function",
    hasWasm:
      typeof WebAssembly === "object" &&
      typeof WebAssembly.instantiate === "function",
  });
}

/**
 * Load the task once per page. Repeated calls share the promise, and a
 * failed load is remembered as a failure rather than retried on every
 * recording — a browser without WASM support won't grow it mid-session.
 *
 * The model is fetched in parallel with the runtime import and the
 * WASM, then handed over as bytes: the three downloads used to run one
 * after another because the model URL was only opened inside
 * `createFromOptions`, after everything else had landed.
 */
export function loadPose(): Promise<Landmarker | null> {
  if (cached) return cached;
  cached = (async () => {
    try {
      const modelBytes = fetch(`${ASSET_BASE}/${MODEL_FILE}`).then(async (r) => {
        if (!r.ok) throw new Error(`pose model ${r.status}`);
        return new Uint8Array(await r.arrayBuffer());
      });
      const [vision, model] = await Promise.all([
        import("@mediapipe/tasks-vision"),
        modelBytes,
      ]);
      const fileset = await vision.FilesetResolver.forVisionTasks(ASSET_BASE);
      const create = (delegate: "GPU" | "CPU") =>
        vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetBuffer: model, delegate },
          runningMode: "VIDEO",
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
      // GPU first for the frame rate; CPU when there is no usable WebGL
      // context (a policy-locked desktop, some in-app browsers). Slower
      // is a mode that works, and null was a mode that didn't exist. On
      // an iPhone, CPU only (poseDelegates).
      const order = poseDelegates(onAppleMobile());
      let landmarker: Awaited<ReturnType<typeof create>> | null = null;
      for (const delegate of order) {
        try {
          landmarker = await create(delegate);
          break;
        } catch (e) {
          if (delegate === order[order.length - 1]) throw e;
        }
      }
      return landmarker as unknown as Landmarker;
    } catch {
      return null;
    }
  })();
  return cached;
}

function point(l: Landmark | undefined): Point | null {
  if (!l) return null;
  return { x: l.x, y: l.y, visibility: l.visibility ?? 1 };
}

export interface PoseSampler {
  /** Frames captured so far. The array is live — read it, don't keep it. */
  frames: PoseFrame[];
  /** Nothing is looked at while the recording waits, and the wait is off its clock: a frame's second is a second of what was said. */
  hold(): void;
  goOn(): void;
  stop(): PoseFrame[];
}

/**
 * Sample a live video element until stopped. `onFrame` fires with the
 * running frame list so what slipped can be read off a trailing window without
 * a second detection pass.
 */
/*
 * detectForVideo demands timestamps that only ever increase for the
 * LIFETIME OF THE LANDMARKER, and the landmarker is a page singleton.
 * The stamp therefore lives here, at module level: a second sampler
 * session that restarted its clock at zero handed the detector times it
 * had already seen, every call threw into the catch below, and the
 * session silently produced zero frames. First hit on /calibrate's
 * second take; the same failure awaited any second video recording in a tab.
 */
let lastDetectStamp = -1;

export function samplePose(
  video: HTMLVideoElement,
  landmarker: Landmarker,
  onFrame?: (frames: PoseFrame[]) => void
): PoseSampler {
  const frames: PoseFrame[] = [];
  let startedAt = performance.now();
  let heldAt: number | null = null;
  let raf = 0;
  let lastAt = -Infinity;
  let stopped = false;

  const tick = () => {
    if (stopped) return;
    raf = requestAnimationFrame(tick);
    if (heldAt !== null) return;

    const now = performance.now();
    if (now - lastAt < 1000 / TARGET_FPS) return;
    if (video.readyState < 2) return;
    lastAt = now;

    // Page-monotonic for the detector (the +1 guards rAF firing twice
    // inside one millisecond on a high-refresh display); the frame's
    // own `t` stays relative to this session, which is what
    // presence.ts means by "seconds since the rep started".
    const stamp = Math.max(lastDetectStamp + 1, Math.round(now));
    lastDetectStamp = stamp;

    let result: LandmarkerResult;
    try {
      result = landmarker.detectForVideo(video, stamp);
    } catch {
      return;
    }

    const lm = result.landmarks?.[0];
    const t = Math.max(0, now - startedAt) / 1000;
    // A frame with nobody in it is still a frame — recorded as empty so
    // "you walked out of shot" is measurable rather than invisible.
    frames.push(
      lm
        ? {
            t,
            nose: point(lm[LM.nose]),
            leftEye: point(lm[LM.leftEye]),
            rightEye: point(lm[LM.rightEye]),
            leftEar: point(lm[LM.leftEar]),
            rightEar: point(lm[LM.rightEar]),
            mouthLeft: point(lm[LM.mouthLeft]),
            mouthRight: point(lm[LM.mouthRight]),
            leftShoulder: point(lm[LM.leftShoulder]),
            rightShoulder: point(lm[LM.rightShoulder]),
            leftWrist: point(lm[LM.leftWrist]),
            rightWrist: point(lm[LM.rightWrist]),
          }
        : emptyFrame(t)
    );
    onFrame?.(frames);
  };

  raf = requestAnimationFrame(tick);

  return {
    frames,
    hold() {
      heldAt ??= performance.now();
    },
    goOn() {
      if (heldAt === null) return;
      startedAt += performance.now() - heldAt;
      heldAt = null;
    },
    stop() {
      stopped = true;
      cancelAnimationFrame(raf);
      return frames;
    },
  };
}

function emptyFrame(t: number): PoseFrame {
  return {
    t,
    nose: null,
    leftEye: null,
    rightEye: null,
    leftEar: null,
    rightEar: null,
    mouthLeft: null,
    mouthRight: null,
    leftShoulder: null,
    rightShoulder: null,
    leftWrist: null,
    rightWrist: null,
  };
}
