"use client";

import { useState, type CSSProperties } from "react";
import { Flow, FlowBar } from "@/components/press/Flow";
import { KeyLink } from "@/components/press/Key";
import { Mini } from "@/components/record/Mini";
import { StandsOn } from "@/components/ui/StandsOn";
import { LESSONS } from "@/content/lessons";
import { ALL_FIFTEEN, allLine } from "@/lib/lesson-view";
import { SKILLS, type Filed, type Life } from "@/lib/life";
import { lastTopicOf, talkHref, talkOf } from "@/lib/next-practice";
import { poolHere } from "@/lib/pool";
import { BAND } from "@/lib/record";

/**
 * All fifteen lessons are done, and this was the last of them (lib/lesson-view.ts
 * `closedHere`). He has his arms up under the five records it made, whole, in the booth he
 * stands in front of, which has all the room there is, until they next talk. The key is the
 * next recording as Today has it, which starts them again.
 */
export function AllDone({ life, filed, onBack }: { life: Life; filed: readonly Filed[]; onBack: () => void }) {
  const [href] = useState(() => { const pool = poolHere(); return talkHref(talkOf(life.next, { pool, last: lastTopicOf(filed, pool) })); });
  return (
    <Flow data-all-lessons="">
      <FlowBar onBack={onBack} label="Back" />
      <div className="flow-stands">
        <div className="flow-stands-words">
          <h1 className="topic" data-size="m">{ALL_FIFTEEN}</h1>
          <p className="tip mt-1.5">{allLine(LESSONS)}</p>
        </div>
        {/* in his booth, over him (components/ui/StandsOn.tsx): it is no taller than nothing here, and lies on what comes next */}
        <div className="all-five" data-dark="" aria-hidden="true">
          {SKILLS.map((k, i) => <span key={k.id} className="land" style={{ "--cut": `var(--dot-${k.hue})`, animationDelay: `${240 + i * 90}ms` } as CSSProperties}><Mini size={64} rings={BAND} lit={() => true} /></span>)}
        </div>
        <StandsOn pose="celebrate"><KeyLink href={href}>Talk for a minute</KeyLink></StandsOn>
      </div>
    </Flow>
  );
}
