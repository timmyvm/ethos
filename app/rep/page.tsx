"use client";

import { setAudioSession } from "@/lib/audio-session";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { haptic, warmHaptics } from "@/lib/haptics";
import { firstScoredToday } from "@/lib/reminder-ask";
import { Paywall } from "@/components/LazyPaywall";
import type { PaywallAsk } from "@/components/Paywall";
import { MicBlocked, useMicBlock } from "@/components/PermissionHelp";
import type { DemosHandle } from "@/components/demos/Demos";
import { comeFrom, crossTo, isCrossing, leaveAt, leaveCopy } from "@/components/press/carry";
import { byKeys } from "@/components/press/engine";
import { still } from "@/components/press/still";
import { Flow, FlowBar, TOP } from "@/components/press/Flow";
import { CloseIcon } from "@/components/press/icons";
import { Player, useRecording } from "@/components/press/Player";
import { hushFloor } from "@/components/press/playing";
import { CameraKey } from "@/components/rep/CameraKey";
import { Kept } from "@/components/rep/Kept";
import { LeaveSheet } from "@/components/rep/LeaveSheet";
import { LevelKey, LevelSheet } from "@/components/rep/LevelKey";
import { inWhole, RecordKey, Topic, TopicComes, UnderKey } from "@/components/rep/Minute";
import { Reading } from "@/components/rep/Reading";
import { SelfView } from "@/components/rep/SelfView";
import { Booth, himIn, Room, type RoomSet } from "@/components/rep/Room";
import { Stage, STEPS } from "@/components/rep/Stage";
import { Think } from "@/components/rep/Think";
import { lieDown, pen, reached } from "@/components/rep/voice";
import { shapeOf, Warmup } from "@/components/rep/Warmup";
import { StreakMoment } from "@/components/StreakMoment";
import { SupportSheet } from "@/components/SupportSheet";
import { longestEarlierRun, momentShownOn, streakMoment, type StreakMomentView } from "@/lib/streak-moment";
import { useTester } from "@/lib/tester-client";
import { testerRecord } from "@/lib/tester-signal";
import { dayTurned, lastSpokeOn } from "@/lib/home";
import { roomForCamera } from "@/lib/graphics";
import { inAppBrowser } from "@/lib/in-app";
import { DAILY_GRANT } from "@/lib/metering";
import { FIRST_STILL_SENDS, reopensAt, takeOutcome, type TakeLink, type TakeOutcome, type TakeTap } from "@/lib/take-outcome";
import { useClockLabel } from "@/lib/time-label";
import { askAiConsent } from "@/lib/ai-consent";
import { keepScoredLeft, readScoredLeft, scoredUsedToday, type ScoredLeft } from "@/lib/scored-left";
import { poolHere } from "@/lib/pool";
import { backRetraces, goBack } from "@/lib/back";
import { useBrowser } from "@/lib/use-browser";
import { fetchGameRounds, fetchProfile, fetchRepSpine, fetchReps, type GameRoundRow, type RepRow, type RepSpine } from "@/lib/client-data";
import { bossWeekField } from "@/lib/boss";
import { lastBossIndex } from "@/lib/boss-fight";
import { longTopic } from "@/lib/cold-topics";
import { dropKept, keepTake, keepable, keptTakes, keptToday } from "@/lib/kept-take";
import { recordingName } from "@/lib/log";
import { syncCoins } from "@/lib/coin-sync";
import { COIN_PER_STREAK_DAY, COMEBACK_BONUS, isComebackTake } from "@/lib/coins";
import { rideTarget, type RideTo } from "@/lib/ride-win";
import { plateauLine, type TakeNow } from "@/lib/firsts";
import { ENVELOPE_RATE, parseEnvelope, sampleEnvelope, serializeEnvelope, VOICED_THRESHOLD, type Envelope } from "@/lib/envelope";
import { startCrowdNoise, type CrowdNoise } from "@/lib/crowd-noise";
import { localSessionState, sessionState } from "@/lib/auth";
import { syncFreezes } from "@/lib/freeze-sync";
import { liveTipAt, liveTipsFor, yieldsToCutIn } from "@/lib/live-tips";
import { loadPose, onAppleMobile, videoOffered, samplePose, type PoseSampler } from "@/lib/pose-client";
import { ringState, scorePresence, type PoseFrame, type PresenceResult, type RingState } from "@/lib/presence";
import { captureModeFor, readPrefs, writeCaptureMode, type CaptureMode } from "@/lib/prefs";
import { armReminder } from "@/lib/reminders";
import { writeSpokeHint } from "@/lib/spoke-hint";
import type { RewardMoment } from "@/lib/rewards";
import { rulesNoteForAnswer, rulesNoteTold, type RulesNote } from "@/lib/pause-rules";
import { heardIn, type Swap, type SwapStates } from "@/lib/say";
import { fetchSwapsForProof } from "@/lib/say-store";
import { FIRST_ASK, FIRST_LIVE, LATE_S, askOf, backLabel, defaultBack, goalOf, leaveSays, liveSays, lostAsked, micLostLine, newsBefore, overRecord, overSays, recordsBroken, slipSays, tipRooms, tooShort, withoutDone, type AboutMinute } from "@/lib/rep-screen";
import { yourLine } from "@/lib/your-line";
import { lineOf } from "@/lib/voice-line";
import { holdAwake as holdSoundAwake, silenceAll, unlockSound } from "@/lib/sound";
import { holdAwake } from "@/lib/wake-lock";
import { speechRecorder } from "@/lib/speech-recorder";
import { TAKE_START, takeNext, takeRuns, takeWanted, type Happened, type TakeState } from "@/lib/take-state";
import { computeStreak, repairAfterTake, repairState, type RepairState } from "@/lib/streak";
import { gameById, gameOfLessonId, gameOpen, gameXpMultiplier, needsPremium, type LevelN } from "@/lib/games";
import { dayKey } from "@/lib/days";
import { takenToday } from "@/lib/run-back";
import { cueDay, warmsUp } from "@/lib/carried-cue";
import { skipWarmup, useCarriedCue, warmupSkipped } from "@/lib/cue-store";
import { bestFor, ladderState, roundsToday } from "@/lib/ladder";
import { INTERVIEW_WINDOW, type StoppedBy } from "@/lib/round";
import { bestLine, CUT_IN_HOLD_S, firedCutIns, gameBestSnapshot, nextCutIn, pickLine, planCutIns, type CutInPlan, type GameBestSnapshot } from "@/lib/round-live";
import { repKey, resolveRepConfig, type RepConfig } from "@/lib/rep-config";
import { repHref } from "@/lib/rep-href";
import { isOnRecord } from "@/lib/life";
import { said as tellNoMore } from "@/lib/landed";
import { lateSeen, lateShow } from "@/lib/late-show";
import { LANDED_EVENT, clearInFlight, envelopeSeconds, holdOnScreen, isFinalReject, isInFlight, markInFlight, newOutboxId, outboxDelete, outboxPut, replayForm, sendWithRetry, whatCame, type OutboxRep } from "@/lib/rep-outbox";
import { stillWaiting, waitOn, waitOver, waitedOn } from "@/lib/on-wait";
import { keepTrying } from "@/lib/outbox-flush";
import { phoneAccount } from "@/lib/phone-session";
import { currentSession, ensureSession, sessionToken } from "@/lib/supabase-browser";
import type { AnalyzeResponse } from "@/app/api/analyze/route";
import { WAIT_START, nextWait, resendWait, type WaitState } from "@/lib/wait";
import { needsSupport } from "@/lib/support-line";
import { Results } from "@/components/result/ResultFlow";
import { safeBack, type MicLost } from "@/components/result/shared";

/**
 * The look camera's Presence (scripts/look-results.mjs, the #427 review):
 * a headless browser has no pose model, so a take never comes back with
 * Presence there and its two placements were never seen rendered. The
 * camera sets this before the page loads; nothing else does, so for
 * everyone else it is null and nothing changes.
 */
function cameraPresence(): PresenceResult | null {
  const set = (globalThis as { __ethosLookPresence?: PresenceResult }).__ethosLookPresence;
  return set && typeof set === "object" && set.scorable ? set : null;
}

const FRAME_SECONDS = 30;
/** Under the topic while the clock runs: a clock beside a microphone looks like being on air. And once it has run out. */
const THINK_SAYS = "The mic’s off until you press Talk.";
const THOUGHT_SAYS = "Whenever you’re ready.";

/**
 * What Demos cuts in with on a take that is not a game's (an old link can
 * ask for the interruption): Q&A's lines, the one set of them
 * (lib/games.ts). A game says its own (Interview's follow-ups).
 */
const CUT_IN_LINES = gameById("qa")?.cutInLines ?? [];

/**
 * getUserMedia failures that are about the camera itself, not a refused
 * permission: no camera, or another app (Teams, Zoom) holds it. With
 * Voice + Video on, these fall back to Voice rather than to the mic help.
 */
const CAMERA_DEVICE_FAILURES = new Set([
  "NotFoundError",
  "DevicesNotFoundError",
  "OverconstrainedError",
  "NotReadableError",
  "TrackStartError",
  "AbortError",
]);

/** A just-scored round's row: the stored recording's id, else its outbox key. */
function roundRowId(r: AnalyzeResponse, key: string | null): string {
  return r.repId ?? `local:${key ?? "take"}`;
}

/**
 * The game's rows with this round in. The read after a take may not hold
 * it yet (a save that failed, a read that beat the write), so it is added
 * from the answer itself, newest, once.
 */
function withRound(
  rows: GameRoundRow[],
  r: AnalyzeResponse,
  lessonId: string,
  key: string | null
): GameRoundRow[] {
  const id = roundRowId(r, key);
  if (rows.some((x) => x.id === id)) {
    return rows.map((x) => (x.id === id && !x.round ? { ...x, round: r.round ?? null } : x));
  }
  return [
    ...rows,
    {
      id,
      lesson_id: lessonId,
      created_at: new Date().toISOString(),
      stars: r.metrics.stars,
      ethos_index: r.ethosIndex,
      round: r.round ?? null,
    },
  ];
}

/** How long a take has run, in ms, on its own clock: it stands still while the take waits. */
const ran = (r: Take) => Math.max(0, (r.heldAt ?? performance.now()) - r.clock.startedAt);
/** The same in seconds, to the tenth below: never a second more than the clock on the screen says. */
const spoken = (r: Take) => Math.floor(ran(r) / 100) / 10;
/** The recorder hands over a second of sound at a time, and every third time the phone writes down all there is. */
const COPY_EVERY = 3;
/** What a take is a round of, if it is one: neither is kept part way, and neither waits (lib/take-state.ts). */
const kindOf = (cfg: RepConfig) => ({ game: !!gameOfLessonId(cfg.lessonId), boss: cfg.kind === "boss" });

type Phase =
  | "idle"
  | "frame"
  | "recording"
  | "analyzing"
  | "results"
  /* The mic refused or missing (PermissionHelp), said where the minute is. */
  | "error"
  /* After Stop, a take that did not come back scored: kept on this
     device or let go, on its panel at rest (lib/take-outcome.ts). */
  | "outcome";

/** What a take that did not come back scored ran into: the answer, as the outcome is worked out from it. */
interface TakeFailure {
  status: number;
  data: unknown;
  /** navigator.onLine when it failed. */
  online: boolean;
  /** Sends the ladder made. */
  tries: number;
  /** When it failed: a limit's time is said from here. */
  at: Date;
  /** The outbox held the take (outboxPut answered yes); false when only this screen's memory does. */
  held: boolean;
}

/** One take while the mic is hot: its devices, recorders and readings. */
interface Take {
  /** Its key from its first second (lib/rep-outbox.ts): the copy on the phone while they talk, one left part way and the one that is sent are the same recording. */
  id: string;
  /** What has been written down of it so far, one after another. */
  copied: Promise<unknown>;
  recorder: MediaRecorder;
  stream: MediaStream;
  ctx: AudioContext;
  raf: number;
  chunks: Blob[];
  crowd: CrowdNoise | null;
  /** Clears Demos's line 3.5s after he cut in. */
  interruptTimer: ReturnType<typeof setTimeout> | null;
  /**
   * The take's own clock: `performance.now()` at the recorder's `start`
   * event, so a cut-in's second is on the audio's clock, the one
   * Whisper's word times are read on (F2).
   */
  clock: { startedAt: number };
  /** Since when it has been waiting under a sheet, on the same clock; null while it runs. */
  heldAt: number | null;
  /** When Demos cuts in on this take, and what he said (lib/round-live.ts). */
  cutPlan: CutInPlan[];
  /** What he cuts in with: the game's lines, or Q&A's. */
  cutLines: readonly string[];
  /** Local-only video recorder. Its blob never touches the network. */
  videoRecorder: MediaRecorder | null;
  videoChunks: Blob[];
  sampler: PoseSampler | null;
  /**
   * Loudness envelope. The meter already computes RMS every frame;
   * this keeps it at a fixed rate on the take's clock so the engine can
   * ask whether a gap between two words was actually silent
   * (lib/envelope.ts `sampleEnvelope`).
   */
  envelope: number[];
  /** Takes off the listeners that end a take the phone stopped hearing (#412). */
  offWatch: (() => void) | null;
}

/**
 * Its first words come from this phone: today's practice turns over at its own
 * midnight and somebody's topics depend on what they told it. The server guessed
 * at both, and a wrong guess is a page thrown away in front of somebody. So the
 * server draws the recorder with no topic on it, and the rest is mounted here.
 */
export default function RepPage() {
  return (
    <Suspense fallback={<Blank />}>
      <RepDoor />
    </Suspense>
  );
}

function RepDoor() {
  return useBrowser() ? <RepScreen /> : <Blank />;
}

/** The recorder before it knows what it is for: the way out, rows of dots where a topic of the usual length will stand, and under them the booth, with the key down in it and a line nobody has said, so nothing jumps as it wakes. How long they will be asked for is not known yet, so no clock says. The cross is a link: nothing here can hear a press before the page has woken. */
function Blank() {
  const row = useRef<HTMLDivElement>(null);
  return (
    <Flow aria-busy="true">
      <FlowBar><Link href="/" aria-label="Back to Today" className="ico" style={{ position: "absolute", left: "var(--gutter)", top: TOP }}><CloseIcon /></Link></FlowBar>
      <TopicComes />
      <Booth className="rec-booth" rings>
        <Stage at="middle" pose="waiting" line={row} seconds={0} end={60} short showHim={false} />
        <RecordKey state="off" minute={{ seconds: 0, of: 60 }} />
      </Booth>
      <UnderKey />
    </Flow>
  );
}

function RepScreen() {
  const searchParams = useSearchParams();
  const router = useRouter();
  /* Held in a ref so `score` (stable, [] deps) reads the current one. */
  const routerRef = useRef(router);
  routerRef.current = router;
  const [premium, setPremium] = useState(false);
  /** The plan as it stands when a take's read lands. */
  const premiumRef = useRef(premium);
  premiumRef.current = premium;
  /**
   * The plan as read, for the game of the day's gate: null until the
   * read lands, and for good when it fails, because unknown is never
   * free (#353). `premium` above stays the resolver's answer.
   */
  const [plan, setPlan] = useState<boolean | null>(null);
  /*
   * The cue being carried (#477, lib/carried-cue.ts): this phone's copy
   * in the first frame, the account's once read. The ready recorder warms
   * up on it, and the results answer it and say the next one.
   */
  const carried = useCarriedCue();
  /*
   * Say it better (#507): the account's swaps and their test state, read
   * as the recorder opens for a take, so the results can show when this
   * take used one (the proof token, #509). A failed read is no proof,
   * never an error. Read below, after the result's own state.
   */
  const [sayData, setSayData] = useState<{ swaps: Swap[]; states: SwapStates } | null>(null);
  /* Skipped today on this phone: the tactic stands in its slot until tomorrow. */
  const [warmupGone, setWarmupGone] = useState(() => typeof window !== "undefined" && warmupSkipped(cueDay(new Date())));

  useEffect(() => {
    fetchProfile()
      .then((p) => {
        setPremium(p?.premium ?? false);
        setPlan(p?.premium ?? false);
      })
      .catch(() => {});
  }, []);

  /* The topic pool (#492): a lesson practice whose topic it drops speaks
     on the lesson's stand-in. This screen draws only in the browser
     (RepDoor), so the phone's answers are read in the first frame, once,
     and the topic holds still through the take. */
  const [pool] = useState(poolHere);
  // A lesson, a topic, the boss or a game: the address says which, and one
  // resolver answers all of it.
  const config = useMemo(
    () =>
      resolveRepConfig({
        lesson: searchParams.get("lesson"),
        boss: searchParams.get("boss"),
        topic: searchParams.get("topic"),
        tip: searchParams.get("tip"),
        item: searchParams.get("item"),
        game: searchParams.get("game"),
        q: searchParams.get("q"),
        level: searchParams.get("level"),
        mods: searchParams.get("mods"),
        premium,
        pool,
      }),
    [searchParams, premium, pool]
  );
  /* Your line (#532): the score to beat, from the recordings so far. The
     weekly boss has its own, last week's boss. */
  const lineFor = (rows: RepRow[]) => (config.kind === "boss" ? null : yourLine(rows));
  /**
   * The game this take is a round of, and its level (the games plan,
   * item 2), or null for anything else. The level is the link's
   * (repHref), clamped; a level the ladder has not opened goes back to
   * the open one once the ladder is read (below).
   */
  const game = config.level !== null ? gameOfLessonId(config.lessonId) : null;
  const level: LevelN | null = game ? config.level : null;
  /**
   * This account's game rounds (lib/client-data.ts `fetchGameRounds`):
   * the ladder, the bests and today's free round are read from them.
   * Null while the read is out, and when it failed: then the screen
   * draws the level on the link and says no best, never a guess.
   */
  const [gameRows, setGameRows] = useState<GameRoundRow[] | null>(null);
  /* The rows as they stand, for the result handler: before a take is
     scored they are the round's "before" (#53). */
  const gameRowsRef = useRef<GameRoundRow[] | null>(null);
  gameRowsRef.current = gameRows;
  const loadGameRounds = useCallback(
    () =>
      fetchGameRounds()
        .then(setGameRows)
        .catch(() => {}),
    []
  );
  const gameId = game?.id ?? null;
  /** Their very first: nothing is counted at them, there is no camera to choose, and Not now goes home. */
  const first = searchParams.get("first") === "1";
  /** What the row of dots comes to, in seconds. */
  const goal = goalOf(config, first ? searchParams.get("goal") : null);
  const goalRef = useRef(goal);
  goalRef.current = goal;
  /** They may go on past it, so reaching it is something they did, and is seen. A round only runs out. */
  const prize = goal < config.maxSeconds;
  const prizeRef = useRef(prize);
  prizeRef.current = prize;
  useEffect(() => {
    if (gameId) void loadGameRounds();
  }, [gameId, loadGameRounds]);
  const ladder = useMemo(
    () => (game && gameRows ? ladderState(gameRows, game.id) : null),
    [game, gameRows]
  );
  /** This screen's address at another level, everything else kept. */
  const levelHref = useCallback(
    (n: LevelN) =>
      repHref({
        game: game?.id,
        q: searchParams.get("q") ?? undefined,
        level: n,
        mods: searchParams.get("mods")?.split(",").filter(Boolean),
        back: searchParams.get("back") ?? undefined,
      }),
    [game, searchParams]
  );
  /**
   * The game of the day (the games plan, item 12): a Premium game is a
   * full round for a free account when it is today's free game and no
   * round of it was played today (lib/games.ts `gameOpen`). Any other
   * is not played, and nobody is let as far as a microphone to be told so:
   * its key in Games says it, and whoever comes by an old address goes there.
   * Read only once the plan is known to be free.
   */
  const locked =
    game !== null &&
    needsPremium(game) &&
    plan === false &&
    !gameOpen(game, {
      premium: false,
      dayKey: dayKey(new Date()),
      roundsTodayOfGame: gameRows ? roundsToday(gameRows, game.id) : 0,
    });
  /**
   * The best before this take (M4, #53): the snapshot the idle line
   * reads, and what the results compare the round against. Taken while
   * the take is not yet stored (idle, think time, recording), never
   * after, so a round never breaks its own best.
   */
  const [gameBestBefore, setGameBestBefore] = useState<GameBestSnapshot | null>(null);
  const gameBestBeforeRef = useRef<GameBestSnapshot | null>(null);
  /** The dev camera's `?cutinAt=3`: the first cut-in at that second (never in production). */
  const cutinAt =
    process.env.NODE_ENV !== "production" ? Number(searchParams.get("cutinAt")) || null : null;
  const cutinAtRef = useRef<number | null>(cutinAt);
  cutinAtRef.current = cutinAt;
  const [phase, setPhase] = useState<Phase>("idle");
  /**
   * The phone is being asked for its mic (or the camera is waking up): Record
   * has been pressed and is still down. It used to spring back up while the
   * device opened, so a press looked like it had not been heard.
   */
  const [opening, setOpening] = useState<"mic" | "camera" | null>(null);
  /** They asked to be offered half a minute first (Settings, Practice): a small key under the microphone, and never in place of it. */
  const [mayThink] = useState(() => readPrefs().frameStep);
  /** It has been long enough to say so: iOS's own question is up, or the camera's model is loading. */
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!opening) return setSlow(false);
    const t = window.setTimeout(() => setSlow(true), 700);
    return () => window.clearTimeout(t);
  }, [opening]);

  /* The screen stays awake while a take is spoken and scored (#440). An
     iPhone locks after 30 seconds by default, a locked phone hides the
     page, and a hidden page loses the mic: the take ended there with its
     end missing. A recorder holds the screen for its take. */
  const takeLive = phase === "recording" || phase === "analyzing";
  useEffect(() => (takeLive ? holdAwake() : undefined), [takeLive]);
  /* The sound kit stays awake from Stop's press while the take is scored
     (lib/sound.ts holdAwake, plan section 4): an iPhone does not promise
     to wake a context outside a tap, and a long analysis would outlast
     the kit's 10 s idle. Released as the results land, the idle clock
     then runs 10 s from there, past the score's last cue. */
  useEffect(() => (phase === "analyzing" ? holdSoundAwake() : undefined), [phase]);

  /* The snapshot of the best (M4): retaken whenever the rows or the
     level change before the take is stored, held from Stop until the
     next take is set up. */
  useEffect(() => {
    if (phase !== "idle" && phase !== "frame" && phase !== "recording") return;
    const snap =
      game && gameRows && level !== null ? gameBestSnapshot(gameRows, game.id, level) : null;
    gameBestBeforeRef.current = snap;
    setGameBestBefore(snap);
  }, [phase, game, gameRows, level]);

  /* A level the ladder has not opened (an old link, a hand-edited one)
     plays the open one: the rung is climbed, never typed (M3). */
  useEffect(() => {
    if (phase !== "idle" || !ladder || level === null || level <= ladder.open) return;
    router.replace(levelHref(ladder.open));
  }, [phase, ladder, level, levelHref, router]);

  /** Which upload attempt is in flight, so the wait can say so. */
  const [attempt, setAttempt] = useState(0);
  /** Where the route is with this take, and its words once they are in (#472). */
  const [wait, setWait] = useState<WaitState>(WAIT_START);
  /**
   * The next lesson is the SAME route, so Next.js keeps this component
   * mounted and every piece of state with it: without a reset the address
   * changed and the results of the last one stayed. The key carries the mods
   * too, so a push that drops or changes them resets.
   */
  const lessonKey = repKey(searchParams);
  const lessonKeyRef = useRef(lessonKey);
  const [seconds, setSeconds] = useState(0);
  const [frameLeft, setFrameLeft] = useState(FRAME_SECONDS);
  /*
   * How loud they are this frame (#219). A ref, not state: it goes straight
   * from the audio loop to his ears and the light round Stop, so this screen
   * never re-renders for audio. `peak` and `floor` track this take's own loud
   * and quiet so ordinary speech moves them on any mic, in any room.
   */
  const meterLevel = useRef(0);
  const meterPeak = useRef(0);
  const meterFloor = useRef(1);
  /** What the audio loop writes to: the row of dots, the key, him; and the pen that stands the dots up (components/rep/voice.ts). */
  const rowEl = useRef<HTMLDivElement | null>(null);
  const keyEl = useRef<HTMLButtonElement | null>(null);
  const him = useRef<DemosHandle | null>(null);
  const write = useRef<ReturnType<typeof pen> | null>(null);
  const halo = useRef(0);
  /** The recording on the wait, and him on the end of it: they come from the recorder, and the score takes them from here. */
  const takeRow = useRef<HTMLDivElement | null>(null);
  const perch = useRef<HTMLDivElement | null>(null);
  /** The room a game is played in, and whether he is on his way out of it: then he walks to the line, and is not slid along it. */
  const roomEl = useRef<HTMLDivElement | null>(null);
  const outOfRoom = useRef(false);
  const handOver = useCallback(() => {
    leaveAt("line", takeRow.current);
    leaveAt("him", perch.current?.querySelector(".demos"));
  }, []);
  /** The envelope of the recording being scored, drawn during the wait. */
  const [scoringWave, setScoringWave] = useState<number[]>([]);
  /** The line as it stood when they pressed Stop: the wait's spreads out from it. */
  const [stoodAt, setStoodAt] = useState<ReturnType<typeof reached> | null>(null);
  /**
   * The sheet over a take: whether they are leaving it, or starting it over, and the
   * take as it stood. `settled` is when it is on its way down; `left` when it was
   * Leave, and the page is on its way out.
   */
  const [asked, setAsked] = useState<{ about: "leave" | "over"; seconds: number; settled?: true; left?: true } | null>(null);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  /**
   * The support line (#562), for words that sound like somebody thinking of
   * harming themselves. It is up the moment they are in: the score can be a
   * minute behind them, and by then this page may have been left. One sheet
   * the whole time, so the score lands under it and never takes it out of a
   * hand that is on its way to the number. Closed, it is closed for this one.
   */
  const said = result?.transcript ?? wait.early?.transcript;
  const heavy = useMemo(() => needsSupport(said), [said]);
  const [supportClosed, setSupportClosed] = useState(false);
  const supporting = heavy && !supportClosed && (phase === "analyzing" || phase === "outcome" || phase === "results");
  const support = supporting ? <SupportSheet key="support" back={phase === "results" ? "results" : "wait"} onClose={() => setSupportClosed(true)} /> : null;
  /*
   * Say it better's read, again for every take the recorder opens to (the
   * #509 review): every take stored with a coach's pair saves that pair
   * (lib/db.ts saveRep), so a Retake, Practice 2 of 3 or the next lesson
   * that says the pair it was just given must find it here. Read once, the
   * screen never knew it, and Today's read then marked it heard: the
   * moment the proof exists for, lost for good. A read that fails keeps
   * the last one, with the swaps this screen has shown marked (onHeard).
   */
  const awaitingTake = result === null;
  useEffect(() => {
    if (!awaitingTake) return;
    let live = true;
    fetchSwapsForProof().then(
      (d) => live && setSayData(d),
      () => {}
    );
    return () => {
      live = false;
    };
  }, [awaitingTake]);
  /**
   * The outbox key the result on screen travelled under (0016): what a
   * tester's match answer is filed by (migration 0020), since the stored
   * recording's id may never come back.
   */
  const [resultKey, setResultKey] = useState<string | null>(null);
  /* Tester mode (docs/testers.md): only a tester's results ask the
     match question. Read on open, and again when a result lands if that
     read failed, so a phone that opened this offline still asks. */
  const tester = useTester(resultKey);
  /** The mic (or camera) was refused or absent; owns the error phase. */
  const [micBlock, setMicBlock] = useState<null | {
    video: boolean;
    missing: boolean;
  }>(null);
  /**
   * The recording that did not come back scored and is kept on this
   * device, held so Send it again can mean it (and the online listener,
   * and a limit's timer). Cleared the moment a result lands.
   */
  const pendingRef = useRef<{ form: FormData; outboxId: string | null } | null>(
    null
  );
  /** The outbox has it. Where it was refused (IndexedDB blocked or full) the take is only in this screen's memory, and every line says so (lib/take-outcome.ts). */
  const [takeHeld, setTakeHeld] = useState(true);
  /**
   * What the last take ran into after Stop (the premium-states plan, S2):
   * the answer it got, from which lib/take-outcome.ts works out the
   * title, the line, the tap and the links. Null when no take failed.
   */
  const [failure, setFailure] = useState<TakeFailure | null>(null);
  /** The browser's word on the network, so Send it again waits for it. */
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const read = () => setOnline(typeof navigator === "undefined" || navigator.onLine !== false);
    read();
    window.addEventListener("online", read);
    window.addEventListener("offline", read);
    return () => {
      window.removeEventListener("online", read);
      window.removeEventListener("offline", read);
    };
  }, []);
  /**
   * What just happened on this screen, said under the topic for as long as
   * nothing else has: a take stopped too soon to send, a kept one that goes by
   * itself. Cleared by the next Record.
   */
  const [justNow, setJustNow] = useState<AboutMinute | null>(null);
  /*
   * Stop's button goes with the take, so after a take too short to send
   * the focus would fall to the page: it lands on Record, which is the
   * next thing to do, and the screen's live region says why (below).
   */
  useEffect(() => {
    if (!justNow) return;
    const t = window.setTimeout(() => {
      if (document.activeElement && document.activeElement !== document.body) return;
      document.querySelector<HTMLButtonElement>('main button[data-record="start"]')?.focus({ preventScroll: true });
    }, 0);
    return () => window.clearTimeout(t);
  }, [justNow]);
  /* Come to with a keyboard, Record has it: Space already stops a recording, and could not start one. */
  useEffect(() => {
    if (!byKeys()) return;
    const t = window.setTimeout(() => {
      if (document.activeElement && document.activeElement !== document.body) return;
      document.querySelector<HTMLButtonElement>('main button[data-record="start"]')?.focus({ preventScroll: true });
    }, 700);
    return () => window.clearTimeout(t);
  }, []);
  /** Where the mic went before Stop (#412), on the wait's panel and the results. */
  const [lost, setLost] = useState<MicLost | null>(null);
  /** The address this session held, for a signed-out take's Sign in (`?email=`). */
  const heldEmail = useRef<string | null>(null);
  useEffect(() => {
    localSessionState()
      .then((s) => {
        if (s.email && !s.anonymous) heldEmail.current = s.email;
      })
      .catch(() => {});
  }, []);
  /** The screen's own read of the recordings: today's scored ones count the meter when no reply has. */
  const [repsRead, setRepsRead] = useState<RepRow[] | null>(null);
  /**
   * The streak's moment this screen owes (#480): set by the take that
   * made today count, kept through Retake, Practice N of 3 and Another
   * round, and played on the first exit that leaves (lib/result-steps.ts
   * `leaving`). Cleared once it has played.
   */
  const [owedMoment, setOwedMoment] = useState<StreakMomentView | null>(null);
  /** Where the idle screen's back was going when it stopped for an owed moment. */
  const [idleExit, setIdleExit] = useState<string | null>(null);
  /** Demos's line while he cuts in (F1); null while he listens. */
  const [cutIn, setCutIn] = useState<string | null>(null);
  /** his mouth is moving */
  const [talking, setTalking] = useState(false);
  /** the sheet of levels is up */
  const [choosing, setChoosing] = useState(false);
  /** The day after a miss, while two recordings can still keep it (lib/streak.ts): said over Record, and nowhere else. */
  const [repairOpen, setRepairOpen] = useState<RepairState | null>(null);
  /* Your line before the take, for the results (#532); none for the weekly boss. */
  const [lineBefore, setLineBefore] = useState<number | null>(null);
  /* Today's recordings before this take (#533): Run it back stops at the day's third. */
  const [takesBefore, setTakesBefore] = useState(0);
  /**
   * What the meter last said of today's scored recordings, and whose
   * (lib/scored-left.ts): read on open, and kept from each reply.
   */
  const [scoredLeft, setScoredLeft] = useState<ScoredLeft | null>(null);
  const [scoredFor, setScoredFor] = useState<string | null>(null);
  useEffect(() => {
    setScoredFor(phoneAccount());
    setScoredLeft(readScoredLeft());
  }, []);
  const [bests, setBests] = useState<RewardMoment[]>([]);
  /**
   * The first take under #476's pause rules, set beside one scored
   * before them (#491): one line under the delta saying the jump is
   * partly the rule's. Read off the history captured before the take,
   * so it is there from the results' first frame.
   */
  const [rulesNoteNow, setRulesNoteNow] = useState<RulesNote | null>(null);
  /* The coins this take's sync paid, for the header's "+1" or, on a
     comeback, "+3" (#535). Zero until the read is back, and for good
     when it fails: never a number the account did not write. */
  const [coined, setCoined] = useState(0);
  /* The first recording after a day without one (#535), read from the
     recordings before it at the results' first frame. */
  const [cameBackNow, setCameBackNow] = useState(false);
  /* The weekly boss's comparison (the YAY wave, plan row 13): your most
     recent earlier boss's Ethos, read from the recordings before the
     take; null for none, undefined when they could not be read. */
  const [bossBefore, setBossBefore] = useState<number | null | undefined>(undefined);
  /* Where a win would point (#536), read from the recordings before the take. */
  const [rideTo, setRideTo] = useState<RideTo | null>(null);
  /* The plateau's line (#538), read from the recordings before this take. */
  const [plateauNow, setPlateauNow] = useState<{ sentence: string; cue: string | null } | null>(null);
  /**
   * A game round's history (the games plan, items 5 and 6): the game's
   * rows as they stood BEFORE this take (`gameRows`, read when the game
   * opens and again after each round) and with this round in, for the
   * ladder on Tomorrow, the round count in the header and "Best round
   * yet". Null when the read failed: then nothing about the ladder is
   * said.
   */
  const [walkRows, setWalkRows] = useState<{ before: GameRoundRow[]; now: GameRoundRow[] } | null>(null);
  /**
   * What the phone knows at Stop (F7): the seconds Demos cut in at, from
   * the take's fired cut-ins, for the prints on its line. Null for a take this
   * screen did not stop (a replay from the outbox).
   */
  const waitRef = useRef<{ cutIns: number[] } | null>(null);
  // --- delivery feedback (§1) ---------------------------------------
  const [captureMode, setCaptureMode] = useState<CaptureMode>("voice");
  const [poseReady, setPoseReady] = useState<boolean | null>(null);
  /** They chose the camera and what reads it would not load: its key goes, and the line over Record says why (review, 25 Sep). */
  const [poseLoadFailed, setPoseLoadFailed] = useState(false);
  /** The app whose browser this is (Instagram's, from the GC link), or null (#412). It has a line of its own over the key, and the minute stands higher for it: whoever is carried here from the last page finds it so in the first frame. */
  const [inApp, setInApp] = useState<string | null>(() => (isCrossing("/rep") ? inAppBrowser(navigator.userAgent) : null));
  const [ring, setRing] = useState<RingState>("ok");
  /**
   * The sampler's live frame array, handed over once when sampling
   * starts. Held rather than copied: it's mutated in place at 30fps and
   * the overlay reads the last entry inside its own draw loop, so
   * pushing frames through React state would be 30 renders a second to
   * paint one canvas.
   */
  const [poseFrames, setPoseFrames] = useState<PoseFrame[] | null>(null);
  const [presence, setPresence] = useState<PresenceResult | null>(null);
  const [clipUrl, setClipUrl] = useState<string | null>(null);
  /** The recording itself, held locally so the results can replay it. */
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  /** And what is behind that address: a page may play a `blob:` address and never read one (lib/security-headers.ts), and what he heard is made again without its um from this. */
  const audioRef = useRef<Blob | null>(null);
  const [paywall, setPaywall] = useState<PaywallAsk | null>(null);
  const [repCount, setRepCount] = useState<number | null>(null);
  /** Those with enough in them to score. The account is asked for after the first of these: one too short for a number has nothing to put a name on. */
  const [onRecord, setOnRecord] = useState<number | null>(null);
  /** The stored list AFTER this recording landed, for the results'
   *  Since day one, which needs both ends. */
  const [repsNow, setRepsNow] = useState<RepRow[]>([]);
  /** Every recording after this one landed, a few columns each: the
   *  stars, the days spoken and the count, which the newest 90 rows
   *  stopped holding past 90 recordings. */
  const [spineNow, setSpineNow] = useState<RepSpine[]>([]);
  /** All that is read back once a recording has landed has been, or failed: what the results owe on the way out is known from here. */
  const [settled, setSettled] = useState(false);
  /**
   * For the save-progress wall (DECISIONS #134). Anonymity is read
   * AFTER the analysis, not on mount — recording 1 has no session until the
   * upload mints one, so a mount-time check would say "not anonymous"
   * on exactly the recording the wall exists for.
   */
  const [anon, setAnon] = useState(false);
  const [streakNow, setStreakNow] = useState(0);
  /** The repair as this take's results draw it (lib/streak.ts repairAfterTake), fixed at its first frame. */
  const [repairNow, setRepairNow] = useState<RepairState | null>(null);

  /** Voice, or voice and video: the last choice made for this kind of recording. */
  useEffect(() => {
    /* A first recording has no camera to choose, so a choice left on this phone is not asked for either. */
    setCaptureMode(first ? "voice" : captureModeFor(config.kind));
  }, [config.kind, first]);

  /**
   * Snapshot of where the user stood BEFORE this recording, captured on
   * mount. Without it the results screen can't say what changed, and
   * "what changed" is the only reward worth showing (DECISIONS #46).
   */
  const baselineRef = useRef<{
    reps: RepRow[];
    /** Every recording's spine, oldest first: the boss's last boss may sit past the newest 90 (`reps`). */
    spine: RepSpine[];
    /** Today already had a recording before this one. */
    didToday: boolean;
    /** How many recordings came before this one. */
    count: number;
    /** When it was read: a screen left open past midnight reads a new day (#416 review). */
    at: Date;
    /** The day after a miss, while two takes can keep it (lib/streak.ts repairState); null on any other day or unread. */
    repair: RepairState | null;
  } | null>(null);
  /** The baseline's "done today", only while it is still that day. */
  const doneToday = (b: { didToday: boolean; at: Date } | null) =>
    !!b && b.didToday && !dayTurned(b.at, new Date());

  /**
   * Can this browser do on-device pose? Feature detection, answered the
   * moment the choice is drawn (#216), and never by waiting for the ~15MB
   * that does it.
   *
   * Before paint (#431): the toggle shows only where Video can be had,
   * so on a phone that cannot, the screen Start lands on is drawn
   * without it from its first frame rather than losing it a frame later.
   */
  useLayoutEffect(() => {
    // A phone that crashed, or one with little memory, records Voice: the
    // camera and the pose model are the heaviest thing this screen can ask
    // of it (#412, lib/graphics.ts).
    const small = !roomForCamera();
    /* And on an iPhone or iPad for now (#412): every Voice + Video start
       testers made there under collection took the page down, the pose
       model alone adds about 110MB the page never gives back, and 80 of
       80 takes in the test were Voice. Back once a Video take is
       confirmed on an iPhone. */
    setInApp(inAppBrowser(navigator.userAgent));
    setPoseReady(videoOffered(small));
  }, []);

  /* Video not offered here: the take is Voice on this screen, and the
     saved preference stays as it was for a phone that can. */
  useEffect(() => {
    if (poseReady === false && captureMode === "voice_video") setCaptureMode("voice");
  }, [poseReady, captureMode]);

  /**
   * The runtime itself loads only once Voice + Video is the mode, and
   * it loads HERE, while the screen is being read, rather than after
   * the Rec tap. Same shared promise the recorder awaits, so a load
   * still in flight at Rec is joined, never repeated. If the load fails
   * (assets not staged, WASM blocked), the toggle reports it and the
   * mode drops back to Voice for this screen without touching the
   * saved preference, since the same person on a capable browser has
   * not changed their mind.
   */
  useEffect(() => {
    if (poseReady !== true || captureMode !== "voice_video") return;
    // Not on an iPhone (#412): the model loads at the Rec tap there, so
    // a screen that is only being read never holds it.
    if (onAppleMobile()) return;
    let live = true;
    loadPose()
      .then((p) => {
        if (!live || p) return;
        setPoseLoadFailed(true);
        setPoseReady(false);
        setCaptureMode("voice");
      })
      .catch(() => {
        if (!live) return;
        setPoseLoadFailed(true);
        setPoseReady(false);
        setCaptureMode("voice");
      });
    return () => {
      live = false;
    };
  }, [poseReady, captureMode]);

  /** One that was sent without them, on this screen for its show (lib/late-show.ts): it is in the rows already, and what stood before it is without it. */
  const lateId = searchParams.get("late");
  const lateRef = useRef(lateId);
  /** Settled once what stood before this recording is known, or cannot be. */
  const openedRef = useRef<Promise<void> | null>(null);
  useEffect(() => {
    const before = <R extends { id: string }>(rows: R[]) => (lateRef.current ? rows.filter((r) => r.id !== lateRef.current) : rows);
    openedRef.current = Promise.all([fetchReps().then(before), fetchRepSpine().then(before)])
      .then(async ([rows, all]) => {
        // Counted over every recording; the newest 90 rows are for the
        // records, which compare readings.
        setRepCount(all.length);
        setOnRecord(all.filter(isOnRecord).length);
        setRepsRead(rows);
        const plain = computeStreak(all.map((r) => new Date(r.created_at)));
        const opened = {
          reps: rows,
          spine: all,
          didToday: plain.didToday,
          count: all.length,
          at: new Date(),
          repair: null as RepairState | null,
        };
        baselineRef.current = opened;
        /* The freezes first (#39): a held freeze covers a missed day
           before two recordings are ever asked for it. Then the repair
           still open today, if any (closure.md row 14), which the line
           over Record says. A sync that fails says nothing of it. */
        const sync = await syncFreezes(all).catch(() => null);
        // A take that landed meanwhile has read everything again: its answer stands.
        if (baselineRef.current !== opened) return;
        const repair = sync ? repairState(all, sync.frozenDays) : null;
        opened.repair = repair;
        setRepairOpen(repair);
      })
      .catch(() => {});
  }, []);

  /** The mic while it is open: its devices, and what they have caught. Whether there is a take, and what becomes of it, is never worked out from this: `takeState` says. */
  const recRef = useRef<Take | null>(null);
  /** Where the take is. Only `happens` moves it. */
  const takeState = useRef<TakeState>(TAKE_START);
  /**
   * Everything that can happen to a take comes through here, and lib/take-state.ts says
   * what is to be done about it (`doing`, under the things it can do). `go` is which start
   * it is about, for whoever listens on behalf of one, a mic or a recorder: by the time it
   * speaks there may have been another. The answer is for those with a part of their own
   * in it: the one opening the mic, and the two ways off this screen.
   */
  const doing = useRef<(what: Happened, about?: { go?: number; lost?: MicLost | null }) => ReturnType<typeof takeNext>>(null!);
  const happens = useCallback((what: Happened, about?: { go?: number; lost?: MicLost | null }) => doing.current(what, about), []);
  /** When the take on this screen began, on the wall: what day it was, and never how long it ran. */
  const takeStartedAt = useRef(0);
  /** Off the take's clock, however long it has been waiting. */
  const unhold = (r: Take) => {
    if (r.heldAt === null) return;
    r.clock.startedAt += performance.now() - r.heldAt;
    r.heldAt = null;
  };
  const takeHref = useRef("/rep");
  /*
   * A take left past half a practice is kept (#551, docs/closure.md row
   * 10): what the screen would throw away when it is left mid-take goes
   * to this phone's kept store instead, until midnight, and Today offers
   * it as one row that scores it. Never a game's round, never the boss,
   * never under KEEP_FROM_S (lib/take-state.ts asks lib/kept-take.ts);
   * never sent without that tap.
   *
   * And while they talk it is written down there every few seconds, as if
   * they had just left: an app that is swiped away, a tab that is shut and a
   * battery that dies have nobody to ask, and used to take all of it without
   * a word. Every other way out takes the copy with it (`letGoCopy`).
   */
  const keepLeft = useCallback((r: Take) => {
    const seconds = spoken(r);
    const cfg = configRef.current;
    const blob = new Blob(r.chunks, { type: r.recorder.mimeType });
    if (blob.size === 0) return;
    const spokenAt = Date.now();
    const fields: Record<string, string> = {
      lessonId: cfg.lessonId,
      mode: cfg.kind,
      mods: cfg.mods.map((m) => m.id).join(","),
      xpMultiplier: String(cfg.xpMultiplier),
      /* Its voice only: a camera's frames are not kept. */
      captureMode: "voice",
      tzOffset: String(new Date(spokenAt).getTimezoneOffset()),
    };
    if (r.envelope.length > 0) {
      fields.envelope = serializeEnvelope({ levels: [...r.envelope], rate: ENVELOPE_RATE, clock: true });
    }
    const id = r.id;
    const at = new URL(takeHref.current, window.location.origin);
    at.searchParams.delete("kept");
    const owner = phoneAccount();
    r.copied = r.copied.then(() =>
      keepTake({
        id,
        href: `${at.pathname}${at.search}`,
        name: recordingName({ lesson_id: cfg.lessonId, mode: cfg.kind }),
        seconds,
        keptOn: dayKey(new Date(spokenAt)),
        rep: { id, createdAt: spokenAt, audio: blob, filename: `rep.${blob.type.includes("mp4") ? "mp4" : "webm"}`, fields, owner },
      })
    ).catch(() => {});
  }, []);
  /** It is on its way, or they let it go: there is nothing left part way. */
  const letGoCopy = useCallback((r: Take) => { r.copied = r.copied.then(() => dropKept(r.id)).catch(() => {}); return r.copied; }, []);
  /* The last one drawn, and never null once there was one: letting go of the
     camera has to find the element that is holding its frames (#412). */
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const holdVideo = useCallback((el: HTMLVideoElement | null) => { if (el) videoElRef.current = el; }, []);
  /* What this screen is for, except in the moment its address has become another
     recording's and the last one is still being let go of (a browser back half way):
     what was said was said for that one. */
  const configRef = useRef<RepConfig>(config);
  if (lessonKeyRef.current === lessonKey) configRef.current = config;
  const captureModeRef = useRef<CaptureMode>(captureMode);
  captureModeRef.current = captureMode;

  const teardown = useCallback(() => {
    const r = recRef.current;
    if (!r) return;
    r.offWatch?.();
    cancelAnimationFrame(r.raf);
    if (r.interruptTimer) clearTimeout(r.interruptTimer);
    // The camera's frames, let go with the camera (#412).
    if (videoElRef.current) videoElRef.current.srcObject = null;
    r.sampler?.stop();
    r.crowd?.stop();
    r.stream.getTracks().forEach((t) => t.stop());
    // The context outlives the fade-out of the crowd bed by design.
    setTimeout(() => void r.ctx.close().catch(() => {}), 400);
    recRef.current = null;
  }, []);

  /**
   * It stops here, and none of it is sent. One left or thrown away still ends for
   * tester collection: without the stop, every Start over read as a page that died
   * mid-take (#412).
   */
  const cut = useCallback((r: Take, away: { discarded: true } | null) => {
    testerRecord("record_stop", { ...away, seconds: spoken(r) });
    for (const recorder of [r.recorder, r.videoRecorder]) {
      try {
        if (recorder && recorder.state !== "inactive") recorder.stop();
      } catch {}
    }
    teardown();
  }, [teardown]);

  /** On to the wait: the line and he go there from where they are, and the rest of this screen goes from over it. */
  const goOnFrom = useCallback(() => {
    const flow = rowEl.current?.closest<HTMLElement>(".flow") ?? null;
    /* in a game's room he stands where the room has put him, and the room goes by itself (components/rep/Room.tsx) */
    const his = himIn(flow), stood = his ?? rowEl.current?.closest(".minute")?.querySelector(".demos");
    outOfRoom.current = !!his;
    leaveAt("line", rowEl.current);
    leaveAt("him", stood);
    leaveCopy(flow, rowEl.current, stood, roomEl.current);
  }, []);

  /** The recorder as it was before Record: the clock at nothing, and the line lying down. */
  const clear = useCallback(() => {
    lieDown(rowEl.current);
    setCutIn(null);
    setPoseFrames(null);
    setRing("ok");
    setSeconds(0);
    meterLevel.current = 0;
    meterPeak.current = 0;
    meterFloor.current = 1;
    setPhase("idle");
  }, []);

  /**
   * Send a recording to be scored.
   *
   * Split out of `stopRep` and handed a built form on purpose: a failure
   * can then offer the only thing worth offering, which is the same audio
   * sent again. Losing a minute of speaking to a bad minute of wifi is the
   * worst failure in the product.
   */
  const score = useCallback(async (
    form: FormData,
    outboxId: string | null,
    /** The recording this take was spoken for; defaults to the one on screen. */
    key: string = lessonKeyRef.current,
    /** What the server said of it already, where it was sent without this screen: nothing is sent again. */
    already: object | null = null
  ) => {
    // A take keeps uploading after the screen moves to another
    // recording (a browser back mid-scoring), so it is still stored,
    // but its answer never takes over the other recording's screen.
    const live = () => lessonKeyRef.current === key;
    /* It goes on sending behind whatever they went to, and what comes of it is said there. Nothing is felt for a screen that has gone. */
    const feel = (moment: "error" | "warning") => { if (takeState.current.at !== "gone") haptic(moment); };
    /* Before any await: the meter counts the take on the day it was sent. */
    const sentAt = Date.now();
    if (live()) {
      setPhase("analyzing");
      setTakeHeld(outboxId !== null);
      setFailure(null);
      setAttempt(0);
      setWait(WAIT_START);
      if (outboxId) waitOn(outboxId, key);
    }
    /* The sends the ladder made, said when it gives up ("failed 4 times"). */
    let tries = 0;
    /* A take that did not come back scored: kept on this device (the
       outbox holds it) or let go, said on its panel at rest with its
       cause and the next step (lib/take-outcome.ts). */
    const failed = (status: number, data: unknown) => {
      setFailure({
        status,
        data,
        online: typeof navigator === "undefined" || navigator.onLine !== false,
        tries: Math.max(1, tries),
        at: new Date(),
        held: outboxId !== null,
      });
      handOver();
      setPhase("outcome");
    };
    /* It may be on its way already, sent behind this page as it opened. Two of them would be scored twice, and could cost somebody their last score of the day: so this waits for that one, and shows what came of it. */
    let told = already;
    /** What came of one that landed behind this page, for its show here and nowhere else. Null where there is none to give, and then it is on its own page. */
    const showOf = (repId: string): object | null => {
      const show = lateShow(repId);
      if (!show) { pendingRef.current = null; routerRef.current.replace(`/rep/${repId}`); return null; }
      lateSeen(repId);
      /* what stood before it is without it, had the page read it already */
      lateRef.current = repId;
      const was = baselineRef.current;
      if (was) baselineRef.current = { ...was, reps: was.reps.filter((r) => r.id !== repId), spine: was.spine.filter((r) => r.id !== repId) };
      return show.answer;
    };
    if (outboxId && !already && isInFlight(outboxId)) {
      const came = await whatCame(outboxId);
      if (came?.repId) {
        tellNoMore([came]);
        if (!live() || !(told = showOf(came.repId))) return;
      }
    }
    if (outboxId) markInFlight(outboxId);
    try {
      // Anonymous-first (DECISIONS #15): attribute the recording if a session
      // exists or can be minted; never block the recording on auth. Asked for
      // on every try, and refreshed once if the server says it lapsed, so
      // a ladder of four never sends a token that ran out on the way.
      const token = (force?: boolean) =>
        force ? sessionToken(true) : ensureSession();
      // Three retries with backoff for the failures waiting can fix
      // (network drops, gateway 5xx). The blob is already in the outbox,
      // so even a closed tab loses nothing (lib/rep-outbox.ts).
      // A gateway's 502 is HTML, and parsing it used to throw, so the
      // JSON parser's complaint ("Unexpected token <") became the
      // sentence the user read. Ours are the only words that reach them.
      const outcome = told ? { ok: true as const, settled: true, status: 200, data: told as unknown } : await sendWithRetry(
        form,
        token,
        (n) => {
          tries = n + 1;
          if (!live()) return;
          setAttempt(n);
          // A resend starts the stages again; the words, the same audio's, stay.
          if (n > 0) setWait(resendWait);
        },
        undefined,
        // Each stage as the route reaches it, the words the moment they are in (#472).
        (event) => {
          if (live()) setWait((w) => nextWait(w, event));
        }
      );
      if (!outcome.ok && isFinalReject(outcome.status, outcome.data)) {
        // The server will never take this file (empty, unreadable, too
        // large, or a take the mic barely heard, #406). Keeping it would
        // resend it on every visit for good, so it goes, and the screen
        // says to record it again.
        if (outboxId) void outboxDelete(outboxId);
        if (!live()) return;
        pendingRef.current = null;
        /* Refused for good: felt as the error it is (#571). The audio is
           still in memory, so the panel plays what the mic caught. */
        feel("error");
        failed(outcome.status, outcome.data);
        return;
      }
      /* A resend of a take already stored hands back that recording
         (below); any other answer without its numbers is a server that
         failed, an empty body included (the audit's rec-empty). */
      const answered = outcome.ok && !!outcome.data;
      const dup = answered && (outcome.data as { duplicate?: boolean; repId?: string | null }).duplicate === true;
      if (!answered || (!dup && !(outcome.data as { metrics?: unknown }).metrics)) {
        if (!live()) return;
        pendingRef.current = { form, outboxId };
        /* Kept on this device, not scored yet: a warning, not an error (#571). */
        feel("warning");
        failed(answered ? 0 : outcome.status, outcome.data);
        return;
      }
      let data = outcome.data as object;
      // The outbox copy leaves only once the server confirmed the recording
      // is stored (or nothing was ever going to store it: local mode).
      if (outboxId && outcome.settled) void outboxDelete(outboxId);
      if (!live()) return;
      // A resend of a recording already stored (its first answer was
      // lost on the way back): the server hands back that recording, so
      // open it, judged read and all, rather than results of nothing.
      const stored = data as { duplicate?: boolean; repId?: string | null };
      if (stored.duplicate && stored.repId) {
        /* or its whole show, where it went behind them a moment ago (lib/late-show.ts) */
        const show = showOf(stored.repId);
        if (!show) return;
        data = show;
      }
      setResult(data as AnalyzeResponse);
      /* Your line as it stood before this take (#532), held from its
         first frame so the results' "over your line" never changes. */
      setLineBefore(lineFor(baselineRef.current?.reps ?? []));
      setTakesBefore(takenToday(baselineRef.current?.reps ?? [], new Date()));
      setCameBackNow(isComebackTake(baselineRef.current?.reps ?? [], new Date()));
      /* Over every recording (the spine), not the newest 90: a last boss
         past them read as none, so any boss with a star was a "first". */
      setBossBefore(lastBossIndex(baselineRef.current?.spine, (data as AnalyzeResponse).repId));
      setRideTo(rideTarget(baselineRef.current?.reps ?? [], premiumRef.current, new Date()));
      {
        const landed = data as AnalyzeResponse;
        const now: TakeNow = {
          durationS: landed.metrics.durationS,
          fillerCount: landed.metrics.fillerCount,
          repairCount: landed.metrics.repairCount,
          fillersPerMin: landed.metrics.fillersPerMin,
          fillers: landed.metrics.fillers,
          pauses: landed.metrics.pauses as TakeNow["pauses"],
          ethosIndex: landed.ethosIndex,
          scorable: landed.scorable !== false,
        };
        setPlateauNow(plateauLine(baselineRef.current?.reps ?? [], now));
      }
      /* The repair as the results draw it from its first frame (closure.md
         row 14): this take's own answer against the repair the screen
         held, so the tap never changes under a finger. The rows read back
         below are the truth every later screen uses. */
      const repairBefore = baselineRef.current?.repair ?? null;
      const repairPredicted = repairAfterTake(repairBefore, {
        scorable: (data as AnalyzeResponse).scorable,
        stored: !!(data as AnalyzeResponse).repId,
        at: new Date(),
      });
      setRepairNow(repairPredicted);
      /* The next take on this screen is judged from this one, whether or
         not the read below lands (the review: a failed read left the
         opening state, so the take that kept the day drew "One more"),
         and the line over the next Record says the same. A new baseline,
         so the screen's opening read, if still out, leaves it alone. */
      if (baselineRef.current && repairPredicted !== repairBefore) {
        baselineRef.current = { ...baselineRef.current, repair: repairPredicted };
        setRepairOpen(repairPredicted);
      }
      /* What the meter said of today's scored recordings, for this account
         and the day the take was spoken (lib/scored-left.ts): kept only
         when it is sure, so the count at the top never guesses. */
      const spokenOn = new Date(Number(form.get("recordedAt")) || sentAt);
      if (!told) void currentSession()
        .then((s) => {
          const kept = keepScoredLeft({ uid: s?.userId, at: spokenOn, judged: (data as AnalyzeResponse).judged });
          if (kept) {
            setScoredFor(kept.uid);
            setScoredLeft(kept);
          }
        })
        .catch(() => {});
      /* The first take under #476 beside one scored before it (#491),
         read off the history from before this take, in the same frame
         as the result, so nothing on the score moves when it lands. */
      setRulesNoteNow(rulesNoteForAnswer(data as AnalyzeResponse, baselineRef.current?.reps, rulesNoteTold()));
      const key = form.get("clientId");
      setResultKey(typeof key === "string" ? key : null);
      setWalkRows(null);
      setSettled(false);
      /* The line and Demos are where they were on the score's first frame. */
      handOver();
      setPhase("results");
      pendingRef.current = null;
      // Streak is derived from stored recordings, so read it back rather than
      // guessing — a recording that failed to persist shouldn't celebrate.
      const analyzed = data as AnalyzeResponse;
      /* A game round's rows: as they stood before the take, and read
         again with this round in (added here when the read does not hold
         it yet: a save that failed, a slow replica). The read is also the
         screen's rows from now on, so the next round here (Retake,
         Another round) draws the level, the best and today's free round
         from rows that hold this one. */
      const lessonId = String(form.get("lessonId") ?? "");
      const roundsBefore = gameRowsRef.current;
      /* A read that fails keeps the rows from before the take, with this
         round in (games review, finding 3): today's free round is then
         spent on this screen too, never offered again on stale rows. */
      const roundKey = typeof key === "string" ? key : null;
      const gameRead = lessonId.startsWith("game:")
        ? fetchGameRounds()
            .then((rows) => withRound(rows, analyzed, lessonId, roundKey))
            .catch(() => (roundsBefore ? withRound(roundsBefore, analyzed, lessonId, roundKey) : null))
            .then((now) => {
              if (now && live()) setGameRows(now);
              return now;
            })
        : Promise.resolve(null);
      Promise.all([fetchReps(), fetchRepSpine(), gameRead])
        .then(async ([reps, all, gameNow]) => {
          if (!live()) return;
          setRepsNow(reps);
          setRepsRead(reps);
          setSpineNow(all);
          // The streak and the freezes it earns count from day one.
          const dates = all.map((x) => new Date(x.created_at));
          // A failed freeze read rejects now; the streak's moment, the
          // coins still land on the plain streak.
          const synced = await syncFreezes(all).catch(() => null);
          const { streak, frozenDays, keptDays: kept } = synced ?? {
            streak: computeStreak(dates),
            frozenDays: [] as Date[],
            keptDays: [] as Date[],
          };
          /* The day after a miss, as the stored rows now stand: still open
             (one recording of 20+ words in), or kept by this one. Unread
             freezes say nothing of it. */
          const repairAfter = synced ? repairState(all, frozenDays) : null;
          if (!live()) return;
          // Only the take that made today count owes the streak's moment
          // (#480), once a day on this phone; a second take of the day
          // used to replay the roll and its chime. Read before the
          // baseline below takes this take in. A later take never clears
          // a moment still owed: it plays on the first exit that leaves.
          const owed = streakMoment({
            streak,
            before: { didToday: doneToday(baselineRef.current), repair: repairBefore },
            repDates: dates,
            frozenDays,
            keptDays: kept,
            repair: repairAfter,
            now: new Date(),
            shownOn: momentShownOn(),
            /* The best run and the day off earned only from a sync that read the
               days off: without them a run can look shorter than it was, and a
               best would be claimed that is not one. */
            ...(synced ? { longestEarlierRun: longestEarlierRun(dates, [...frozenDays, ...kept], new Date()) } : {}),
            ...(synced?.purchased !== undefined ? { freezes: { purchased: synced.purchased } } : {}),
          });
          if (owed) setOwedMoment(owed);
          setStreakNow(streak.current);
          /* Before the take: the snapshot, or, when it never landed, the
             rows read now without this round. */
          const gameBefore = gameNow
            ? (roundsBefore ??
              gameNow.filter((r) => r.id !== roundRowId(analyzed, typeof key === "string" ? key : null)))
            : null;
          if (gameNow && gameBefore) setWalkRows({ before: gameBefore, now: gameNow });
          // Re-arm the reminder now that today's practice is DONE. A
          // reminder armed this morning is still scheduled for this
          // evening; arming again cancels it and books tomorrow's
          // instead (lib/reminders.ts) — a nudge to do a thing you
          // already did teaches people to kill the channel.
          void armReminder({
            streak: streak.current,
            didToday: streak.didToday,
          });
          // Today, opened next, knows today is spoken from its first frame (#431).
          writeSpokeHint(lastSpokeOn(all));
          // The upload minted the session if there wasn't one, so this
          // is the earliest moment the answer is real.
          sessionState()
            .then((s) => setAnon(s.signedIn && s.anonymous))
            .catch(() => {})
            .finally(() => { if (live()) setSettled(true); });

          // One coin per day you spoke (§4), granted from the stored
          // recordings, so it heals rather than double-paying.
          syncCoins(reps.map((x) => new Date(x.created_at)))
            .then((c) =>
              setCoined(
                (c.granted.length > 0 ? COIN_PER_STREAK_DAY : 0) +
                  (c.cameBack.includes(dayKey(new Date())) ? COMEBACK_BONUS : 0)
              )
            )
            .catch(() => {});

          const before = baselineRef.current;
          if (before) {
            // before.reps is the history captured on mount — the true
            // "before", independent of whether this recording persisted.
            const roundNow = analyzed.round ?? null;
            /* The best the idle screen showed before Record (M4), held
               from Stop; the rows' own when it was taken at another
               level or never taken. */
            const bestSnap = gameBestBeforeRef.current;
            setBests(recordsBroken({
              scorable: analyzed.scorable,
              prior: before.reps,
              metrics: analyzed.metrics,
              ethosIndex: analyzed.ethosIndex,
              // M4: the level's best before this take against with it.
              gameBest:
                roundNow && gameNow && gameBefore
                  ? {
                      game: roundNow.game,
                      level: roundNow.level,
                      before:
                        bestSnap && bestSnap.game === roundNow.game && bestSnap.level === roundNow.level
                          ? bestSnap.best
                          : bestFor(gameBefore, roundNow.game, roundNow.level),
                      now: bestFor(gameNow, roundNow.game, roundNow.level),
                    }
                  : null,
            }));
          }
          // The next take on this screen (Retake, Go again, Practice N
          // of 3, Next lesson, Another round all keep it mounted) is
          // measured against the history that now holds this one, not
          // the one from when the screen opened: records, the streak
          // celebration and the stars are claimed once.
          baselineRef.current = {
            reps,
            spine: all,
            // Spoken today, whether or not the row was stored.
            didToday: true,
            count: all.length,
            at: new Date(),
            repair: repairAfter,
          };
          setRepairOpen(repairAfter);
        })
        // Unread, nothing is owed: a streak the screen could not read back is never celebrated.
        .catch(() => { if (live()) setSettled(true); });
    } catch {
      // Another recording is on screen now; the outbox copy (if held)
      // is what sends this take later.
      if (!live()) return;
      // The audio stays in hand AND in IndexedDB, which is what makes
      // the retry real even across a closed tab.
      pendingRef.current = { form, outboxId };
      /* Kept on the phone, not scored yet: a warning, not an error (#571). */
      feel("warning");
      failed(0, null);
    } finally {
      if (outboxId) clearInFlight(outboxId);
    }
  }, []);

  /** Send the kept take again (Send it again, the network back, a limit's time). */
  const resend = useCallback(() => {
    // Not over a take that is starting or live (#412).
    if (takeState.current.at !== "idle") return;
    const p = pendingRef.current;
    if (p) void score(p.form, p.outboxId);
  }, [score]);

  /*
   * Back online with a kept recording on screen: send it without being
   * asked. The button stays for the impatient.
   */
  useEffect(() => {
    if (phase !== "outcome") return;
    window.addEventListener("online", resend);
    return () => window.removeEventListener("online", resend);
  }, [phase, resend]);
  /* And where the trouble was a server's, as they look at Ethos again and every five minutes while they do. Here and not behind it (lib/outbox-flush.ts), so that when it does go it has its whole show. */
  const theirTrouble = phase === "outcome" && !!failure && (failure.status === 0 || failure.status >= 500);
  useEffect(() => (theirTrouble ? keepTrying(resend) : undefined), [theirTrouble, resend]);
  /* and nothing sends it behind them while it is what this page is about */
  useEffect(() => { const id = phase === "outcome" ? pendingRef.current?.outboxId : null; return id ? holdOnScreen(id) : undefined; }, [phase, failure]);

  /*
   * A limit (429) says when scoring opens again, and the take waits for
   * it: while this screen is open it sends itself at that time (Sends at
   * 3:40 pm). A guest's full ceiling waits for an account instead.
   */
  useEffect(() => {
    if (phase !== "outcome" || !failure || failure.status !== 429) return;
    const d = failure.data as { guestFull?: boolean; retryAfterS?: number } | null;
    if (d?.guestFull) return;
    const at = reopensAt(d?.retryAfterS ?? null, failure.at);
    if (!at) return;
    const t = setTimeout(resend, Math.min(2_147_483_647, Math.max(0, at.getTime() - Date.now())));
    return () => clearTimeout(t);
  }, [phase, failure, resend]);
  /* A time on the device's clock ("3:40 pm"), the padded form until mount. */
  const clockLabel = useClockLabel();

  /**
   * Stop the take and send it. `by` is who stopped it (F4): "you" for
   * the tap, "clock" for the cap's auto-stop, null when neither did (the
   * phone stopped hearing it), which the server reads off the length.
   * `lostNow` is where the mic went, if it went.
   */
  const stopRep = useCallback(async (r: Take, by: StoppedBy | null, lostNow: MicLost | null) => {
    const { go } = takeState.current;
    unhold(r);
    // The recording this take was spoken for, read before any await, so
    // a browser back while it stops files it under its own lesson.
    const key = lessonKeyRef.current;
    const cfg = configRef.current;
    const mode = captureModeRef.current;
    const live = () => lessonKeyRef.current === key;
    // When it was spoken: the outbox sends this with the take
    // (`recordedAt`), so a late upload still lands on this day.
    const spokenAt = Date.now();
    testerRecord("record_stop", { seconds: spoken(r) });
    setLost(lostNow);
    haptic("recordStop");
    /* The app's haptic engine, started now (plan 5.4): the record session
       or its idle shutdown can have stopped it, and a cold start makes the
       score's first star late or lost. */
    warmHaptics();
    waitRef.current = { cutIns: firedCutIns(r.cutPlan).map((c) => c.at) };
    /* The line goes on to the wait, and is this one: it is read off the same samples it was drawn from. */
    goOnFrom();
    setStoodAt(reached(r.envelope, goalRef.current, prizeRef.current));
    setScoringWave([...r.envelope]);
    setPhase("analyzing");
    setWait(WAIT_START);
    setSupportClosed(false);
    setAttempt(0);
    setCutIn(null);

    const blob = await new Promise<Blob>((resolve) => {
      const take = () =>
        resolve(new Blob(r.chunks, { type: r.recorder.mimeType }));
      // The mic went away mid-take (unplugged, permission revoked, the
      // OS took it): the recorder already stopped itself and holds the
      // take. Waiting for a second stop event would wait forever.
      if (r.recorder.state === "inactive") return take();
      r.recorder.onstop = take;
      // A recorder that never reports back still hands over what it caught.
      setTimeout(take, 3000);
      try {
        r.recorder.stop();
      } catch {
        take();
      }
    });
    if (live()) {
      audioRef.current = blob;
      setAudioUrl(URL.createObjectURL(blob));
    }

    // The loudness envelope, captured alongside the meter. This is what
    // lets the engine tell a silent gap from one the mic heard a sound
    // in — i.e. an "um" the transcript dropped.
    // On the take's clock (`clock`), so the server never stretches a
    // tail the page had no frames for over the whole take (engine R1).
    const envelope: Envelope = { levels: [...r.envelope], rate: ENVELOPE_RATE, clock: true };

    // Score the body before tearing the camera down. Everything below
    // this line is five numbers and a list of timestamps — the frames
    // themselves are dropped with the sampler.
    const frames = r.sampler?.stop() ?? [];
    const scored = frames.length > 0 ? scorePresence(frames) : cameraPresence();
    if (live()) setPresence(scored?.scorable ? scored : null);

    // The local clip, for Premium playback with markers. Held as an object
    // URL in this tab and nowhere else — never uploaded, never stored.
    if (r.videoRecorder && r.videoRecorder.state !== "inactive") {
      const clip = await new Promise<Blob>((resolve) => {
        const take = () => resolve(new Blob(r.videoChunks, { type: r.videoRecorder!.mimeType }));
        r.videoRecorder!.onstop = take;
        // A recorder that never reports back must not hold the take (#412).
        setTimeout(take, 3000);
        try {
          r.videoRecorder!.stop();
        } catch {
          take();
        }
      });
      if (clip.size > 0 && live()) setClipUrl(URL.createObjectURL(clip));
    }

    // Only this take's devices: if the screen moved on, they were let go
    // already and recRef may hold a newer take.
    if (recRef.current === r) teardown();

    {
      const ext = blob.type.includes("mp4") ? "mp4" : "webm";
      const fields: Record<string, string> = {
        lessonId: cfg.lessonId,
        mode: cfg.kind,
        mods: cfg.mods.map((m) => m.id).join(","),
        xpMultiplier: String(cfg.xpMultiplier),
        captureMode: mode,
        // The judged-tier allowance resets on the user's own calendar
        // day, not on UTC's (§3). The offset names the calendar; the
        // outbox's `recordedAt` (replayForm) names the moment, which is
        // what lands a resumed upload on the day it was spoken.
        tzOffset: String(new Date(spokenAt).getTimezoneOffset()),
      };
      if (envelope.levels.length > 0) {
        fields.envelope = serializeEnvelope(envelope);
      }
      if (scored?.scorable) {
        fields.delivery = JSON.stringify({
          metrics: scored.metrics,
          moments: scored.moments,
        });
      }
      if (cfg.topic) {
        fields.bossTopicId = cfg.topic.id;
        // Last week as the lobby counts it, so the delta names the take
        // its last-week slot shows across a clock change (finding 4).
        fields.bossWeek = bossWeekField(new Date(spokenAt));
      }
      /*
       * A game round says what it ran (the games plan, items 3 and 10):
       * its level, when Demos cut in and with what line, on the take's
       * own clock, and who stopped it. The server measures the round
       * from that and pays what ran: Interruption only when he cut in.
       */
      const roundGame = cfg.level !== null ? gameOfLessonId(cfg.lessonId) : null;
      if (roundGame && cfg.level !== null) {
        const cutIns = firedCutIns(r.cutPlan);
        fields.round = JSON.stringify({
          game: roundGame.id,
          level: cfg.level,
          cutIns,
          stoppedBy: by,
        });
        fields.xpMultiplier = String(
          gameXpMultiplier(roundGame, cfg.level, cutIns.length > 0, cfg.mods)
        );
      }

      // Into the outbox BEFORE the first upload attempt: from here the
      // recording survives a dead network, a killed tab, everything
      // short of clearing site data. It carries its owner, so a later
      // flush never sends it as whoever is signed in by then. Whose it is
      // is on the phone: the auth client, asked, goes to the network where
      // their token has run out, and with no signal that is half a minute
      // with the recording nowhere but on this screen.
      const owner = phoneAccount();
      const rep: OutboxRep = {
        id: r.id,
        createdAt: spokenAt,
        audio: blob,
        filename: `rep.${ext}`,
        fields,
        owner,
      };
      const held = await outboxPut(rep);
      /* the outbox has it, so it is not one left part way any more. A phone with no room for it there keeps what it had. */
      if (held) void letGoCopy(r);
      happens("handed", { go });
      if (held && owner === null) {
        // The first recording on this device: the upload mints its
        // session, and the held copy belongs to that session.
        await ensureSession().catch(() => null);
        const minted = await currentSession();
        if (minted) {
          await outboxPut({ ...rep, owner: minted.userId });
        }
      }
      await score(replayForm(rep), held ? rep.id : null, key);
    }
  }, [happens, teardown, score, letGoCopy]);

  /*
   * Today's "Score it" on a kept take (#551): `?kept=<id>` on this same
   * recording screen. The take goes into the outbox now, as Stop's would,
   * so it survives a dead network, leaves the kept store, and is scored
   * as if Stop had been tapped when it was left. A take past its midnight,
   * or already scored, is not there and the screen is the idle one.
   *
   * And the one this very screen was on when the page went from under it
   * (a reload, a phone that let the tab go; lib/on-wait.ts): the outbox has
   * it, so this is its wait again, and not a recorder that has never heard
   * of it. A resend the server had already stored opens that recording.
   */
  const keptId = searchParams.get("kept");
  const [wasOn] = useState(() => waitedOn(lessonKey));
  /** One the phone has had for a while, that they have just said yes to, or pressed Send on (lib/late-show.ts). */
  const sendId = searchParams.get("send");
  const keptRan = useRef(false);
  /** Finding it takes a moment, and what is on the screen for it is already the wait. */
  const [finding, setFinding] = useState(!!keptId || !!wasOn || !!lateId || !!sendId);
  useEffect(() => {
    if ((!keptId && !wasOn && !sendId) || keptRan.current) return;
    keptRan.current = true;
    void (async () => {
      const today = keptId ? keptToday(await keptTakes(), dayKey(new Date()), phoneAccount()) : null;
      const kept = today?.id === keptId ? today : null;
      const rep = kept?.rep ?? (wasOn ? await stillWaiting(wasOn) : sendId ? await stillWaiting(sendId, Infinity) : null);
      if (!rep) {
        /* it went by itself between the press and here, and what came of it is on the Log */
        if (sendId) return void routerRef.current.replace("/history");
        return setFinding(false);
      }
      /* Its own length and its own line, from when it was spoken. */
      const seconds = kept?.seconds ?? envelopeSeconds(rep.fields.envelope) ?? 0;
      takeStartedAt.current = rep.createdAt - seconds * 1000;
      setSeconds(Math.floor(seconds));
      setScoringWave(parseEnvelope(rep.fields.envelope ?? null)?.levels ?? []);
      setStoodAt(null);
      const held = kept ? await outboxPut(rep) : true;
      /* The kept copy goes only once the outbox holds the take: refused (IndexedDB blocked), it stays where it was. */
      if (kept && held) await dropKept(kept.id);
      audioRef.current = rep.audio;
      setAudioUrl(URL.createObjectURL(rep.audio));
      /* in one breath, or the empty recorder is drawn between the two while the phone writes it down */
      setFinding(false);
      setPhase("analyzing");
      await score(replayForm(rep), held ? rep.id : null);
    })();
  }, [keptId, wasOn, sendId, score]);
  /*
   * And one that was sent without them (lib/late-show.ts): its answer is here already, so
   * this is its show, against what stood before it. One that has been seen, or that is not
   * this phone's to show any more, is on its own page.
   */
  useEffect(() => {
    if (!lateId || keptRan.current) return;
    keptRan.current = true;
    const late = lateShow(lateId);
    if (!late) return void routerRef.current.replace(`/rep/${lateId}`);
    const { rep, answer } = late;
    void openedRef.current?.finally(() => {
      lateSeen(lateId);
      const seconds = envelopeSeconds(rep.fields.envelope) ?? 0;
      takeStartedAt.current = rep.createdAt - seconds * 1000;
      setSeconds(Math.floor(seconds));
      setScoringWave(parseEnvelope(rep.fields.envelope ?? null)?.levels ?? []);
      audioRef.current = rep.audio;
      setAudioUrl(URL.createObjectURL(rep.audio));
      setFinding(false);
      void score(replayForm(rep), null, lessonKeyRef.current, answer);
    });
  }, [lateId, score]);
  /* Which one that is, for as long as this screen is on it: the wait, and what came of it if that was not a score. */
  const onWait = phase === "analyzing" || phase === "outcome";
  useEffect(() => (onWait ? waitOver : undefined), [onWait]);
  /* One from before can land behind this screen (lib/outbox-flush.ts), and it spends a scored recording as any other does: the count at the top is read again. */
  useEffect(() => {
    const again = () => {
      setScoredLeft(readScoredLeft());
      fetchReps().then(setRepsRead).catch(() => {});
    };
    window.addEventListener(LANDED_EVENT, again);
    return () => window.removeEventListener(LANDED_EVENT, again);
  }, []);

  /*
   * Held, while a sheet asks about it: the recorder pauses, and what was
   * spoken so far is asked for at once, so a take left from here is kept
   * whole. The take's one clock stops with it (`heldAt`) and is moved on by
   * exactly as long as it waited, so the seconds on screen, the cap, the
   * loudness, what the camera saw and the words the server times all still
   * agree. A browser that cannot pause goes on recording, and its clock goes
   * on being true.
   */
  const hold = useCallback((r: Take) => {
    if (r.heldAt !== null) return;
    try {
      r.recorder.pause();
      if (r.recorder.state !== "paused") return;
    } catch {
      return;
    }
    r.heldAt = performance.now();
    r.sampler?.hold();
    try {
      r.recorder.requestData();
      r.videoRecorder?.pause();
    } catch {}
    meterLevel.current = 0;
    him.current?.level(0);
  }, []);
  /** Keep talking: the same take, from where it was. */
  const goOn = useCallback((r: Take) => {
    if (r.heldAt === null) return;
    try {
      r.recorder.resume();
      r.videoRecorder?.resume();
    } catch {
      /* It would not go on, so what was said is scored. */
      happens("lost", { lost: { at: ran(r) / 1000, why: "mic" } });
      return;
    }
    r.sampler?.goOn();
    unhold(r);
  }, [happens]);

  const startRep = useCallback(async () => {
    const { go } = takeState.current;
    setOpening(captureModeRef.current === "voice_video" ? "camera" : "mic");
    /* Pressed while they were thinking, he stays where he is, at the end of the line, until it is on. */
    setPhase((p) => (p === "frame" ? p : "idle"));
    write.current = pen(goalRef.current, prizeRef.current);
    setMicBlock(null);
    /* The screen said what the last take ran into; a new take is its own. */
    setJustNow(null);
    setFailure(null);
    setLost(null);
    setSeconds(0);
    // The Rec tap is the gesture that licenses audio for the whole
    // session: the stars' sounds minutes from now ride on it (#505).
    // No sound ever plays while the mic is hot (lib/sound.ts).
    unlockSound();
    /* The mic rule (the YAY wave, plan section 4): nothing sounds or
       buzzes between Record's press and the take's end. Whatever a
       score or a moment still has waiting is called off here, and the
       take's start is felt now, on the press, before the mic opens, so
       its motor never lands in the take's first frames. A recording of
       theirs that is playing stops as well: out of the speaker it would
       be heard as them. */
    silenceAll();
    hushFloor();
    haptic("recordStart");
    const cfg = configRef.current;
    let wantsVideo = captureModeRef.current === "voice_video";
    /* What this start has opened so far (#412): a throw after the device
       is open must not leave the mic live, a recorder running and a
       context open behind the ask for permission. */
    const opened: { stream?: MediaStream; recorder?: MediaRecorder; videoRecorder?: MediaRecorder | null; ctx?: AudioContext } = {};
    try {
      let stream: MediaStream;
      /* A take played a moment ago asked the phone for its speaker;
         a session left that way has no microphone (lib/audio-session.ts). */
      setAudioSession("auto");
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: wantsVideo
            ? { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" }
            : false,
        });
      } catch (e) {
        const name = e instanceof DOMException ? e.name : "";
        if (!wantsVideo || !CAMERA_DEVICE_FAILURES.has(name)) throw e;
        // The camera is missing or another app holds it; the mic may be
        // fine. Record with voice on this screen, and leave the saved
        // preference as it is (#216's rule for a pose load that fails).
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        wantsVideo = false;
        captureModeRef.current = "voice";
        setCaptureMode("voice");
      }
      opened.stream = stream;
      /* Put away while it was opening, an iPhone would record a page that is not there. */
      if (document.visibilityState === "hidden" && onAppleMobile()) happens("lost", { go });
      /* Not now, the cross, back to another recording, or gone altogether, while the
         phone was opening its mic: it is shut as it opens. It used to go on into Today
         and the Log, live and recording, with nothing on the screen to say so. */
      if (!takeWanted(takeState.current, go)) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      /*
       * The uploaded blob is built from the AUDIO TRACKS ONLY, never
       * from `stream`. This is the line that makes "video never leaves
       * your device" true rather than aspirational: recording the whole
       * stream would quietly ship a video file to Supabase storage the
       * moment someone flipped the toggle.
       */
      const audioOnly = new MediaStream(stream.getAudioTracks());
      // Speech at 32 kbps (#508): a quarter of the default's bytes to upload.
      const recorder = speechRecorder(audioOnly);
      opened.recorder = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size === 0) return;
        chunks.push(e.data);
        const r = recRef.current;
        if (r?.chunks !== chunks || chunks.length % COPY_EVERY !== 0 || !takeRuns(takeState.current, go)) return;
        if (keepable({ seconds: spoken(r), ...kindOf(configRef.current) })) keepLeft(r);
      };
      /* The take's clock (F2): a cut-in's second, the screen's clock, the
         cap and the envelope are all on the clock of the audio, which is
         the clock Whisper's word times are on. It starts with
         recorder.start() below, once the camera is up (games review,
         finding 1), and the envelope starts empty with it, so its first
         sample is the audio's first moment. The recorder records from
         start(), so its later "start" event never restarts the clock: on
         a Voice + Video take that event waits behind the camera's first
         inference, seconds into the audio (regression review, edges F1). */
      const clock = { startedAt: performance.now() };
      const envelope: number[] = [];
      // If the recorder stops on its own (the mic was unplugged or taken
      // mid-take), score what it caught now instead of leaving the take
      // to a Stop tap or the cap, which would wait on a stop that never
      // comes.
      recorder.addEventListener("stop", () => stoppedHearing());

      // A second, local-only recorder for playback with markers. Its
      // blob is held as an object URL and dropped when you leave.
      let videoRecorder: MediaRecorder | null = null;
      const videoChunks: Blob[] = [];
      if (wantsVideo && stream.getVideoTracks().length > 0) {
        try {
          videoRecorder = new MediaRecorder(stream);
          videoRecorder.ondataavailable = (e) => {
            if (e.data.size > 0) videoChunks.push(e.data);
          };
          opened.videoRecorder = videoRecorder;
        } catch {
          videoRecorder = null; // playback is a bonus, never the recording
        }
      }

      // Level meter. iOS Safari creates AudioContexts suspended even
      // inside a user gesture — resume explicitly.
      const ctx = new AudioContext();
      opened.ctx = ctx;
      void ctx.resume().catch(() => {});
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      src.connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      const tick = () => {
        const on = recRef.current;
        /* Waiting under a sheet: nothing is heard, and nothing is kept. */
        if (on && on.heldAt !== null) {
          on.raf = requestAnimationFrame(tick);
          return;
        }
        analyser.getByteTimeDomainData(data);
        let rms = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          rms += v * v;
        }
        rms = Math.sqrt(rms / data.length);
        // Adaptive gain for the DISPLAY only: the loudest moment so far
        // (decaying, so a shout does not flatten the next minute) sets
        // full scale and the quietest sets the floor. The envelope
        // below keeps the engine's fixed gain, which lib/envelope.ts
        // calibrates against itself.
        meterPeak.current = Math.max(meterPeak.current * 0.985, rms);
        meterFloor.current = Math.min(meterFloor.current * 1.01 + 0.0005, rms);
        const span = Math.max(meterPeak.current - meterFloor.current, 0.03);
        const above = Math.min(1, Math.max(0, (rms - meterFloor.current) / span));
        meterLevel.current = Math.sqrt(above);
        /* His ears and the light round Stop, straight to the page. */
        him.current?.level(meterLevel.current);
        halo.current += (meterLevel.current - halo.current) * 0.36;
        keyEl.current?.style.setProperty("--level", halo.current.toFixed(3));
        const r = recRef.current;
        if (r) {
          /* Demos cuts in mid-word (F1): on the first frame at or after
             his aim where this take's level clears the envelope's voiced
             line (the same fraction of its floor-to-speech range the
             engine hears a sound by), or at the window's end into a
             silence. Never after Stop: Stop claims the take first. */
          if (takeState.current.at !== "finishing" && r.cutPlan.length > 0) {
            const elapsed = (performance.now() - r.clock.startedAt) / 1000;
            const due = nextCutIn(r.cutPlan, elapsed, above >= VOICED_THRESHOLD);
            if (due) {
              due.at = Math.round(elapsed * 100) / 100;
              due.line = pickLine(r.cutLines, r.cutPlan.map((p) => p.line));
              /* No haptic: the mic is hot, and a phone's motor in the
                 silence he asks for is a sound the envelope hears as
                 yours (F1, F9b: a haptic here waits on the spike). */
              setCutIn(due.line);
              if (r.interruptTimer) clearTimeout(r.interruptTimer);
              r.interruptTimer = setTimeout(() => setCutIn(null), CUT_IN_HOLD_S * 1000);
            }
          }
          // Fixed-rate samples for the envelope, counted on the take's
          // clock: rAF varies with load and a frame-gated sample ran at
          // about 17Hz, while the engine needs an even 20Hz timebase to
          // line samples up against word timestamps.
          sampleEnvelope(
            r.envelope,
            performance.now() - r.clock.startedAt,
            Math.min(1, rms * 4),
            ENVELOPE_RATE
          );
          write.current?.(rowEl.current, r.envelope);
          r.raf = requestAnimationFrame(tick);
        }
      };

      const crowd = cfg.crowdNoise ? startCrowdNoise(ctx) : null;

      /* When Demos cuts in on this take (F1, M2): the level's windows, an
         aim drawn in the first half of each. The dev camera's
         `?cutinAt=3` sets the first one to that second. */
      const windows = cfg.cutIns.map(([lo, hi]) => [lo, hi] as [number, number]);
      const devAt = cutinAtRef.current;
      if (devAt !== null && devAt > 0 && windows.length > 0) windows[0] = [devAt, devAt];
      const cutGame = gameOfLessonId(cfg.lessonId);

      const rec: Take = {
        id: newOutboxId(cfg.lessonId),
        copied: Promise.resolve(),
        recorder,
        stream,
        ctx,
        raf: 0,
        chunks,
        crowd,
        interruptTimer: null,
        clock,
        heldAt: null,
        cutPlan: planCutIns(windows),
        cutLines: cutGame?.cutInLines.length ? cutGame.cutInLines : CUT_IN_LINES,
        videoRecorder,
        videoChunks,
        sampler: null,
        envelope,
        offWatch: null,
      };
      recRef.current = rec;
      waitRef.current = null;

      /*
       * A take the phone stopped hearing ends there (#412). iOS takes the
       * mic from a page that goes to the background (a notification
       * opened, another app), and the clock used to run on over silence
       * until Stop, so the take uploaded with its end missing (Alan,
       * 4 Nov; Mathias, 2 Nov). Now what was heard is scored, and #406's
       * guards turn away a take too short to score. Hidden counts only on
       * an iPhone or iPad, where hidden means the mic is gone; anywhere,
       * a track the system muted or ended does.
       *
       * When, on the take's own clock, and why as far as the page can
       * tell: it was left, or the track itself ended or went quiet. Who
       * took the mic it cannot know, so it never says.
       */
      const track = stream.getAudioTracks()[0];
      const stoppedHearing = () => {
        /* its camera is still loading: what is wrong with the mic, starting says (below) */
        if (takeState.current.at === "opening") return;
        happens("lost", { go, lost: { at: ran(rec) / 1000, why: document.visibilityState === "hidden" ? "hidden" : "mic" } });
      };
      const onLost = () => {
        const gone =
          track?.readyState === "ended" ||
          track?.muted === true ||
          (document.visibilityState === "hidden" && onAppleMobile());
        if (gone) stoppedHearing();
      };
      document.addEventListener("visibilitychange", onLost);
      track?.addEventListener("mute", onLost);
      track?.addEventListener("ended", onLost);
      rec.offWatch = () => {
        document.removeEventListener("visibilitychange", onLost);
        track?.removeEventListener("mute", onLost);
        track?.removeEventListener("ended", onLost);
      };

      // What the camera sees while they talk is everybody's: it is worked
      // out on the phone and costs nothing to serve.
      type Landmarker = NonNullable<Awaited<ReturnType<typeof loadPose>>>;
      let pose: { video: HTMLVideoElement; landmarker: Landmarker } | null = null;
      if (wantsVideo && stream.getVideoTracks().length > 0) {
        const video = videoElRef.current;
        const landmarker = await loadPose();
        // Called off while the runtime loaded: its devices went with it.
        if (!takeWanted(takeState.current, go)) return;
        if (video && landmarker) {
          video.srcObject = stream;
          await video.play().catch(() => {});
          if (!takeWanted(takeState.current, go)) return;
          pose = { video, landmarker };
        }
      }

      /* The take starts here, with the screen's clock (games review,
         finding 1). It used to start before the camera's model loaded,
         so a Voice + Video take carried seconds of audio the screen's
         clock never counted, and Speed rush and Interview were measured
         seconds late against the clock you saw. */
      recorder.start(1000);
      clock.startedAt = performance.now();
      envelope.length = 0;
      if (videoRecorder) {
        try {
          videoRecorder.start(1000);
        } catch {
          rec.videoRecorder = null; // playback is a bonus, never the recording
          opened.videoRecorder = null;
        }
      }
      rec.raf = requestAnimationFrame(tick);
      /* The body's frames start on the take's clock, after it: the
         seconds held and the seconds spoken read one clock, and the camera's
         first inference (seconds on a slow GPU) stalls a take already
         running, whose envelope marks the stall unheard (edges F1). */
      if (pose) {
        const sampler = samplePose(pose.video, pose.landmarker, (frames) =>
          setRing(ringState(frames))
        );
        rec.sampler = sampler;
        setPoseFrames(sampler.frames);
      }
      happens("opened", { go });
      takeStartedAt.current = Date.now();
      /* Where it is spoken, for a take kept when the screen is left (#551):
         by then the address is already the next screen's. */
      takeHref.current = `${window.location.pathname}${window.location.search}`;
      // A tester on consent version 3 (a no-op for everyone else).
      testerRecord("record_start", { video: captureModeRef.current === "voice_video" });
    } catch (e) {
      const { does } = happens("refused", { go });
      // Let go of whatever this start opened before it threw (#412).
      if (opened.stream && recRef.current?.stream === opened.stream) {
        try {
          if (recRef.current.recorder.state !== "inactive") recRef.current.recorder.stop();
          if (recRef.current.videoRecorder && recRef.current.videoRecorder.state !== "inactive") recRef.current.videoRecorder.stop();
        } catch {}
        teardown();
      } else {
        try {
          if (opened.recorder && opened.recorder.state !== "inactive") opened.recorder.stop();
          if (opened.videoRecorder && opened.videoRecorder.state !== "inactive") opened.videoRecorder.stop();
        } catch {}
        opened.stream?.getTracks().forEach((t) => t.stop());
        void opened.ctx?.close().catch(() => {});
      }
      // Refused after it was called off: nobody is there to be told, or buzzed.
      if (does !== "block") return;
      // A refusal and a missing device get the dedicated explainer
      // (browser-specific steps, a re-check button) rather than a
      // sentence and a shrug.
      const name = e instanceof DOMException ? e.name : "";
      const missing =
        name === "NotFoundError" ||
        name === "DevicesNotFoundError" ||
        name === "OverconstrainedError";
      setMicBlock({
        video: captureModeRef.current === "voice_video",
        missing,
      });
      // A start the mic refused, for tester collection (#412): iOS 26 can
      // refuse with Allow set until Safari is quit (webkit 319706).
      testerRecord("record_start", { video: captureModeRef.current === "voice_video", blocked: name || "unknown" });
      /* The mic refused the tap that asked for it (#571). */
      haptic("error");
      setPhase("error");
    } finally {
      if (takeState.current.go === go) setOpening(null);
    }
  }, [happens, teardown]);

  /* What is done about it, whatever happened: the one place a take starts, waits, stops or goes. */
  doing.current = (what, { go, lost: where = null } = {}) => {
    const r = recRef.current;
    const cfg = configRef.current;
    const kind = kindOf(cfg);
    const said = r ? spoken(r) : 0;
    const step = takeNext(takeState.current, what, { said, ...kind }, go);
    takeState.current = step.state;
    /** the sheet, if one is up, has nothing left to ask and goes down by itself */
    const settle = () => setAsked((a) => (a ? { ...a, settled: true } : a));
    switch (step.does) {
      case "think":
        setJustNow(null);
        setFrameLeft(FRAME_SECONDS);
        setPhase("frame");
        /* the small key goes with the press, and a keyboard is on the microphone, which is what is next */
        if (byKeys()) keyEl.current?.focus({ preventScroll: true });
        break;
      case "topic":
        setPhase("idle");
        break;
      case "open":
        void startRep();
        break;
      case "begin":
        setPhase("recording");
        break;
      case "shut":
        teardown();
        setOpening(null);
        /* pressed out of the half minute, and called off before the mic was on: the half minute is over all the same, and a cross that said "Back to the topic" went home */
        if (takeState.current.at === "idle") setPhase((p) => (p === "frame" ? "idle" : p));
        break;
      case "hold":
      case "ask":
        if (!r) break;
        if (step.does === "hold") hold(r);
        setAsked({ about: step.state.at === "leaving" ? "leave" : "over", seconds: said });
        break;
      case "goOn":
        if (r) goOn(r);
        break;
      case "score":
        settle();
        if (r) void stopRep(r, what === "stop" ? "you" : what === "cap" ? "clock" : null, where);
        break;
      case "short":
        /*
         * Stopped before there was anything to hear (#406): a tap on Record
         * by mistake, or a mic that never started. Nothing is sent, so no
         * slot is spent on it, and it is not an error: the ready screen stays as it was,
         * and where the clock is it says how long it ran and the one bar a
         * score has. The next Record clears it.
         */
        if (r) { void letGoCopy(r); cut(r, null); }
        pendingRef.current = null;
        haptic("warning");
        clear();
        setJustNow(tooShort(said));
        break;
      case "keep":
      case "drop":
        if (!r) break;
        if (step.does === "keep") keepLeft(r);
        else void letGoCopy(r);
        cut(r, { discarded: true });
        if (step.state.at === "gone") break;
        /* Leave: the sheet stands, and what is under it, until the page has gone. */
        if (what === "yes" && step.leaves) {
          setAsked((a) => (a ? { ...a, left: true } : a));
          break;
        }
        settle();
        clear();
        if (what === "lost") setJustNow(lostAsked({ seconds: said, ...kind }));
        break;
    }
    return step;
  };

  /**
   * Retake — same prompt, clean slate. The recording that just happened is
   * already stored and still counts; this is another attempt at the
   * same thing, not an undo.
   */
  const retake = useCallback(() => {
    setRepCount((n) => baselineRef.current?.count ?? n);
    setResult(null);
    setBests([]);
    setRulesNoteNow(null);
    // A streak's moment still owed stays owed (#480): the retake's exit plays it.
    setWalkRows(null);
    // The coin belongs to the take that earned it: the retake's score
    // step showed "+1" until its own coin read came back, or for good
    // when that read failed.
    setCoined(0);
    setSeconds(0);
    meterLevel.current = 0;
    meterPeak.current = 0;
    meterFloor.current = 1;
    setPresence(null);
    setRing("ok");
    setPoseFrames(null);
    setClipUrl((url) => {
      if (url) URL.revokeObjectURL(url);
      return null;
    });
    setPhase("idle");
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    if (lessonKeyRef.current === lessonKey) return;
    lessonKeyRef.current = lessonKey;
    // A take still in progress belongs to the recording the person left
    // (a browser back mid-take): it is let go, the way leaving the screen
    // does, so the mic is never on behind a Record button.
    happens("moved");
    configRef.current = config;
    setAsked(null);
    // The last recording's refused mic, failed upload and spent think
    // time are not this one's: a refusal left the next recording an idle
    // screen with no Record button and no help.
    setMicBlock(null);
    setFailure(null);
    setJustNow(null);
    setLost(null);
    pendingRef.current = null;
    setCutIn(null);
    setRepCount((n) => baselineRef.current?.count ?? n);
    setResult(null);
    setPresence(null);
    setBests([]);
    setRulesNoteNow(null);
    setWalkRows(null);
    setCoined(0);
    setSeconds(0);
    setRing("ok");
    setPoseFrames(null);
    meterLevel.current = 0;
    meterPeak.current = 0;
    meterFloor.current = 1;
    setClipUrl((url) => {
      if (url) URL.revokeObjectURL(url);
      return null;
    });
    setPhase("idle");
    window.scrollTo({ top: 0 });
  }, [lessonKey, config, happens]);

  /* Nothing teleports (DESIGN.md, 8): the line and Demos go from the recorder
     to the wait, and from there to whatever came of it, each time from exactly
     where they were. The score's builder takes them on the same way. */
  useLayoutEffect(() => {
    if (phase !== "analyzing" && phase !== "outcome") return;
    comeFrom("line", takeRow.current);
    comeFrom("him", perch.current?.querySelector<HTMLElement>(".demos") ?? null);
    if (outOfRoom.current && !still()) perch.current?.querySelector<HTMLElement>(".stage-body")?.animate(STEPS, { duration: 400, easing: "ease-in-out" });
    outOfRoom.current = false;
  }, [phase]);

  /* The half minute to think. At the end of it nothing starts: he comes back to the middle, and they begin when they press. */
  useEffect(() => {
    if (phase !== "frame" || opening) return;
    const t = setInterval(() => setFrameLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [phase, opening]);
  /* Its last three seconds are felt as each one shows (#571): the
     phone in a hand that is not looking knows the floor is coming. */
  useEffect(() => {
    if (phase === "frame" && frameLeft > 0 && frameLeft <= 3) haptic("countdownTick");
  }, [phase, frameLeft]);

  /* Timer + hard cap (the level's clock), read off the take's own clock
     (games review, finding 1): the seconds on screen, the cap's stop and
     the audio the server measures are one clock, so a round stopped at
     0:17 on screen ended at 0:17 in the take. */
  useEffect(() => {
    if (phase !== "recording") return;
    const cap = config.maxSeconds;
    const t = setInterval(() => {
      const r = recRef.current;
      if (!r) return;
      const s = Math.floor(ran(r) / 1000);
      setSeconds(Math.min(s, cap));
      /* one that does not wait goes on under the sheet, and the sheet says so */
      if (r.heldAt === null) setAsked((a) => (a && !a.settled && Math.floor(a.seconds) !== s ? { ...a, seconds: s } : a));
      if (s >= cap) happens("cap");
    }, 100);
    return () => clearInterval(t);
  }, [phase, happens, config.maxSeconds]);

  /* The screen has gone, and the mic with it, whatever it was doing. React does this once more than it happens in development, and then nobody has left: a recording that was let go of there is not drawn as one that still runs. */
  useEffect(() => {
    if (takeState.current.at === "gone") {
      takeState.current = { ...TAKE_START, go: takeState.current.go };
      if (rowEl.current?.dataset.live !== undefined) lieDown(rowEl.current);
      setPhase((p) => (p === "recording" ? "idle" : p));
    }
    return () => { happens("left"); };
  }, [happens]);

  // The local clip is the one artefact that could outlive the screen.
  // Revoking it on unmount is what makes "leave and it's gone" true.
  useEffect(() => {
    return () => {
      if (clipUrl) URL.revokeObjectURL(clipUrl);
    };
  }, [clipUrl]);
  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  /* A Premium game that is not this account's today is not played here: its key in Games says when it is. */
  useEffect(() => { if (locked && phase === "idle" && takeState.current.at === "idle") router.replace("/games"); }, [locked, phase, router]);
  /* The mic refused or missing: a page of its own, which stays while it is asked for again. */
  const mic = useMicBlock(phase === "error" ? micBlock : null, !!opening);

  if (phase === "results" && result) {
    return (
      <>
        <Results
          result={result}
          config={config}
          bests={bests}
          rulesNote={rulesNoteNow}
          presence={presence}
          tester={tester}
          resultKey={resultKey}
          wave={scoringWave}
          gold={stoodAt?.gold}
          clipUrl={clipUrl}
          audioUrl={audioUrl}
          audio={audioRef.current}
          premium={premium}
          coined={coined}
          comeback={cameBackNow}
          bossBefore={config.kind === "boss" ? bossBefore : undefined}
          rideTo={rideTo}
          plateau={plateauNow}
          anonymous={anon}
          repCountBefore={onRecord}
          line={config.kind === "boss" ? null : lineBefore}
          takesBefore={takesBefore}
          streakNow={streakNow}
          repair={repairNow}
          repsNow={repsNow}
          spineNow={spineNow}
          settled={settled}
          firstToday={firstScoredToday(baselineRef.current)}
          cueBefore={carried.state}
          onCue={carried.save}
          say={sayData}
          /* The swap the results just proved is heard on this screen too:
             its next take (Retake, Practice 2 of 3, the next lesson) proves
             from this read, and never proves the same swap twice (#509 review). */
          onHeard={(swap) => setSayData((d) => (d ? { ...d, states: heardIn(d.states, swap) } : d))}
          startedAt={takeStartedAt.current}
          walkRows={walkRows}
          streakMoment={owedMoment}
          onStreakShown={() => setOwedMoment(null)}
          onUpgrade={setPaywall}
          onRetake={retake}
          lost={lost}
          support={supporting}
        />
        {support}
        {paywall && (
          <Paywall
            {...paywall}
            // The results live only in this page's memory, so the way
            // back from the account doors or Checkout is the stored
            // recording (which reopens the sheet), or You before it is
            // stored. Never this live /rep address: it lands on an
            // empty Record screen.
            returnTo={result.repId ? `/rep/${result.repId}` : "/you"}
            onClose={() => setPaywall(null)}
            onUnlocked={() => {
              setPremium(true);
              setPlan(true);
              setPaywall(null);
            }}
          />
        )}
      </>
    );
  }

  /*
   * Where this recording came FROM, if anywhere (#258). A lesson sends
   * somebody out here and needs them back on its own last screen,
   * because the change it is about to show them is the whole lesson.
   * Same-origin paths only: a `back` that could point off the app would
   * be an open redirect wearing a query string. Their very first goes home.
   * Whoever goes there from this screen goes without a number: the results
   * read the address for themselves.
   */
  const backHref = first ? "/" : withoutDone(safeBack(searchParams.get("back")) ?? defaultBack(config));
  const placeBack = backLabel(backHref);
  const backName = placeBack === "Back" ? "Back" : `Back to ${placeBack}`;

  /* A moment still owed when the recorder is left from its idle screen
     (Practice 2 of 3 or Retake, then the way back without a take): it
     plays here too, on the way out (#480), and the back goes on. */
  if (idleExit !== null && owedMoment) {
    return (
      <StreakMoment
        moment={owedMoment}
        /* It stays drawn until the page it hands on to arrives (shown is
           already marked), so the recorder never flashes back between. */
        onContinue={() => router.replace(idleExit)}
      />
    );
  }

  /** Off this screen: back a step where the screen under it is the one it goes to (lib/back.ts), so that one is found as it was left, and in its place otherwise. A microphone they have finished with is never what the phone's own back opens. */
  const go = () => (backRetraces(backHref) ? goBack() : router.replace(backHref));
  const leave = () => (owedMoment ? setIdleExit(backHref) : go());
  /* The cross and Not now. With nothing said there is nothing to ask about; with something said they are asked. */
  const wayOut = () => { if (!happens("cross").leaves) return; if (backHref === "/") crossTo("/"); leave(); };
  /* The second key of the sheet: Leave, or Start over. */
  const yes = () => { if (happens("yes").leaves) leave(); };

  const live = phase === "recording";
  const video = captureMode === "voice_video" && !first;
  /*
   * Ready (#431): the day's first take, opened from Today or the reminder on a
   * day not yet spoken. The cue carried from an earlier day and not answered
   * yet (#477) is what this one is for, and one sentence of it is said out loud
   * before the topic comes. A second take, a game and the boss have their own.
   */
  const ready = searchParams.get("ready") === "1" && !game && config.kind !== "boss" && config.tips.length > 0;
  const cueToday = cueDay(new Date());
  const warmCue = ready && !first ? warmsUp(carried.state, cueToday) : null;
  /* Said, or skipped: it is over for today, and the key is the microphone. */
  const saidIt = () => {
    skipWarmup(cueToday);
    setWarmupGone(true);
    keyEl.current?.focus({ preventScroll: true });
  };
  const ask = first ? { ...askOf(config), tip: live ? FIRST_LIVE : FIRST_ASK } : askOf(config, warmCue);
  /* A question kept back until Record (Interview, levels 2 and 3), and a topic
     that goes when they start (no notes): the condition is the whole point, so
     the place it stood says where it is. */
  const topics = { before: config.revealOnRecord ? "The question comes when you press Talk" : ask.topic, during: config.hidePrompt ? "From memory now" : ask.topic };
  const topicNow = live ? topics.during : topics.before;

  /* A tip yields to Demos: from a second before he may cut in until his line is gone (F1). On somebody's very first there are none but the last: they were told to just talk. */
  const cutPlan = live ? (recRef.current?.cutPlan ?? []) : [];
  const tactics = liveTipsFor({ game: game?.id, tips: first ? [] : config.tips });
  const tipNow = live && !yieldsToCutIn(seconds, cutPlan) ? liveTipAt(seconds, goal, video, tactics) : null;
  /* in a room it is the room that says it, and nothing stands under the question while they talk */
  const goesOn = first ? FIRST_LIVE : config.kind === "boss" ? (config.tips[0] ?? ask.tip) : ask.tip;
  const tip = live && game ? "" : live
    ? liveSays({ seconds, goal, cap: config.maxSeconds, tip: tipNow, line: goesOn })
    : ask.also || ask.tip;

  /* Today's scored recordings, on a plan read as free: from the last reply for
     this account and day, else today's rows in this screen's own read. */
  const usedToday = scoredUsedToday({ entry: scoredLeft, uid: scoredFor, now: new Date(), rows: repsRead });
  const left = !first && plan === false && !premium && usedToday !== null ? DAILY_GRANT - usedToday : null;

  /* The take that did not come back scored, in words (lib/take-outcome.ts). */
  const outcome: TakeOutcome | null =
    phase === "outcome" && failure
      ? takeOutcome({
          status: failure.status,
          data: failure.data,
          online: failure.online && online,
          tries: failure.tries,
          now: failure.at,
          seconds,
          email: heldEmail.current,
          clock: clockLabel,
          held: failure.held,
        })
      : null;
  /* One nobody will ever score is not kept, so there is nothing to look after:
     it is the recorder again, and what happened is said where the minute is. */
  const lostOne = outcome && !outcome.kept ? outcome : null;
  const keptOne = outcome?.kept ? outcome : null;
  /*
   * Record a new one: back to the ready screen; the kept take stays in
   * the outbox and sends itself, and the screen says so (the review: a new
   * take left the first to spend a scored recording without a word).
   */
  const recordNew = (stillSends: boolean) => {
    pendingRef.current = null;
    setFailure(null);
    setJustNow(stillSends ? FIRST_STILL_SENDS : null);
    setSeconds(0);
    setPhase("idle");
  };
  const onTap = (t: TakeTap) => {
    if (t.kind === "send") resend();
    else if (t.kind === "agree") void askAiConsent("recorder").then((yes) => yes && resend());
  };
  /* One only this screen holds has been asked about by then, and goes (components/rep/Kept.tsx). "Back to Today" goes there. */
  const onLink = (l: TakeLink) => (l.kind === "leave" ? leave() : recordNew(l.kind === "record"));

  const press = () => { happens("record"); };
  /* What there is of it to see: nothing, where nobody could be heard in it. And how tall it stands where he does. */
  const lostWave = lostOne && lostOne.cause !== "unheard" ? scoringWave : null;
  const lostUnder = lostWave?.length ? Math.max(...lineOf(lostWave).slice(-11, -2)) : 0;
  const about: AboutMinute | null = justNow ?? (lostOne ? { title: lostOne.title, line: lostOne.body } : null);
  const mail = lostOne?.links.find((l) => l.kind === "email");
  const over = overRecord({
    waiting: opening && slow ? opening : null,
    online,
    thinking: phase === "frame",
    noVideo: poseLoadFailed && !first,
    video,
    news: repCount === 0 && !first,
    inApp,
    crowdNoise: config.crowdNoise,
    repair: repairOpen,
    spent: left === 0 && !!game,
    best: bestLine(gameBestBefore),
  });
  /** The sentence before the topic, while it is up. */
  const warming = warmCue && !warmupGone && !live && !opening && !about ? warmCue : null;
  /*
   * Half a minute to think (DECISIONS #35), for whoever has asked to be offered one: not on somebody's
   * very first, where there is one thing to do, and not in a game, whose question is its whole condition.
   * It is the same page with the three things to do written out and a clock; the microphone never moves.
   */
  const thinking = phase === "frame", thinks = thinking && frameLeft > 0;
  const offersThink = mayThink && !first && !game && !live && !opening && !thinking && !warming;
  const things = warmCue ? [ask.tip, ...config.tips.slice(0, 2)] : config.tips.slice(0, 3);
  /* what they should know before they press. In a room it is said over the key, and in the booth under the clock. Nothing is while they talk. */
  const note = {
    kind: live ? undefined : warming ? "none" : over.kind,
    over: live || warming ? "" : over.privacy ? <><span className="whole">{over.text}</span> <Link href="/privacy" className="text-link">Privacy</Link></> : over.text,
  };
  /* What the last one came to, or what this one will not come to: where the advice is, and there is never both. */
  const spent = newsBefore({ left, game: !!game, boss: config.kind === "boss" });
  const notThis = live || opening || thinking ? null : spent;
  /*
   * Everything that will stand over the booth, before they talk and while they do, whichever of the two it is now: so it is as
   * tall on both sides of Talk, and the clock they are looking at as they start to speak is where it was. What a round does
   * not say while they talk keeps its room all the same.
   */
  const atRest = first ? FIRST_ASK : ask.also || ask.tip;
  const before = { topic: topics.before, tips: [atRest, ...(spent ? [spent] : [])] };
  const during = { topic: topics.during, tips: game ? [atRest] : [...tipRooms(goesOn, goal, config.maxSeconds), ...tactics.filter((t) => t.video === undefined || t.video === video).map((t) => liveSays({ seconds: 0, goal, cap: config.maxSeconds, tip: t.text, line: goesOn }))] };
  const news = live ? null
    : about ? <p data-news="last"><b className="whole font-semibold text-ink">{about.title}.</b> {inWhole(about.line, true)}{mail ? <>{" "}<a href={mail.href} className="text-link whitespace-nowrap">{mail.label}</a></> : null}</p>
    : notThis ? <p data-news="spent">{inWhole(notThis)}</p> : null;

  const reading = phase === "analyzing" || finding;
  /*
   * A game is this screen with a room round it (components/rep/Room.tsx): the whole phone is
   * the room, with a clock and a Demos of its own, and the stage has only the line. It is there
   * wherever the round is, and what comes after Stop, a kept one and a blocked mic are the
   * white page they are for every recording.
   */
  const room: RoomSet | null = game && level !== null && !reading && !keptOne && !mic
    ? { game: game.id as RoomSet["game"], level, cap: config.maxSeconds, state: live ? "live" : opening ? "opening" : "ready", seconds: live ? seconds : 0, cutIn, talking: !!cutIn && talking, held: !!asked || choosing, voice: meterLevel, seen: live && video }
    : null;

  return (
    <>
      {/* `data-live` from the press on Record to the end of the take: nothing
          anywhere in the app is felt while it is there (PressRoot.tsx). */}
      <Flow data-live={live || opening ? "" : undefined} data-room={room?.game} data-dark={room ? "" : undefined}>
        <Room ref={roomEl} set={room} />
        {reading ? (
          <Reading
            key={lessonKey}
            levels={scoringWave}
            seconds={seconds}
            from={stoodAt}
            boss={config.kind === "boss"}
            wait={wait}
            attempt={attempt}
            /* One whose mic went before Stop says when (#412, the premium-states plan). */
            lost={lost ? micLostLine(lost) : null}
            cuts={waitRef.current?.cutIns ?? []}
            onLeave={leave}
            leaveLabel={first ? "Go to Today" : backName}
            held={takeHeld}
            row={takeRow}
            perch={perch}
          />
        ) : keptOne ? (
          <Kept outcome={keptOne} levels={scoringWave} seconds={seconds} audioUrl={audioUrl} asks booth onLeave={leave} leaveLabel={backName} onTap={onTap} onLink={onLink} row={takeRow} perch={perch} />
        ) : mic ? (
          <MicBlocked {...mic} onAgain={press} onLeave={wayOut} leaveLabel={backName} />
        ) : (
          <>
            {/* The way out stays while the mic is hot, because nothing is lost by it: the take waits while they are asked. */}
            <FlowBar onClose={wayOut} label={live ? "Leave" : thinking && !opening ? "Back to the topic" : backName}>
              {!live && !opening && game && level !== null ? <LevelKey level={level} open={ladder?.open ?? null} onChoose={() => setChoosing(true)} /> : null}
            </FlowBar>
            {warming ? <Warmup cue={warming} /> : (
              <Topic
                tip={thinking ? (thinks ? THINK_SAYS : THOUGHT_SAYS) : tip}
                news={news}
                comes={!!warmCue && warmupGone}
                boss={!!config.topic}
                long={config.topic ? longTopic(config.topic.title) : undefined}
                quiet={topicNow !== ask.topic}
                /* Whatever else will stand here keeps its room, so nothing under it moves when it does. Half a minute to think is as tall as its own words: the three things to do are under them. */
                stands={thinking ? [{ topic: topics.before, tips: [THINK_SAYS, THOUGHT_SAYS] }] : [before, during]}
                held={live || !!opening}
                cutRoom={room && config.cutIns.length > 0 ? game?.cutInLines : undefined}
                cut={cutIn}
                onTalk={setTalking}
              >
                {topicNow}
              </Topic>
            )}
            {thinking ? <Think things={things} /> : null}
            {/* Everything that is not a game is said in the booth: the clock, the line, and the key with the time they were asked for round it. Its fill is what stays when the rest of this screen goes (`roomEl`, as a game's room is). */}
            <Booth on={!game} ref={roomEl} className={warmCue && warmupGone ? "rec-booth rec-comes" : "rec-booth"} rings>
              <Stage
                /* With the camera on their own picture has his place, and he comes up beside it to cut in. */
                at={!live ? ((lostOne && audioUrl) || thinks ? "end" : "middle") : !video ? "end" : cutIn ? "clock" : "off"}
                big={live && !!cutIn}
                think={thinking ? { left: frameLeft, of: FRAME_SECONDS } : null}
                pose={cutIn ? "speak" : thinks ? "think" : config.kind === "boss" ? "focused" : live ? "listen" : lostOne ? "think" : "waiting"}
                talking={!!cutIn && talking}
                him={him}
                showHim={false}
                asks={game ? null : goal}
                {...(game ? null : note)}
                line={rowEl}
                live={live}
                seconds={live ? seconds : 0}
                end={live ? Math.max(goal, seconds) : goal}
                mark={game?.id === "interview" && config.maxSeconds > INTERVIEW_WINDOW[0] ? INTERVIEW_WINDOW[0] : null}
                late={live && config.maxSeconds - seconds <= LATE_S}
                cuts={live ? firedCutIns(cutPlan).map((c) => c.at) : []}
                self={<SelfView shown={live && video} frames={poseFrames} ring={ring} video={holdVideo} />}
                selfShown={live && video}
                says={live && video ? slipSays(ring) : null}
                bare={!!room}
                short={!!warming}
                shape={warming ? shapeOf(warming) : null}
                lift={!live && lostOne && audioUrl ? lostUnder : undefined}
              >
                {!live && lostOne && audioUrl ? <Lost url={audioUrl} seconds={seconds} name={lostOne.title} levels={lostWave} /> : null}
              </Stage>
              <RecordKey
                keyRef={keyEl}
                state={live ? "live" : opening ? "opening" : "ready"}
                says={warming ? "Said it" : null}
                {...(game ? note : null)}
                onRecord={warming ? () => { saidIt(); him.current?.beat("nod"); } : press}
                onStop={() => happens("stop")}
                /* round "Said it" there is no time to gauge */
                minute={game || warming ? null : { seconds: live ? seconds : 0, of: goal, prize }}
                /* Only where Video can be had (#431): on an iPhone and with Lite
                   graphics every take is Voice (#412). */
                beside={!live && !opening && !first && !warming && poseReady === true
                  ? <CameraKey card={!game} mode={captureMode} onChange={(m) => { setCaptureMode(m); writeCaptureMode(config.kind, m); }} />
                  : null}
              />
            </Booth>
            {/* Start over never stands where Record was (#407), and is a new key, so a double tap on Record cannot throw a take away. */}
            {live ? <UnderKey name="over" onClick={() => happens("over")}>Start over</UnderKey>
              : warming ? <UnderKey name="skip" onClick={saidIt}>Skip</UnderKey>
              : offersThink ? <UnderKey name="think" plain onClick={() => happens("think")}>Think first</UnderKey> : <UnderKey />}
          </>
        )}
        {/* His line, said once to a screen reader: the bubble that draws it is seen, not read. */}
        <p role="status" className="sr-only">{cutIn ?? (thinks ? `Half a minute to think. ${THINK_SAYS}` : thinking ? THOUGHT_SAYS : "")}</p>
        {/* What a take came to, said once (the review of the premium-states
            round). Always mounted, so a change is news. */}
        <p role="status" data-recorder-said="" className="sr-only">
          {outcome ? `${outcome.title}. ${outcome.body}` : phase === "idle" && justNow ? `${justNow.title}. ${justNow.line}` : ""}
        </p>
      </Flow>
      {support}
      {asked && (
        <LeaveSheet
          {...(asked.about === "over" ? overSays(asked.seconds) : leaveSays({ seconds: asked.seconds, ...kindOf(config), here: onPhone() ? "phone" : "device" }))}
          settled={asked.settled}
          hot={recRef.current?.heldAt === null}
          /* A breath after the press that closed it, so its haptic is over before the mic is listening again. */
          onStay={() => window.setTimeout(() => happens("stay"), 80)}
          /* They said Leave and the page is still here: what was under the sheet has gone, so it is the recorder again. */
          onGone={() => { if (asked.left) clear(); setAsked(null); }}
          onLeave={yes}
        />
      )}
      {choosing && game && level !== null && (
        <LevelSheet
          game={game}
          level={level}
          open={ladder?.open ?? null}
          onPick={(n) => router.replace(levelHref(n))}
          onClose={() => setChoosing(false)}
        />
      )}
    </>
  );
}

/** One that nobody could be heard in, or that could not be read: all there is of it, to hear, where the line was. */
function Lost({ url, seconds, name, levels }: { url: string; seconds: number; name: string; /** how loud it was; null for one with nobody in it, and then all of it is a quiet */ levels: number[] | null }) {
  const sound = useRecording(url, Math.max(1, seconds));
  return <div className="stage-player rise"><Player sound={sound} name={name} bars={levels?.length ? levels : null} quiets={levels?.length ? undefined : [{ at: 0, len: Math.max(1, seconds) }]} /></div>;
}

/** "this phone" where it is one; a laptop is a device. */
const onPhone = () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
