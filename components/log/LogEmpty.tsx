import type { ReactNode } from "react";
import { Demos } from "@/components/demos/Demos";
import { Line } from "@/components/press/Line";

/**
 * A side of the Log with nothing on it yet: what will be there, the line with
 * nobody's voice in it, and Demos asleep on the one key that starts it. He goes
 * down with it when it is pressed, because he is lying on it.
 *
 * The page is as tall as the phone, so the key stands where a thumb is, over the
 * tabs, on a phone of any height.
 */
export function LogEmpty({ title, body, children }: { title: string; body: string; /** the key */ children: ReactNode }) {
  return (
    <div className="log-empty" data-look="log-empty">
      <h2 className="text-title">{title}</h2>
      <p className="mt-2 max-w-[30ch] text-balance text-read text-ink-2">{body}</p>
      <Line bars={[]} to={0} height={40} className="mt-6" />
      <div className="log-bed">
        <div className="log-asleep"><Demos pose="asleep" size="min(168px, 20dvh)" /></div>
        {children}
      </div>
    </div>
  );
}
