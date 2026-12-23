"use client";

/**
 * Everything after a recording comes back scored: the results a person walks
 * through, the ways on, and the ways out. app/rep/page.tsx records and sends;
 * this shows.
 */

import { ACTION_ARROW_CLASS, ACTION_CLASS as PRIMARY } from "@/lib/ui";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { TapTick } from "@/components/ui/TapTick";
import { haptic } from "@/lib/haptics";
import { AudioScrubber } from "@/components/AudioScrubber";
import { useTakeAudio } from "@/components/TakeAudio";
import { PremiumDoor } from "@/components/PremiumMark";
import { Coin } from "@/components/Coin";
import { Moment } from "@/components/Moment";
import { ClosingNote } from "@/components/rep/ClosingNote";
import { useGlanceReminder } from "@/components/rep/ReminderAsk";
import { SHEET_NAME, WholeRecording } from "@/components/rep/WholeRecording";
import { ComparisonCard, SinceLedger, SinceStage } from "@/components/ComparisonCard";
import { boardLine, dayOneMissing, saveWallLine, sinceDayOneCard, sinceStands, takeRows, withDayOne } from "@/lib/since-day-one";
import { Paywall } from "@/components/LazyPaywall";
import type { PaywallAsk } from "@/components/Paywall";
import { PresenceDetail, PresenceScore } from "@/components/PresenceCard";
import { RepResult, useGlanceBeats, useGlanceFrame, type GlanceTimeline, type GlanceView } from "@/components/RepResult";
import { StreakMoment } from "@/components/StreakMoment";
import { streakMoment, type StreakMomentView } from "@/lib/streak-moment";
import { FeltCheck, FeltStage } from "@/components/tester/FeltCheck";
import { MatchCheck } from "@/components/tester/MatchCheck";
import { TesterPaused } from "@/components/tester/TesterPaused";
import { DOOR_COPY, FELT_COPY } from "@/content/tester";
import { feltRow, pausedTester, scoreSnapshot, showsMatchCheck, type Felt, type TesterRow } from "@/lib/tester";
import { saveMatch } from "@/lib/tester-client";
import { readOnboarding } from "@/lib/answers";
import { CAPPED_REASON, PRO_MOMENT_LINE, SCORED_BACK, SEE_PREMIUM, scoredToday } from "@/lib/allowance-copy";
import { AllowanceMeter } from "@/components/ui/Allowance";
import { DAILY_GRANT } from "@/lib/metering";
import { buildPortfolio } from "@/lib/portfolio";
import { Disclosure } from "@/components/ui/Disclosure";
import { FooterShelf } from "@/components/ui/FooterShelf";
import { SegmentBar } from "@/components/ui/SegmentBar";
import { TapArrow } from "@/components/ui/TapArrow";
import { BackLink } from "@/components/ui/ScreenHeader";
import { fetchProfile, fetchRep, fetchReps, type GameRoundRow, type RepRow, type RepSpine } from "@/lib/client-data";
import { COMEBACK_COINS, COMEBACK_LINE } from "@/lib/coins";
import { markOffered, offeredOn, rideOffer, type RideTo } from "@/lib/ride-win";
import { type FirstId } from "@/lib/firsts";
import { trainedDays } from "@/lib/days";
import { gateMoment, gatesShown, markGateShown, type GateMoment } from "@/lib/onboarding";
import { markProMomentShown, PRO_MOMENT_DAYS, proMomentDue, proMomentShown } from "@/lib/pro-moment";
import { EthosScore } from "@/components/ui/EthosScore";
import { DONE_FOR_TODAY, wayOn as wayOnFor } from "@/lib/way-on";
import { type PresenceResult } from "@/lib/presence";
import { prefersReducedMotion } from "@/lib/prefs";
import { celebrates, type RewardMoment } from "@/lib/rewards";
import { markRulesNoteTold, rulesNoteShown, type RulesNote } from "@/lib/pause-rules";
import { GAMES_LOG_HREF, GAMES_LOG_LABEL } from "@/lib/log-view";
import { dayOf, nextTestOn, proofIn, provedView, type Swap, type SwapStates } from "@/lib/say";
import { fetchSay, markHeard, type SayItem } from "@/lib/say-store";
import { SwapSheet } from "@/components/say/SwapSheet";
import { proofLeads, withProof } from "@/lib/sound-recipes";
import { exitBeat, micLostLine, micLostSaid } from "@/lib/rep-screen";
import { lineWords } from "@/lib/your-line";
import { silenceAll } from "@/lib/sound";
import { repairAfterTake, type RepairState } from "@/lib/streak";
import { askedIdsFrom, clampLevel, drawFresh, gameById, gameOfTheDay, levelCapS, needsPremium } from "@/lib/games";
import { dayKey } from "@/lib/challenge";
import { BOSS_AGAINST, FIRST_BOSS, bossBeaten, comeBackLine, cueLead, earnedLine, glanceWinOf, fittedEarned, fitGlanceProof, askBudget, rulesBudget, starsBudget, GLANCE_WORDS, GLANCE_WORDS_FIRST, GLANCE_WORDS_LESSON_DONE, GLANCE_WORDS_TESTER, baselineLine, baselineTake, glanceLine, glanceTrait, ladderCue, lessonDone, lessonTakes, playsOnAfterSheet, plain, repairBudget, repairWayOn, roundGlance, sheetSections } from "@/lib/glance";
import { closeGoals, isCloseGoal, type RepMetrics } from "@/lib/metrics";
import { RUN_BACK, RUN_BACK_TAKES } from "@/lib/run-back";
import { fillerTrend } from "@/lib/dimension-rows";
import { type LevelUpView } from "@/lib/traits";
import { carryCue, cueDay, cueGlance, type CueState } from "@/lib/carried-cue";
import { upNextLesson, traitForSaid } from "@/lib/lesson-up-next";
import { DURATION } from "@/lib/motion";
import { ladderState, roundsToday, type LadderRow } from "@/lib/ladder";
import { type GameRound } from "@/lib/round";
import { lessonById } from "@/content/lessons";
import { lessonProgress, parsePracticeId } from "@/lib/lesson-progress";
import { repHref, sameRepScreen, type RepConfig } from "@/lib/rep-config";
import type { AnalyzeResponse } from "@/app/api/analyze/route";
import { IconBack } from "@/components/Icon";
import { RoundCard } from "@/components/rep/RoundCard";
import { heldInARow, ladderView, roundHeader, roundReveal, TASTE_LINE, tasteHeadline, xpLine, type LadderView } from "@/lib/round-copy";
import { markTasteShown, safeBack, tasteShown, type MicLost } from "@/components/result/shared";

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
      className={`flex shrink-0 items-center gap-1.5 text-link text-good-ink ${shown <= 0 ? "invisible" : timeline.beats.coins ? "chip-pop" : ""}`}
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

export function Results({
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
        <button data-capped-door onClick={upgradeRead} className="text-link mt-1.5 text-royal-ink">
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
      <p data-mic-lost="" className="mt-4 text-center text-caption text-ink-2 [@media(max-height:599px)]:mt-2">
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
          className="press -ml-3 mt-1 -mb-3 flex min-h-11 w-fit items-center rounded-tap px-3 text-link text-ink-2"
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
        <p className="mt-1 text-body text-ink-2 text-pretty">{ladder.line}</p>
        {ladder.rule && <p className="mt-1 text-caption text-ink-2 text-pretty">{ladder.rule}</p>}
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
      <main className="flex min-h-dvh flex-col px-4 pt-[var(--safe-t)]">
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
            className="press-row -mx-4 mt-3 flex min-h-[52px] shrink-0 items-center justify-between gap-3 border-t border-edge px-4 text-left"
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
                  className="press min-h-11 rounded-tap px-3 text-link text-ink-2"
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
                  className="-mt-1 min-h-[17px] text-center text-caption text-ink-2"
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
    <main className="since-screen flex min-h-dvh flex-col px-4">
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
      <p className="since-line text-body leading-relaxed text-ink-2">
        {saveWallLine(moment, days, index !== null)} An account attaches them
        to you, so a cleared cache or a new phone can&apos;t take them.
      </p>

      <Link href="/signup" className={PRIMARY}>
        Save my progress
      </Link>
      <button
        onClick={onSkip}
        className="press mt-3 block min-h-11 w-full py-2 text-center text-link text-ink-2"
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
    <main className="since-screen flex min-h-dvh flex-col px-4">
      <div className="eyebrow">Since day one</div>

      {/* Leads with the number they said they'd watch (#232), stood as
          the stage's claim (#526); the stage takes the free height. */}
      <ComparisonCard
        reps={reps}
        total={total}
        lead={buildPortfolio(readOnboarding().answers).focus?.metric}
      />
      <p className="since-line text-body text-ink-2">{PRO_MOMENT_LINE}</p>

      <button onClick={() => setSheet(true)} className={PRIMARY}>
        See Premium
      </button>
      <button
        onClick={onSkip}
        className="press mt-3 block min-h-11 w-full py-2 text-center text-link text-ink-2"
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
