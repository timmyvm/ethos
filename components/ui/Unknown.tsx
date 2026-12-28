/**
 * Something not known, drawn one way: three dots where the value would stand, the same dots as
 * words that are on their way (Skeleton.tsx) and as still, because nothing has been said here.
 * Never a nought and never a dash. It is named for a screen reader by what it stands for ("Days in
 * a row didn’t load", "No score yet").
 */
export function Unknown({ label, className = "" }: { label: string; className?: string }) {
  return <span role="img" aria-label={label} data-unknown="" className={`unknown ${className}`} />;
}
