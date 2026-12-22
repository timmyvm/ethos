"use client";

import { setAudioSession } from "@/lib/audio-session";
import { ACTION_ARROW_CLASS, ACTION_CLASS as PRIMARY, WAITING_TAP_CLASS } from "@/lib/ui";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { TapTick } from "@/components/ui/TapTick";
import { haptic, warmHaptics } from "@/lib/haptics";
import { AudioScrubber } from "@/components/AudioScrubber";
import { useTakeAudio } from "@/components/TakeAudio";
import { BestPlaque } from "@/components/rep/BestPlaque";
import { PremiumDoor } from "@/components/PremiumMark";
import { Coin } from "@/components/Coin";
import { LevelMeter } from "@/components/LevelMeter";
import { ModeToggle } from "@/components/ModeToggle";
import { Moment } from "@/components/Moment";
import { ClosingNote } from "@/components/rep/ClosingNote";
import { useGlanceReminder } from "@/components/rep/ReminderAsk";
import { firstScoredToday } from "@/lib/reminder-ask";
import { SHEET_NAME, WholeRecording } from "@/components/rep/WholeRecording";
import { ComparisonCard, SinceLedger, SinceStage } from "@/components/ComparisonCard";
import { boardLine, dayOneMissing, saveWallLine, sinceDayOneCard, sinceStands, takeRows, withDayOne } from "@/lib/since-day-one";
import { Paywall } from "@/components/LazyPaywall";
import type { PaywallAsk } from "@/components/Paywall";
import { PermissionHelp } from "@/components/PermissionHelp";
import { PoseSkeleton } from "@/components/PoseSkeleton";
import { PresenceDetail, PresenceScore } from "@/components/PresenceCard";
import { RepResult, useGlanceBeats, useGlanceFrame, type GlanceTimeline, type GlanceView } from "@/components/RepResult";
import { CutInPill } from "@/components/rep/CutInPill";
import { DemosHears } from "@/components/rep/DemosHears";
import { LevelControl } from "@/components/rep/LevelControl";
import { ScoringStage } from "@/components/rep/ScoringStage";
import { TipLine, TipStrip } from "@/components/rep/TipStrip";
import { splitPrompt } from "@/lib/tip-labels";
import { TopicCard } from "@/components/rep/TopicCard";
import { StreakMoment } from "@/components/StreakMoment";
import { longestEarlierRun, momentShownOn, streakMoment, type StreakMomentView } from "@/lib/streak-moment";
import { FeltCheck, FeltStage } from "@/components/tester/FeltCheck";
import { MatchCheck } from "@/components/tester/MatchCheck";
import { TesterPaused } from "@/components/tester/TesterPaused";
import { DOOR_COPY, FELT_COPY } from "@/content/tester";
import { feltRow, pausedTester, scoreSnapshot, showsMatchCheck, type Felt, type TesterRow } from "@/lib/tester";
import { saveMatch, useTester } from "@/lib/tester-client";
import { testerRecord } from "@/lib/tester-signal";
import { dayTurned, lastSpokeOn } from "@/lib/home";
import { liteGraphics } from "@/lib/graphics";
import { inAppBrowser, inAppLine } from "@/lib/in-app";
import { readOnboarding } from "@/lib/answers";
import { CAPPED_REASON, PRO_MOMENT_LINE, SCORED_BACK, SEE_PREMIUM, scoredToday } from "@/lib/allowance-copy";
import { AllowanceMeter } from "@/components/ui/Allowance";
import { UndoToast } from "@/components/ui/Toast";
import { FIRST_STILL_SENDS, TAKE_DELETED, reopensAt, takeOutcome, type TakeOutcome } from "@/lib/take-outcome";
import { useClockLabel } from "@/lib/time-label";
import { askAiConsent } from "@/lib/ai-consent";
import { DAILY_GRANT } from "@/lib/metering";
import { keepScoredLeft, readScoredLeft, scoredUsedToday, type ScoredLeft } from "@/lib/scored-left";
import { buildPortfolio } from "@/lib/portfolio";
import { poolHere } from "@/lib/pool";
import { Disclosure } from "@/components/ui/Disclosure";
import { FooterShelf } from "@/components/ui/FooterShelf";
import { SegmentBar } from "@/components/ui/SegmentBar";
import { TapArrow } from "@/components/ui/TapArrow";
import { BackLink } from "@/components/ui/ScreenHeader";
import { practiceFamily, recordingObject } from "@/lib/practice-family";
import { animateSpring, SPRING, springEasing, springMs } from "@/lib/spring";
import {
  fetchGameRounds,
  fetchProfile,
  fetchRep,
  fetchRepSpine,
  fetchReps,
  fetchXp,
  type GameRoundRow,
  type RepRow,
  type RepSpine,
} from "@/lib/client-data";
import { bossWeekField } from "@/lib/boss";
import { dropKept, keepable, keepTake, keptTakes, keptToday } from "@/lib/kept-take";
import { recordingName } from "@/lib/log";
import { syncCoins } from "@/lib/coin-sync";
import { COIN_PER_STREAK_DAY, COMEBACK_BONUS, COMEBACK_COINS, COMEBACK_LINE, isComebackTake } from "@/lib/coins";
import { markOffered, offeredOn, rideOffer, rideTarget, type RideTo } from "@/lib/ride-win";
import { firstOf, plateauLine, type FirstId, type TakeNow } from "@/lib/firsts";
import {
  ENVELOPE_RATE,
  sampleEnvelope,
  serializeEnvelope,
  VOICED_THRESHOLD,
  type Envelope,
} from "@/lib/envelope";
import { startCrowdNoise, type CrowdNoise } from "@/lib/crowd-noise";
import { localSessionState, sessionState } from "@/lib/auth";
import { syncFreezes } from "@/lib/freeze-sync";
import { trainedDays } from "@/lib/days";
import {
  gateMoment,
  gatesShown,
  markGateShown,
  type GateMoment,
} from "@/lib/onboarding";
import {
  markProMomentShown,
  PRO_MOMENT_DAYS,
  proMomentDue,
  proMomentShown,
} from "@/lib/pro-moment";
import { starsByLesson } from "@/lib/path";
import { EthosScore } from "@/components/ui/EthosScore";
import { DONE_FOR_TODAY, wayOn as wayOnFor } from "@/lib/way-on";
import { liveTipAt, liveTipsFor, yieldsToCutIn } from "@/lib/live-tips";
import {
  loadPose,
  onAppleMobile,
  videoOffered,
  samplePose,
  type PoseSampler,
} from "@/lib/pose-client";
import {
  ringNote,
  ringState,
  scorePresence,
  type PoseFrame,
  type PresenceResult,
  type RingState,
} from "@/lib/presence";
import {
  captureModeFor,
  prefersReducedMotion,
  readPrefs,
  writeCaptureMode,
  type CaptureMode,
} from "@/lib/prefs";
import { armReminder } from "@/lib/reminders";
import { writeSpokeHint } from "@/lib/spoke-hint";
import { celebrates, type RewardMoment } from "@/lib/rewards";
import { markRulesNoteTold, rulesNoteForAnswer, rulesNoteShown, rulesNoteTold, type RulesNote } from "@/lib/pause-rules";
import { GAMES_LOG_HREF, GAMES_LOG_LABEL } from "@/lib/log-view";
import { dayOf, heardIn, nextTestOn, proofIn, provedView, type Swap, type SwapStates } from "@/lib/say";
import { fetchSay, fetchSwapsForProof, markHeard, type SayItem } from "@/lib/say-store";
import { SwapSheet } from "@/components/say/SwapSheet";
import { proofLeads, withProof } from "@/lib/sound-recipes";
import {
  backLabel,
  cueAfterTake,
  defaultBack,
  exitBeat,
  micLostLine,
  micLostSaid,
  recordCue,
  stoppedTooSoon,
  takeRewards,
  thinksFirst,
  underRecord,
} from "@/lib/rep-screen";
import { yourLine, lineWords } from "@/lib/your-line";
import { holdAwake as holdSoundAwake, silenceAll, unlockSound } from "@/lib/sound";
import { holdAwake } from "@/lib/wake-lock";
import { speechRecorder } from "@/lib/speech-recorder";
import { computeStreak, repairAfterTake, repairState, type RepairState } from "@/lib/streak";
import {
  askedIdsFrom,
  clampLevel,
  drawFresh,
  gameById,
  gameModIds,
  gameOfLessonId,
  gameOfTheDay,
  gameOpen,
  gameXpMultiplier,
  levelCapS,
  needsPremium,
  type LevelN,
} from "@/lib/games";
import { dayKey } from "@/lib/challenge";
import {
  BOSS_AGAINST,
  FIRST_BOSS,
  bossBeaten,
  comeBackLine,
  cueLead,
  earnedLine,
  glanceWinOf,
  lastBossIndex,
  fittedEarned,
  fitGlanceProof,
  askBudget,
  rulesBudget,
  starsBudget,
  GLANCE_WORDS,
  GLANCE_WORDS_FIRST,
  GLANCE_WORDS_LESSON_DONE,
  GLANCE_WORDS_TESTER,
  baselineLine,
  baselineTake,
  glanceLine,
  glanceTrait,
  ladderCue,
  lessonDone,
  lessonTakes,
  playsOnAfterSheet,
  plain,
  repairBudget,
  repairWayOn,
  roundGlance,
  sheetSections,
} from "@/lib/glance";
import { closeGoals, isCloseGoal, type RepMetrics } from "@/lib/metrics";
import { RUN_BACK, RUN_BACK_TAKES, takenToday } from "@/lib/run-back";
import { DIMENSION_NAME, fillerTrend, isTraitKey } from "@/lib/dimension-rows";
import { levelUpLine, levelUps, traitLevels, type LevelUpView } from "@/lib/traits";
import { carryCue, cueDay, cueGlance, warmsUp, type CueState } from "@/lib/carried-cue";
import { skipWarmup, useCarriedCue, warmupSkipped } from "@/lib/cue-store";
import { CueWarmup } from "@/components/rep/CueWarmup";
import { upNextLesson, traitForSaid } from "@/lib/lesson-up-next";
import { DURATION } from "@/lib/motion";
import { safeNextPath, usePaywallReturn } from "@/lib/use-paywall-return";
import { bestFor, ladderState, roundsToday, type LadderRow } from "@/lib/ladder";
import { INTERVIEW_WINDOW, type GameRound, type StoppedBy } from "@/lib/round";
import {
  bestLine,
  bestParts,
  CUT_IN_HOLD_S,
  firedCutIns,
  gameBestSnapshot,
  nextCutIn,
  pickLine,
  planCutIns,
  type CutInPlan,
  type GameBestSnapshot,
} from "@/lib/round-live";
import { lessonById } from "@/content/lessons";
import { lessonProgress, parsePracticeId } from "@/lib/lesson-progress";
import {
  recordingText,
  repHref,
  repKey,
  resolveRepConfig,
  sameRepScreen,
  type RepConfig,
} from "@/lib/rep-config";
import {
  clearInFlight,
  isFinalReject,
  markInFlight,
  newOutboxId,
  outboxDelete,
  outboxPut,
  replayForm,
  sendWithRetry,
  type OutboxRep,
} from "@/lib/rep-outbox";
import {
  currentSession,
  ensureSession,
  sessionToken,
} from "@/lib/supabase-browser";
import type { AnalyzeResponse } from "@/app/api/analyze/route";
import { WAIT_START, nextWait, resendWait, type WaitState } from "@/lib/wait";
import { MIN_TAKE_MS } from "@/lib/unheard";
import { IconBack } from "@/components/Icon";
import { RoundCard } from "@/components/rep/RoundCard";
import {
  heldInARow,
  ladderView,
  roundHeader,
  roundReveal,
  TASTE_LINE,
  tasteHeadline,
  tasteKey,
  waitFact,
  waitTicks,
  xpLine,
  type LadderView,
} from "@/lib/round-copy";

/**
 * The look camera's Presence (scripts/look-glance.mjs, the #427 review):
 * a headless browser has no pose model, so a take never comes back with
 * Presence there and its two placements were never seen rendered. The
 * camera sets this before the page loads; nothing else does, so for
 * everyone else it is null and nothing changes.
 */
function cameraPresence(): PresenceResult | null {
  const set = (globalThis as { __ethosLookPresence?: PresenceResult }).__ethosLookPresence;
  return set && typeof set === "object" && set.scorable ? set : null;
}

/* D51: the live waveform's bars across the column, the left half the
   take so far, rolling left from the centre. */
const WAVE_BARS = 56;
/* 120 tall at 390x844, less on a shorter phone so Stop stays on it. */
const WAVE_H = "clamp(56px, calc(100dvh - 724px), 120px)";
/* The progress ring around Stop: its radius on a 120 box, 8px outside
   the 96px button with a 4px stroke, and its length. */
const RING_R = 58;
const RING_C = 2 * Math.PI * RING_R;
const FRAME_SECONDS = 30;

/**
 * The live ring's nudge colour (§2: "the ring goes amber on slouch,
 * hands leaving frame, eyes dropping").
 *
 * It was amber, flagged in place as the one screen where the colour
 * carried attention rather than achievement — the exact trade DECISIONS
 * #65 warned about. #127 takes the other side of it: the nudge gives up
 * the earned colour (sage since #165) and the hold counter takes it, so it means "you earned
 * this" everywhere without exception. Visibility didn't depend on the
 * hue anyway; it depends on the ring going 2px → 4px, the skeleton
 * dimming, and the note appearing under it.
 */
const RING_TONE = "ring-stone-400";

/**
 * Seconds of a clean ring before the hold counter appears. Below this
 * it would flicker on and off through normal movement, which reads as a
 * broken indicator rather than an achievement.
 */
const HOLD_REVEAL_S = 4;

/**
 * What Demos cuts in with on a take that is not a game's (the
 * interruption from Today's picker): Q&A's lines, the one set of them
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

/** The taste's ask was shown for this game on this device (once per game, ever). */
function tasteShown(gameId: string): boolean {
  try {
    return localStorage.getItem(tasteKey(gameId)) !== null;
  } catch {
    return false;
  }
}

function markTasteShown(gameId: string): void {
  try {
    localStorage.setItem(tasteKey(gameId), new Date().toISOString());
  } catch {}
}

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

/** How long a take ran, to a tenth of a second: a tester's record_stop. */
function ranFor(startedAt: number, now = Date.now()): number {
  return Math.round((now - startedAt) / 100) / 10;
}

type Phase =
  | "idle"
  | "frame"
  | "recording"
  | "analyzing"
  | "results"
  /* The mic refused or missing (PermissionHelp). */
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

/** Where the mic went before Stop (#412): seconds into the take, and whether the page was left. */
interface MicLost {
  at: number;
  why: "hidden" | "mic";
}

/**
 * A `back` that is a path on this app and nothing else. Anything with a
 * scheme, a host, or a second slash at the front is dropped: a redirect
 * target taken from a query string is the oldest hole there is.
 */
function safeBack(raw: string | null): string | null {
  // The one check every return path goes through: "/\\host" and a tab
  // before a second slash both read as another site in a browser, and
  // the two-line test that stood here let them by (security audit, 11 Nov).
  return safeNextPath(raw);
}

/* A tap that cannot work yet (a limit's "Sends at 3:40 pm", Send it
   again offline) is lib/ui.ts WAITING_TAP_CLASS, Hostile's too. */

/** One take while the mic is hot: its devices, recorders and readings. */
interface Take {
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

export default function RepPage() {
  return (
    <Suspense fallback={<main className="px-5 pt-7" />}>
      <RepScreen />
    </Suspense>
  );
}

function RepScreen() {
  const searchParams = useSearchParams();
  const router = useRouter();
  /* Held in a ref so `score` (stable, [] deps) reads the current one. */
  const routerRef = useRef(router);
  routerRef.current = router;
  const [premium, setPremium] = useState(false);
  /** The plan as it stands when a take's read lands, for the level-up moment's traits (#498). */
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
   * as the recorder opens for a take, so the glance can show when this
   * take used one (the proof token, #509). A failed read is no proof,
   * never an error. Read below, after the result's own state.
   */
  const [sayData, setSayData] = useState<{ swaps: Swap[]; states: SwapStates } | null>(null);
  /* Skipped today on this phone: the tactic stands in its slot until tomorrow. */
  const [warmupGone, setWarmupGone] = useState(() => typeof window !== "undefined" && warmupSkipped(cueDay(new Date())));
  /* While Skip's two slots trade heights, both clip (globals.css `.cue-slot`). */
  const [warmupMoving, setWarmupMoving] = useState(false);
  const tacticSlot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchProfile()
      .then((p) => {
        setPremium(p?.premium ?? false);
        setPlan(p?.premium ?? false);
      })
      .catch(() => {});
  }, []);

  /* The topic pool (#492): a lesson practice whose topic it drops speaks
     on the lesson's stand-in. This screen draws only in the browser (its
     search params wait on Suspense), so the phone's answers are read in
     the first frame, once, and the topic holds still through the take. */
  const [pool] = useState(poolHere);
  // The path can request a lesson, the boss screen a topic, and either
  // can stack stress mods. One resolver answers all of it.
  const config = useMemo(
    () =>
      resolveRepConfig({
        lesson: searchParams.get("lesson"),
        boss: searchParams.get("boss"),
        topic: searchParams.get("topic"),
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
        trait: searchParams.get("trait") ?? undefined,
      }),
    [game, searchParams]
  );
  /**
   * The game of the day (the games plan, item 12): a Premium game is a
   * full round for a free account when it is today's free game and no
   * round of it was played today (lib/games.ts `gameOpen`). Any other
   * Premium game keeps today's door: Record opens the paywall. Read
   * only once the plan is known to be free.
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
  /* The colour the screen wears (D50): the practice's trait family, as
     on the Today card that opened it, or the sky stage. */
  const family = practiceFamily(config, searchParams.get("trait"));
  /* The glass object the recording card stands (E51): Today's, carried
     through Start, or the lesson's own; none on the sky. */
  const art = recordingObject(config);

  const [phase, setPhase] = useState<Phase>("idle");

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
     then runs 10 s from there, past the glance's last cue. */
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
   * "Next lesson" links to /rep?lesson=… — the SAME route, so Next.js
   * keeps this component mounted and every piece of state with it. The
   * URL changed, `phase` stayed "results", and the screen sat there
   * showing the rep you just finished. Reported by Timothy as "the next
   * lesson button doesn't take you to the next lesson".
   *
   * Resetting on lessonId is what makes the navigation real. The key
   * carries the mods too, so a push that drops or changes them resets.
   */
  const lessonKey = repKey(searchParams);
  const lessonKeyRef = useRef(lessonKey);
  const [seconds, setSeconds] = useState(0);
  const [frameLeft, setFrameLeft] = useState(FRAME_SECONDS);
  /*
   * The meter's one number per frame (#219). A ref, not state: the
   * LevelMeter reads it on its own animation frame and moves the bars
   * through transforms, so the rep screen never re-renders for audio.
   * `peak` and `floor` track this rep's own loud and quiet so ordinary
   * speech fills the meter on any mic, in any room.
   */
  const meterLevel = useRef(0);
  const meterPeak = useRef(0);
  const meterFloor = useRef(1);
  /** The envelope of the recording being scored, drawn during the wait. */
  const [scoringWave, setScoringWave] = useState<number[]>([]);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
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
  /**
   * The take as the outbox holds it, for Delete this take's Undo (it is
   * put back as it was); null when the outbox refused it (IndexedDB
   * blocked or full), and then `takeHeld` is false: the take is only in
   * this screen's memory, and every line says so (lib/take-outcome.ts).
   */
  const heldRepRef = useRef<OutboxRep | null>(null);
  const [takeHeld, setTakeHeld] = useState(true);
  /** A take just deleted, offered back for a few seconds (components/ui/Toast.tsx UndoToast). */
  const [undoTake, setUndoTake] = useState<{ key: number; undo: () => void } | null>(null);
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
   * What just happened on this screen, said under Record for that moment
   * (lib/rep-screen.ts underRecord): a take stopped too soon to send.
   * Cleared by the next Record.
   */
  const [justNow, setJustNow] = useState<string | null>(null);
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
  /** Where the mic went before Stop (#412), on the wait's panel and the glance. */
  const lostRef = useRef<MicLost | null>(null);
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
   * round, and played on the first exit that leaves (lib/rep-screen.ts
   * `exitBeat`). Cleared once it has played.
   */
  const [owedMoment, setOwedMoment] = useState<StreakMomentView | null>(null);
  /** Where the idle screen's back was going when it stopped for an owed moment. */
  const [idleExit, setIdleExit] = useState<string | null>(null);
  /** Demos's line while he cuts in (F1); null while he listens. */
  const [cutIn, setCutIn] = useState<string | null>(null);
  const [anticipate, setAnticipate] = useState<RewardMoment | null>(null);
  /* Your line before the take on the glance (#532); none for the weekly boss. */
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
    let live = true;
    currentSession()
      .then((s) => {
        if (!live) return;
        setScoredFor(s?.userId ?? null);
        setScoredLeft(readScoredLeft());
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  const [closing, setClosing] = useState<RewardMoment | null>(null);
  const [bests, setBests] = useState<RewardMoment[]>([]);
  /**
   * The levels this recording crossed (#498), in words, or null for none:
   * trait levels before it and with it, under the same rule, read off the
   * history captured before the take and the stored row read after it.
   */
  const [levelUp, setLevelUp] = useState<LevelUpView | null>(null);
  /**
   * The take's rewards are worked out (the level-up, the bests), or their
   * read failed: Say it better's proof claims the glance's top moment only
   * then, so a level-up read after the stars still has its fanfare
   * (lib/sound-recipes.ts withProof, the #509 review).
   */
  const [rewardsIn, setRewardsIn] = useState(false);
  /**
   * The first take under #476's pause rules, set beside one scored
   * before them (#491): one line under the delta saying the jump is
   * partly the rule's. Read off the history captured before the take,
   * so it is there from the glance's first frame.
   */
  const [rulesNoteNow, setRulesNoteNow] = useState<RulesNote | null>(null);
  const [notes, setNotes] = useState("");
  /* The coins this take's sync paid, for the header's "+1" or, on a
     comeback, "+3" (#535). Zero until the read is back, and for good
     when it fails: never a number the ledger did not write. */
  const [coined, setCoined] = useState(0);
  /* The first recording after a day without one (#535), read from the
     recordings before it at the glance's first frame. */
  const [cameBackNow, setCameBackNow] = useState(false);
  /* The weekly boss's comparison (the YAY wave, plan row 13): your most
     recent earlier boss's Ethos, read from the recordings before the
     take; null for none, undefined when they could not be read. */
  const [bossBefore, setBossBefore] = useState<number | null | undefined>(undefined);
  /* Where a win would point (#536), read from the recordings before the take. */
  const [rideTo, setRideTo] = useState<RideTo | null>(null);
  /* This take's first and the plateau's line (#538), read from the recordings before it. */
  const [firstNow, setFirstNow] = useState<{ id: FirstId; text: string } | null>(null);
  const [plateauNow, setPlateauNow] = useState<{ sentence: string; cue: string | null } | null>(null);
  /**
   * A new best Index or three stars on this recording (D52, lib/rewards
   * `celebrates`): Demos swaps to his celebrate pose on the score step.
   */
  const [earnedNow, setEarnedNow] = useState(false);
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
   * the take's fired cut-ins, and who stopped it (`stopRep`'s `by`). Null
   * for a take this screen did not stop (a replay from the outbox): then
   * the wait says nothing it cannot trace.
   */
  const waitRef = useRef<{ cutIns: number[]; stoppedBy: StoppedBy | null } | null>(null);
  /**
   * recording-16: the topic card's top just before Record's tap, so the
   * layout effect can FLIP it from there to its recording place on a
   * spring instead of letting it cut 100px up the screen.
   */
  const topicRef = useRef<HTMLDivElement | null>(null);
  const flipFrom = useRef<{ top: number; height: number } | null>(null);

  // --- delivery feedback (§1) ---------------------------------------
  const [captureMode, setCaptureMode] = useState<CaptureMode>("voice");
  const [poseReady, setPoseReady] = useState<boolean | null>(null);
  /** The browser can do pose but the runtime would not load: a
   *  different cause, and the toggle says the true one (review, 25 Sep). */
  const [poseLoadFailed, setPoseLoadFailed] = useState(false);
  /** Why Video is off on this device, when it is (#412). */
  const [videoOff, setVideoOff] = useState<"lite" | "apple" | null>(null);
  /** The app whose browser this is (Instagram's, from the GC link), or null (#412). */
  const [inApp, setInApp] = useState<string | null>(null);
  const [ring, setRing] = useState<RingState>("ok");
  /**
   * The sampler's live frame array, handed over once when sampling
   * starts. Held rather than copied: it's mutated in place at 30fps and
   * the overlay reads the last entry inside its own draw loop, so
   * pushing frames through React state would be 30 renders a second to
   * paint one canvas.
   */
  const [poseFrames, setPoseFrames] = useState<PoseFrame[] | null>(null);
  /** Seconds the ring has been clean. The live "you're doing it" signal. */
  const [heldS, setHeldS] = useState(0);
  const [presence, setPresence] = useState<PresenceResult | null>(null);
  const [clipUrl, setClipUrl] = useState<string | null>(null);
  /** The recording itself, held locally so the debrief can replay it. */
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [paywall, setPaywall] = useState<PaywallAsk | null>(null);
  /* Back from the paywall's account doors or Checkout's back arrow on a
     Premium game's idle screen (paywall=1): the sheet opens again. The
     debrief's sheet sends its way back to the stored recording instead. */
  usePaywallReturn(() => setPaywall({ reason: game?.name ?? "Premium games" }));
  const [repCount, setRepCount] = useState<number | null>(null);
  /* The tips disclosure is gone (#209): the tactics are the screen's
     content now, not a fold, because the four blocks of prose they were
     competing with are what left. */
  /** The stored list AFTER this recording landed, for the debrief's
   *  day-3 progress moment (the comparison card needs both ends). */
  const [repsNow, setRepsNow] = useState<RepRow[]>([]);
  /** Every recording after this one landed, a few columns each: the
   *  stars, the days spoken and the count, which the newest 90 rows
   *  stopped holding past 90 recordings. */
  const [spineNow, setSpineNow] = useState<RepSpine[]>([]);
  /**
   * For the save-progress wall (DECISIONS #134). Anonymity is read
   * AFTER the analysis, not on mount — rep 1 has no session until the
   * upload mints one, so a mount-time check would say "not anonymous"
   * on exactly the rep the wall exists for.
   */
  const [anon, setAnon] = useState(false);
  const [streakNow, setStreakNow] = useState(0);
  /** The repair as this take's glance draws it (lib/streak.ts repairAfterTake), fixed at its first frame. */
  const [repairNow, setRepairNow] = useState<RepairState | null>(null);

  /**
   * Sticky per lesson type, and that is the whole rule now (#211): the
   * recording-one audio override is gone, so this no longer waits on
   * the history read to know what mode the screen is in.
   */
  useEffect(() => {
    setCaptureMode(captureModeFor(config.kind));
  }, [config.kind]);

  /**
   * Snapshot of where the user stood BEFORE this rep, captured on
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
   * moment the toggle is drawn (#216). This used to await the whole
   * runtime, so the toggle sat greyed behind "Checking…" for as long as
   * ~15MB took to arrive, on every cold open, for people who were about
   * to record audio.
   *
   * Before paint (#431): the toggle shows only where Video can be had,
   * so on a phone that cannot, the screen Start lands on is drawn
   * without it from its first frame rather than losing it a frame later.
   */
  useLayoutEffect(() => {
    // Lite graphics (#412): a phone that crashed or lost its graphics
    // records Voice; the camera and the pose model are the heaviest
    // thing this screen can ask of it.
    const lite = liteGraphics();
    /* And on an iPhone or iPad for now (#412): every Voice + Video start
       testers made there under collection took the page down, the pose
       model alone adds about 110MB the page never gives back, and 80 of
       80 takes in the test were Voice. Back once a Video take is
       confirmed on an iPhone. */
    const apple = onAppleMobile();
    setVideoOff(lite ? "lite" : apple ? "apple" : null);
    setInApp(inAppBrowser(navigator.userAgent));
    setPoseReady(videoOffered(lite));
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

  useEffect(() => {
    Promise.all([fetchReps(), fetchRepSpine()])
      .then(async ([rows, all]) => {
        // Counted over every recording; the newest 90 rows are for the
        // records, which compare readings.
        setRepCount(all.length);
        setRepsRead(rows);
        const map = starsByLesson(all);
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
           under Record says. A sync that fails says nothing of it. */
        const [sync, xp] = await Promise.all([
          syncFreezes(all).catch(() => null),
          fetchXp().catch(() => ({ total: 0, week: 0 })),
        ]);
        // A take that landed meanwhile has read everything again: its answer stands.
        if (baselineRef.current !== opened) return;
        const repair = sync ? repairState(all, sync.frozenDays) : null;
        opened.repair = repair;
        setAnticipate(
          recordCue({ reps: rows, starMap: map, streak: sync?.streak ?? plain, xp: xp.total, repair, line: lineFor(rows) })
        );
      })
      .catch(() => {});
  }, []);

  const recRef = useRef<Take | null>(null);
  /** When the take on now started: a tester's record_stop says how long it ran. */
  const takeStartedAt = useRef(0);
  const takeHref = useRef("/rep");
  /*
   * A take left past half a practice is kept (#551, docs/closure.md row
   * 10): what the screen would throw away when it is left mid-take goes
   * to this phone's kept store instead, until midnight, and Today offers
   * it as one row that scores it. Never a game's round, never the boss,
   * never under KEEP_FROM_S; never sent without that tap.
   */
  const keepLeft = useCallback((r: Take) => {
    const seconds = ranFor(takeStartedAt.current);
    const cfg = configRef.current;
    if (!keepable({ seconds, game: !!gameOfLessonId(cfg.lessonId), boss: !!cfg.topic })) return;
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
    const id = newOutboxId(cfg.lessonId);
    const at = new URL(takeHref.current, window.location.origin);
    at.searchParams.delete("kept");
    void (async () => {
      const owner = (await currentSession().catch(() => null))?.userId ?? null;
      await keepTake({
        id,
        href: `${at.pathname}${at.search}`,
        name: recordingName({ lesson_id: cfg.lessonId, mode: cfg.kind }),
        seconds,
        keptOn: dayKey(new Date(spokenAt)),
        rep: { id, createdAt: spokenAt, audio: blob, filename: `rep.${blob.type.includes("mp4") ? "mp4" : "webm"}`, fields, owner },
      });
    })();
  }, []);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  /** A start is opening the device: further taps wait for it. */
  const startingRef = useRef(false);
  /** This take's think time already ran out, so Record starts it. */
  const thoughtRef = useRef(false);
  const phaseRef = useRef<Phase>("idle");
  phaseRef.current = phase;
  const configRef = useRef<RepConfig>(config);
  configRef.current = config;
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
   * Send a recording to be scored.
   *
   * Split out of `stopRep` and handed a built form on purpose: a failure
   * can then offer the only thing worth offering, which is the same audio
   * sent again. Losing ninety seconds of speaking to one bad minute of
   * wifi is the worst failure in the product, and until now the error
   * card named the breakage and left you to record it from scratch.
   */
  const score = useCallback(async (
    form: FormData,
    outboxId: string | null,
    /** The recording this take was spoken for; defaults to the one on screen. */
    key: string = lessonKeyRef.current
  ) => {
    // A take keeps uploading after the screen moves to another
    // recording (a browser back mid-scoring), so it is still stored,
    // but its answer never takes over the other recording's screen.
    const live = () => lessonKeyRef.current === key;
    /* Before any await: the meter counts the take on the day it was sent. */
    const sentAt = Date.now();
    if (live()) {
      setPhase("analyzing");
      setTakeHeld(outboxId !== null);
      setFailure(null);
      setAttempt(0);
      setWait(WAIT_START);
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
      setPhase("outcome");
    };
    if (outboxId) markInFlight(outboxId);
    try {
      // Anonymous-first (DECISIONS #15): attribute the rep if a session
      // exists or can be minted; never block the rep on auth. Asked for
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
      const outcome = await sendWithRetry(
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
        haptic("error");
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
        haptic("warning");
        failed(answered ? 0 : outcome.status, outcome.data);
        return;
      }
      const data = outcome.data as object;
      // The outbox copy leaves only once the server confirmed the rep
      // is stored (or nothing was ever going to store it: local mode).
      if (outboxId && outcome.settled) void outboxDelete(outboxId);
      if (!live()) return;
      // A resend of a recording already stored (its first answer was
      // lost on the way back): the server hands back that recording, so
      // open it, judged read and all, rather than a debrief of nothing.
      const stored = data as { duplicate?: boolean; repId?: string | null };
      if (stored.duplicate && stored.repId) {
        pendingRef.current = null;
        routerRef.current.replace(`/rep/${stored.repId}`);
        return;
      }
      setResult(data as AnalyzeResponse);
      /* Your line as it stood before this take (#532), held from its
         first frame so the glance's "over your line" never changes. */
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
        setFirstNow(firstOf(baselineRef.current?.reps ?? [], now));
        setPlateauNow(plateauLine(baselineRef.current?.reps ?? [], now));
      }
      /* The repair as the glance draws it from its first frame (closure.md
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
         and the line under the next Record says the same. A new baseline,
         so the screen's opening read, if still out, leaves it alone. */
      if (baselineRef.current && repairPredicted !== repairBefore) {
        baselineRef.current = { ...baselineRef.current, repair: repairPredicted };
        setAnticipate((cue) => cueAfterTake(cue, repairBefore, repairPredicted));
      }
      /* What the meter said of today's scored recordings, for this account
         and the day the take was spoken (lib/scored-left.ts): kept only
         when it is sure, so the line under the next Record never guesses. */
      const spokenOn = new Date(Number(form.get("recordedAt")) || sentAt);
      void currentSession()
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
         as the result, so nothing on the glance moves when it lands. */
      setRulesNoteNow(rulesNoteForAnswer(data as AnalyzeResponse, baselineRef.current?.reps, rulesNoteTold()));
      const key = form.get("clientId");
      setResultKey(typeof key === "string" ? key : null);
      setWalkRows(null);
      setPhase("results");
      pendingRef.current = null;
      // Streak is derived from stored reps, so read it back rather than
      // guessing — a rep that failed to persist shouldn't celebrate.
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
          // coins and the closing note still land on the plain streak.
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
            /* The best run and the freeze chip (WP6) only from a sync that
               read the freezes: without its bridges a run can look shorter
               than it was, and a best would be claimed that is not one. */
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
          // Today, opened next, draws a spoken day's card from its first frame (#431).
          writeSpokeHint(lastSpokeOn(all));
          // The upload minted the session if there wasn't one, so this
          // is the earliest moment the answer is real.
          sessionState()
            .then((s) => setAnon(s.signedIn && s.anonymous))
            .catch(() => {});

          // One coin per day you spoke (§4), and one for a week with
          // five closed challenge days in it (#281). Both granted from
          // the stored reps, so they heal rather than double-paying.
          syncCoins(
            reps.map((x) => new Date(x.created_at)),
            reps
          )
            .then((c) =>
              setCoined(
                (c.granted.length > 0 ? COIN_PER_STREAK_DAY : 0) +
                  (c.cameBack.includes(dayKey(new Date())) ? COMEBACK_BONUS : 0)
              )
            )
            .catch(() => {});

          const before = baselineRef.current;
          if (before) {
            /* D52: the celebrate pose is for a new best Index or three
               stars. A star or a held streak is said elsewhere (the
               bests, the streak's own moment), not by spending it. */
            setEarnedNow(
              analyzed.scorable &&
                celebrates(before.reps, analyzed.metrics.stars, analyzed.ethosIndex)
            );
            // before.reps is the history captured on mount — the true
            // "before", independent of whether this rep persisted.
            // Streak-end rule: the last thing on screen decides whether
            // they come back, so it is always something true and good.
            // A take too short to score breaks no record and ends on the
            // streak or the count, never a number read off one word.
            const roundNow = analyzed.round ?? null;
            /* The best the idle screen showed before Record (M4), held
               from Stop; the rows' own when it was taken at another
               level or never taken. */
            const bestSnap = gameBestBeforeRef.current;
            const rewards = takeRewards({
              scorable: analyzed.scorable,
              prior: before.reps,
              metrics: analyzed.metrics,
              ethosIndex: analyzed.ethosIndex,
              streak,
              repCount: all.length,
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
            });
            setBests(rewards.bests);
            setClosing(rewards.closing);
            /* The level-up moment (#498): the stored row, so a save that
               failed crosses nothing (You would not show it), against the
               same history without it, so no level can read as going down.
               Only the traits You shows: a free account's folds four. */
            const stored = analyzed.repId ? reps.find((r) => r.id === analyzed.repId) : undefined;
            const prior = before.reps.filter((r) => r.id !== analyzed.repId);
            setLevelUp(
              stored
                ? levelUpLine(
                    levelUps(traitLevels(prior), traitLevels([...prior, stored]), premiumRef.current ? () => true : isTraitKey),
                    (key) => DIMENSION_NAME[key]
                  )
                : null
            );
          }
          setRewardsIn(true);
          // The next take on this screen (Retake, Go again, Practice N
          // of 3, Next lesson, Another round all keep it mounted) is
          // measured against the history that now holds this one, not
          // the one from when the screen opened: records, the streak
          // celebration and the stars are claimed once.
          const mapNow = starsByLesson(all);
          baselineRef.current = {
            reps,
            spine: all,
            // Spoken today, whether or not the row was stored.
            didToday: true,
            count: all.length,
            at: new Date(),
            repair: repairAfter,
          };
          // And the line under the next Record reads from it too: the
          // one from the screen's open said "keeps a 6-day streak alive"
          // after the debrief had just said 7.
          const xp = await fetchXp().catch(() => ({ total: 0, week: 0 }));
          if (!live()) return;
          setAnticipate(recordCue({ reps, starMap: mapNow, streak, xp: xp.total, repair: repairAfter, line: lineFor(reps) }));
        })
        .catch(() => {
          // Unread, nothing is owed: a streak the screen could not read
          // back is never celebrated. The proof's moment no longer waits.
          if (live()) setRewardsIn(true);
        });
    } catch {
      // Another recording is on screen now; the outbox copy (if held)
      // is what sends this take later.
      if (!live()) return;
      // The audio stays in hand AND in IndexedDB, which is what makes
      // the retry real even across a closed tab.
      pendingRef.current = { form, outboxId };
      /* Kept on the phone, not scored yet: a warning, not an error (#571). */
      haptic("warning");
      failed(0, null);
    } finally {
      if (outboxId) clearInFlight(outboxId);
    }
  }, []);

  /** Send the kept take again (Send it again, the network back, a limit's time). */
  const resend = useCallback(() => {
    // Not over a take that is starting or live (#412).
    if (startingRef.current || recRef.current) return;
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
   */
  const stopRep = useCallback(async (by: StoppedBy | null = null) => {
    const r = recRef.current;
    if (!r || phaseRef.current !== "recording") return;
    // Claim the stop now. phaseRef only syncs on render, and the
    // recorder's own stop event (startRep) must not start a second one.
    phaseRef.current = "analyzing";
    // The recording this take was spoken for, read before any await, so
    // a browser back while it stops files it under its own lesson.
    const key = lessonKeyRef.current;
    const cfg = configRef.current;
    const mode = captureModeRef.current;
    const live = () => lessonKeyRef.current === key;
    // When it was spoken: the outbox sends this with the take
    // (`recordedAt`), so a late upload still lands on this day.
    const spokenAt = Date.now();
    testerRecord("record_stop", { seconds: ranFor(takeStartedAt.current, spokenAt) });
    /* Where the mic went, if it went (onLost): said on the wait and the glance. */
    const lostNow = lostRef.current;
    lostRef.current = null;
    /*
     * Stopped before there was anything to hear (#406): a tap on Record
     * by mistake, or a mic that never started. Nothing is sent, so no
     * slot is spent on it, and it is not an error (the premium-states
     * plan, S2; Undertone's mic test): the ready screen stays as it was,
     * the topic card at its size, the tactic and Record, and the line
     * under Record says how long it ran and the one bar a score has. The
     * next Record clears it.
     */
    const ranMs = spokenAt - takeStartedAt.current;
    if (ranMs < MIN_TAKE_MS) {
      try {
        r.recorder.onstop = null;
        if (r.recorder.state !== "inactive") r.recorder.stop();
      } catch {}
      try {
        if (r.videoRecorder && r.videoRecorder.state !== "inactive") r.videoRecorder.stop();
      } catch {}
      if (recRef.current === r) teardown();
      if (!live()) return;
      pendingRef.current = null;
      haptic("warning");
      setCutIn(null);
      setPoseFrames(null);
      setRing("ok");
      setSeconds(0);
      meterLevel.current = 0;
      meterPeak.current = 0;
      meterFloor.current = 1;
      setLost(null);
      setJustNow(stoppedTooSoon(ranMs / 1000));
      phaseRef.current = "idle";
      setPhase("idle");
      return;
    }
    setLost(lostNow);
    haptic("recordStop");
    /* The app's haptic engine, started now (plan 5.4): the record session
       or its idle shutdown can have stopped it, and a cold start makes the
       glance's first star late or lost. */
    warmHaptics();
    waitRef.current = { cutIns: firedCutIns(r.cutPlan).map((c) => c.at), stoppedBy: by };
    setPhase("analyzing");
    setWait(WAIT_START);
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
    if (live()) setAudioUrl(URL.createObjectURL(blob));

    // The loudness envelope, captured alongside the meter. This is what
    // lets the engine tell a silent gap from one the mic heard a sound
    // in — i.e. an "um" the transcript dropped.
    // On the take's clock (`clock`), so the server never stretches a
    // tail the page had no frames for over the whole take (engine R1).
    const envelope: Envelope = { levels: [...r.envelope], rate: ENVELOPE_RATE, clock: true };
    if (live()) setScoringWave(envelope.levels);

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
      // flush never sends it as whoever is signed in by then. The read
      // is local, so holding the take never waits on the network.
      const owner = (await currentSession())?.userId ?? null;
      const rep: OutboxRep = {
        id: newOutboxId(cfg.lessonId),
        createdAt: spokenAt,
        audio: blob,
        filename: `rep.${ext}`,
        fields,
        owner,
      };
      const held = await outboxPut(rep);
      heldRepRef.current = held ? rep : null;
      if (held && owner === null) {
        // The first recording on this device: the upload mints its
        // session, and the held copy belongs to that session.
        await ensureSession().catch(() => null);
        const minted = await currentSession();
        if (minted) {
          const mine = { ...rep, owner: minted.userId };
          if (await outboxPut(mine)) heldRepRef.current = mine;
        }
      }
      await score(replayForm(rep), held ? rep.id : null, key);
    }
  }, [teardown, score]);

  /*
   * Today's "Score it" on a kept take (#551): `?kept=<id>` on this same
   * recording screen. The take goes into the outbox now, as Stop's would,
   * so it survives a dead network, leaves the kept store, and is scored
   * as if Stop had been tapped when it was left. A take past its midnight,
   * or already scored, is not there and the screen is the idle one.
   */
  const keptId = searchParams.get("kept");
  const keptRan = useRef(false);
  useEffect(() => {
    if (!keptId || keptRan.current) return;
    keptRan.current = true;
    void (async () => {
      const take = keptToday(await keptTakes(), dayKey(new Date()));
      if (!take || take.id !== keptId) return;
      const held = await outboxPut(take.rep);
      heldRepRef.current = held ? take.rep : null;
      /* The kept copy goes only once the outbox holds the take: refused (IndexedDB blocked), it stays where it was. */
      if (held) await dropKept(take.id);
      setAudioUrl(URL.createObjectURL(take.rep.audio));
      phaseRef.current = "analyzing";
      await score(replayForm(take.rep), held ? take.rep.id : null);
    })();
  }, [keptId, score]);

  const startRep = useCallback(async () => {
    // One take at a time. A second tap while the device opens (a double
    // tap, a slow permission bubble), or a tap with a take already live,
    // would start a second recorder that nothing ever stops.
    if (startingRef.current || recRef.current) return;
    startingRef.current = true;
    const key = lessonKeyRef.current;
    setMicBlock(null);
    /* The line under Record said what the last take ran into; a new take is its own. */
    setJustNow(null);
    setFailure(null);
    lostRef.current = null;
    setLost(null);
    setSeconds(0);
    // The Rec tap is the gesture that licenses audio for the whole
    // session: the stars' sounds minutes from now ride on it (#505).
    // No sound ever plays while the mic is hot (lib/sound.ts).
    unlockSound();
    /* The mic rule (the YAY wave, plan section 4): nothing sounds or
       buzzes between Record's press and the take's end. Whatever a
       glance or a moment still has waiting is called off here, and the
       take's start is felt now, on the press, before the mic opens, so
       its motor never lands in the take's first frames. */
    silenceAll();
    haptic("recordStart");
    const cfg = configRef.current;
    let wantsVideo = captureModeRef.current === "voice_video";
    /* What this start has opened so far (#412): a throw after the device
       is open must not leave the mic live, a recorder running and a
       context open behind the permission card. */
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
      // The screen moved to another recording while the device opened.
      if (lessonKeyRef.current !== key) {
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
        if (e.data.size > 0) chunks.push(e.data);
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
      recorder.addEventListener("stop", () => {
        if (
          phaseRef.current === "recording" &&
          recRef.current?.recorder === recorder
        ) {
          void stopRep();
        }
      });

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
          videoRecorder = null; // playback is a bonus, never the rep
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
        const r = recRef.current;
        if (r) {
          /* Demos cuts in mid-word (F1): on the first frame at or after
             his aim where this take's level clears the envelope's voiced
             line (the same fraction of its floor-to-speech range the
             engine hears a sound by), or at the window's end into a
             silence. Never after Stop: Stop claims the phase first. */
          if (phaseRef.current === "recording" && r.cutPlan.length > 0) {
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
        recorder,
        stream,
        ctx,
        raf: 0,
        chunks,
        crowd,
        interruptTimer: null,
        clock,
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
       */
      const track = stream.getAudioTracks()[0];
      const onLost = () => {
        if (recRef.current !== rec || phaseRef.current !== "recording") return;
        const gone =
          track?.readyState === "ended" ||
          track?.muted === true ||
          (document.visibilityState === "hidden" && onAppleMobile());
        if (!gone) return;
        /* When, on the take's own clock, and why as far as the page can
           tell: it was left, or the track itself ended or went quiet. Who
           took the mic it cannot know, so it never says. */
        lostRef.current = {
          at: Math.max(0, (performance.now() - rec.clock.startedAt) / 1000),
          why: document.visibilityState === "hidden" ? "hidden" : "mic",
        };
        void stopRep();
      };
      document.addEventListener("visibilitychange", onLost);
      track?.addEventListener("mute", onLost);
      track?.addEventListener("ended", onLost);
      rec.offWatch = () => {
        document.removeEventListener("visibilitychange", onLost);
        track?.removeEventListener("mute", onLost);
        track?.removeEventListener("ended", onLost);
      };

      // Pose sampling + the live ring. Free for everyone (§2): it's
      // local compute at zero marginal cost, and it's the part that
      // feels like magic in the first thirty seconds.
      type Landmarker = NonNullable<Awaited<ReturnType<typeof loadPose>>>;
      let pose: { video: HTMLVideoElement; landmarker: Landmarker } | null = null;
      if (wantsVideo && stream.getVideoTracks().length > 0) {
        const video = videoElRef.current;
        const landmarker = await loadPose();
        // The take was let go while the runtime loaded (the screen moved).
        if (recRef.current !== rec) return;
        if (video && landmarker) {
          video.srcObject = stream;
          await video.play().catch(() => {});
          if (recRef.current !== rec) return;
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
          rec.videoRecorder = null; // playback is a bonus, never the rep
          opened.videoRecorder = null;
        }
      }
      rec.raf = requestAnimationFrame(tick);
      /* The body's frames start on the take's clock, after it: the
         HOLDING chip and the seconds read one clock, and the camera's
         first inference (seconds on a slow GPU) stalls a take already
         running, whose envelope marks the stall unheard (edges F1). */
      if (pose) {
        const sampler = samplePose(pose.video, pose.landmarker, (frames) =>
          setRing(ringState(frames))
        );
        rec.sampler = sampler;
        setPoseFrames(sampler.frames);
      }
      // recording-16: where the card stands now, read before the layout
      // changes, so the layout effect below can glide it to its new place.
      const was = topicRef.current?.getBoundingClientRect();
      flipFrom.current = was ? { top: was.top, height: was.height } : null;
      setPhase("recording");
      // The next take gets its own think time.
      thoughtRef.current = false;
      // A tester on consent version 3 (a no-op for everyone else).
      takeStartedAt.current = Date.now();
      /* Where it is spoken, for a take kept when the screen is left (#551):
         by then the address is already the next screen's. */
      takeHref.current = `${window.location.pathname}${window.location.search}`;
      testerRecord("record_start", { video: captureModeRef.current === "voice_video" });
    } catch (e) {
      // Let go of whatever this start opened before it threw (#412).
      if (opened.stream && recRef.current?.stream === opened.stream) {
        try {
          recRef.current.recorder.onstop = null;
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
      // Refused for a recording the screen has already left.
      if (lessonKeyRef.current !== key) return;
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
      startingRef.current = false;
    }
  }, [stopRep, teardown]);

  /**
   * Start over (#407, Vincent: "I clicked record by accident"). The take
   * in progress is thrown away on the phone: nothing is sent or stored,
   * no hourly slot is spent, and Record is back for a fresh start.
   */
  const discardTake = useCallback(() => {
    const r = recRef.current;
    if (!r || phaseRef.current !== "recording") return;
    // Claimed first, so the recorder's own stop event finds nothing to score.
    phaseRef.current = "idle";
    try {
      r.recorder.onstop = null;
      if (r.recorder.state !== "inactive") r.recorder.stop();
    } catch {}
    try {
      if (r.videoRecorder && r.videoRecorder.state !== "inactive") r.videoRecorder.stop();
    } catch {}
    teardown();
    // A thrown-away take still ends for tester collection: without the
    // stop, every Start over read as a page that died mid-take (#412).
    testerRecord("record_stop", {
      discarded: true,
      seconds: ranFor(takeStartedAt.current),
    });
    setCutIn(null);
    setPoseFrames(null);
    setRing("ok");
    setSeconds(0);
    meterLevel.current = 0;
    meterPeak.current = 0;
    meterFloor.current = 1;
    setPhase("idle");
  }, [teardown]);

  /**
   * Retake — same prompt, clean slate. The rep that just happened is
   * already stored and still counts; this is another attempt at the
   * same thing, not an undo.
   */
  const retake = useCallback(() => {
    setRepCount((n) => baselineRef.current?.count ?? n);
    setResult(null);
    setBests([]);
    setLevelUp(null);
    setRewardsIn(false);
    setRulesNoteNow(null);
    setClosing(null);
    // A streak's moment still owed stays owed (#480): the retake's exit plays it.
    setEarnedNow(false);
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
    setHeldS(0);
    setClipUrl((url) => {
      if (url) URL.revokeObjectURL(url);
      return null;
    });
    setPhase("idle");
    window.scrollTo({ top: 0 });
  }, []);

  /** Frame step (DECISIONS #35): opt-in think time before the clock. */
  const begin = useCallback(() => {
    // A question held back until Record (Interview, levels 2 and 3) is
    // the level's whole condition: no think time in front of it.
    if (
      !configRef.current.revealOnRecord &&
      thinksFirst(readPrefs().frameStep, thoughtRef.current)
    ) {
      setFrameLeft(FRAME_SECONDS);
      setPhase("frame");
    } else {
      void startRep();
    }
  }, [startRep]);

  useEffect(() => {
    if (lessonKeyRef.current === lessonKey) return;
    lessonKeyRef.current = lessonKey;
    // A take still in progress belongs to the recording the person left
    // (a browser back mid-take): discard it, the way leaving the screen
    // does, so the mic is never on behind a Record button.
    const r = recRef.current;
    if (r) {
      // A take already stopping sent its own stop; a live one is thrown
      // away, or kept past half a practice (#551).
      const live = phaseRef.current === "recording";
      if (live) keepLeft(r);
      try {
        r.recorder.stop();
        r.videoRecorder?.stop();
      } catch {}
      teardown();
      if (live) {
        testerRecord("record_stop", {
          discarded: true,
          seconds: ranFor(takeStartedAt.current),
        });
      }
    }
    // The last recording's refused mic, failed upload and spent think
    // time are not this one's: a refusal left the next recording an idle
    // screen with no Record button and no help.
    setMicBlock(null);
    setFailure(null);
    setJustNow(null);
    setLost(null);
    pendingRef.current = null;
    thoughtRef.current = false;
    setCutIn(null);
    setRepCount((n) => baselineRef.current?.count ?? n);
    setResult(null);
    setPresence(null);
    setBests([]);
    setLevelUp(null);
    setRewardsIn(false);
    setRulesNoteNow(null);
    setClosing(null);
    setEarnedNow(false);
    setWalkRows(null);
    setCoined(0);
    setSeconds(0);
    setRing("ok");
    setPoseFrames(null);
    setHeldS(0);
    setNotes("");
    meterLevel.current = 0;
    meterPeak.current = 0;
    meterFloor.current = 1;
    setClipUrl((url) => {
      if (url) URL.revokeObjectURL(url);
      return null;
    });
    setPhase("idle");
    window.scrollTo({ top: 0 });
  }, [lessonKey, teardown]);

  /*
   * recording-16 (DESIGN.md: nothing teleports). On Record the topic
   * card loses the idle screen's headroom and centring and steps its
   * type down, so it used to cut about 100px up the screen in one
   * frame. FLIP: the top was read just before the phase changed; read
   * it again now, after layout and before paint, put the card back where
   * it was with a transform, and let the base spring bring it home.
   * Reduced motion lands it at once.
   */
  useLayoutEffect(() => {
    const from = flipFrom.current;
    flipFrom.current = null;
    const el = topicRef.current;
    if (phase !== "recording" || from === null || !el) return;
    const now = el.getBoundingClientRect();
    const offset = from.top - now.top;
    /* D50: the idle card is tall, like Today's, and the live one is
       shrunk at the top, so the card's own height travels with it on
       the same spring, from what it was to what it is. */
    const card = el.firstElementChild as HTMLElement | null;
    if (card && Math.abs(from.height - now.height) >= 1 && !prefersReducedMotion()) {
      card.animate([{ height: `${from.height}px` }, { height: `${now.height}px` }], {
        duration: springMs(SPRING.base),
        easing: springEasing(SPRING.base),
      });
    }
    if (Math.abs(offset) < 1) return;
    void animateSpring(el, {
      from: offset,
      to: 0,
      spring: SPRING.base,
      reduced: prefersReducedMotion(),
    }).then(() => {
      el.style.transform = "";
    });
  }, [phase]);

  // Frame countdown
  useEffect(() => {
    if (phase !== "frame") return;
    const t = setInterval(() => {
      setFrameLeft((s) => {
        if (s <= 1) {
          thoughtRef.current = true;
          setPhase("idle");
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [phase]);
  /* Its last three seconds are felt as each one shows (#571): the
     phone in a hand that is not looking knows the floor is coming. */
  useEffect(() => {
    if (phase === "frame" && frameLeft > 0 && frameLeft <= 3) haptic("countdownTick");
  }, [phase, frameLeft]);

  /**
   * How long the ring has been clean, in seconds.
   *
   * This is the screen's active indicator of *success*, and it exists
   * because the rep screen only ever spoke up to complain: the ring went
   * amber on a slouch and said nothing at all when you were holding it
   * together, which teaches you what failure looks like and nothing
   * about what to keep doing.
   *
   * Resetting to zero on any nudge is the point — losing a run you were
   * accumulating is a stronger, quieter signal than a warning colour,
   * and it's the same mechanic as the streak one screen up.
   */
  useEffect(() => {
    if (phase !== "recording" || captureMode !== "voice_video" || ring !== "ok") {
      setHeldS(0);
      return;
    }
    const from = Date.now();
    const t = setInterval(
      () => setHeldS(Math.floor((Date.now() - from) / 1000)),
      250
    );
    return () => clearInterval(t);
  }, [phase, captureMode, ring]);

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
      const s = Math.max(0, Math.floor((performance.now() - r.clock.startedAt) / 1000));
      setSeconds(Math.min(s, cap));
      if (s >= cap) void stopRep("clock");
    }, 100);
    return () => clearInterval(t);
  }, [phase, stopRep, config.maxSeconds]);

  /*
   * The clock is the game (F4). Speed rush's digits pop once a second
   * through its last five, 1.06 back to 1 on the snappy spring, under
   * the terracotta its last ten already wear. Visual only: the mic is
   * hot, so nothing ticks. Reduced motion and lite keep them still.
   */
  const clockRef = useRef<HTMLSpanElement | null>(null);
  useEffect(() => {
    if (phase !== "recording" || gameId !== "rush") return;
    const left = config.maxSeconds - seconds;
    const el = clockRef.current;
    if (left < 1 || left > 5 || !el || prefersReducedMotion()) return;
    el.animate([{ transform: "scale(1.06)" }, { transform: "scale(1)" }], {
      duration: springMs(SPRING.snappy),
      easing: springEasing(SPRING.snappy),
    });
  }, [phase, gameId, seconds, config.maxSeconds]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      const r = recRef.current;
      // Let go first, so the recorder's own stop event (startRep) reads
      // a discarded take, not one to score after the screen is gone.
      recRef.current = null;
      if (r) {
        // Not stopped by Stop yet: the take is thrown away, and tester
        // collection hears that rather than a take that died.
        if (phaseRef.current === "recording") {
          testerRecord("record_stop", {
            discarded: true,
            seconds: ranFor(takeStartedAt.current),
          });
          keepLeft(r);
        }
        try {
          r.recorder.stop();
          r.videoRecorder?.stop();
        } catch {}
        // The lost-mic listeners (#412) held this take's audio in memory
        // until a reload.
        r.offWatch?.();
        cancelAnimationFrame(r.raf);
        if (r.interruptTimer) clearTimeout(r.interruptTimer);
        r.sampler?.stop();
        r.crowd?.stop();
        r.stream.getTracks().forEach((t) => t.stop());
        void r.ctx.close().catch(() => {});
      }
    };
  }, []);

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

  if (phase === "results" && result) {
    return (
      <>
        <Results
          result={result}
          config={config}
          bests={bests}
          levelUp={levelUp}
          rewardsIn={rewardsIn}
          rulesNote={rulesNoteNow}
          closing={closing}
          earned={earnedNow}
          presence={presence}
          tester={tester}
          resultKey={resultKey}
          wave={scoringWave}
          clipUrl={clipUrl}
          audioUrl={audioUrl}
          premium={premium}
          coined={coined}
          comeback={cameBackNow}
          bossBefore={config.kind === "boss" ? bossBefore : undefined}
          rideTo={rideTo}
          first={firstNow}
          plateau={plateauNow}
          anonymous={anon}
          repCountBefore={repCount}
          line={config.kind === "boss" ? null : lineBefore}
          takesBefore={takesBefore}
          streakNow={streakNow}
          repair={repairNow}
          repsNow={repsNow}
          spineNow={spineNow}
          firstToday={firstScoredToday(baselineRef.current)}
          cueBefore={carried.state}
          onCue={carried.save}
          say={sayData}
          /* The swap the glance just proved is heard on this screen too:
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
        />
        {paywall && (
          <Paywall
            reason={paywall.reason}
            headline={paywall.headline}
            taste={paywall.taste}
            // The debrief lives only in this page's memory, so the way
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

  const capLabel = fmt(config.maxSeconds);
  const promptHidden = config.hidePrompt && phase !== "idle";
  /* Which string is the TOPIC and which the line over the tiles
     (lib/rep-config.ts `recordingText`, held by its tests). */
  const { topic: topicText, heading } = recordingText(config);
  /* The boss's prompt carries a scoring rule after its first sentence
     ("wrong claims cost more"). It is not cut: it shows as a tactic
     face under the line, sentence on tap, because the score may not
     mark down something the screen never said (review, 25 Sep). */
  const bossParts = config.kind === "boss" ? splitPrompt(config.prompt) : null;
  const doLine = bossParts?.line ?? heading;
  const doRule = bossParts?.rule ?? null;
  /*
   * Ready (#431): the day's first take, opened from Today's Start or
   * the reminder on a day not yet spoken. The screen is the topic, its
   * one tactic (the one Today's card used to print) and Record: the
   * practice's title under the topic was a second headline, and tactics
   * two and three still come as the live tips once the clock runs
   * (#129). Nothing records by itself and the mic is asked for only by
   * Record (#135). A second take, a game and the boss keep the full
   * screen.
   */
  const ready =
    searchParams.get("ready") === "1" && !game && config.kind !== "boss" && config.tips.length > 0;
  /*
   * The one line under Record (lib/rep-screen.ts underRecord): what just
   * happened, the repair, the day's scored recordings (the allowance
   * meter, the premium-states plan S1: from the last reply for this
   * account and day, else today's rows in this screen's own read), the
   * milestone. The meter only on the idle recorder of a plan read as
   * free, never on the ready screen; while the plan is read the slot
   * stays empty rather than flip.
   */
  const usedToday = scoredUsedToday({ entry: scoredLeft, uid: scoredFor, now: new Date(), rows: repsRead });
  const underRecordLine = underRecord({ justNow, cue: anticipate, used: usedToday, plan, premium, ready });
  /*
   * The warm-up (#477, plan section 9, idea 2): on the day's first take,
   * the cue carried from an earlier day and not yet answered, rehearsed
   * alone in the tactic's slot before Record. Skip trades the two slots
   * on the base spring and keeps it away for the rest of the day.
   */
  const cueToday = cueDay(new Date());
  const warmCue = ready ? warmsUp(carried.state, cueToday) : null;
  const warmOpen = !!warmCue && !warmupGone;
  const skipWarm = () => {
    skipWarmup(cueToday);
    setWarmupMoving(true);
    setWarmupGone(true);
    setTimeout(() => setWarmupMoving(false), springMs(SPRING.base));
    requestAnimationFrame(() => tacticSlot.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true }));
  };
  /*
   * A tip yields to a live nudge: the nudge is about this second of this
   * rep, the tip is general advice, and stacking them means neither gets
   * read. `seconds` already ticks once a second, so this recomputes at
   * exactly the rate it needs to and no faster.
   */
  /* And to Demos (F1): from a second before he may cut in to 3.5s after
     he did, so his line and a tip never share the screen. Speed rush
     keeps one tip, the closing line (F4). */
  const cutPlan = phase === "recording" ? (recRef.current?.cutPlan ?? []) : [];
  const liveTip =
    ring === "ok" && !yieldsToCutIn(seconds, cutPlan)
      ? liveTipAt(seconds, config.maxSeconds, captureMode === "voice_video", liveTipsFor(game?.id))
      : null;
  /* Interview at levels 2 and 3 (M2): the question stays on the card's
     back until Record, then arrives with the card's own glide. */
  const questionHidden = config.revealOnRecord && phase !== "recording";
  /* "Q&A, level 2": one idea, the game at its level; level 1 is the game. */
  const cardEyebrow =
    game && level !== null && level > 1 ? `${game.name}, level ${level}` : eyebrowOf(config.unit);
  const gameBestLine = bestLine(gameBestBefore);
  const gameBestParts = bestParts(gameBestBefore);
  /* Mods stacked on a game beyond the ones it stages: still named. */
  const gameExtras =
    game && level !== null
      ? config.mods.filter((m) => !gameModIds(game, level).includes(m.id))
      : [];
  /* Interview's window on the ring (F4): 1:00 to the clock's end, a
     picture tone the sweep runs into. */
  const ringWindow =
    game?.id === "interview" && config.maxSeconds > INTERVIEW_WINDOW[0]
      ? INTERVIEW_WINDOW[0] / config.maxSeconds
      : null;

  /*
   * Where this recording came FROM, if anywhere (#258). A lesson sends
   * somebody out here and needs them back on its own last screen,
   * because the change it is about to show them is the whole lesson.
   * Same-origin paths only: a `back` that could point off the app would
   * be an open redirect wearing a query string.
   */
  const backTo = safeBack(searchParams.get("back"));
  const backHref = backTo ?? defaultBack(config);

  /* A moment still owed when the recorder is left from its idle screen
     (Practice 2 of 3 or Retake, then the way back without a take): it
     plays here too, on the way out (#480), and the back goes on. */
  if (idleExit !== null && owedMoment) {
    return (
      <StreakMoment
        moment={owedMoment}
        /* It stays drawn until the page it hands on to arrives (shown is
           already marked), so the recorder never flashes back between. */
        onContinue={() => router.push(idleExit)}
      />
    );
  }
  /*
   * recording-3: while the mic is hot (and while its take is being
   * scored) Stop is the only control. Leaving would unmount the
   * recorder without scoring or saving the take. The row keeps its 44px
   * so the card does not jump twice, and `inert` takes it out of the
   * tab order and the accessibility tree along with the pointer.
   */
  const micHot = phase === "recording" || phase === "analyzing";
  /*
   * The scoring wait's one line (F7): when Demos cut in, or who stopped
   * the clock, as this screen saw it at Stop. A take it did not stop, or
   * one the phone stopped hearing before the cap, says nothing it cannot
   * trace.
   */
  const waitNow = phase === "analyzing" ? waitRef.current : null;
  const waitStopped: StoppedBy | null =
    waitNow?.stoppedBy ?? (seconds >= config.maxSeconds ? "clock" : null);
  const cutInStaged = config.cutIns.length > 0;
  const scoringFact =
    waitNow && (cutInStaged || waitStopped)
      ? waitFact({
          gameId,
          cutInStaged,
          cutIns: waitNow.cutIns,
          stoppedBy: waitStopped ?? "you",
          seconds,
        })
      : null;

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
          leave: { href: backHref, label: backLabel(backHref) },
          email: heldEmail.current,
          clock: clockLabel,
          held: failure.held,
        })
      : null;
  /*
   * Record a new one: back to the ready screen; the kept take stays in
   * the outbox and sends itself, and the line under Record says so (the
   * review: a new take left the first to spend a scored recording without
   * a word). Offered only for a take the outbox holds (lib/take-outcome.ts).
   */
  const recordNew = () => {
    pendingRef.current = null;
    setFailure(null);
    setJustNow(FIRST_STILL_SENDS);
    setPhase("idle");
    window.scrollTo({ top: 0 });
  };
  /*
   * Delete this take (the review: nothing in the flow could be taken
   * back). It goes at once, out of the outbox and off the screen, and the
   * undo toast offers it back for UNDO_MS: Undo puts the same take back
   * in the outbox and, while this screen is still ready, back on it.
   */
  const deleteTake = () => {
    const pending = pendingRef.current;
    const was = failure;
    const rep = heldRepRef.current;
    if (pending?.outboxId) void outboxDelete(pending.outboxId);
    pendingRef.current = null;
    heldRepRef.current = null;
    setFailure(null);
    setJustNow(null);
    setPhase("idle");
    window.scrollTo({ top: 0 });
    setUndoTake({
      key: Date.now(),
      undo: () => {
        setUndoTake(null);
        void (async () => {
          const back = rep ? await outboxPut(rep) : false;
          // A take started since is this screen's now; the one put back waits on Today.
          if (startingRef.current || recRef.current || phaseRef.current !== "idle" || !pending || !was) return;
          heldRepRef.current = back ? rep : null;
          pendingRef.current = { form: pending.form, outboxId: back && rep ? rep.id : null };
          setTakeHeld(back);
          setFailure({ ...was, held: back });
          setPhase("outcome");
        })();
      },
    });
  };
  /* The outcome's one tap: ink when it can work now, the waiting shape (DISABLED_CLASS) with its time when not. */
  const outcomeTap = (o: TakeOutcome) => {
    const t = o.tap;
    if (t.disabled) {
      return (
        <button type="button" data-take-tap="" aria-disabled="true" aria-label={t.ariaLabel} className={WAITING_TAP_CLASS}>
          {t.label}
        </button>
      );
    }
    if (t.kind === "go") {
      return (
        <Link data-take-tap="" href={t.href ?? "/"} className={PRIMARY}>
          {t.label}
        </Link>
      );
    }
    const go =
      t.kind === "send"
        ? resend
        : t.kind === "agree"
          ? () => void askAiConsent("recorder").then((yes) => yes && resend())
          : locked && game
            ? () => setPaywall({ reason: game.name })
            : () => begin();
    return (
      <button type="button" data-take-tap="" onClick={go} className={PRIMARY}>
        {t.label}
        <TapTick moment="primary" />
      </button>
    );
  };

  return (
    <main
      className={`relative isolate flex min-h-dvh flex-col px-5 pt-[env(safe-area-inset-top)] ${
        /* The kept take's shelf is the foot (FooterShelf, its own inset). */
        phase === "outcome" ? "" : "pb-8 max-[359px]:pb-5"
      } ${
        /* A game's idle screen carries two more rows (the level, the
           best): on a phone under 700pt tall (375x667) the rhythm steps
           in so Record stays on the first screen. Every practice takes
           the same steps on a layout under 360 wide, which is what an
           iPhone lays out once its text size is followed (#451: 390x844
           two steps up is 320x692): the instruction and the tactics run
           a line deeper each there, on a screen that is shorter too.
           The 700pt steps stop at 600: under it (320x568) a game takes
           the idle stack's own savings and a foot of 12 (the psych
           review: the 700 rule had outranked them, and the line under
           Record ran off the first screen). */
        game ? "[@media(min-height:601px)_and_(max-height:700px)]:pb-5 [@media(max-height:600px)]:pb-3" : ""
      }`}
    >
      {/* D50: the ground is the plain ground. The amber glow under
          Record and the amber card over it broke the day's colour at
          the one moment it should carry: the card wears the practice's
          family now, and Record is the screen's one warm thing. */}
      {/* While the mic is hot the way back holds its row, so nothing
          moves; under 600pt tall (320x568) the row folds away instead,
          so Stop and Start over stand on the first screen (#412). */}
      <div
        className={`flex self-start ${
          micHot ? "invisible pointer-events-none [@media(max-height:600px)]:h-0 [@media(max-height:600px)]:overflow-hidden" : ""
        }`}
        aria-hidden={micHot || undefined}
        inert={micHot || undefined}
        /* A streak's moment still owed (#480) stops the way back for its
           screen first; Continue then goes where the back was going. */
        onClickCapture={(e) => {
          if (!owedMoment) return;
          e.preventDefault();
          e.stopPropagation();
          setIdleExit(backHref);
        }}
      >
        <BackLink href={backHref} label={backLabel(backHref)} className="" />
      </div>
      {/*
       * The topic is the hero (feedback round, 25 Sep). A first-time
       * user in the audience read the old screen, an eyebrow, a name, a
       * grey paragraph and three numbered sentences, as a document she
       * would not read. Now: what you will talk about, big, on a colour
       * ground with Demos on its corner; the one line of what to do; the
       * tactics as three tiles you take in by looking, each opening its
       * full sentence on a tap. The tactics still yield to the live tips
       * once the clock runs, because you cannot read and speak at once.
       * The card leaves for the scoring wait, which has its own stage.
       */}
      {/* On idle the topic block takes the free height and centres in
          it, so the screen is the card, the tiles and the tap, not the
          tiles and then a hole above the tap (review, 25 Sep). Demos no
          longer stands on the card (D50): he arrives as the listener.
          From 601 to 700pt tall (375x667) every recorder takes the
          game's 16 here, not only a game: the allowance meter's two
          lines at the cap stand under Record on the first screen. */}
      <div
        className={
          phase === "idle"
            ? "flex flex-1 flex-col justify-center pb-8 max-[359px]:pb-4 [@media(max-height:600px)]:pb-2 [@media(min-height:601px)_and_(max-height:700px)]:pb-4"
            : ""
        }
      >
      {phase !== "analyzing" && phase !== "outcome" && (
        /* Idle, the card takes the column's free height, 168 to 300, so a
           practice with more under it (the boss's tactic line) gets a
           shorter card rather than a screen that scrolls Record's caption
           off the bottom. Under 600pt tall (320x568), and under 360 wide
           (a followed text size, #451), it may be as short as its words,
           so Record rises into view (F12). */
        <div
          ref={topicRef}
          /* A best's plaque below takes its room from this card's free
             height on a short phone (globals.css, .best-plaque). */
          data-best-room={phase === "idle" && gameBestParts ? "true" : undefined}
          className={
            phase === "idle"
              ? `mt-4 flex ${
                  /* Ready (#431) has one line under the card, not a
                     heading and three tiles, so the card takes the room
                     (DESIGN 7: at 390x844 and 393x852 no band over 64,
                     Record within 64 of the tactic) and fills it with
                     Today's type and an object at Today's size (#430
                     review: at 440 with the recorder's 26px and a 112px
                     object it was 260px of blank colour). */
                  /* Past 844 tall the cap grows with the phone (#565):
                     at 430x932 a 300 card left 100pt over it and 97 under
                     the tips, the column centring what it could not
                     give; at 844 and under nothing moves. */
                  ready
                    ? "max-h-[clamp(480px,calc(100svh-364px),580px)]"
                    : "max-h-[clamp(300px,calc(100svh-544px),400px)]"
                } min-h-[168px] flex-1 flex-col max-[359px]:mt-2 max-[359px]:min-h-0 [@media(max-height:600px)]:min-h-0 ${game ? "[@media(max-height:700px)]:mt-2" : ""}`
              : "mt-4"
          }
        >
          <TopicCard
            eyebrow={cardEyebrow}
            topic={
              promptHidden
                ? "From memory now. That's the mod."
                : questionHidden
                  ? "Press Record to see the question."
                  : topicText
            }
            family={family}
            art={art}
            compact={phase !== "idle"}
            reveal={config.revealOnRecord}
            display={ready}
          />
        </div>
      )}

      {phase === "idle" && (
        /* Under 600pt tall (320x568) the stack steps in where it has air
           to give: 4 over the instruction, 8 under the tiles, 8 inside
           each tile (TipStrip) and 8 in the topic's head and foot
           (TopicCard), so a two-line line under Record (the meter at its
           cap, the repair's) stands whole on the first screen (the review of
           build 5). The instruction steps to 17 there, and a game's
           700pt steps stop at 600 so none of this is outranked (the
           psych review: a game's stack, its level's row and a
           three-line question, put Record itself under the first
           screen, and the line 52px under it). */
        <div className={`mt-6 max-[359px]:mt-4 [@media(max-height:600px)]:mt-3 ${game ? "[@media(min-height:601px)_and_(max-height:700px)]:mt-4" : ""}`}>
          {/* recording-15: the instruction over the three tactics, a clear
              step above their 14px labels rather than a fourth label. */}
          {!ready && <h2 className="font-display text-lead font-bold [@media(max-height:600px)]:text-detail">{doLine}</h2>}
          {/* The best at this level, once there is one (M4), as a plaque
              (Timothy, 6 Nov: an important milestone). Its row opens on
              the base spring once the ladder is read, so the tips glide
              down rather than jump; no best, no row. */}
          {game && (
            <div className="best-slot" data-open={gameBestParts ? "true" : undefined}>
              <div>
                {gameBestParts && gameBestLine && (
                  <BestPlaque
                    parts={gameBestParts}
                    label={gameBestLine}
                    className="mt-4 [@media(max-height:700px)]:mt-2"
                  />
                )}
              </div>
            </div>
          )}
          {doRule && <TipLine tip={doRule} className="mt-2" />}
          {ready && warmCue ? (
            <>
              <div
                className="cue-slot"
                data-open={warmOpen}
                data-moving={warmupMoving || undefined}
                aria-hidden={!warmOpen || undefined}
                inert={!warmOpen || undefined}
              >
                <div>
                  <CueWarmup cue={warmCue} onSkip={skipWarm} />
                </div>
              </div>
              <div
                ref={tacticSlot}
                className="cue-slot"
                data-open={!warmOpen}
                data-moving={warmupMoving || undefined}
                aria-hidden={warmOpen || undefined}
                inert={warmOpen || undefined}
              >
                <div>
                  <TipLine tip={config.tips[0]} />
                </div>
              </div>
            </>
          ) : ready ? (
            <TipLine tip={config.tips[0]} />
          ) : (
            <TipStrip
              tips={config.tips}
              label={null}
              className={`mt-3 max-[359px]:mt-2 ${game ? "[@media(max-height:700px)]:mt-2" : ""}`}
            />
          )}
        </div>
      )}

      {/* A game's chip row is its level (M2): the opened levels, the
          XP the level pays. While the clock runs the card's eyebrow
          carries the level, so the row steps out. */}
      {game && level !== null && phase === "idle" && (
        <LevelControl
          className="mt-3 [@media(min-height:601px)_and_(max-height:700px)]:mt-2 [@media(max-height:600px)]:mt-1"
          level={level}
          open={ladder?.open ?? null}
          xp={config.xpMultiplier}
          onChange={(n) => {
            if (n !== level) router.replace(levelHref(n));
          }}
        />
      )}
      {game && gameExtras.length > 0 && phase === "idle" && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {gameExtras.map((m) => (
            <span
              key={m.id}
              className="rounded-full bg-surface px-2.5 py-1 text-caption font-bold text-ink"
            >
              {m.name}
            </span>
          ))}
        </div>
      )}
      {!game && config.mods.length > 0 && phase !== "analyzing" && phase !== "outcome" && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {config.mods.map((m) => (
            <span
              key={m.id}
              className="rounded-full bg-surface px-2.5 py-1 text-caption font-bold text-ink"
            >
              {m.name}
            </span>
          ))}
          <span className="text-caption font-semibold text-stone-500">×{config.xpMultiplier} XP</span>
        </div>
      )}

      {config.crowdNoise && phase === "idle" && (
        <p className="mt-2 text-caption text-stone-500">
          Headphones on, or the café bleeds into your mic.
        </p>
      )}
      </div>

      <div
        className={`flex flex-col items-center gap-6 [@media(max-height:700px)]:gap-3 ${
          phase === "idle" ? "" : phase === "outcome" ? "flex-1" : "flex-1 justify-center"
        } ${
          /* Under 600pt the listener steps out (#412), and the room he
             leaves keeps Stop's ring clear of the wave. */
          phase === "recording" ? "[@media(max-height:600px)]:gap-4" : ""
        } ${
          /* Idle under 600pt (320x568): the mode pair, Record and the
             meter close up to 8, so the meter's back line at the cap
             stands on the first screen. Important, because the built
             CSS puts the 700pt rule after the 600pt one, and the later
             rule wins for the same element. */
          phase === "idle" ? "[@media(max-height:600px)]:gap-2!" : ""
        }`}
      >
        {phase === "frame" && (
          <div className="arrive w-full">
            <div className="flex items-baseline justify-between">
              <div className="font-display text-num-l tabular-nums figures-fixed">
                {frameLeft}
              </div>
              <div className="label-data">seconds to think</div>
            </div>

            {/* Structure tips, by the SHAPE of answer the prompt asks
                for. We know that much honestly; we don't know what
                you're going to say, so we don't pretend to. The same
                tiles as the idle screen (feedback round, 25 Sep): a
                numbered list here was the same wall one tap later. */}
            {/* PRINCIPLES 4: an eyebrow, not tracked capitals. */}
            <div className="eyebrow mt-5">Shape it like this</div>
            <TipStrip tips={config.tips} label={null} className="mt-3" />

            <textarea
              /* Named for a screen reader and for dictation: the hint in
                 it is gone at the first letter typed (#446). */
              aria-label="Notes"
              name="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="Notes: first line, last line, one example…"
              className="mt-3 w-full rounded-control border border-edge bg-surface p-4 text-read transition-colors placeholder:text-stone-400 focus:border-terracotta-500"
            />
            <p className="mt-2 text-caption text-stone-400">
              Hidden once you record.
            </p>
          </div>
        )}

        {phase === "recording" && (
          <div className="arrive flex w-full flex-col items-center gap-6 [@media(max-height:700px)]:gap-3">
            {/* The last ten seconds warn in rust, the colour every warning
                and error wears. Terracotta is the tap's (#448): a clock
                in it borrowed the one colour that means "press this". */}
            <div
              className={`font-display text-num-hero tabular-nums figures-fixed transition-colors ${
                config.maxSeconds - seconds <= 10 ? "text-rust" : ""
              }`}
            >
              <span ref={clockRef} className="inline-block">
                {fmt(seconds)}
              </span>
              {/* recording-17: the cap in the clock's own face, a step
                  down, so the two numbers read as one reading. */}
              <span className="font-display text-body font-semibold tracking-normal text-stone-500">
                {" "}
                / {capLabel}
              </span>
            </div>
            {/*
             * One tip, at the moment it applies (lib/live-tips.ts), over
             * the waveform it is about (D51). It yields to a live nudge
             * — two messages at once is one message nobody reads — and
             * the row keeps its height either way so nothing jumps.
             */}
            <div className="relative flex h-6 items-center">
              <span
                className={`text-center text-body leading-tight text-stone-500 transition-opacity dur-max ${
                  liveTip ? "opacity-100" : "opacity-0"
                }`}
              >
                {liveTip ?? ""}
              </span>
              {/* Under 600pt tall the listener steps out (#412), so his
                  cut-in stands here, centred over the wave (F1). */}
              {cutIn && captureMode !== "voice_video" && (
                <div className="pointer-events-none absolute left-1/2 top-0 z-10 hidden w-max max-w-[calc(100vw-40px)] -translate-x-1/2 [@media(max-height:600px)]:block">
                  <CutInPill line={cutIn} />
                </div>
              )}
            </div>
            {/* D51: the take as a waveform the column's width, 120 tall,
                rolling left from the centre, in the practice's tone.
                While Demos has the floor it steps back, so his line
                stands over a quiet wave instead of cutting through its
                bars (the games look loop, 390x844 and 320x568). */}
            <div
              className={`rec-wave w-full transition-opacity duration-(--duration-base) ease-(--ease-out) ${
                cutIn ? "opacity-25" : ""
              }`}
              data-family={family}
              data-trait={family === "sky" ? undefined : family}
            >
              <LevelMeter level={meterLevel} bars={WAVE_BARS} height={WAVE_H} centre />
            </div>
          </div>
        )}

        {/* The scoring wait, and after it a take that did not come back
            scored (the premium-states plan, S2) on the same panel at rest:
            one element in one place from Stop to the outcome, so the
            failure is a continuation, never a cut (DESIGN.md "Nothing
            teleports"; the review of that round). Under the panel at rest,
            what happened and what is safe, then the one tap that can work
            now and the doors that are left, on the shelf. */}
        {(phase === "analyzing" || outcome) && (
          <div data-take-outcome={outcome?.cause} className="flex w-full flex-1 flex-col">
            <ScoringStage
              levels={scoringWave}
              seconds={seconds}
              boss={config.kind === "boss"}
              wait={wait}
              attempt={attempt}
              /* A game round keeps its own fact; any other take whose mic
                 went before Stop says when (#412, the premium-states plan). */
              fact={scoringFact ?? (lost ? micLostLine(lost) : null)}
              cutIns={waitTicks({ gameId, cutIns: waitNow?.cutIns ?? [] })}
              leave={{ href: backHref, label: backLabel(backHref) }}
              held={takeHeld}
              rest={outcome ? { audioUrl, play: outcome.play, title: outcome.title, body: outcome.body } : null}
            >
              {outcome && (
                <FooterShelf hairline={false} className="mt-4">
                  {outcomeTap(outcome)}
                  {outcome.links.length > 0 && (
                    <div data-take-links="" className="mt-2 flex min-h-11 flex-wrap items-center justify-center gap-x-7">
                      {outcome.links.map((l) =>
                        l.kind === "record" ? (
                          <button key={l.label} type="button" onClick={recordNew} className="text-link">
                            {l.label}
                          </button>
                        ) : l.kind === "delete" ? (
                          <button key={l.label} type="button" data-take-delete="" onClick={deleteTake} className="text-link">
                            {l.label}
                          </button>
                        ) : l.kind === "email" ? (
                          <a key={l.label} href={l.href} className="text-link">
                            {l.label}
                          </a>
                        ) : (
                          <Link key={l.label} href={l.href ?? backHref} className="text-link">
                            {l.label}
                          </Link>
                        )
                      )}
                    </div>
                  )}
                </FooterShelf>
              )}
            </ScoringStage>
          </div>
        )}

        {/*
         * Self-view with the live ring and the tracked limbs drawn over
         * it. Free for everyone (§2) — local compute, zero marginal
         * cost, and the part that feels like magic before anyone has
         * paid anything.
         *
         * The amber is REVERSED from §2's first pass (DECISIONS #127).
         * It used to mark the nudge, which was flagged in code as the
         * one place amber meant "look at this" rather than "you earned
         * this" — a colour that means two things means neither. Now the
         * nudge is stone and the hold counter wears the earned colour
         * (sage since #165), earned-only everywhere, including here.
         *
         * A nudge stays unmissable on three channels at once: the ring
         * thickens, the skeleton dims to stone, the note appears — and
         * the hold counter you were building resets to nothing, which is
         * the loudest of the four.
         */}
        <div
          className={`${
            captureMode === "voice_video" && phase === "recording"
              ? "block"
              : "hidden"
          }`}
        >
          <div
            className={`relative overflow-hidden rounded-sheet transition-shadow ${
              ring === "ok"
                ? "ring-2 ring-hairline"
                : `ring-4 ${RING_TONE}`
            }`}
          >
            <video
              ref={videoElRef}
              muted
              playsInline
              className="block w-[220px] -scale-x-100 bg-stage"
            />
            {poseFrames && <PoseSkeleton frames={poseFrames} ring={ring} />}
            {/* In Video the self-view stands where he would (F1): his
                cut-in sits inside its top edge, clear of Stop. */}
            {cutIn && (
              <div className="pointer-events-none absolute inset-x-2 top-2 flex justify-center">
                <CutInPill line={cutIn} />
              </div>
            )}
            {/* The held run, in the video's own corner — close enough
                that the eye doesn't leave your face to find it, off to
                the side so it isn't sitting on your hands. `nowrap`
                because the pill is narrower than the label wants to be
                and wrapping put "12s" across the skeleton's chest. */}
            {ring === "ok" && heldS >= HOLD_REVEAL_S && (
              <div className="absolute bottom-2 right-2 rounded-full bg-stage/80 px-2.5 py-1">
                <span className="label-data whitespace-nowrap !text-sage-mist">
                  holding {heldS}s
                </span>
              </div>
            )}
          </div>
          <div className="mt-2.5 h-[18px] text-center text-link text-stone-600">
            {ring !== "ok" ? ringNote(ring) : ""}
          </div>
        </div>

        {/*
         * Demos hears you (DECISIONS #243). He used to be a still WebP
         * beside a live meter, which says the numbers are alive and the
         * character is a sticker — on a speaking app, of all things.
         * Now he runs off the same level the meter reads: ears up with
         * volume, eyes tracking the waveform, a lean in when speech
         * starts and a settle when it stops.
         */}
        {phase === "recording" && captureMode !== "voice_video" && (
          /* D51: he listens in the column, scaled to the room. Under
             600pt tall there is no room for him and Stop and Start over
             (#407) together, so he steps out there and the two taps
             stay on the first screen (#412). Under 360 wide (a followed
             text size, #451) the topic over him runs a line deeper, so
             he takes a smaller share of the height and Stop's ring
             stays whole on the first screen. */
          <div className="w-[clamp(120px,18vh,160px)] max-[359px]:w-[clamp(96px,14vh,160px)] [@media(max-height:600px)]:hidden">
            <DemosHears level={meterLevel} size={160} fluid speaking={cutIn} />
          </div>
        )}

        {/*
         * Voice or Voice + Video, from the first recording (DECISIONS
         * #211, amending #68), demoted to a small pair beside the tap it
         * configures (feedback round, 25 Sep). The camera is still OFF
         * by default on a daily lesson, so nothing is asked for that
         * nobody chose.
         */}
        {/* Only where Video can be had (#431): on an iPhone and with Lite
            graphics every take is Voice (#412), and a pair with one half
            greyed under a sentence saying why was a choice with nothing
            to choose. A Video load that failed keeps the toggle, so the
            person who chose it reads why it is off. */}
        {phase === "idle" && (poseReady === true || poseLoadFailed) && (
          <ModeToggle
            mode={captureMode}
            available={poseReady === true}
            reason={
              poseReady === false
                ? poseLoadFailed
                  ? "Video couldn't load. Voice works."
                  : videoOff === "lite"
                    ? "Video is off with Lite graphics. Voice works."
                    : videoOff === "apple"
                      ? "Video is off on iPhone for now. Voice works."
                      : "Video isn't available here."
                : undefined
            }
            onChange={(m) => {
              setCaptureMode(m);
              writeCaptureMode(config.kind, m);
            }}
          />
        )}
        {phase === "idle" && inApp && (
          <p className="mt-3 max-w-[320px] text-center text-caption text-stone-500">
            {inAppLine(inApp)}
          </p>
        )}

        {phase === "error" && micBlock && (
          <PermissionHelp
            video={micBlock.video}
            missing={micBlock.missing}
            onRecheck={() => void startRep()}
          />
        )}

        {phase !== "analyzing" && phase !== "frame" && phase !== "outcome" && !micBlock && (
          <div className="relative">
            {/* The ring is its own element so it can grow out of the
                button by transform alone (#228): a Tailwind ring is a
                box-shadow, which neither animates nor belongs here. */}
            {/* D51: the take's progress, a 4px ring 8px outside Stop,
                ink sweeping clockwise to the target length. */}
            <svg
              aria-hidden
              className="rec-ring"
              data-on={phase === "recording" || undefined}
              viewBox="0 0 120 120"
            >
              <circle className="rec-ring-track" cx="60" cy="60" r={RING_R} fill="none" strokeWidth="4" />
              {/* Interview's 1:00 to 1:30 (F4), on the track, under the sweep. */}
              {ringWindow !== null && (
                <circle
                  className="rec-ring-window"
                  cx="60"
                  cy="60"
                  r={RING_R}
                  fill="none"
                  strokeWidth="4"
                  strokeDasharray={`${RING_C * (1 - ringWindow)} ${RING_C}`}
                  strokeDashoffset={-RING_C * ringWindow}
                  transform="rotate(-90 60 60)"
                />
              )}
              <circle
                className="rec-ring-fill"
                cx="60"
                cy="60"
                r={RING_R}
                fill="none"
                strokeWidth="4"
                strokeDasharray={RING_C}
                strokeDashoffset={
                  RING_C * (1 - (phase === "recording" ? Math.min(1, seconds / config.maxSeconds) : 0))
                }
                transform="rotate(-90 60 60)"
              />
            </svg>
            <button
              onClick={
                phase === "recording"
                  ? () => void stopRep("you")
                  : locked && game
                    ? () => setPaywall({ reason: game.name })
                    : () => begin()
              }
              /* Named by the word on it while it waits (#448): "Record"
                 is what a person sees, so it is what a voice asks for
                 ("Tap Record") and what a screen reader says. "Start
                 recording" was a name nobody could see. Stop keeps its
                 longer one, which starts with the word shown. */
              aria-label={phase === "recording" ? "Stop and score this recording" : undefined}
              /* The cameras' hook, so no gate depends on the wording. */
              data-record={phase === "recording" ? "stop" : "start"}
              /* A locked game's Record opens the plum sheet, as a
                 Practice tile marks the same door (finding 16). */
              aria-haspopup={phase !== "recording" && locked && game ? "dialog" : undefined}
              className={`press font-display elev-3 relative h-24 w-24 rounded-full text-body font-bold transition-colors dur-base ${
                phase === "recording"
                  ? "bg-terracotta-600 text-cream"
                  : "rec-wait tap"
              }`}
            >
              {phase === "recording" ? "Stop" : "Record"}
              {/* The tap's haptic (#449, #571): Record's press is the
                  screen's filled tap; Stop plays `recordStop` itself. */}
              <TapTick moment={phase === "recording" ? null : "primary"} />
            </button>
            {/* The way out of a take started by mistake (#407): quiet,
                beside Stop so the screen's one tap stays Stop. Not under
                it: Stop rises when the take starts, and that put Start
                over exactly where Record had been, so a second tap on
                Record threw the take away without a word. Beside the
                circle it is clear of Record's footprint at every width. */}
            {phase === "recording" && (
              <span className="arrive absolute inset-y-0 right-full mr-4 flex items-center">
                <button
                  onClick={discardTake}
                  className="press min-h-11 whitespace-nowrap px-3 text-link text-stone-500"
                >
                  Start over
                </button>
              </span>
            )}
          </div>
        )}

        {/*
         * The fine print, under the action, which is where the template
         * puts it (docs/voice.md Part 2). The duration line went with
         * the copy pass: the prompt already names the length and the
         * timer counts it down. What survives is the promise
         * `teardown()` actually keeps, said one line above the tap that
         * makes it matter, which is what primes a permission ask
         * (DECISIONS #135). The camera's own claim lives on the toggle,
         * at the moment somebody turns it on.
         *
         * Shown only while it is news, which is #204's rule for the
         * line it replaces: the first recording, or whenever the camera
         * is in play. A promise repeated daily stops being read.
         */}
        {/* The one line under Record (lib/rep-screen.ts underRecord), one
            at a time: what just happened (a take stopped too soon, said
            for that moment), the repair's (sage), the day's scored
            recordings (the allowance meter), or the milestone's, what this
            recording is about to earn (#48). Positioned, so Record's shadow
            (its box is `relative`) never dims the middle words in dark.
            Under 600pt the column's gap is 8, so each pulls up 4, not 8:
            the line keeps its 4 under Record. */}
        {phase === "idle" && underRecordLine.kind === "just" && (
          <p data-record-cue="" data-just-now="" className="arrive relative -mt-2 [@media(max-height:600px)]:-mt-1 max-w-[300px] text-center text-caption font-semibold text-balance text-stone-600">
            {underRecordLine.text}
          </p>
        )}
        {phase === "idle" && (underRecordLine.kind === "repair" || underRecordLine.kind === "cue") && (
          <p
            data-record-cue=""
            className={`relative -mt-2 [@media(max-height:600px)]:-mt-1 max-w-[280px] text-center text-caption font-semibold text-balance ${
              underRecordLine.cue.tone === "earned" ? "text-sage-700" : "text-stone-600"
            }`}
          >
            {underRecordLine.cue.headline}
          </p>
        )}
        {phase === "idle" && underRecordLine.kind === "meter" && (
          <AllowanceMeter used={underRecordLine.used} className="arrive -mt-2 [@media(max-height:600px)]:-mt-1" />
        )}

        {phase === "idle" && (repCount === 0 || captureMode === "voice_video") && (
          <p className="max-w-[280px] text-center text-caption text-stone-400">
            Mic is only on while you&apos;re recording.{" "}
            <Link href="/privacy" className="font-semibold text-stone-500">
              Privacy
            </Link>
          </p>
        )}

        {phase === "frame" && (
          <button
            onClick={() => void startRep()}
            /* The think time's one tap: Record is not on this screen, so
               the start is the screen's one tap (PRINCIPLES 2). */
            className={PRIMARY}
          >
            I&apos;m ready
          </button>
        )}
      </div>

      {/* His line, said once to a screen reader: every bubble that
          draws it is seen, not read. */}
      <p role="status" className="sr-only">
        {cutIn ?? ""}
      </p>
      {/* What a take came to, said once (DESIGN rule 10; the review of the
          premium-states round: the too-short line sat in no live region,
          and the outcome's own block mounted already holding its words,
          which VoiceOver skips). Always mounted, so a change is news. */}
      <p role="status" data-recorder-said="" className="sr-only">
        {outcome ? `${outcome.title}. ${outcome.body}` : phase === "idle" && underRecordLine.kind === "just" ? underRecordLine.text : ""}
      </p>
      {/* A deleted take, offered back (Delete this take), under the screen
          bar: the recorder has no tab bar, and the dock over one stood on
          Record. */}
      {undoTake && (
        <UndoToast
          at="under-bar"
          key={undoTake.key}
          message={TAKE_DELETED}
          onUndo={undoTake.undo}
          onDone={() => setUndoTake((u) => (u?.key === undoTake.key ? null : u))}
        />
      )}
      {paywall && (
        <Paywall
          reason={paywall.reason}
          headline={paywall.headline}
          onClose={() => setPaywall(null)}
          onUnlocked={() => {
            setPremium(true);
            setPlan(true);
            setPaywall(null);
          }}
        />
      )}
    </main>
  );
}

function fmt(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * One idea per eyebrow (PRINCIPLES 4): a unit named "Games · Hot Take"
 * keeps the name it ends on.
 */
function eyebrowOf(unit: string): string {
  const parts = unit.split(" · ");
  return parts[parts.length - 1];
}

/** "An 8-day streak", "An 11-day", "An 18-day", "An 80-day"; "A" otherwise. */
/*
 * Results, as one glance and one door (DECISIONS #427).
 *
 * Timothy, 7 Nov: "there is so much to consume post lesson. like so much
 * to read." The three-step walk asked for 300 words and three taps after
 * a 62s take, and it had "deliberately no exit until the debrief is
 * finished", so the nine-row ledger and the transcript were compulsory,
 * three times a lesson. Now a take ends on one screen with no scroll:
 * the stars, the Index and its delta, one earned line when something was
 * earned, Demos's one measured line about the practice's own trait with
 * the moment that plays and one target for next time, the door, and the
 * tap, live from the first frame. Everything else is in "The whole
 * recording", a sheet opened in place, pulled and never pushed.
 *
 * Nothing is lost: the sheet holds every number and every word, and the
 * Log renders the same component with section="all".
 */
/**
 * The coins the ledger credited, in the results' header (the YAY wave,
 * plan row 21): "+1" pops on its ping, a comeback's "+3" counts +1, +2,
 * +3 on its three, and on a glance with no star it stands, silent. Its
 * own component, so a coin's beat re-renders the header's chip alone.
 */
function HeaderCoins({ timeline, coined }: { timeline: GlanceTimeline; coined: number }) {
  useGlanceFrame(timeline);
  const shown = timeline.beats.coins ? timeline.pings() : coined;
  /* Drawn, unseen, from the moment the ledger credits it, so the coin's
     picture is loaded and decoded before its ping: mounted on the ping,
     the "+1" popped a frame or three before its coin did. */
  return (
    <span
      key={shown}
      data-coins-shown={shown}
      aria-hidden={shown <= 0 || undefined}
      className={`flex shrink-0 items-center gap-1.5 text-link text-sage-700 ${shown <= 0 ? "invisible" : timeline.beats.coins ? "chip-pop" : ""}`}
    >
      <Coin size={18} /> +{Math.max(shown, 1)}
    </span>
  );
}

/**
 * A lesson practice's place in its lesson (M10), this take's segment
 * landing on the glance (plan rows 10 and 11): it fills as the take's
 * stars are done, or, on the lesson's last, fills from the lesson's
 * moment and flashes sage on its chord.
 */
function LessonBar({ timeline, total, done }: { timeline: GlanceTimeline; total: number; done: number }) {
  useGlanceFrame(timeline);
  const last = !timeline.has("done")
    ? "wait"
    : timeline.beats.top?.sound === "lesson"
      ? timeline.has("top")
        ? "done"
        : "wait"
      : "fill";
  return <SegmentBar className="mt-2" total={total} done={done} last={last} />;
}

function Results({
  result,
  config,
  bests,
  levelUp,
  rewardsIn,
  rulesNote: rulesNoteFor,
  closing,
  earned,
  presence,
  tester,
  resultKey,
  wave,
  clipUrl,
  audioUrl,
  premium,
  coined,
  comeback,
  bossBefore,
  rideTo,
  first,
  plateau,
  anonymous,
  repCountBefore,
  line,
  takesBefore,
  streakNow,
  repair,
  repsNow,
  spineNow,
  firstToday,
  cueBefore,
  onCue,
  say,
  onHeard,
  startedAt,
  walkRows,
  streakMoment: owedStreak,
  onStreakShown,
  onUpgrade,
  onRetake,
  lost,
}: {
  result: AnalyzeResponse;
  config: RepConfig;
  bests: RewardMoment[];
  /** The levels this recording crossed (#498): the earned line under the ladder. */
  levelUp: LevelUpView | null;
  /** The level-up and the bests are worked out, or their read failed (lib/sound-recipes.ts withProof). */
  rewardsIn: boolean;
  /** The first take under #476 beside one scored before it (#491): its line under the delta. */
  rulesNote: RulesNote | null;
  closing: RewardMoment | null;
  /** A new best Index or three stars: Demos celebrates (D52). */
  earned: boolean;
  presence: PresenceResult | null;
  /** The account's tester row: undefined while read, null for no. */
  tester: TesterRow | null | undefined;
  /** The outbox key this recording travelled under. */
  resultKey: string | null;
  /** The take's loudness envelope, as the scoring wait drew it (the felt step's stage). */
  wave: number[];
  clipUrl: string | null;
  audioUrl: string | null;
  premium: boolean;
  /** The coins its sync paid this take: 0 until read, 1, or 3 on a comeback (#535). */
  coined: number;
  /** The first recording after a day without one (#535). */
  comeback: boolean;
  /** The weekly boss's: your most recent earlier boss's Ethos, null for your first, undefined unread or not a boss (plan row 13). */
  bossBefore?: number | null;
  /** Where a win would point (#536): the week's boss, Hostile Q&A, or nowhere. */
  rideTo: RideTo | null;
  /** This take's first (#538), or null. */
  first: { id: FirstId; text: string } | null;
  /** The plateau's line (#538): five takes in a row under your line. */
  plateau: { sentence: string; cue: string | null } | null;
  anonymous: boolean;
  repCountBefore: number | null;
  /** Your line before this take (#532); null for the weekly boss and before a first score. */
  line: number | null;
  /** Today's recordings before this one (#533). */
  takesBefore: number;
  streakNow: number;
  /** The day after a miss, as this take left it (lib/streak.ts repairAfterTake): still open, or null. */
  repair: RepairState | null;
  repsNow: RepRow[];
  /** Every recording after this one, for the stars, days and count. */
  spineNow: RepSpine[];
  /** No scored take earlier today (the reminder ask, #430). */
  firstToday: boolean;
  /** The cue carried into this take (#477): undefined while it is read, null for none. */
  cueBefore: CueState | null | undefined;
  /** Keeps the cue carried out of it. */
  onCue: (next: CueState) => void;
  /** Say it better's swaps and their state (#507), for the glance's proof token (#509); null until read. */
  say: { swaps: Swap[]; states: SwapStates } | null;
  /** The swap the token has just shown, heard: the screen's read keeps it for its next take. */
  onHeard?: (swap: Swap) => void;
  /** When this take started (ms), for the hour the reminder ask offers. */
  startedAt: number;
  /** A game's rows before this round and with it; null until read, or when the read failed. */
  walkRows: { before: GameRoundRow[]; now: GameRoundRow[] } | null;
  /** The streak's moment the screen owes (#480): played on the first exit that leaves. */
  streakMoment: StreakMomentView | null;
  /** The moment has played: the screen owes it no longer. */
  onStreakShown: () => void;
  onUpgrade: (ask: PaywallAsk) => void;
  onRetake: () => void;
  /** Where the mic went before Stop (#412): said under Demos's line, and as his line on a take too short to score. */
  lost: MicLost | null;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  /* Where this recording came from, if a lesson sent it (#258). Read
     here rather than threaded down through eighteen props. */
  const backTo = safeBack(searchParams.get("back"));
  /*
   * The take's one audio element (#424): the glance's moment, Hear it
   * back, a word's "Said at" (#411) and the Pause row's moments all play
   * through it, one sound at a time. It stays on the page under the
   * sheet, so a moment started on the glance keeps playing in the sheet.
   */
  const take = useTakeAudio(audioUrl, result.metrics.durationS);
  /* The reminder ask (#430, lib/reminder-ask.ts): on the day's first
     scored take, in the cue's slot, when this phone has no reminder. */
  /* One question at a time (#430 review): on a tester's glance the ask
     waits until "Did 665 feel right?" is answered, then takes the cue's
     slot. Before, both asked at once: eleven taps, Demos at 85px. */
  const [matchAnswered, setMatchAnswered] = useState(false);
  const asksMatch = showsMatchCheck({ tester, scorable: result.scorable !== false, clientId: resultKey });
  /*
   * The match check (migration 0020): a tester's one question about the
   * score, on the glance under Demos's line, so it is asked after the
   * score and beside it (#427: it was at the top of the last step, "since
   * the score is two steps back by then"). The numbers are frozen as they
   * land, so a later change on this screen can never rewrite what was
   * being answered.
   */
  const match = showsMatchCheck({
    tester,
    scorable: result.scorable !== false,
    clientId: resultKey,
  });
  const [snapshot] = useState(() =>
    scoreSnapshot(result, presence?.metrics.presenceScore ?? null)
  );
  /*
   * How it felt, asked before the score shows (0022): one tap, or Skip.
   * Only when the tester is already known as the results land, so it is
   * never asked once a number has been on screen. The answer is saved
   * at once and waits on the phone if it cannot land; the answer after
   * the score carries it then (lib/tester.ts withPending).
   */
  const [askingFelt, setAskingFelt] = useState(() => match);
  /*
   * What a screen reader is told when the result lands (#448). Stop,
   * the control that held the focus, is gone by then (and the streak's
   * moment comes after the results since #480, on the way out), so it
   * fell to the page and the result arrived in silence. The focus
   * goes to the results' name, and the name carries the number once the
   * number is on screen: never while "How did that feel?" is still
   * being asked, which comes before the score.
   */
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    head.current?.focus({ preventScroll: true });
  }, []);
  const heardScore =
    !askingFelt && result.scorable !== false && result.ethosIndex !== null
      ? `Your Ethos, ${result.ethosIndex} of 1000.`
      : "";
  /* The door's sheet, "The whole recording", over the glance. */
  const [sheetOpen, setSheetOpen] = useState(false);
  const reminder = useGlanceReminder({
    scored: result.scorable !== false,
    firstToday,
    startedAt,
    compact: asksMatch,
    /* One thing at a time (#491): the glance that says the jump is partly
       the new pause scoring asks nothing else. The ask is held, unspent,
       for the next day's first take. */
    hold: (asksMatch && !matchAnswered) || rulesNoteFor !== null,
    /* The first ask is its own sheet (#554): it waits while a tester is
       asked how it felt, and while the whole recording's sheet is up. */
    defer: askingFelt || sheetOpen,
  });
  const stopTake = take.pause;
  useEffect(() => {
    stopTake();
  }, [askingFelt, stopTake]);
  // `game:<gameId>:<questionId>` — a game rep keeps its game identity
  // through the debrief (#194).
  const game = config.lessonId.startsWith("game:")
    ? gameById(config.lessonId.split(":")[1])
    : null;
  /* The round, as the server measured it (lib/round.ts): its own reveal
     on the glance, the ladder in Demos's line and the sheet (the games
     plan, items 4 to 6). Null for anything that is not a game, and for a
     game whose phone sent nothing to measure. */
  const gameRound: GameRound | null =
    game && result.round && result.round.game === game.id ? result.round : null;
  /* The level this round ran at, which Another round keeps: the link's,
     the config's, else the one it was filed at. */
  const level = clampLevel(searchParams.get("level") ?? config.level ?? gameRound?.level ?? 1);
  const roundRows: LadderRow[] | null = walkRows?.now ?? null;
  const roundsNow = game && roundRows ? roundsToday(roundRows, game.id) : 1;
  /*
   * `lesson:<id>:<n>` — and a lesson rep keeps ITS identity for the
   * same reason (#273). A lesson is three practices that build on each
   * other, so the way forward out of practice one is practice two, not
   * a different lesson off the road. `nextInLesson` is null on the last
   * one, and then the way forward is out.
   */
  const practiceOf = parsePracticeId(config.lessonId);
  const lesson = practiceOf ? lessonById(practiceOf.lessonId) : null;
  const nextInLesson =
    lesson && practiceOf && practiceOf.practice < lesson.practices.length
      ? practiceOf.practice + 1
      : null;
  /* A lesson's last practice is its ending (the #427 review: practice 3's
     glance looked exactly like practice 1's, and its one tap repeated the
     header). The lesson the tap goes on to is Lessons' Up next, read
     with this take in; a practice of this lesson still without a take
     comes first. */
  const lessonEnd = !!lesson && !!practiceOf && !nextInLesson;
  const lessonDoneNow = lessonEnd && lesson ? lessonProgress([...spineNow, { lesson_id: config.lessonId }]) : null;
  const missingPractice =
    lessonEnd && lesson && lessonDoneNow && (lessonDoneNow[lesson.id] ?? 0) < lesson.practices.length
      ? (lesson.practices
          .map((_, i) => i + 1)
          .find(
            (n) =>
              n !== practiceOf?.practice &&
              !spineNow.some((r) => r.lesson_id === `lesson:${lesson.id}:${n}`)
          ) ?? null)
      : null;
  const [focusTrait] = useState(() => traitForSaid(buildPortfolio(readOnboarding().answers).focus?.said ?? null));
  /* What the introduction recorded as bothering them, in their words ("rushing"). */
  const [focusSaid] = useState(() => buildPortfolio(readOnboarding().answers).focus?.said ?? null);
  const upNext = lessonEnd && lessonDoneNow && missingPractice === null ? upNextLesson(lessonDoneNow, focusTrait) : null;
  /* Whatever sent this rep gets the loudest button back: the trait
     walk's closing screen, the whole reason that walk exists. A lesson
     says its own next, above. */
  const returnIsPrimary = !game && !lesson && backTo !== null;

  /*
   * The save-progress wall (DECISIONS #134). The exits route through
   * it rather than it replacing the glance: the debrief stays a
   * debrief, #105's ending stays "Next lesson", and the decline
   * continues to exactly the destination that was tapped — a wall that
   * eats the tap it intercepted reads as a bait-and-switch.
   */
  /* Latched with its moment when an exit routes through it: the wall marks
     itself shown as it mounts, so a moment read again on a later render
     (the glance's beats still landing under it) was null, and the wall
     fell away to the glance it had just covered. */
  const [gateTo, setGateTo] = useState<{ href: string; moment: NonNullable<typeof gate> } | null>(null);
  const gate = gateMoment({
    anonymous,
    repCountBefore,
    streakNow,
    shown: gatesShown(),
  });

  /*
   * The day-3 progress moment (DECISIONS #11's placement, lib/pro-moment),
   * since #427 only on an exit that leaves: "Practice 2 of 3" goes
   * straight on, so nothing stands between a lesson's practices. The save
   * wall outranks it, and a deferred moment stays due for a later exit.
   */
  const [proTo, setProTo] = useState<string | null>(null);
  /* Since day one's real day 1 (#545): past the newest 90 the list read
     starts after it, so the spine names it and that one row is read
     whole while the glance is up. Until it lands, the list's own oldest
     stands, as it did before. */
  const [dayOne, setDayOne] = useState<RepRow | null>(null);
  const missingDayOne = dayOneMissing(spineNow, repsNow);
  useEffect(() => {
    if (!missingDayOne) return;
    let live = true;
    fetchRep(missingDayOne)
      .then((row) => {
        if (live && row) setDayOne(row);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [missingDayOne]);
  const sinceReps = useMemo(() => withDayOne(repsNow, dayOne), [repsNow, dayOne]);
  const daysSpoken = trainedDays(spineNow).length;
  const proDue = proMomentDue({
    premium,
    daysSpoken,
    repCount: spineNow.length,
    shown: proMomentShown(),
    /* Since day one stands only on two measured ends on two calendar days
       (#526 and its review): with fewer it would be bare ground under its
       eyebrow, or "Day 1" under both numbers, so it waits, unshown. */
    comparable: sinceStands(sinceDayOneCard(sinceReps)),
  });
  /*
   * Every exit lands here. "Go again" from the address already on screen
   * would push the same URL, which Next treats as nothing (same route,
   * same key, no reset), so the tap and the walls' "Not now" were dead.
   * The recording on screen resets in place instead: Go again stands in
   * for the hidden Retake (#220).
   */
  const go = (href: string) => {
    if (sameRepScreen(href, searchParams)) onRetake();
    else router.push(href);
  };
  /*
   * The ask after the taste (the games plan, item 13; research 5): a free
   * account finishing today's free round of a Premium game meets the plum
   * sheet once per game, on its way out, leading with that round's own
   * number, after the streak's moment when that exit owes one (#480);
   * the decline goes on to wherever was tapped. The plan is read here, so an unread plan is never taken
   * for free.
   */
  const [planFree, setPlanFree] = useState<boolean | null>(null);
  const premiumGame = !!game && needsPremium(game);
  useEffect(() => {
    if (!premiumGame) return;
    let live = true;
    fetchProfile()
      .then((p) => {
        if (live) setPlanFree(p ? !p.premium : null);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [premiumGame]);
  const freeTaste =
    !!game && premiumGame && planFree === true && !premium && gameOfTheDay(dayKey(new Date())) === game.id;
  const [tasteSeen, setTasteSeen] = useState(() => (game ? tasteShown(game.id) : true));
  const tasteDue = freeTaste && !tasteSeen;
  const [tasteTo, setTasteTo] = useState<string | null>(null);
  /* Today's free round is spent: this was it, so the game is not open
     to this account again until tomorrow's, and Another round is a door
     to the sheet. Known from the round itself, whatever the rows read
     after it did (games review, finding 3). */
  const replayClosed = freeTaste;
  const openTaste = (to: string) => {
    if (!game) return;
    markTasteShown(game.id);
    setTasteSeen(true);
    setTasteTo(to);
  };
  /*
   * At most one beat between a tapped exit and where it goes, in
   * exitBeat's order (#427, #480): the streak's moment on the first exit
   * that leaves after the take that made today count, the save wall, the
   * taste, then, only on an exit that leaves the session, Since day one.
   * The moment's Continue carries on with the same exit, through the
   * asks in their order, still at most one. The reminder ask is on the
   * glance itself (#430).
   */
  const [streakTo, setStreakTo] = useState<{ href: string; moment: StreakMomentView } | null>(null);
  const exit = (href: string, { leaves }: { leaves: boolean }, afterStreak = false) => {
    /* Continue and Back cut the glance's sound and haptic at once (plan
       section 4), a beat that keeps the route included: the streak's
       moment, the save wall and the sheets otherwise played over a
       fanfare still ringing and a felt pattern still running. */
    silenceAll();
    const beat = exitBeat({
      gate: gate !== null,
      tasteDue,
      proDue,
      leaves,
      streakDue: owedStreak !== null,
      afterStreak,
    });
    if (beat === "streak" && owedStreak) setStreakTo({ href, moment: owedStreak });
    else if (beat === "gate" && gate !== null) setGateTo({ href, moment: gate });
    else if (beat === "taste") openTaste(href);
    else if (beat === "pro") setProTo(href);
    else go(href);
  };
  /* Another round (F6a, M7): the same game at the same level, a question
     not answered lately (drawFresh over this game's own rows). It stays
     in the session, so nothing but the walls stands before it. */
  const anotherRound = () => {
    if (!game) return;
    if (replayClosed) {
      if (tasteDue) openTaste("/games");
      else onUpgrade({ reason: "Premium games", headline: tasteHeadline(game, gameRound), taste: TASTE_LINE });
      return;
    }
    const asked = askedIdsFrom(
      [config.lessonId, ...[...(roundRows ?? [])].reverse().map((r) => r.lesson_id)],
      game
    );
    exit(repHref({ game: game.id, q: drawFresh(game, asked).id, level }), { leaves: false });
  };

  /*
   * M07: what was practised names the results, read from the rep config:
   * the lesson's title, the weekly boss (one name, #494), the game's name, or
   * Today's practice. Never "Lesson complete" on a recording that was
   * not a lesson (most of them are the floor, a boss or a game).
   */
  const practised = lesson
    ? lesson.title
    : config.kind === "boss"
      ? "Weekly boss"
      : game
        ? roundHeader(game.name, roundsNow)
        : "Today's practice";
  /* The header's back (#427): what was practised is its visible label,
     at BackLink's geometry; its name starts with that label and says
     where it goes (WCAG 2.5.3, the review: "tap The cold open" matched
     nothing). It leaves the session. A lesson's practice goes back to
     its lesson, the last one too: the tap there names the next lesson. */
  const backHref = lesson
    ? (backTo ?? `/lessons/${lesson.id}`)
    : returnIsPrimary
      ? "/"
      : (backTo ?? (game ? "/games" : "/"));
  const backWhere = backHref === "/" ? "back to Today" : backHref === "/games" ? "back to Practice" : "back to the lesson";
  const backName = `${practised}, ${backWhere}`;

  /*
   * The felt question fades out as one block (200ms ease-out), then the
   * glance arrives from the right. Reduced motion skips the fade out, and
   * the arrival is its one 200ms fade.
   */
  const [leaving, setLeaving] = useState(false);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
  }, []);
  const feltDone = (felt: Felt | null) => {
    if (leaving) return;
    if (felt && resultKey) {
      void saveMatch(feltRow({ clientId: resultKey, repId: result.repId, felt }));
    }
    if (prefersReducedMotion()) {
      setAskingFelt(false);
      return;
    }
    setLeaving(true);
    leaveTimer.current = setTimeout(() => {
      setLeaving(false);
      setAskingFelt(false);
    }, 200);
  };

  /*
   * The round's own reveal (F3). Nothing rises over the glance since #480
   * (the streak's moment comes on the way out), so the reveal no longer
   * waits for a celebration. The round won has its own sound since #505,
   * on the glance's clock after its stars (`glanceCues`), and its haptic
   * rides that same cue (`glanceHaptics`, roundWon at the top slot), so it
   * is felt once, after the stars (the review of #571: a timer here
   * played it too, before any star). The streak's moment keeps its own.
   */
  const [revealed, setRevealed] = useState(false);
  const reveal =
    game && gameRound
      ? roundReveal(game, gameRound, gameRound.game === "qa" && roundRows ? heldInARow(roundRows) : 0)
      : null;
  const landed = () => setRevealed(true);
  /* What the round paid, as the server says it (#510): none for a round
     that earned no star, and then the card carries no XP line. */
  const xp =
    gameRound
      ? xpLine({
          gameId: gameRound.game,
          xpMultiplier: result.xpMultiplier,
          mods: result.mods,
          level: gameRound.level,
          stars: result.metrics.stars,
          paid: result.xp,
        })
      : null;
  /* The round card, whole (its track, its number, its line and the XP),
     is the top of the sheet (the #427 review): on the glance it was a
     second hero and seven numbers, and the glance now has every other
     glance's shape, Demos saying the round's result with its moment. In
     the sheet it is drawn at its end state; its line keeps its card, so
     "after it" has its cut-in beside it. */
  const roundCard =
    gameRound && reveal ? (
      <RoundCard
        round={gameRound}
        reveal={reveal}
        xp={xp}
        words={result.words}
        pauses={result.metrics.pauses}
        audioUrl={audioUrl}
        played
      />
    ) : null;
  /* The round's reveal state lands once the Index has counted, now the
     card is behind the door. */
  const landedRef = useRef(landed);
  landedRef.current = landed;
  const hasReveal = !!reveal;
  useEffect(() => {
    if (!hasReveal || revealed) return;
    const t = setTimeout(() => landedRef.current(), prefersReducedMotion() ? 0 : DURATION.celebrate);
    return () => clearTimeout(t);
  }, [hasReveal, revealed]);
  /* Demos's cut-ins, marked on Hear it back's track (the games plan, item 4). */
  const cutInMarks = (gameRound && gameRound.game !== "rush" ? gameRound.cutIns : [])
    .filter((f) => f.at !== null)
    .map((f) => ({ t: f.at as number, line: f.line }));
  /* The ladder (M5): its meaning is the glance's cue ("One more round
     opens level 2."), the sheet keeps all of it, and a level opened or a
     game mastered is the earned line and the closing moment. */
  const ladder: LadderView | null =
    game && walkRows
      ? ladderView(
          game,
          ladderState(walkRows.before, game.id),
          ladderState(walkRows.now, game.id),
          gameRound ? gameRound.counted : null
        )
      : null;
  const closingNow = ladder?.moment ?? closing;

  /*
   * What the glance says (lib/glance.ts): Demos's one line about the
   * practice's own trait, its moment and its cue; a game's ladder in its
   * place; and the earned line. Fitted to the budget with everything else
   * on the screen, so the cue is what goes first.
   */
  const scorable = result.scorable !== false;
  const capped = result.judged.capped && result.ethosIndex === null && scorable;
  const trait = glanceTrait(config);
  /* The lesson's ending (the #427 review): its three practices' own
     counts in the earned slot, read off the newest take of each and this
     one off the screen. */
  const lessonLine =
    lessonEnd && lesson && practiceOf && scorable && missingPractice === null
      ? lessonDone(
          trait,
          lessonTakes({
            lessonId: lesson.id,
            of: lesson.practices.length,
            practice: practiceOf.practice,
            current: {
              fillers: result.metrics.fillerCount,
              pauses: result.metrics.pauses,
              wpm: result.metrics.wpm,
              index: result.ethosIndex,
            },
            rows: repsNow,
          })
        )
      : null;
  /* No cue on a lesson's ending: the tap names the next lesson and the
     line under Retake the next day. A practice still owed names itself. */
  const lead = lessonEnd
    ? missingPractice !== null
      ? `Practice ${missingPractice}:`
      : null
    : cueLead({
        lesson: lesson && practiceOf ? { practice: practiceOf.practice, of: lesson.practices.length } : null,
        boss: config.kind === "boss",
        game: !!game,
      });
  /*
   * The cue being carried (#477, lib/carried-cue.ts). On a take whose cue
   * is "Next time:" (Today's practice, a topic of your own; never a
   * lesson's practice, a game or the boss, whose cues point at the next
   * practice, the ladder and next week), the glance's cue is the one
   * carried to tomorrow: the take's weakest measurable thing, phrased as
   * what to do instead. The day's first take answers yesterday's first,
   * with its number, in Demos's line. Worked out once, from the cue as it
   * was when the take landed, so the save below never feeds back into
   * it. While the cue is still being read (unknown), nothing is answered
   * or written, and the glance keeps its own line.
   */
  const [cueStep] = useState(() =>
    lead === "Next time:" && scorable && !capped && cueBefore !== undefined
      ? carryCue({
          before: cueBefore,
          take: { metrics: result.metrics, tier1: result.tier1, transcript: result.transcript, words: result.words },
          today: cueDay(new Date(startedAt)),
          practice: config.practice?.trait ?? null,
        })
      : null
  );
  const cueSaid = cueStep
    ? cueGlance(cueStep, { metrics: result.metrics, tier1: result.tier1, transcript: result.transcript, words: result.words })
    : null;
  const cueNext = cueStep?.next ?? null;
  useEffect(() => {
    if (cueNext) onCue(cueNext);
    // Once per take: the step is fixed when the take lands.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cueNext]);
  /* A game round: Demos says the round's result with its moment, and the
     cue is what the ladder's count means (the #427 review). */
  const saidTake =
    lost && !scorable
      ? /* The mic went and left too little to score: what happened, said once, and the way on. */
        { ...plain(micLostSaid(lost)), cue: null }
      : gameRound && reveal && scorable
      ? roundGlance({ round: gameRound, reveal, cue: ladder ? ladderCue(ladder.line) : null })
      : cueSaid
        ? { ...cueSaid.line, cue: cueSaid.cue }
        : glanceLine({
          trait,
          metrics: result.metrics,
          words: result.words,
          transcript: result.transcript,
          capped,
          scorable,
          lead,
        });
  /* The first scored recording leads with the concern the introduction
     recorded, in that trait's own line ("You said rushing: 184 words a
     minute."), with no cue (the reel's honest wins, build 2; lib/glance.ts
     baselineLine). Fillers, trailing off, rambling or no answer: null, and
     the take's own line stands. */
  const firstSaid = baselineTake({
    repCountBefore,
    ethosIndex: result.ethosIndex,
    previousIndex: result.previousIndex,
    game: !!gameRound,
  })
    ? baselineLine({ said: focusSaid, metrics: result.metrics, words: result.words, transcript: result.transcript, scorable, capped })
    : null;
  /* The plateau (#538): five takes in a row under your line, and Demos
     says what moved, or the flat thing and the next tactic. Today's
     practice and your own topic only; a lesson, a game and the boss keep
     their own line. */
  const plateauSaid =
    plateau && !lesson && !gameRound && config.kind !== "boss" && scorable && !capped
      ? { ...plain(plateau.sentence), cue: plateau.cue ?? saidTake.cue }
      : null;
  const said = firstSaid ?? plateauSaid ?? saidTake;
  const earnedNow = scorable
    ? (lessonLine ??
      earnedLine({
        bests,
        ladderMoment: ladder?.moment ?? null,
        levelUp,
        trait,
        presence:
          presence && premium
            ? { score: presence.metrics.presenceScore, previous: result.previousPresence ?? null }
            : null,
        accuracy: result.accuracy?.score ?? null,
      }) ??
      /* A first (#538) under every other earned line, and under the comeback (#535). */
      (first && !comeback && !gameRound ? { text: first.text, short: null, tone: "earned" as const } : null))
    : null;
  /* The first take under #476 (#491): under the delta, once. A note on
     the best it passed is said only where the glance says "Best yet", so
     its number is on screen. */
  const rulesNoteText = rulesNoteShown(rulesNoteFor, { scorable, earned: earnedNow?.text });
  useEffect(() => {
    if (rulesNoteText) markRulesNoteTold();
  }, [rulesNoteText]);
  /* A capped take (#514: a free account's fourth of the day) says the
     day's count and when its Ethos score comes back, the meter under
     Record's own pattern (the premium-states plan, S1), and from day 3
     the Premium door on its own line (lib/allowance-copy.ts). Its words
     ride on the glance's ceiling. */
  const cappedDoor = capped && daysSpoken >= PRO_MOMENT_DAYS;
  const cappedLine = capped ? `${scoredToday(DAILY_GRANT)} ${SCORED_BACK}${cappedDoor ? ` ${SEE_PREMIUM}` : ""}` : null;
  /* The way on, the same in the shelf and the sheet's foot: its words and
     where it goes (lib/way-on.ts). A lesson's ending names the next
     lesson, Lessons' Up next; the header's back is the way to this one.
     A take with no lesson and no game is done for today and leaves for
     Today, so the streak's moment plays (#493: it named the old road's
     next drill, a lesson the Lessons tab does not list). */
  const lessonBack = lesson ? (backTo ?? `/lessons/${lesson.id}`) : null;
  const onward = wayOnFor({
    game,
    lesson,
    nextInLesson,
    missingPractice,
    upNext,
    lessonBack,
    backTo: returnIsPrimary ? backTo : null,
  });
  const wayOn: { label: string; go: () => void } =
    onward.kind === "round"
      ? { label: onward.label, go: () => anotherRound() }
      : { label: onward.label, go: () => exit(onward.href, { leaves: onward.leaves }) };
  /* A take too short to score: the one tap is Retake, so it does what
     Demos just asked, and the way on is the quiet link (the review: the
     tap moved on while he said "Give it 60 to 90 seconds"). */
  const retakeFirst = !scorable;
  /* The day after a miss (closure.md row 14), once its first recording of
     20+ words is in: "One more" records again on the same topic (the
     first take stays stored), "Done for today" is the quiet link that
     still leaves for Today, and the ending's line slot says what the
     second does. Decided at the glance's first frame, never after. Only
     where the take is done for today: Today's practice or a topic of your
     own, never a lesson, a game or the boss. */
  const [repairWay] = useState(() =>
    repairWayOn({
      repair,
      scorable,
      label: onward.label,
      doneForToday: DONE_FOR_TODAY,
      lesson: !!lesson,
      game: !!game,
      boss: config.kind === "boss",
    })
  );
  /*
   * Run it back (#533, docs/growth/casinos.md feature 4): after a close
   * finish (the next star one or two slips away, or the score under your
   * line by less than 10), the tap records again on the same topic,
   * blackjack's next hand, and the way on is the quiet link. Only where a
   * take is done for today (never a lesson, a game or the boss), and only
   * within the day's first three takes: the casino takes the stopping cue
   * away, Ethos keeps one. Decided at the glance's first frame.
   */
  const [runBack] = useState(() => {
    if (retakeFirst || repairWay || lesson || gameRound || config.kind === "boss") return false;
    if (takesBefore + 1 >= RUN_BACK_TAKES) return false;
    const m = result.metrics;
    const nearStar = closeGoals({ slips: m.fillerCount + m.repairCount, durationS: m.durationS, stars: m.stars }).some(isCloseGoal);
    const nearLine = result.ethosIndex !== null && line !== null && result.ethosIndex < line && line - result.ethosIndex < 10;
    return scorable && (nearStar || nearLine);
  });
  /* Ride the win (#536): after a take over your line or with three stars,
     the quiet link under the way on is a harder practice, once a day, in
     Retake's place (the win is the number above it, said once). Never
     beside Run it back, the repair or a lesson, and fixed at the glance's
     first frame. */
  const [ride] = useState(() =>
    retakeFirst || repairWay || lesson || gameRound || config.kind === "boss" || runBack || capped || !scorable
      ? null
      : rideOffer({ ethosIndex: result.ethosIndex, line, stars: result.metrics.stars }, rideTo, offeredOn())
  );
  useEffect(() => {
    if (ride) markOffered();
  }, [ride]);
  const primaryLabel = retakeFirst ? "Retake" : repairWay ? repairWay.tap : runBack ? RUN_BACK : wayOn.label;
  /* A lesson's practice too short to score does not move the lesson on:
     Retake is the tap, and the quiet link goes back to the lesson, not to
     its next practice ("Practice 2 of 3" skipped the one still open). */
  const unscoredPractice = retakeFirst && !!lesson && !!lessonBack;
  const quietLabel = unscoredPractice
    ? "Back to the lesson"
    : retakeFirst || runBack
      ? wayOn.label
      : repairWay
        ? repairWay.quiet
        : ride
          ? ride.tap
          : "Retake";
  const primaryGo = retakeFirst || repairWay || runBack ? onRetake : wayOn.go;
  const quietGo = unscoredPractice
    ? () => exit(lessonBack as string, { leaves: true })
    : retakeFirst || repairWay || runBack
      ? wayOn.go
      : ride
        ? () => exit(ride.href, { leaves: true })
        : onRetake;
  /* The ending's one quiet line under Retake: the streak's next day. On
     the repair's glance, the same slot says what the second recording does. */
  const comeBack = repairWay ? repairWay.line : lessonEnd && missingPractice === null ? comeBackLine(streakNow) : null;

  /* Against your line (#532), the honest fifty-fifty; the boss against
     your last boss, whenever it was (plan row 13), or last week's where
     the recordings before it could not be read. */
  const bossKnown = config.kind === "boss" && bossBefore !== undefined;
  const delta =
    result.ethosIndex !== null && line !== null
      ? result.ethosIndex - line
      : result.ethosIndex !== null && bossKnown
        ? bossBefore === null
          ? null
          : result.ethosIndex - bossBefore
        : result.ethosIndex !== null && result.previousIndex !== null
          ? result.ethosIndex - result.previousIndex
          : null;
  const baseline = repCountBefore === 0;
  /* A moment: Demos takes his share of the glance's height first. */
  const bigMoment = earned || baseline || comeback || !!lessonLine || !!ladder?.moment;
  /* What the take won beyond its stars, for its sounds (#505): a lesson
     done, a level (a game's rung, or a trait's #498 level-up, which
     lands after the stored row and swaps into the waiting top slot), a
     best, a round won, the week's boss. The stars are the take's own. */
  /* Worked out from what the glance shows (lib/glance.ts glanceWinOf),
     so a sound never claims what the screen does not: a best is a best
     Ethos, a record the earned line's, the comeback once its coins are
     credited, the boss once beaten (the YAY wave). */
  const sounds = glanceWinOf({
    bests,
    trait,
    scorable,
    lessonDone: !!lessonLine,
    levelUp: !!levelUp,
    ladder: ladder?.moment?.headline ?? null,
    roundWon: !!reveal?.win,
    boss:
      config.kind === "boss" &&
      bossBeaten({ index: result.ethosIndex, stars: result.metrics.stars, last: bossBefore }),
    first: !!earnedNow && earnedNow.text === first?.text,
    comeback,
    coins: coined,
    comebackCoins: COMEBACK_COINS,
  });
  const scoreWords =
    result.ethosIndex !== null
      ? [
          String(result.ethosIndex),
          "/1000",
          delta !== null && delta !== 0
            ? `▲ ${Math.abs(delta)} ${line !== null ? lineWords(delta) : bossKnown ? BOSS_AGAINST : config.kind === "boss" ? "on last week's boss" : "since last time"}`
            : delta === null && bossKnown
              ? FIRST_BOSS
              : delta === null && baseline
                ? "Day 0. Everything after this has a number to beat."
                : "",
        ]
      : !scorable
        ? ["Not scored."]
        : [String(result.metrics.fillerCount), "fillers", cappedLine ?? ""];
  /* The goal under each star (#504), counted, and riding on the ceiling. */
  const goals = closeGoals({
    slips: result.metrics.fillerCount + result.metrics.repairCount,
    durationS: result.metrics.durationS,
    stars: result.metrics.stars,
  });
  const testerWords = match && resultKey ? `Tester Did ${snapshot.index ?? "the score"} feel right? Too low About right Too high` : "";
  /*
   * Say it better's proof (#509): this take said a saved swap's better
   * phrase, found in Whisper's text as the count reads it and in its
   * timed words for the moment. Only a stored take the count reads
   * proves anything (the token marks the swap heard): one with its
   * number, or a capped one, which the meter alone left without it (the
   * reel's extra A, lib/say.ts usesOf). Decided once, at the glance's first frame, from the
   * swaps as they were read when the recorder opened: a read that lands
   * after it shows nothing here (no token ever arrives under the reader,
   * rule 8) and leaves the swap unheard for the next take to prove. Said
   * once a swap (markHeard). It stands outside the ceiling, so it never
   * waits (lib/glance.ts fitGlanceProof).
   */
  const [sayAtLanding] = useState(say);
  const proof = useMemo(
    () =>
      scorable && (result.ethosIndex !== null || capped) && sayAtLanding
        ? proofIn(sayAtLanding.swaps, sayAtLanding.states, {
            id: result.repId,
            transcript: result.transcript,
            words: result.words,
            startedAt: new Date(startedAt),
          })
        : null,
    [scorable, result.ethosIndex, capped, result.repId, result.transcript, sayAtLanding, result.words, startedAt]
  );
  const fit = fitGlanceProof(
    {
      fixed: [
        practised,
        coined ? `+${coined}` : "",
        /* The comeback's line stands in the earned line's slot when nothing
           holds it (#535): a best or a level-up keeps it, and the header's
           "+3" says the payout. */
        comeback && !earnedNow ? COMEBACK_LINE : "",
        ...scoreWords,
        SHEET_NAME,
        primaryLabel,
        quietLabel,
        comeBack ?? "",
        testerWords,
        reminder.words,
        rulesNoteText ?? "",
        ...goals,
      ],
      line: said.sentence,
      /* The reminder ask takes the cue's slot (#430). */
      cue: reminder.node ? null : said.cue,
      earned: earnedNow,
      /* The carried cue's shorter forms (#477): the line's number without
         its chip, the cue without "Tomorrow:", tried before the cue goes. */
      lineShort: cueSaid && !firstSaid && !plateauSaid ? cueSaid.lineShort.sentence : null,
      cueShort: cueSaid && !firstSaid && !plateauSaid && !reminder.node ? cueSaid.cueShort : null,
    },
    /* The repair's line rides on the ceiling, as the ask's words do; what
       its taps add past that, the carried cue gives up first. */
    repairBudget(
      starsBudget(
        rulesBudget(
          askBudget(
            testerWords
              ? GLANCE_WORDS_TESTER
              : lessonLine
                ? GLANCE_WORDS_LESSON_DONE
                : delta === null && baseline
                  ? GLANCE_WORDS_FIRST
                  : GLANCE_WORDS,
            reminder.words
          ),
          rulesNoteText
        ),
        goals
      ),
      repairWay?.line ?? null
    ),
    proof
  );
  const token = fit.proof;
  useEffect(() => {
    if (!token || !sayAtLanding) return;
    const swap = sayAtLanding.swaps.find((s) => s.key === token.key);
    if (swap) {
      void markHeard(sayAtLanding.states, swap).catch(() => {});
      onHeard?.(swap);
    }
    // Once per take: the proof is fixed at the glance's first frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token?.key]);
  /*
   * The token's door (#509): the swap's own sheet from Say it better,
   * over the results, never through exit(): it leaves nothing, so the
   * streak's moment and Since day one stay on the ways that leave, and
   * its Done comes back to the glance with focus on the token. The page's
   * read is asked for as the token lands (the stored take is in it now),
   * so the sheet's counts and sentence are the page's own once it lands;
   * a tap before then opens the sheet at once on what this take proved,
   * and a read that fails leaves it there.
   */
  const [swapItem, setSwapItem] = useState<SayItem | null>(null);
  const [swapAsked, setSwapAsked] = useState(false);
  /* What this take proved, held from the token's first frame: the sheet
     opens on it at once, and on it for good when the read fails (lib/say.ts
     provedView; the #509 review: a tap waited on the whole read). */
  const proved = useMemo((): SayItem | null => {
    if (!token || !sayAtLanding || !result.repId) return null;
    const swap = sayAtLanding.swaps.find((s) => s.key === token.key);
    return swap ? provedView(swap, sayAtLanding.states, { id: result.repId, transcript: result.transcript }) : null;
    // Once per take: the token is fixed at the glance's first frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token?.key]);
  useEffect(() => {
    if (!token || !sayAtLanding) return;
    let live = true;
    fetchSay().then(
      (read) => live && setSwapItem(read.items.find((i) => i.swap.key === token.key) ?? null),
      () => {}
    );
    return () => {
      live = false;
    };
    // Once per take: the token is fixed at the glance's first frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token?.key]);
  const sheetItem = swapItem ?? proved;
  const swapOpen = swapAsked && sheetItem !== null;
  /* Its sound and Demos's cheer wait for the take's other rewards: a
     level-up read after the stars keeps its fanfare (the #509 review). */
  const win = withProof(sounds, !!token, rewardsIn);
  /* A lesson's ending is a moment too: he celebrates it. So is a swap
     proved, when no bigger moment owns the glance (#509, proofLeads): the
     same rank its sound plays at. */
  /* Three stars are known from the first frame (lib/rewards celebrates):
     his pose comes on three's chord, never a read later. */
  const celebrateNow =
    earned || (scorable && result.metrics.stars >= 3) || !!lessonLine || proofLeads({ ...win, stars: result.metrics.stars });
  /* The glance's clock (the YAY wave, plan section 3), kept here so the
     header's coins and the lesson's bar land on the glance's own frames:
     the coins pop and ping when the ledger has credited them, after the
     take's last land; the lesson's segment fills as its stars are done. */
  const [glanceCounted, setGlanceCounted] = useState(false);
  /* The clock stops when an exit covers the glance (the save wall, the
     progress moment, the streak's): nothing lands under it. */
  const timeline = useGlanceBeats({
    go: !askingFelt && glanceCounted && gateTo === null && proTo === null && streakTo === null,
    live: true,
    win: { ...win, stars: result.metrics.stars },
    ethosIndex: result.ethosIndex,
    line,
    coins: coined,
    celebrate: celebrateNow,
    settled: rewardsIn,
  });
  const shown = fit.short && cueSaid && !plateauSaid ? cueSaid.lineShort : said;
  const glance: GlanceView = {
    parts: shown.parts,
    moment: shown.moment,
    cue: fit.cue,
    earned: fittedEarned(earnedNow, fit.earned),
    held: cueSaid?.held ?? false,
    rulesNote: rulesNoteText,
    proof: token ? { ...token, open: () => setSwapAsked(true) } : null,
  };
  const upgradeRead = () =>
    onUpgrade({
      reason: CAPPED_REASON,
      headline: "Keep the coaching coming",
    });
  const cappedNote = capped ? (
    <div className="flex flex-col items-center">
      <AllowanceMeter used={DAILY_GRANT} className="mt-1.5" />
      {/* The map's #1 surface (docs/growth/04 §1.1): came back for a
          fourth score the same day, right after finished work. From day
          3, one quiet door on its own line under the count; the count
          already says when the score is back, so the door only names
          the tier. */}
      {/* A text-link: its 44pt target is its own ::after, so the door
          adds one line's height to the glance, not a 44pt row. */}
      {cappedDoor && (
        <button data-capped-door onClick={upgradeRead} className="text-link mt-1.5 text-plum-700">
          <PremiumDoor>{SEE_PREMIUM}</PremiumDoor>
        </button>
      )}
    </div>
  ) : null;
  /* The tester's question, on the glance under Demos's line: after the
     score and beside it, its strings and grey controls unchanged. A
     tester on an older consent reads that testing is paused instead. */
  const under =
    match && resultKey ? (
      <MatchCheck
        key={resultKey}
        clientId={resultKey}
        repId={result.repId}
        scores={snapshot}
        className="mt-4 [@media(max-height:599px)]:mt-2"
        onAnswered={() => setMatchAnswered(true)}
        glance
      />
    ) : pausedTester(tester) ? (
      <div className="mt-4">
        <p className="eyebrow">{DOOR_COPY.settingsTesting}</p>
        <TesterPaused back="/" className="mt-1" />
      </div>
    ) : lost && scorable ? (
      /* Where the mic went before Stop (#412): the wait said it on the
         panel, and the glance says it once more under his line, grey. A
         take too short to score says it as his line instead. */
      <p data-mic-lost="" className="mt-4 text-center text-caption text-stone-500 [@media(max-height:599px)]:mt-2">
        {micLostLine(lost)}
      </p>
    ) : null;

  /* The sheet's body, in sheetSections' order (#427). */
  const sections = sheetSections({
    bests: bests.length,
    accuracy: !!result.accuracy,
    round: !!roundCard,
    audio: !!audioUrl,
    fillers: result.metrics.fillers.length,
    coach: !!(result.coach?.strength || result.coach?.supply),
    capped: result.judged.capped,
    presence: !!presence,
    closing: !!closingNow,
    ladder: !!ladder,
  });
  /* The trend in words on the Filler control row (#471, plan §7): this
     take's fillers a minute against the first week's, only where the
     read reaches back to the first recording (fetchReps holds the newest
     90; the spine counts every one). */
  const fillersTrend = fillerTrend({
    reps: repsNow,
    complete: repsNow.length > 0 && spineNow.length <= repsNow.length,
    now: {
      fillerCount: result.metrics.fillerCount,
      durationS: result.metrics.durationS,
      scorable: result.scorable !== false,
    },
    at: new Date(),
  });
  const sheetSlots = {
    records: (
      <section>
        <h2 className="section-head">Records broken</h2>
        <div className="mt-3 space-y-3">
          {bests.map((b, i) => (
            <Moment key={i} moment={b} />
          ))}
        </div>
      </section>
    ),
    /* The round, then the door to every round played (#491): the Log's
       Games side, one tap from the round just finished. Through exit(),
       as the way on is, so a streak's moment still owed plays first.
       Retake's pill (rounded-tap, px-3) so its press veil is a pill, not
       a square, pulled 12px left so the words stay on the card's edge. */
    round: roundCard ? (
      <div>
        {roundCard}
        <button
          type="button"
          data-games-log-door
          onClick={() => exit(GAMES_LOG_HREF, { leaves: true })}
          className="press -ml-3 mt-1 -mb-3 flex min-h-11 w-fit items-center rounded-tap px-3 text-link text-stone-500"
        >
          {GAMES_LOG_LABEL}
        </button>
      </div>
    ) : null,
    /* Presence's number heads its section, so it is always behind the
       door (the review: the glance's earned line shows it only when
       nothing else was earned, and the sheet drew the video and the
       moments but never the score). A free account's door stays as it was. */
    presence: presence ? (
      <div className="[&>*:first-child]:mt-0!">
        {premium && (
          <PresenceScore
            score={presence.metrics.presenceScore}
            previous={result.previousPresence ?? null}
            premium
            onUpgrade={() => {}}
          />
        )}
        <PresenceDetail
          metrics={presence.metrics}
          moments={presence.moments}
          premium={premium}
          videoUrl={clipUrl}
          onUpgrade={() =>
            onUpgrade({
              reason: "Delivery readout · premium",
              headline: "See what the camera measured",
            })
          }
        />
      </div>
    ) : null,
    /* The ending (#423, bent by #427): the sheet's last word, no card,
       its number in the colour of what it measured. A level opened or a
       game mastered is the same note in sage. */
    closing: closingNow ? <ClosingNote moment={closingNow} /> : null,
    ladder: ladder ? (
      <section>
        <p className="font-display text-detail">{ladder.head}</p>
        <p className="mt-1 text-body text-stone-600 text-pretty">{ladder.line}</p>
        {ladder.rule && <p className="mt-1 text-caption text-stone-500 text-pretty">{ladder.rule}</p>}
      </section>
    ) : null,
  };

  /*
   * The one way forward (M07, #273, #194, #220), live from the glance's
   * first frame, and the same tap at the sheet's foot. Buttons, not
   * Links: the exits go through exit(), which may route via a wall first.
   *
   * It wears the arrow (#459, Timothy: "10 for feedback"): this is the
   * tap that moves you on, so its words start at the left and the
   * arrow stands at its right end.
   */
  const primary = (where: "shelf" | "sheet") => {
    const mark = where === "shelf" ? { "data-step-action": "" } : {};
    return (
      <button {...mark} onClick={primaryGo} className={ACTION_ARROW_CLASS}>
        {/* 4px over and under, for the two longest lesson names at 320,
            which take two lines: one line is still the 48px pill. */}
        <span className="min-w-0 py-1 text-balance">{primaryLabel}</span>
        <TapArrow />
        {/* The way on is felt (#571; #449 left it to the phone in the hand). */}
        <TapTick moment="primary" />
      </button>
    );
  };

  /* The taste's plum sheet (#419): over the glance, or over the streak's
     moment when it is the ask that follows the moment's Continue (#480
     review), so the glance never flashes back between the two. */
  const tasteSheet =
    tasteTo !== null && game ? (
      <Paywall
        reason="Game of the day"
        headline={tasteHeadline(game, gameRound)}
        taste={TASTE_LINE}
        returnTo={result.repId ? `/rep/${result.repId}` : "/you"}
        onClose={() => {
          const to = tasteTo;
          setTasteTo(null);
          if (to) go(to);
        }}
        onUnlocked={() => {
          const to = tasteTo;
          setTasteTo(null);
          if (to) go(to);
        }}
      />
    ) : null;

  if (gateTo !== null) {
    return (
      <SaveGate
        moment={gateTo.moment}
        index={result.ethosIndex}
        metrics={result.metrics}
        scorable={result.scorable !== false}
        streak={streakNow}
        onSkip={() => go(gateTo.href)}
      />
    );
  }

  if (proTo !== null) {
    return (
      <ProgressMoment
        reps={sinceReps}
        total={spineNow.length || sinceReps.length}
        days={daysSpoken}
        onSkip={() => go(proTo)}
      />
    );
  }

  /* The streak's moment (#480), between the results and where the exit
     was going. It stays drawn until the page it hands on to arrives, so
     the glance never flashes back in between. Its Continue goes on
     through the exit's asks, at most one: the save wall and Since day one
     take its place, the taste's sheet rises over it. */
  if (streakTo !== null) {
    return (
      <>
        <StreakMoment
          moment={streakTo.moment}
          onContinue={() => {
            onStreakShown();
            exit(streakTo.href, { leaves: true }, true);
          }}
        />
        {tasteSheet}
      </>
    );
  }

  return (
    <>
      <main className="flex min-h-dvh flex-col px-5 pt-[env(safe-area-inset-top)]">
        {/* M07, recording-10: what was practised, the page's h1 for a
            screen reader, and the header's back for everyone (#427), at
            BackLink's geometry; the coin it earned on the right. */}
        <h1 ref={head} tabIndex={-1} data-results-head className="sr-only">
          {practised}
          {heardScore && `. ${heardScore}`}
        </h1>
        <div className="flex min-h-11 items-center justify-between gap-3">
          {askingFelt ? (
            /* While "How did that feel?" is asked there is no way past it
               but an answer or Skip (the review: the back skipped the felt
               answer, the score and the match question). The name stays,
               as text, where the back will be; the h1 says it already. */
            <span aria-hidden className="inline-flex min-h-11 min-w-0 items-center truncate font-display text-detail">
              {practised}
            </span>
          ) : (
            <button
              type="button"
              data-results-back
              onClick={() => exit(backHref, { leaves: true })}
              aria-label={backName}
              className="screen-bar-back press -ml-3 inline-flex min-h-11 min-w-0 items-center"
            >
              <IconBack size={22} />
              <span aria-hidden className="truncate">
                {practised}
              </span>
            </button>
          )}
          {/* The coins the ledger credited (plan row 21): "+1" pops on its
              ping, a comeback's "+3" counts +1, +2, +3 on its three; on a
              glance with no star it stands, silent. */}
          {coined > 0 && !askingFelt && <HeaderCoins timeline={timeline} coined={coined} />}
        </div>

        {take.element}

        {/* A lesson practice's place in its lesson: sage on the sand,
            the practices done with this one (M10). */}
        {/* A take too short to score leaves its practice open: the
            segment stays as it was before it (the premium-states plan,
            L1-09), so the bar never fills for a take Lessons does not count. */}
        {lesson && practiceOf && !askingFelt && (
          <LessonBar
            timeline={timeline}
            total={lesson.practices.length}
            done={Math.min(scorable ? practiceOf.practice : practiceOf.practice - 1, lesson.practices.length)}
          />
        )}

        <div
          className={`flex flex-1 flex-col ${
            leaving ? "animate-[fade-out_var(--duration-base)_var(--ease-out)_forwards]" : ""
          }`}
        >
          {askingFelt ? (
            /* The take on a stage that takes the free height, the question
               and its three answers resting under it in the thumb's reach
               (review D4: centred, it left 215px and 260px of ground). */
            <div key="felt" className="arrive flex flex-1 flex-col justify-center gap-8 pb-8 pt-5">
              {/* A short phone has no free height to give: the question
                  alone, as before (the stage's floor would push the
                  answers under the shelf at 320x568). */}
              <FeltStage
                levels={wave}
                seconds={result.metrics.durationS}
                className="max-h-[40dvh] flex-1 [@media(max-height:639px)]:hidden"
              />
              <FeltCheck onAnswer={feltDone} />
            </div>
          ) : (
            /* The glance lands from the right after the wait (#223). */
            <div
              key="glance"
              className="arrive-x flex flex-1 flex-col [:root[data-motion=reduce]_&]:[animation-duration:var(--duration-base)]!"
            >
              <RepResult
                result={result}
                line={line}
                topic={config.topic}
                section="glance"
                glance={glance}
                ask={reminder.node}
                cappedNote={cappedNote}
                streakLine={repair === null}
                under={under}
                baseline={baseline}
                comeback={comeback}
                live
                celebrate={celebrateNow}
                /* The token's height comes from the bands, never from
                   Demos (#509): he takes his share first beside it. */
                moment={bigMoment || !!token}
                take={take}
                sounds={win}
                timeline={timeline}
                onCount={() => setGlanceCounted(true)}
                bossLast={bossKnown ? bossBefore : undefined}
              />
            </div>
          )}
        </div>

        {/* The door (#427): one row, named for what is behind it, so its
            opens are filed under one label (lib/tester-collect.ts tapOf).
            17/600, under Demos's line and the tap (the review: at the
            detail head's 700 it outweighed both). */}
        {!askingFelt && (
          <button
            type="button"
            data-glance-door
            aria-haspopup="dialog"
            aria-label={SHEET_NAME}
            onClick={() => setSheetOpen(true)}
            className="press-row -mx-5 mt-3 flex min-h-[52px] shrink-0 items-center justify-between gap-3 border-t border-hairline px-5 text-left"
          >
            <span className="font-display text-detail font-semibold">{SHEET_NAME}</span>
            <Disclosure />
          </button>
        )}

        <FooterShelf className={askingFelt ? "" : "pt-3"}>
          {askingFelt ? (
            /* Skippable: the score is one quiet tap away, never a filled
               one (the question is the step, and it is grey). */
            <div className="flex min-h-12 items-center justify-center">
              <button
                type="button"
                onClick={() => feltDone(null)}
                className="text-link press inline-flex min-h-11 items-center px-4"
              >
                {FELT_COPY.skip}
              </button>
            </div>
          ) : (
            <>
              {primary("shelf")}
              {/* recording-22: Retake is the quiet tap under the one tap,
                  never a second primary. On a take too short to score the
                  two trade places. */}
              <div className="mt-1 flex justify-center">
                <button
                  type="button"
                  data-quiet-action
                  data-ride={ride ? "" : undefined}
                  onClick={quietGo}
                  className="press min-h-11 rounded-tap px-3 text-link text-stone-500"
                >
                  {quietLabel}
                </button>
              </div>
              {/* A lesson's ending points at coming back, one quiet line,
                  its height held until the streak is read. The repair's
                  glance says there what the second recording does. */}
              {(repairWay || (lessonEnd && missingPractice === null)) && (
                <p
                  data-come-back
                  data-repair-line={repairWay ? "" : undefined}
                  className="-mt-1 min-h-[17px] text-center text-caption text-stone-500"
                >
                  {comeBack}
                </p>
              )}
            </>
          )}
        </FooterShelf>
      </main>

      {/* The first reminder ask, its own moment once the score has landed (#554). */}
      {reminder.sheet}

      {sheetOpen && (
        <WholeRecording
          onClose={() => {
            /* Playback started in the sheet stops with it: nothing on the
               glance could stop it (the review). The glance's own moment,
               started from its chip, plays on. */
            if (!playsOnAfterSheet(take.span, glance.moment, glance.proof?.moment)) take.pause();
            setSheetOpen(false);
          }}
          foot={primary("sheet")}
        >
          <RepResult
            result={result}
            line={line}
            topic={config.topic}
            section="detail"
            /* Where the pair now is (#507): through exit(), as the way on
               is, so a streak's moment still owed plays first. Only a
               stored take has its pair kept (lib/db.ts saveRep). */
            sayDoor={
              result.repId ? (
                <button
                  type="button"
                  data-say-door
                  onClick={() => exit("/say", { leaves: true })}
                  className="press-row -mx-2 mt-2 flex min-h-11 w-[calc(100%+16px)] items-center justify-between gap-3 rounded-control px-2 text-link text-ink"
                >
                  <span>Saved to Say it better</span>
                  <Disclosure />
                </button>
              ) : null
            }
            sheet={{ sections, open: trait, slots: sheetSlots, trend: fillersTrend ? { fillers: fillersTrend } : null }}
            /* The length line under the dimensions' head reads its own
               game's clock (M5): Speed rush's cap, else the daily target. */
            lengthNote={game?.id === "rush" ? `of ${gameRound?.cap ?? levelCapS(game, level)}s` : "target 60 to 90s"}
            live
            player={
              audioUrl ? (
                <AudioScrubber
                  take={take}
                  durationS={result.metrics.durationS}
                  fillers={result.metrics.fillers}
                  pauses={result.metrics.pauses}
                  marks={cutInMarks.map((c) => ({ t: c.t, label: c.line ?? "Demos" }))}
                />
              ) : undefined
            }
            hasPlayer={!!audioUrl}
            /* A word's "Said at" plays the take from there (#411). */
            onPlay={(t) => take.play(t)}
            /* The Pause row's moments play their stretch of it (#424). */
            take={take}
          />
        </WholeRecording>
      )}
      {/* The proof token's door (#509): the swap's sheet over the glance,
          its Done back to the token. No Remove here: the results have no
          Undo. Its moments play stored recordings through their own
          player, which hushes the take's while one plays. */}
      {swapOpen && sheetItem && (
        <SwapSheet
          item={sheetItem}
          today={dayOf(new Date())}
          next={nextTestOn([sheetItem], sheetItem, dayOf(new Date()))}
          onClose={() => setSwapAsked(false)}
        />
      )}
      {tasteSheet}
    </>
  );
}

/**
 * The save-progress wall (DECISIONS #134) — the gate #15 always
 * specified, at the moment the product has visibly worked. It stakes
 * the thing just made, asks to save it, and declines quietly: Duolingo
 * measured both halves — "save your progress" walls built their +20%
 * DAU result, and a loud "Discard my progress" decline drove people
 * away. There is no Demos here: the number is the argument, the button
 * is a door (#131's logic).
 */
function SaveGate({
  moment,
  index,
  metrics,
  scorable,
  streak,
  onSkip,
}: {
  moment: GateMoment;
  index: number | null;
  /** The take it asks to save: its numbers stand in the stage's ledger (#526). */
  metrics: RepMetrics;
  /**
   * False for a take too short to score (rep1 shows after any first take,
   * lib/onboarding.ts `gateMoment`): its numbers are dashes, never the
   * engine's zeros, and the hero is the Ethos slot's dash (DESIGN 8).
   */
  scorable: boolean;
  streak: number;
  onSkip: () => void;
}) {
  // Shown is shown, whatever gets tapped — the flag is what makes
  // "exactly twice per browser" true across remounts.
  useEffect(() => {
    markGateShown(moment);
  }, [moment]);

  const days = Math.max(streak, 1);
  const title = boardLine(moment, days);
  /* The take's own numbers, the introduction's focus first (#232). With
     an Ethos number it is the hero and these are its ledger; without one
     (a capped take) the first of them is the hero, as on Since day one. */
  const rows = takeRows(metrics, buildPortfolio(readOnboarding().answers).focus?.metric, { scorable });
  const lead = index === null && scorable ? rows[0] : null;
  const ledger = lead ? rows.slice(1) : rows;

  return (
    <main className="since-screen flex min-h-dvh flex-col px-5">
      <div className="eyebrow">Before you go</div>

      {/* The stage Since day one stands on (#526), so the two asks read as
          one family: the number at display size under its eyebrow, the day
          line under it as the claim's days stand under the claim, and the
          numbers behind it as the quiet ledger, at every size. No Demos:
          the number is the argument (#134). */}
      <SinceStage
        room
        hero={
          <>
            {/* A capped take's label is in its number's own name, so the
                eyebrow is for the eye only: said once (the fit judge). */}
            <p aria-hidden={lead ? true : undefined} className="eyebrow since-eyebrow">
              {lead ? lead.label : "Your Ethos"}
            </p>
            {lead ? (
              <p className="since-take font-display font-extrabold tabular-nums">
                <span aria-hidden>{lead.value}</span>
                <span className="sr-only">{lead.name}</span>
              </p>
            ) : (
              <EthosScore value={index} size="xl" onStage />
            )}
            <h1 className="since-board font-display text-title text-balance">{title}</h1>
          </>
        }
        ledger={<SinceLedger room rows={ledger.map((r) => ({ key: r.key, label: r.label, b: r.value, name: r.name }))} />}
      />
      {/* One negation on the screen (COPY-RULES, #526): "Nothing moves, so
          nothing can go missing." went, as B and C cut it, and "in this
          browser and nowhere else" is "only in this browser", so "can't
          take them" is the one left. A take with no Ethos (too short to
          score, or a coach that failed) has no score to keep, so its line
          does not name one (`saveWallLine`, #526's review). */}
      <p className="since-line text-body leading-relaxed text-stone-500">
        {saveWallLine(moment, days, index !== null)} An account attaches them
        to you, so a cleared cache or a new phone can&apos;t take them.
      </p>

      <Link href="/signup" className={PRIMARY}>
        Save my progress
      </Link>
      <button
        onClick={onSkip}
        className="press mt-3 block min-h-11 w-full py-2 text-center text-link text-stone-500"
      >
        Not now
      </button>
    </main>
  );
}

/**
 * The day-3 progress moment — the paywall's one proactive placement
 * (DECISIONS #11: "after the day-3 progress card"), finally built where
 * it was specced. The card is seen in full first, always; the sheet is
 * one deliberate tap behind it; declining is quiet and final, and the
 * decline continues to exactly the destination that was tapped, the
 * save wall's own no-bait rule. The streak is never mentioned here:
 * this sells the archive and the coaching, never the loss of a habit.
 * Nor of a number (the reel's build 4, 26 Nov): free keeps every
 * recording, so the tap is Settings' "See Premium", not "Keep every
 * number", and the sheet opens on its own headline, not "Keep all of
 * them".
 */
function ProgressMoment({
  reps,
  total,
  days,
  onSkip,
}: {
  reps: RepRow[];
  /** Every recording, from the spine (#545). */
  total: number;
  days: number;
  onSkip: () => void;
}) {
  const [sheet, setSheet] = useState(false);

  /* The card stands only on two measured ends on two days; `proMomentDue`
     waits for them, and should the rows behind it change under the screen,
     the exit goes on where it was going and the moment stays due (#526:
     never a screen of bare ground under its eyebrow, nor "Day 1" under
     both its numbers). */
  const comparable = sinceStands(sinceDayOneCard(reps));
  // Shown is shown, whatever gets tapped — once per browser, like the
  // save wall. Declining is final; the sheet never proactively returns.
  useEffect(() => {
    if (comparable) markProMomentShown();
    else onSkip();
    // Once, as the screen opens: the card it was opened on decides.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!comparable) return null;

  return (
    <main className="since-screen flex min-h-dvh flex-col px-5">
      <div className="eyebrow">Since day one</div>

      {/* Leads with the number they said they'd watch (#232), stood as
          the stage's claim (#526); the stage takes the free height. */}
      <ComparisonCard
        reps={reps}
        total={total}
        lead={buildPortfolio(readOnboarding().answers).focus?.metric}
      />
      <p className="since-line text-body text-stone-500">{PRO_MOMENT_LINE}</p>

      <button onClick={() => setSheet(true)} className={PRIMARY}>
        See Premium
      </button>
      <button
        onClick={onSkip}
        className="press mt-3 block min-h-11 w-full py-2 text-center text-link text-stone-500"
      >
        Not now
      </button>

      {sheet && (
        <Paywall
          reason={`Day ${days} of speaking`}
          // This moment is gone after a reload: come back to You, which
          // reopens the sheet.
          returnTo="/you"
          onClose={() => setSheet(false)}
          onUnlocked={onSkip}
        />
      )}
    </main>
  );
}
