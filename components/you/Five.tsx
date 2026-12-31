"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Key } from "@/components/press/Key";
import { Line } from "@/components/press/Line";
import { Chevron } from "@/components/press/icons";
import { still } from "@/components/press/still";
import { Mini } from "@/components/record/Mini";
import { LinkRow } from "@/components/settings/Rows";
import { SheetPage } from "@/components/ui/SheetPage";
import { Skeleton } from "@/components/ui/Skeleton";
import { LESSONS } from "@/content/lessons";
import { withFrom } from "@/lib/back-from";
import type { RepRow } from "@/lib/client-data";
import { BAND_WORD, type Band } from "@/lib/dimension-rows";
import { doneIn } from "@/lib/lesson-view";
import { isWhole, skillOf, type Life } from "@/lib/life";
import { WHAT_IT_IS } from "@/lib/numbers";
import { PLACE_FROM } from "@/lib/trait-readings";
import { FIVE, JUDGED, LINE_BARS, ROW_BARS, WORTH, isCounted, placed, placesOf, practiseHref, practiseLabel, skillHue, skillLine, skillName, skillRows, type SkillKey, type SkillLine, type SkillRow } from "@/lib/trait-sheet";
import type { You } from "./useYou";

/** The door to the four the coach judges, for somebody who can have them and does not: all four by name, in one row. */
const FOUR = JUDGED.map((k, i) => (i ? skillName(k).toLowerCase() : skillName(k))).join(", ");
/* A skill's line is in the skill's colour: on a pane the one that pane says (app/look/you.css `--on-tint`), and anywhere else the dot's. The four that Premium shows have no colour on the record, so they are ink. Grey is what cannot be had. */
const toneOf = (hue: SkillRow["hue"]) => (hue ? `var(--on-tint, var(--dot-${hue}))` : "var(--ink)");
/** As many bars as a pane has room for: the same line in so many steps, the first and the last of them kept. */
const PANE_BARS = 7;
const few = (bars: readonly number[]): readonly number[] => (bars.length <= PANE_BARS ? bars : Array.from({ length: PANE_BARS }, (_, i) => bars[Math.round((i * (bars.length - 1)) / (PANE_BARS - 1))]));

/** How it went, in one of three words, the same as on the recording itself. The one to do something about is the one that stands out, and no colour says that anybody did well: the line beside it does. */
const Went = ({ band }: { band: Band | null }) => <span className="went" data-band={band ?? undefined}>{band ? BAND_WORD[band] : null}</span>;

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
 * each in its own colour: its line, the number its last recording had, and its name under
 * it. Up is good on every line, whatever is counted (lib/trait-sheet.ts `barsOf`), so nobody
 * has to know which way is better to see how it is going; what the number is, and which way
 * is better, is one press away in a sentence, and is what a screen reader is told. The one
 * to work on has a ring of ink round it. Under them is the way to all fifteen lessons, which
 * is always here.
 *
 * A line is a bar for each recording in the skill's colour and a dot for the ones still to
 * come, and past seven of them the whole way from the first, in as many steps. It stands up
 * out of its dots the first time they look, and is there after that.
 *
 * Before there is anything to say of them they are their names and their dots. Premium has
 * the coach's four under the lessons, as rows: a skill, what it is in plain words, its line and
 * how the last one went. Where it is for sale and they do not have it, one row names all four,
 * and where it is not nothing is said of them.
 */
export function Five({ you, onSale, onOpen, onLessons, onPremium }: { you: You; onSale: boolean; onOpen: (key: SkillKey) => void; onLessons: () => void; onPremium: () => void }) {
  const { rows, dayOne, premium, ways, life } = you;
  /* not before the first of them are here: a line that changed its shape would be two answers */
  const up = useStood(rows !== null && ways !== null);
  const none = life?.recordings === 0;
  return (
    <section aria-labelledby="your-five" className="mt-8" data-look={none ? "you-none" : "you-five"}>
      <h2 id="your-five" className="section-head">Your skills</h2>
      <div className="bento you-skills" aria-busy={rows || none || you.missing ? undefined : true}>
        {rows && !none ? skillRows(FIVE, rows, dayOne, ways === "failed" ? null : ways).map((r) => <Pane key={r.key} row={r} up={up} onOpen={onOpen} />) : FIVE.map((key) => <PaneToCome key={key} skill={key} coming={!none} />)}
      </div>
      <div className="mt-2">
        <Lessons life={life} onOpen={onLessons} />
        {rows && !none && premium === true ? skillRows(JUDGED, rows, dayOne, ways === "failed" ? null : ways).map((r) => <Row key={r.key} row={r} up={up} onOpen={onOpen} />) : null}
        {rows && !none && premium === false && onSale ? (
          <button type="button" className="go-row" aria-haspopup="dialog" data-look="you-four" onClick={onPremium}>
            <span className="min-w-0 flex-1">Four more skills<small className="text-balance">{FOUR}</small></span>
            <span className="skill-paid">Premium</span>
            <Chevron className="flex-none" />
          </button>
        ) : null}
      </div>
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

const Bars = ({ bars, up, hue, slots = ROW_BARS, height = 26, dot = "clamp(2px, 4cqw, 5px)" }: { bars: readonly number[]; up: boolean; hue: SkillRow["hue"]; slots?: number; height?: number; dot?: string }) => <span className="skill-bars"><Line stands bars={bars} to={up ? bars.length : 0} slots={slots} height={height} dot={dot} tone={toneOf(hue)} /></span>;
/** a pane's: seven of them, as thick as there is room for */
const PANE_LINE = { slots: PANE_BARS, height: 30, dot: "clamp(3px, 9cqw, 5px)" } as const;

/** One of the five, held: its line, its number, and its name under them. What a screen reader is told is the sentence its sheet opens with, which says what the number is and which way is better, and how the last one went. */
function Pane({ row, up, onOpen }: { row: SkillRow; up: boolean; onOpen: (key: SkillKey) => void }) {
  return (
    <button type="button" className="you-skill" data-press="row" aria-haspopup="dialog" data-skill={row.key} data-work={row.band === "work" ? "" : undefined} onClick={() => onOpen(row.key)} aria-label={`${row.name}. ${row.says ?? `${WHAT_IT_IS[row.key]}.`}${row.band ? ` ${BAND_WORD[row.band]}` : ""}`}>
      <span className="pane" data-hue={row.hue ?? undefined}>
        <Bars bars={few(row.bars)} up={up} hue={row.hue} {...PANE_LINE} />
        <b className="fig" data-size="s">{row.value ?? "\u00a0"}</b>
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
    </span>
    <span className="cap">{skillName(skill)}<span className="sr-only">. {WHAT_IT_IS[skill]}</span></span>
  </div>
);

/** One of the coach's four, as a row: its name, its line and how that went on one line, and under all three what it is. */
const Said = ({ skill, bars, went }: { skill: SkillKey; bars: ReactNode; went: ReactNode }) => <span className="skill-words"><span>{skillName(skill)}</span>{bars}{went}<small>{WHAT_IT_IS[skill]}</small></span>;

function Row({ row, up, onOpen }: { row: SkillRow; up: boolean; onOpen: (key: SkillKey) => void }) {
  return (
    <button type="button" className="go-row" aria-haspopup="dialog" data-skill={row.key} onClick={() => onOpen(row.key)} aria-label={`${row.name}. ${WHAT_IT_IS[row.key]}${row.band ? `. ${BAND_WORD[row.band]}` : ""}`}>
      <Said skill={row.key} bars={<Bars bars={row.bars} up={up} hue={row.hue} />} went={<Went band={row.band} />} />
      <Chevron className="flex-none" />
    </button>
  );
}

/**
 * One skill: its number, in a sentence that says which way is better, how the last one went,
 * and what it was on day one where it has got better since. Then its line, which is its row's,
 * as wide as the sheet: a bar a recording, and taller is better. Under that where the number
 * puts them, where that is good news, what it is worth, the way to hear it, and the way to
 * practise it. The same in all of them, in the same order.
 */
export function SkillSheet({ skill, you, onClose }: { skill: SkillKey; you: You; onClose: () => void }) {
  const router = useRouter();
  const [going, setGoing] = useState(false);
  const rows: RepRow[] = you.rows ?? [];
  const [row] = skillRows([skill], rows, you.dayOne);
  const line = you.ways === null ? null : skillLine(skill, rows, you.dayOne, you.ways === "failed" ? null : you.ways);
  const where = placed(skill, rows);
  const href = you.life && you.spine ? practiseHref(skill, you.life, you.spine, you.pool) : null;
  return (
    <SheetPage
      id={skill}
      look="skill-sheet"
      label={row.name}
      title={row.name}
      onClose={onClose}
      foot={href ? <Key busy={going} onClick={() => { setGoing(true); router.push(href); }}>{practiseLabel(skill)}</Key> : undefined}
    >
      <p className="text-lead text-balance">{row.says ?? `${WHAT_IT_IS[skill]}.`}</p>
      {row.band || row.better ? <p className="skill-went">{row.band ? <Went band={row.band} /> : null}{row.better ? <span data-good="">{row.better}</span> : null}</p> : null}
      {line || (you.ways === null && rows.length > 1) ? <Climbed row={row} line={line} /> : null}
      {where ? <div className="mt-6"><p className="text-row text-balance">{where}</p><p className="text-caption text-ink-2">{PLACE_FROM}</p></div> : null}
      <p className={`${where ? "mt-4" : "mt-6"} text-body text-pretty`}>{WORTH[skill]}</p>
      {/* the same thing said both ways (app/practice/[trait]) */}
      {isCounted(skill) ? <div className="mt-2"><LinkRow href={withFrom(`/practice/${skill}`, "you")} label="Hear the difference" look="skill-door" /></div> : null}
    </SheetPage>
  );
}

/** Until the sheet has all but come to rest, and then as long as this for each recording, never so quick that it is missed or so slow that it is waited for. */
const WAIT_MS = 300;
const lasts = (n: number) => Math.min(720, Math.max(280, n * 18));
/** how tall a line that goes all the way up is, in all the width of the sheet */
const TALL = 124;

/** The line of how they got there. It stands up out of its dots, a bar after a bar, as the Log's does. `line` is null while the first of them are being read, and its dots are here before it is. */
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
  return (
    <div className="mt-6">
      <Line stands bars={line?.bars.map((b) => b / tall) ?? []} to={line ? to : 0} height={Math.round(TALL * tall)} slots={places} dot={places < LINE_BARS ? "min(8px, 2.2vw)" : "min(5px, 1.2vw)"} tone={toneOf(row.hue)} label={line ? `${line.whole ? "Every recording" : `Your last ${n}`}, from ${line.first} to ${line.last}. Taller is better` : undefined} />
      <p className="skill-ends" aria-hidden="true" style={{ "--last": n - 1, "--slots": places - 1 } as CSSProperties}>{line ? line.when.map((w, i) => <span key={i}>{w}</span>) : "\u00a0"}</p>
    </div>
  );
}
