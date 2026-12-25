"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties } from "react";
import { Key } from "@/components/press/Key";
import { Line } from "@/components/press/Line";
import { Chevron } from "@/components/press/icons";
import { still } from "@/components/press/still";
import { LinkRow } from "@/components/settings/Rows";
import { SheetPage } from "@/components/ui/SheetPage";
import { Skeleton } from "@/components/ui/Skeleton";
import { withFrom } from "@/lib/back-from";
import type { RepRow } from "@/lib/client-data";
import { BAND_WORD, type Band } from "@/lib/dimension-rows";
import { MEASURES } from "@/lib/metric-labels";
import { PLACE_FROM } from "@/lib/trait-readings";
import { FIVE, JUDGED, LINE_BARS, ROW_BARS, UNIT, WORTH, isCounted, placed, practiseHref, practiseLabel, skillLine, skillName, skillRows, type SkillKey, type SkillLine, type SkillRow } from "@/lib/trait-sheet";
import type { You } from "./useYou";

/** The door to the four the coach judges, for somebody who can have them and does not: all four by name, in one row. */
const FOUR = JUDGED.map((k, i) => (i ? skillName(k).toLowerCase() : skillName(k))).join(", ");
/* The four that Premium shows have no colour on the record, so they are ink. Grey is what cannot be had. */
const toneOf = (hue: SkillRow["hue"]) => (hue ? `var(--dot-${hue})` : "var(--ink)");

/** How it went, in one of three words, the same as on the recording itself: green for the best of them, and never red. */
const Went = ({ band }: { band: Band }) => <span className="went" data-band={band}>{BAND_WORD[band]}</span>;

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
 * What am I better at. Five rows on the ground: a skill, its line, which is a bar for
 * each recording in its colour and a dot for the ones still to come, its last number,
 * and how that one went. Past twenty two of them the line is still the whole way from the
 * first, in as many steps. It stands up out of its dots the first time they look, and is
 * there after that. Each row opens on its own sheet, which says how far it has come.
 *
 * Before there is anything to say of them they are their names and their dots. Premium has
 * the coach's four under them, the same rows; where it is for sale and they do not have it,
 * one row names all four, and where it is not nothing is said of them.
 */
export function Five({ you, onSale, onOpen, onPremium }: { you: You; onSale: boolean; onOpen: (key: SkillKey) => void; onPremium: () => void }) {
  const { rows, dayOne, premium, ways, life } = you;
  /* not before the first of them are here: a line that changed its shape would be two answers */
  const up = useStood(rows !== null && ways !== null);
  const none = life?.recordings === 0;
  return (
    <section aria-labelledby="your-five" className="mt-8" data-look={none ? "you-none" : "you-five"}>
      <h2 id="your-five" className="section-head">Your skills</h2>
      <div className="mt-1.5" aria-busy={rows || none || you.missing ? undefined : true}>
        {rows && !none ? skillRows(premium === true ? [...FIVE, ...JUDGED] : FIVE, rows, dayOne, ways === "failed" ? null : ways).map((r) => <Row key={r.key} row={r} up={up} onOpen={onOpen} />) : FIVE.map((key) => <RowToCome key={key} skill={key} coming={!none} />)}
        {rows && !none && premium === false && onSale ? (
          <button type="button" className="go-row skill" aria-haspopup="dialog" data-look="you-four" onClick={onPremium}>
            <span className="min-w-0 flex-1">Four more skills<small className="text-balance">{FOUR}</small></span>
            <span className="skill-paid">Premium</span>
            <Chevron className="flex-none" />
          </button>
        ) : null}
      </div>
    </section>
  );
}

/** Under a skill's name, what its number is of. “Fillers” is a name somebody meets here first, and nobody has told them that one is an um, so that row says what is counted, on two lines in the height the others have. */
const under = (key: SkillKey, unit: string): string => (key === "fillers" || key === "pause" ? MEASURES[key].replace("a minute", "a\u00a0minute") : unit);

const Bars = ({ bars, up, hue }: { bars: readonly number[]; up: boolean; hue: SkillRow["hue"] }) => <span className="skill-bars"><Line stands bars={bars} to={up ? bars.length : 0} slots={ROW_BARS} height={36} dot="min(3.5px, 3cqw)" tone={toneOf(hue)} /></span>;

function Row({ row, up, onOpen }: { row: SkillRow; up: boolean; onOpen: (key: SkillKey) => void }) {
  return (
    <button type="button" className="go-row skill" aria-haspopup="dialog" data-skill={row.key} onClick={() => onOpen(row.key)} aria-label={`${row.name}, ${row.value === null ? "no number yet" : `${row.value} ${row.unit}`}${row.band ? `. ${BAND_WORD[row.band]}` : ""}`}>
      <span className="skill-name">{row.name}<small>{row.value === null ? "Nothing yet" : under(row.key, row.unit)}</small></span>
      <Bars bars={row.bars} up={up} hue={row.hue} />
      <span className="skill-n"><b>{row.value}</b>{row.band ? <Went band={row.band} /> : null}</span>
      <Chevron className="flex-none" />
    </button>
  );
}

/** One with no number: whose it is is known, and its line is the dots it will stand up out of. `coming` is that a number is on its way. */
const RowToCome = ({ skill, coming }: { skill: SkillKey; coming: boolean }) => (
  <div className="go-row skill" data-still="" aria-hidden={coming || undefined}>
    <span className="skill-name">{skillName(skill)}<small>{under(skill, UNIT[skill])}</small></span>
    <Bars bars={[]} up={false} hue={null} />
    {coming ? <span className="skill-n"><b><Skeleton className="ml-auto h-6 w-10" /></b></span> : null}
  </div>
);

/**
 * One skill: its number and how it went, what it was on day one, the best thing there is
 * to say of it, its line over time, what it is, the way to hear it, and the way to
 * practise it. The same in all of them, in the same order. The line is its row's, as wide
 * as the sheet: every recording, each as tall as its number.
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
      {row.value === null ? <p className="mt-2 text-lead">No number yet</p> : <Travelled row={row} line={line} where={where} coming={you.ways === null && rows.length > 1} />}
      <p className="mt-6 text-body">{WORTH[skill]}</p>
      {/* the same thing said both ways (app/practice/[trait]) */}
      {isCounted(skill) ? <div className="mt-2"><LinkRow href={withFrom(`/practice/${skill}`, "you")} label="Hear the difference" look="skill-door" /></div> : null}
    </SheetPage>
  );
}

/** Until the sheet has all but come to rest, and then as long as this for each recording, never so quick that it is missed or so slow that it is waited for. */
const WAIT_MS = 300;
const lasts = (n: number) => Math.min(720, Math.max(280, n * 18));

/**
 * The number, and the line of how it got there. The line stands up out of the dots,
 * a bar after a bar, as the Log's does. Where it has got better the number goes along
 * with it, through every recording to this one, and lands; where it has not, it
 * stands still.
 */
function Travelled({ row, line, where, coming }: { row: SkillRow; line: SkillLine | null; where: string | null; /** there is one, and its dots are here before it is */ coming: boolean }) {
  const n = line?.bars.length ?? 0;
  const [to, setTo] = useState(() => (still() ? n : 0));
  /** it was seen on its way, so it is seen to arrive */
  const [goes] = useState(() => !still() && !!line && row.better !== null);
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
  const there = !line || !goes || to >= n;
  /* as tall as the tallest of them, so that what is over them is as far away on every one of these sheets */
  const tall = line ? Math.max(0.2, ...line.bars) : 1;
  return (
    <>
      <p className="skill-big" style={{ "--ink-of": row.hue ? `var(--${row.hue}-ink)` : "var(--ink)" } as CSSProperties}>
        <span className="sr-only">{row.value} </span>
        <b key={there ? "is" : "goes"} aria-hidden="true" className={goes && there ? "land" : undefined}>{there ? row.value : line.said[Math.max(0, to - 1)]}</b>
        <span>{row.unit}</span>
      </p>
      {row.band || row.since ? <p className="skill-went">{row.band ? <Went band={row.band} /> : null}{row.since ? <span data-good={row.since.good ? "" : undefined}>{row.since.says}</span> : null}</p> : null}
      {where ? <div className="mt-5"><p className="text-lead text-balance">{where}</p><p className="text-caption text-ink-2">{PLACE_FROM}</p></div> : null}
      {line || coming ? (
        <div className="mt-8">
          <Line stands bars={line?.bars.map((b) => b / tall) ?? []} to={line ? to : 0} height={Math.round(76 * tall)} tone={toneOf(row.hue)} label={line ? `${line.whole ? "Every recording" : `Your last ${n}`}, from ${line.first} to ${line.last}` : undefined} />
          <p className="skill-ends" aria-hidden="true" style={{ "--last": n - 1, "--slots": LINE_BARS - 1 } as CSSProperties}>{line ? line.when.map((w, i) => <span key={i}>{w}</span>) : "\u00a0"}</p>
        </div>
      ) : null}
    </>
  );
}
