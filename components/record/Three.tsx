"use client";

import { CUT, pressedFor } from "@/lib/groove";
import { bars, type Groove, type Hue } from "@/lib/record";
import { useTurn } from "./use-turn";

/**
 * A lesson close up: its three practices as three grooves on a small record of its
 * own, the first of them outermost. It is the picture beside a lesson in the sheet
 * under Today's record (Mini.tsx), near enough to read, so a ring that is done is
 * the recording that did it: it breaks where they paused and a white mark is an um,
 * as on the big one.
 *
 *   a groove   done, and read
 *   "done"     done, and not among what has been read: a whole ring, with nothing made up on it
 *   "next"     where the next one goes: the recorder's dots, in the colour of the skill
 *   null       nobody has yet
 *
 * It is only a picture, so it has no lip and no orange rim, and a finger can turn it as it
 * can any record (use-turn.ts). Its label stays where it is. It is `ticked` where all three are
 * on it and the last went better than the first (lib/groove-note.ts `lessonCounts`): having
 * done a thing three times is three rings, and those are there to be seen.
 */
export type Ring = Groove | "done" | "next" | null;

/** where the middle of each ring is, and how wide it is, on a grid of 400 */
const AT = [169, 130, 91] as const;
const WIDE = 31;
const LABEL = 60;
/** how far apart the dots of the next one are */
const APART = 13.2;
const VIEW = { viewBox: "0 0 400 400", width: "100%", height: "100%", fill: "none", "aria-hidden": true, strokeLinecap: "round" } as const;
const LAID = { position: "absolute", inset: 0, display: "block" } as const;

const Cut = ({ g, r, hue }: { g: Groove; r: number; hue: string }) => {
  const b = bars(g, r, WIDE, -90);
  return <><path d={b.quiet} stroke={hue} strokeWidth={b.dot} strokeOpacity="0.85" /><path d={b.talk} stroke={hue} strokeWidth={b.fat} /><path d={b.ums} stroke="#fff" strokeWidth={b.fat} /></>;
};

export function Three({ rings, hue, size, label, ticked = false, arriving = null }: {
  rings: readonly Ring[];
  ticked?: boolean;
  /** the skill it is for */
  hue: Exclude<Hue, "cream">;
  size: number | string;
  label: string;
  /** which one was not here a moment ago: it is cut as they watch */
  arriving?: number | null;
}) {
  const turn = useTurn({ slack: 4 });
  const [vinyl, ghost] = pressedFor(0);
  const cut = CUT[hue];
  const all = ticked && rings.every((r) => r !== null && r !== "next");
  const ring = (r: Ring, i: number) =>
    r === null ? <g key={i} stroke={ghost} strokeWidth="1.8">{[-9, 0, 9].map((d) => <circle key={d} cx="200" cy="200" r={AT[i] + d} />)}</g>
    : r === "next" ? <circle key={i} cx="200" cy="200" r={AT[i]} stroke={cut} strokeWidth="6.4" strokeDasharray={`0.01 ${((2 * Math.PI * AT[i]) / Math.round((2 * Math.PI * AT[i]) / APART) - 0.01).toFixed(3)}`} />
    : r === "done" ? <circle key={i} cx="200" cy="200" r={AT[i]} stroke={cut} strokeWidth="13" />
    : <Cut key={i} g={r} r={AT[i]} hue={cut} />;
  return (
    <div role="img" aria-label={label} style={{ position: "relative", width: size, aspectRatio: "1", flex: "none" }}>
      <div data-no-swipe="" data-turns="" {...turn.bind} style={{ ...LAID, borderRadius: "50%", touchAction: "none" }}>
        <svg {...VIEW} style={LAID}><circle cx="200" cy="200" r="199" fill={vinyl} /></svg>
        <span className="rc-spin" style={LAID}>
          <svg {...VIEW} style={LAID}>{rings.map((r, i) => (i === arriving ? ring(null, i) : ring(r, i)))}</svg>
          {arriving !== null && rings[arriving] ? <svg {...VIEW} className="groove-cut">{ring(rings[arriving], arriving)}</svg> : null}
        </span>
        <svg {...VIEW} style={LAID}>
          <circle cx="200" cy="200" r={LABEL} fill="var(--paper)" />
          <circle cx="200" cy="200" r="8" fill={vinyl} />
          {/* the last of the three is seen to go on before it is ticked */}
          {all ? <g style={arriving === null ? undefined : { transformOrigin: "200px 200px", animation: "land 260ms linear 1280ms backwards" }}><circle cx="200" cy="200" r={LABEL + 1} fill="var(--good)" /><path d="m177 202 16 16 31-34" stroke="#fff" strokeWidth="13" strokeLinejoin="round" /></g> : null}
        </svg>
      </div>
    </div>
  );
}
