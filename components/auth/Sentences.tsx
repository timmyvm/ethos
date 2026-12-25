import { Fragment, type ReactNode } from "react";

/**
 * Small words of more than one sentence. One that does not fit on what is left of a line
 * begins the next, whole, and is not broken over the two: "Links last an hour and work once."
 * and then "Your recording is still here.", and never "Your" at the end of the first. The
 * narrowest phones have no room to be so particular, and there it is one run of words
 * (app/globals.css `.by-sentence`). A question belongs to its answer, so it does not end one.
 * Words with something else among them (an address, a link) are left as they are.
 */
export function Sentences({ children }: { children: ReactNode }) {
  if (typeof children !== "string") return children;
  const all = children.split(". ");
  return all.map((s, i) => <Fragment key={i}>{i ? " " : null}<span className="by-sentence">{i < all.length - 1 ? `${s}.` : s}</span></Fragment>);
}
