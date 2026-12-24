import type { CSSProperties } from "react";
import { HOSTILE_ROUNDS } from "@/lib/hostile";
import { turnName } from "@/lib/hostile-view";

/**
 * How far through a round they are, as the line says it (components/press/Line.tsx):
 * a mark for each time they talk. A dot nobody has said yet; one that stands up as
 * they say it; a bar once it is said.
 */
export function Turns({ said, now = 0 }: { /** how many of them are said */ said: number; /** nought to one: how much of this one's time is up */ now?: number }) {
  const of = HOSTILE_ROUNDS + 1;
  return (
    <div className="round-marks" role="img" aria-label={said < of ? `${turnName(said)}, ${said + 1} of ${of}` : `All ${of} said`}>
      {Array.from({ length: of }, (_, i) => <i key={i} data-said={i < said ? "" : undefined} data-now={i === said ? "" : undefined} style={{ "--up": i < said ? 1 : i === said ? Math.min(1, now) : 0 } as CSSProperties} />)}
    </div>
  );
}
