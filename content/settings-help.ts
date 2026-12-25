import { webAnalyticsOn } from "@/lib/web-analytics";

/** Where a person reads what somebody writes, and what Ethos keeps. Help's questions are in content/help.ts. */

export const SUPPORT_EMAIL = "hello@speakethos.com";

/** The report a problem link: a subject, and the two questions that make a report useful. */
export function problemMailto(where: string): string {
  const subject = "Something broke in Ethos";
  const body = `What happened:\n\n\nWhat you expected:\n\n\n(Sent from ${where})`;
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/**
 * What Ethos keeps (#479), the privacy page's "What we store" (#452) as
 * rows: on the account, on this phone, and who handles it. Every row is a
 * claim the privacy page already makes from the code, and each is the name
 * things go under in lib/what-is-kept.ts, whose test holds all three together.
 */
export const STORED: {
  account: readonly { label: string; note: string }[];
  phone: readonly { label: string; note: string }[];
  services: readonly { label: string; note: string }[];
} = {
  account: [
    // lib/pose-metrics.ts and the privacy page's own part about it: the seven, by name, because "seven numbers" by itself was enough for somebody to want the app off their phone.
    { label: "Your camera", note: "The video never leaves the phone. What is kept is seven numbers: how often your hands move, how your posture drifts, how steady your head is, where you look, how your head lifts, the gap at your neck, and the score they make. With them go short notes of when, like “0:42, hands still for 9 seconds”." },
    { label: "Your recordings", note: "The audio of each one." },
    { label: "Your words", note: "Each recording’s transcript, and the feedback written about it." },
    // The loudness is 48 numbers a recording (lib/envelope.ts `voiceOf`, 0044_voice.sql): the groove it cuts is drawn from it.
    { label: "Your numbers", note: "Ums and likes, pauses, pace, how loud each part was, scores and stars." },
    { label: "Your progress", note: "Days in a row, days off, coins, points for each recording, the phrases saved from your recordings, and the sentence you warm up on next." },
    { label: "Your answers", note: "What you told the introduction, and the plan built from it." },
    // "Your picture", not "the pose you wear": since #488 it is a photo or a pose, and a photo is kept in the private avatars bucket (app/api/avatar).
    { label: "Your account", note: "Your email, your name, your picture and your plan." },
    // lib/first-touch.ts: the utm_ tags and the in-app browser's name, kept by a web sign-up (user_metadata.first_touch). The privacy page's What we store.
    { label: "Where you came from", note: "On the web: the tag on the link that brought you, and the app it opened in." },
    // The web's push (app/api/push). The app's reminder is booked on the phone (lib/native-reminders.ts), below.
    { label: "Reminders", note: "On the web, if they’re on: where to send them, the hour and your time zone." },
    // app/api/hostile and lib/rounds-played.ts count free rounds in the limiter's table; 0038 sweeps it.
    { label: "Request times", note: "Kept two days, to stop abuse and count free rounds." },
  ],
  phone: [
    { label: "These settings", note: "Theme, sound, text size and the rest." },
    // lib/email-asked.ts keeps the address for a day, while a guest's link is on its way.
    { label: "Your sign-in", note: "What keeps you signed in, and for a day an email you’re confirming." },
    { label: "A recording still sending", note: "Until it’s sent." },
    { label: "One you left part way", note: "Until midnight, or until you record another." },
    // lib/held.ts, lib/kept-count.ts, lib/cue-keys.ts and lib/words-client.ts: gone at sign-out (lib/clear-phone.ts).
    { label: "A copy of your numbers", note: "With your name and plan, so Ethos opens at once, with no signal too. And your next warm-up, and words you looked up." },
    // lib/answers.ts: they name their account, and settle with whoever signs in next (lib/answers-sync.ts).
    { label: "Your answers", note: "What you told the introduction, your name too. They stay when you sign out." },
    // A free trial's reminder (paywall v2, lib/native-reminders.ts TRIAL_ID) holds its day and the trial's end, and outlives Off and account deletion: the privacy page says so.
    { label: "Reminders in the iPhone app", note: "The hour they ring at, and a free trial’s dates once its reminder is set." },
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

/**
 * The same, as somebody would ask it: six things that open (app/settings/data/stored), each with a
 * sentence that can be read without opening it. Every line above is in one of them and in no other
 * (lib/what-is-kept.test.ts), so nothing is left out for being hard to place. The camera is by
 * itself, and last: it is off until somebody turns it on, and most never have.
 */
export const KEPT: readonly { label: string; says: string; holds: readonly { label: string; note: string }[] }[] = [
  { label: "Your voice", says: "The audio, until you delete it.", holds: lines("Your recordings", "OpenAI") },
  { label: "Your words and numbers", says: "What you said, and what it scored.", holds: lines("Your words", "Your numbers", "Your progress", "Your answers", "Anthropic", "Request times") },
  { label: "Your account", says: "Your email, your name and your picture.", holds: lines("Your account", "Where you came from", "Reminders", "Supabase", "Vercel") },
  { label: "Your plan", says: "Which plan, and never your card.", holds: lines("Stripe", "Apple") },
  { label: "This phone", says: "A copy, so Ethos opens at once.", holds: STORED.phone },
  { label: "Your camera", says: "Only when you turn it on.", holds: lines("Your camera") },
];
function lines(...labels: string[]) {
  const all = [...STORED.account, ...STORED.services];
  return labels.map((l) => all.find((s) => s.label === l)!);
}
