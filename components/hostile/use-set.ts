"use client";

import { useLayoutEffect, useState, type RefObject } from "react";
import { biggest, type Set, type Widths } from "@/lib/hostile-view";

/** what a heading's letters are drawn together by (app/globals.css) */
const TRACK = -0.012;
let pen: CanvasRenderingContext2D | null = null;
/** How wide each of these words is, in parts of the size it is set at, in the face of this family. */
function widthsOf(text: string, family: string): Widths {
  pen ??= document.createElement("canvas").getContext("2d");
  if (!pen) return { words: [], space: 0 };
  pen.font = `800 100px ${family}`;
  const wide = (t: string) => pen!.measureText(t).width / 100 + t.length * TRACK;
  /* two that are held together are one */
  return { words: text.split(" ").map(wide), space: wide(" ") };
}

/** What there is to write on: how wide the page is between its margins, how tall the phone is, and the face it is set in. It is looked at again when the phone turns, and when the face is in. */
export interface Paper { w: number; tall: number; family: string }
export function usePaper(page: RefObject<HTMLElement | null>): Paper | null {
  const [paper, setPaper] = useState<Paper | null>(null);
  useLayoutEffect(() => {
    const el = page.current, phone = el?.closest<HTMLElement>(".flow");
    if (!el || !phone) return;
    let gone = false;
    const look = () => {
      if (gone) return;
      const { paddingLeft, paddingRight, fontFamily } = getComputedStyle(el);
      const now = { w: el.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight), tall: phone.clientHeight, family: fontFamily };
      setPaper((was) => (was && was.w === now.w && was.tall === now.tall && was.family === now.family ? was : now));
    };
    look();
    const watch = new ResizeObserver(look);
    watch.observe(phone);
    /* measured in the wrong face, on the first open of all */
    if (document.fonts && document.fonts.status !== "loaded") void document.fonts.ready.then(() => { if (!gone) setPaper((was) => (was ? { ...was } : was)); });
    return () => { gone = true; watch.disconnect(); };
  }, [page]);
  return paper;
}

/** The biggest this can be said in that face, in a box (lib/hostile-view.ts). */
export const setOn = (paper: Paper, text: string, box: Parameters<typeof biggest>[1]): Set => biggest(widthsOf(text, paper.family), box);
