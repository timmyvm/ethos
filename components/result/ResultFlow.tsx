"use client";

/**
 * Everything after a recording comes back scored, one thing a screen: what it came
 * to, what to do about it where there is something, the record where something was won, and on
 * the way out his tail and at most one thing asked. An ordinary one is two or three presses, and
 * its groove is cut on Today (lib/result-fresh.ts). app/rep/page.tsx records and sends; this shows.
 *
 * Which screens and in what order is lib/result-steps.ts, and what the last key
 * does is lib/way-on.ts. Each screen says its own part (Score, Heard, Groove,
 * ../StreakMoment, Asks), and every word on it is worked out in lib: this file
 * knows the recording, and passes each its share. All that was measured is one
 * press away on the score, behind the key that says what made it (./Every.tsx).
 *
 * On the way out nothing is ever a dead end or a surprise: whatever stands between
 * the key and where it goes, going past it goes exactly there.
 */

import { useRouter, useSearchParams } from "next/navigation";
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { AnalyzeResponse } from "@/app/api/analyze/route";
import { PutYourName } from "@/components/account/PutYourName";
import { BossRound } from "@/components/games/BossRound";
import type { PaywallAsk } from "@/components/Paywall";
import { PresenceCard } from "@/components/PresenceCard";
import { arriveStep, crossTo, leaveStep, type Stays } from "@/components/press/carry";
import { Flow, Foot, Go, TOP } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { hushFloor } from "@/components/press/playing";
import { Stand } from "@/components/press/Stand";
import { still } from "@/components/press/still";
import { RepResult } from "@/components/RepResult";
import { ReminderAsk, useReminderDue } from "@/components/rep/ReminderAsk";
import { SaveWall, SinceDayOne } from "@/components/result/Asks";
import { Every, sheetName } from "@/components/result/Every";
import { Groove, type Lands } from "@/components/result/Groove";
import { Heard } from "@/components/result/Heard";
import { Round } from "@/components/result/Round";
import { aBest, aTail, SEND_IT, TAIL_FROM, useSendIt } from "@/components/result/send-it";
import { Door, Under } from "@/components/result/Under";
import { useUms } from "@/components/result/use-ums";
import { useWithout } from "@/components/result/use-without";
import { Score } from "@/components/result/Score";
import { safeBack, type MicLost } from "@/components/result/shared";
import { Stripe } from "@/components/StreakMoment";
import { useTakeAudio } from "@/components/TakeAudio";
import { FeltCheck } from "@/components/tester/FeltCheck";
import { MatchCheck } from "@/components/tester/MatchCheck";
import { TesterPaused } from "@/components/tester/TesterPaused";
import { lessonById } from "@/content/lessons";
import { letRest } from "@/lib/account-gate";
import { readOnboarding } from "@/lib/answers";
import { beatenBosses, bossBeaten, fightOf, goldNote } from "@/lib/boss-fight";
import { backRetraces, goBack } from "@/lib/back";
import { carryCue, cueDay, type CueState } from "@/lib/carried-cue";
import { dayKey } from "@/lib/days";
import { fetchProfile, fetchRep, heldReps, type GameRoundRow, type RepRow, type RepSpine } from "@/lib/client-data";
import { COMEBACK_COINS } from "@/lib/coins";
import { trainedDays } from "@/lib/days";
import { fillerTrend } from "@/lib/dimension-rows";
import { premiumAsk } from "@/lib/games-menu";
import { askedIdsFrom, clampLevel, drawFresh, gameById, gameOfTheDay, needsPremium } from "@/lib/games";
import { baselineTake, BEST_ETHOS, firstAnswers, glanceTrait, KEPT_LINE, lessonTakes, practiceCount } from "@/lib/glance";
import { grooveNote, lessonCounts } from "@/lib/groove-note";
import { answerFact, heardOf } from "@/lib/heard";
import { phoneAccount } from "@/lib/held";
import { keepLoud } from "@/lib/kept-grooves";
import { keptCount } from "@/lib/kept-count";
import { ladderState, type LadderRow } from "@/lib/ladder";
import { parsePracticeId } from "@/lib/lesson-progress";
import { closedHere } from "@/lib/lesson-view";
import { grooveFor, skillFor, skillOf, type Said as SaidRow } from "@/lib/life";
import { closeGoals, HELD_MIN_S, isCloseGoal } from "@/lib/metrics";
import { gateMoment, gatesShown, markGateShown } from "@/lib/onboarding";
import { onRecordNow } from "@/lib/on-record";
import { heldPauses } from "@/lib/pause-mark";
import { markRulesNoteTold, rulesNoteShown, type RulesNote } from "@/lib/pause-rules";
import { buildPortfolio } from "@/lib/portfolio";
import { lastTake } from "@/lib/reminder-copy";
import type { PresenceResult } from "@/lib/presence";
import { PRO_MOMENT_DAYS, proMomentDue, proMomentShown } from "@/lib/pro-moment";
import { sameRepScreen, type RepConfig } from "@/lib/rep-config";
import { repHref } from "@/lib/rep-href";
import { micLostLine, micLostSaid } from "@/lib/rep-screen";
import { quietPlaces, resultLine, umPlaces } from "@/lib/result-line";
import { gotBetter } from "@/lib/result-better";
import { listedPoints } from "@/lib/result-boss";
import { leaveFresh, spendFresh } from "@/lib/result-fresh";
import { roundView, whatOpens } from "@/lib/result-round";
import { umClips } from "@/lib/result-ums";
import { badgeNow } from "@/lib/result-won";
import { accountAsk, after, HOME, isStep, leaving, nextUp, ORDER, owedNext, sitting, type Beat, type Step, type TakeFacts } from "@/lib/result-steps";
import type { RewardMoment } from "@/lib/rewards";
import { markOffered, offeredOn, rideOffer, type RideTo } from "@/lib/ride-win";
import type { GameRound } from "@/lib/round";
import { ladderView } from "@/lib/round-copy";
import { RUN_BACK_TAKES } from "@/lib/run-back";
import { said as saidPieces } from "@/lib/said";
import { proofIn, type Swap, type SwapStates } from "@/lib/say";
import { markHeard } from "@/lib/say-store";
import { scoreView } from "@/lib/score-view";
import { dayOneMissing, sinceDayOneCard, sinceShows, withDayOne } from "@/lib/since-day-one";
import { silenceAll } from "@/lib/sound";
import type { RepairState } from "@/lib/streak";
import type { StreakMomentView } from "@/lib/streak-moment";
import { needsSupport } from "@/lib/support-line";
import { feltRow, pausedTester, scoreSnapshot, showsMatchCheck, type Felt, type TesterRow } from "@/lib/tester";
import { saveMatch } from "@/lib/tester-client";
import { useOnSale } from "@/lib/use-on-sale";
import { walked, wayOn, type Does } from "@/lib/way-on";

const NONE: readonly number[] = [];
/** What is on a screen goes, all but the booth it stood in, and the next one comes (components/press/Flow.tsx `data-going`; app/look/result.css, `--goes-ms`). */
const GOES_MS = 110;
/** The screens he is on, from their first frame. He is at moments, and not on every one (DESIGN.md, section 6): not on the score, which is an instrument, nor on what he heard, nor behind the record, where he was no bigger than a sticker. */
const HIS: readonly Beat[] = ["felt", "round", "match", "stripe", "save", "reminder"];
/** How long a key waits for what is read back with this one in: the recordings on the record, or the days in a row. After this it goes on with what there is. */
const RECORD_MS = 2500;

interface ResultsProps {
  result: AnalyzeResponse;
  config: RepConfig;
  bests: RewardMoment[];
  /** Nobody reads it any more: a skill that got better is said by its own number (lib/result-better.ts). */
  levelUp?: unknown;
  /** The first one under #476 beside one scored before it (#491): what of the jump is the new scoring. */
  rulesNote: RulesNote | null;
  presence: PresenceResult | null;
  /** The account's tester row: undefined while read, null for no. */
  tester: TesterRow | null | undefined;
  /** The outbox key this recording travelled under. */
  resultKey: string | null;
  /** How loud it was, as the phone heard it (lib/envelope.ts). */
  wave: number[];
  /** How much of its line is the minute they reached, as the wait had it. */
  gold?: number;
  clipUrl: string | null;
  audioUrl: string | null;
  /** the recording behind that address, for the same few seconds without the um (components/result/use-without.ts) */
  audio?: Blob | null;
  premium: boolean;
  /** The coins its sync paid the day: 0 until read, 1, or 3 on a comeback (#535). */
  coined: number;
  /** The first recording after a day without one (#535). */
  comeback: boolean;
  /** The weekly boss's: the last one's number, null on a first, undefined unread or not a boss. */
  bossBefore?: number | null;
  /** Where a win would point (#536): the week's boss, Hostile Q&A, or nowhere. */
  rideTo: RideTo | null;
  /** Five in a row under their usual (#538). */
  plateau: { sentence: string; cue: string | null } | null;
  anonymous: boolean;
  /** How many were on the record before this one, one too short to score never being (lib/life.ts isOnRecord). */
  repCountBefore: number | null;
  /** Their usual before this one (#532); null for the weekly boss and before a first score. */
  line: number | null;
  /** Today's recordings before this one (#533). */
  takesBefore: number;
  streakNow: number;
  /** The day after a miss, as this one left it (lib/streak.ts repairAfterTake): still open, or null. */
  repair: RepairState | null;
  repsNow: RepRow[];
  /** Every recording after this one. */
  spineNow: RepSpine[];
  /** All that was to be read back with this one in has been, or will not be: the recordings, the days in a row, whose they are. */
  settled: boolean;
  /** No scored one earlier today (the reminder, #430). */
  firstToday: boolean;
  /** The cue carried into this one (#477): undefined while it is read, null for none. */
  cueBefore: CueState | null | undefined;
  /** Keeps the cue carried out of it. */
  onCue: (next: CueState) => void;
  /** Say it better's swaps and their state (#507), for the proof (#509); null until read. */
  say: { swaps: Swap[]; states: SwapStates } | null;
  /** The swap the proof has just shown, heard. */
  onHeard?: (swap: Swap) => void;
  /** When it started (ms), for the hour the reminder offers. */
  startedAt: number;
  /** A game's rows before this round and with it; null until read, or when the read failed. */
  walkRows: { before: GameRoundRow[]; now: GameRoundRow[] } | null;
  /** The stripe the screen owes (#480): it comes out on the first way out that leaves. */
  streakMoment: StreakMomentView | null;
  /** It has: the screen owes it no longer. */
  onStreakShown: () => void;
  onUpgrade: (ask: PaywallAsk) => void;
  onRetake: () => void;
  /** Where the mic went before Stop (#412). */
  lost: MicLost | null;
  /** The support line is up over it (app/rep/page.tsx): nothing here is shown until it is closed. */
  support: boolean;
}

export function Results(p: ResultsProps) {
  const { result, config, bests, presence, tester, resultKey, audioUrl, premium, coined, comeback, repCountBefore, line, repsNow, spineNow, startedAt, walkRows, streakMoment: owed, lost } = p;
  const router = useRouter();
  const searchParams = useSearchParams();
  const { metrics } = result;
  /* Where this one came from, if somewhere sent it (#258). */
  const backTo = safeBack(searchParams.get("back"));
  const take = useTakeAudio(audioUrl, metrics.durationS);

  /* ------------------------------------------------ what kind of recording */
  const game = config.lessonId.startsWith("game:") ? gameById(config.lessonId.split(":")[1]) : null;
  const boss = config.kind === "boss";
  const scorable = result.scorable !== false;
  const capped = result.judged.capped && result.ethosIndex === null && scorable;
  const practiceOf = parsePracticeId(config.lessonId);
  const lesson = practiceOf ? lessonById(practiceOf.lessonId) : null;
  const trait = glanceTrait(config);
  const name = lesson ? lesson.title : boss ? "Weekly boss" : game ? game.name : "Today’s practice";
  const daysSpoken = trainedDays(spineNow).length;

  /* ------------------------------------------------------- a game's round */
  const gameRound: GameRound | null = game && result.round && result.round.game === game.id ? result.round : null;
  /* The level it ran at, which Another round keeps: the link's, the config's, else the one it was filed at. */
  const level = clampLevel(searchParams.get("level") ?? config.level ?? gameRound?.level ?? 1);
  const roundRows: LadderRow[] | null = walkRows?.now ?? null;
  const [roundIs] = useState(() => (game && gameRound ? roundView(game, gameRound) : null));
  const rungs = game && walkRows ? { before: ladderState(walkRows.before, game.id), now: ladderState(walkRows.now, game.id) } : null;
  const ladder = game && rungs ? ladderView(game, rungs.before, rungs.now, gameRound ? gameRound.counted : null) : null;
  const opens = game && gameRound && rungs && roundIs ? whatOpens({ before: rungs.before, now: rungs.now, counted: gameRound.counted, won: roundIs.won }) : null;

  /* ------------------------------------------ what they said at the start */
  const [focus] = useState(() => buildPortfolio(readOnboarding().answers).focus);
  const firstEver = baselineTake({ repCountBefore, ethosIndex: result.ethosIndex, previousIndex: result.previousIndex, game: !!gameRound });
  /* The first one answers what they said bothers them, where this has the number for it. */
  const answers = firstEver ? firstAnswers({ said: focus?.said, scorable, capped }) : null;

  /*
   * The cue being carried (#477, lib/carried-cue.ts): the weakest measurable thing
   * in it, as what to do instead. The day's first answers yesterday's, with its
   * number. Never on a game or the boss, which say their own next thing. Worked out
   * once, from the cue as it was when the recording landed, so keeping the new one
   * never feeds back into it; while it is still being read, nothing is answered.
   */
  const [cue] = useState(() =>
    !game && !boss && scorable && !capped && p.cueBefore !== undefined
      ? carryCue({ before: p.cueBefore, take: { metrics, tier1: result.tier1, transcript: result.transcript, words: result.words }, today: cueDay(new Date(startedAt)), practice: skillFor(config.lessonId) ?? config.practice?.trait ?? null })
      : null
  );
  const cueNext = cue?.next ?? null;
  const { onCue } = p;
  useEffect(() => {
    if (cueNext) onCue(cueNext);
    // Once: the step is fixed as the recording lands.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cueNext]);

  /*
   * Words that sound like somebody thinking of harming themselves (#562). The support
   * line is up before anything is counted, and once it is closed nothing here reads
   * those words back to them, offers a better way to put them, or jokes about them.
   * Nothing written about them is shown either, because all of it quotes them.
   */
  const [heavy] = useState(() => needsSupport(result.transcript));

  /* ----------------------------------------------------- the week's boss */
  /* its points, where the fact check came back: with none there is nothing to say about them */
  const [fight] = useState(() => (boss && scorable && result.accuracy && config.topic ? fightOf({ checked: result.accuracy, truth: config.topic.told, words: result.words }) : null));
  const everyPoint = !!fight && fight.covered === fight.of;
  const bossWon = boss && scorable && !heavy && bossBeaten({ index: result.ethosIndex, stars: metrics.stars, last: p.bossBefore, all: everyPoint });

  /*
   * Say it better's proof (#509): this one said a saved phrase, found in Whisper's
   * text as the count reads it and in its timed words. Only a stored one the count
   * reads proves anything, because showing it marks the swap heard. Decided from
   * the swaps as they were read when the recorder opened, and said once a swap.
   */
  const [sayThen] = useState(p.say);
  const [proof] = useState(() => (scorable && (result.ethosIndex !== null || capped) && sayThen ? proofIn(sayThen.swaps, sayThen.states, { id: result.repId, transcript: result.transcript, words: result.words, startedAt: new Date(startedAt) }) : null));
  const proved = proof && sayThen ? (sayThen.swaps.find((s) => s.key === proof.key) ?? null) : null;
  const { onHeard } = p;
  const showsProof = () => {
    if (!proved || !sayThen) return;
    void markHeard(sayThen.states, proved).catch(() => {});
    onHeard?.(proved);
  };

  /* ---------------------------------------------------------- what he heard */
  /* fixed as the recording lands: what is read later changes none of its words */
  const [heard] = useState(() => heardOf({
    trait: answers ?? trait,
    lesson: lesson?.id ?? null,
    metrics,
    tier1: result.tier1,
    words: result.words,
    transcript: result.transcript,
    scorable,
    round: !!gameRound || boss,
    cue,
    plateau: capped ? null : p.plateau,
    proof,
    today: new Date(startedAt),
  }));
  const pieces = useMemo(() => saidPieces({ transcript: result.transcript, words: result.words, fillers: metrics.fillers, pauses: metrics.pauses }), [result, metrics]);
  const without = useWithout(p.audio ?? null, heavy ? null : (heard?.part ?? null), metrics.pauses, heard?.file ?? null);

  /* ------------------------------------------------------------- the record */
  const { bars, cut } = useMemo(() => {
    const row: SaidRow = { id: result.repId ?? "now", created_at: new Date(startedAt).toISOString(), lesson_id: config.lessonId, duration_s: metrics.durationS, fillers: metrics.fillers, pauses: metrics.pauses };
    const bars = resultLine(p.wave, grooveFor(row));
    /* the same voice as is on their record */
    return { bars, cut: grooveFor({ ...row, voice: p.wave.length ? bars.map((v) => Math.round(v * 100)) : null, beaten: bossWon }) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const said = useMemo(() => ({ transcript: result.transcript, words: result.words, fillers: metrics.fillers }), [result, metrics]);
  /* the ums as something to hear, where each is on the line, and where they went quiet */
  const clips = useMemo(() => umClips(metrics.fillers, result.words, metrics.durationS), [metrics, result]);
  const places = useMemo(() => umPlaces(clips.map((c) => c.t), metrics.durationS), [clips, metrics]);
  const ums = useUms(take, clips);
  const held = useMemo(() => heldPauses(metrics), [metrics]);
  /* an um that was said in one of their quiets is an um: it was drawn as the quiet, and the line had three of the four that are counted under it */
  const quiets = useMemo(() => new Map(quietPlaces(metrics.pauses, metrics.durationS, bars, HELD_MIN_S).filter((i) => !places.includes(i)).map((i) => [i, "var(--quiet)"] as const)), [metrics, bars, places]);
  const record = useMemo(() => {
    if (!result.repId || !scorable) return null;
    const mine: SaidRow = { id: result.repId, created_at: repsNow.find((r) => r.id === result.repId)?.created_at ?? new Date(startedAt).toISOString(), lesson_id: config.lessonId, duration_s: metrics.durationS, fillers: metrics.fillers, pauses: metrics.pauses, voice: p.wave.length ? bars.map((v) => Math.round(v * 100)) : null, beaten: bossWon };
    /* Today draws this one next, and from the same voice */
    keepLoud(mine.id, mine.voice);
    return onRecordNow({ spine: spineNow, reps: repsNow, mine });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repsNow, spineNow]);

  /* ---------------------------------------------------- a friend's testing */
  const match = showsMatchCheck({ tester, scorable, clientId: resultKey });
  const [snapshot] = useState(() => scoreSnapshot(result, presence?.metrics.presenceScore ?? null));

  /* ------------------------------------------------ where the last key goes */
  /*
   * The free round of a Premium game (the games plan, item 13): this was it, so the
   * game is shut to this account until tomorrow's. The plan is read here, so one
   * that has not been read is never taken for free.
   */
  const onSale = useOnSale();
  const [planFree, setPlanFree] = useState<boolean | null>(null);
  const premiumGame = !!game && needsPremium(game);
  useEffect(() => {
    if (!premiumGame) return;
    let live = true;
    fetchProfile().then((x) => { if (live) setPlanFree(x ? !x.premium : null); }).catch(() => {});
    return () => { live = false; };
  }, [premiumGame]);
  const spent = !!game && premiumGame && planFree === true && !premium && gameOfTheDay(dayKey(new Date())) === game.id;

  /* A slip or two off the next star, or a whisker under their usual (#533). Fixed as it lands, like the win. */
  const [near] = useState(() => {
    if (!scorable || p.takesBefore + 1 >= RUN_BACK_TAKES) return false;
    const star = closeGoals({ slips: metrics.fillerCount + metrics.repairCount, durationS: metrics.durationS, stars: metrics.stars }).some(isCloseGoal);
    return star || (result.ethosIndex !== null && line !== null && result.ethosIndex < line && line - result.ethosIndex < 10);
  });
  const [ride] = useState(() => (!scorable || capped || near || game || boss ? null : rideOffer({ ethosIndex: result.ethosIndex, line, stars: metrics.stars }, p.rideTo, offeredOn())));
  /* the last of all fifteen lessons goes out by the page that says so (components/lessons/AllDone.tsx) */
  const closes = scorable && !heavy && !!lesson && closedHere(spineNow, lesson);
  const way = wayOn({
    scorable,
    heavy,
    onSale,
    guest: p.anonymous,
    game: game ? { spent } : null,
    boss,
    repair: p.repair,
    close: near,
    ride,
    walk: walked({ lesson, practice: practiceOf?.practice ?? null, back: backTo, done: [practiceOf?.practice ?? 0, ...spineNow.flatMap((r) => { const x = parsePracticeId(r.lesson_id); return x && lesson && x.lessonId === lesson.id ? [x.practice] : []; })] }),
    from: closes ? `/lessons/${lesson!.id}` : backTo,
  });
  /* ------------------------------------------------------------ what it won */
  /* a skill that got better, held against the recordings the phone has: the read after this one, or before that what this visit had already */
  const better = useMemo(() => (scorable && !heavy ? gotBetter({ now: { metrics, judged: result.coach?.dimensions ?? null }, before: (repsNow.length ? repsNow : (heldReps() ?? [])).filter((r) => r.id !== result.repId), all: premium }) : null), [scorable, heavy, metrics, result, repsNow, premium]);
  const badge = useMemo(() => (record && scorable && !heavy && result.repId ? badgeNow({ id: result.repId, reps: repsNow, spine: spineNow, was: keptCount(phoneAccount()) }) : null), [record, scorable, heavy, result.repId, repsNow, spineNow]);
  const mastered = game && ladder?.moment && rungs?.now.mastered ? game : null;
  const three = record?.lesson && practiceOf ? lessonTakes({ lessonId: record.lesson.id, of: record.lesson.practices.length, practice: practiceOf.practice, current: { fillers: metrics.fillerCount, pauses: metrics.pauses, wpm: metrics.wpm, index: result.ethosIndex }, rows: repsNow }) : null;
  const note = record && !heavy ? grooveNote({
    recordings: record.recordings, grooves: record.grooves, rows: record.rows,
    repair: way.line,
    badge,
    mastered,
    lesson: record.lesson ? { title: record.lesson.title, hue: skillOf(record.lesson.trait).hue, counts: three ? lessonCounts(record.lesson.trait, three.map((t) => practiceCount(record.lesson!.trait, t))) : null } : null,
    gold: bossWon && result.repId ? goldNote(beatenBosses(spineNow).add(result.repId).size) : null,
  }) : null;

  /* ------------------------------------------------------- the screens, in order */
  const facts: TakeFacts = { scorable, tester: match ? "asked" : pausedTester(tester) ? "paused" : null, round: boss || roundIs !== null, said: heard !== null, won: note !== null, heavy };
  /* Asked before the score only when they were known to be a tester as it landed: never once a number has been on the screen. */
  const [step, setStep] = useState<Step>(() => sitting(facts)[0]);
  const [beat, setBeat] = useState<Exclude<Beat, Step> | null>(null);
  /** what is here is going, all but this, which the next screen has as well (components/press/carry.ts) */
  const [going, setGoing] = useState<Stays | "" | null>(null);
  const flow = useRef<HTMLElement>(null);
  /** what the key that was pressed is waiting for */
  const [waiting, setWaiting] = useState<"record" | "owed" | null>(null);
  const [sheet, setSheet] = useState<"top" | "said" | null>(null);

  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  /** Nothing of theirs sounds, and nothing is about to: between two of their ums there is no sound to stop, only the next one on its way. */
  const quiet = () => { ums.stop(); hushFloor(); };
  /** What is here goes, and then `next`. The key stays down through it, and the booth stays where it is, with nothing in it, until the next one's sets out from there. He stays as well where the next screen has him on it (`stays`), and walks there; where it has not, he goes with the rest of this one. */
  const turn = (next: () => void, stays: Stays | null = "him") => {
    quiet();
    silenceAll();
    if (still()) return next();
    leaveStep(flow.current, stays, true);
    setGoing(stays ?? "");
    timer.current = window.setTimeout(() => { next(); setGoing(null); }, GOES_MS);
  };
  /** The recorder again, on this same page, is one of these like any other: its booth sets out from where this one's is (app/rep/page.tsx). */
  const again = () => turn(p.onRetake, null);
  /** All that was counted comes up over this one. The recording goes on if it is sounding, because its words light there as they are said and its record stops it. The ums going by do not, and nor does the one without its um: nothing there could stop them. */
  const pull = (at: "top" | "said") => { ums.stop(); if (take.ref.current?.paused !== false) hushFloor(); setSheet(at); };
  const on = beat ?? step;
  /** The next of them. Between two that both have him on them he walks over (`HIS`), and from one to one that has not he goes with the rest of it. A record with their name going on it is the one they have just been shown, where they were shown one. */
  const show = (b: Beat) => turn(() => { setOffers((b === "groove" ? sendBest : b === "stripe" ? sendTail : null) !== null); if (isStep(b)) { setStep(b); setBeat(null); } else setBeat(b); }, b === "name" && on === "groove" ? "record" : HIS.includes(on) && HIS.includes(b) ? "him" : null);
  /* Every piece of the next one has measured itself by the time this runs, and none of it has been painted. */
  useLayoutEffect(() => { queueMicrotask(() => arriveStep(flow.current)); }, [on]);
  /* Whether it won anything is only known once the recordings before it have been read. Until then something may have, and when that is what comes next the key waits a moment for them. */
  const [gaveUp, setGaveUp] = useState(false);
  const late = !p.settled && !gaveUp && !!result.repId;
  const here: TakeFacts = { ...facts, won: facts.won || late };
  const onward = () => (last ? act(way.key.does) : advance());
  useEffect(() => {
    if (!waiting) return;
    if (p.settled || gaveUp || (waiting === "record" && note)) {
      setWaiting(null);
      /* they pressed Continue, so it only goes on by itself where going on is what the last key does */
      if (note || way.key.does.do === "leave") advance();
      return;
    }
    const id = window.setTimeout(() => setGaveUp(true), RECORD_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, note, p.settled, gaveUp]);

  /* ------------------------------------------------------------- the way out */
  /* Since day one's real day 1 (#545): past the newest 90 the spine names it and that one row is read whole. */
  const [dayOne, setDayOne] = useState<RepRow | null>(null);
  const missing = dayOneMissing(spineNow, repsNow);
  useEffect(() => {
    if (!missing) return;
    let live = true;
    fetchRep(missing).then((row) => { if (live && row) setDayOne(row); }).catch(() => {});
    return () => { live = false; };
  }, [missing]);
  const sinceReps = useMemo(() => withDayOne(repsNow, dayOne), [repsNow, dayOne]);
  /* A new best is said under the score, and it is one over everything that has a score: `bests` is worked out from the newest ninety, and somebody whose best was before those was told a 720 beat it. */
  const bestBefore = useMemo(() => spineNow.reduce<number | null>((top, r) => (r.id === result.repId || r.ethos_index === null || (top !== null && top >= r.ethos_index) ? top : r.ethos_index), null), [spineNow, result.repId]);
  const claimed = bests.find((b) => b.headline === BEST_ETHOS) ?? null;
  const best = claimed && (bestBefore === null || (result.ethosIndex ?? 0) > bestBefore) ? claimed : null;
  /* How much of a jump is the new way pauses are scored, said once ever, and only beside one: the score is held against their usual now, not against the one before it. */
  const jumped = !heavy && result.ethosIndex !== null && (!!best || result.ethosIndex > ((boss ? p.bossBefore : line) ?? Infinity));
  const rulesText = jumped ? rulesNoteShown(p.rulesNote, { scorable, earned: best ? "Best yet" : null }) : null;
  useEffect(() => { if (rulesText) markRulesNoteTold(); }, [rulesText]);
  /* One thing at a time (#491): a result that says the jump is partly the new scoring asks nothing else. */
  const reminder = useReminderDue({ scored: scorable, firstToday: p.firstToday, startedAt });

  /**
   * Where they are going, once they have said, and what is owed on the way: worked out the
   * first time it could come next, and held. The stripe is this copy of it: once it has been
   * shown the page owes it no longer, and it stays drawn until the page it hands on to is there.
   */
  const out = useRef<{ href: string | null; owed: Exclude<Beat, Step>[] | null; stripe: StreakMomentView | null; gone: boolean }>({ href: null, owed: null, stripe: null, gone: false });
  /* One press is one screen on, and one way out: the second half of a double tap finds this screen going already, or gone. */
  const go = (href: string) => {
    if (out.current.gone) return;
    out.current.gone = true;
    /* from the record it is one move, because that is Today's; from any other of these there is nothing blank on the way */
    if (href === "/") crossTo("/");
    if (sameRepScreen(href, searchParams)) return again();
    /* It takes the place of the recorder it was on, so the phone's own back never opens the microphone of something that is finished. */
    if (backRetraces(href)) goBack(); else router.replace(href);
  };
  const owes = () => {
    if (out.current.owed) return out.current.owed;
    /* One with no score and no groove has nothing on it to put a name to, and Later is only offered once. */
    const gate = scorable ? gateMoment({ anonymous: p.anonymous, repCountBefore, streakNow: p.streakNow, shown: gatesShown() }) : null;
    /* It is the one time Ethos offers Premium by itself, and shown is spent. So it waits for a day on which there is something to buy, and it never stands between a boss they have just beaten and its gold. */
    const since = !bossWon && proMomentDue({ premium, onSale, daysSpoken, repCount: spineNow.length, shown: proMomentShown(), comparable: sinceShows(sinceDayOneCard(sinceReps, focus?.metric)) });
    out.current.stripe = owed;
    return (out.current.owed = leaving({ stripe: owed !== null, heavy, ...accountAsk(gate), reminder: reminder !== null && !rulesText, since }));
  };
  /** On from this one: whatever comes next in the list, and after the last of it where they are going. */
  const goOn = (from: Beat) => {
    if (going) return;
    const t = out.current.href === null ? here : null;
    if (t && late && !heavy && owedNext(from, t, order)) return setWaiting("owed");
    const next = nextUp(from, t, owes, order);
    if (!next) return out.current.href === null ? act(way.key.does) : go(out.current.href);
    if (next === "groove" && !note) return setWaiting("record");
    show(next);
  };
  const advance = () => goOn(beat ?? step);
  const leave = (href: string) => {
    if (going || out.current.gone) return;
    quiet();
    silenceAll();
    /* Today is a way out too, and it would ask on its way in. */
    if (heavy) letRest();
    out.current.href = href;
    advance();
  };
  const act = (does: Does) => {
    if (does.do === "leave") return leave(does.href);
    quiet();
    if (does.do === "premium") return game ? p.onUpgrade(premiumAsk(game, new Date())) : undefined;
    silenceAll();
    if (does.do === "again") return again();
    if (does.do === "go") return go(does.href);
    /* Another round (F6a, M7): the same game at the same level, a question not answered lately. */
    if (!game) return;
    const asked = askedIdsFrom([config.lessonId, ...[...(roundRows ?? [])].reverse().map((r) => r.lesson_id)], game);
    go(repHref({ game: game.id, q: drawFresh(game, asked).id, level }));
  };

  const order = way.key.does.do === "leave" && way.key.does.href === "/" ? HOME : ORDER;
  /** the last of the recording's own: its keys are the way out */
  const last = after(beat ?? step, here, order) === null;
  const offersRide = way.quiet?.does.do === "leave" && !!ride && way.quiet.label === ride.tap;
  useEffect(() => { if (offersRide) markOffered(); }, [offersRide]);
  useEffect(() => { if (way.key.does.do === "leave") router.prefetch(way.key.does.href); }, [router, way.key.does]);
  const goes = { label: last ? way.key.label : "Continue", onClick: onward };
  /* A way out is grey words, and a way further in a small key. */
  const aside = last && way.quiet ? (way.quiet.further ? <Door key="aside" data-quiet-action="" costs={way.quiet.does.do === "premium"} onClick={() => act(way.quiet!.does)}>{way.quiet.label}</Door> : <Key key="aside" tone="quiet" data-quiet-action="" onClick={() => act(way.quiet!.does)}>{way.quiet.label}</Key>) : null;
  const alone = aside && way.quiet?.further ? <Under>{aside}</Under> : aside;

  /* --------------------------------------------------------------- the score */
  const beaten = /past your (\d+)/.exec(best?.detail ?? "")?.[1];
  /* The one thing he asked for last time. Done, it is what got better, before anything else that did; not done, anything that did goes before it. */
  const asked = cue?.answer ? answerFact(cue.answer) : null, didIt = asked && cue?.answer?.held && cue.answer.now !== cue.answer.before;
  const view = scoreView({
    metrics, scorable, index: result.ethosIndex, trait: answers ?? trait,
    fact: asked,
    better: asked && didIt ? { title: `${asked.value} ${asked.label}`, line: asked.means } : better,
    best: best && result.ethosIndex !== null ? { past: bestBefore ?? (beaten ? Number(beaten) : null) } : null,
    usual: line,
    /* the server knows the one before it, also where this phone has read none of them */
    last: boss || game ? undefined : result.previousIndex,
    first: result.previousIndex === null,
    boss: boss ? { last: p.bossBefore, beaten: bossWon, all: everyPoint } : null,
    capped,
    kept: result.repId && (heavy || p.repair === null) ? KEPT_LINE : null,
    lost: lost ? (scorable ? micLostLine(lost) : micLostSaid(lost)) : null,
    plain: heavy,
  });
  /* What the dial holds it against: their usual as it stood before this one (the last boss's, for a boss), and the best there was before it, of everything that has a score. A read that has not landed is not there. */
  const heldAgainst = boss ? (typeof p.bossBefore === "number" ? p.bossBefore : null) : line;
  /* what it lands on is what it says */
  const lands: Lands = !note || way.line ? "groove" : note.turned?.kind === "lesson" ? (note.turned.better ? "lesson" : "groove") : note.turned ? ({ badge: "badge", game: "mastered" } as const)[note.turned.kind] : bossWon ? "boss" : "groove";
  /* Whoever leaves without having seen it cut sees that on Today, whichever way out it is. Never after words like those: it is only there. */
  const cutThere = result.repId && scorable && !heavy ? result.repId : null;
  useEffect(() => { leaveFresh(cutThere); }, [cutThere]);
  useEffect(() => { if (on === "groove" || on === "name") spendFresh(); }, [on]);
  /* a best is worth showing to somebody: the record it is on and the score, on a phone that can hand a picture over */
  const index = result.ethosIndex;
  const sendBest = useSendIt(best && record && index !== null && !heavy ? () => aBest({ grooves: record.grooves, golds: record.golds.length, index, before: bestBefore, recordings: record.recordings }) : null);
  const sendTail = useSendIt(owed && owed.to >= TAIL_FROM && !heavy ? () => aTail({ days: owed.to }) : null);
  /* settled as the screen comes: words that turned up under the key later would push it */
  const [offers, setOffers] = useState(false);
  const sends = (send: (() => void) | null) => (offers && send ? <Under><Door data-send="" onClick={send}>{SEND_IT}</Door></Under> : null);
  const coins = coined && !heavy ? (comeback && coined === COMEBACK_COINS ? `${coined} coins for coming back` : `+${coined} coin${coined === 1 ? "" : "s"}`) : null;

  /* ------------------------------------------------------- all that was counted */
  const trend = fillerTrend({ reps: repsNow, complete: repsNow.length > 0 && spineNow.length <= repsNow.length, now: { fillerCount: metrics.fillerCount, durationS: metrics.durationS, scorable }, at: new Date() });
  /* one and the same for as long as it is this recording: its words are worked out from it, and light as they are said */
  const all = useMemo(() => ({ ...result, scorable, capped, day: "today" }), [result, scorable, capped]);
  const every = sheet ? (
    <Every name={sheetName(result.ethosIndex)} at={sheet === "said" ? "said" : null} onClose={() => { quiet(); setSheet(null); }}>
      <RepResult
        result={all}
        take={take}
        groove={cut}
        no={Math.max(0, (record?.recordings ?? (repCountBefore ?? 0) + 1) - 1)}
        topic={boss ? config.topic : null}
        best={scorable && !!best}
        beaten={bossWon}
        trend={trend}
        rulesNote={rulesText}
        where="Results, What made it"
        over
        doorToWords={false}
        camera={presence ? <PresenceCard metrics={presence.metrics} moments={presence.moments} previous={result.previousPresence ?? null} premium={premium} videoUrl={p.clipUrl} take={take} onUpgrade={() => p.onUpgrade({ reason: "Delivery readout · premium", headline: "See what the camera measured" })} /> : null}
      />
    </Every>
  ) : null;

  const feltDone = (felt: Felt | null) => {
    if (felt && resultKey) void saveMatch(feltRow({ clientId: resultKey, repId: result.repId, felt }));
    advance();
  };
  return (
    <>
      <Flow ref={flow} data-results="" data-step={on} data-going={going ?? undefined}>
        {beat === "stripe" && out.current.stripe ? <Stripe key="stripe" moment={out.current.stripe} coins={coins} under={sends(sendTail)} onContinue={() => { p.onStreakShown(); advance(); }} />
          : beat === "name" ? <Named key="name"><PutYourName score={result.ethosIndex} groove={record?.grooves[record.grooves.length - 1] ?? null} returnTo={result.repId ? `/rep/${result.repId}` : "/"} onLater={advance} /></Named>
          : beat === "save" ? <SaveWall key="save" streak={p.streakNow} busy={!!waiting} onSkip={advance} />
          : beat === "reminder" && reminder ? <ReminderAsk key="reminder" due={reminder} busy={!!waiting} last={lastTake([{ filler_count: metrics.fillerCount, duration_s: metrics.durationS }])} cue={cueNext?.cue ?? null} onDone={advance} />
          : beat === "since" ? <SinceDayOne key="since" reps={sinceReps} total={spineNow.length || sinceReps.length} days={daysSpoken} busy={!!waiting} onSkip={advance} />
          : step === "felt" ? <FeltCheck key="felt" onAnswer={feltDone} />
          : step === "match" ? (
            <Fragment key="match">
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto" style={{ padding: `calc(${TOP} + min(14px, 1.6cqh)) var(--gutter) 18px` }}>
                {match && resultKey ? <MatchCheck big clientId={resultKey} repId={result.repId} scores={snapshot} /> : <TesterPaused big back="/" />}
                <Stand pose={match ? "think" : "neutral"} />
              </div>
              <Foot><Go key={String(waiting)} onClick={onward}>{goes.label}</Go>{alone}</Foot>
            </Fragment>
          )
          : step === "round" && boss ? <BossRound key="round" topic={config.topic?.title ?? name} fight={fight} of={fight?.of ?? config.topic?.truth.length ?? 0} listed={fight && result.accuracy ? listedPoints(fight, result.accuracy.claims) : null} index={result.ethosIndex} last={p.bossBefore} beaten={bossWon} repId={result.repId} busy={!!waiting} go={goes} />
          : step === "round" && roundIs ? <Round key="round" view={roundIs} next={opens} take={take} ums={ums} clips={clips} places={places} bars={bars} seconds={metrics.durationS} quiets={held} busy={!!waiting} go={goes} />
          : step === "heard" && heard ? <Heard key="heard" heard={heard} take={take} pieces={pieces} fillers={metrics.fillers} pauses={metrics.pauses} without={without} onSeen={showsProof} busy={!!waiting} go={goes} under={alone ?? <Under><Door data-all-door="" aria-haspopup="dialog" onClick={() => pull("said")}>Read all of it</Door></Under>} />
          : step === "groove" && record && note ? <Groove key="groove" recordings={record.recordings} grooves={record.grooves} golds={record.golds} note={note} lands={lands} coins={owed || out.current.stripe ? null : coins} go={goes} under={(aside && !way.quiet?.further ? null : sends(sendBest)) ?? alone} />
          /* nothing is counted out loud under the support line: the show starts when that sheet is closed */
          : p.support ? <div key="hush" className="flex-1" />
          : <Score key="score" view={view} bars={bars} places={heavy ? NONE : places} quiets={quiets} clips={clips} take={take} ums={ums} said={said} gold={p.gold} seconds={metrics.durationS} reads={scorable && !heavy && !facts.round} plain={heavy} name={name}
              win={heavy ? { stars: 0 } : { stars: scorable ? metrics.stars : 0, best: scorable && !!best }}
              usual={heavy ? null : heldAgainst} best={heavy ? null : bestBefore} settled={p.settled || gaveUp}
              busy={!!waiting} go={goes}
              under={heavy ? null : !scorable ? alone : <Under><Door key="door" data-glance-door="" aria-haspopup="dialog" onClick={() => pull("top")}>{sheetName(result.ethosIndex)}</Door>{aside}</Under>} />}
      </Flow>
      {take.element}
      {every}
    </>
  );
}

/** The account's screen is the first run's (components/account/PutYourName.tsx). Seen is spent: it is asked once. */
function Named({ children }: { children: ReactNode }) {
  useEffect(() => { markGateShown("rep1"); }, []);
  return children;
}
