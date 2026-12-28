"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { Key } from "@/components/press/Key";
import { Results } from "@/components/result/ResultFlow";
import { aTail, useSendIt } from "@/components/result/send-it";
import { computeMetrics, type Word } from "@/lib/metrics";

/** The parts of a result, on their own. `?of=score` is the score arriving, as it does after a recording, without one having to be made (scripts/check-score.mjs); `?of=tails` what is handed to the phone's own share sheet, his tail at every length. The boss is on /workbench/games. */
const SAID = "So the thing about habits is, um, they compound. You do the small version every day and, like, it builds on its own. Some days it is nothing. Some days I read it back and I cannot believe it. Um, the mistake people make is waiting to feel ready, and ready is a feeling that shows up after you start.";
function heard(): { transcript: string; words: Word[]; metrics: ReturnType<typeof computeMetrics> } {
  let t = 0.5;
  const words = SAID.split(" ").map((word) => { const w = { word, start: Math.round(t * 100) / 100, end: Math.round((t + 0.32) * 100) / 100 }; t += 0.4 + (/[.?!]$/.test(word) ? 1 : 0); return w; });
  return { transcript: SAID, words, metrics: { ...computeMetrics(words, Math.ceil(t)), stars: 2 } };
}
function Arriving() {
  const [it] = useState(heard);
  const over = useSearchParams().get("score");
  const result = { ...it, tier1: { pause: 72, fillers: 55, repairs: 44, pace: 93, range: 66 }, anchors: { hedgeCount: 0, restartCount: 1 }, coach: null, ethosIndex: over === "none" ? null : 746, previousIndex: 662, repId: null, scorable: true, judged: { ran: true, unlimited: false, remaining: 2, capped: over === "none" }, xp: 0, xpMultiplier: 1, mods: [], accuracy: null, round: null } as unknown as ComponentProps<typeof Results>["result"];
  return (
    <Results
      result={result} config={{ lessonId: "topic:bench", kind: "daily" } as unknown as ComponentProps<typeof Results>["config"]} bests={[]} rulesNote={null} presence={null} tester={null} resultKey={null} wave={[]} clipUrl={null} audioUrl={null}
      premium={false} coined={0} comeback={false} rideTo={null} plateau={null} anonymous={false} repCountBefore={12} line={643} takesBefore={1} streakNow={3} repair={null} repsNow={[]} spineNow={[]} settled firstToday={false} cueBefore={null} onCue={() => {}} say={null} startedAt={Date.UTC(2026, 11, 25, 9)} walkRows={null}
      streakMoment={null} onStreakShown={() => {}} onUpgrade={() => {}} onRetake={() => {}} lost={null} support={false}
    />
  );
}
const One = ({ days }: { days: number }) => { const send = useSendIt(() => aTail({ days })); return <Key tone="plain" data-days={days} disabled={!send} onClick={() => send?.()}>{days}</Key>; };
const BENCH: Record<string, () => ReactNode> = {
  score: () => <Arriving />,
  tails: () => <div className="grid gap-2 p-6">{[3, 5, 7, 12, 13, 30, 100, 365].map((d) => <One key={d} days={d} />)}</div>,
};
/* as after a recording: there is no page of it before the phone has made one */
function Bench() {
  const of = useSearchParams().get("of") ?? "score", [here, setHere] = useState(false);
  useEffect(() => setHere(true), []);
  return here ? (BENCH[of] ?? BENCH.score)() : null;
}
export default function Page() { return <Suspense><Bench /></Suspense>; }
