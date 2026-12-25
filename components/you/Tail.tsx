"use client";

import { useLayoutEffect, useState } from "react";
import { Demos } from "@/components/demos/Demos";
import { TailStrip } from "@/components/demos/TailSheet";
import type { TailRun } from "@/components/demos/tail-days";
import { strip } from "@/components/demos/tail-lies";
import { TapTick } from "@/components/ui/TapTick";
import { Skeleton } from "@/components/ui/Skeleton";
import { useWarm } from "@/lib/use-warm";
import { tailSays } from "@/lib/you";

const TALL = { height: 156, him: 120 } as const;
/** on a short phone, where the first of the skills has to be seen under it */
const SHORT = { height: 116, him: 90 } as const;

const isShort = () => window.innerHeight < 640;

/**
 * The days in a row, and nothing else on the page is as big: all of his tail, across it,
 * a gold stripe a day. It is one thing to press, it flicks as it goes down, and it opens
 * whole (components/demos/TailSheet.tsx). Before there is a gold one he has the four he
 * was born with, and the words say what puts the first one on.
 *
 * Until it is known he is there and his tail is dots, and where it did not come he is
 * holding the end of his own headphones: never a tail with nothing on it, which is what a
 * run that has ended looks like.
 */
export function Tail({ run, failed, onOpen }: { /** null is not known */ run: TailRun | null; failed: boolean; onOpen: () => void }) {
  /* taken as it is drawn where the page is not the server's, so a tab that comes in under a thumb is as tall as it will be */
  const warm = useWarm();
  const [size, setSize] = useState<{ height: number; him: number }>(() => (warm && isShort() ? SHORT : TALL));
  useLayoutEffect(() => { if (isShort()) setSize(SHORT); }, []);
  if (!run) {
    const { him } = strip(0, 361, size.height, size.him);
    return (
      <div className="you-tail" data-look="you-tail-coming" aria-busy={failed ? undefined : true}>
        <span className="tail-lies" style={{ height: size.height }} aria-hidden="true">
          <Skeleton className="you-tail-dots" style={{ left: him.x + him.size * 0.92, bottom: size.him * 0.13 }} />
          <span style={{ left: him.x, top: him.y }}><Demos pose={failed ? "unplugged" : "neutral"} size={him.size} days={-1} /></span>
        </span>
        <span className="you-tail-says" aria-hidden="true"><Skeleton type="text-lead" lines={[168]} /></span>
      </div>
    );
  }
  const { says, aside } = tailSays(run);
  return (
    <button type="button" className="you-tail" data-look="you-tail" data-press="" aria-haspopup="dialog" onClick={onOpen}>
      <TailStrip run={run} {...size} />
      <span className="you-tail-says" data-none={run.days ? undefined : ""}><b>{says}</b>{aside ? <span data-best={run.days >= run.best ? "" : undefined}>{aside}</span> : null}</span>
      <TapTick moment="tap" />
    </button>
  );
}
