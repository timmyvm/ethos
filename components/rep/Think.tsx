"use client";

import type { CSSProperties, Ref } from "react";
import { Demos } from "@/components/demos/Demos";
import { Line, SLOTS } from "@/components/press/Line";
import { clock } from "@/lib/rep-screen";
import { tipLabel } from "@/lib/tip-labels";
import { curly } from "@/lib/typeset";

/**
 * Half a minute to think, for somebody who asked for one (Settings, Practice). It says
 * first that nobody is listening, because a clock that runs beside a microphone looks
 * like being on air. Then what they will talk about and the three things to do in it,
 * and at the foot the half minute itself: a dot for each part of it that is left, with
 * him thinking at the end of it.
 *
 * With nothing left it stays where it is. He has thought, and it is they who begin.
 */
/** what was on the last screen goes first */
const after = (i: number) => ({ "--i": i }) as CSSProperties;

export function Think({ topic, tips, left, of, line }: { topic: string; tips: string[]; left: number; of: number; line?: Ref<HTMLDivElement> }) {
  const over = left <= 0;
  return (
    <div className="think" data-over={over ? "" : undefined}>
      <h1 className="topic rise" style={after(3)}>Half a minute to think</h1>
      <p className="tip rise" style={after(4)}>The mic’s off.</p>
      <div className="think-of rise" style={after(5)}>
        <p>{curly(topic)}</p>
        <ul>{tips.slice(0, 3).map((t) => <li key={t}>{curly(tipLabel(t))}</li>)}</ul>
      </div>
      <div className="minute stage" data-stage="" data-at="end" data-gap-stage="">
        <p className="clock" data-on="" role="timer" aria-label={over ? "Your time to think is over" : `${left} seconds to think`}>{clock(left)}</p>
        <div className="stage-line"><Line ref={line} bars={[]} to={Math.ceil((left / of) * SLOTS)} height="100%" /></div>
        <div className="stage-him" data-at="end"><span className="stage-body"><Demos pose={over ? "waiting" : "think"} size="100%" /></span></div>
      </div>
    </div>
  );
}
