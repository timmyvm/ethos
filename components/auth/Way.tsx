"use client";

import Link, { useLinkStatus } from "next/link";
import { useEffect, type MouseEvent, type ReactNode } from "react";
import { useSecondTap } from "@/components/press/second-tap";
import { TapTick } from "@/components/ui/TapTick";

interface WayProps {
  /** whose it is: 20 across */
  mark: ReactNode;
  /** what it says, and it never says anything else */
  children: string;
  /** pressed, and they have not answered */
  pending?: boolean;
  /** another of them is pending */
  off?: boolean;
  onPress?: () => void;
  /** a page of ours, and not somebody else's */
  href?: string;
  /** that page is on its way, or not any more */
  onGoing?: (going: boolean) => void;
  "data-way"?: string;
}

/**
 * One of the ways in: Apple, Google, an email. Each is the app's own `plain` key
 * (components/press/Key.tsx), with one line, one lip, one face and one size of word, so
 * wherever two or three of them stand together they are plainly one set. Only the mark is
 * whoever's it is. The marks stand in a column, 20 in from the key's edge, and the words are
 * in the middle of it.
 *
 * Pressed, it stays down with the three dots every key here has while it works, and its mark
 * stays, so it can be seen who is being asked. The others go flat and grey, mark and all,
 * until there is an answer.
 */
export function Way({ mark, children, pending = false, off = false, onPress, href, onGoing, ...rest }: WayProps) {
  const second = useSecondTap();
  const press = (e: MouseEvent) => {
    if (pending || off || second(e)) return e.preventDefault();
    onPress?.();
  };
  const look = { ...rest, className: "key way", "data-tone": "plain", "aria-disabled": off || undefined, "aria-busy": pending || undefined, onClick: press };
  const inside = (
    <>
      <span className="way-mark" aria-hidden="true">{mark}</span>
      {pending ? <span className="dots"><span className="sr-only">{children}</span><i aria-hidden="true" /><i aria-hidden="true" /><i aria-hidden="true" /></span> : <span>{children}</span>}
    </>
  );
  return href
    ? <Link href={href} {...look}>{inside}{onGoing ? <Going tell={onGoing} /> : null}</Link>
    : <button type="button" {...look}>{inside}{pending || off ? null : <TapTick />}</button>;
}

/** Inside a link: whether the page it opens is still on its way. */
function Going({ tell }: { tell: (going: boolean) => void }) {
  const { pending } = useLinkStatus();
  useEffect(() => { tell(pending); }, [pending, tell]);
  return null;
}
