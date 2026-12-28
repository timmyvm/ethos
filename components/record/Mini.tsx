/**
 * A record small enough to stand beside a word: so many rings on it, and the ones that
 * are done lit in the colour of the skill (`--cut`, which whoever draws it sets). It is
 * a picture of how far through something they are: the nine of a skill, the three of a
 * lesson. `next` is the one they are about to make, in the recorder's own dots, so a lesson
 * nobody has begun is in its skill's colour too and not a black disc. `own` is for a row of
 * them, one a skill: a thin ring of its colour round the label, whether or not anything is on
 * it, so that five with nothing on them are five things and not one five times. The record
 * with their own grooves on it is Disc.tsx.
 */
export function Mini({ size = 40, rings, lit, next = false, own = false }: { size?: number; rings: number; lit: (ring: number) => boolean; next?: boolean; own?: boolean }) {
  /* on a grid of 44, whatever size it is drawn: the first ring just inside the edge, the last just outside the label */
  const step = rings > 1 ? Math.min(4, 12 / (rings - 1)) : 0;
  const wide = rings > 5 ? 1.2 : 2.8;
  const first = rings > 5 ? 20.2 : 18;
  const waits = next ? Array.from({ length: rings }, (_, i) => i).find((i) => !lit(i)) : undefined;
  const dots = (r: number) => (2 * Math.PI * r) / Math.round((2 * Math.PI * r) / 4.1);
  return (
    <svg viewBox="0 0 44 44" width={size} height={size} fill="none" style={{ flex: "none", display: "block" }} aria-hidden="true">
      <circle cx="22" cy="22" r="21.6" fill="var(--vinyl, #2a2523)" />
      {Array.from({ length: rings }, (_, i) => {
        const r = first - i * step;
        return i === waits
          ? <circle key={i} cx="22" cy="22" r={r} stroke="var(--cut)" strokeWidth="2.1" strokeLinecap="round" strokeDasharray={`0.01 ${(dots(r) - 0.01).toFixed(3)}`} />
          : <circle key={i} cx="22" cy="22" r={r} stroke={lit(i) ? "var(--cut)" : "var(--ghost, #4b433f)"} strokeWidth={lit(i) ? wide : wide / 2.2} />;
      })}
      <circle cx="22" cy="22" r="5.5" fill="var(--paper)" stroke={own ? "var(--cut)" : undefined} strokeWidth="1.4" />
    </svg>
  );
}
