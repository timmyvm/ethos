"use client";

import { useCallback, useLayoutEffect, useState, type ReactNode } from "react";
import { Ask } from "@/components/press/Bubble";
import { Choices, type Option } from "@/components/press/Choices";
import type { DemosPose } from "@/components/demos/Demos";
import { BackLink } from "@/components/ui/ScreenHeader";
import { ErrorLine } from "@/components/ui/ErrorState";
import { syncOnboarding } from "@/lib/answers-sync";

/**
 * One of the first run's questions, asked again so it can be answered
 * differently. It is the same question, in the same words, with the same
 * answers, on the same page: he asks, and leans on the first of them.
 *
 * There is no Save. An answer is kept as it is pressed: this phone has it at
 * once, because every screen reads it from here, and the account hears it next
 * (lib/answers-sync.ts). Only where that did not work is anything said about it.
 *
 * It says what the answer does under the answers (`children`), and never that
 * they should have picked another.
 */
export function AnswerPicker({ title, say, pose = "count", count, options, value, onPick, children }: {
  /** what the page is called, for somebody who cannot see him ask */
  title: string;
  say: string;
  pose?: DemosPose;
  /** what his counter says */
  count?: number;
  options: Option[];
  value: string | null;
  /** keeps it on this phone */
  onPick: (id: string) => void;
  children?: ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  const [beat, setBeat] = useState(0);

  const push = useCallback(async () => {
    const after = await syncOnboarding().catch(() => null);
    /* Somebody still in the first run keeps its answers on the phone, and they go up when it is over. */
    setFailed(!(after && (after.synced || !after.done)));
  }, []);

  function pick(id: string) {
    if (id === value) return;
    onPick(id);
    setBeat((n) => n + 1);
    void push();
  }

  return (
    <>
      <h1 className="sr-only">{title}</h1>
      <div className="pb-2 pt-2.5"><Ask say={say} pose={pose} count={count} beat={beat} /></div>
      <div className="relative"><Choices label={say.replace(/\n/g, " ")} options={options} value={value === null ? [] : [value]} onPick={pick} /></div>
      {failed ? <ErrorLine className="mt-5" onRetry={() => void push()}>Kept on this phone. It didn’t reach your account.</ErrorLine> : children ? <p className="mt-5 text-body text-pretty text-ink-2">{children}</p> : null}
    </>
  );
}

/** The page round it: the bar's own geometry, with a way back and no title, because he says it. */
export function AskedPage({ back, children }: { back: { href: string; label: string }; children: ReactNode }) {
  return (
    <main className="px-4 pb-[var(--nav-clear)] pt-[var(--safe-t)]">
      <div className="flex h-12 items-center"><BackLink href={back.href} label={back.label} /></div>
      {children}
    </main>
  );
}

/** An answer that lives on the phone: null in the page the server sent, and there before the first paint after it wakes. */
export function useKept<T>(read: () => T): [T | null, (v: T) => void] {
  const [v, setV] = useState<T | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => setV(read()), []);
  return [v, setV];
}
