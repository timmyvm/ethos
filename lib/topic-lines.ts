/**
 * Where a topic breaks. It is the biggest thing on Today and on the recorder, and it goes from
 * the one to the other as one block (components/press/carry.ts), so it has to break in the same
 * places on both: the same words, the same share of the page, and this, which says how big it is
 * and whether its lines are evened out.
 *
 * It has three lines, and four where the page says so: on a computer, where it is a poster (`--lines`,
 * app/globals.css). The handful too long for that are the step under it (`data-long`), in as many
 * lines, and the longest the step under that. The browser breaks it well but for two
 * things: it leaves "by step" under two full lines, or, told to even them out, one word by itself
 * between two. So it is evened out (`data-even`) only where that is better.
 */

/** A last line shorter than this share of the widest is a stub, and so is any other line under the second. */
const STUB = 0.42, THIN = 0.6;

/** How wide each line of it is. */
const lines = (h: HTMLElement): number[] => { const all = document.createRange(); all.selectNodeContents(h); return [...all.getClientRects()].map((r) => r.width); };

/** Says it on `on`, having measured `words`, which are inside it or are it. */
export function fitTopic(on: HTMLElement, words: HTMLElement = on): void {
  /* Less motion makes every change a transition of 1ms (app/globals.css), and a size read inside one is the size before it. So each look came to the other answer, and on a computer the recorder's topic went from one size to the other on every frame (31 Dec). Nothing that is measured is ever on its way. */
  for (let el: HTMLElement | null = words; el; el = el === on ? null : el.parentElement) el.style.setProperty("transition", "none", "important");
  on.removeAttribute("data-long");
  on.removeAttribute("data-even");
  const is = getComputedStyle(words), room = parseFloat(is.lineHeight) * (Number(is.getPropertyValue("--lines")) || 3) + 1;
  for (const step of ["", "more"]) if (words.offsetHeight > room) on.setAttribute("data-long", step);
  const as = lines(words);
  if (as.length < 2 || as.at(-1)! >= Math.max(...as) * STUB) return;
  on.setAttribute("data-even", "");
  const even = lines(words);
  if (even.length > as.length || Math.min(...even) < Math.max(...even) * THIN) on.removeAttribute("data-even");
}
