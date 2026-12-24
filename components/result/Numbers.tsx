"use client";

/**
 * Every number, flat, down one left edge: what was counted and what it is worth
 * knowing, what the coach made of it, the recording to play and the words to
 * press. The sheet behind the score is made of these, and so is a recording
 * opened from the Log: they are the same thing to read, so they are the same
 * parts.
 */

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { AiReport } from "@/components/AiReport";
import { art } from "@/components/press/art";
import type { TakeAudio } from "@/components/TakeAudio";
import type { CoachOutput } from "@/lib/coach";
import { dimensionRows, isTraitKey, rowsHeadline, type Band } from "@/lib/dimension-rows";
import type { Tier1Scores, Tier2Anchors } from "@/lib/index-score";
import { skillOf } from "@/lib/life";
import type { RepMetrics, Word } from "@/lib/metrics";
import { coachRows, skillRows, slipsLine, type NumberRow } from "@/lib/numbers";
import type { RewardMoment } from "@/lib/rewards";
import { said, saidKey } from "@/lib/said";
import { saidHow, saysHow } from "@/lib/said-told";
import { needsSupport } from "@/lib/support-line";
import { curly } from "@/lib/typeset";
import { INK } from "./ink";
import { Words } from "./Words";

/** Words from the engine are written with a keyboard's quotes, and drawn with real ones. */
const set = (x: ReactNode) => (typeof x === "string" ? curly(x) : x);
/** How a row went. Strong is earned, and the only one with a colour. */
const WENT: Record<Band, string> = { strong: "var(--good-ink)", okay: "var(--ink-2)", work: "var(--ink)" };

/** The word for how it went and, where the figure over it is a count, the score that count comes to. The first of a list says what that is out of; aloud, they all do. */
export function Went({ went, value, first = false }: { went: NonNullable<NumberRow["went"]>; value: string; first?: boolean }) {
  const says = value !== String(went.score) ? <>{went.word}, {went.score}{first ? " of 100" : <span className="sr-only"> of 100</span>}</> : first ? `of 100, ${went.word.toLowerCase()}` : <>{went.word}<span className="sr-only">, out of 100</span></>;
  return <small data-band-word="" style={{ color: WENT[went.band] }}>{says}</small>;
}

export function Row({ name, why, how, value, ink = "ink", went = null, trait, first }: Omit<Partial<NumberRow>, "why" | "key"> & { name: string; why?: ReactNode; trait?: string; first?: boolean }) {
  return (
    <div className="num-row" data-band={went?.band} data-row={trait}>
      <div className="min-w-0 flex-1">
        <b data-row-name="">{set(name)}</b>
        {why ? <p>{set(why)}</p> : null}
        {how ? <p className="how">{set(how)}</p> : null}
      </div>
      {value === undefined ? null : (
        <p className="num" style={{ "--num": INK[ink] } as CSSProperties}>
          <b>{value}</b>
          {went ? <Went went={went} value={value} first={first} /> : null}
        </p>
      )}
    </div>
  );
}

export const Head = ({ children, count }: { children: ReactNode; count?: string }) => <h2 className="section-head">{children}{count ? <span className="section-head-count">{count}</span> : null}</h2>;

/** The five that are counted, and what the best and the worst of them were. */
export function Skills({ metrics, tier1, coach, scored, trend = null, note = null, head = null }: { /** its name, where it stands on a page and not under a sheet's */ head?: string | null; metrics: RepMetrics; tier1: Tier1Scores; coach: CoachOutput | null; /** too short to score: the counts, and nothing claimed about them */ scored: boolean; trend?: string | null; /** why there is no Ethos number, where there is none */ note?: string | null }) {
  /* named as the rows under it are */
  const all = dimensionRows(tier1, coach?.dimensions ?? null).map((r) => (isTraitKey(r.key) ? { ...r, name: skillOf(r.key).name } : r));
  return (
    <section data-skills="">
      {head ? <Head>{head}</Head> : null}
      {scored ? <p className="tip" data-dimension-headline="" style={{ marginTop: head ? 4 : 0, textWrap: "pretty" }}>{rowsHeadline(all)}</p> : null}
      {note ? <p className="tip" data-no-index="" style={{ marginTop: 6 }}>{curly(note)}</p> : null}
      <div style={{ marginTop: scored || note ? 8 : 0 }}>{skillRows({ metrics, tier1, scored, trend }).map(({ key, ...r }, i) => <Row key={key} {...r} trait={key} first={!i} />)}</div>
      {scored ? <p className="num-note">{slipsLine(metrics.durationS)}</p> : null}
    </section>
  );
}

/** What the coach made of it. Everything here was written by a model, so it says so once, at the top, with the way to say it is wrong. */
export function CoachRead({ coach, tier1, anchors, metrics, id, where, own = null, door = null }: {
  coach: CoachOutput;
  tier1: Tier1Scores;
  anchors: Tier2Anchors;
  metrics: RepMetrics;
  id?: string | null;
  where: string;
  /** its one line about it, and what to do next (lib/coach-line.ts splitTomorrow): on a page to read. On the way through a recording he says his own, from what was counted (lib/heard.ts). */
  own?: { read: string; tomorrow: string | null } | null;
  /** where the pair is kept */
  door?: ReactNode;
}) {
  return (
    <section data-coach="">
      <Head>How it came across</Head>
      <p className="num-note" style={{ marginTop: 2 }}>AI-generated feedback. <AiReport where={where} id={id} /></p>
      {own?.read ? <p data-coach-own="" style={{ marginTop: 10, font: "400 18px/26px var(--font-lexend)", textWrap: "pretty" }}>{curly(own.read)}</p> : null}
      {coach.strength ? <div style={{ marginTop: 14 }}><b className="num-name">What went well</b><p className="num-why" data-coach-strength="">{curly(coach.strength)}</p></div> : null}
      {own?.tomorrow ? <div style={{ marginTop: 14 }}><b className="num-name">What to try next</b><p className="num-why">{curly(own.tomorrow)}</p></div> : null}
      {coach.supply ? (
        <div style={{ marginTop: 14 }} data-better="">
          <b className="num-name">Say this instead</b>
          <p style={{ marginTop: 2, font: "700 20px/27px var(--font-lexend)", letterSpacing: "-0.008em" }}><span className="sr-only">Say </span>“{curly(coach.supply.upgrade)}”</p>
          <p className="num-why"><span className="sr-only">instead of</span><span aria-hidden="true">Not</span> “{curly(coach.supply.original)}”{coach.supply.note ? `. ${curly(coach.supply.note)}` : ""}</p>
          {door}
        </div>
      ) : null}
      <div style={{ marginTop: 10 }}>{coachRows({ dimensions: coach.dimensions, tier1, anchors, metrics }).map(({ key, ...r }, i) => <Row key={key} {...r} first={!i} />)}</div>
    </section>
  );
}

/**
 * All of what they said, with every filler and every pause where it was. Words the support
 * line came up for (lib/support-line.ts) are theirs to read and no more than that: nothing in
 * them is marked, and no better way to put them is offered or asked for.
 */
export function Said({ transcript, words, metrics, take, repId = null, doorToWords = true }: { transcript: string; words?: Word[] | null; metrics: RepMetrics; take: TakeAudio | null; repId?: string | null; doorToWords?: boolean }) {
  const pieces = said({ transcript, words, fillers: metrics.fillers, pauses: metrics.pauses });
  const n = metrics.substance?.wordCount;
  const any = pieces.some((p) => p.kind === "word");
  const plain = needsSupport(transcript);
  /* on the first three they open (lib/said-told.ts) */
  const id = repId ?? transcript;
  const [how] = useState(() => saysHow(id));
  const tells = how && any && !plain;
  useEffect(() => { if (tells) saidHow(id); }, [tells, id]);
  return (
    <section id="said" data-said="">
      <Head count={any && typeof n === "number" ? `${n} word${n === 1 ? "" : "s"}` : undefined}>What you said</Head>
      {plain ? <p className="words" data-plain="" style={{ marginTop: 6 }}>{curly(transcript)}</p> : any ? (
        <>
          {tells ? <p className="num-note" style={{ margin: "2px 0 10px" }} data-said-how="">{saidKey(pieces, !!take?.playable)}</p> : <div style={{ height: 6 }} />}
          <Words pieces={pieces} take={take} repId={repId} doorToWords={doorToWords} />
        </>
      ) : <p className="tip" style={{ marginTop: 6 }}>{transcript || "Nothing was picked up."}</p>}
    </section>
  );
}

/** The bests it broke: what each is, and what it was. */
export function Records({ bests }: { bests: readonly RewardMoment[] }) {
  return (
    <section data-records="">
      <Head>{bests.length === 1 ? "A record" : "Records"}</Head>
      {bests.map((b, i) => (
        <div key={i} className="num-row">
          <span aria-hidden="true" style={{ width: 34, height: 34, flex: "none" }}>{art.star}</span>
          <div className="min-w-0 flex-1"><b>{b.headline}</b><p>{b.detail}</p></div>
        </div>
      ))}
    </section>
  );
}
