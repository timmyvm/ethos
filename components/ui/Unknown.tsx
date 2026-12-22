/**
 * Unknown, drawn one way (DESIGN rule 8: unknown is never zero, and the
 * review of the premium-states round: Today's chip drew a 2px bar, the
 * Log's stage a 64x4 bar, and Profile and the Log's rows a literal em
 * dash, which COPY-RULES allows nowhere). A short rounded bar where the
 * value would stand, named for a screen reader by what it stands for
 * ("Streak didn't load", "No score yet").
 *
 * `s`, the default, sits in a line of text: 10x2 in stone-400. `l` is a
 * hero number's slot: 64x4 in the ground's own ink at 30% (the Log's
 * stage, components/log/LogStage.tsx).
 */
export function Unknown({ label, size = "s", className = "" }: { label: string; size?: "s" | "l"; className?: string }) {
  return (
    <span
      role="img"
      aria-label={label}
      data-unknown=""
      className={`inline-block shrink-0 rounded-full align-middle ${
        size === "l" ? "h-1 w-16 bg-current opacity-30" : "h-[2px] w-2.5 bg-stone-400"
      } ${className}`}
    />
  );
}
