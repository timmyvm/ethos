/**
 * A record small enough to stand beside a word: so many rings on it, and the ones that
 * are done lit in the colour of the skill (`--cut`, which whoever draws it sets). It is
 * a picture of how far through something they are: the nine of a skill, the three of a
 * lesson. The record with their own grooves on it is Disc.tsx.
 */
export function Mini({ size = 40, rings, lit }: { size?: number; rings: number; lit: (ring: number) => boolean; }) {
  /* on a grid of 44, whatever size it is drawn: the first ring just inside the edge, the last just outside the label */
  const step = rings > 1 ? Math.min(4, 12 / (rings - 1)) : 0;
  const wide = rings > 5 ? 1.2 : 2.8;
  const first = rings > 5 ? 20.2 : 18;
  return (
    <svg viewBox="0 0 44 44" width={size} height={size} fill="none" style={{ flex: "none", display: "block" }} aria-hidden="true">
      <circle cx="22" cy="22" r="21.6" fill="#2a2523" />
      {Array.from({ length: rings }, (_, i) => <circle key={i} cx="22" cy="22" r={first - i * step} stroke={lit(i) ? "var(--cut)" : "#4b433f"} strokeWidth={lit(i) ? wide : wide / 2.2} />)}
      <circle cx="22" cy="22" r="5.5" fill="var(--paper)" />
    </svg>
  );
}
