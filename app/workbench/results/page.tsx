"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import { Flow, Foot } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { BossRow, type BossAt } from "@/components/result/BossRow";
import type { DemosPose } from "@/components/demos/Demos";
import { aTail, useSendIt } from "@/components/result/send-it";

/** The parts of a result, on their own, so each can be looked at in every size. `?of=` says which. */
function Fight() {
  const [n, setN] = useState(0);
  const steps: { up: number[]; on: BossAt; pose: DemosPose }[] = [
    { up: [], on: 0, pose: "focused" }, { up: [0], on: 2, pose: "focused" }, { up: [0, 2], on: 3, pose: "focused" }, { up: [0, 2, 3], on: 1, pose: "focused" }, { up: [0, 2, 3], on: 1, pose: "smug" },
    { up: [0, 1, 2, 3], on: 4, pose: "focused" }, { up: [0, 1, 2, 3, 4], on: "front", pose: "beaten" },
  ];
  const s = steps[n % steps.length];
  return <Flow><div className="flex flex-1 flex-col justify-end" style={{ padding: "0 var(--gutter)" }}><BossRow of={5} {...s} /></div><Foot><Key onClick={() => setN(n + 1)}>Next</Key></Foot></Flow>;
}
const One = ({ days }: { days: number }) => { const send = useSendIt(() => aTail({ days })); return <Key tone="plain" data-days={days} disabled={!send} onClick={() => send?.()}>{days}</Key>; };
const BENCH: Record<string, () => ReactNode> = {
  tails: () => <div className="grid gap-2 p-6">{[3, 5, 7, 12, 13, 30, 100, 365].map((d) => <One key={d} days={d} />)}</div>,
  fight: () => <Fight />,
  rows: () => (
    <Flow><div className="flex-1 overflow-y-auto" style={{ padding: "80px var(--gutter) 0", display: "grid", gap: 28 }}>
      <BossRow of={5} tall={200} />
      <BossRow of={4} up={[0, 2]} on={1} pose="smug" />
      <BossRow of={6} up={[1]} on={5} pose="smug" />
      <BossRow of={5} up={[0, 1, 2, 3, 4]} on="front" pose="beaten" />
      <BossRow of={5} up={[0, 1, 3]} on={4} pose="beaten" />
    </div></Flow>
  ),
};
function Bench() { return (BENCH[useSearchParams().get("of") ?? "rows"] ?? BENCH.rows)(); }
export default function Page() { return <Suspense><Bench /></Suspense>; }
