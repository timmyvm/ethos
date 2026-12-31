"use client";

import { useRef, useState, type CSSProperties } from "react";
import { Demos } from "@/components/demos/Demos";
import { DRAWN, type Picture } from "@/lib/picture";
import { photoBroke } from "@/lib/picture-client";

/** What a picture is, as one string: its change is what the coin animates. */
function pictureKey(picture: Picture): string | null {
  switch (picture.kind) {
    case "photo":
      return `photo:${picture.url}`;
    case "pose":
      return `pose:${picture.pose}`;
    case "initial":
      return `initial:${picture.letter ?? ""}`;
    default:
      return null;
  }
}

/** Big enough for him to be in it and not only drawn on it: from here up he blinks. */
const ALIVE = 56;

/** A record with their letter on its label: the same one their recordings are on (components/record/Disc.tsx). */
const Label = ({ letter }: { letter: string | null }) => (
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="50" fill="#2a2523" />
    <circle cx="50" cy="50" r="45.5" fill="#2a2523" />
    <circle cx="50" cy="50" r="38" fill="none" stroke="#6a615c" strokeWidth="1.6" />
    {/* the label is a record's own, the same paper in both themes: filled with the page's grey it was the disc's own colour in the dark, and the letter on it could not be seen */}
    <circle cx="50" cy="50" r="31" fill="var(--paper)" />
    {letter ? <text x="50" y="50" dy="0.355em" textAnchor="middle" fill="var(--paper-ink)" style={{ font: "700 44px var(--font-lexend), system-ui, sans-serif", letterSpacing: "-0.012em" }}>{letter}</text> : <circle cx="50" cy="50" r="6" fill="var(--paper-ink)" />}
  </svg>
);

/**
 * A picture of the person, in its coin (#488): the one drawing every surface
 * uses, so no two of them can draw the same person two ways.
 *
 *  - their photo, cut to the circle;
 *  - Demos, his head and shoulders, on that picture's own ground (`DRAWN`);
 *  - their initial, on the label of a record. No name yet, no letter;
 *  - nothing while the picture is unread, so a letter never swaps for the
 *    photo it already had.
 *
 * The first picture drawn is simply there. One that takes its place (picked on
 * the sheet, a photo kept) lands.
 *
 * A picture, never a control: what holds it names it, and has the lip if there
 * is one. `dim` is a photo still saving; `still` is a Demos who is not theirs
 * yet, so he does not look back.
 */
export function PictureCoin({ picture, size, dim = false, still = false }: { picture: Picture; size: number; dim?: boolean; still?: boolean }) {
  const [loaded, setLoaded] = useState<string | null>(null);
  const last = useRef<string | null>(null);
  const swapped = useRef(false);
  const key = pictureKey(picture);
  if (key !== null) {
    if (last.current !== null && last.current !== key) swapped.current = true;
    last.current = key;
  }
  const url = picture.kind === "photo" ? picture.url : null;
  const drawn = picture.kind === "pose" ? DRAWN[picture.pose] : null;
  return (
    <span aria-hidden data-picture={picture.kind} className="picture-coin" style={{ "--coin": `${size}px`, ...(drawn ? { background: drawn.ground } : null) } as CSSProperties}>
      {key === null ? null : (
        <span key={key} className={swapped.current ? "land" : undefined}>
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element -- a signed link or the phone's own copy
            <img
              src={url}
              alt=""
              draggable={false}
              decoding="async"
              onLoad={() => setLoaded(url)}
              // A dead link (signed an hour ago, or a photo removed on
              // another phone) is read again, then drawn as the initial.
              onError={() => photoBroke(url)}
              className={`transition-opacity ${loaded !== url && !url.startsWith("blob:") ? "opacity-0" : ""} ${dim ? "opacity-60" : ""}`}
            />
          ) : drawn ? (
            <Demos pose={drawn.pose} crop="bust" size="100%" idle={size >= ALIVE && !still} />
          ) : picture.kind === "initial" ? (
            <Label letter={picture.letter} />
          ) : null}
        </span>
      )}
    </span>
  );
}
