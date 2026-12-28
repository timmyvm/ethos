import type { CSSProperties } from "react";
import { curly } from "@/lib/typeset";

/**
 * What to think about, for somebody who pressed "Think first" (Settings, Practice): the three
 * things to do this time, whole, under the topic they are about. It is not a page of its own.
 * The topic stays where it was, as big as it was, he walks to the end of the line with his paw
 * at his chin, the clock comes up beside him and the dots go one by one (Stage.tsx, `think`).
 * And the microphone is in its own place the whole time, so there is never another key to find.
 */
export const Think = ({ things }: { things: readonly string[] }) => (
  <ul className="think rise" data-thinking="" style={{ "--i": 2 } as CSSProperties}>{things.map((t) => {
    /* the shortest phone has room for what to do, and not for why it works */
    const [first, ...more] = curly(t).match(/[^.?!]+[.?!]+["”’']*\s*/g) ?? [curly(t)];
    return <li key={t}>{first}{more.length ? <span className="think-why">{more.join("")}</span> : null}</li>;
  })}</ul>
);
