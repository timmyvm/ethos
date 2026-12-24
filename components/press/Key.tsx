"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type MouseEvent, type ReactNode, type Ref } from "react";
import { TapTick } from "@/components/ui/TapTick";
import type { Moment } from "@/lib/haptics";
import { Coming } from "./Coming";
import { NEW_MS } from "./still";

/**
 * What a key is for, and there is one `go` on a screen.
 *   go     the one thing to do next
 *   plain  another thing you can do, on the ground's own colour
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

/**
 * The one button. Every tap in the app that is not an answer, a row or Record
 * is one of these, or a `KeyLink`. The first time it can be pressed it comes up
 * higher than when it is only let go (`data-rise`), so "you can go on" is
 * something you see.
 *
 * It is never `disabled` in the browser's sense, only `aria-disabled`: a key
 * that goes grey under a keyboard or a screen reader must not drop their place.
 * Busy is down, in its own colour, with three dots: it heard you.
 */
export function Key({ tone = "go", size, danger = false, busy = false, disabled = false, felt, children, onClick, ref, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & Look & { busy?: boolean; /** another moment than a press (lib/haptics.ts), or null for a handler that plays its own */ felt?: Moment | null; ref?: Ref<HTMLButtonElement> }) {
  const [was, setWas] = useState(disabled);
  const [rise, setRise] = useState(false);
  if (was !== disabled) { setWas(disabled); setRise(was); }
  useEffect(() => {
    if (!rise) return;
    const id = window.setTimeout(() => setRise(false), 220);
    return () => window.clearTimeout(id);
  }, [rise]);
  /* Before it is painted: a second tap can land in the first milliseconds of a screen. */
  const born = useRef(0);
  useLayoutEffect(() => { born.current = performance.now(); }, []);
  const press = (e: MouseEvent<HTMLButtonElement>) => {
    /* a keyboard's click (no detail) is never the second half of a tap */
    if (disabled || busy || (e.detail > 0 && performance.now() - born.current < NEW_MS)) return e.preventDefault();
    onClick?.(e);
  };
  return (
    <button ref={ref} type="button" {...rest} className={`key ${rest.className ?? ""}`} data-tone={tone} data-size={size} data-danger={danger ? "" : undefined} data-rise={rise ? "" : undefined} aria-disabled={disabled || undefined} aria-busy={busy || undefined} onClick={press}>
      {busy ? <span className="dots"><span className="sr-only">{typeof children === "string" ? children : "One moment"}</span><i aria-hidden="true" /><i aria-hidden="true" /><i aria-hidden="true" /></span> : children}
      {disabled || busy ? null : <TapTick sends={rest.type === "submit" || rest.type === "reset"} moment={felt === undefined ? (tone === "go" && !size ? "primary" : "tap") : felt} />}
    </button>
  );
}

/** A key that takes you to another page. It stays down until you are there (engine.ts). */
export function KeyLink({ href, tone = "go", size, danger = false, children, ref, ...rest }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & Look & { href: string; children: ReactNode; ref?: Ref<HTMLAnchorElement> }) {
  const props = { ...rest, ref, className: `key ${rest.className ?? ""}`, "data-tone": tone, "data-size": size, "data-danger": danger ? "" : undefined };
  /* out of the app, or a place on this page: neither is the router's */
  return /^(?:[a-z][a-z0-9+.-]*:|#)/i.test(href) ? <a href={href} {...props}>{children}</a> : <Link href={href} {...props}>{children}<Coming /></Link>;
}
