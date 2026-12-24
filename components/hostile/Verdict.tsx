"use client";

/**
 * How it went. The line is the ground they stood on, and he pushes: in from the
 * far end, and they push him back, once for each thing he asked. Where it stops is
 * the verdict: everything still standing is theirs. If enough of it is, it turns
 * green, and he is delighted for them. If not, it is ground given and nothing worse:
 * he has no line about it and nothing sounds (#505).
 *
 * The number is his read and never a measurement, so it says whose it is.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import { Demos } from "@/components/demos/Demos";
import { useShow } from "@/components/press/beats";
import { comeFrom } from "@/components/press/carry";
import { Foot, Go, TOP } from "@/components/press/Flow";
import { Line, SLOTS } from "@/components/press/Line";
import { Reel } from "@/components/press/Reel";
import { still } from "@/components/press/still";
import { hapticsForCues } from "@/lib/haptic-cues";
import { haptic, preloadHaptics } from "@/lib/haptics";
import type { HostileVerdict } from "@/lib/hostile";
import { outcome, tug } from "@/lib/hostile-view";
import { landMs, type Cue } from "@/lib/sound-recipes";
import { useHapticCues } from "@/lib/use-haptic-cues";
import { useSoundCues } from "@/lib/use-sound-cues";

/** The first push, once he and the line are where they are going; one push to the next; and then what it comes to, a beat at a time. */
const [FIRST, EACH, NUMBER, FACTS, KEY] = [560, 400, 420, 480, 420];

export function Verdict({ verdict, claim, sides, bars, go, note }: { verdict: HostileVerdict; /** what they were pushing about, and who was on which side of it, until it is settled */ claim: string; sides: string; /** all three of theirs, as the line he has just been standing on */ bars?: readonly number[]; go: () => void; /** whose read this is */ note: ReactNode }) {
  const { score, won, title } = outcome(verdict);
  const moves = useMemo(() => tug(score), [score]);
  const times = useMemo(() => {
    const at = moves.map((_, i) => FIRST + i * EACH);
    const number = at[at.length - 1] + NUMBER;
    return [...at, number, number + FACTS, number + FACTS + KEY];
  }, [moves]);
  const { n, hurried } = useShow(times);
  const last = moves.length;
  const [over, numberIn, factsIn, ready] = [n >= last, n > last, n > last + 1, n > last + 2];
  const ground = n === 0 ? 100 : moves[Math.min(n, last) - 1];

  const him = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLSpanElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { comeFrom("line", row.current); comeFrom("him", (him.current?.querySelector(".demos") as HTMLElement | null) ?? null); }, []);
  useEffect(() => { head.current?.focus({ preventScroll: true }); preloadHaptics(["roundWon"]); }, []);
  /* He puts his back into it, and is put back; and each of those is felt. */
  useEffect(() => {
    if (n === 0 || n > last || hurried || still()) return;
    haptic("detent");
    const lean = n % 2 ? -9 : 7;
    body.current?.animate([{ transform: "none" }, { transform: `rotate(${lean}deg)`, offset: 0.3 }, { transform: `rotate(${lean * 0.6}deg)`, offset: 0.62 }, { transform: "none" }], { duration: EACH, easing: "ease-out" });
  }, [n, last, hurried]);

  /* with the number, whenever that is: nobody who has motion off or who has pressed is kept waiting for either */
  const cues: Cue[] | null = won ? [{ sound: "round", slot: "number", atMs: hurried || still() ? 0 : times[last] - landMs({ sound: "round", slot: "number", atMs: 0 }) }] : null;
  useSoundCues(cues);
  useHapticCues(cues ? hapticsForCues(cues) : null);

  const facts = [{ value: verdict.answered.score, label: "for answering me" }, { value: verdict.composed.score, label: "for staying steady" }];
  const lands = !hurried && numberIn ? "land" : "";
  return (
    <>
      <div data-verdict={won ? "held" : "given"} className="flex flex-1 flex-col" style={{ padding: `${TOP} var(--gutter) 0`, minHeight: 0 }}>
        <h1 ref={head} tabIndex={-1} className="sr-only">The verdict</h1>
        <p className="sr-only" role="status">{numberIn ? `${title}. ${score} out of 100 for holding your side, ${facts.map((f) => `${f.value} ${f.label}`).join(", ")}.` : ""}</p>
        {/* what it is about, until it is settled; and then how it went, in the same place */}
        <div aria-hidden="true" className="relative" style={{ marginTop: "min(14px, 1.4cqh)" }}>
          {numberIn ? null : <div className="rise" style={{ position: "absolute", inset: "0 0 auto" }}><p className="topic" data-size="m">{claim}</p><p className="tip" style={{ marginTop: "min(8px, 0.9cqh)" }}>{sides}</p></div>}
          <div key={numberIn ? "in" : "out"} className={lands} style={{ transformOrigin: "0 40%", visibility: numberIn ? undefined : "hidden" }}>
            <p className="topic" data-size="m">{title}</p>
            <p className="huge" style={{ "--big": "min(150px, 18.5cqh, 40cqw)", color: "var(--go)", marginTop: "min(14px, 1.6cqh)" } as CSSProperties}><Reel to={score} /></p>
            <p className="score-under" data-up={won ? "" : undefined}>out of 100 for holding your side</p>
          </div>
        </div>
        <div className="flex-1" />
        <div className="tug" style={{ "--ground": ground / 100 } as CSSProperties}>
          <div ref={him} className="tug-him" aria-hidden="true"><span ref={body} className="block" style={{ transformOrigin: "50% 96%" }}><Demos pose={!over ? "focused" : won ? "pleased" : "neutral"} size="100%" /></span></div>
          <Line ref={row} bars={bars} to={Math.round((ground / 100) * SLOTS)} height="min(96px, 11cqh)" tone={over && won ? "var(--good-ink)" : undefined} label={`${score} of 100 is still yours`} />
        </div>
        <div style={{ minHeight: "min(98px, 12.4cqh)", margin: "min(18px, 2cqh) 0 4px" }}>
          <div className={factsIn && !hurried ? "rise" : ""} style={{ visibility: factsIn ? undefined : "hidden" }}>
            <div className="flex">{facts.map((f) => <p key={f.label} className="fact"><b className="text-ink">{f.value}</b>{f.label}</p>)}</div>
            {note}
          </div>
        </div>
      </div>
      <Foot><Go after={0} ready={ready} onClick={go}>Continue</Go></Foot>
    </>
  );
}
