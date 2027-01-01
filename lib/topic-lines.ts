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

/** What a topic is on a phone whose text is as it comes, in its three steps: how big, and from line to line (app/globals.css, `.today-ask .head`). */
export const AS_IT_COMES = [[30, 34], [26, 30], [22, 26]] as const;

/**
 * Somebody who turned their phone's text up is given a narrower page, shown larger (lib/text-size.ts). On that a
 * long topic takes a step down which it does not take on a wider one, and it was smaller on the glass than before
 * they had asked. So there it is as big on the glass as it was, where that stands on as many lines. (On the
 * shortest phone there is no room for it on Today.)
 */
function asBigAsItWas(on: HTMLElement, words: HTMLElement, many: number): void {
  const zoom = Number(document.documentElement.getAttribute("data-text-zoom")) || 1;
  if (zoom <= 1 || window.innerHeight <= 600 || window.innerWidth > 480) return;
  const now = parseFloat(getComputedStyle(on).getPropertyValue("--size")) || parseFloat(getComputedStyle(words).fontSize);
  for (const [size, line] of AS_IT_COMES) {
    if (size / zoom <= now) return;
    on.style.setProperty("--size", (size / zoom).toFixed(2));
    on.style.setProperty("--line", (line / zoom).toFixed(2));
    on.setAttribute("data-glass", "");
    if (words.offsetHeight <= parseFloat(getComputedStyle(words).lineHeight) * many + 1) return;
    asItIs(on);
  }
}
const asItIs = (on: HTMLElement): void => { on.removeAttribute("data-glass"); on.style.removeProperty("--size"); on.style.removeProperty("--line"); };

/** Says it on `on`, having measured `words`, which are inside it or are it. */
export function fitTopic(on: HTMLElement, words: HTMLElement = on): void {
  /* Less motion makes every change a transition of 1ms (app/globals.css), and a size read inside one is the size before it. So each look came to the other answer, and on a computer the recorder's topic went from one size to the other on every frame (31 Dec). Nothing that is measured is ever on its way. */
  for (let el: HTMLElement | null = words; el; el = el === on ? null : el.parentElement) el.style.setProperty("transition", "none", "important");
  on.removeAttribute("data-long");
  on.removeAttribute("data-even");
  asItIs(on);
  const is = getComputedStyle(words), many = (Number(is.getPropertyValue("--lines")) || 3), room = parseFloat(is.lineHeight) * many + 1;
  for (const step of ["", "more"]) if (words.offsetHeight > room) on.setAttribute("data-long", step);
  asBigAsItWas(on, words, many);
  const as = lines(words);
  if (as.length < 2 || as.at(-1)! >= Math.max(...as) * STUB) return;
  on.setAttribute("data-even", "");
  const even = lines(words);
  if (even.length > as.length || Math.min(...even) < Math.max(...even) * THIN) on.removeAttribute("data-even");
}
