"use client";

import { useEffect, useRef, useState } from "react";
import { Choices } from "@/components/press/Choices";
import { Foot, TOP } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { Stand } from "@/components/press/Stand";
import { TesterChip } from "@/components/tester/TesterChip";
import { FELT_COPY } from "@/content/tester";
import type { Felt } from "@/lib/tester";

/** One, two or three of three bars: the scale, drawn, so the three answers read as one. */
const Mark = ({ level }: { level: number }) => <svg viewBox="0 0 22 16" aria-hidden="true" style={{ width: "100%", height: "100%", padding: 4 }}>{[0, 1, 2].map((b) => <rect key={b} x={b * 8} y={10 - b * 5} width="6" height={6 + b * 5} rx="1.6" fill={b < level ? "currentColor" : "var(--off)"} />)}</svg>;

/**
 * How it felt (migration 0022, docs/testers.md), asked of a friend testing the
 * scores before any number is on the screen, so none of them can lean on the
 * answer. One tap answers and goes on, and Skip goes on without one. They are
 * answers and never the orange key: the question is the test's, not the app's.
 */
export function FeltCheck({ onAnswer }: { onAnswer: (felt: Felt | null) => void }) {
  const [picked, setPicked] = useState<Felt | null>(null);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, []);
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto" style={{ padding: `${TOP} var(--gutter) 18px` }}>
        <div style={{ marginTop: "min(14px, 1.6cqh)" }}><TesterChip /></div>
        <h1 ref={head} tabIndex={-1} id="felt-question" className="topic" style={{ marginTop: 10, outline: "none" }}>{FELT_COPY.question}</h1>
        <p className="tip" style={{ margin: "8px 0 min(28px, 3.4cqh)" }}>{FELT_COPY.line}</p>
        <Choices label={FELT_COPY.question} value={picked ? [picked] : []} onPick={(id) => { if (picked) return; setPicked(id as Felt); onAnswer(id as Felt); }} options={FELT_COPY.options.map((o, i) => ({ id: o.value, label: o.label, art: <Mark level={i + 1} /> }))} />
        <Stand pose="listen" />
      </div>
      <Foot><Key tone="quiet" onClick={() => onAnswer(null)}>{FELT_COPY.skip}</Key></Foot>
    </>
  );
}
