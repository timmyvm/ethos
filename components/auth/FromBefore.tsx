"use client";

import { useState } from "react";
import { Key } from "@/components/press/Key";
import { Address } from "@/components/settings/Address";
import { Overlay, useOverlayClose } from "@/components/ui/Overlay";
import { SheetHead } from "@/components/ui/SheetHead";
import { bringNow, letGo } from "@/lib/bring";
import { keepLeft, leftBehind, type Left } from "@/lib/left-guest";
import { phoneUser } from "@/lib/phone-session";

const TITLE = "Was this you?";

/**
 * Somebody recorded here with no account, and then a link opened with this one in it
 * (lib/left-guest.ts). It is very likely the same person, who asked for the link on another
 * screen. It might not be: a phone is lent, and a link can be sent by anybody. So nothing is
 * moved until they say, and the account it would go to is named.
 */
export function FromBefore({ left, onClose }: { left: Left; onClose: () => void }) {
  return <Overlay label={TITLE} onClose={onClose} className="w-full max-w-[var(--app)]"><Asks left={left} onClose={onClose} /></Overlay>;
}

function Asks({ left, onClose }: { left: Left; onClose: () => void }) {
  const close = useOverlayClose(onClose);
  const [busy, setBusy] = useState<"yes" | "no" | null>(null);
  const [wrong, setWrong] = useState(false);
  const email = phoneUser()?.email;
  const answer = async (it: "yes" | "no") => {
    setBusy(it);
    setWrong(false);
    if (it === "yes") keepLeft({ ...left, sure: true });
    const came = await (it === "yes" ? bringNow() : letGo(left)).catch(() => false);
    /* it is over as well where there turned out to be nothing of theirs to bring */
    const done = came || !leftBehind().some((l) => l.id === left.id);
    setBusy(null);
    if (done) close();
    else setWrong(true);
  };
  return (
    <div data-look="from-before" className="px-4" style={{ paddingBottom: "calc(16px + var(--safe-b))" }}>
      <SheetHead onClose={onClose} title={TITLE} cross={false} />
      <p className="mt-1 text-read text-pretty">
        Somebody recorded here before you signed in{email ? <> as <Address strong>{email}</Address></> : null}. If it wasn’t you we’ll delete it, because nobody else can open it now.
      </p>
      {wrong ? <p role="alert" className="mt-4 text-row text-pretty">That didn’t go through. Try again.</p> : null}
      <Key className="mt-6" busy={busy === "yes"} disabled={busy === "no"} onClick={() => void answer("yes")}>Put it in my Log</Key>
      <Key tone="quiet" danger className="mt-2" disabled={busy !== null} onClick={() => void answer("no")}>It wasn’t me</Key>
    </div>
  );
}
