"use client";

/**
 * "How long will you talk each day?", and what each answer comes to in three months: the
 * records of it, in their booth. A minute is a groove and forty five grooves are a record (lib/record.ts),
 * so one minute a day is two records, and three are six. The one in front is the one that
 * is on, whole, with how many minutes that is on its label; the full ones behind it are
 * gold. It is a picture and not a promise about anybody: what is on it is a minute like any
 * other (lib/welcome-record.ts).
 *
 * One minute is chosen as the page opens, so what it comes to is there from the first frame.
 * Press another and the gold ones slide on from behind it, or back, one after another with a
 * tick each. So people press all three.
 *
 * What moves is only where things are, on sheets the phone has drawn already, and with less
 * motion asked for they are simply there.
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { FullRecord } from "@/components/auth/FullRecord";
import { RollNumber } from "@/components/premium/RollNumber";
import { still } from "@/components/press/still";
import { Wordmark } from "@/components/press/Wordmark";
import type { TraitId } from "@/content/traits";
import type { Daily } from "@/lib/daily-goal";
import { haptic } from "@/lib/haptics";
import { useRovingRadio } from "@/lib/use-roving-radio";
import { inThreeMonths } from "@/lib/welcome-steps";

const EACH = [1, 2, 3] as const;
/** as many as three minutes a day come to, and one of them is in front */
const MOST = 5;
/** from one gold record setting out to the next */
const APART_MS = 60;

export function Minutes({ label, minutes, skill, now, onPick }: { label: string; /** null for the moment Settings does not know yet (app/settings/practice/daily) */ minutes: Daily | null; /** what they said they notice first, which is what a record of theirs starts with */ skill: TraitId; now: Date; onPick: (minutes: Daily) => void }) {
  const { getItemProps } = useRovingRadio({ values: EACH.map(String), value: minutes ? String(minutes) : null, onChange: (v) => onPick(Number(v) as Daily) });
  return (
    <div className="minutes">
      <div role="radiogroup" aria-label={label} className="minutes-picks">
        {EACH.map((n, i) => (
          <button key={n} type="button" role="radio" aria-checked={minutes === n} {...getItemProps(i)} className="choice minutes-pick" onClick={() => onPick(n)}><b>{n}</b><span>{n === 1 ? "minute" : "minutes"}</span></button>
        ))}
      </div>
      <Records minutes={minutes} skill={skill} now={now} />
    </div>
  );
}

function Records({ minutes, skill, now }: { minutes: Daily | null; skill: TraitId; now: Date }) {
  const { minutes: all, records, by } = minutes ? inThreeMonths(minutes, now) : { minutes: 0, records: 1, by: "" };
  const gold = records - 1;
  /** how many were out before this answer: they set out, or come back, one after another from there. The first of them anybody sees are simply there. */
  const was = useRef(gold);
  const from = was.current;
  useEffect(() => {
    const steps = still() || !was.current ? 0 : Math.abs(gold - was.current);
    was.current = gold;
    const ticks = Array.from({ length: steps }, (_, i) => window.setTimeout(() => haptic("detent"), i * APART_MS + 40));
    return () => ticks.forEach((t) => window.clearTimeout(t));
  }, [gold]);
  return (
    <div className="records-room booth" data-dark="" data-gap-stage="">
      <span className="booth-rings" aria-hidden="true" />
      <div className="records" style={{ "--gold": gold } as CSSProperties} role="img" aria-label={all ? `${all} minutes ${by}` : "A record"}>
        {Array.from({ length: MOST }, (_, i) => {
          const k = MOST - i;
          /* on the way out the nearest goes first, and on the way back the furthest */
          const turn = gold >= from ? k - from - 1 : from - k;
          return <i key={k} className="record-gold" data-out={k <= gold ? "" : undefined} style={{ "--k": k, "--after": `${Math.max(0, turn) * APART_MS}ms` } as CSSProperties}><Gold /></i>;
        })}
        <span className="record-front">
          <FullRecord skill={skill} />
          <span className="record-label">{all ? <><b><RollNumber text={String(all)} value={all} /></b><span>minutes<br />{by}</span></> : <Wordmark size="calc(var(--u) * 27)" color="var(--paper-ink)" />}</span>
        </span>
      </div>
    </div>
  );
}

/** Only as much of one as is ever seen of it: its rim, and the first few grooves. */
const Gold = () => (
  <svg viewBox="0 0 200 200" aria-hidden="true" fill="none">
    <circle cx="100" cy="100" r="100" fill="#ffc21a" />
    <circle cx="100" cy="100" r="98.9" stroke="#dd9600" strokeWidth="2.2" />
    {[94.6, 92, 89.4].map((r) => <circle key={r} cx="100" cy="100" r={r} stroke="#eda900" strokeWidth="1" />)}
  </svg>
);
