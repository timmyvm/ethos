"use client";

import { useState } from "react";
import { Key } from "@/components/press/Key";
import { Player, useRecording } from "@/components/press/Player";
import { Address } from "@/components/settings/Address";
import { Confirm } from "@/components/ui/Confirm";
import { Overlay, useOverlayClose } from "@/components/ui/Overlay";
import { SheetHead } from "@/components/ui/SheetHead";
import { bringNow, letGo } from "@/lib/bring";
import { keepLeft, leftBehind, type Left } from "@/lib/left-guest";
import type { LeftRecording } from "@/lib/left-recording";
import { dayWords } from "@/lib/log";
import { phoneUser } from "@/lib/phone-session";
import { curly } from "@/lib/typeset";

const TITLE = "Was this you?";

/**
 * Somebody recorded here with no account, and then a link opened with this one in it
 * (lib/left-guest.ts). It is very likely the same person, who asked for the link on another
 * screen. It might not be: a phone is lent, and a link can be sent by anybody. So nothing is
 * moved until they say, and the account it would go to is named.
 *
 * What they are asked about is there to answer with: what was talked about, the day, and the
 * recording itself, to be heard. `was` is undefined where that could not be read, and then
 * there are only the words.
 */
export function FromBefore({ left, was, onClose }: { left: Left; was: LeftRecording | undefined; onClose: () => void }) {
  return <Overlay label={TITLE} onClose={onClose} className="w-full max-w-[var(--app)]"><Asks left={left} was={was} onClose={onClose} /></Overlay>;
}

function Asks({ left, was, onClose }: { left: Left; was: LeftRecording | undefined; onClose: () => void }) {
  const close = useOverlayClose(onClose);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [sure, setSure] = useState(false);
  const email = phoneUser()?.email;
  const many = !!was && was.more > 0;
  /** it is over as well where there turned out to be nothing of theirs left to bring or to delete */
  const over = () => !leftBehind().some((l) => l.id === left.id);
  const mine = async () => {
    setBusy(true);
    setWrong(false);
    keepLeft({ ...left, sure: true });
    const came = await bringNow().catch(() => false);
    if (came || over()) return close();
    setBusy(false);
    setWrong(true);
  };
  return (
    <div data-look="from-before" className="px-4" style={{ paddingBottom: "calc(16px + var(--safe-b))" }}>
      <SheetHead onClose={onClose} title={TITLE} cross={false} />
      <p className="mt-1 text-body text-pretty text-ink-2">{!was ? "Somebody" : many ? "They were" : "It was"} recorded here before you signed in{email ? <> as <Address strong then=".">{email}</Address></> : "."}</p>
      {was ? <It was={was} /> : null}
      {wrong ? <p role="alert" className="mt-5 text-body text-pretty text-bad-ink">That didn’t go through. {many ? "They’re" : "It’s"} still here.</p> : null}
      <Key className={wrong ? "mt-3" : "mt-6"} busy={busy} onClick={() => void mine()}>{wrong ? "Try again" : many ? "Put them in my Log" : "Put it in my Log"}</Key>
      <Key tone="quiet" className="mt-2" disabled={busy} onClick={() => setSure(true)}>It wasn’t me</Key>
      {sure ? (
        <Confirm
          title={many ? `Delete those ${was.more + 1} recordings?` : "Delete that recording?"}
          line={`Nobody else can open ${many ? "them" : "it"}.`}
          action={many ? "Delete them" : "Delete it"}
          keep={many ? "Keep them for now" : "Keep it for now"}
          onYes={async () => {
            const gone = await letGo(left).catch(() => false);
            if (!gone && !over()) return `That didn’t go through. ${many ? "They’re" : "It’s"} still here.`;
            window.setTimeout(close, 0);
            return null;
          }}
          onClose={() => setSure(false)}
        />
      ) : null}
    </div>
  );
}

function It({ was }: { was: LeftRecording }) {
  const sound = useRecording(was.sound, was.seconds);
  return (
    <div className="mt-6">
      <p className="text-lead text-balance">{curly(was.topic)}</p>
      <p className="mt-0.5 text-caption text-ink-2">{dayWords(was.at)}{was.more > 0 ? `, the newest of ${was.more + 1}` : ""}</p>
      <Player className="mt-3" sound={sound} name={was.topic} ums={was.ums} quiets={was.quiets} length />
    </div>
  );
}
