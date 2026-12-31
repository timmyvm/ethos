"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Coming } from "@/components/press/Coming";
import { Face } from "@/components/press/art";
import { Chevron } from "@/components/press/icons";
import { useSecondTap } from "@/components/press/second-tap";
import { Skeleton } from "@/components/ui/Skeleton";
import { BOSS_IS, bossName, bossWords } from "@/lib/home";

/**
 * The row under the record: one thing (lib/home.ts ROW_ORDER). Where it takes them
 * somewhere it is a link or opens a sheet, flat on the ground, and it has a chevron at its
 * end and dips under a finger. Where it is only news it has neither, and there is nothing
 * to press. Its words are on the page's own left edge, and its other end is one system: what
 * the row is about stands in one place of 40, and the chevron, where there is one, is 12
 * after it and the last thing in the row. What can be heard of it is a key in that place:
 * it lies over the row and is no part of it, so pressing it is not pressing the row.
 */
export function Row({ title, line, picture, plays, tall = false, href, onGo, onPress, says, look }: {
  title: string;
  /** words, or a line of its own that can be pressed: what did not load, and trying again */
  line: ReactNode;
  /** what this is about: the lesson's record, a day off's stripe */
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

/**
 * The week's boss, on the first day they are here in his week. The week has one event, and this is it: so it is
 * a key of its own, paper with a lip, and the only thing on the page with one but the record. His face is to the
 * edges of its cover, as a game's room is on its sleeve (components/press/PictureKey.tsx), and what it is stands
 * over what it is about, and nothing else: with what to do under them as well the words were on the key's top and on
 * its lip, and that is the first thing his own page says. Nothing on it is ever cut.
 */
export function BossKey({ topic }: { topic: string }) {
  const words = bossWords(topic);
  const says = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const box = says.current, name = box?.querySelector("b");
    if (!box || !name) return;
    /* Measured as it is at rest, every time: a long name steps down until it is on one line, so the key has two whichever week it is. The longest there are, on the narrowest phone, take two of their own at the least there is (app/look/today.css). */
    const turns = () => name.getBoundingClientRect().height > parseFloat(getComputedStyle(name).lineHeight) * 1.5;
    const fit = () => { box.removeAttribute("data-step"); for (const step of ["1", "2", "two"]) { if (!turns()) return; box.setAttribute("data-step", step); } };
    fit();
    /* and again in its own letters, if they come after it does */
    document.fonts?.addEventListener("loadingdone", fit);
    const watch = new ResizeObserver(fit);
    watch.observe(box);
    return () => { document.fonts?.removeEventListener("loadingdone", fit); watch.disconnect(); };
  }, [topic]);
  return (
    <Link href="/boss?from=today" prefetch={false} data-press="" data-look="today-row" data-row="boss" data-cover="" className="choice pk boss-key" aria-label={`${words.title}. ${words.line}`}>
      <span className="pk-cover" aria-hidden="true"><span><Face mean size="100%" /></span></span>
      <span ref={says} className="pk-words min-w-0 flex-1"><span className="cap">{BOSS_IS}</span><b>{bossName(topic)}</b></span>
    </Link>
  );
}

/** The row while what goes in it is being read. */
export const RowWaiting = () => (
  <div className="up-next" aria-hidden="true">
    <span className="min-w-0 flex-1"><Skeleton type="up-next-name" lines={[168]} /><Skeleton type="up-next-line" lines={[112]} /></span>
  </div>
);
