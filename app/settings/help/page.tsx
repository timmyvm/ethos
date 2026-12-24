"use client";

import { useEffect, useState } from "react";
import { FoldRow, LinkRow, PAGE_CLASS, RowBones, Section } from "@/components/settings/Rows";
import { ErrorLine } from "@/components/ui/ErrorState";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { CANCEL_QUESTION, HELP_PLAN_FAILED, SUPPORT_EMAIL, faqFor, problemMailto } from "@/content/settings-help";
import { remindersOffered } from "@/lib/native-reminders";
import { helpCancelAnswer, readHelpPlan, type HelpPlan } from "@/lib/paywall-v2-copy";
import { useNativeApp } from "@/lib/use-native";

/**
 * Help (#479): the questions people have, first, because the answer is quicker
 * than a mail; then a person. A question opens in place and its answer is a
 * sentence or two (content/settings-help.ts).
 *
 * How do I cancel Premium? is answered by where this account's Premium
 * came from (#800), as the have shelf answers it: the plan is read once
 * at mount, and until it lands the question's row is held as a bar, so
 * no answer for another source is ever in the page. Every source has an
 * answer (#802, #805, #806, #809), so the held row is always replaced by a
 * row of its height and nothing under it moves; a read that failed puts
 * Try again in the row's place, at the same height, and Try again asks for
 * the profile afresh, never sharing a request that stalled (#807), and
 * lets go of nothing else (#808).
 */
export default function HelpPage() {
  /* Inside the iPhone app the reminder's answer names no Home Screen (#570). */
  const native = useNativeApp();
  /* A build that can't ring one has no reminder question (review fix F6). */
  const reminders = !native || remindersOffered() !== "no";
  /** Where Premium came from, as Settings, Plan reads it; undefined while it is read. */
  const [view, setView] = useState<HelpPlan | undefined>(undefined);
  /** Each Try again reads the plan afresh, past a profile request still out (#807, #808). */
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let live = true;
    void readHelpPlan(tries > 0).then((v) => {
      if (live) setView(v);
    });
    return () => {
      live = false;
    };
  }, [tries]);
  /* The answer for this source; null only where the read failed. */
  const cancel = view ? helpCancelAnswer(view, native) : undefined;
  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Help" back={{ href: "/settings", label: "Settings" }} />

      <Section title="Questions" className="mt-1">
        {faqFor(native, reminders, cancel ?? undefined).map((f) =>
          f.q === CANCEL_QUESTION && view === undefined ? (
            <div key={f.q} data-look="help-q-held"><RowBones /></div>
          ) : f.q === CANCEL_QUESTION && cancel === null ? (
            <div key={f.q} data-look="help-q-retry" className="go-row">
              <ErrorLine onRetry={() => { setView(undefined); setTries((n) => n + 1); }}>{HELP_PLAN_FAILED}</ErrorLine>
            </div>
          ) : (
            <FoldRow key={f.q} label={f.q}>{f.a}</FoldRow>
          )
        )}
      </Section>

      <Section title="Still stuck?">
        <LinkRow href={`mailto:${SUPPORT_EMAIL}`} label="Email us" value={SUPPORT_EMAIL} external />
        <LinkRow href={problemMailto("Settings, Help")} label="Report a problem" external />
      </Section>

      <Section>
        <LinkRow href="/about?from=settings-help" label="What Ethos is" />
      </Section>
    </main>
  );
}
