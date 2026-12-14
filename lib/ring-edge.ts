/**
 * A ring's close (components/Ring.tsx) is an edge, once: a reading that
 * was open becoming one that is full. The first KNOWN reading seeds and
 * claims nothing, so a ring that was already full when the screen opened
 * never plays `close` or `ringClose` on arrival. An unknown value (null,
 * the trait page's stage while its readings load) is no reading at all:
 * it neither seeds nor moves the edge. It used to seed as an open ring,
 * so a reading arriving full read as a close on every visit.
 */
export function ringEdge(
  seen: boolean | null,
  value: number | null
): { seen: boolean | null; edge: boolean } {
  if (value === null || !Number.isFinite(value)) return { seen, edge: false };
  const full = Math.max(0, Math.min(1, value)) >= 0.999;
  if (seen === null) return { seen: full, edge: false };
  return { seen: full, edge: full && !seen };
}
