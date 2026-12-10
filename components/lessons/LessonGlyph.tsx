import type { CSSProperties, Ref } from "react";

/**
 * A lesson's glyph (#559): its file (public/lessons/<id>.svg,
 * scripts/draw-lesson-glyphs.mjs) as a mask, painted in the element's
 * `color`. The file holds no colour, only strengths of one ink, so the
 * ground decides it: white on Today's card and the recorder's topic
 * card, the stage's ink on Up next and the lesson page, the family's
 * own tone on its tile in the list (`.lesson-glyph` in app/globals.css).
 * Decorative: what it stands for is always written beside it.
 */
export function LessonGlyph({
  src,
  className = "",
  style,
  ref,
  ...rest
}: {
  src: string;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLSpanElement>;
} & Record<`data-${string}`, string | boolean | undefined>) {
  return (
    <span
      ref={ref}
      aria-hidden
      className={`lesson-glyph ${className}`}
      style={{ "--glyph": `url("${src}")`, ...style } as CSSProperties}
      {...rest}
    />
  );
}
