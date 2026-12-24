import type { ReactNode } from "react";
import { art } from "@/components/press/art";
import type { Give, GiveId } from "@/lib/paywall-gives";

/** Each thing Premium gives has the picture it has everywhere else in the app. */
export const GIVE_ART: Record<GiveId, ReactNode> = {
  scored: art.paddle,
  video: art.camera,
  log: art.sleeve,
  skills: art.four,
  boss: art.boss,
  games: art.brief,
};

/** What Premium gives, a line each: on the web's sheet, the app's, and the one for somebody who has it (lib/paywall-gives.ts). */
export function Gives({ rows, className = "" }: { rows: readonly Give[]; className?: string }) {
  return (
    <ul data-look="paywall-benefits" className={`gives ${className}`}>
      {rows.map((r) => (
        <li key={r.id}>
          <span className="art" aria-hidden="true">{GIVE_ART[r.id]}</span>
          <span className="min-w-0">
            <b>{r.name}</b> <small>{r.more}</small>
          </span>
        </li>
      ))}
    </ul>
  );
}
