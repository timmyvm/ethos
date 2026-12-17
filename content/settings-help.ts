import { webAnalyticsOn } from "@/lib/web-analytics";

/**
 * Settings' Help page (#479): a short FAQ and what changed lately, in
 * plain words. Every answer is checked against the code that makes it
 * true, named beside it, so the next edit checks it again; COPY-RULES
 * holds every line (`lib/settings-index.test.ts`, "Help's words").
 */

export const SUPPORT_EMAIL = "hello@speakethos.com";

/** The report a problem link: a subject, and the two questions that make a report useful. */
export function problemMailto(where: string): string {
  const subject = "Something broke in Ethos";
  const body = `What happened:\n\n\nWhat you expected:\n\n\n(Sent from ${where})`;
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/**
 * The reminder's answer inside the iPhone app (C5): no Home Screen there.
 * The phone rings it (lib/native-reminders.ts), so what can stop it is
 * the phone's own Notifications setting (lib/reminder-ask.ts deniedIos).
 */
export const NATIVE_REMINDER_ANSWER =
  "It skips a day you've already practised and never comes in quiet hours. Check that notifications are on in Settings, Notifications, Ethos.";

/**
 * Cancelling inside the app (plan C1): Premium there is an App Store
 * plan, which Apple's own subscriptions sheet cancels; Manage plan's one
 * row opens it (components/premium/ManageSheet.tsx, lib/native-store.ts
 * `manageSubscriptions`). Premium runs to the end of the paid week, month
 * or year (the three plans, lib/premium-plans.ts) because Apple's row stays
 * active to its `expires_at` (lib/apple-plan.ts).
 */
export const NATIVE_CANCEL_ANSWER =
  "Settings, Plan, Manage plan, then Manage subscription, which opens Apple's subscriptions. Cancel there. Premium runs to the end of the week, month or year you paid for.";

/**
 * What cancelling keeps where the app sells a free trial, said once for
 * Help, the sheet and Terms (lib/app-store-terms.ts), so the app says one
 * thing. True from the code: a cancelled App Store plan keeps Premium to
 * its `expires_at`, a trial's last day included, and only a refund ends
 * it sooner (lib/apple-plan.ts `appleEntitledUntil`, pinned with
 * auto-renew off in lib/apple-billing.test.ts).
 */
export const TRIAL_CANCEL_SENTENCE = "Cancelled in a free trial, Premium runs to the trial's last day. A paid week, month or year runs to its end.";

/** The same, for a plan whose period is known ("A paid year runs to its end."), so Help says the plan's own. */
export function trialCancelSentence(noun?: string | null): string {
  return noun ? TRIAL_CANCEL_SENTENCE.replace("A paid week, month or year", `A paid ${noun}`) : TRIAL_CANCEL_SENTENCE;
}

/**
 * The same answer in the trial's words (paywall v2 plan 3.2): "the month
 * you paid for" is wrong during a trial, so the last sentence says both,
 * and is true of a trial and of a paid month alike. Help gives it in
 * every app shell under every flag (#798) to an App Store plan or no plan
 * (#800): StoreKit gives an eligible buyer the free week whichever sheet
 * sold it, a 1.0.0 shell's v1 sheet during R1 included, so no shell can
 * tell from a flag that its customer paid for a month.
 */
export const NATIVE_CANCEL_ANSWER_TRIAL = NATIVE_CANCEL_ANSWER.replace(
  "Premium runs to the end of the week, month or year you paid for.",
  TRIAL_CANCEL_SENTENCE
);

/**
 * Cancelling a plan bought on the web (Stripe): Manage plan's Cancel plan,
 * on the web and in the app alike (components/premium/ManageSheet.tsx
 * offers it in the app for a plan that renews or was declined). Premium
 * runs to the end of the paid month (lib/plan-view.ts confirmBody).
 */
export const WEB_CANCEL_ANSWER = "Settings, Plan, Manage plan, then Cancel plan. Premium runs to the end of the month you paid for.";

/** The cancel question, which Help answers by where Premium came from (#800). */
export const CANCEL_QUESTION = "How do I cancel Premium?";

/**
 * Help's answer for Premium from an invite code (#802): a code charges
 * nothing and its Premium has no end date (app/api/redeem: the route
 * writes `premium` with source 'code' and no `premium_until`, and the
 * billing sync never touches it), so the true answer is what it costs and
 * how long it runs. Settings, Plan says "Premium, from a code" beside it.
 */
export const CODE_CANCEL_ANSWER = "Premium from a code is free and stays on.";

/**
 * Help's answer for a plan already set to end (#802): a web plan cancelled
 * at the period's end, an unpaid one cancelled, or an App Store plan with
 * auto-renew off, a cancelled trial included. Each says when it ends on
 * Settings, Plan's row (lib/plan-view.ts settingsLine and appSettingsLine:
 * "Ends 26 Dec", "Card declined, ends 28 Dec", "Ends this month", Apple's
 * end), on the web and in the app.
 */
export const ENDING_CANCEL_ANSWER = "Your plan is already set to end. Settings, Plan says when.";

/**
 * The same for a web plan whose renewal was declined and which was then
 * cancelled (#806): its row says "Card declined, set to end" ("Payment
 * declined" in the app) with no date, since the end waits on the retried
 * renewal. Manage plan has the date and what it waits on, on the web
 * (lib/plan-view.ts `declinedEndingLine`: "Premium runs to 26 Dec if
 * month 4's A$9.99 goes through") and in the app (`appPlanWords`, through
 * `declinedEndingApp`: "Premium runs to 26 Dec if the renewal goes
 * through").
 */
export const DECLINED_ENDING_CANCEL_ANSWER = "Your plan is already set to end. Settings, Plan, Manage plan says when.";

/**
 * Help's answer while Premium a paid plan wrote outlives its plan's row
 * (#805): an App Store plan set to end and past it, whose expiry notice
 * from Apple is late or being retried, or a refund or a web plan Stripe ended whose
 * Premium clear failed. The profile still says Premium, with the end every
 * paid source writes (lib/billing.ts writePaidPremium: the paid time plus 3
 * days), so it is never a code's, which has no end (app/api/redeem), and
 * never "free". Settings, Plan has no Manage plan for it then and reads
 * "Premium, updating" (lib/plan-view.ts `SETTLING_ROW`, #810), so the true
 * answer is that the record is catching up and where to ask. An App Store
 * plan past its end that Apple may still renew is not this: it is Apple's
 * (lib/plan-view.ts `settledPlan`, #809).
 */
export const SETTLING_CANCEL_ANSWER = `Your plan is being updated. Ask at ${SUPPORT_EMAIL} for help.`;

/**
 * In the cancel question's place when Help's plan read failed (#802): the
 * answer depends on the plan, so the row offers the read again, as
 * Settings, Plan does ("Your plan didn't load."), in words with no
 * negation: the question above it, "Why didn't my reminder come?", already
 * spends the screen's one (COPY-RULES), and the answers under the
 * questions spend more ("never comes in quiet hours", "Neither may use it").
 */
export const HELP_PLAN_FAILED = "Your plan failed to load.";

/**
 * The FAQ as this phone reads it: inside the app, the reminder's answer
 * names no Home Screen (#570). How do I cancel Premium? is answered by
 * where this account's Premium came from (#800, #802, #805, lib/paywall-v2-copy.ts
 * `helpCancelAnswer`, the have shelf's own answers where it has one):
 * `cancel` is that answer, and undefined (no read) the shell's own,
 * Apple's in the app in the words true of a trial and a paid month (C1,
 * #798), Cancel plan on the web. The question always keeps its place, so
 * the row Help holds while the plan is read is replaced by one of its
 * height (#802).
 */
export function faqFor(native: boolean, reminders = true, cancel?: string): readonly { q: string; a: string }[] {
  if (!native && cancel === undefined) return FAQ;
  return FAQ.flatMap((f) => {
    /* A build that can't ring a reminder has no reminder to answer for (review fix F6). */
    if (native && f.q === "Why didn't my reminder come?") return reminders ? [{ ...f, a: NATIVE_REMINDER_ANSWER }] : [];
    if (f.q !== CANCEL_QUESTION) return [f];
    return [{ ...f, a: cancel ?? (native ? NATIVE_CANCEL_ANSWER_TRIAL : f.a) }];
  });
}

export const FAQ: readonly { q: string; a: string }[] = [
  {
    // lib/dimension-rows.ts (#471): rows out of 100, the Index out of 1000; the glance's door (#427).
    q: "How is my score worked out?",
    a: "Each row on a result is out of 100. Together they make the Ethos Index, out of 1000. Tap Every number to see them all.",
  },
  {
    // app/api/push/cron: never on a day already practised (#143), never in quiet hours; an iPhone tab cannot (#430).
    q: "Why didn't my reminder come?",
    a: "It skips a day you've already practised and never comes in quiet hours. On an iPhone, Ethos has to be on your Home Screen.",
  },
  {
    // lib/shop.ts: the freeze's blurb and MAX_EQUIPPED_FREEZES.
    q: "What does a streak freeze do?",
    a: "It covers one missed day, automatically. You can hold three.",
  },
  {
    // lib/plan-view.ts confirmBody: Premium runs to the end of the paid month. Answered by source (#800, faqFor).
    q: CANCEL_QUESTION,
    a: WEB_CANCEL_ANSWER,
  },
  {
    // The privacy page (#452): OpenAI and Anthropic, under terms that keep it out of training.
    q: "Who hears my recordings?",
    a: "OpenAI turns your audio into words and Anthropic writes the feedback. Neither may use it to build their AI. The privacy policy has the rest.",
  },
];

/** The latest changes, newest first, a line each (DECISIONS, said plainly). */
export const WHATS_NEW: readonly { date: string; line: string }[] = [
  { date: "16 Nov", line: "Settings has a page for each thing: your account, notifications, practice, privacy and help." },
  { date: "16 Nov", line: "Every score is out of 100, with a word for how it went." },
  { date: "16 Nov", line: "While a recording is scored, your words show up the moment they exist." },
  // No count: the topics grow in this same run (365, #481), and a number here would go stale with them.
  { date: "16 Nov", line: "Another topic shows you every topic before any comes back." },
  { date: "12 Nov", line: "Swipe between tabs, and every password field has Show." },
];

/**
 * What Ethos keeps (#479), the privacy page's "What we store" (#452) as
 * rows: on the account, on this phone only, and who handles it. Every
 * row is a claim the privacy page already makes from the code; change one
 * there and here together.
 */
export const STORED: {
  account: readonly { label: string; note: string }[];
  phone: readonly { label: string; note: string }[];
  services: readonly { label: string; note: string }[];
} = {
  account: [
    { label: "Your camera", note: "Video never leaves the phone. Seven numbers measured from it are kept." },
    { label: "Your recordings", note: "The audio, its transcript and the feedback written about it." },
    { label: "Your numbers", note: "Pace, fillers, pauses, scores and stars." },
    { label: "Your progress", note: "Streaks, freezes, XP, coins and the words saved from your recordings." },
    { label: "Your answers", note: "What you told the introduction, and the plan built from it." },
    // "Your picture", not "the pose you wear": since #488 it is a photo or a pose, and a photo is kept in the private avatars bucket (app/api/avatar).
    { label: "Your account", note: "Your email, your name, your picture and your plan." },
    // lib/first-touch.ts: the utm_ tags and the in-app browser's name, kept by a web sign-up (user_metadata.first_touch). The privacy page's What we store.
    { label: "Where you came from", note: "On the web: the tag on the link that brought you, and the app it opened in." },
    // The web's push (app/api/push). The app's reminder is booked on the phone (lib/native-reminders.ts), below.
    { label: "Reminders", note: "On the web, if they're on: where to send them, the hour and your time zone." },
    { label: "Request times", note: "Kept two days, to stop abuse." },
  ],
  phone: [
    { label: "These settings", note: "Theme, sound, text size and the rest." },
    { label: "Your sign-in", note: "The session that keeps you signed in." },
    { label: "A recording still sending", note: "Until it reaches the server." },
    // A free trial's reminder (paywall v2, lib/native-reminders.ts TRIAL_ID) holds its day and the trial's end, and outlives Off and account deletion: the privacy page says so.
    { label: "Reminders in the iPhone app", note: "The hour they ring at, and a free trial's dates once its reminder is set." },
  ],
  services: [
    { label: "Supabase", note: "Your account, the database and the audio." },
    { label: "OpenAI", note: "Turns your audio into words." },
    { label: "Anthropic", note: "Writes the feedback." },
    { label: "Stripe", note: "Takes payments on the web. Ethos never sees your card." },
    // lib/native-store.ts (in-app purchase) and lib/apple-auth.ts (Sign in with Apple, plan C2); the privacy page's Payments and Who touches the data.
    { label: "Apple", note: "Takes payments in the app and runs Sign in with Apple." },
    // lib/web-analytics.ts: visit counts only on a build with NEXT_PUBLIC_WEB_ANALYTICS=1, and only on the web.
    { label: "Vercel", note: webAnalyticsOn() ? "Runs the app, and counts page visits on the web." : "Runs the app." },
  ],
};
