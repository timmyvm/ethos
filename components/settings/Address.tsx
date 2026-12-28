/**
 * An email address, whole. It goes to the next line rather than be cut in two;
 * one longer than a line breaks before its @, where anybody would break it, and
 * inside a word only when there is nowhere else. Nothing translates it. `then` is
 * what comes straight after it ("."), so that never starts a line of its own.
 * `onFix`: a letter has gone to it, and one that never came was often sent to a
 * typo, so it can be pressed to be put right.
 */
export function Address({ children, strong = false, then, onFix }: { children: string; /** in a sentence, where it is what the sentence is about */ strong?: boolean; then?: string; onFix?: () => void }) {
  const at = children.lastIndexOf("@");
  const words = at > 0 ? <>{children.slice(0, at)}<wbr />{children.slice(at)}</> : children;
  return (
    <span className="inline-block max-w-full align-top [overflow-wrap:anywhere]">
      {onFix
        ? <a href="#email" translate="no" onClick={(e) => { e.preventDefault(); onFix(); }} aria-label={`${children}, change it`} className="py-3 font-semibold text-ink underline decoration-go decoration-2 underline-offset-4">{words}</a>
        : <span translate="no" className={strong ? "font-semibold text-ink" : undefined}>{words}</span>}
      {then}
    </span>
  );
}
