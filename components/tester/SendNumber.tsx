"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Key } from "@/components/press/Key";
import { TEST_COPY } from "@/content/tester";
import { markSent } from "@/lib/tester-client";

/**
 * The tester number's Send (#402): the phone's share sheet with the
 * number already typed in ("My Ethos tester number is 0B5E 7A21."), so
 * sending it to Timothy is one tap and a contact; Copy where the phone
 * has no share sheet. Either way the device remembers the number went
 * (lib/tester-client.ts markSent), and the sheet over Today moves on to
 * the day's ask.
 *
 * On the tester's page it stands beside the number, small. On the test's
 * own sheet (`tile`) it is what the sheet asks for, so it is the key.
 * "Sent" and "Copied" are said by a status beside it, never inside it: a
 * live region in a button takes its name.
 */
export function SendNumber({
  number,
  surface = "ground",
  onSent,
}: {
  number: string;
  surface?: "ground" | "tile";
  onSent?: () => void;
}) {
  const [canShare, setCanShare] = useState(false);
  const [status, setStatus] = useState<"sent" | "copied" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useLayoutEffect(() => {
    setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  const done = (kind: "sent" | "copied") => {
    markSent(number);
    setStatus(kind);
    onSent?.();
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus(null), 2000);
  };
  const copy = () =>
    navigator.clipboard
      ?.writeText(number)
      .then(() => done("copied"))
      .catch(() => {});
  const tap = () => {
    if (!canShare) return void copy();
    navigator
      .share({ text: TEST_COPY.share(number) })
      .then(() => done("sent"))
      .catch((e: unknown) => {
        // Closing the sheet is no answer; anything else falls back to Copy.
        if ((e as { name?: string } | null)?.name !== "AbortError") void copy();
      });
  };

  const label = status === "sent" ? TEST_COPY.sent : status === "copied" ? TEST_COPY.copied : canShare ? TEST_COPY.send : TEST_COPY.copy;
  return (
    <>
      <Key tone={surface === "tile" ? "go" : "plain"} size={surface === "tile" ? undefined : "s"} onClick={tap} aria-label={canShare ? TEST_COPY.sendLabel : TEST_COPY.copyLabel} className="shrink-0">{label}</Key>
      <span role="status" className="sr-only">
        {status === "sent" ? TEST_COPY.sent : status === "copied" ? TEST_COPY.copied : ""}
      </span>
    </>
  );
}
