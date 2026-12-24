"use client";

import { Demos } from "@/components/demos/Demos";
import { FlowBody } from "@/components/press/Flow";
import { Line, SLOTS } from "@/components/press/Line";
import { clock } from "@/lib/rep-screen";
import { tipLabel } from "@/lib/tip-labels";

/**
 * Half a minute to think, for somebody who asked for one (Settings, Practice).
 * The same screen as the recorder, a step before it: the row of dots is the time
 * there is, and goes out one at a time. The shape of a good answer is three short
 * lines, because that much is known; what they are going to say is not.
 */
export function Think({ topic, tips, left, of, notes, onNotes }: { topic: React.ReactNode; tips: string[]; left: number; of: number; notes: string; onNotes: (v: string) => void }) {
  return (
    <>
      {topic}
      <FlowBody>
        <div className="flex items-end" style={{ justifyContent: "space-between", gap: 12, marginTop: "min(14px, 1.6cqh)" }}>
          <p className="clock" data-on="" role="timer" aria-label={`${left} seconds to think`}>{clock(left)}</p>
          <Demos pose="think" size="min(96px, 12cqh)" />
        </div>
        <Line bars={[]} to={Math.ceil((left / of) * SLOTS)} height={18} />
        <ul className="mt-5 flex flex-col gap-1.5">
          {tips.slice(0, 3).map((t) => <li key={t} className="text-row text-ink">{tipLabel(t)}</li>)}
        </ul>
        <textarea aria-label="Notes" name="notes" value={notes} onChange={(e) => onNotes(e.target.value)} rows={3} placeholder="First line, last line, one example" className="field mt-5 flex-none resize-none" />
        <p className="mt-2 text-caption text-ink-2">Hidden once you record.</p>
      </FlowBody>
    </>
  );
}
