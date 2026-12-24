"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PutYourName } from "@/components/account/PutYourName";
import { Flow, FlowBar } from "@/components/press/Flow";
import { forgetScored, nothingToSign, onlyLooks, readAccountState, saidLater } from "@/lib/account-gate";
import { fetchReps } from "@/lib/client-data";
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
 */
export default function NamePage() {
  const router = useRouter();
  const [at, setAt] = useState<{ next: string; later: boolean } | null>(null);
  const [take, setTake] = useState<{ score: number | null; groove: Groove | null }>({ score: null, groove: null });

  useEffect(() => {
    let live = true;
    const next = nextFrom(window.location.search) ?? "/";
    void readAccountState().then((state) => {
      if (!live) return;
      if (nothingToSign(state, null)) return router.replace(next);
      setAt({ next, later: !saidLater() });
      if (!state) return;
      void fetchReps().then((rows) => {
        const on = rows.filter(isOnRecord);
        if (!live) return;
        /* They have deleted it. This phone goes back to never having heard one scored, and the gate lets them make it again. */
        if (nothingToSign(state, on.length)) { forgetScored(); return router.replace(next); }
        setTake({ score: on[0].ethos_index, groove: grooveFor(on[0]) });
      }, () => {});
    });
    return () => { live = false; };
  }, [router]);

  /* The server draws the record and the question, and what there is to press comes with who this is. */
  const { next, later } = at ?? { next: "/", later: true };
  const looks = onlyLooks(next);
  const leave = () => router.replace(looks ? next : "/");
  return (
    <Flow>
      {/* over the page and not above it: at the end of the results there is no bar, and it is the same screen at the same height */}
      {later ? null : <div className="absolute inset-x-0 top-0 z-[2]"><FlowBar onClose={leave} /></div>}
      <PutYourName waiting={!at} score={take.score} groove={take.groove} returnTo={next} line={looks ? undefined : "An account keeps it. Then you can record the next one."} onLater={later ? leave : undefined} />
    </Flow>
  );
}
