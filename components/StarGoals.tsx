import type { CSSProperties } from "react";
import { IconStar } from "@/components/Icon";
import { isCloseGoal } from "@/lib/metrics";

/**
 * The results' three stars, each with its goal under it (DECISIONS #504).
 * Timothy, 18 Nov: "in every game, the stars are always measured. Like,
 * oh, this is how you get 1 star ... But it just doesn't really explain
 * that, does it? It doesn't need to explain it. Like, there's too much
 * text." So no paragraph: one to three words under each star, the goal
 * itself ("20+ words", "Under 12 slips", "Under 4 slips"), gold star and
 * sage words where it was met, the outline and grey words where it was
 * not. The goals come from `starGoals` (lib/metrics.ts), held to the same
 * numbers as the stars, so a lit star and its words never disagree.
 *
 * The stars are the `Stars` glyphs: earned gold through `.earned-lit`,
 * the rest the stone-400 outline, a shallow arch (the middle star 4px
 * down, its words 4px closer so the three goals share a line), and with
 * `land` each earned star scales in after `landAfterMs`, 120ms apart,
 * its words turning sage as it lands (`.goal-land`).
 *
 * Three columns of at most 96pt, so the row holds at 320 inside the
 * page's gutters and the stars sit about a thumb apart.
 *
 * A screen reader hears "2 of 3 stars", then each goal and whether it was
 * earned: the colour and the fill are never the whole message.
 *
 * A goal given as "" stands under no words: a take too short to score
 * asks only star 1's "20+ words" of itself (P3, S3), and a slip goal under
 * stars 2 and 3 named a bar it never reached. Its star keeps its slot.
 */
export function StarGoals({
  n,
  goals,
  size = 40,
  land = false,
  landAfterMs = 0,
}: {
  n: number;
  goals: readonly string[];
  size?: number;
  land?: boolean;
  landAfterMs?: number;
}) {
  return (
    <ul data-star-goals aria-label={`${n} of ${goals.length} stars`} className="mx-auto flex w-full max-w-[18rem] justify-center">
      {goals.map((goal, k) => {
        const earned = k < n;
        const landing = land && earned;
        const timing = landing
          ? ({ "--i": k, "--land-after": `${landAfterMs}ms` } as CSSProperties)
          : undefined;
        const middle = k === (goals.length - 1) / 2;
        return (
          <li key={k} className="flex min-w-0 flex-1 flex-col items-center">
            {/* A star that lands lands on its own empty slot: the outline
                holds the place, so the goal is never under nothing. */}
            <span aria-hidden className="relative inline-flex" style={middle ? { marginTop: 4 } : undefined}>
              {landing && (
                <span className="inline-flex text-stone-400">
                  <IconStar size={size} filled={false} />
                </span>
              )}
              <span
                className={`inline-flex ${earned ? "earned-lit" : "text-stone-400"} ${landing ? "star-land absolute inset-0" : ""}`}
                style={timing}
              >
                <IconStar size={size} filled={earned} />
              </span>
            </span>
            {/* A close finish (#533, "2 slips away") is in ink: the one
                open goal worth reading twice. */}
            {goal && (
              <span
                data-star-goal={earned ? "met" : isCloseGoal(goal) ? "close" : "open"}
                className={`${middle ? "mt-0.5" : "mt-1.5"} whitespace-nowrap text-caption font-semibold ${
                  earned ? "text-sage-700" : isCloseGoal(goal) ? "text-ink" : "text-stone-500"
                } ${landing ? "goal-land" : ""}`}
                style={timing}
              >
                {goal}
                <span className="sr-only">{earned ? ", earned" : ", not earned"}</span>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
