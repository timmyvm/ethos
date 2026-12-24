"use client";

import Link from "next/link";
import { Coming } from "./Coming";
import { useLayoutEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { TapTick } from "@/components/ui/TapTick";
import { NEW_MS } from "./still";

/** How the fact at the right end is said: a word, something for today, something earned, something won, something that costs money. */
type FactTone = "plain" | "now" | "good" | "gold" | "royal";
const FACT: Record<FactTone, string> = {
  plain: "text-ink-2",
  now: "text-ink",
  good: "text-good-ink",
  gold: "text-gold-ink",
  royal: "text-royal-ink",
};

interface Said {
  /** from components/press/art.tsx: one base, one shade, one small light */
  art: ReactNode;
  title: ReactNode;
  /** what happens, or what it is: one line */
  line?: ReactNode;
}

const Words = ({ title, line, fact, tone = "plain", waiting = false }: Omit<Said, "art"> & { fact?: ReactNode; tone?: FactTone; waiting?: boolean }) => (
  <span className="min-w-0 flex-1">
    <span className="pk-name">
      <span className="min-w-0">{title}</span>
      {waiting ? <span className="dots pk-dots"><span className="sr-only">One moment</span><i aria-hidden="true" /><i aria-hidden="true" /><i aria-hidden="true" /></span> : fact ? <span className={`pk-fact ${FACT[tone]}`}>{fact}</span> : null}
    </span>
    {line ? <small>{line}</small> : null}
  </span>
);

/**
 * A thing you can go and do, as one big key: its picture, its name, one line
 * saying what happens, and at the right the one fact about it that matters
 * today ("Level 2", "2 rounds left", "Premium"). Games is a column of these.
 *
 *   <PictureKey art={art.qa} title="Q&A" line="Demos cuts in. Hold your pause" fact="Level 2" onClick={play} />
 *
 * With `href` it is a link, and stays down until the next page is there. With
 * `onClick` it is a button; `busy` holds it down while it gets there. When it
 * cannot be pressed it is `off`: already down, its picture gone grey, and its
 * line says what would bring it back. Nothing is `off` for looks: something
 * that costs money is in full colour and says so.
 */
export function PictureKey({ art, title, line, fact, tone, href, onClick, off = false, busy = false, opens }: Said & {
  fact?: ReactNode;
  tone?: FactTone;
  href?: string;
  onClick?: () => void;
  off?: boolean;
  busy?: boolean;
  /** a sheet comes up, rather than a page */
  opens?: "dialog";
}) {
  /* The second half of a double tap on the last screen is not a press on this one (Key.tsx). */
  const born = useRef(0);
  useLayoutEffect(() => { born.current = performance.now(); }, []);
  const early = (e: MouseEvent) => e.detail > 0 && performance.now() - born.current < NEW_MS;
  const inside = (
    <>
      <span className="art" aria-hidden="true">{art}</span>
      <Words title={title} line={line} fact={fact} tone={tone} waiting={busy} />
    </>
  );
  if (href && !off) return <Link href={href} className="choice pk" data-haptic="tap" onClick={(e) => { if (early(e)) e.preventDefault(); }}>{inside}<Coming /></Link>;
  return (
    <button type="button" aria-disabled={off || undefined} aria-busy={busy || undefined} aria-haspopup={opens} className="choice pk" onClick={(e) => { if (!off && !busy && !early(e)) onClick?.(); }}>
      {inside}
      {off || busy ? null : <TapTick />}
    </button>
  );
}

/**
 * The same thing to look at and not to press: flat, straight on the ground, with
 * room at the right for a small key of its own. A thing in the Shop, a thing earned.
 */
export function PictureRow({ art, title, line, end, size = 60, className = "" }: Said & { end?: ReactNode; size?: number; className?: string }) {
  return (
    <div className={`pk-row ${className}`}>
      <span className="art" style={{ width: size, height: size }} aria-hidden="true">{art}</span>
      <Words title={title} line={line} />
      {end}
    </div>
  );
}
