import type { CSSProperties } from "react";
import { formatBare } from "@/lib/pricing";
import { RollNumber } from "./RollNumber";

/**
 * Every price of ours (lib/pricing.ts): "A$" a step down, then the figure. `roll`: when
 * it changes, the places that changed turn from the price it was to the price it is, so
 * no other price is ever on the screen on the way (the kit's `Reel` passes wrong digits,
 * which is right for a number arriving and wrong for money).
 */
const PX = { s: 19, m: 28, l: 46, xl: 64 } as const;
export function Price({ cents, size = "l", roll = false }: { cents: number; size?: keyof typeof PX; roll?: boolean }) {
  return (
    <span className="price" style={{ "--row": `${PX[size]}px` } as CSSProperties}>
      <span className="cur">A$</span>
      {roll ? <RollNumber text={formatBare(cents)} value={cents} /> : formatBare(cents)}
    </span>
  );
}
