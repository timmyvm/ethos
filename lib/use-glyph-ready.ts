import { useEffect, useState } from "react";

/**
 * True once a lesson glyph's file has loaded. A mask draws nothing until
 * its image arrives, so the glyph (components/lessons/LessonGlyph.tsx)
 * waits on this to fade in rather than pop, and the recorder's topic
 * card waits on it before its object flies (E51). The file is the same
 * one the mask asks for, so it comes from the same cache.
 */
export function useGlyphReady(src: string | null): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(false);
    if (!src) return;
    let live = true;
    const done = () => {
      if (live) setReady(true);
    };
    const img = new Image();
    img.onload = done;
    img.onerror = done;
    img.src = src;
    if (img.complete) done();
    return () => {
      live = false;
    };
  }, [src]);
  return ready;
}
