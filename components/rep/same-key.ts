import { boxOf, type Box } from "@/components/press/carry";
import { still } from "@/components/press/still";

/**
 * The half minute to think is between two presses of one key. The round one they pressed
 * opens out into “I’m ready”, and that draws in to the round one again: so it is never one
 * key going from under a thumb and another one coming.
 */
const KEY = ".rec, .shelf > .key";
/** Longer ago than this and it was not the last screen. */
const WAS_MS = 1000;
let was: { at: Box; round: number; says: Node; when: number } | null = null;

const roundOf = (key: HTMLElement) => (key.matches(".rec") ? key.offsetWidth / 2 : parseFloat(getComputedStyle(key).borderTopLeftRadius));

/** Before its screen goes. What it hands back is not in what goes. */
export function leaveKey(flow: Element | null | undefined): HTMLElement | null {
  const key = flow?.querySelector<HTMLElement>(KEY);
  if (!key) return null;
  const mic = key.querySelector(".mic"), says = mic?.cloneNode(true) as SVGElement | undefined ?? document.createElement("span");
  if (mic) says.setAttribute("style", `width:${boxOf(mic).width}px`);
  else says.textContent = key.textContent;
  was = { at: boxOf(key), round: roundOf(key), says, when: performance.now() };
  return key;
}

/** Once the next is in its place, and before it is painted: its face comes from where the last one's was, and it comes up when it is there. */
export function comeKey(flow: Element | null | undefined) {
  const from = was, key = flow?.querySelector<HTMLElement>(KEY);
  was = null;
  if (!from || !key || still() || performance.now() - from.when > WAS_MS) return;
  const to = boxOf(key), k = to.width / (key.offsetWidth || 1) || 1;
  /* it lands while the key is still down */
  const down = parseFloat(getComputedStyle(key).getPropertyValue("--depth")) || 0;
  const at = (b: Box, low: number, round: number) => ({ left: `${(b.left - to.left) / k}px`, top: `${(b.top - to.top) / k - low}px`, width: `${b.width / k}px`, height: `${b.height / k}px`, borderRadius: `${round}px` });
  const face = document.createElement("span");
  face.className = "key-face";
  face.setAttribute("aria-hidden", "true");
  face.append(from.says);
  key.append(face);
  key.setAttribute("data-was", "");
  face.animate([at(from.at, down, from.round), at(to, 0, roundOf(key))], { duration: 270, easing: "cubic-bezier(0.3, 0.9, 0.3, 1)", fill: "both" });
  window.setTimeout(() => { face.remove(); key.removeAttribute("data-was"); }, 440);
}
