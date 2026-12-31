import type { Is, Piece } from "@/content/traits";

/** What each piece of it is, in the app's own colours: a quiet is blue and an um is pink wherever they are, and the rest is the skill's (`--cut`) or the page's ink. */
const FILL: Record<Exclude<Is, "no">, string> = {
  skill: "var(--cut)",
  faint: "color-mix(in srgb, var(--cut) 34%, transparent)",
  um: "var(--dot-pink)",
  quiet: "var(--dot-blue)",
  yet: "var(--voice-2)",
};

/**
 * One of the three ways to do it (content/traits.ts `marks`), drawn in the line as the answers of the first
 * run are (components/press/art.tsx): flat bars and dots, no outline and no words, on the same square of 48.
 * What is struck out has one line through it, in ink, with the key's own colour round it so that it is seen to
 * lie on top.
 */
export function WayMark({ of }: { of: readonly Piece[] }) {
  return (
    <svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true">
      {of.map(([x, tall, is, wide = 5, down = 24], i) =>
        is === "no" ? (
          <g key={i} fill="none" strokeLinecap="round">
            <path d={`M${x - 5.6} ${down + 7.4}L${x + 5.6} ${down - 7.4}`} stroke="var(--fill, var(--sleeve))" strokeWidth="8" />
            <path d={`M${x - 5.6} ${down + 7.4}L${x + 5.6} ${down - 7.4}`} stroke="var(--voice)" strokeWidth="3.6" />
          </g>
        ) : <rect key={i} x={x - wide / 2} y={down - tall / 2} width={wide} height={tall} rx={Math.min(wide, tall) / 2} fill={is ? FILL[is] : "var(--voice)"} />,
      )}
    </svg>
  );
}
