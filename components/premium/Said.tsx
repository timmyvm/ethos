import type { ReactNode } from "react";

/**
 * The one line over a sheet's key that says what went wrong, or what is going on. It is
 * always there and empty until there is something to say, so when there is nothing on the
 * sheet moves for it, and nothing for sale goes under the key.
 */
export function Said({ wrong, news, look = "paywall-said" }: { wrong?: ReactNode; news?: ReactNode; look?: string }) {
  return (
    <p className="plan-said" data-look={look} data-wrong={wrong ? "" : undefined} role={wrong ? "alert" : "status"}>
      {wrong || news || null}
    </p>
  );
}
