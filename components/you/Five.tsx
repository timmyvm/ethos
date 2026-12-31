"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties } from "react";
import { Coming } from "@/components/press/Coming";
import { Key } from "@/components/press/Key";
import { Line } from "@/components/press/Line";
import { SoFar } from "@/components/press/SoFar";
import { Chevron } from "@/components/press/icons";
import { useSecondTap } from "@/components/press/second-tap";
import { still } from "@/components/press/still";
import { Mini } from "@/components/record/Mini";
import { LinkRow } from "@/components/settings/Rows";
import { SheetPage } from "@/components/ui/SheetPage";
import { Skeleton } from "@/components/ui/Skeleton";
import { LESSONS } from "@/content/lessons";
import { resting } from "@/lib/account-gate";
import { withFrom } from "@/lib/back-from";
import type { RepRow } from "@/lib/client-data";
import { BAND_WORD } from "@/lib/dimension-rows";
import { doneIn } from "@/lib/lesson-view";
import { isWhole, skillOf, type Life } from "@/lib/life";
import { WHAT_IT_IS } from "@/lib/numbers";
import { PLACE_FROM } from "@/lib/trait-readings";
import { FIVE, JUDGED, LINE_BARS, ROW_BARS, WORTH, isCounted, placed, placesOf, practiseHref, practiseLabel, skillHue, skillLine, skillName, skillRows, tallerIs, unitOf, type SkillKey, type SkillLine, type SkillRow } from "@/lib/trait-sheet";
import { saidPlaces, sayToday, sayValue, skillHeld, toWorkOn } from "@/lib/you";
import { Phrases } from "./pictures";
import type { You } from "./useYou";

/** The door to the four the coach judges, for somebody who can have them and does not: all four by name, in one row. */
const FOUR = JUDGED.map((k, i) => (i ? skillName(k).toLowerCase() : skillName(k))).join(", ");
/* A skill's line is in the skill's colour: on a pane the one that pane says (app/look/you.css `--on-tint`), and anywhere else the dot's. The four that Premium shows have no colour on the record, so they are ink, on a pane of the booth's ink. Grey is what cannot be had. */
const toneOf = (hue: SkillRow["hue"]) => (hue ? `var(--on-tint, var(--dot-${hue}))` : "var(--ink)");
/** As many bars as a pane has room for: the same line in so many steps, the first and the last of them kept. */
const PANE_BARS = 7;
const few = (bars: readonly number[]): readonly number[] => (bars.length <= PANE_BARS ? bars : Array.from({ length: PANE_BARS }, (_, i) => bars[Math.round((i * (bars.length - 1)) / (PANE_BARS - 1))]));

/** What a skill is, as a sentence: one that is a question has its own mark, and takes no stop after it. */
const stopped = (what: string) => (/[.!?]$/.test(what) ? what : `${what}.`);

/** Theirs have stood up once this visit, and are up from then on. */
let stood = false;
function useStood(ready: boolean): boolean {
  const [up, setUp] = useState(() => stood || still());
  useEffect(() => {
    if (!ready || up) return;
    const frame = requestAnimationFrame(() => { stood = true; setUp(true); });
    return () => cancelAnimationFrame(frame);
  }, [ready, up]);
  return up;
}

/**
 * What am I better at, and where is it taught. The five skills are five panes side by side,
 * each in its own colour: its line, the number its last recording had with its unit under it,
 * and its name under the pane. The line agrees with its number (lib/trait-sheet.ts `barsOf`): of
 * ums and restarts a bar is how many there were, so there is less and less of the colour as there
 * are fewer, and of the rest taller is better. Which way is better is one press away in words, and
 * is what a screen reader is told. The ones to work on have a ring of ink round them, and the head
 * says how many there are, in words: a ring by itself is what is chosen everywhere else in the app.
 *
 * Under them are two rows of one make: the way to all fifteen lessons, which is always here,
 * and Say it better, with the one fact it has today.
 *
 * A line is a bar for each recording in the skill's colour and a dot for the ones still to
 * come, and past seven of them the whole way from the first, in as many steps. It stands up
 * out of its dots the first time they look, and is there after that.
 *
 * Before there is anything to say of them they are their names and their dots. Premium has
 * the coach's four under the two rows, as four panes in the booth's ink: they have no colour
 * on the record, and each is out of 100. Where it is for sale and they do not have it, one
 * row names all four, and where it is not nothing is said of them.
 */
export function Five({ you, onSale, onOpen, onLessons, onPremium }: { you: You; onSale: boolean; onOpen: (key: SkillKey) => void; onLessons: () => void; onPremium: () => void }) {
  const { rows, dayOne, premium, ways, life } = you;
  /* not before the first of them are here: a line that changed its shape would be two answers */
  const up = useStood(rows !== null && ways !== null);
  const none = life?.recordings === 0;
  const lines = ways === "failed" ? null : ways;
  const five = rows && !none ? skillRows(FIVE, rows, dayOne, lines) : null;
  const four = rows && !none && premium === true ? skillRows(JUDGED, rows, dayOne, lines) : null;
  const work = five ? toWorkOn([...five, ...(four ?? [])].filter((r) => r.band === "work").length) : null;
  return (
    <section aria-labelledby="your-five" className="mt-8" data-look={none ? "you-none" : "you-five"}>
      <div className="you-head"><h2 id="your-five" className="section-head">Your skills</h2>{work ? <span data-look="you-work">{work}</span> : null}</div>
      <div className="bento you-skills" aria-busy={rows || none || you.missing ? undefined : true}>
        {five ? five.map((r) => <Pane key={r.key} row={r} up={up} onOpen={onOpen} />) : FIVE.map((key) => <PaneToCome key={key} skill={key} coming={!none} />)}
      </div>
      <div className="mt-2">
        <Lessons life={life} onOpen={onLessons} />
        <Say saying={you.saying} />
        {rows && !none && premium === false && onSale ? (
          <button type="button" className="go-row" aria-haspopup="dialog" data-look="you-four" onClick={onPremium}>
            <span className="min-w-0 flex-1">Four more skills<small className="text-balance">{FOUR}</small></span>
            <span className="skill-paid">Premium</span>
            <Chevron className="flex-none" />
          </button>
        ) : null}
      </div>
      {four ? <div className="bento you-skills" data-look="you-judged">{four.map((r) => <Pane key={r.key} row={r} up={up} onOpen={onOpen} />)}</div> : null}
    </section>
  );
}

/** All fifteen lessons, behind one row that is always in the same place, under the five: it was one row on Today, on some days. Its picture is the lesson they are on, as it is in the sheet it opens (components/lessons/LessonsSheet.tsx), or a gold record for as long as all fifteen are done, and at its end is how many are. */
function Lessons({ life, onOpen }: { /** null is not read yet, and then there is nothing to open */ life: Life | null; onOpen: () => void }) {
  const next = life?.next.lesson, whole = !!life && isWhole(life);
  const done = life ? LESSONS.filter((l) => doneIn(life, l).length === l.practices.length).length : 0;
  return (
    <button type="button" className="go-row you-lessons" aria-haspopup="dialog" data-look="you-lessons" aria-disabled={life ? undefined : true} data-no={life ? undefined : ""} onClick={onOpen}>
      <span className="you-lessons-disc" aria-hidden="true" style={next ? ({ "--cut": whole ? "var(--gold)" : `var(--dot-${skillOf(next.trait).hue})` } as CSSProperties) : undefined}><Mini size={44} rings={3} next={!!next && !whole} lit={(n) => whole || (!!next && life!.practices[next.id].includes(n + 1))} /></span>
      <span className="min-w-0 flex-1" data-why={life ? undefined : ""}>Lessons</span>
      <span className="aside">{life ? (done ? `${done} of ${LESSONS.length}` : LESSONS.length) : <Skeleton type="" lines={[48]} />}</span>
      <Chevron className="flex-none" />
    </button>
  );
}

/** Say it better, the second row under the five and of the lessons' own make: its picture, its name, and at its end the one fact it has: how many there are to say out loud today ("3 today", and a screen reader is told all of it), or else how many are on it. Its picture is the phrases as the line, a bar for each they say now (./pictures.tsx). What has not been read, or did not come, is dots where the fact will be. */
function Say({ saying }: { saying: You["saying"] }) {
  const second = useSecondTap();
  const is = saying === null || saying === "failed" ? null : saying;
  const today = is ? sayToday(is.saved, is.due) : 0;
  const fact = today ? <>{today}<span className="sr-only"> to say out loud</span>{"\u00a0today"}</> : is ? sayValue(is.saved) : undefined;
  return (
    <Link href="/say" className="go-row you-lessons" data-look="say-door" onClick={(e) => { if (second(e)) e.preventDefault(); }}>
      <span className="you-lessons-disc" aria-hidden="true"><Phrases bars={is ? saidPlaces(is.said, is.saved) : 0} /></span>
      <span className="min-w-0 flex-1">Say it better</span>
      {is ? (fact ? <span className="aside">{fact}</span> : null) : <span className="aside"><Skeleton type="" lines={[56]} /></span>}
      <Chevron className="flex-none" />
      <Coming />
    </Link>
  );
}

const Bars = ({ bars, up, hue, slots = ROW_BARS, height = 26, dot = "clamp(2px, 4cqw, 5px)" }: { bars: readonly number[]; up: boolean; hue: SkillRow["hue"]; slots?: number; height?: number; dot?: string }) => <span className="skill-bars"><Line stands bars={bars} to={up ? bars.length : 0} slots={slots} height={height} dot={dot} tone={toneOf(hue)} /></span>;
/** a pane's: seven of them, as thick as there is room for */
const PANE_LINE = { slots: PANE_BARS, height: 28, dot: "clamp(3px, 9cqw, 5px)" } as const;

/**
 * A skill, held: its line, its number with its unit under it (lib/you.ts `skillHeld`), and its name under the pane. One of
 * the five is in its own colour, and one of the coach's four in the booth's ink. What a screen reader is told is the sentence
 * its sheet opens with, which says what the number is and which way is better, and how the last one went; of the coach's four,
 * what it is in plain words as well, which nothing on the pane says.
 */
function Pane({ row, up, onOpen }: { row: SkillRow; up: boolean; onOpen: (key: SkillKey) => void }) {
  const held = skillHeld(row.key, row.value);
  const says = row.hue ? (row.says ?? stopped(WHAT_IT_IS[row.key])) : `${stopped(WHAT_IT_IS[row.key])}${row.says ? ` ${row.says}` : ""}`;
  return (
    <button type="button" className="you-skill" data-press="row" aria-haspopup="dialog" data-skill={row.key} data-work={row.band === "work" ? "" : undefined} onClick={() => onOpen(row.key)} aria-label={`${row.name}. ${says}${row.band ? ` ${BAND_WORD[row.band]}` : ""}`}>
      <span className={row.hue ? "pane" : "pane booth"} data-hue={row.hue ?? undefined} data-dark={row.hue ? undefined : ""}>
        <Bars bars={few(row.bars)} up={up} hue={row.hue} {...PANE_LINE} />
        <b className="fig" data-size="s" data-long={held && held.n.length > 3 ? "" : undefined}>{held?.n ?? "\u00a0"}</b>
        <span className="cap">{held?.of ?? "\u00a0"}</span>
      </span>
      <span className="cap">{row.name}</span>
    </button>
  );
}

/** One with nothing to say yet: its colour and its name are known, and its line is the dots it will stand up out of. `coming` is that there is something on its way. */
const PaneToCome = ({ skill, coming }: { skill: SkillKey; coming: boolean }) => (
  <div className="you-skill" data-skill={skill} data-still="" aria-hidden={coming || undefined}>
    <span className="pane" data-hue={skillHue(skill) ?? undefined}>
      <Bars bars={[]} up={false} hue={null} {...PANE_LINE} />
      <b className="fig" data-size="s">{coming ? <Skeleton type="" lines={[28]} /> : "\u00a0"}</b>
      <span className="cap">{"\u00a0"}</span>
    </span>
    <span className="cap">{skillName(skill)}<span className="sr-only">. {WHAT_IT_IS[skill]}</span></span>
  </div>
);

/**
 * One skill, behind its pane: its name in its own ink, and then the number the pane held, as the
 * top of the Log holds a score (components/press/SoFar.tsx). In a booth: the number and what it is a
 * number of, how far it has come since day 1 where that is the right way, and the line of every
 * one there has been, with what it was and what it is under its two ends. Under the booth how the
 * last one went and which way is better, in one line; then where the number puts them, where that
 * is good news; what it is worth; the way to hear it; and the way to practise it. The same in all
 * of them, in the same order.
 */
export function SkillSheet({ skill, you, onClose }: { skill: SkillKey; you: You; onClose: () => void }) {
  const router = useRouter();
  const [going, setGoing] = useState(false);
  const rows: RepRow[] = you.rows ?? [];
  const [row] = skillRows([skill], rows, you.dayOne);
  /* all of it is still being read; with one recording there is nothing more to read */
  const coming = you.ways === null && rows.length > 1;
  const line = coming ? null : skillLine(skill, rows, you.dayOne, you.ways === "failed" ? null : you.ways);
  const where = placed(skill, rows);
  const href = you.life && you.spine ? practiseHref(skill, you.life, you.spine, you.pool) : null;
  return (
    <SheetPage
      id={skill}
      look="skill-sheet"
      label={row.name}
      title={row.hue ? <span style={{ color: `var(--${row.hue}-ink)` }}>{row.name}</span> : row.name}
      onClose={onClose}
      foot={href ? <Key busy={going} onClick={() => { setGoing(true); router.push(href); }}>{practiseLabel(skill)}</Key> : undefined}
    >
      {row.figure === null ? <p className="text-lead text-balance">{stopped(WHAT_IT_IS[skill])}</p> : <Climbed row={row} line={line} />}
      {row.band || row.way ? <p className="skill-went">{row.band ? <b>{`${BAND_WORD[row.band]}.`}</b> : null} {row.way}</p> : null}
      {where ? <div className="mt-4"><p className="text-row text-balance">{where}</p><p className="text-caption text-ink-2">{PLACE_FROM}</p></div> : null}
      <p className={`${where ? "mt-3" : "mt-2"} text-body text-pretty`}>{WORTH[skill]}</p>
      {/* the same thing said both ways (app/practice/[trait]) */}
      {isCounted(skill) ? <div className="mt-2"><LinkRow href={withFrom(`/practice/${skill}`, "you")} label="Hear the difference" look="skill-door" /></div> : null}
    </SheetPage>
  );
}

/** Until the sheet has all but come to rest, and then as long as this for each recording, never so quick that it is missed or so slow that it is waited for. */
const WAIT_MS = 300;
const lasts = (n: number) => Math.min(720, Math.max(280, n * 18));
/** how tall a line that goes all the way up is, in all the width of the sheet */
const TALL = 112;

/** The number, and the line of how they got there. It stands up out of its dots, a bar after a bar, as the Log's does. `line` is null while the first of them are being read, and its dots are here before it is; with one recording it is that one, and the places for the rest. */
function Climbed({ row, line }: { row: SkillRow; line: SkillLine | null }) {
  const n = line?.bars.length ?? 0;
  const [to, setTo] = useState(() => (still() ? n : 0));
  useEffect(() => {
    if (!n || still()) return setTo(n);
    let from = 0;
    const step = (now: number) => {
      from ||= now;
      const at = Math.min(n, Math.max(0, Math.floor(((now - from - WAIT_MS) / lasts(n)) * n)));
      setTo(at);
      if (at < n) frame = requestAnimationFrame(step);
    };
    let frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [n]);
  const places = line?.places ?? placesOf(row.bars.length);
  /* as tall as the tallest of them, so that what is over them is as far away on every one of these sheets */
  const tall = Math.max(0.25, ...(line?.bars ?? row.bars));
  const [first, last] = line?.ends ?? [];
  return (
    <SoFar
      hue={row.hue}
      figure={row.figure}
      of={unitOf(row.key)}
      /* nothing is held up as won in the visit in which the support line came up */
      gain={resting() ? null : row.gain}
      since={row.better}
      bars={line?.bars.map((b) => b / tall) ?? null}
      to={to}
      slots={places}
      dot={places < LINE_BARS ? "min(8px, 2.2vw)" : "min(5px, 1.2vw)"}
      ends={line?.ends ?? null}
      label={first && last ? `${line!.whole ? "Every recording" : `Your last ${n}`}, from ${first.n ? `${first.n} ${first.at}` : first.at.replace(/^on /, "")} to ${last.n} ${last.at}. ${tallerIs(row.key)}` : undefined}
      style={{ "--plot": `${Math.round(TALL * tall)}px` } as CSSProperties}
    />
  );
}
