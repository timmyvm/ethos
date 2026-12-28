"use client";

import { useLayoutEffect, type RefObject } from "react";

/** his drawing is this much taller than it is wide, down to his feet */
const TALL = 430 / 420;
/** between the last of the words and his ears */
const CLEAR_PX = 12;
/** how far into the line he stands, as a part of how tall it is */
const STANDS_IN = 0.2;

/**
 * How big he is, standing on the end of a line with the page's words over him: as tall as the
 * room the words have left, and no taller than `most`. Where that is less than `least` he stands
 * beside them, and they have only the width that is left, so no word of the page is ever behind
 * him. The picture gives way first, then the words go round it, and a stage that still has not
 * room for them says so (`data-tight`) and they step down a size.
 *
 * It is measured, because how many lines the words take is not known before they are set.
 */
export function useRoom(stage: RefObject<HTMLElement | null>, words: RefObject<HTMLElement | null>, line: RefObject<HTMLElement | null>, { least = 104, most = 180 }: { least?: number; most?: number } = {}) {
  useLayoutEffect(() => {
    const [box, el] = [stage.current, words.current];
    if (!box || !el) return;
    /* the lines that can go round him, wherever in the words they stand; the number cannot */
    const round = [...el.querySelectorAll<HTMLElement>("p:not(.huge)")];
    let was = "";
    const look = () => {
      const [wide, tall] = [box.clientWidth, box.clientHeight];
      const now = `${wide} ${tall} ${el.textContent?.length}`;
      if (now === was) return;
      was = now;
      const over = (line.current?.offsetHeight ?? 0) * STANDS_IN;
      const set = (size: number) => box.style.setProperty("--him", `${Math.round(size)}px`);
      box.removeAttribute("data-tight");
      for (const tight of [false, true]) {
        box.toggleAttribute("data-tight", tight);
        round.forEach((x) => { x.style.maxWidth = ""; });
        const room = (tall + over - el.offsetHeight - CLEAR_PX) / TALL;
        if (room >= least) return set(Math.min(most, room, wide * 0.72));
        /* beside them: as small as he goes, and they go round him */
        const him = Math.max(84, Math.min(least, (tall + over) / TALL)), ears = tall + over - him * TALL;
        round.forEach((x) => { if (x.offsetTop + x.offsetHeight > ears - 4) x.style.maxWidth = `${Math.round(wide - him * 0.94)}px`; });
        set(him);
        if (el.offsetHeight <= tall + 1) return;
      }
    };
    look();
    const watch = new ResizeObserver(look);
    watch.observe(box);
    return () => watch.disconnect();
  });
}
