import type { CSSProperties } from "react";
import { FIRST_PRICE_CENTS, LADDER_CENTS, formatAud } from "@/lib/pricing";

/** From this month on the price over the step would run off the end of the staircase, so it ends where the step ends instead of starting where it starts. */
const ENDS = 6;

/**
 * Your own plan, as the staircase it is on (components/premium/PriceLine.tsx is the one
 * that is pressed): a picture of the seven months, theirs the only step that is filled,
 * with what they pay standing on it. The price is said there and nowhere else. It is as
 * tall as it is given room to be.
 */
export function Steps({ at, cents, names, label, late = 0, className = "" }: {
  /** The month they are in, 1 to 7. */
  at: number;
  /** What they pay in it. */
  cents: number;
  /** What stands under each step ("Dec"). */
  names: readonly string[];
  /** The picture in a sentence. */
  label: string;
  /** ms before the steps stand up. */
  late?: number;
  className?: string;
}) {
  return (
    <div role="img" aria-label={label} className={`stairs ${className}`} style={{ "--late": `${late}ms` } as CSSProperties}>
      <div aria-hidden="true" className="stairs-bars">
        {LADDER_CENTS.map((step, i) => (
          <span key={i} data-month={i + 1} data-state={i + 1 < at ? "paid" : i + 1 === at ? "now" : "next"} style={{ "--h": `${((step / FIRST_PRICE_CENTS) * 100).toFixed(2)}%`, "--i": i } as CSSProperties}>
            {i + 1 === at ? <b data-ends={at >= ENDS ? "" : undefined} style={{ "--one": `${(100 / (step / 100)).toFixed(2)}%` } as CSSProperties}>{formatAud(cents)}</b> : null}
          </span>
        ))}
      </div>
      <div aria-hidden="true" className="months-names">
        {names.map((name, i) => <span key={i} data-on={i + 1 === at ? "" : undefined}>{name}</span>)}
      </div>
    </div>
  );
}
