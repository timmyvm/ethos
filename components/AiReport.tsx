"use client";

import { useState } from "react";
import { Choices } from "@/components/press/Choices";
import { Key } from "@/components/press/Key";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetPage } from "@/components/ui/SheetPage";
import { SUPPORT_EMAIL } from "@/content/settings-help";

/** What there is to say about something a model wrote. Three, in the order they happen. */
const REASONS = [
  { id: "wrong", label: "It’s wrong about me" },
  { id: "unsaid", label: "I never said that" },
  { id: "rude", label: "It’s rude, or not safe" },
] as const;

/** What the report says before the person writes a word: which recording, and where it was read. */
export const AI_REPORT_COPY = {
  label: "Report this",
  title: "What’s wrong with it?",
  line: "Your answer goes in an email to us, ready to send.",
  key: "Write the email",
  subject: "Report AI feedback",
  body: (where: string, id: string | null | undefined, reason?: string) =>
    `What’s wrong with it: ${reason ? `${reason}.` : ""}\n\n\n(${id ? `Recording ${id}, ` : ""}${where})`,
} as const;

/** The report's mail: to Ethos's own address, naming the recording, the place and what is wrong with it. */
export function aiReportMailto(where: string, id?: string | null, reason?: string): string {
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(AI_REPORT_COPY.subject)}&body=${encodeURIComponent(
    AI_REPORT_COPY.body(where, id, reason)
  )}`;
}

/**
 * "Report this" beside an "AI-generated feedback" label (App Review 1.2, plan P2a): one quiet
 * word that opens the same small sheet wherever it stands. Three things that can be wrong with
 * it, and a key that puts the one they pick in an email with the recording and the place it was
 * read in it. It is theirs to send: nothing goes anywhere from here.
 *
 *   <AiReport where="Results, Demos's read" id={result.repId} />
 */
export function AiReport({ where, id }: {
  /** Where it was read, as the mail says it: "Results, Demos's read", "Hostile Q&A, the verdict". */
  where: string;
  /** The recording's id, when it was stored. */
  id?: string | null;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" data-ai-report="" aria-haspopup="dialog" className="text-link ai-report" onClick={() => setOpen(true)}>{AI_REPORT_COPY.label}</button>
      {open ? <Why where={where} id={id} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function Why({ where, id, onClose }: { where: string; id?: string | null; onClose: () => void }) {
  const [why, setWhy] = useState<string | null>(null);
  return (
    <SheetPage id="report" label={AI_REPORT_COPY.title} title={AI_REPORT_COPY.title} look="ai-report" onClose={onClose} foot={<Write to={aiReportMailto(where, id, REASONS.find((r) => r.id === why)?.label)} up={why !== null} onClose={onClose} />}>
      <p className="-mt-1 mb-4 text-body text-balance text-ink-2">{AI_REPORT_COPY.line}</p>
      <Choices label={AI_REPORT_COPY.title} options={[...REASONS]} value={why ? [why] : []} onPick={setWhy} />
    </SheetPage>
  );
}

/** Inside the sheet, so it goes as a pull or Escape would take it, and the email is what is left. */
function Write({ to, up, onClose }: { to: string; up: boolean; onClose: () => void }) {
  const close = useOverlayClose(onClose);
  return <Key wants="Pick one" disabled={!up} onClick={() => { window.location.href = to; close(); }}>{AI_REPORT_COPY.key}</Key>;
}
