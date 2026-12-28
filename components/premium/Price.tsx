import { formatBare } from "@/lib/pricing";
import { RollNumber } from "./RollNumber";

/**
 * A price of ours by itself, as big as a price gets (the month it drops,
 * lib/pricing.ts): "A$" a step down, then the figure. `roll`: when it changes, the
 * places that changed turn from the price it was to the price it is, so no other price
 * is ever on the screen on the way (the kit's `Reel` passes wrong digits, which is right
 * for a number arriving and wrong for money).
 */
export function Price({ cents, roll = false }: { cents: number; roll?: boolean }) {
  return (
    <span className="price">
      <span className="cur">A$</span>
      {roll ? <RollNumber text={formatBare(cents)} value={cents} /> : formatBare(cents)}
    </span>
  );
}
