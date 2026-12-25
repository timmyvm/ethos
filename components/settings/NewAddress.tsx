"use client";

import { useState } from "react";
import { Counting } from "@/components/auth/Inbox";
import { Address } from "@/components/settings/Address";
import { OnItsWay } from "@/components/ui/OnItsWay";
import { LINK_LIVES_MS, changeEmail } from "@/lib/account-settings";
import { clockTime } from "@/lib/time-label";
import { AGAIN_MS, useSecondsLeft } from "@/lib/use-seconds-left";

/** The one they said to leave, for as long as the app is open: nothing about it is kept, because its link is dead within the hour. */
let left: string | null = null;

/**
 * A new email that is waiting to be opened. Nothing about the account has changed until it
 * is, so it is a box of its own under their name: which inbox to look in, the letter again,
 * and the way to leave things as they are. It is there for as long as the link works.
 *
 * Nothing on the server takes a link back, so keeping the old address is leaving that link
 * alone, and the box says so and until when.
 */
export function NewAddress({ to, sentAt, now }: { to: string; /** when its letter went (ms), where the auth server says */ sentAt: number | null; /** the address the account has */ now: string | null }) {
  const [sent, setSent] = useState(sentAt);
  const [state, setState] = useState<"rest" | "sending" | "kept">(left === to ? "kept" : "rest");
  /** another has gone, and only the last one works */
  const [newest, setNewest] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const [opened] = useState(() => left === to);
  const wait = useSecondsLeft(sent === null ? 0 : sent + AGAIN_MS);
  const until = sent === null ? null : sent + LINK_LIVES_MS;
  if (opened || (until !== null && until < Date.now())) return null;

  if (state === "kept") {
    return <OnItsWay className="mt-5" look="settings-new-email" title={now ? <>Your email stays <Address>{now}</Address></> : "Your email stays as it is"} line={`Leave that link alone. It stops working ${until === null ? "within the hour" : `at ${clockTime(new Date(until))}`}.`} />;
  }
  async function again() {
    setState("sending");
    setWrong(null);
    const r = await changeEmail(to, now);
    if (r.ok) { setSent(Date.now()); setNewest(true); }
    else setWrong(r.error ?? "That didn’t go through. Try again.");
    setState("rest");
  }
  return (
    <OnItsWay
      className="mt-5"
      look="settings-new-email"
      title={<>Open the {newest ? "newest " : ""}link we sent to <Address>{to}</Address></>}
      line={
        <>
          {wrong ? <span role="alert" className="block text-bad-ink">{wrong}</span> : null}
          <span className="new-email-ways">
            {wait > 0 ? <Counting left={wait}>Send it again</Counting> : <button type="button" className="text-link" aria-disabled={state === "sending" || undefined} onClick={() => { if (state !== "sending") void again(); }}>Send it again</button>}
            <button type="button" className="text-link" onClick={() => { left = to; setState("kept"); }}>Keep the old one</button>
          </span>
        </>
      }
      right={state === "sending" ? "dots" : undefined}
    />
  );
}
