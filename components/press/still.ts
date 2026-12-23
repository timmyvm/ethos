/** The second half of a double tap belongs to the screen before: nothing here answers one, or is hurried by it, until it has been there this long. */
export const NEW_MS = 350;

/** Motion off, by the phone's setting or by ours. */
export const still = () => typeof window === "undefined" || document.documentElement.dataset.motion === "reduce" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
