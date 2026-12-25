"use client";

import { useId, type HTMLAttributes, type ReactNode } from "react";
import { Chevron } from "@/components/press/icons";
import { useSecondTap } from "@/components/press/second-tap";

/**
 * A thing of theirs that is on its way: a recording that waits for a signal, a payment the bank is
 * still looking at, an email that has to be opened. It is the most important thing on its page for as
 * long as it is there, so it stands first on it, in one flat box: what it is, what will happen to it,
 * and at the most one small thing at the right.
 *
 *   <OnItsWay title="Your 0:41 is safe" line="It sends itself, or you can send it now." onPress={open}
 *     right={<Key size="s" onClick={send}>Send it</Key>} />
 *   <OnItsWay title="Your payment’s in" line="Premium turns on by itself, usually within a minute." right="dots" />
 *   <OnItsWay title="Open the link we sent to" line={<>new@example.com <button className="text-link">Send it again</button></>} />
 *
 * With `onPress` the whole box is pressed and goes down like a row; what is on it that is pressed for
 * itself (`right`, underlined words in the line) still is. Without it the box is only read. The box is
 * 88 tall and grows with what is in it, never the other way about. Where there is not the width for
 * both, the small thing goes under the words.
 */
export function OnItsWay({ title, line, right, onPress, opens, className = "", look }: {
  title: ReactNode;
  line: ReactNode;
  /** One small thing: a `size="s"` key, `dots` for three that move while something is being done, or nothing. */
  right?: ReactNode | "dots";
  onPress?: () => void;
  /** What pressing the box does, for somebody who cannot see it: "Open your recording". */
  opens?: string;
  className?: string;
  look?: string;
}) {
  const id = useId();
  const second = useSecondTap();
  return (
    <div role="status" className={`on-its-way ${className}`} data-look={look}>
      {onPress ? <button type="button" className="on-its-way-press" aria-label={opens} aria-labelledby={opens ? undefined : id} aria-haspopup="dialog" onClick={(e) => { if (!second(e)) onPress(); }} /> : null}
      <div className="on-its-way-words">
        <p id={id} className="on-its-way-title">{title}</p>
        <p className="text-caption text-pretty text-ink-2">{line}</p>
      </div>
      {right === "dots" ? <span className="dots" aria-hidden="true"><i /><i /><i /></span> : right ? <div className="on-its-way-right">{right}</div> : onPress ? <Chevron className="flex-none" /> : null}
    </div>
  );
}

/**
 * What is going on, where there is nothing about it to press: "Waiting for a signal", "Sends at 3:40 pm".
 * It is the line somebody needs most on that page, so it is ink, with the three dots of something that
 * goes on by itself, and it is never drawn as a key: a grey one that said this was the faintest thing
 * there, and looked like something to press.
 */
export function News({ children, className = "", ...rest }: { children: ReactNode } & HTMLAttributes<HTMLParagraphElement>) {
  return <p role="status" {...rest} className={`news ${className}`}>{children}<span className="dots" aria-hidden="true"><i /><i /><i /></span></p>;
}
