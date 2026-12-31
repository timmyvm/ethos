"use client";

/**
 * The same thing said two ways, one over the other, and which was the better one. Each is
 * a `Player` in Demos's own voice (lib/telling.ts), in a booth of its own, so what is different
 * about them is something they hear: the line, as tall as the booth has room for, his ums in pink,
 * and where he keeps quiet a blue chip with its seconds in it.
 *
 * Until they have said which, they are only "The first" and "The second", because their
 * names are the answer. Nothing here sounds until it is pressed: somebody has this open in a
 * canteen. The two answers are the pair of keys at the foot of the page (SkillWalk.tsx), there
 * from the first frame. Once one is pressed the question gives way to what he says to it, the
 * better one is played there and then, the two take their names, the better one is ticked, the
 * other is marked as theirs if it was, and they give up a little of their height to what is
 * different, said under them. Until then they have the whole page to themselves.
 */

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Player, useSaying } from "@/components/press/Player";
import { Tick } from "@/components/press/icons";
import { still } from "@/components/press/still";
import type { TraitDef } from "@/content/traits";
import { tell } from "@/lib/telling";
import { curly } from "@/lib/typeset";

/** What they are called until somebody has said which was better, and what the keys at the foot say. */
export const CALLED = ["The first", "The second"] as const;
/** `walkthrough` has the way most people say it first, and the better one after it. */
export const BETTER = 1;
/** What is said about them has its room by now (app/look/lessons.css `.way-why`). */
const OPEN_MS = 400;
/** from their answer to the better one being heard: that room is open by then, and what he says to it has been read */
const HEARD_MS = 900;

export function TwoWays({ ways, picked, inks }: {
  ways: TraitDef["walkthrough"];
  /** which they said was the better one, and null until they have */
  picked: number | null;
  /** the skill's colours, said again on each booth: what stands on ink has the light ones */
  inks?: CSSProperties;
}) {
  const told = useMemo(() => [tell(ways.before.line, { quiet: ways.quiet }), tell(ways.after.line, { quiet: ways.quiet, slow: ways.slow })], [ways]);
  /* a word is as wide on both of the lines */
  const seconds = Math.max(told[0].seconds, told[1].seconds);
  const first = useSaying(told[0]);
  const second = useSaying(told[1]);
  const sounds = [first, second];
  const says = useRef(sounds);
  says.current = sounds;

  /* what is said about them comes in as they answer, and is simply there for somebody who comes back to it */
  const [asks] = useState(picked === null);
  /* They have answered: whatever sounded stops, both are whole again, and then the better one is heard, because they have just pressed for it. */
  useEffect(() => {
    if (picked === null) return;
    for (const s of says.current) { s.stop(); s.to(0); }
    if (!asks) return;
    const id = window.setTimeout(() => says.current[BETTER].play(0), HEARD_MS);
    return () => window.clearTimeout(id);
  }, [picked, asks]);

  /* on a short phone what is different is under the edge of the page, so it is brought into sight as soon as there is room for it */
  const why = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (picked === null) return;
    const id = window.setTimeout(() => why.current?.scrollIntoView({ block: "nearest", behavior: still() ? "auto" : "smooth" }), asks && !still() ? OPEN_MS : 0);
    return () => window.clearTimeout(id);
  }, [picked, asks]);

  const names = [ways.before.name, ways.after.name];
  const right = names[BETTER];
  return (
    <div className="two-ways" role="group" aria-label={curly(ways.ask)} data-asks={picked === null ? "" : undefined} data-told={asks && picked !== null ? "" : undefined}>
      {told.map((t, i) => (
        <div key={names[i]} className="booth" data-dark="" data-telling={i} data-right={picked !== null && i === BETTER ? "" : undefined} style={inks}>
          <Player
            sound={sounds[i]}
            over={seconds}
            words={t.words}
            name={picked === null ? CALLED[i] : names[i]}
            title={picked === null ? CALLED[i] : <span className="way-name land">{names[i]}{i === BETTER ? <Tick size={20} /> : picked === i ? <small>yours</small> : null}</span>}
          />
        </div>
      ))}
      <div className="way-why" data-open={picked === null ? undefined : ""}>
        {picked === null ? null : <p ref={why} className="way-note" aria-hidden="true">{curly(ways.note)}</p>}
      </div>
      <p role="status" className="sr-only">{picked === null ? "" : `${picked === BETTER ? right : `It’s the other one. ${right}`}. ${curly(ways.note)}`}</p>
    </div>
  );
}
