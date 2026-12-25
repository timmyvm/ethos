import type { ReactNode } from "react";
import type { DemosPose } from "@/components/demos/Demos";
import { StandsOn } from "@/components/ui/StandsOn";

/**
 * A side of the Log with nothing on it yet: what will be there, and Demos on the one key
 * that starts it, in all the room that is left. The title and the two halves over it stay
 * where they are on every page of the Log, so turning from one half to the other moves
 * nothing but this.
 */
export function LogEmpty({ title, body, pose, children }: { title: string; /** a line, or the one recording there is, which waits */ body: ReactNode; pose: DemosPose; /** the key */ children: ReactNode }) {
  return (
    <div className="log-empty" data-look="log-empty">
      <h2 className="text-title">{title}</h2>
      {typeof body === "string" ? <p className="mt-1 text-body text-ink-2">{body}</p> : body}
      <StandsOn pose={pose}>{children}</StandsOn>
    </div>
  );
}
