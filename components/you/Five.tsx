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
import { FIVE, JUDGED, LINE_BARS, ROW_BARS, TO_COME, UNIT, WORTH, isCounted, placed, practiseHref, practiseLabel, skillHue, skillLine, skillName, skillRows, type SkillKey, type SkillLine, type SkillRow } from "@/lib/trait-sheet";
import { traitLevels } from "@/lib/traits";
import type { You } from "./useYou";

/** The door to the four the coach judges, for somebody who does not have them: all four by name, in one row. */
const FOUR = JUDGED.map((k, i) => (i ? skillName(k).toLowerCase() : skillName(k))).join(", ");
/* The four that Premium shows have no colour on the record, so they are ink. Grey is what cannot be had. */
const toneOf = (hue: SkillRow["hue"]) => (hue ? `var(--dot-${hue})` : "var(--ink)");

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
 * each recording in its colour and a dot for the ones still to come, and its last
 * number. Past twenty two of them it is still the whole way from the first, in as many
 * steps. The line stands up out of its dots the first time they look, and is there
 * after that. Each opens on its own sheet, which says how far it has come. Premium has
 * the coach's four under them, the same rows; a free account has one row that names all
 * four.
 */
export function Five({ you, onOpen, onPremium }: { you: You; onOpen: (key: SkillKey) => void; onPremium: () => void }) {
  const { rows, dayOne, premium, ways } = you;
  /* not before the first of them are here: a line that changed its shape would be two answers */
  const up = useStood(rows !== null && ways !== null);
  return (
    <section aria-labelledby="your-five" className="mt-8" data-look="you-five">
      <h2 id="your-five" className="section-head">Your skills</h2>
      <div className="mt-1.5" aria-busy={rows ? undefined : true}>
        {rows ? skillRows(premium === true ? [...FIVE, ...JUDGED] : FIVE, rows, dayOne, ways === "failed" ? null : ways).map((r) => <Row key={r.key} row={r} up={up} onOpen={onOpen} />) : FIVE.map((key) => <RowComing key={key} skill={key} />)}
        {rows && premium === false ? (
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

const Bars = ({ bars, up, hue }: { bars: readonly number[]; up: boolean; hue: SkillRow["hue"] }) => <span className="skill-bars"><Line stands bars={bars} to={up ? bars.length : 0} slots={ROW_BARS} height={36} dot="min(3.5px, 3cqw)" tone={toneOf(hue)} /></span>;

function Row({ row, up, onOpen }: { row: SkillRow; up: boolean; onOpen: (key: SkillKey) => void }) {
  return (
    <button type="button" className="go-row skill" aria-haspopup="dialog" data-skill={row.key} onClick={() => onOpen(row.key)} aria-label={`${row.name}, ${row.value === null ? "no number yet" : `${row.value} ${row.unit}`}${row.better ? `. ${row.better}` : ""}`}>
      <span className="skill-name">{row.name}<small>{row.value === null ? "Nothing yet" : row.unit}</small></span>
      <Bars bars={row.bars} up={up} hue={row.hue} />
      <span className="skill-n"><b>{row.value}</b></span>
      <Chevron className="flex-none" />
    </button>
  );
}

/** One that is being read: whose it is is known, and its line is the dots it will stand up out of. */
const RowComing = ({ skill }: { skill: SkillKey }) => (
  <div className="go-row skill" aria-hidden="true">
    <span className="skill-name">{skillName(skill)}<small>{UNIT[skill]}</small></span>
    <Bars bars={[]} up={false} hue={null} />
    <span className="skill-n"><b><Skeleton className="ml-auto h-5 w-10" /></b></span>
    <span style={{ width: 10 }} />
  </div>
);

/** The five before anybody has said anything: what each will be, and its line with the first place lit, which is the one their first recording takes. They are not pressed, because there is nothing behind them. */
export function FiveToCome() {
  return (
    <section aria-labelledby="your-five" className="mt-8" data-look="you-none">
      <h2 id="your-five" className="section-head">Your skills</h2>
      <p className="mt-1 text-body text-ink-2">Talk once and each of these gets a number.</p>
      <ul role="list" className="mt-2">
        {FIVE.map((key) => (
          <li key={key} className="skill flex items-center gap-3">
            <span className="min-w-0 flex-1"><b className="text-row">{skillName(key)}</b><span className="block text-caption text-ink-2">{TO_COME[key]}</span></span>
            <Bars bars={[0]} up hue={skillHue(key)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * One skill: its number, its own line over time, what it is worth knowing about it,
 * the way to hear it, and the way to practise it. The line is its row's, as wide as the
 * sheet, and drawn as the one at the top of the Log is: every recording, each as tall as
 * its number.
 */
export function SkillSheet({ skill, you, onClose }: { skill: SkillKey; you: You; onClose: () => void }) {
  const router = useRouter();
  const [going, setGoing] = useState(false);
  const rows: RepRow[] = you.rows ?? [];
  const [row] = skillRows([skill], rows, you.dayOne);
  const line = you.ways === null ? null : skillLine(skill, rows, you.dayOne, you.ways === "failed" ? null : you.ways);
  const where = placed(skill, rows);
  /* the level a result says it reached ("Pausing reached level 3") */
  const level = traitLevels(rows).find((t) => t.key === skill)?.level ?? 0;
  const href = you.life && you.spine ? practiseHref(skill, you.life, you.spine, you.pool) : null;
  return (
    <SheetPage
      id={skill}
      look="skill-sheet"
      label={row.name}
      title={<>{row.name}{level > 0 ? <span className="section-head-count">Level {level}</span> : null}</>}
      onClose={onClose}
      foot={href ? <Key busy={going} onClick={() => { setGoing(true); router.push(href); }}>{practiseLabel(skill)}</Key> : undefined}
    >
      {row.value === null ? <p className="mt-2 text-lead">No number yet</p> : <Travelled row={row} line={line} coming={you.ways === null && rows.length > 1} />}
      <p className="mt-5 text-body">{WORTH[skill]}</p>
      {where ? <p className="mt-2 text-caption text-pretty text-ink-2">{where}</p> : null}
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
function Travelled({ row, line, coming }: { row: SkillRow; line: SkillLine | null; /** there is one, and its dots are here before it is */ coming: boolean }) {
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
  return (
    <>
      <p className="skill-big" style={{ "--ink-of": row.hue ? `var(--${row.hue}-ink)` : "var(--ink)" } as CSSProperties}>
        <span className="sr-only">{row.value} </span>
        <b key={there ? "is" : "goes"} aria-hidden="true" className={goes && there ? "land" : undefined}>{there ? row.value : line.said[Math.max(0, to - 1)]}</b>
        <span>{row.unit}</span>
      </p>
      {row.better ? <p className="skill-better mt-1 text-row">{row.better}</p> : null}
      {line || coming ? (
        <div className="mt-6">
          <Line stands bars={line?.bars ?? []} to={line ? to : 0} height={72} tone={toneOf(row.hue)} label={line ? `${line.whole ? "Every recording" : `Your last ${n}`}, from ${line.first} to ${line.last}` : undefined} />
          <p className="skill-ends" aria-hidden="true" style={{ "--last": n - 1, "--slots": LINE_BARS - 1 } as CSSProperties}>{line ? line.when.map((w, i) => <span key={i}>{w}</span>) : "\u00a0"}</p>
        </div>
      ) : null}
    </>
  );
}
