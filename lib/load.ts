/**
 * Reads that are allowed to fail out loud.
 *
 * A skeleton is a promise that something is coming; when nothing is, it has
 * to end. Every page-level read goes through `readable()`, which does two
 * things and nothing else: it puts a ceiling on the wait, and it turns a
 * rejection into a value the render can branch on. What the user sees
 * after that is `<ErrorState>`'s job.
 */

/**
 * Eight seconds. Long enough for a slow phone on hotel wifi, short enough
 * that nobody decides the app is broken and closes it — past ~10s the
 * question stops being "is it loading" and becomes "is it dead".
 */
export const READ_TIMEOUT_MS = 8_000;

export class ReadTimeout extends Error {
  constructor() {
    super("read timed out");
    this.name = "ReadTimeout";
  }
}

/** Rejects with `ReadTimeout` if the work hasn't answered in time. */
export function withTimeout<T>(
  work: Promise<T>,
  ms: number = READ_TIMEOUT_MS
): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const bell = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ReadTimeout()), ms);
  });
  return Promise.race([work, bell]).finally(() => clearTimeout(timer));
}

/**
 * With no signal nothing more is coming, and what this phone holds is here well inside this. A
 * library underneath can go on asking for all of the eight seconds, and dots over a page that is
 * known not to be coming are a promise nobody can keep.
 */
export const NO_SIGNAL_MS = 1_200;

/** Gives up soon after the phone says it has no signal, whether that is now or half way through, and not if it has one again by then. */
export function whileSignal<T>(work: Promise<T>, ms: number = NO_SIGNAL_MS): Promise<T> {
  if (typeof window === "undefined" || typeof window.addEventListener !== "function" || typeof navigator === "undefined") return work;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let off = () => {};
  const gone = new Promise<never>((_, reject) => {
    const lost = () => { clearTimeout(timer); timer = setTimeout(() => reject(new ReadTimeout()), ms); };
    const back = () => clearTimeout(timer);
    window.addEventListener("offline", lost);
    window.addEventListener("online", back);
    off = () => { clearTimeout(timer); window.removeEventListener("offline", lost); window.removeEventListener("online", back); };
    if (navigator.onLine === false) lost();
  });
  return Promise.race([work, gone]).finally(off);
}

/** What a read settles to: the value, or the fact that it didn't arrive. */
export type Read<T> = { ok: true; data: T } | { ok: false };

/**
 * Run a read and never throw. `ok: false` is the caller's cue to render
 * the failure — which is the whole point, since the alternative was
 * `.catch(() => {})` and a screen that quietly lied about being empty.
 */
export async function readable<T>(
  work: () => Promise<T>,
  ms: number = READ_TIMEOUT_MS
): Promise<Read<T>> {
  try {
    return { ok: true, data: await withTimeout(whileSignal(work()), ms) };
  } catch {
    return { ok: false };
  }
}

/** What a page that is waiting for a signal says. */
export const noSignal = (subject: string): { title: string; body: string } => ({
  title: `${subject} ${/s$/.test(subject) ? "need" : "needs"} a signal`,
  body: "It opens by itself when you’re back.",
});

/**
 * What a page says when its read did not come, by whether the phone has a signal at all. Kept here so
 * that no two pages say it differently. The line under it is true of that page: `safe` is what somebody
 * would worry about there (their coins, in the Shop), or pass a whole line of the page's own. Whose
 * fault it was is nobody's business, so the word server is never on it. With no signal the page is
 * waiting for one, and tries again by itself when it has it (components/ui/ErrorState.tsx).
 */
export function readFailure(subject: string, safe = "recordings"): { title: string; body: string } {
  const offline =
    typeof navigator !== "undefined" && navigator.onLine === false;
  return offline
    ? noSignal(subject)
    : {
        title: `${subject} didn’t load`,
        body: /[.]$/.test(safe) ? safe : `Your ${safe} are safe.`,
      };
}

/**
 * The same as one line, for a part of a page (components/ui/ErrorState.tsx `ErrorLine`): "The Log
 * didn’t load.", with what a letter about it would say it came from, which is null while there is no
 * signal: nobody can send one, and there is nothing to tell.
 */
export function readFailureLine(subject: string, where: string): { line: string; help: string | null } {
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  return { line: `${readFailure(subject).title}.`, help: offline ? null : where };
}
