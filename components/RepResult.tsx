"use client";

/**
 * A recording as a page to read: one from the Log (app/rep/[id]) and an upload.
 * What it came to, then the recording to play, the words to press, and every
 * number. The screens somebody walks after recording are components/result; the
 * parts are the same ones (components/result/Numbers.tsx).
 */

import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { AccuracyCard } from "@/components/AccuracyCard";
import { art } from "@/components/press/art";
import { CoachRead, Said, Skills } from "@/components/result/Numbers";
import { SupportSheet } from "@/components/SupportSheet";
import type { TakeAudio } from "@/components/TakeAudio";
import type { AccuracyResult } from "@/lib/accuracy";
import type { CoachOutput } from "@/lib/coach";
import { scoreLine, splitTomorrow } from "@/lib/coach-line";
import type { ColdTopic } from "@/lib/cold-topics";
import { KEPT_LINE } from "@/lib/glance";
import type { Tier1Scores, Tier2Anchors } from "@/lib/index-score";
import type { RepMetrics, Word } from "@/lib/metrics";
import { scoreView } from "@/lib/score-view";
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
  /** A stored one past that day's scored recordings (#514): its line says so (#542). */
  capped?: boolean;
  /** A stored one: when it was made, "today" or "that day". */
  day?: string;
}

/**
 * What it came to, standing still: the same words as the screen it arrived on (lib/score-view.ts).
 * While its words are on their way (`waits`) it is drawn from what the phone has kept: the number
 * and the groove are there, and what may yet be taken back by what was said keeps its place and
 * says nothing.
 */
export function Came({ result, topic, best, beaten, more, beside, plain, waits = false }: { result: ResultView; topic: ColdTopic | null; best: boolean; beaten: boolean; more: string | null; beside: ReactNode; plain: boolean; waits?: boolean }) {
  const view = scoreView({ metrics: result.metrics, scorable: result.scorable !== false, index: result.ethosIndex, last: result.previousIndex, best: best ? { past: null } : null, boss: topic ? { last: undefined, covered: result.accuracy?.covered.length ?? null, of: topic.truth.length, beaten } : null, trait: "fillers", capped: result.capped ? "then" : false, rules: more, plain, kept: plain ? KEPT_LINE : null, day: result.day });
  const { big } = view;
  return (
    <div className="flex items-start" style={{ gap: 16, justifyContent: "space-between", marginTop: 18 }} data-came="">
      <div className="min-w-0 flex-1">
        {view.stars ? <div className="stars" role="img" aria-label={`${view.stars} of 3 stars`} style={{ "--star": "34px", visibility: waits ? "hidden" : undefined } as CSSProperties}>{view.goals.map((g, i) => <span key={g} style={{ width: 34 }}>{i < view.stars ? art.star : art.slot}</span>)}</div> : null}
        {big.kind === "none" ? <p className="text-title" style={{ marginTop: 10 }}>{big.title}</p> : (
          <p className="huge" style={{ "--big": String(big.value).length > 3 ? "min(72px, 19vw)" : "min(92px, 26vw)", marginTop: view.stars ? 10 : 0, color: big.kind === "words" ? "var(--ink)" : "var(--go)" } as CSSProperties}>{big.value}</p>
        )}
        {view.won ? <p className="score-under won" style={waits ? { visibility: "hidden" } : undefined}>{view.under}</p> : <p className="tip" style={{ visibility: waits && (best || topic) ? "hidden" : undefined, marginTop: 4, fontSize: 17, lineHeight: "24px", textWrap: "balance", ...(view.up ? { fontWeight: 700, color: "var(--good-ink)" } : null) }}>{curly(view.under)}</p>}
        {view.more ? <p className="score-more" data-rules-note="">{curly(view.more)}</p> : null}
      </div>
      {beside}
    </div>
  );
}

export function RepResult({ result, topic = null, best = false, beaten = false, player, take = null, sayDoor = null, beside = null, rulesNote = null, camera = null, verdict = null }: {
  result: ResultView;
  /** the week's boss, on one of its recordings */
  topic?: ColdTopic | null;
  /** it is the best there has been */
  best?: boolean;
  /** it is a boss they beat (lib/boss-fight.ts) */
  beaten?: boolean;
  /** hear it back (components/AudioScrubber.tsx), where there is something to hear */
  player?: ReactNode;
  take?: TakeAudio | null;
  /** where the coach's pair is kept */
  sayDoor?: ReactNode;
  /** at the right of the score: the groove it is */
  beside?: ReactNode;
  /** how much of a jump is the new way pauses are scored (#491) */
  rulesNote?: string | null;
  /** what the camera saw */
  camera?: ReactNode;
  /** what the round it opened came to, where it opened one (components/hostile/StoredVerdict.tsx) */
  verdict?: ReactNode;
}) {
  const { metrics, coach, tier1, anchors } = result;
  const scored = result.scorable !== false;
  /* The coach's one line about it, and what to do next, which it writes in one run. */
  const own = scored && coach ? splitTomorrow(scoreLine(coach, metrics)) : null;
  /* Words that sound like somebody thinking of harming themselves raise the support line over the page, once a showing (#562), and nothing written about them, which quotes them, is on it. Nor is anything it won, or anything asked for: it is theirs to hear, to read and to delete. */
  const heavy = useMemo(() => needsSupport(result.transcript), [result.transcript]);
  const [support, setSupport] = useState(true);
  return (
    <>
      {support && heavy ? <SupportSheet onClose={() => setSupport(false)} /> : null}
      <Came result={result} topic={topic} best={best} beaten={beaten} more={rulesNote} beside={beside} plain={heavy} />
      <div className="num-parts" style={{ marginTop: 28 }}>
        {result.accuracy && !heavy ? <AccuracyCard accuracy={result.accuracy} topic={topic} id={result.repId} /> : null}
        {heavy ? null : verdict}
        {player}
        <Said transcript={result.transcript} words={result.words} metrics={metrics} take={take} repId={result.repId ?? null} />
        {/* what was counted, and nothing claimed about it */}
        {scored ? <Skills head="Every number" metrics={metrics} tier1={tier1} coach={coach} scored={!heavy} /> : null}
        {scored && coach && !heavy ? <CoachRead coach={coach} tier1={tier1} anchors={anchors} metrics={metrics} id={result.repId} where="Results, How it came across" own={own} door={sayDoor} /> : null}
        {heavy ? null : camera}
      </div>
    </>
  );
}
