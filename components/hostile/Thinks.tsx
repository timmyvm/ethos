"use client";

import { useEffect, useState } from "react";
import { Demos } from "@/components/demos/Demos";
import { Foot } from "@/components/press/Flow";
import { TakeStage } from "@/components/rep/TakeStage";
import { thinks, type Lost } from "@/lib/hostile-view";

/** On a slow line this can be most of a minute, so the clock is looked at and never drawn until it is long. */
const TICK_MS = 250;

/**
 * He has what they said, and it is his turn. He stands on the line they made and
 * goes through it, first word to last, for as long as it takes: the same line, from
 * where the recorder left it. What he is doing is the heading, and none of it is
 * anything he does not know yet.
 */
export function Thinks({ about, levels, seconds, from = null, lost = null }: {
  /** the next question, or the verdict on all of it */
  about: "question" | "verdict";
  levels: number[];
  seconds: number;
  /** the line as it stood when they stopped */
  from?: { bars: number[]; to: number } | null;
  lost?: Lost | null;
}) {
  const [born] = useState(() => performance.now());
  const [ms, setMs] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setMs(performance.now() - born), TICK_MS);
    return () => window.clearInterval(id);
  }, [born]);
  const { title, line } = thinks({ about, ms, lost });
  return (
    <>
      <div data-thinks={about} className="flex min-h-0 flex-1 flex-col" style={{ padding: "min(10px, 1.2cqh) var(--gutter) 0" }}>
        <h1 key={title} className="topic rise" data-size="m">{title}</h1>
        {line ? <p className="tip" style={{ marginTop: "min(8px, 0.9cqh)" }}>{line}</p> : null}
        <div className="thinker" aria-hidden="true"><Demos pose="think" size="100%" /></div>
        <TakeStage levels={levels} seconds={seconds} from={from} him={false} reading />
      </div>
      {/* its place is kept: whatever comes next has a key there, and nothing over it moves */}
      <Foot hidden><span style={{ height: 48 }} aria-hidden="true" /></Foot>
    </>
  );
}
