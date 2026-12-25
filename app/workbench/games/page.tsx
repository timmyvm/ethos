"use client";

/** How a boss can end, one at a time: /workbench/games?see=lost, all, beaten, none, wrong, unchecked, long. The app answers it with a 404. */

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { BossRound } from "@/components/games/BossRound";
import { Flow } from "@/components/press/Flow";
import { fightOf } from "@/lib/boss-fight";
import { COLD_TOPICS } from "@/lib/cold-topics";
import { listedPoints } from "@/lib/result-boss";

const QUOTES = ["every few years the water in the middle of the Pacific gets warm, um, and nobody", "the wind drops and all that warm water goes east, and then the weather goes strange everywhere at once, floods in one place and no rain at all in another", "it was fishermen in Peru who named it", "the cold half is La Niña and all of it together is ENSO", "it comes every two to seven years"];
const ENDS: Record<string, { topic?: string; covered: number[]; index: number | null; last: number | null; beaten: boolean; wrong?: boolean; none?: boolean }> = {
  lost: { covered: [0, 1, 2, 4], index: 602, last: null, beaten: false },
  two: { covered: [0, 3], index: 602, last: 700, beaten: false },
  first: { covered: [1, 2, 3, 4], index: 602, last: 700, beaten: false },
  all: { covered: [0, 1, 2, 3, 4], index: 640, last: 700, beaten: true },
  beaten: { covered: [0, 1, 2, 4], index: 748, last: 648, beaten: true },
  none: { covered: [], index: 480, last: null, beaten: false },
  wrong: { covered: [0, 1, 3], index: 602, last: null, beaten: false, wrong: true },
  long: { topic: "gps", covered: [0, 2, 3], index: 602, last: null, beaten: false, wrong: true },
  unchecked: { covered: [], index: 640, last: 621, beaten: true, none: true },
};

function Bench() {
  const see = useSearchParams().get("see") ?? "lost";
  const [n, setN] = useState(0);
  const e = ENDS[see] ?? ENDS.lost;
  const topic = COLD_TOPICS.find((t) => t.id === (e.topic ?? "el-nino"))!;
  const claims = [...e.covered.map((i) => ({ quote: QUOTES[i % QUOTES.length], verdict: "supported", hedged: false, why: "", point: i })), ...(e.wrong ? [{ quote: "it peaks in the middle of the summer", verdict: "contradicted", hedged: true, why: "It peaks near Christmas.", point: 2 }] : [])];
  const checked = { covered: e.covered, claims };
  const fight = e.none ? null : { ...fightOf({ checked, truth: topic.told, words: null }) };
  if (fight) fight.points = fight.points.map((p, i) => ({ ...p, at: p.covered ? { from: i, until: i + 1 } : null }));
  return <Flow key={`${see}${n}`}><BossRound topic={topic.title} fight={fight} of={topic.told.length} listed={fight ? listedPoints(fight, claims) : null} index={e.index} last={e.last} beaten={e.beaten} repId="bench" go={{ label: "Continue", onClick: () => setN(n + 1) }} /></Flow>;
}

export default function GamesBench() {
  return <Suspense><Bench /></Suspense>;
}
