"use client";

/**
 * The same thing said two ways, one over the other, and which was the better one. Each is
 * a `Player` in Demos's own voice (lib/telling.ts), so what is different about them is
 * something they hear: the line under the words, his ums in pink, and where he keeps quiet
 * a blue chip with its seconds in it.
 *
 * Until they have said which, they are only "The first" and "The second", because their
 * names are the answer. He says each of them once as the page opens, for whoever would
 * rather listen than press; a press on anything ends that, and nothing waits for him. The
 * two answers are the pair of keys at the foot of the page (SkillWalk.tsx), there from the
 * first frame. Once one is pressed the two take their names, the better one is ticked, the
 * other is marked as theirs if it was, and they move up to make room for what is different,
 * said under them. Until then they have the whole page to themselves.
 *
 * With less motion asked for he says nothing by himself.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Player, useSaying } from "@/components/press/Player";
import { Tick } from "@/components/press/icons";
import { NEW_MS, still } from "@/components/press/still";
import type { TraitDef } from "@/content/traits";
import { tell } from "@/lib/telling";
import { curly } from "@/lib/typeset";

/** What they are called until somebody has said which was better, and what the keys at the foot say. */
export const CALLED = ["The first", "The second"] as const;
/** `walkthrough` has the way most people say it first, and the better one after it. */
export const BETTER = 1;
/** between the end of the first and the start of the second */
const REST_MS = 700;
/** up from where they stood, once one is pressed */
const UP_MS = 400;

export function TwoWays({ ways, picked, from, onTalk }: {
  ways: TraitDef["walkthrough"];
  /** which they said was the better one, and null until they have */
  picked: number | null;
  /** ms from the page opening until he starts */
  from: number;
  /** his mouth: it moves while there are words */
  onTalk: (on: boolean) => void;
}) {
  const told = useMemo(() => [tell(ways.before.line, { quiet: ways.quiet }), tell(ways.after.line, { quiet: ways.quiet, slow: ways.slow })], [ways]);
  /* a word is as wide on both of the lines */
  const seconds = Math.max(told[0].seconds, told[1].seconds);
  const first = useSaying(told[0]);
  const second = useSaying(told[1]);
  const sounds = [first, second];
  const says = useRef(sounds);
  says.current = sounds;

  const talking = !!first.saying || !!second.saying;
  const talk = useRef(onTalk);
  talk.current = onTalk;
  useEffect(() => { talk.current(talking); }, [talking]);

  /* once, as the page opens, to somebody who has not answered yet */
  useEffect(() => {
    if (picked !== null || still()) return;
    const born = performance.now();
    const ids = [window.setTimeout(() => says.current[0].play(0), from), window.setTimeout(() => says.current[1].play(0), from + told[0].seconds * 1000 + REST_MS)];
    /* the second half of the tap that brought them here is not somebody taking over */
    const taken = () => { if (performance.now() - born > NEW_MS) done(); };
    const done = () => { ids.forEach((id) => window.clearTimeout(id)); document.removeEventListener("pointerdown", taken, true); document.removeEventListener("keydown", taken, true); };
    document.addEventListener("pointerdown", taken, true);
    document.addEventListener("keydown", taken, true);
    return done;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as it opens
  }, []);
  /* they have answered: he stops, and both are whole again, to be looked at beside what is said about them */
  useEffect(() => { if (picked !== null) for (const s of says.current) { s.stop(); s.to(0); } }, [picked]);

  /* While they are asked the two share all the room there is. What is said about them needs some of it, so they go up from where they stood. */
  const box = useRef<HTMLDivElement>(null);
  const stood = useRef<number[] | null>(null);
  useLayoutEffect(() => {
    const two = [...box.current!.querySelectorAll<HTMLElement>("[data-telling]")];
    if (picked === null) {
      const look = () => { stood.current = two.map((el) => el.offsetTop); };
      const watch = new ResizeObserver(look);
      [box.current!, ...two].forEach((el) => watch.observe(el));
      look();
      return () => watch.disconnect();
    }
    const from = stood.current;
    stood.current = null;
    if (!from || still()) return;
    const easing = getComputedStyle(document.documentElement).getPropertyValue("--move").trim() || "ease-out";
    two.forEach((el, i) => { const by = from[i] - el.offsetTop; if (by) el.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], { duration: UP_MS, easing }); });
  }, [picked]);

  /* on a short phone what is different comes up under the edge of the page, so it is brought into sight as it comes */
  const why = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (picked !== null) why.current?.scrollIntoView({ block: "nearest", behavior: still() ? "auto" : "smooth" }); }, [picked]);

  /* what is said about them comes in as they answer, and is simply there for somebody who comes back to it */
  const [asks] = useState(picked === null);
  const names = [ways.before.name, ways.after.name];
  const right = names[BETTER];
  return (
    <div ref={box} className="two-ways" role="group" aria-label={curly(ways.ask)} data-asks={picked === null ? "" : undefined}>
      {told.map((t, i) => (
        <div key={names[i]} data-telling={i} data-right={picked !== null && i === BETTER ? "" : undefined}>
          <Player
            sound={sounds[i]}
            over={seconds}
            words={t.words}
            name={picked === null ? CALLED[i] : names[i]}
            title={picked === null ? CALLED[i] : <span className="way-name land">{names[i]}{i === BETTER ? <Tick size={16} /> : picked === i ? <small>yours</small> : null}</span>}
          />
        </div>
      ))}
      {picked === null ? null : <p ref={why} className="way-note" data-comes={asks ? "" : undefined} aria-hidden="true">{curly(ways.note)}</p>}
      <p role="status" className="sr-only">{picked === null ? "" : `${picked === BETTER ? `Yes. ${right}` : `It’s the other one. ${right}`}. ${curly(ways.note)}`}</p>
    </div>
  );
}
