"use client";

/**
 * The recorder before a word is said, laid out and never seen. The last screen of the
 * first run stands on the minute they are about to speak, exactly where it will be
 * (app/welcome/FirstRun.tsx), and how far down that is depends on the topic, on what is
 * said round it and on the phone. So it is asked of the recorder's own parts.
 */

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Flow, FlowBar } from "@/components/press/Flow";
import { boxOf, type Box } from "@/components/press/carry";
import { inAppBrowser } from "@/lib/in-app";
import { poolHere } from "@/lib/pool";
import { resolveRepConfig } from "@/lib/rep-config";
import { askOf, goalOf, overRecord, tipRooms } from "@/lib/rep-screen";
import { Minute, RecordKey, Topic, UnderKey } from "./Minute";

/** Where he will be, and every dot of the line under him. */
export interface Stands { him: Box; dots: Box[] }

export function Unsaid({ href, note, onPlace }: { /** the recorder they are going to (lib/welcome-steps.ts firstRecordingHref) */ href: string; /** what is said under the line meanwhile, over the key of the page he is on */ note: ReactNode; /** null where there is no room for one of them */ onPlace: (at: Stands | null) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const [config, ask, goal] = (() => {
    const q = new URL(href, "http://x").searchParams;
    const config = resolveRepConfig({ lesson: q.get("lesson"), topic: q.get("topic"), q: q.get("q"), premium: false, pool: poolHere() });
    return [config, askOf(config), goalOf(config, q.get("goal"))] as const;
  })();
  const place = useRef(onPlace);
  place.current = onPlace;
  useLayoutEffect(() => {
    const him = el.current?.querySelector(".demos"), dots = [...(el.current?.querySelector(".line")?.children ?? [])].map(boxOf);
    const under = el.current?.querySelector(".walk-under"), shelf = document.querySelector(".flow > .shelf");
    if (!him || !under || !shelf || !dots.length) return place.current(null);
    const stands = { him: boxOf(him), dots };
    place.current(stands.him.width && dots[0].top + boxOf(under).height <= boxOf(shelf).top ? stands : null);
  }, [href]);
  const tip = [ask.tip, ask.also].filter(Boolean).join(" ");
  return (
    <div ref={el} className="unsaid" inert aria-hidden="true">
      <Flow>
        <FlowBar />
        <Topic tip={tip} room={[ask.topic]} tipRoom={tipRooms(tip, goal, config.maxSeconds)}>{ask.topic}</Topic>
        <Minute seconds={0} end={goal} />
        <RecordKey state="off" over={overRecord({ inApp: inAppBrowser(navigator.userAgent) }).text} />
        <UnderKey />
        <div className="tip walk-note walk-under">{note}</div>
      </Flow>
    </div>
  );
}
