import type { ReactNode } from "react";
import { Demos, type DemosPose } from "./Demos";

/**
 * Demos on top of the thing you press. He stands on it, sits on it or sleeps on
 * it, and when it goes down he goes down with it: one more thing that shows a
 * key is a key. Press him and he answers by himself, and the key stays up. For a
 * page with nothing on it but him and the way out of it.
 *
 *   <OnKey pose="asleep"><KeyLink href="/">Back to Today</KeyLink></OnKey>
 */
export function OnKey({ pose, open, size = "min(280px, 72%)", className = "", children }: { pose: DemosPose; /** his letter's flap is up (`pose="letter"`) */ open?: boolean; /** his width */ size?: number | string; className?: string; /** the key, and anything under it */ children: ReactNode }) {
  return (
    <div className={`on-key ${className}`}>
      <span className="on-key-him" style={{ width: size }}><Demos pose={pose} open={open} size="100%" /></span>
      {children}
    </div>
  );
}
