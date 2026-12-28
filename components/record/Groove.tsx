import { memo } from "react";
import { CUT, pressedFor, smallGroove, type SmallGroove } from "@/lib/groove";
import { grooveFor, type Said } from "@/lib/life";

/**
 * One recording as a small record with its own groove cut in it: the picture
 * beside a recording wherever there is a list of them (the Log), and on a
 * recording's own page. Only a picture, so it has no lip and no orange rim.
 *
 *   <Groove of={rep} no={12} />        `no` is which recording of theirs it is, from nought
 *   <Groove of={null} />               not read yet: the vinyl, and nothing made up on it
 *   <Groove of="waiting" />            made and not sent: the recorder's dots, where it will go
 *
 * It is worked out once a recording and kept, so a list of four hundred can be
 * scrolled, left and come back to without drawing any of them twice.
 */

/** What was worked out, by the recording and by what was known of it at the time (how loud it was can arrive later). */
const cut = new Map<string, SmallGroove & { hue: string }>();
const keyOf = (r: Said) => `${r.id}:${r.lesson_id}:${r.duration_s}:${r.fillers?.length ?? 0}:${r.pauses?.length ?? 0}:${r.voice?.length ?? 0}:${r.beaten ? 1 : 0}`;
function cutOf(r: Said): SmallGroove & { hue: string } {
  const key = keyOf(r);
  let it = cut.get(key);
  if (!it) {
    const g = grooveFor(r);
    it = { ...smallGroove(g), hue: CUT[g.hue] };
    cut.set(key, it);
  }
  return it;
}

/** Read again, a recording is a new object and the same groove: nothing is drawn twice for it. */
export const sameGroove = (a: GrooveProps["of"], b: GrooveProps["of"]): boolean => a === b || (!!a && !!b && a !== "waiting" && b !== "waiting" && keyOf(a) === keyOf(b));

export interface GrooveProps {
  of: Said | "waiting" | null;
  /** which recording of theirs this is, from nought: every forty five are on a record of another colour */
  no?: number;
  size?: number | string;
  /** too short to be on the record: its groove is there, and has no colour */
  off?: boolean;
  /** their best: its label is gold */
  best?: boolean;
  /** day one's: it has a 1 on it, as it had when it was cut */
  first?: boolean;
  /** a round that counted: its label is ticked */
  tick?: boolean;
  /** it was not here a moment ago: it is cut as they watch */
  arriving?: boolean;
  className?: string;
}

export const Groove = memo(function Groove({ of, no = 0, size = 48, off = false, best = false, first = false, tick = false, arriving = false, className = "" }: GrooveProps) {
  const [vinyl, ghost] = pressedFor(no);
  const it = of && of !== "waiting" ? cutOf(of) : null;
  const tone = off ? "#8d8681" : it?.hue;
  /* cream is nearly white, and at this size an um was lost in it: it is cut a little softer, so the ums are the brightest thing on every one of them */
  const groove = it ? (
    <g strokeWidth="1.5">
      <path d={it.quiet} stroke={tone} strokeWidth="1.05" strokeOpacity="0.85" />
      <path d={it.talk} stroke={tone} strokeOpacity={tone === CUT.cream ? 0.86 : undefined} />
      <path d={it.ums} stroke="#fff" strokeOpacity={off ? 0.6 : undefined} />
    </g>
  ) : null;
  return (
    <span className={`groove ${className}`} data-arriving={arriving ? "" : undefined} style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 48 48" width="100%" height="100%" fill="none" strokeLinecap="round" focusable="false">
        <circle cx="24" cy="24" r="24" fill={vinyl} />
        {[9.6, 11.4].map((r) => <circle key={r} cx="24" cy="24" r={r} stroke={ghost} strokeWidth="0.6" />)}
        {it ? null : [14.2, 16.4, 18.6, 20.8].map((r) => <circle key={r} cx="24" cy="24" r={r} stroke={ghost} strokeWidth="0.6" />)}
        {of === "waiting" ? <circle cx="24" cy="24" r="17.5" stroke={CUT.cream} strokeWidth="1.7" strokeDasharray="0.01 3.4262" /> : null}
        {arriving ? null : groove}
        <circle cx="24" cy="24" r="7" fill={best ? "#ffc21a" : tick ? "var(--good)" : "var(--paper)"} />
        {first || tick ? <path d={first ? "m22.2 21.8 2.5-1.4v7.3" : "m21 24.3 2.1 2.1 4-4.4"} stroke={best ? "#3d2700" : tick && !first ? "#fff" : "var(--paper-ink)"} strokeWidth="2" strokeLinejoin="round" /> : <circle cx="24" cy="24" r="1.5" fill={vinyl} />}
      </svg>
      {/* on a sheet of its own while it is cut, because only a box can be uncovered on every phone */}
      {arriving ? <svg className="groove-cut" viewBox="0 0 48 48" width="100%" height="100%" fill="none" strokeLinecap="round" focusable="false">{groove}</svg> : null}
    </span>
  );
}, (a, b) => sameGroove(a.of, b.of) && a.no === b.no && a.size === b.size && a.off === b.off && a.best === b.best && a.first === b.first && a.tick === b.tick && a.arriving === b.arriving && a.className === b.className);
