"use client";

import { useEffect, useState } from "react";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { Disclosure } from "@/components/ui/Disclosure";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorLine } from "@/components/ui/ErrorState";
import { LinkRow, PAGE_CLASS, Section } from "@/components/settings/Rows";
import { CANCEL_QUESTION, HELP_PLAN_FAILED, SUPPORT_EMAIL, WHATS_NEW, faqFor, problemMailto } from "@/content/settings-help";
import { helpCancelAnswer, readHelpPlan, type HelpPlan } from "@/lib/paywall-v2-copy";
import { useNativeApp } from "@/lib/use-native";
import { remindersOffered } from "@/lib/native-reminders";

/**
 * Help (#479): a person, a short FAQ, a way to report a problem, and
 * what changed lately in a few plain lines (content/settings-help.ts).
 * A question opens in place, as the phone's own disclosure rows do, and
 * its answer is a sentence or two.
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

      <Section title="Contact" className="mt-5">
        <LinkRow href={`mailto:${SUPPORT_EMAIL}`} label="Email us" value={SUPPORT_EMAIL} external />
        <LinkRow href={problemMailto("Settings, Help")} label="Report a problem" external />
      </Section>

      <Section title="Questions">
        {faqFor(native, reminders, cancel ?? undefined).map((f) =>
          f.q === CANCEL_QUESTION && view === undefined ? (
            <div key={f.q} aria-hidden data-look="help-q-held" className="group-row flex items-center">
              <Skeleton className="h-[18px] w-52" />
            </div>
          ) : f.q === CANCEL_QUESTION && cancel === null ? (
            <div key={f.q} data-look="help-q-retry" className="arrive group-row flex items-center">
              <ErrorLine
                onRetry={() => {
                  setView(undefined);
                  setTries((n) => n + 1);
                }}
              >
                {HELP_PLAN_FAILED}
              </ErrorLine>
            </div>
          ) : (
            <details key={f.q} className={`group/faq group-row !p-0 ${f.q === CANCEL_QUESTION ? "arrive" : ""}`}>
              <summary className="press-row flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                <span className="font-display min-w-0 flex-1 text-row">{f.q}</span>
                <span className="dur-base transition-transform group-open/faq:rotate-90">
                  <Disclosure />
                </span>
              </summary>
              <p className="px-4 pb-3.5 text-body text-pretty text-stone-600">{f.a}</p>
            </details>
          )
        )}
      </Section>

      <Section title="What's new">
        {WHATS_NEW.map((w) => (
          <div key={w.line} className="group-row flex gap-3">
            <span className="w-12 shrink-0 text-caption font-semibold tabular-nums text-stone-500">{w.date}</span>
            <span className="min-w-0 flex-1 text-body text-pretty text-stone-800">{w.line}</span>
          </div>
        ))}
      </Section>

      <Section title="About">
        <LinkRow href="/about?from=settings-help" label="What Ethos is" />
      </Section>
    </main>
  );
}
