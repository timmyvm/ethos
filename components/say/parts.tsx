"use client";

import { Fragment, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { curly } from "@/lib/typeset";
import { sizeOf, wholeOf, type Gap } from "@/lib/say-view";

/** One of them, as a row has it, and every row alike: what they said, struck, and the better words on the line under it. */
export const Pair = ({ said, better }: { said: string; better: string }) => (
  <span className="say-pair"><s>{curly(said)}</s><b>{curly(better)}</b></span>
);

/**
 * Their sentence with the better words in it, from the first time they read it to the answer.
 * It is the same letters in the same places the whole time (`data-show`):
 *
 *   read   the better words are green
 *   blank  they have gone down through a rule, and the first letter of each is left standing
 *          on it: they are talking, and it is theirs to remember
 *   told   they are back, and the rest of the sentence steps behind them
 *
 * A letter goes and comes back one after another, so somebody sees where it went. To a
 * screen reader it is the sentence, whole: hearing it is not looking at it.
 */
export function Sentence({ gap, show }: { gap: Gap; show: "read" | "blank" | "told" }) {
  let k = 0;
  const word = (w: string) => { const [first, ...rest] = [...w]; return <span className="say-word"><b>{first}</b>{rest.map((c, i) => <i key={i} style={{ "--k": k++ } as CSSProperties}><span>{c}</span></i>)}</span>; };
  /* what stands right up against one of them stays with it when a line turns */
  const held = (i: number, of: number, inside: ReactNode) => (i === 0 && gap.lead) || (i === of - 1 && gap.tail) ? <span className="whitespace-nowrap">{i === 0 ? gap.lead : null}{inside}{i === of - 1 ? gap.tail : null}</span> : inside;
  const words = gap.words.map((w, i) => <Fragment key={i}>{i ? " " : null}{held(i, gap.words.length, word(w))}</Fragment>);
  /* how many letters there are and how many in the longest word: a phrase that stands by itself is set as big as both let it be (app/look/say.css) */
  return (
    <p className="say-sentence" data-size={sizeOf(gap)} data-show={show} data-say-sentence="" style={{ "--n": k, "--long": Math.max(...gap.words.map((w) => w.length)) } as CSSProperties}>
      <span className="sr-only">{wholeOf(gap)}</span>
      <span aria-hidden="true">{gap.before}{words}{gap.after}</span>
    </p>
  );
}

/** A line of words that is one line, whatever it says and however wide the phone is: it steps down until it is. */
export function OneLine({ children, sizes, className = "", as: Tag = "p", focusRef, ...rest }: { children: ReactNode; /** px, the biggest first */ sizes: readonly number[]; className?: string; as?: "p" | "h1"; focusRef?: (el: HTMLElement | null) => void } & Record<`data-${string}`, string | undefined> & { tabIndex?: number }) {
  const el = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const node = el.current;
    if (!node) return;
    /* a size read inside a transition is the size before it, and with less motion every change is one (lib/topic-lines.ts) */
    node.style.setProperty("transition", "none", "important");
    const fit = () => { for (const px of sizes) { node.style.fontSize = `${px}px`; if (node.scrollWidth <= node.clientWidth + 0.5) return; } };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(node.parentElement ?? node);
    void document.fonts?.ready.then(fit);
    return () => watch.disconnect();
  });
  return <Tag ref={(node: HTMLElement | null) => { el.current = node; focusRef?.(node); }} className={`say-one ${className}`} {...rest}>{children}</Tag>;
}
