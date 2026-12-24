import type { CSSProperties } from "react";

/**
 * A number arriving: a reel, not a counter. Each place rolls up out of nothing past
 * two wrong digits and stops, the last place first, in a quarter of a second. What
 * comes after it waits for it (lib/score-show.ts `reelMs`).
 */
export function Reel({ to }: { to: number }) {
  const digits = [...String(to)];
  return (
    <span className="reel">
      <span className="sr-only">{to}</span>
      {digits.map((d, i) => (
        <span key={i} aria-hidden="true" style={{ "--i": digits.length - 1 - i } as CSSProperties}>
          {d}<i>{["", (Number(d) + 4) % 10, (Number(d) + 7) % 10, d].map((x, k) => <span key={k}>{x}</span>)}</i>
        </span>
      ))}
    </span>
  );
}
