import { fitted } from "@/lib/log-fit";

let pen: CanvasRenderingContext2D | null = null;
const known = new Map<string, number>();

/** How wide the words may be and what they are set in, read off the page once: asked at every bar a thumb goes past, it would lay the page out again for each. */
export interface Place { width: number; size: string; face: string }
export function placeOf(el: HTMLElement | null): Place | null {
  if (!el?.clientWidth) return null;
  const { fontSize, fontFamily } = getComputedStyle(el);
  return { width: el.clientWidth, size: fontSize, face: fontFamily };
}

/** "a ten-year-old" stays on one line: a browser breaks after a hyphen, and nobody would. The character is there and is nothing to see. */
export const unbroken = (words: string) => words.replace(/(\w)-(?=\w)/g, "$1-\u2060");

/** `fitted`, measured in the words' own letters, as wide as the place they stand in. */
export function fitWords(place: Place | null, text: { before: string; words: string; after: string; lines: number }): string {
  pen ??= typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
  if (!place || !pen) return text.words;
  const { width, size, face } = place;
  return fitted({
    ...text,
    width,
    wide: (w, part) => {
      const key = `${part} ${size} ${w}`;
      let is = known.get(key);
      if (is === undefined) {
        pen!.font = `${part === "after" ? 700 : 400} ${size} ${face}`;
        is = pen!.measureText(w).width;
        /* until the letters have come it is measured in others, and that is not worth remembering */
        if (document.fonts.status === "loaded") known.set(key, is);
      }
      return is;
    },
  });
}
