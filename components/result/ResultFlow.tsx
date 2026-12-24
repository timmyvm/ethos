"use client";

/**
 * Everything after a recording comes back scored, one thing a screen: what it came
 * to, what he heard in it, the groove it cut, and on the way out his tail and at
 * most one thing asked. Where the way out is Today the groove is the last of them,
 * because it is on Today's record: the last key turns this page into that one
 * (components/press/carry.ts). app/rep/page.tsx records and sends; this shows.
 *
 * Which screens and in what order is lib/result-steps.ts, and what the last key
 * does is lib/way-on.ts. Each screen says its own part (Score, Heard, Groove,
 * ../StreakMoment, Asks), and every word on it is worked out in lib: this file
 * knows the recording, and passes each its share. All that was measured is one
 * press away on the score, in Every number.
 *
 * On the way out nothing is ever a dead end or a surprise: whatever stands between
 * the key and where it goes, going past it goes exactly there.
 */

import { useRouter, useSearchParams } from "next/navigation";
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { AnalyzeResponse } from "@/app/api/analyze/route";
import { AccuracyCard } from "@/components/AccuracyCard";
import { PutYourName } from "@/components/account/PutYourName";
import { AudioScrubber } from "@/components/AudioScrubber";
import { Paywall } from "@/components/LazyPaywall";
import type { PaywallAsk } from "@/components/Paywall";
import { PresenceCard } from "@/components/PresenceCard";
import { arriveStep, crossTo, leaveStep, type Stays } from "@/components/press/carry";
import { Flow, Foot, Go, TOP } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { still } from "@/components/press/still";
import { ReminderAsk, useReminderDue } from "@/components/rep/ReminderAsk";
import { SaveWall, SinceDayOne } from "@/components/result/Asks";
import { Every, SHEET_NAME } from "@/components/result/Every";
import { Groove, type Lands } from "@/components/result/Groove";
import { Heard, shortPhone } from "@/components/result/Heard";
import { Points } from "@/components/result/Points";
import { CoachRead, Head, Records, Row, Said, Skills } from "@/components/result/Numbers";
import { Score } from "@/components/result/Score";
import { markTasteShown, safeBack, tasteShown, type MicLost } from "@/components/result/shared";
import { SwapSheet } from "@/components/say/SwapSheet";
import { Stripe } from "@/components/StreakMoment";
import { useTakeAudio } from "@/components/TakeAudio";
import { FeltCheck } from "@/components/tester/FeltCheck";
import { MatchCheck } from "@/components/tester/MatchCheck";
import { TesterPaused } from "@/components/tester/TesterPaused";
import { lessonById } from "@/content/lessons";
import { CAPPED_REASON, SEE_PREMIUM } from "@/lib/allowance-copy";
import { letRest } from "@/lib/account-gate";
import { priceHere } from "@/lib/app-money";
import { readOnboarding } from "@/lib/answers";
import { beatenBosses, bossBeaten, fightOf, goldNote } from "@/lib/boss-fight";
import { carryCue, cueDay, type CueState } from "@/lib/carried-cue";
import { dayKey } from "@/lib/days";
import { fetchProfile, fetchRep, type GameRoundRow, type RepRow, type RepSpine } from "@/lib/client-data";
import { COMEBACK_COINS } from "@/lib/coins";
import { trainedDays } from "@/lib/days";
import { fillerTrend } from "@/lib/dimension-rows";
import type { FirstId } from "@/lib/firsts";
import { askedIdsFrom, clampLevel, drawFresh, gameById, gameOfTheDay, needsPremium } from "@/lib/games";
import { baselineTake, BEST_ETHOS, earnedLine, firstAnswers, glanceTrait, inHisWords, KEPT_LINE, ladderCue, lessonTakes, practiceCount, wonHead } from "@/lib/glance";
import { grooveNote, threeCounts } from "@/lib/groove-note";
import { heardOf, savedMoment } from "@/lib/heard";
import { keepLoud } from "@/lib/kept-grooves";
import { ladderState, type LadderRow } from "@/lib/ladder";
import { parsePracticeId } from "@/lib/lesson-progress";
import { grooveFor, skillFor, type Said as SaidRow } from "@/lib/life";
import { GAMES_LOG_HREF, GAMES_LOG_LABEL } from "@/lib/log-view";
import { closeGoals, isCloseGoal } from "@/lib/metrics";
import { isNativeApp } from "@/lib/native";
import { gateMoment, gatesShown, markGateShown } from "@/lib/onboarding";
import { onRecordNow } from "@/lib/on-record";
import { markRulesNoteTold, rulesNoteShown, type RulesNote } from "@/lib/pause-rules";
import { buildPortfolio } from "@/lib/portfolio";
import { lastTake } from "@/lib/reminder-copy";
import type { PresenceResult } from "@/lib/presence";
import { PRO_MOMENT_DAYS, proMomentDue, proMomentShown } from "@/lib/pro-moment";
import { repHref, sameRepScreen, type RepConfig } from "@/lib/rep-config";
import { micLostLine, micLostSaid } from "@/lib/rep-screen";
import { resultLine, umPlaces } from "@/lib/result-line";
import { accountAsk, after, HOME, isStep, leaving, nextUp, ORDER, owedNext, sitting, type Beat, type Step, type TakeFacts } from "@/lib/result-steps";
import type { RewardMoment } from "@/lib/rewards";
import { markOffered, offeredOn, rideOffer, type RideTo } from "@/lib/ride-win";
import type { GameRound } from "@/lib/round";
import { heldInARow, ladderView, roundReveal, TASTE_LINE, tasteHeadline, xpLine } from "@/lib/round-copy";
import { RUN_BACK_TAKES } from "@/lib/run-back";
import { excerpt, onlyFillers, said as saidPieces, type SaidPiece } from "@/lib/said";
import { dayOf, nextTestOn, proofIn, provedView, type Swap, type SwapStates } from "@/lib/say";
import { fetchSay, markHeard, type SayItem } from "@/lib/say-store";
import { scoreView, sheetNote } from "@/lib/score-view";
import { dayOneMissing, sinceDayOneCard, sinceShows, withDayOne } from "@/lib/since-day-one";
import { silenceAll } from "@/lib/sound";
import type { RepairState } from "@/lib/streak";
import type { StreakMomentView } from "@/lib/streak-moment";
import { needsSupport } from "@/lib/support-line";
import { feltRow, pausedTester, scoreSnapshot, showsMatchCheck, type Felt, type TesterRow } from "@/lib/tester";
import { saveMatch } from "@/lib/tester-client";
import type { LevelUp } from "@/lib/traits";
import { walked, wayOn, type Does } from "@/lib/way-on";

const NONE: readonly number[] = [];
/** What is on a screen goes, and the next one comes (components/press/Flow.tsx `data-going`). */
const GOES_MS = 190;
/** How long a key waits for what is read back with this one in: the recordings on the record, or the days in a row. After this it goes on with what there is. */
const RECORD_MS = 2500;

interface ResultsProps {
  result: AnalyzeResponse;
  config: RepConfig;
  bests: RewardMoment[];
  /** The levels this recording crossed (#498). */
  levelUp: readonly LevelUp[] | null;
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
  premium: boolean;
  /** The coins its sync paid the day: 0 until read, 1, or 3 on a comeback (#535). */
  coined: number;
  /** The first recording after a day without one (#535). */
  comeback: boolean;
  /** The weekly boss's: the last one's number, null on a first, undefined unread or not a boss. */
  bossBefore?: number | null;
  /** Where a win would point (#536): the week's boss, Hostile Q&A, or nowhere. */
  rideTo: RideTo | null;
  /** This one's first (#538), or null. */
  first: { id: FirstId; text: string } | null;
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
  const { result, config, bests, levelUp, presence, tester, resultKey, audioUrl, premium, coined, comeback, repCountBefore, line, repsNow, spineNow, startedAt, walkRows, streakMoment: owed, lost } = p;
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
  const shown = game && gameRound ? roundReveal(game, gameRound, gameRound.game === "qa" && roundRows ? heldInARow(roundRows) : 0) : null;
  const reveal = shown && { ...shown, note: shown.note && inHisWords(shown.note), line: shown.line && inHisWords(shown.line) };
  const rungs = game && walkRows ? { before: ladderState(walkRows.before, game.id), now: ladderState(walkRows.now, game.id) } : null;
  const ladder = game && rungs ? ladderView(game, rungs.before, rungs.now, gameRound ? gameRound.counted : null) : null;
  const xp = gameRound ? xpLine({ gameId: gameRound.game, xpMultiplier: result.xpMultiplier, mods: result.mods, level: gameRound.level, stars: metrics.stars, paid: result.xp }) : null;
  const cutIns = (gameRound && gameRound.game !== "rush" ? gameRound.cutIns : []).filter((f) => f.at !== null).map((f) => ({ t: f.at as number, label: f.line ?? "Demos" }));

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
  const [fight] = useState(() => (boss && scorable && result.accuracy && config.topic ? fightOf({ checked: result.accuracy, truth: config.topic.truth, words: result.words }) : null));
  const bossWon = boss && scorable && !heavy && bossBeaten({ index: result.ethosIndex, stars: metrics.stars, last: p.bossBefore, all: !!fight && fight.covered === fight.of });

  /* ---------------------------------------------------------- what he heard */
  const heardFor = answers ?? trait;
  const heard = heardOf({
    trait: heardFor,
    metrics,
    words: result.words,
    transcript: result.transcript,
    scorable,
    round: gameRound && reveal ? { round: gameRound, reveal, next: ladder ? ladderCue(ladder.line) : null } : null,
    boss: fight,
    cue,
    plateau: !gameRound && !boss && !capped ? p.plateau : null,
    said: answers ? (focus?.said ?? null) : null,
  });
  const { pieces, cut } = useMemo(() => {
    const quiet = heardFor === "pause" || !!gameRound;
    const all = saidPieces({ transcript: result.transcript, words: result.words, fillers: metrics.fillers, pauses: quiet ? metrics.pauses : null });
    const kind = heard?.moments[0]?.kind ?? "um";
    const times = new Set(kind === "word" ? heard?.moments.map((m) => m.t) : []);
    /* in a game, what was being said as he cut in and just after */
    const cuts = gameRound ? (heard?.moments.map((m) => m.t) ?? []) : [];
    const want = (x: SaidPiece) => (cuts.length ? x.kind === "word" && x.start !== null && cuts.some((t) => x.start! > t - 1.2 && x.start! < t + 1.6) : kind === "pause" ? x.kind === "pause" : x.kind === "word" && (kind === "word" ? x.start !== null && times.has(x.start) : x.mark === "filler"));
    const some = excerpt(all, want, shortPhone() ? 18 : undefined);
    return { pieces: heardFor === "range" ? some : onlyFillers(some), cut: some.some((x) => x.kind === "cut") };
    // Fixed as the recording lands: a later read changes none of its words.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /*
   * Say it better's proof (#509): this one said a saved phrase, found in Whisper's
   * text as the count reads it and in its timed words. Only a stored one the count
   * reads proves anything, because showing it marks the swap heard. Decided from
   * the swaps as they were read when the recorder opened, and said once a swap.
   */
  const [sayThen] = useState(p.say);
  const [proof] = useState(() => (scorable && (result.ethosIndex !== null || capped) && sayThen ? proofIn(sayThen.swaps, sayThen.states, { id: result.repId, transcript: result.transcript, words: result.words, startedAt: new Date(startedAt) }) : null));
  const proved = proof && sayThen ? (sayThen.swaps.find((s) => s.key === proof.key) ?? null) : null;
  const [swapItem, setSwapItem] = useState<SayItem | null>(() => (proved && sayThen && result.repId ? provedView(proved, sayThen.states, { id: result.repId, transcript: result.transcript }) : null));
  const [swapOpen, setSwapOpen] = useState(false);
  const { onHeard } = p;
  const showsProof = () => {
    if (!proof || !proved || !sayThen) return;
    void markHeard(sayThen.states, proved).catch(() => {});
    onHeard?.(proved);
    /* the page's own read, with this one in it by now, so the sheet's counts are the page's; one that fails leaves what this one proved */
    fetchSay().then((read) => { const item = read.items.find((i) => i.swap.key === proof.key); if (item) setSwapItem(item); }, () => {});
  };

  /* ------------------------------------------------------------- the record */
  const bars = useMemo(() => {
    const now = grooveFor({ id: result.repId ?? "now", created_at: new Date(startedAt).toISOString(), lesson_id: config.lessonId, duration_s: metrics.durationS, fillers: metrics.fillers, pauses: metrics.pauses });
    return resultLine(p.wave, now);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const said = useMemo(() => ({ transcript: result.transcript, words: result.words, fillers: metrics.fillers }), [result, metrics]);
  const ums = useMemo(() => umPlaces([...metrics.fillers].sort((a, b) => a.t - b.t).map((f) => f.t), metrics.durationS), [metrics]);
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

  /* ------------------------------------------------------- the screens, in order */
  const facts: TakeFacts = { scorable, tester: match ? "asked" : pausedTester(tester) ? "paused" : null, fight: fight !== null, said: heard !== null, record: record !== null, heavy };
  /* Asked before the score only when they were known to be a tester as it landed: never once a number has been on the screen. */
  const [step, setStep] = useState<Step>(() => sitting(facts)[0]);
  const [beat, setBeat] = useState<Exclude<Beat, Step> | null>(null);
  /** what is here is going, all but this, which the next screen has as well (components/press/carry.ts) */
  const [going, setGoing] = useState<Stays | null>(null);
  const flow = useRef<HTMLElement>(null);
  /** what the key that was pressed is waiting for */
  const [waiting, setWaiting] = useState<"record" | "owed" | null>(null);
  const [sheet, setSheet] = useState<"top" | "said" | "player" | null>(null);

  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  /** What is here goes, and then `next`. The key stays down through it. */
  const turn = (next: () => void, stays: Stays = "him") => {
    take.pause();
    silenceAll();
    if (still()) return next();
    leaveStep(flow.current, stays);
    setGoing(stays);
    timer.current = window.setTimeout(() => { next(); setGoing(null); }, GOES_MS);
  };
  const show = (b: Beat) => turn(() => { if (isStep(b)) { setStep(b); setBeat(null); } else setBeat(b); }, b === "name" ? "record" : "him");
  /* Every piece of the next one has measured itself by the time this runs, and none of it has been painted. */
  const on = beat ?? step;
  useLayoutEffect(() => { queueMicrotask(() => arriveStep(flow.current)); }, [on]);
  /* The groove counts as there while the recordings on that record are still on their way: when it is its turn the key waits a moment for them. A record that does not come is left out, never drawn wrong. */
  const [gaveUp, setGaveUp] = useState(false);
  const late = !p.settled && !gaveUp && !!result.repId;
  const here: TakeFacts = { ...facts, record: facts.record || late };
  const onward = () => (last ? act(way.key.does) : advance());
  useEffect(() => {
    if (!waiting) return;
    if (p.settled || gaveUp || (waiting === "record" && record)) {
      setWaiting(null);
      /* they pressed Continue, so it only goes on by itself where going on is what the last key does */
      if (record || way.key.does.do === "leave") advance();
      return;
    }
    const id = window.setTimeout(() => setGaveUp(true), RECORD_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, record, p.settled, gaveUp]);

  /* ------------------------------------------------------------- the way out */
  /*
   * The free round of a Premium game (the games plan, item 13): this was it, so the
   * game is shut to this account until tomorrow's. The plan is read here, so one
   * that has not been read is never taken for free.
   */
  const [planFree, setPlanFree] = useState<boolean | null>(null);
  const premiumGame = !!game && needsPremium(game);
  useEffect(() => {
    if (!premiumGame) return;
    let live = true;
    fetchProfile().then((x) => { if (live) setPlanFree(x ? !x.premium : null); }).catch(() => {});
    return () => { live = false; };
  }, [premiumGame]);
  const spent = !!game && premiumGame && planFree === true && !premium && gameOfTheDay(dayKey(new Date())) === game.id;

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
  /* A new best is said under the number; every other record waits for the groove, and for Every number. */
  const best = bests.find((b) => b.headline === BEST_ETHOS) ?? null;
  /* How much of a jump is the new way pauses are scored, said once ever, and only beside one: the number is held against their usual now, not against the one before it. */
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
  const [taste, setTaste] = useState(false);
  /* One press is one screen on, and one way out: the second half of a double tap finds this screen going already, or gone. */
  const go = (href: string) => {
    if (out.current.gone) return;
    out.current.gone = true;
    /* from the record it is one move, because that is Today's; from any other of these there is nothing blank on the way */
    if (href === "/") crossTo("/");
    if (sameRepScreen(href, searchParams)) p.onRetake(); else router.push(href);
  };
  const owes = () => {
    if (out.current.owed) return out.current.owed;
    /* One with no number and no groove has nothing on it to put a name to, and Later is only offered once. */
    const gate = scorable ? gateMoment({ anonymous: p.anonymous, repCountBefore, streakNow: p.streakNow, shown: gatesShown() }) : null;
    /* It is the one time Ethos offers Premium by itself, and shown is spent. So it waits for a day on which there is something to buy, and it never stands between a boss they have just beaten and its gold. */
    const since = !bossWon && ["web", "app"].includes(priceHere(isNativeApp(), process.env.NEXT_PUBLIC_CHECKOUT_OPEN === "1")) && proMomentDue({ premium, daysSpoken, repCount: spineNow.length, shown: proMomentShown(), comparable: sinceShows(sinceDayOneCard(sinceReps, focus?.metric)) });
    out.current.stripe = owed;
    return (out.current.owed = leaving({ stripe: owed !== null, heavy, ...accountAsk(gate), reminder: reminder !== null && !rulesText, taste: spent && !!game && !tasteShown(game.id), since }));
  };
  /** On from this one: whatever comes next in the list, and after the last of it where they are going. */
  const goOn = (from: Beat) => {
    if (going) return;
    const t = out.current.href === null ? here : null;
    if (t && late && !heavy && owedNext(from, t, order)) return setWaiting("owed");
    const next = nextUp(from, t, owes, order);
    if (!next) return out.current.href === null ? act(way.key.does) : go(out.current.href);
    if (next === "groove" && !record) return setWaiting("record");
    /* a sheet over the screen they are on, which is on its way out already */
    if (next === "taste") { if (game) markTasteShown(game.id); return setTaste(true); }
    show(next);
  };
  const advance = () => goOn(beat ?? step);
  const leave = (href: string) => {
    if (going || out.current.gone) return;
    silenceAll();
    take.pause();
    /* Today is a way out too, and it would ask on its way in. */
    if (heavy) letRest();
    out.current.href = href;
    advance();
  };
  const act = (does: Does) => {
    if (does.do === "leave") return leave(does.href);
    if (does.do === "premium") return p.onUpgrade({ reason: "Premium games", headline: game ? tasteHeadline(game, gameRound) : undefined, taste: TASTE_LINE });
    take.pause();
    silenceAll();
    if (does.do === "again") return p.onRetake();
    if (does.do === "go") return go(does.href);
    /* Another round (F6a, M7): the same game at the same level, a question not answered lately. */
    if (!game) return;
    const asked = askedIdsFrom([config.lessonId, ...[...(roundRows ?? [])].reverse().map((r) => r.lesson_id)], game);
    go(repHref({ game: game.id, q: drawFresh(game, asked).id, level }));
  };

  /* A slip or two off the next star, or a whisker under their usual (#533). Fixed as it lands, like the win. */
  const [near] = useState(() => {
    if (!scorable || p.takesBefore + 1 >= RUN_BACK_TAKES) return false;
    const star = closeGoals({ slips: metrics.fillerCount + metrics.repairCount, durationS: metrics.durationS, stars: metrics.stars }).some(isCloseGoal);
    return star || (result.ethosIndex !== null && line !== null && result.ethosIndex < line && line - result.ethosIndex < 10);
  });
  const [ride] = useState(() => (!scorable || capped || near || game || boss ? null : rideOffer({ ethosIndex: result.ethosIndex, line, stars: metrics.stars }, p.rideTo, offeredOn())));
  const way = wayOn({
    scorable,
    heavy,
    guest: p.anonymous,
    game: game ? { spent } : null,
    boss,
    repair: p.repair,
    close: near,
    ride,
    walk: walked({ lesson, practice: practiceOf?.practice ?? null, back: backTo, done: [practiceOf?.practice ?? 0, ...spineNow.flatMap((r) => { const x = parsePracticeId(r.lesson_id); return x && lesson && x.lessonId === lesson.id ? [x.practice] : []; })] }),
    from: backTo,
  });
  const order = way.key.does.do === "leave" && way.key.does.href === "/" ? HOME : ORDER;
  /** the last of the recording's own: its keys are the way out */
  const last = after(beat ?? step, here, order) === null;
  const offersRide = way.quiet?.does.do === "leave" && !!ride && way.quiet.label === ride.tap;
  useEffect(() => { if (offersRide) markOffered(); }, [offersRide]);
  useEffect(() => { if (way.key.does.do === "leave") router.prefetch(way.key.does.href); }, [router, way.key.does]);
  const goes = { label: last ? way.key.label : "Continue", onClick: onward };
  const aside = last && way.quiet ? <Key tone="quiet" data-quiet-action="" onClick={() => act(way.quiet!.does)}>{way.quiet.label}</Key> : null;

  /* --------------------------------------------------------------- the score */
  const beaten = /past your (\d+)/.exec(best?.detail ?? "")?.[1];
  const view = scoreView({
    metrics, scorable, index: result.ethosIndex, trait,
    best: best && result.ethosIndex !== null ? { past: beaten ? Number(beaten) : null } : null,
    usual: line,
    boss: boss ? { last: p.bossBefore, covered: fight?.covered ?? null, of: fight?.of ?? 0, beaten: bossWon } : null,
    round: reveal?.number ? { number: reveal.number, note: reveal.note ?? "" } : null,
    rules: rulesText,
    capped,
    kept: result.repId && (heavy || p.repair === null) ? KEPT_LINE : null,
    lost: lost ? (scorable ? micLostLine(lost) : micLostSaid(lost)) : null,
    plain: heavy,
  });
  const cheers = scorable && (metrics.stars >= 3 || !!best || bossWon);
  /* under what they usually get, and a long way under it or with one star: nobody laughs at that */
  const behind = result.ethosIndex === null ? 0 : ((boss ? p.bossBefore : line) ?? 0) - result.ethosIndex;
  const rough = behind > 0 && (metrics.stars < 2 || behind >= 50);

  /* -------------------------------------------------------------- the groove */
  const won = !scorable || !record ? null : bossWon ? goldNote(beatenBosses(spineNow).add(result.repId!).size) : wonHead({ ladderMoment: ladder?.moment ?? null, levelUp });
  const earned = !scorable || !record ? null : earnedLine({ bests, trait, presence: presence && premium ? { score: presence.metrics.presenceScore, previous: result.previousPresence ?? null } : null });
  const earnedText = earned ?? (!comeback && !gameRound ? p.first?.text : null) ?? null;
  const three = record?.lesson && practiceOf ? lessonTakes({ lessonId: record.lesson.id, of: record.lesson.practices.length, practice: practiceOf.practice, current: { fillers: metrics.fillerCount, pauses: metrics.pauses, wpm: metrics.wpm, index: result.ethosIndex }, rows: repsNow }) : null;
  const note = record ? grooveNote({
    recordings: record.recordings, grooves: record.grooves, rows: record.rows, plain: heavy,
    repair: way.line, ring: record.ring,
    lesson: record.lesson ? { title: record.lesson.title, counts: three ? threeCounts(trait, three.map((t) => practiceCount(trait, t))) : null } : null,
    won,
    earned: earnedText ? `${earnedText.replace(/[.!]$/, "")}.` : null,
  }) : null;
  const lands: Lands = record?.ring ? "ring" : record?.lesson ? "lesson" : bossWon ? "boss" : ladder?.moment && rungs?.now.mastered ? "mastered" : levelUp?.length || ladder?.moment ? "level" : "groove";
  const coins = coined && !heavy ? (comeback && coined === COMEBACK_COINS ? `${coined} coins for coming back` : `+${coined} coin${coined === 1 ? "" : "s"}`) : null;

  /* ------------------------------------------------------------ every number */
  const trend = fillerTrend({ reps: repsNow, complete: repsNow.length > 0 && spineNow.length <= repsNow.length, now: { fillerCount: metrics.fillerCount, durationS: metrics.durationS, scorable }, at: new Date() });
  const every = sheet ? (
    <Every at={sheet === "top" ? null : sheet} onClose={() => { take.pause(); setSheet(null); }} again={p.anonymous ? null : () => { setSheet(null); act({ do: "again" }); }}>
      {reveal && gameRound ? (
        <section data-round="">
          <Head>The round</Head>
          <Row name={reveal.note ? reveal.note[0].toUpperCase() + reveal.note.slice(1) : reveal.eyebrow} why={reveal.line} value={reveal.number ?? undefined} />
          {xp ? <Row name="XP" why={xp.note} value={xp.amount.replace(/\s*XP$/, "")} /> : null}
          {ladder ? <Row name={ladder.head} why={ladder.line} how={ladder.rule} /> : null}
          <button type="button" data-games-log-door="" className="text-link" onClick={() => { setSheet(null); leave(GAMES_LOG_HREF); }}>{GAMES_LOG_LABEL}</button>
        </section>
      ) : null}
      {result.accuracy && !heavy ? <AccuracyCard accuracy={result.accuracy} topic={config.topic} id={result.repId} /> : null}
      <Skills head={reveal || result.accuracy ? "How you spoke" : null} metrics={metrics} tier1={result.tier1} coach={result.coach} scored={scorable} trend={trend} note={sheetNote({ scorable, capped, read: !!result.coach })} />
      {result.coach && !heavy ? <CoachRead coach={result.coach} tier1={result.tier1} anchors={result.anchors} metrics={metrics} id={result.repId} where="Results, How it came across" door={result.repId ? <button type="button" data-say-door="" className="text-link" style={{ marginTop: 6 }} onClick={() => { setSheet(null); leave("/say"); }}>Saved to Say it better</button> : null} /> : null}
      {audioUrl ? <AudioScrubber take={take} durationS={metrics.durationS} fillers={metrics.fillers} pauses={metrics.pauses} marks={cutIns} bars={bars} /> : null}
      <Said transcript={result.transcript} words={result.words} metrics={metrics} take={take} repId={result.repId} doorToWords={false} />
      {presence ? <PresenceCard metrics={presence.metrics} moments={presence.moments} previous={result.previousPresence ?? null} premium={premium} videoUrl={p.clipUrl} onUpgrade={() => p.onUpgrade({ reason: "Delivery readout · premium", headline: "See what the camera measured" })} /> : null}
      {bests.length ? <Records bests={bests} /> : null}
    </Every>
  ) : null;

  const feltDone = (felt: Felt | null) => {
    if (felt && resultKey) void saveMatch(feltRow({ clientId: resultKey, repId: result.repId, felt }));
    advance();
  };
  const swapToday = dayOf(new Date());
  return (
    <>
      <Flow ref={flow} data-results="" data-step={on} data-going={going ?? undefined}>
        {beat === "stripe" && out.current.stripe ? <Stripe key="stripe" moment={out.current.stripe} coins={coins} onContinue={() => { p.onStreakShown(); advance(); }} />
          : beat === "name" ? <Named key="name"><PutYourName score={result.ethosIndex} groove={record?.grooves[record.grooves.length - 1] ?? null} returnTo={result.repId ? `/rep/${result.repId}` : "/"} onLater={advance} /></Named>
          : beat === "save" ? <SaveWall key="save" streak={p.streakNow} busy={!!waiting} onSkip={advance} />
          : beat === "reminder" && reminder ? <ReminderAsk key="reminder" due={reminder} busy={!!waiting} last={lastTake([{ filler_count: metrics.fillerCount, duration_s: metrics.durationS }])} cue={cueNext?.cue ?? null} onDone={advance} />
          : beat === "since" ? <SinceDayOne key="since" reps={sinceReps} total={spineNow.length || sinceReps.length} days={daysSpoken} busy={!!waiting} onSkip={advance} />
          : step === "felt" ? <FeltCheck key="felt" onAnswer={feltDone} />
          : step === "match" ? (
            <Fragment key="match">
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto" style={{ padding: `calc(${TOP} + min(26px, 3cqh)) var(--gutter) 18px` }}>
                {match && resultKey ? <MatchCheck big clientId={resultKey} repId={result.repId} scores={snapshot} /> : <TesterPaused big back="/" />}
              </div>
              <Foot><Go key={String(waiting)} onClick={onward}>{goes.label}</Go>{aside}</Foot>
            </Fragment>
          )
          : step === "points" && fight ? <Points key="points" fight={fight} topic={config.topic!.title} bars={bars} seconds={metrics.durationS} repId={result.repId} go={{ label: "Continue", onClick: onward }} />
          : step === "heard" && heard ? (
            <Heard key="heard" heard={heard} pieces={pieces} cut={cut} take={take} repId={result.repId}
              better={result.coach?.supply ? { say: result.coach.supply.upgrade, not: result.coach.supply.original } : null}
              proof={proof ? { say: proof.better, not: proof.said, moment: savedMoment({ word: proof.better, t: proof.at }), onOpen: () => setSwapOpen(true) } : null}
              onSeen={showsProof}
              onAll={() => setSheet(heard.wrong ? "top" : "said")} busy={!!waiting} go={goes} under={aside} />
          )
          : step === "groove" && record && note ? <Groove key="groove" recordings={record.recordings} grooves={record.grooves} golds={record.golds} note={note} lands={lands} coins={owed || out.current.stripe ? null : coins} plain={heavy} go={goes} under={aside} />
          /* nothing is counted out loud under the support line: the show starts when that sheet is closed */
          : p.support ? <div key="hush" className="flex-1" />
          : <Score key="score" view={view} bars={bars} ums={heavy ? NONE : ums} said={said} gold={p.gold} seconds={metrics.durationS} reads={scorable && !heavy && !fight} plain={heavy} name={name}
              win={heavy ? { stars: 0 } : { stars: scorable ? metrics.stars : 0, boss: bossWon, best: scorable && !!best, roundWon: !!reveal?.win }}
              pose={heavy ? "neutral" : !scorable ? "think" : cheers ? "celebrate" : result.ethosIndex === null || rough ? "neutral" : "pleased"}
              door={heavy ? null : !scorable ? !audioUrl && !result.transcript.trim() ? null : <button type="button" className="text-link" style={{ marginTop: 10 }} data-glance-door="" aria-haspopup="dialog" onClick={() => setSheet(audioUrl ? "player" : "said")}>{audioUrl ? "Hear it back" : "What you said"}</button>
                : capped && daysSpoken >= PRO_MOMENT_DAYS ? <Key data-capped-door="" tone="royal" size="s" style={{ marginTop: 12 }} onClick={() => p.onUpgrade({ reason: CAPPED_REASON, headline: "Keep the scores coming" })}>{SEE_PREMIUM}</Key> : null}
              busy={!!waiting} go={goes}
              under={heavy ? null : scorable ? <Key tone="quiet" data-glance-door="" aria-haspopup="dialog" onClick={() => setSheet("top")}>{SHEET_NAME}</Key> : aside} />}
      </Flow>
      {take.element}
      {every}
      {swapOpen && swapItem ? <SwapSheet item={swapItem} today={swapToday} next={nextTestOn([swapItem], swapItem, swapToday)} onClose={() => setSwapOpen(false)} /> : null}
      {taste && game ? <Paywall reason="Game of the day" headline={tasteHeadline(game, gameRound)} taste={TASTE_LINE} returnTo={result.repId ? `/rep/${result.repId}` : "/you"} onClose={() => { setTaste(false); goOn("taste"); }} onUnlocked={() => { setTaste(false); advance(); }} /> : null}
    </>
  );
}

/** The account's screen is the first run's (components/account/PutYourName.tsx). Seen is spent: it is asked once. */
function Named({ children }: { children: ReactNode }) {
  useEffect(() => { markGateShown("rep1"); }, []);
  return children;
}
