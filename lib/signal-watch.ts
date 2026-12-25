/**
 * The signal coming back, for everybody who waits for it.
 *
 * The browser says so once, with an event, and not every phone says it to a page that was
 * opened while there was none: a recording then sat on Today with "It sends itself when
 * you’re online" under it, online, until the app was closed and opened again (25 Dec). So
 * while there is no signal it is asked every few seconds, and when it is back and nobody has
 * said so, this does, with the same event: everything that listens for that one hears it
 * (the outbox, the waiting rows, the pages that try again by themselves).
 */

const EVERY_MS = 4000;

export function watchSignal(): () => void {
  let up = navigator.onLine !== false, timer = 0;
  const wait = () => { window.clearTimeout(timer); if (!up) timer = window.setTimeout(look, EVERY_MS); };
  const look = () => {
    const now = navigator.onLine !== false, back = now && !up;
    up = now;
    if (back) window.dispatchEvent(new Event("online"));
    wait();
  };
  const said = (e: Event) => { up = e.type === "online"; wait(); };
  const seen = () => { if (document.visibilityState === "visible") look(); };
  window.addEventListener("online", said);
  window.addEventListener("offline", said);
  document.addEventListener("visibilitychange", seen);
  wait();
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener("online", said);
    window.removeEventListener("offline", said);
    document.removeEventListener("visibilitychange", seen);
  };
}
