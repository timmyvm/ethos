"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Coming } from "@/components/press/Coming";
import { Chevron } from "@/components/press/icons";
import { useSecondTap } from "@/components/press/second-tap";
import { Skeleton } from "@/components/ui/Skeleton";

/**
 * The row under the record: one thing (lib/home.ts ROW_ORDER). Where it takes them
 * somewhere it is a link or opens a sheet, flat on the ground, and it has a chevron at its
 * end and dips under a finger. Where it is only news it has neither, and there is nothing
 * to press. Its words are on the page's own left edge, and what they are about is a
 * picture at the other end. What can be heard of it is a key past the end of it, and
 * pressing that is not pressing the row.
 */
export function Row({ title, line, picture, plays, tall = false, href, onGo, onPress, says, look }: {
  title: string;
  /** words, or a line of its own that can be pressed: what did not load, and trying again */
  line: ReactNode;
  /** what this is about: the lesson's record, a day off, the boss */
  picture?: ReactNode;
  /** the key that plays the ums in it (components/result/UmsKey.tsx) */
  plays?: ReactNode;
  /** three lines of words, or the one row of the week that is an event, with a bigger picture. It takes the air round it, and none of the record's room. */
  tall?: boolean;
  href?: string;
  /** as they go there */
  onGo?: () => void;
  onPress?: () => void;
  /** the page says it is offline, in this row and nowhere else on it (components/OfflineNote.tsx) */
  says?: "offline";
  /** which of them this is, for a camera */
  look: string;
}) {
  const second = useSecondTap();
  /* beside a key the smallest phone has no room for the day, which "That’s today done" says over it: two lines of it came out of the record's room, and the record out of its place */
  const day = plays ? title.search(/ today$/) : -1;
  const inside = (
    <>
      <span className="min-w-0 flex-1"><b>{day < 0 ? title : <>{title.slice(0, day)}<span className="roomy"> today</span></>}</b>{typeof line === "string" ? <small>{line}</small> : line}</span>
      {picture ? <span className="up-next-pic" aria-hidden="true">{picture}</span> : null}
      {href || onPress ? <Chevron /> : null}
    </>
  );
  const shared = { "data-look": "today-row", "data-row": look, "data-tall": tall ? "" : undefined, "data-says": says, className: "up-next" } as const;
  if (href) {
    const link = <Link href={href} prefetch={false} onClick={(e) => { if (second(e)) return e.preventDefault(); onGo?.(); }} data-press="row" {...shared}>{inside}<Coming /></Link>;
    return plays ? <div className="up-next-two">{link}{plays}</div> : link;
  }
  if (onPress) return <button type="button" aria-haspopup="dialog" onClick={(e) => { if (!second(e)) onPress(); }} data-press="row" {...shared}>{inside}</button>;
  return <div role="status" {...shared}>{inside}</div>;
}

/** The row while what goes in it is being read. */
export const RowWaiting = () => (
  <div className="up-next" aria-hidden="true">
    <span className="min-w-0 flex-1"><Skeleton type="up-next-name" lines={[168]} /><Skeleton type="up-next-line" lines={[112]} /></span>
  </div>
);
