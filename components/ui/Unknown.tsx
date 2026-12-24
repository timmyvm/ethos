/**
 * Something not known, drawn one way: a short rounded bar where the value would stand,
 * never a nought and never a dash, named for a screen reader by what it stands for
 * ("Streak didn’t load", "No score yet").
 */
export function Unknown({ label, className = "" }: { label: string; className?: string }) {
  return (
    <span
      role="img"
      aria-label={label}
      data-unknown=""
      className={`inline-block h-[2px] w-2.5 shrink-0 rounded-full bg-ink-3 align-middle ${className}`}
    />
  );
}
