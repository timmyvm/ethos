import { Children, Suspense, isValidElement, type ReactElement, type ReactNode } from "react";
import { MarketingHeader, MarketingLink } from "@/components/MarketingBack";
import { Chevron } from "@/components/press/icons";
import { ScreenHeader } from "@/components/ui/ScreenHeader";

/**
 * Privacy and Terms: a list of what is on the page, and then the page. The list
 * is made from the parts themselves, so it can never name one that is not there.
 * On a wide window it stays at the left while the words go by (`.legal`,
 * app/globals.css).
 */

interface PartProps {
  id: string;
  name: string;
  /** its heading is drawn by what is in it (components/TermsBilling.tsx) */
  own?: boolean;
  children: ReactNode;
}
export function Part({ id, name, own = false, children }: PartProps) {
  return (
    <section id={id} className="legal-part">
      {own ? null : <h2 className="section-head">{name}</h2>}
      {children}
    </section>
  );
}

export const P = ({ children }: { children: ReactNode }) => <p className="mt-3 text-read">{children}</p>;
export const Points = ({ children }: { children: ReactNode }) => <ul className="mt-3 list-disc space-y-2 pl-5 text-read marker:text-ink-3">{children}</ul>;
/** what a point is about, before what it says */
export const Lead = ({ children }: { children: ReactNode }) => <span className="font-semibold">{children}</span>;

const INLINE = "font-semibold text-ink underline decoration-go decoration-2 underline-offset-4";
export const Mail = () => <a href="mailto:hello@speakethos.com" className={INLINE}>hello@speakethos.com</a>;
/** a word in a sentence that opens the other page, and keeps the way back */
export const Inline = ({ href, children }: { href: string; children: ReactNode }) => <MarketingLink href={href} className={INLINE}>{children}</MarketingLink>;

const FOOT = "inline-flex min-h-11 items-center text-link text-ink-2";

export function Legal({ title, updated, back, intro, other, children }: {
  title: string;
  updated: string;
  /** where a stranger came from. Somebody from Settings, or from an account ask, goes back there instead (components/MarketingBack.tsx). */
  back: { href: string; label: string };
  intro: string;
  /** the other of the two */
  other: { href: string; label: string };
  children: ReactNode;
}) {
  const parts = Children.toArray(children).filter((c): c is ReactElement<PartProps> => isValidElement(c));
  return (
    <main data-wide className="legal">
      {/* Static for a stranger, so the page stays one the server can keep. */}
      <Suspense fallback={<ScreenHeader title={title} back={back} />}><MarketingHeader title={title} back={back} /></Suspense>
      <p className="mt-1 text-caption text-ink-2">Last updated {updated}</p>
      <div className="legal-page">
        <div className="legal-list">
          <p className="mt-5 text-read">{intro}</p>
          <nav aria-label="On this page" className="mt-4">
            {parts.map(({ props: { id, name } }) => <a key={id} href={`#${id}`} className="go-row">{name}<Chevron className="ml-auto" /></a>)}
          </nav>
        </div>
        <div className="legal-words">
          {parts}
          <footer className="mt-14 flex flex-wrap gap-x-6">
            <MarketingLink href={other.href} className={FOOT}>{other.label}</MarketingLink>
            <a href="mailto:hello@speakethos.com" className={FOOT}>hello@speakethos.com</a>
          </footer>
        </div>
      </div>
    </main>
  );
}
