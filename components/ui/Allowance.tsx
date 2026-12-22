import { DAILY_GRANT } from "@/lib/metering";
import { SCORED_BACK, scoredToday } from "@/lib/allowance-copy";

/**
 * The allowance meter (the premium-states plan, S1): one pattern for
 * every allowance, Undertone's "2 of 2 sessions used" with its count and
 * the time it comes back. A row of 6px round dots, one per unit, the
 * used ones in ink and the free ones in ink at 13%, beside the count in
 * caption 13/600 stone-600 ("1 of 3 scored today"); at the cap a second
 * line says when it is back ("Ethos score back at midnight.").
 *
 * Never sage (sage is earned, and an allowance is given) and never plum
 * (it is not paid). The count is the meter's name for a screen reader;
 * the dots are its picture. Positioned (relative), so a shadow above it
 * (Record's) never paints over its words. Under Record on a free plan
 * from the first one used (lib/rep-screen.ts underRecord), and under a
 * capped take's filler hero. Since the review of the premium-states round
 * Hostile Q&A's free rounds stand on it too (under Record my take, and its
 * dots on Today's row), so three dots mean one thing everywhere: used.
 */
export function AllowanceMeter({
  used,
  of = DAILY_GRANT,
  back,
  count: countWords,
  backLine = SCORED_BACK,
  align = "center",
  className = "",
}: {
  used: number;
  of?: number;
  /** Say when it comes back; by default, at the cap. */
  back?: boolean;
  /** The count in words, by default the scored recordings' ("1 of 3 scored today"); Hostile's rounds say theirs ("2 of 3 rounds used"). */
  count?: string;
  /** When it comes back, a sentence: by default the score's "Ethos score back at midnight."; Hostile's "Next round tomorrow at 4:12 pm." */
  backLine?: string;
  /** Where it stands in its column: centred under a tap, or at the start of a row's line. */
  align?: "center" | "start";
  className?: string;
}) {
  const n = Math.max(0, Math.min(of, Math.floor(used)));
  const count = countWords ?? scoredToday(n);
  const atCap = back ?? n >= of;
  return (
    <div
      data-allowance=""
      data-full={n >= of || undefined}
      className={`relative flex flex-col ${align === "start" ? "items-start text-left" : "items-center text-center"} ${className}`}
    >
      <div
        role="meter"
        aria-label={count}
        aria-valuenow={n}
        aria-valuemin={0}
        aria-valuemax={of}
        className="flex items-center gap-2"
      >
        <span aria-hidden className="flex items-center gap-1">
          {Array.from({ length: of }, (_, i) => (
            <span key={i} className="allowance-dot" data-used={i < n || undefined} />
          ))}
        </span>
        <span aria-hidden className="text-caption font-semibold text-stone-600">
          {count}
        </span>
      </div>
      {/* The back line on a 16px leading, so the pair stands in the room
          the line under Record has on a 375x667 phone; the count keeps the
          caption's own, as one line it is the cue's height. */}
      {atCap && <p className="text-caption leading-4 text-stone-500">{backLine}</p>}
    </div>
  );
}
