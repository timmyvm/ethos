"use client";

/**
 * How it went, all of it on one page. The line is the ground they stood on, in a booth as every
 * line is, and he pushes: in from the far end, and they push him back, once for each thing he
 * asked. Where it stops is the verdict: everything still standing is theirs. If enough of it is, it
 * turns green, and he is delighted for them. If not, it is ground given and nothing worse: he has no
 * line about it and nothing sounds (#505).
 *
 * The number comes up over it, in the same booth. Then he goes to his own end of the line, and the
 * booth draws in round the three of them, him and the line and the number: what it stood on is what
 * he made of it, the one thing to do next time, because three would be none, and the three things
 * he was watching (Rows.tsx). That was a page of its own, with the only useful sentence on it,
 * behind a Continue and under the same three numbers again.
 *
 * The numbers are his read and never a measurement, so it says whose they are, once.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AiReport } from "@/components/AiReport";
import { Demos } from "@/components/demos/Demos";
import { useShow } from "@/components/press/beats";
import { boxOf, comeFrom, type Box } from "@/components/press/carry";
import { TOP } from "@/components/press/Flow";
import { Line, SENTENCE, SLOTS } from "@/components/press/Line";
import { Reel } from "@/components/press/Reel";
import { still } from "@/components/press/still";
import { Booth } from "@/components/rep/Room";
import { hapticsForCues } from "@/lib/haptic-cues";
import { haptic, preloadHaptics } from "@/lib/haptics";
import type { HostileVerdict } from "@/lib/hostile";
import type { Bank, Turn } from "@/lib/hostile-held";
import { bestYet, nextTime, notesOf, outcome, tug } from "@/lib/hostile-view";
import { landMs, type Cue } from "@/lib/sound-recipes";
import { useHapticCues } from "@/lib/use-haptic-cues";
import { useSoundCues } from "@/lib/use-sound-cues";
import { glide } from "./moves";
import { Opening, Rows, Scrolls } from "./Rows";

/** The first push, once he and the line are where they are going; one push to the next; and then what it comes to, a beat at a time: the number, what he makes of it, the way on. */
const [FIRST, EACH, NUMBER, NOTES, KEY] = [560, 400, 420, 900, 380];
/** how much of him is on their side of where it has got to (`.tug-him`) */
const STANDS = 0.2;
/** More letters than this and the one thing to do is set a step smaller, so that the three numbers under it are on the page with it. */
const LONG = 90;

export function Verdict({ verdict, claim, sides, bars, said, past, bank, onBankAgain, seen = false, bare, foot }: {
  verdict: HostileVerdict;
  /** what they were pushing about, and who was on which side of it, until it is settled */
  claim: string;
  sides: string;
  /** all three of theirs, as the line he has just been standing on */
  bars?: readonly number[];
  said: readonly Turn[];
  /** the most they have ever held before this one, or null */
  past: number | null;
  bank: Bank | null;
  onBankAgain: () => void;
  /** they have watched it already, and have come back to it: it stands as it ended */
  seen?: boolean;
  /** nothing on him of what they have bought (Demos.tsx) */
  bare?: boolean;
  /** the way on, and the way out under it, as soon as it is `ready` */
  foot: (ready: boolean) => ReactNode;
}) {
  const { score, won, title } = outcome(verdict);
  const moves = useMemo(() => tug(score), [score]);
  const times = useMemo(() => {
    const at = moves.map((_, i) => FIRST + i * EACH);
    const number = at[at.length - 1] + NUMBER;
    return [...at, number, number + NOTES, number + NOTES + KEY];
  }, [moves]);
  const show = useShow(seen ? null : times);
  const [n, hurried] = seen ? [times.length, true] : [show.n, show.hurried];
  const last = moves.length;
  const [over, numberIn, ready] = [n >= last, n > last, n > last + 2];
  const ground = n === 0 ? 100 : moves[Math.min(n, last) - 1];
  const [told, setTold] = useState(seen);
  const him = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLSpanElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const number = useRef<HTMLDivElement>(null);
  /* The booth draws in (its edges are its own to move: components/rep/Room.tsx), and he, the line and the number go from where they stood in it, so where that was is noted in the frame before. */
  const were = useRef<(Box | null)[]>([]);
  useEffect(() => {
    if (n <= last + 1 || told) return;
    were.current = [him, row, number].map((el) => el.current && boxOf(el.current));
    setTold(true);
  }, [n, last, told]);
  useLayoutEffect(() => {
    const was = were.current;
    were.current = [];
    if (told && !still()) [him, row, number].forEach((el, i) => { const from = was[i]; if (el.current && from) glide(el.current, from); });
  }, [told]);

  const to = Math.round((ground / 100) * SLOTS);
  const head = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { comeFrom("line", row.current); if (!seen) comeFrom("him", him.current?.querySelector<HTMLElement>(".demos") ?? null); }, [seen]);
  useEffect(() => { head.current?.focus({ preventScroll: true }); preloadHaptics(["roundWon"]); }, []);
  /* He puts his back into it, and is put back; and each of those is felt. */
  useEffect(() => {
    if (n === 0 || n > last || hurried || still()) return;
    haptic("detent");
    const lean = n % 2 ? -9 : 7;
    body.current?.animate([{ transform: "none" }, { transform: `rotate(${lean}deg)`, offset: 0.3 }, { transform: `rotate(${lean * 0.6}deg)`, offset: 0.62 }, { transform: "none" }], { duration: EACH, easing: "ease-out" });
  }, [n, last, hurried]);

  /* He stands on the line: on the dots, or on whatever of theirs is still up under his feet, or under all of him once he has sat down. Once it is settled he is at his own end of it. */
  useLayoutEffect(() => {
    const el = him.current, line = row.current;
    if (!el || !line) return;
    const [w, across] = [el.offsetWidth, line.offsetWidth], end = across - w + 8;
    const middle = (told ? end : Math.min(end, Math.max(-8, (ground / 100) * across - w * STANDS))) + w * 0.495;
    const half = w * (over && won ? 0.27 : 0.14);
    const under = Array.from({ length: SLOTS }, (_, i) => i).filter((i) => i < to && Math.abs((i + 0.5) * (across / SLOTS) - middle) < half);
    el.style.setProperty("--lift", String(Math.max(0, ...under.map((i) => (bars ?? SENTENCE)[i] ?? 0))));
  }, [ground, to, over, won, bars, told]);

  /* with the number, whenever that is: nobody who has motion off or who has pressed is kept waiting for either */
  const cues: Cue[] | null = won && !seen ? [{ sound: "round", slot: "number", atMs: hurried || still() ? 0 : times[last] - landMs({ sound: "round", slot: "number", atMs: 0 }) }] : null;
  useSoundCues(cues);
  useHapticCues(cues ? hapticsForCues(cues) : null);

  /* the opening knows the second each word was said at, once it is in the Log */
  const words = bank?.stored?.take.words ?? null;
  const notes = useMemo(() => notesOf(verdict, said.map((s, i) => (i === 0 ? { ...s, words } : s))), [verdict, said, words]);
  const best = bestYet(score, past), advice = nextTime(notes);
  const lands = !hurried && numberIn ? "land" : "";
  return (
    <div data-verdict={won ? "held" : "given"} data-told={told ? "" : undefined} className="flow-stands hq-went" style={{ paddingTop: TOP }}>
      <Scrolls>
        <h1 ref={head} tabIndex={-1} className="sr-only">The verdict</h1>
        <p className="sr-only" role="status">{numberIn ? `${title}. ${score} out of 100.${best ? ` ${best}.` : ""} ${advice}` : ""}</p>
        {/* what it is about, until it is settled; and then how it went, in the same place and as tall as the taller of the two, so the booth under them stays where it is */}
        <div aria-hidden="true" className="hq-said">
          {told ? null : <div className="rise" style={{ visibility: numberIn ? "hidden" : undefined, animationDelay: "110ms" }}><p className="hq-title">{claim}</p><p className="hq-under">{sides}</p></div>}
          <p key={numberIn ? "in" : "out"} className={`hq-how ${lands}`} style={{ transformOrigin: "0 40%", visibility: numberIn ? undefined : "hidden" }}>{title}</p>
        </div>
        <Booth className="hq-booth" rings>
          <div ref={number} aria-hidden="true">
            <div key={numberIn ? "in" : "out"} className={lands} style={{ transformOrigin: "0 40%", visibility: numberIn ? undefined : "hidden" }}>
              <p className="hq-number"><span className="huge"><Reel to={score} /></span><span className="cap">out of 100</span></p>
              {best ? <p className="hq-best">{best}</p> : null}
            </div>
          </div>
          <div className="tug" style={{ "--ground": ground / 100 } as CSSProperties}>
            <div ref={him} className="tug-him" aria-hidden="true"><span ref={body} className="block" style={{ transformOrigin: "50% 96%" }}><Demos pose={!over ? "focused" : won ? "beaten" : "smug"} size="100%" bare={bare} /></span></div>
            <Line ref={row} bars={bars} to={to} height="var(--bars)" tone={over && won ? "var(--good-ink)" : undefined} label={`${score} of 100 is still yours`} />
          </div>
        </Booth>
        {told ? (
          <div className={hurried ? "" : "rise"}>
            <p className="hq-advice" data-long={advice.length > LONG ? "" : undefined}>{advice}</p>
            <Rows notes={notes} said={said} />
            <Opening bank={bank} onAgain={onBankAgain} />
            <p className="hq-whose">AI-generated feedback. <AiReport where="Hostile Q&A, the verdict" id={bank?.stored?.take.repId ?? null} /></p>
          </div>
        ) : null}
      </Scrolls>
      {foot(ready)}
    </div>
  );
}
