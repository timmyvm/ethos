import type { ReactNode } from "react";
import { CUT, pressedFor } from "@/lib/groove";
import { bars, type Groove } from "@/lib/record";

/**
 * One recording close up: the groove it is, on a record of its own, with whatever
 * is on the label. The newest one on their record is this same drawing
 * (components/record/Disc.tsx), and in a list it is components/record/Groove.tsx.
 *
 *   `no`     which recording of theirs it is, from nought: every forty five are pressed in another colour
 *   `best`   their best: its label is gold
 *
 * What is on the label can be set in `cqw`, so it is the same picture at any size.
 */
export function OneGroove({ groove, size, label, no = 0, best = false, children }: { groove: Groove; size: number | string; label: string; no?: number; best?: boolean; children?: ReactNode }) {
  const g = bars(groove, 166, 40, -90);
  const cut = CUT[groove.hue];
  return (
    <div role="img" aria-label={label} style={{ position: "relative", width: size, aspectRatio: "1", flex: "none" }}>
      <svg viewBox="0 0 400 400" width="100%" height="100%" aria-hidden="true" fill="none" strokeLinecap="round" style={{ display: "block" }}>
        <circle cx="200" cy="200" r="199" fill={pressedFor(no)[0]} />
        <path d={g.quiet} stroke={cut} strokeWidth="4" /><path d={g.talk} stroke={cut} strokeWidth="5.4" /><path d={g.ums} stroke="#fff" strokeWidth="5.4" />
        <circle cx="200" cy="200" r="128" fill={best ? "#ffc21a" : "var(--paper)"} /><circle cx="200" cy="200" r="119" stroke={best ? "#fff" : "var(--paper-ink)"} strokeOpacity={best ? ".45" : ".16"} strokeWidth="2.6" />
      </svg>
      <div className="flex items-center justify-center" style={{ position: "absolute", inset: 0, containerType: "inline-size", color: best ? "#3d2700" : "var(--paper-ink)" }}>{children}</div>
    </div>
  );
}
