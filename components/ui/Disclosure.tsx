/**
 * The mark on something that unfolds here: a chevron pointing down, where the rest of it will
 * be, and up once it is there. It turns over in 180ms, as long as the thing takes to unfold.
 * It is the only mark for that in the app; one that points right goes to another page.
 *
 *   <button aria-expanded={open} …><span>…</span><Disclosure open={open} /></button>
 */
export function Disclosure({ open }: { open: boolean }) {
  return (
    <svg aria-hidden="true" className="unfold" data-open={open ? "" : undefined} width="17" height="10" viewBox="0 0 18 11" fill="none" stroke="var(--ink-3)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m2 2 7 7 7-7" /></svg>
  );
}
