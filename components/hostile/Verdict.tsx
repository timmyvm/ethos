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
import { FlowBar, Foot, Go } from "@/components/press/Flow";
import { Line, SENTENCE, SLOTS } from "@/components/press/Line";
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

/** how much of him is on their side of where it has got to (`.tug-him`) */
const STANDS = 0.2;

export function Verdict({ verdict, claim, sides, bars, seen = false, go, note, onLeave, leaveLabel }: { verdict: HostileVerdict; /** what they were pushing about, and who was on which side of it, until it is settled */ claim: string; sides: string; /** all three of theirs, as the line he has just been standing on */ bars?: readonly number[]; /** they have watched it already, and have come back to it: it stands as it ended */ seen?: boolean; go: () => void; /** whose read this is */ note: ReactNode; onLeave: () => void; leaveLabel: string }) {
  const { score, won, title } = outcome(verdict);
  const moves = useMemo(() => tug(score), [score]);
  const times = useMemo(() => {
    const at = moves.map((_, i) => FIRST + i * EACH);
    const number = at[at.length - 1] + NUMBER;
    return [...at, number, number + FACTS, number + FACTS + KEY];
  }, [moves]);
  const show = useShow(seen ? null : times);
  const [n, hurried] = seen ? [times.length, true] : [show.n, show.hurried];
  const last = moves.length;
  const [over, numberIn, factsIn, ready] = [n >= last, n > last, n > last + 1, n > last + 2];
  const ground = n === 0 ? 100 : moves[Math.min(n, last) - 1];

  const to = Math.round((ground / 100) * SLOTS);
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

  /* He stands on the line: on the dots, or on whatever of theirs is still up under his feet, or under all of him once he has sat down. */
  useLayoutEffect(() => {
    const el = him.current, line = row.current;
    if (!el || !line) return;
    const [w, across] = [el.offsetWidth, line.offsetWidth];
    const middle = Math.min(across - w + 8, Math.max(-8, (ground / 100) * across - w * STANDS)) + w * 0.495;
    const half = w * (over && won ? 0.27 : 0.14);
    const under = Array.from({ length: SLOTS }, (_, i) => i).filter((i) => i < to && Math.abs((i + 0.5) * (across / SLOTS) - middle) < half);
    el.style.setProperty("--lift", String(Math.max(0, ...under.map((i) => (bars ?? SENTENCE)[i] ?? 0))));
  }, [ground, to, over, won, bars]);

  /* with the number, whenever that is: nobody who has motion off or who has pressed is kept waiting for either */
  const cues: Cue[] | null = won && !seen ? [{ sound: "round", slot: "number", atMs: hurried || still() ? 0 : times[last] - landMs({ sound: "round", slot: "number", atMs: 0 }) }] : null;
  useSoundCues(cues);
  useHapticCues(cues ? hapticsForCues(cues) : null);

  const facts = [{ value: verdict.answered.score, label: "for answering me" }, { value: verdict.composed.score, label: "for staying steady" }];
  const lands = !hurried && numberIn ? "land" : "";
  return (
    <>
      <FlowBar onClose={onLeave} label={leaveLabel} />
      <div data-verdict={won ? "held" : "given"} className="flex flex-1 flex-col" style={{ padding: "min(10px, 1.2cqh) var(--gutter) 0", minHeight: 0 }}>
        <h1 ref={head} tabIndex={-1} className="sr-only">The verdict</h1>
        <p className="sr-only" role="status">{numberIn ? `${title}. ${score} out of 100, for holding your side. ${facts.map((f) => `${f.value} out of 100, ${f.label}`).join(". ")}.` : ""}</p>
        {/* what it is about, until it is settled; and then how it went, in the same place */}
        <div aria-hidden="true" className="relative">
          {numberIn ? null : <div className="rise" style={{ position: "absolute", inset: "0 0 auto", animationDelay: "110ms" }}><p className="hq-title">{claim}</p><p className="hq-under">{sides}</p></div>}
          <div key={numberIn ? "in" : "out"} className={lands} style={{ transformOrigin: "0 40%", visibility: numberIn ? undefined : "hidden" }}>
            <p className="under">{title}</p>
            <p className="huge" style={{ "--big": "min(92px, 12cqh)", marginTop: "min(14px, 1.6cqh)" } as CSSProperties}><Reel to={score} /></p>
            <p className="hq-under">out of 100, for holding your side</p>
          </div>
        </div>
        <div className="flex-1" />
        <div className="tug" style={{ "--ground": ground / 100 } as CSSProperties}>
          <div ref={him} className="tug-him" aria-hidden="true"><span ref={body} className="block" style={{ transformOrigin: "50% 96%" }}><Demos pose={!over ? "focused" : won ? "beaten" : "smug"} size="100%" /></span></div>
          <Line ref={row} bars={bars} to={to} height="var(--bars)" tone={over && won ? "var(--good-ink)" : undefined} label={`${score} of 100 is still yours`} />
        </div>
        <div style={{ minHeight: "min(98px, 12.4cqh)", margin: "min(18px, 2cqh) 0 4px" }}>
          <div className={factsIn && !hurried ? "rise" : ""} style={{ visibility: factsIn ? undefined : "hidden" }}>
            <div className="hq-facts">{facts.map((f) => <p key={f.label}><b>{f.value}</b>out of 100,<br />{f.label}</p>)}</div>
            <p className="hq-whose">{note}</p>
          </div>
        </div>
      </div>
      <Foot><Go after={0} ready={ready} onClick={go}>Continue</Go></Foot>
    </>
  );
}
