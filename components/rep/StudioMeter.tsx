"use client";

import { useEffect, useRef } from "react";

/** Idle heights, a calm studio line. Live, each bar follows the mic. */
const IDLE = [18, 28, 22, 36, 30, 44, 34, 48, 40, 52, 38, 46, 32, 42, 26, 34, 20, 28, 16, 22];

/**
 * The middle of the recorder and the boss: a studio meter, not a mascot.
 * Idle it sits still. While the mic is open it reads the level the recorder already keeps.
 */
export function StudioMeter({ live = false, level, says }: { live?: boolean; level?: () => number; says?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!live || !level) return;
    let id = 0;
    const tick = () => {
      const loud = Math.max(0, Math.min(1, level()));
      const bars = box.current?.querySelectorAll("i");
      bars?.forEach((bar, i) => {
        const wave = 0.35 + 0.65 * Math.abs(Math.sin(i * 0.7 + loud * 8));
        (bar as HTMLElement).style.height = `${Math.round(10 + loud * 54 * wave)}px`;
      });
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [live, level]);
  return (
    <div ref={box} className="studio" data-live={live ? "" : undefined} aria-hidden="true">
      <div className="studio-bars">
        {IDLE.map((h, i) => <i key={i} style={{ height: live ? 12 : h }} />)}
      </div>
      {says ? <p className="studio-says">{says}</p> : null}
    </div>
  );
}
