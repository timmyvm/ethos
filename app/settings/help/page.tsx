"use client";

import { CodeRow } from "@/components/premium/Code";
import { FoldRow, LinkRow, PAGE_CLASS, Section } from "@/components/settings/Rows";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { faqFor } from "@/content/help";
import { SUPPORT_EMAIL, problemMailto } from "@/content/settings-help";
import { remindersOffered } from "@/lib/native-reminders";
import { useNativeApp } from "@/lib/use-native";

/**
 * Help (#479): the questions people have, first, because the answer is quicker
 * than a mail; then a person. A question opens in place and its answer is a
 * sentence or two (content/help.ts). Nothing on it is read from anywhere, so
 * nothing on it can fail: How do I cancel Premium? is answered the same way
 * whatever plan they have, and with no signal.
 */
export default function HelpPage() {
  /* Inside the iPhone app the reminder's answer names no Home Screen (#570), and a build that can't ring one has no reminder question. */
  const native = useNativeApp();
  const reminders = !native || remindersOffered() !== "no";
  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Help" back={{ href: "/settings", label: "Settings" }} />

      <Section held className="mt-3">
        {faqFor(native, reminders).map((f) => <FoldRow key={f.q} label={f.q}>{f.a}</FoldRow>)}
      </Section>

      <Section held title="Still stuck?">
        <LinkRow href={`mailto:${SUPPORT_EMAIL}`} label="Write to me" value={SUPPORT_EMAIL} external />
        <LinkRow href={problemMailto("Settings, Help")} label="Report a problem" external />
      </Section>

      <Section held className="held-apart">
        <LinkRow href="/about?from=settings-help" label="What Ethos is" />
        {/* for the few who have one, and nothing at all in the app or for whoever has Premium */}
        <CodeRow />
      </Section>
    </main>
  );
}
