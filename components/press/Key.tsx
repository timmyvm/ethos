"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type MouseEvent, type ReactNode, type Ref } from "react";
import { TapTick } from "@/components/ui/TapTick";
import type { Moment } from "@/lib/haptics";
import { Coming } from "./Coming";
import { RED_MS, useSecondTap } from "./second-tap";

/**
 * What a key is for, and there is one `go` on a screen.
 *   go     the one thing to do next
 *   plain  another thing you can do: a key of paper
 *   quiet  words only, in the slot under the main one: Later, Not now, Skip
 *   card   on a coloured ground, cut from white (set --card-ink to that ground's word colour)
 *   royal  it costs money
 *   good, gold, bad  a verdict's own key. `bad` is only for deleting what they asked to delete.
 */
type Tone = "go" | "plain" | "quiet" | "card" | "royal" | "good" | "gold" | "bad";
type KeySize = "s" | "sq";

interface Look {
  tone?: Tone;
  /** s: beside something, 36 tall. sq: a square one, for a picture. */
  size?: KeySize;
  /** its words are red: it deletes or cancels something they kept (plain and quiet) */
  danger?: boolean;
}

/** how long a key takes to come up for the first time, and its words to change with it (app/globals.css `.key-says`) */
const RISE_MS = 220;

/**
 * The two things a key can say: what would bring it up, and what it does. As it comes up
 * its own words come in from under it and the others go out over the top, and going back
 * down it is the other way about. While it stays down its words only change ("6 more
 * letters", "5 more letters"): somebody is typing, and nothing should move at every letter.
 */
function Says({ asks, wants, children }: { asks: boolean; wants?: string; children: ReactNode }) {
  const words = asks ? wants : children;
  const said = useRef<ReactNode>(words);
  const [turn, setTurn] = useState<{ asks: boolean; from: ReactNode }>({ asks, from: null });
  if (turn.asks !== asks) setTurn({ asks, from: said.current });
  useEffect(() => { said.current = words; });
  useEffect(() => {
    if (turn.from === null) return;
    const id = window.setTimeout(() => setTurn((t) => ({ ...t, from: null })), RISE_MS);
    return () => window.clearTimeout(id);
  }, [turn]);
  return (
    <span className="key-says" data-turn={turn.from === null ? undefined : asks ? "down" : "up"}>
      {turn.from === null ? null : <span className="key-was" aria-hidden="true">{turn.from}</span>}
      <span key={asks ? "wants" : "does"} className="key-now">{words}</span>
    </span>
  );
}

/**
 * A small key is as wide from the start as the widest thing it will ever say: its words,
 * the words it will have afterwards (`or`), and the three dots in between. One that got
 * wider as it was pressed moved its own edge under the finger, and stood out of line with
 * the keys over and under it.
 */
const Room = ({ or, dots, children }: { or?: string; dots: boolean; children: ReactNode }) => (
  <span className="key-room"><span>{children}</span>{or ? <span aria-hidden="true">{or}</span> : null}{dots ? <span aria-hidden="true" className="dots"><i /><i /><i /></span> : null}</span>
);

/**
 * The one button. Every tap in the app that is not an answer, a row or Record
 * is one of these, or a `KeyLink`. The first time it can be pressed it comes up
 * higher than when it is only let go (`data-rise`), so "you can go on" is
 * something you see.
 *
 * A key that is down says what brings it up: `wants`. As it comes up the words turn
 * over to its own. Pressed while it is down it says no, and those words stand out for a
 * moment (engine.ts, `data-no`).
 *
 *   <Key wants="Pick one" disabled={!picked} onClick={next}>Continue</Key>
 *
 * It is never `disabled` in the browser's sense, only `aria-disabled`: a key
 * that goes grey under a keyboard or a screen reader must not drop their place.
 * Busy is down, in its own colour, with three dots: it heard you.
 */
export function Key({ tone = "go", size, danger = false, busy: working, disabled = false, wants, or, felt, children, onClick, ref, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & Look & { busy?: boolean; /** what a small key will say after this ("Linked", "Saved"): it has the room for it from the start */ or?: string; /** what brings it up, said on it for as long as it is down: "Pick one", "5 more coins to go" */ wants?: string; /** another moment than a press (lib/haptics.ts), or null for a handler that plays its own */ felt?: Moment | null; ref?: Ref<HTMLButtonElement> }) {
  const busy = !!working;
  const [was, setWas] = useState(disabled);
  const [rise, setRise] = useState(false);
  if (was !== disabled) { setWas(disabled); setRise(was); }
  useEffect(() => {
    if (!rise) return;
    const id = window.setTimeout(() => setRise(false), RISE_MS);
    return () => window.clearTimeout(id);
  }, [rise]);
  const second = useSecondTap(true, !disabled, danger || tone === "bad" ? RED_MS : undefined);
  /* It cannot be pressed yet, and says so (engine.ts). One that was just pressed is down as well (`data-held`), and wants nothing more of anybody. A key that has asked for something once goes on being drawn as one that can. */
  const no = disabled && !busy && (rest as { "data-held"?: string })["data-held"] === undefined ? "" : undefined;
  const asks = no === "" && !!wants;
  const [turns, setTurns] = useState(asks);
  if (asks && !turns) setTurns(true);
  const press = (e: MouseEvent<HTMLButtonElement>) => {
    if (disabled || busy || second(e)) return e.preventDefault();
    onClick?.(e);
  };
  const says = turns ? <Says asks={asks} wants={wants}>{children}</Says> : children;
  const dots = <span className="dots"><span className="sr-only">{typeof children === "string" ? children : "One moment"}</span><i aria-hidden="true" /><i aria-hidden="true" /><i aria-hidden="true" /></span>;
  return (
    <button ref={ref} type="button" {...rest} className={`key ${rest.className ?? ""}`} data-tone={tone} data-size={size} data-danger={danger ? "" : undefined} data-rise={rise ? "" : undefined} data-wants={asks ? "" : undefined} data-no={no} data-why={no} aria-disabled={disabled || undefined} aria-busy={busy || undefined} onClick={press}>
      {size === "s" && (or || working !== undefined) ? <Room or={or} dots={working !== undefined}>{busy ? dots : says}</Room> : busy ? dots : says}
      {(disabled && no === undefined) || busy ? null : <TapTick sends={rest.type === "submit" || rest.type === "reset"} moment={felt === undefined ? (tone === "go" && !size ? "primary" : "tap") : felt} />}
    </button>
  );
}

/** A key that takes you to another page. It stays down until you are there (engine.ts). */
export function KeyLink({ href, tone = "go", size, danger = false, children, ref, ...rest }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & Look & { href: string; children: ReactNode; ref?: Ref<HTMLAnchorElement> }) {
  const props = { ...rest, ref, className: `key ${rest.className ?? ""}`, "data-tone": tone, "data-size": size, "data-danger": danger ? "" : undefined };
  /* out of the app, or a place on this page: neither is the router's */
  return /^(?:[a-z][a-z0-9+.-]*:|#)/i.test(href) ? <a href={href} {...props}>{children}</a> : <Link href={href} {...props}>{children}<Coming /></Link>;
}
