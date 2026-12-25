"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { PutYourName } from "@/components/account/PutYourName";
import { arriveStep } from "@/components/press/carry";
import { Flow, FlowBar } from "@/components/press/Flow";
import { forgetScored, nothingToSign, onlyLooks, readAccountState, saidLater } from "@/lib/account-gate";
import { NEXT_ONE } from "@/lib/auth-words";
import { fetchReps, heldReps, type RepRow } from "@/lib/client-data";
import { grooveFor, isOnRecord } from "@/lib/life";
import type { Groove } from "@/lib/record";
import { nextFrom } from "@/lib/use-paywall-return";

/**
 * "Put your name on it", on its own: what somebody with one recording and no
 * account comes to when they open the app again, or go to make another
 * (lib/account-gate.ts). It is the screen the results end on, about the same
 * recording, and it goes on to wherever they were going.
 *
 * Later is offered once. After that there is a way back to what they can look
 * at, and the line says why they are here.
 *
 * From Today it is the same record, come up close: so what is held of it on this phone is
 * drawn in the first frame, and it comes from where it was (components/press/carry.ts).
 */
const theirs = (rows: readonly RepRow[]) => { const on = rows.filter(isOnRecord); return on.length ? { score: on[0].ethos_index, groove: grooveFor(on[0]) } : null; };

export default function NamePage() {
  const router = useRouter();
  const [at, setAt] = useState<{ next: string } | null>(null);
  /** Later is still to be said. Read before anything is painted, because without it there is a cross, and the words stand under that. */
  const [later, setLater] = useState(true);
  const [take, setTake] = useState<{ score: number | null; groove: Groove | null }>({ score: null, groove: null });
  const flow = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    setLater(!saidLater());
    const held = theirs(heldReps() ?? []);
    if (held) setTake(held);
    queueMicrotask(() => arriveStep(flow.current));
  }, []);

  useEffect(() => {
    let live = true;
    const next = nextFrom(window.location.search) ?? "/";
    void readAccountState().then((state) => {
      if (!live) return;
      if (nothingToSign(state, null)) return router.replace(next);
      setAt({ next });
      if (!state) return;
      void fetchReps().then((rows) => {
        const it = theirs(rows);
        if (!live) return;
        /* They have deleted it. This phone goes back to never having heard one scored, and the gate lets them make it again. */
        if (nothingToSign(state, it ? 1 : 0)) { forgetScored(); return router.replace(next); }
        if (it) setTake(it);
      }, () => {});
    });
    return () => { live = false; };
  }, [router]);

  /* The server draws the record and the question, and what there is to press comes with who this is. */
  const { next } = at ?? { next: "/" };
  const looks = onlyLooks(next);
  const leave = () => router.replace(looks ? next : "/");
  return (
    <Flow ref={flow}>
      {/* over the page and not above it: at the end of the results there is no bar, and it is the same screen at the same height */}
      {later ? null : <div className="absolute inset-x-0 top-0 z-[2]"><FlowBar onClose={leave} /></div>}
      <PutYourName waiting={!at} score={take.score} groove={take.groove} returnTo={next} line={later ? undefined : NEXT_ONE} onLater={later ? leave : undefined} />
    </Flow>
  );
}
