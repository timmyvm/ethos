import { SUPPORT_EMAIL } from "@/content/settings-help";

/** What the report says before the person writes a word: which recording, and where it was read. */
export const AI_REPORT_COPY = {
  label: "Report this",
  subject: "Report AI feedback",
  body: (where: string, id: string | null | undefined) =>
    `What's wrong with it:\n\n\n(${id ? `Recording ${id}, ` : ""}${where})`,
} as const;

/** The report's mail: to Ethos's own address, naming the recording and the place. */
export function aiReportMailto(where: string, id?: string | null): string {
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(AI_REPORT_COPY.subject)}&body=${encodeURIComponent(
    AI_REPORT_COPY.body(where, id)
  )}`;
}

/**
 * "Report this" under an "AI-generated feedback" or "AI-generated
 * question" label (App Review 1.2, plan P2a): one quiet line that opens a
 * mail to hello@speakethos.com with the recording's id and the place it
 * was read. In the app a mail link goes to iOS (lib/native-shell.ts).
 * Caption size in the label's grey, a 44px target whose extra height sits
 * in the space around it, so the label and its line read as one.
 *
 *   <AiReport where="Results, Demos's read" id={result.repId} />
 */
export function AiReport({
  where,
  id,
  className = "",
}: {
  /** Where it was read, as the mail says it: "Results, Demos's read", "Hostile Q&A, the verdict". */
  where: string;
  /** The recording's id, when it was stored. */
  id?: string | null;
  className?: string;
}) {
  return (
    <a
      href={aiReportMailto(where, id)}
      data-ai-report
      className={`press -my-2.5 inline-flex min-h-11 items-center text-caption font-semibold text-stone-500 underline decoration-[color-mix(in_srgb,currentColor_35%,transparent)] underline-offset-2 ${className}`}
    >
      {AI_REPORT_COPY.label}
    </a>
  );
}
