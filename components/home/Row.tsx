"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Key } from "@/components/press/Key";
import { Chevron } from "@/components/press/icons";
import { useSecondTap } from "@/components/press/second-tap";
import type { RowWords } from "@/lib/home";

/**
 * The row under the record: the way to the lessons, or whatever has its place
 * (lib/home.ts ROW_ORDER). It takes you somewhere, so it is flat, straight on the
 * ground, and dips in colour under a finger. Its words are on the page's own left
 * edge, and what they are about is a picture at the other end.
 */
export function Row({ title, line, picture, waiting = false, href, onPress, aside, look }: RowWords & {
  /** what this is about: the ring they are on, a freeze, the boss */
  picture?: ReactNode;
  /** something of theirs that is waiting: a dot in its place, breathing */
  waiting?: boolean;
  href?: string;
  onPress?: () => void;
  /** what can be done about it here, on a key of its own at the end, where the chevron would be */
  aside?: { word: string; /** which one, for somebody who cannot see the row */ label?: string; busy?: boolean; onPress: () => void } | null;
  /** which of them this is, for a camera */
  look: string;
}) {
  const second = useSecondTap();
  const inside: ReactNode = (
    <>
      {/* what comes of pressing its key is said here, so it is said aloud too */}
      <span className="min-w-0 flex-1"><b>{title}</b><small role={aside ? "status" : undefined}>{line}</small></span>
      {waiting ? <i data-wait="" aria-hidden="true" /> : picture ? <span className="up-next-pic" aria-hidden="true">{picture}</span> : null}
      {!aside && (href || onPress) ? <Chevron /> : null}
    </>
  );
  const shared = { "data-look": "today-row", "data-row": look, "data-press": "row", className: "up-next" } as const;
  const row = href
    ? <Link href={href} prefetch={false} onClick={(e) => { if (second(e)) e.preventDefault(); }} {...shared}>{inside}</Link>
    : onPress
      ? <button type="button" aria-haspopup="dialog" onClick={(e) => { if (!second(e)) onPress(); }} {...shared}>{inside}</button>
      : <div role="status" data-look="today-row" data-row={look} className="up-next">{inside}</div>;
  if (!aside) return row;
  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1">{row}</div>
      <Key tone="plain" size="s" busy={aside.busy} aria-label={aside.label} onClick={aside.onPress}>{aside.word}</Key>
    </div>
  );
}

/** The row while what goes in it is being read. */
export const RowWaiting = () => (
  <div className="up-next" aria-hidden="true">
    <span className="min-w-0 flex-1"><span className="today-bar skeleton" style={{ width: 118, height: 15 }} /><span className="today-bar skeleton" style={{ width: 208, height: 14, marginTop: 8 }} /></span>
  </div>
);
