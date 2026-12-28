/**
 * What Try again does on a screen that broke (components/Broken.tsx).
 *
 * Most of what breaks a screen is in the drawing of it, and drawing it again is
 * the quickest way back. But code that never came (the signal went as the screen
 * opened, or a deploy took the file away) is remembered as not coming: drawing it
 * again asks for nothing and breaks at once, and the key would do nothing at all.
 * Only a fresh page asks for it again, and only when there is a network to ask.
 */
export function codeMissing(error: { name?: string; message?: string; type?: string }): boolean {
  /* a script that would not load is sometimes handed on as the browser's own event for it, which has no words in it at all */
  return error.name === "ChunkLoadError" || (error.type === "error" && !error.message) || /\bload(ing)? (css )?chunk|dynamically imported module|importing a module script/i.test(error.message ?? "");
}

/** True when the page itself is on its way out, so the key stays down until it has gone. */
export function tryAgain(error: { name?: string; message?: string }, reset: () => void, w: Pick<Window, "navigator" | "location"> = window): boolean {
  if (!codeMissing(error) || w.navigator.onLine === false) {
    reset();
    return false;
  }
  w.location.reload();
  return true;
}
