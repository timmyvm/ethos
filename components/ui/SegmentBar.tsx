/**
 * Progress as square segments (M10): `done` of `total` filled (sage, or
 * the stage's ink on the hero stage),
 * the rest in the trough. Square like every bar in the app, 4px tall,
 * 4px apart, each at least 12px so a long count still reads as pieces.
 *
 * Unknown progress (loading, or a read that failed) is never drawn as
 * zero (PRINCIPLES 8): `unknown` reserves the bar's exact height with
 * nothing in it, so nothing moves when the count lands.
 *
 * Decorative: the count beside it is the accessible text.
 *
 *   <SegmentBar total={3} done={progress?.done ?? 0} unknown={progress === null} />
 *
 * On the glance (the YAY wave, plan rows 10 and 11) the last of the
 * `done` segments is this take's, and it lands on the glance's clock
 * (`last`): "wait" holds it in the trough, "fill" fills it over 200 ms
 * as the take's stars are done, silently, and "done" fills it over 220
 * ms from the lesson's moment and flashes sage on its chord.
 */
export function SegmentBar({
  total,
  done,
  unknown = false,
  className = "",
  tone = "earned",
  last,
}: {
  total: number;
  done: number;
  unknown?: boolean;
  className?: string;
  /**
   * One rule for progress (the fix round): what you earned fills in sage
   * on the sand trough (`earned`); on the hero stage it draws in the
   * stage's own ink on its bone (`stage`). Grey is only ever the trough:
   * the cohesion pass's stone fill in Lessons' list was the fourth colour
   * the app drew progress in. Sage-600 since D03: 3.65:1 on light sand,
   * where 500 was 2.94.
   */
  tone?: "earned" | "stage";
  /** How this take's segment (the last done) lands on the glance; unset, it is drawn filled. */
  last?: "wait" | "fill" | "done";
}) {
  if (unknown) return <div aria-hidden className={`h-1 w-full ${className}`} />;
  const [fill, trough] =
    tone === "stage" ? ["stage-fill", "stage-trough"] : ["bg-sage-600", "bg-sand"];
  return (
    <div aria-hidden className={`flex w-full gap-1 ${className}`}>
      {Array.from({ length: Math.max(0, total) }, (_, i) => {
        const mine = last !== undefined && i === done - 1;
        if (!mine) return <span key={i} className={`h-1 min-w-3 flex-1 ${i < done ? fill : trough}`} />;
        /* This take's segment: the trough under it, its fill landing over it. */
        return (
          <span key={i} data-segment-landing={last} className={`relative h-1 min-w-3 flex-1 ${trough}`}>
            {last !== "wait" && (
              <span className={`absolute inset-0 ${fill} ${last === "done" ? "segment-done" : "segment-fill"}`} />
            )}
          </span>
        );
      })}
    </div>
  );
}
