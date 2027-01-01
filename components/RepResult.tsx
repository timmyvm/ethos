"use client";

/**
 * All of one recording, on one page: what it came to and the recording itself, which plays;
 * their words, which can be pressed; and what made its score, a row each, that open under
 * themselves. It is the same page wherever it is read: from the Log (app/rep/[id]) and of a file
 * that was sent in (app/upload). Whoever draws it says over it what it was, and under it what can be
 * done with it.
 *
 * Pulled up over the score (`over`, components/result/Every.tsx) it answers the key that opened it:
 * what made the score comes first, and the score itself, which is on the page under it, is not said
 * again. Then what they said, with the record that plays it.
 */

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { AiReport } from "@/components/AiReport";
import { BossPoints } from "@/components/games/BossPoints";
import { art } from "@/components/press/art";
import { useTakeSound } from "@/components/press/Player";
import { Dial } from "@/components/ui/Dial";
import { FoldRows, measured, type Folds } from "@/components/result/Rows";
import { TakeRecord, type SoundLink } from "@/components/result/TakeRecord";
import { Words } from "@/components/result/Words";
import { SupportSheet } from "@/components/SupportSheet";
import type { TakeAudio } from "@/components/TakeAudio";
import type { AccuracyResult } from "@/lib/accuracy";
import { fightOf } from "@/lib/boss-fight";
import type { CoachOutput } from "@/lib/coach";
import type { ColdTopic } from "@/lib/cold-topics";
import { bandOf } from "@/lib/dimension-rows";
import { KEPT_LINE } from "@/lib/glance";
import type { Tier1Scores, Tier2Anchors } from "@/lib/index-score";
import type { RepMetrics, Word } from "@/lib/metrics";
import { grooveFor } from "@/lib/life";
import { foldedRows } from "@/lib/numbers";
import type { Groove } from "@/lib/record";
import { listedPoints } from "@/lib/result-boss";
import { umClips } from "@/lib/result-ums";
import { restartsSaid, spoken } from "@/lib/result-words";
import { said } from "@/lib/said";
import { saidHow, saysHow } from "@/lib/said-told";
import { scoreView, type ScoreView } from "@/lib/score-view";
import { needsSupport } from "@/lib/support-line";
import { curly } from "@/lib/typeset";

export interface ResultView {
  transcript: string;
  /** Whisper's words with their times (#411). A stored row without them, or a reply from before, has none; the text is then read alone. */
  words?: Word[] | null;
  /** The stored recording, filed with a swap saved from its words. */
  repId?: string | null;
  metrics: RepMetrics;
  tier1: Tier1Scores;
  anchors: Tier2Anchors;
  coach: CoachOutput | null;
  ethosIndex: number | null;
  /** The one before it, to hold it against. A stored one stands alone. */
  previousIndex?: number | null;
  accuracy?: AccuracyResult | null;
  scorable?: boolean;
  /** which rules counted its restarts (lib/restarts.ts): what is marked in the words is what was counted */
  restartRules?: number;
  /** Past that day's scored recordings (#514): its line says so (#542). */
  capped?: boolean;
  /** When it was made, "today" or "that day". An upload that has just been read has none. */
  day?: string;
}

/** Every one of the boss's points was in it. */
const everyPoint = (r: ResultView, topic: ColdTopic | null): boolean => { if (!r.accuracy || !topic) return false; const { covered, of } = fightOf({ checked: r.accuracy, truth: topic.told, words: r.words }); return covered === of; };

/** What it came to, in the words of the screen it arrived on (lib/score-view.ts). */
const cameTo = (r: ResultView, p: { best: boolean; beaten: boolean; topic: ColdTopic | null; plain: boolean }): ScoreView =>
  scoreView({ metrics: r.metrics, scorable: r.scorable !== false, index: r.ethosIndex, last: r.previousIndex, best: p.best ? { past: null } : null, boss: p.topic ? { last: undefined, beaten: p.beaten, all: everyPoint(r, p.topic) } : null, trait: "fillers", capped: r.capped ? (r.day === "today" || !r.day ? true : "then") : false, plain: p.plain, kept: p.plain ? KEPT_LINE : null, day: r.day });

/**
 * The top of it, in a booth: the score in its dial, with its stars over it and what it is under it,
 * and the recording as a record at the right, which plays. While its words are on their way
 * (`waits`) it is drawn from what the phone has kept: what may yet be taken back by what was said
 * keeps its place and says nothing. After words the support line came up for (`plain`) the score
 * is there and nothing on the dial is lit.
 */
export function Came({ result, topic = null, best = false, beaten = false, plain = false, waits = false, record, again = null }: { result: ResultView; topic?: ColdTopic | null; best?: boolean; beaten?: boolean; plain?: boolean; waits?: boolean; record: ReactNode; /** the same one again, where it was too short to score */ again?: ReactNode }) {
  const view = cameTo(result, { best, beaten, topic, plain });
  const { big } = view;
  const short = result.scorable === false && !plain, stars = big.kind === "stars" ? 36 : 24;
  return (
    <div className="take-booth booth" data-dark="">
      <div className="take-top" data-came="">
        <div className="min-w-0">
          {view.stars ? <div className="stars" role="img" aria-label={`${view.stars} of 3 stars`} style={{ gap: big.kind === "stars" ? 8 : undefined, visibility: waits ? "hidden" : undefined } as CSSProperties}>{view.goals.map((g, i) => <span key={g} style={{ width: stars }}>{i < view.stars ? art.star : art.slot}</span>)}</div> : null}
          {big.kind === "none" ? <h2 className="take-says">{curly(short ? view.under : big.title)}</h2> : big.kind === "score" ? <Dial value={plain || waits ? null : big.value} size={148}><b className="huge" data-long={String(big.value).length > 3 ? "" : undefined}>{big.value}</b></Dial> : null}
          {short ? null : <p className="take-under">{curly(view.under)}</p>}
          {view.earned ? <p className="take-earned" style={waits ? { visibility: "hidden" } : undefined}>{view.earned}</p> : null}
          {view.more ? <p className="take-under">{curly(view.more)}</p> : null}
          {short ? again : null}
        </div>
        {record}
      </div>
    </div>
  );
}

export function RepResult({ result, take, link, groove: cut, no, topic = null, best = false, beaten = false, trend = null, rulesNote = null, where = "The Log", over = false, doorToWords = true, again = null, verdict = null, camera = null, under = null }: {
  result: ResultView;
  /** the one way it is played (components/TakeAudio.tsx); whoever draws this puts its element on the page */
  take: TakeAudio;
  /** the link it is played from, where there is one to ask for again (components/result/TakeRecord.tsx) */
  link?: SoundLink;
  /** its groove, as it is on their record; without one it is cut from what was counted */
  groove?: Groove;
  /** which recording of theirs it is, from nought */
  no?: number;
  /** the week's boss, on one of its recordings */
  topic?: ColdTopic | null;
  /** it is the best there has been */
  best?: boolean;
  /** it is a boss they beat (lib/boss-fight.ts) */
  beaten?: boolean;
  /** their fillers against their first week's (lib/dimension-rows.ts) */
  trend?: string | null;
  /** how much of a jump is the new way pauses are scored (#491) */
  rulesNote?: string | null;
  /** where this is being read, for a report about it */
  where?: string;
  /** it is pulled up over its own score: what made that comes first, and it is not said again */
  over?: boolean;
  /** a word saved from it says where it went, and may link there */
  doorToWords?: boolean;
  again?: ReactNode;
  /** what the round it opened came to, where it opened one (components/hostile/StoredVerdict.tsx) */
  verdict?: ReactNode;
  /** what the camera saw */
  camera?: ReactNode;
  under?: ReactNode;
}) {
  const { metrics, coach, tier1, anchors, accuracy } = result;
  const seconds = metrics.durationS;
  const scored = result.scorable !== false;
  /* Words that sound like somebody thinking of harming themselves raise the support line over the page, once a showing (#562), and nothing written about them, which quotes them, is on it. Nor is anything it won, or anything asked for: it is theirs to hear, to read and to delete. */
  const heavy = useMemo(() => needsSupport(result.transcript), [result.transcript]);
  const [support, setSupport] = useState(true);
  const sound = useTakeSound(take, seconds);
  /* after words like those its ums are not marked on it: nobody counts them back */
  const groove = useMemo(() => { const g = cut ?? grooveFor({ id: result.repId ?? "now", created_at: "", lesson_id: "", duration_s: seconds, fillers: metrics.fillers, pauses: metrics.pauses }); return heavy ? { ...g, nicks: [] } : g; }, [cut, result, metrics, seconds, heavy]);

  /* what was started twice: marked in their words, and quoted in its row */
  const restarts = useMemo(() => (heavy ? [] : restartsSaid(result.words, result.transcript, result.restartRules)), [result, heavy]);
  const words = useMemo(() => (heavy ? [] : spoken(said({ transcript: result.transcript, words: result.words, fillers: metrics.fillers, pauses: metrics.pauses }), { pair: scored ? coach?.supply : null, clips: umClips(metrics.fillers, result.words, seconds), restarts })), [result, metrics, coach, scored, heavy, seconds, restarts]);
  /* one that kept no times has words to read, and the record to play them from */
  const plays = take.playable && words.some((w) => w.kind === "word" && w.at !== null);
  /* over the first three that somebody opens, and then they know */
  const which = result.repId ?? "now", tells = plays;
  const [how] = useState(() => saysHow(which));
  useEffect(() => { if (how && tells) saidHow(which); }, [how, tells, which]);
  const rows = useMemo((): Folds[] => {
    if (!scored) return [];
    const all = foldedRows({ metrics, tier1, scored: !heavy, trend: heavy ? null : trend, again: restarts.map((r) => r.said), coach: heavy ? null : coach?.dimensions, anchors, rules: heavy ? null : rulesNote, score: heavy ? null : result.ethosIndex }).map(measured(result.ethosIndex));
    if (heavy || !accuracy || !topic) return all;
    const fight = fightOf({ checked: accuracy, truth: topic.told, words: result.words });
    const { points, other } = listedPoints(fight, accuracy.claims);
    return [{ key: "points", name: "Points", count: `${fight.covered} of ${fight.of}`, band: bandOf(accuracy.score), inside: <><b>{accuracy.score} out of 100</b><BossPoints points={points} other={other} /></> }, ...all];
  }, [scored, heavy, metrics, tier1, trend, coach, anchors, rulesNote, accuracy, topic, result, restarts]);
  const judged = !heavy && scored && (!!coach || (!!accuracy && !!topic));

  const hint = how && tells ? <p className="take-hint" data-said-how="">Press any word to hear it.</p> : null;
  const record = <TakeRecord take={take} link={link} sound={sound} groove={groove} seconds={seconds} no={no} />;
  const theirs = (
    <section key="said" className="take-said" data-said="">
      {over ? <div className="take-top"><div className="min-w-0"><h3 className="text-lead">What you said</h3>{hint}</div>{record}</div> : null}
      {words.some((w) => w.kind !== "text") ? <>{over ? null : hint}<Words words={words} take={take} sound={sound} seconds={seconds} repId={result.repId ?? null} doorToWords={doorToWords} /></>
        : <p className={result.transcript ? "words" : "tip"} data-plain="">{curly(result.transcript) || "Nothing was picked up."}</p>}
    </section>
  );
  const made = rows.length ? (
    <section key="made" className="take-rows" data-skills="">
      <FoldRows rows={rows} />
      {judged ? <p className="take-whose">AI-generated feedback. <AiReport where={where} id={result.repId} /></p> : null}
    </section>
  ) : null;

  return (
    <>
      {support && heavy ? <SupportSheet onClose={() => setSupport(false)} /> : null}
      {over ? null : <Came result={result} topic={topic} best={best} beaten={beaten} plain={heavy} again={again} record={record} />}
      {over ? [made, theirs] : [theirs, made]}
      {heavy ? null : verdict}
      {heavy ? null : camera}
      {under}
    </>
  );
}
