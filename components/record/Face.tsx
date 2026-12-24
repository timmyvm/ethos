import { useMemo, type CSSProperties } from "react";
import { CUT } from "@/lib/groove";
import { bars, type Groove } from "@/lib/record";

/**
 * Their first recording close up: its one groove, round a label big enough to
 * write on. What is on the label is whoever draws it: a blank to write a name in
 * (components/account/PutYourName.tsx), or the name (components/auth/Made.tsx).
 */
export function RecordFace({ groove, rise = false }: { groove: Groove | null; /** the groove is cut as the page opens */ rise?: boolean }) {
  const cut = useMemo(() => (groove ? bars(groove, 172, 32, -90) : null), [groove]);
  const hue = groove ? CUT[groove.hue] : undefined;
  return (
    <svg viewBox="0 0 400 400" width="100%" height="100%" aria-hidden="true" fill="none" strokeLinecap="round">
      <circle cx="200" cy="200" r="199" fill="#2a2523" />
      {cut ? <g className={rise ? "rise" : undefined} style={rise ? ({ "--i": 2 } as CSSProperties) : undefined}><path d={cut.quiet} stroke={hue} strokeWidth="3.4" /><path d={cut.talk} stroke={hue} strokeWidth="5" /><path d={cut.ums} stroke="#fff" strokeWidth="5" /></g> : null}
      <circle cx="200" cy="200" r="145" fill="#f5600a" /><circle cx="200" cy="200" r="136" stroke="#fff" strokeOpacity=".45" strokeWidth="2.6" />
    </svg>
  );
}
