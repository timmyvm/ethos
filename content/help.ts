import { CANCEL_HELP } from "@/lib/paywall-v2-copy";

/**
 * Settings, Help (#479): what people ask, in plain words, each answered in a
 * sentence or two. Every answer is checked against the code that makes it true,
 * named beside it, so the next edit checks it again; COPY-RULES holds every
 * line (lib/settings-index.test.ts, "Help's words").
 */

/** The reminder question, which has an answer of its own in the app, and no place in a build that cannot ring one. */
const REMINDER_QUESTION = "Why didn’t my reminder come?";

/** One answer for every plan and for none, so nothing is read first and the question is never missing from the list. */
export const CANCEL_QUESTION = "How do I cancel Premium?";

/** The reminder's answer in the iPhone app: no Home Screen there, and what can stop it is the phone's own Notifications setting (lib/native-reminders.ts). */
export const NATIVE_REMINDER_ANSWER =
  "Either you’d already talked that day, or it was in your quiet hours. If it was neither, check notifications are on in Settings, Notifications, Ethos.";

/** In the order they are asked, and each begins with its answer. */
export const FAQ: readonly { q: string; a: string }[] = [
  {
    // lib/dimension-rows.ts (#471): rows out of 100; lib/index-score.ts: the Ethos number out of 1000; the key under the score (components/result/Every.tsx SHEET_NAME).
    q: "How is my Ethos number worked out?",
    a: "From your ums, your pauses, your pace and the rest, each out of 100. Together they make one number out of 1000. Press Every number under it to see them.",
  },
  {
    // The privacy page (#452): OpenAI and Anthropic, under terms that keep it out of what they build.
    q: "Who hears my recordings?",
    a: "Two companies: OpenAI turns your audio into words, and Anthropic writes the feedback. Neither may use it to build their AI. The privacy policy has the rest.",
  },
  {
    // lib/paywall-v2-copy.ts: true of a plan on the web, one from Apple, a free trial and a code alike.
    q: CANCEL_QUESTION,
    a: CANCEL_HELP,
  },
  {
    // app/api/push/cron: never on a day already practised (#143), never in quiet hours; an iPhone tab cannot (#430).
    q: REMINDER_QUESTION,
    a: "Either you’d already talked that day, or it was in your quiet hours. On an iPhone, Ethos has to be on your Home Screen too.",
  },
  {
    // lib/shop.ts: the freeze's blurb and MAX_EQUIPPED_FREEZES.
    q: "What’s a day off?",
    a: "It covers one day you miss, by itself, and your days in a row go on. You can hold three.",
  },
];

/** The questions as this phone reads them. `reminders`: this build can ring one. */
export function faqFor(native: boolean, reminders = true): readonly { q: string; a: string }[] {
  if (!native) return FAQ;
  return FAQ.flatMap((f) => (f.q !== REMINDER_QUESTION ? [f] : reminders ? [{ ...f, a: NATIVE_REMINDER_ANSWER }] : []));
}
