import type { CSSProperties, ReactNode } from "react";

/**
 * What is on its way.
 *
 * A dot is what nobody has said yet, and words that are still coming are exactly that. So a
 * line of them is a row of dots, in that line's own place and as long as the line will be; a
 * picture is a plain disc or a plain box; and a key is itself, there already, down and grey
 * (`<Key disabled>`). None of it moves. Under 300 ms there is nothing at all (`--skeleton-wait`),
 * because then nobody was kept waiting.
 *
 * What is true of all of it:
 *
 * 1. **Only what is really on its way.** The title, the headings, the names of the rows and what
 *    this phone last knew are on the first frame, as themselves. Nobody asked a server for them.
 * 2. **It is never an empty page.** It is there while something is being read (state is `null`,
 *    not `[]`) and it ends: with the thing, or with what did not load (ErrorState.tsx).
 * 3. **It is exactly where the thing will be, and as big**, so when it comes it takes the dots'
 *    place and nothing round it moves. That is what `type` is for: a row is as tall as a line of
 *    the words it stands for, whatever size they are.
 *
 *   <Skeleton type="text-body" lines={["92%", "78%", "40%"]} />   three lines of a paragraph
 *   <Skeleton type="large-title" lines={[168]} />                 a title about 168 wide
 *   <Skeleton shape="disc" className="size-16" />                 a picture of somebody
 *   <Skeleton shape="box" className="h-14 w-full" />              a picture that is not round
 *   <Skeleton className="h-4 w-44" />                             a row of dots in the middle of a box of that size
 */
export function Skeleton({ lines, type = "text-body", shape, now = false, className = "", rounded, style }: {
  /** A row for each line that will be there: how long it is, in px or as a share of its place. */
  lines?: readonly (number | string)[];
  /** What the words will be set in (`text-title`, `text-caption`, `large-title`), so each row is one of its lines. */
  type?: string;
  /** A picture and not words: a plain disc, or a plain box. */
  shape?: "disc" | "box";
  /** At once, where something else has already said that this is a wait: after Stop. */
  now?: boolean;
  className?: string;
  /** The old way of saying it is a picture: `rounded-full` is a disc. */
  rounded?: string;
  style?: CSSProperties;
}) {
  const at = now ? ({ "--skeleton-wait": "0ms" } as CSSProperties) : undefined;
  if (lines) {
    return (
      <span aria-hidden="true" className={`block ${className}`} style={{ ...at, ...style }}>
        {lines.map((w, i) => <span key={i} className={`skeleton ${type}`} style={{ width: w, maxWidth: "100%" }}>&nbsp;</span>)}
      </span>
    );
  }
  const picture = shape ?? (rounded === "rounded-full" ? "disc" : undefined);
  return <span aria-hidden="true" data-picture={picture} className={`skeleton ${className}`} style={{ ...at, ...style }} />;
}

/**
 * Round something that is being read. `aria-busy` and one line of live text are what a screen
 * reader needs: the dots are hidden from it, so without this the page is silent.
 */
export function SkeletonRegion({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div aria-busy="true" aria-live="polite" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
