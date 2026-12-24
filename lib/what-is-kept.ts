/**
 * Everything Ethos keeps about somebody, on their phone and on their account, and
 * which of the ways out takes it.
 *
 * One table, because every way out used to clear its own handful by hand, and each
 * had forgotten something: a recording left half way outlived the account it was made
 * on, and was offered to whoever signed in next; a sentence out of a deleted one was
 * asked for again the next day. The phone's side is cleared by lib/clear-phone.ts and
 * the account's by lib/clear-account.ts, and neither knows anything that is not here.
 *
 * One way in reads it too. Somebody who recorded before they signed in to an account
 * they already have takes it with them, and `brought` is what becomes of each thing then
 * (lib/bring-guest.ts, lib/bring.ts).
 *
 * lib/what-is-kept.test.ts searches the app for a key, a database, a table, a bucket
 * or a column that is not in it, and holds `says` to what Settings (What Ethos keeps,
 * content/settings-help.ts) and the privacy page tell people.
 *
 * Plain on purpose: the sign-in pages read it, and so does the server.
 */

/** The ways out. */
export type WayOut =
  /** Sign out, here or on every device: the account stays, and whoever is next on this phone is somebody else */
  | "signOut"
  /** a guest login signed in over another account (lib/auth.ts): the phone is emptied, and that account stays */
  | "replaced"
  /** a recording's own page, Delete this recording */
  | "recording"
  /** Settings, Delete my recordings */
  | "recordings"
  /** Settings, Delete my account, and signing out of a guest login's, which deletes it */
  | "account";

/** The line it is under in Settings, What Ethos keeps, and on the privacy page. Null is nobody's business but the phone's: which hint it has given, which way a list was left. */
type Says =
  | "Your recordings" | "Your numbers" | "Your progress" | "Your answers" | "Your account" | "Where you came from" | "Reminders" | "Request times" | "Testing Ethos"
  | "These settings" | "Your sign-in" | "A recording still sending" | "One you left part way" | "A copy of your numbers"
  | null;

export interface OnPhone {
  /** the key, or the database's name; a star at the end is one for each of something */
  at: string;
  where: "phone" | "tab" | "database";
  what: string;
  /** somebody's own words or voice are in it */
  words?: true;
  /**
   * What takes it, and how much of it: all of it, only what somebody said in it, or, of
   * several people's, only what is theirs. Not named here is not touched. `account` and
   * `replaced` empty the phone, so they take every one of these whatever it says.
   */
  goes?: Partial<Record<"signOut" | "recording" | "recordings", "all" | "words" | "theirs">>;
  /** It names whose it is and waits for them (lib/rep-outbox.ts `ownedBy`): a sign-out leaves it, `replaced` too, and nobody else is ever shown it or has it sent as theirs. */
  parked?: true;
  /** A guest's is the account's from the moment they have signed in to it: it names the account instead, and goes on (lib/bring.ts). */
  brought?: true;
  says: Says;
}

const SIGNED_OUT = { signOut: "all" } as const;

export const ON_PHONE: readonly OnPhone[] = [
  /* ------------------------------------------------------ what somebody said */
  { at: "ethos-outbox", where: "database", what: "recordings that have not reached the server", words: true, goes: { recording: "theirs", recordings: "theirs" }, parked: true, brought: true, says: "A recording still sending" },
  { at: "ethos-kept", where: "database", what: "one left part way, until midnight", words: true, goes: { recordings: "theirs" }, parked: true, brought: true, says: "One you left part way" },
  { at: "ethos.cue", where: "phone", what: "the sentence and the number the recorder opens on tomorrow", words: true, goes: { signOut: "all", recording: "words", recordings: "words" }, says: "A copy of your numbers" },
  { at: "ethos.words*", where: "phone", what: "words they looked up in a recording, and what to say instead", words: true, goes: { signOut: "all", recording: "all", recordings: "all" }, says: "A copy of your numbers" },
  { at: "ethos.tester.pending", where: "phone", what: "a tester's answers and notes that have not been sent", words: true, goes: SIGNED_OUT, says: "Testing Ethos" },
  /* one whose page said Deleted: ids, until the server has done it, and only ever for the account that asked */
  { at: "ethos.going", where: "phone", what: "recordings they have deleted that the server still has to", goes: { recordings: "theirs" }, parked: true, brought: true, says: "A copy of your numbers" },

  /* ------------------------------------------- what an open is drawn from first */
  { at: "ethos.held", where: "phone", what: "dates, stars, numbers, where each pause and um fell, the name and the plan", goes: { signOut: "all", recording: "all", recordings: "all" }, says: "A copy of your numbers" },
  /* what was won stays won: one recording deleted takes neither the date nor the number with it, and everything else that was counted (lib/kept-count.ts `countAgain`) */
  { at: "ethos.count", where: "phone", what: "what is earned, on which recording, and every number each skill has had", goes: { signOut: "all", recordings: "all" }, says: "A copy of your numbers" },
  { at: "ethos.scored.left", where: "phone", what: "scored recordings left today", goes: SIGNED_OUT, says: "A copy of your numbers" },
  /* neither way to delete touches it: it is what deleting one leaves, so that a free round is not had twice (lib/spent.ts) */
  { at: "ethos.spent", where: "phone", what: "which round a deleted recording was, and when, for a week", goes: SIGNED_OUT, says: "A copy of your numbers" },
  { at: "ethos.say.v1", where: "phone", what: "where each saved phrase stands in Say it better", goes: SIGNED_OUT, says: "A copy of your numbers" },
  { at: "ethos.cue.skipped", where: "phone", what: "the day the warm-up was skipped", goes: SIGNED_OUT, says: null },
  { at: "ethos.plan.row", where: "phone", what: "whether there was a plan", goes: SIGNED_OUT, says: null },
  /* these name their account, so nobody else is shown them, and the same win is never told twice */
  { at: "ethos.level.heard", where: "phone", what: "the level they have been told of", says: null },
  { at: "ethos.badges.seen", where: "phone", what: "the badges they have seen", says: null },
  { at: "ethos.trait.heard", where: "phone", what: "how each skill stood when they were last told", says: null },
  /* the day this phone last heard one land: a sign-out keeps it, because it is how a signed-out phone knows it has had an account (lib/account-gate.ts) */
  { at: "ethos.spoke", where: "phone", what: "the day somebody last recorded", goes: { recordings: "all" }, says: null },

  /* ------------------------------------------------------------- who they are */
  { at: "sb-*", where: "phone", what: "the session (the auth client's own key, and its own to clear)", says: "Your sign-in" },
  /* it says which account it is for, so whoever signs in here next is not handed it */
  { at: "ethos.bring", where: "phone", what: "a guest's session, until what they recorded has followed them to the account they signed in to", parked: true, says: "Your sign-in" },
  /* the answers name their account and settle with whoever signs in next (lib/answers-sync.ts): a sign-out keeps them */
  { at: "ethos.onboarding", where: "phone", what: "what they told the introduction: the name, the age, the goal, what they notice", says: "Your answers" },
  { at: "ethos.daily", where: "phone", what: "the minutes a day they picked", says: "Your answers" },
  { at: "ethos.account", where: "phone", what: "that this phone has held an account", says: null },
  { at: "ethos.email-asked", where: "phone", what: "the email a guest's link was sent to, for a day (lib/email-asked.ts)", goes: SIGNED_OUT, says: "Your sign-in" },
  { at: "ethos.pose.pending", where: "phone", what: "a picture still being saved, for half a minute", says: null },
  { at: "ethos.aiConsent", where: "phone", what: "the yes to the AI services, where there is no session to keep it", says: "Your answers" },
  { at: "ethos.under16", where: "phone", what: "that somebody here is under 16", says: "Your answers" },
  { at: "ethos.grown", where: "phone", what: "which account may go on, on a phone that has heard that", goes: SIGNED_OUT, says: null },
  { at: "ethos.first-touch", where: "phone", what: "the tag on the link that brought them", says: "Where you came from" },
  { at: "ethos.tester", where: "phone", what: "that this phone is testing", goes: SIGNED_OUT, says: "Testing Ethos" },
  { at: "ethos.tester.sent", where: "phone", what: "the tester number it last sent", goes: SIGNED_OUT, says: "Testing Ethos" },
  { at: "ethos.tester.lit", where: "phone", what: "the test day last drawn", goes: SIGNED_OUT, says: null },
  { at: "ethos.tester.asked", where: "phone", what: "which consent was last asked about", says: null },
  { at: "ethos.oauth", where: "tab", what: "the way to Google or Apple and back", says: "Your sign-in" },
  { at: "ethos.native.oauth", where: "tab", what: "the same, in the app", says: "Your sign-in" },
  { at: "ethos.google-taken", where: "tab", what: "that Google already had an account", says: null },
  { at: "ethos.google-switched", where: "tab", what: "that it was switched to", says: null },
  { at: "ethos.auth-note", where: "tab", what: "what the next page says about signing in", says: null },

  /* ------------------------------------------------------------ this phone's own */
  { at: "ethos.prefs", where: "phone", what: "theme, sound, text size, the reminder's hour and the rest", says: "These settings" },
  { at: "ethos.push.ack", where: "phone", what: "the reminder the server holds for it", says: "Reminders" },
  { at: "ethos.reminder.*", where: "phone", what: "what was answered when a reminder was offered, and when one last rang", says: "Reminders" },
  { at: "ethos.alive", where: "phone", what: "that a page was open", says: null },
  { at: "ethos.crashed", where: "phone", what: "that one gave out", says: null },
  { at: "ethos.lite", where: "phone", what: "that it draws less", says: null },
  { at: "ethos.keeps", where: "phone", what: "whether this browser keeps anything: put down and picked up again at once", says: null },
  { at: "ethos.welcomed", where: "phone", what: "that the introduction is over", says: null },
  { at: "ethos.first.scored", where: "phone", what: "that a first recording was scored", goes: { recordings: "all" }, says: null },
  { at: "ethos.first.later", where: "phone", what: "that Later was pressed", says: null },
  { at: "ethos.gate.*", where: "phone", what: "that saving was offered", says: null },
  { at: "ethos.pro.day3", where: "phone", what: "that Since day one was shown", says: null },
  { at: "ethos.taste.*", where: "phone", what: "that a free round's sheet was shown", says: null },
  { at: "ethos.ladder.seen", where: "phone", what: "the price last seen", says: null },
  { at: "ethos.store.*", where: "phone", what: "when the App Store was last asked", says: null },
  { at: "ethos.ride.offered", where: "phone", what: "the day another round was offered", says: null },
  { at: "ethos.streak.moment", where: "phone", what: "the day the stripe was last shown", says: null },
  { at: "ethos.today.once", where: "phone", what: "what Today has said today", says: null },
  { at: "ethos.topics.seen", where: "phone", what: "topics shown, so none comes round too soon", says: null },
  { at: "ethos.boss.spins", where: "phone", what: "other topics drawn this week", says: null },
  { at: "ethos.practice.bossSeen", where: "phone", what: "the week whose boss was seen", says: null },
  { at: "ethos.pauseRules.told", where: "phone", what: "that the new scoring was explained", says: null },
  { at: "ethos.said.told", where: "phone", what: "how many recordings have said that their words can be pressed", says: null },
  { at: "ethos.log.view", where: "phone", what: "which side of the Log was open", says: null },
  { at: "ethos.log.place", where: "tab", what: "how far down the Log was", says: null },
  { at: "ethos.on-wait", where: "tab", what: "which recording the recorder was waiting for, so a reload opens on the same wait", says: null },
  { at: "ethos.aiConsent.kept", where: "tab", what: "that a recording waits for the yes", says: null },
  { at: "ethos.splash", where: "tab", what: "that the opening was seen", says: null },
];

/**
 * What becomes of a guest's when they sign in to an account they already have, and what they
 * recorded comes with them (lib/bring-guest.ts):
 *  - its rows come: each names the account from then on, and is never copied, so it is on one
 *    of the two and never on both. `row` is the column that names one. `once` is what the
 *    account can have only one of: where it has it already, the guest's is not brought, and goes
 *    with the guest's login (one day's coin, a phrase saved on both). `of` is the column that
 *    says what it was made from, and one made from something that is not brought is not either;
 *  - `with`: it is part of something that comes, or is found through it;
 *  - `joined`: there is one of it each, and lib/bring-guest.ts makes one of the two;
 *  - `stays`: the account's own stands, and a guest's goes with their login.
 */
export type Brought = { row: string; once?: readonly string[]; of?: string } | "with" | "joined" | "stays";

export interface OnAccount {
  /** the table, or one column of it; a bucket is "bucket:" and its name */
  at: string;
  what: string;
  /** somebody's own words or voice are in it */
  words?: true;
  /**
   * What deleting one recording, or all of them, does to it:
   *  - `itself`: it is what is being deleted, and the route does that (the audio before the row, so nothing is stranded);
   *  - `rows`: the ones made from it go;
   *  - `blank`: this column is emptied on the ones made from it, and the rest of the row stays;
   *  - `cue`: emptied of what somebody said (lib/cue-keys.ts `cueAfterDelete`).
   * Not named here stays. Deleting the account takes every row of all of it.
   */
  recording?: "itself" | "rows" | "blank" | "cue";
  recordings?: "itself" | "rows" | "blank" | "cue";
  brought: Brought;
  says: Says;
}

/** Order matters to lib/clear-account.ts, which goes down it: what is made from a recording goes while the recording still says which it was. lib/bring-guest.ts goes down it with the recordings first. */
export const ON_ACCOUNT: readonly OnAccount[] = [
  /* every file is found by the path on its recording's row, and none is under anybody's name (lib/db.ts `uploadRepAudio`) */
  { at: "bucket:audio", what: "the audio", words: true, recording: "itself", recordings: "itself", brought: "with", says: "Your recordings" },
  /* one phrase the coach picked out of it. All of them deleted keeps these: they are saved phrases, and the sheet says they stay (#479). Each can be taken off the list, which deletes it (app/api/say/off). */
  { at: "lexicon", what: "better phrases, and what was said instead", words: true, recording: "rows", brought: { row: "id", of: "rep_id" }, says: "Your progress" },
  /* the word and its swap are what somebody saved, and stay; the sentence round it is the recording's */
  { at: "saved_words.sentence", what: "the sentence a saved word was said in", words: true, recording: "blank", recordings: "blank", brought: "with", says: "Your progress" },
  { at: "saved_words", what: "words they saved, and what to say instead", words: true, brought: { row: "id", once: ["word", "instead"] }, says: "Your progress" },
  { at: "profiles.carried_cue", what: "the sentence and the number the recorder opens on tomorrow", words: true, recording: "cue", recordings: "cue", brought: "joined", says: "Your progress" },
  { at: "reps", what: "the transcript, the raw transcription, the feedback, the numbers, 48 of how loud it was, a round's verdict and a boss's fact-check", words: true, recording: "itself", recordings: "itself", brought: { row: "id", once: ["client_id"] }, says: "Your recordings" },

  /* which phrase it is about is in its own name: "c:" and a lexicon id, or "w:" and a saved word's (0036) */
  { at: "say_better", what: "where each saved phrase stands", brought: { row: "swap", of: "swap" }, says: "Your progress" },
  { at: "xp_events", what: "XP earned", brought: { row: "id", of: "rep_id" }, says: "Your progress" },
  { at: "coin_ledger", what: "coins earned and spent", brought: { row: "id", once: ["earned_on", "reason"] }, says: "Your progress" },
  /* worked out again from the recordings the next time somebody looks (lib/freeze-sync.ts) */
  { at: "streaks", what: "days off held", brought: "stays", says: "Your progress" },
  { at: "streak_freezes", what: "days off spent", brought: { row: "id", once: ["used_on"] }, says: "Your progress" },
  /* they are on the phone too, which settles them with the account it is signed in to (lib/answers-sync.ts) */
  { at: "onboarding", what: "what they told the introduction, and the plan built from it", brought: "stays", says: "Your answers" },
  { at: "profiles", what: "the name, the picture, the plan and the day's scored recordings", brought: "joined", says: "Your account" },
  { at: "bucket:avatars", what: "a photo", brought: "joined", says: "Your account" },
  /* a guest can have neither: a plan needs an account (app/api/billing) */
  { at: "billing", what: "a web plan, and Stripe's ids for it", brought: "stays", says: "Your account" },
  { at: "apple_subscriptions", what: "an App Store plan, and Apple's ids for it", brought: "stays", says: "Your account" },
  { at: "apple_tokens", what: "a token from Apple, so that deleting the account signs it out there too", brought: "stays", says: "Your account" },
  { at: "push_subscriptions", what: "where the web's reminder goes, its hour and the time zone", brought: { row: "endpoint" }, says: "Reminders" },
  /* a deleted recording that was a round of the day's Premium game leaves which game and when (lib/rounds-played.ts) */
  { at: "rate_limits", what: "when they asked for something, and when they had a free round, for two days", brought: "stays", says: "Request times" },
  /* a tester's, by their own consent (content/tester.ts): it goes with the account, or when they ask */
  { at: "testers", what: "what a tester agreed to", brought: "joined", says: "Testing Ethos" },
  { at: "tester_feedback", what: "a tester's answers and notes", words: true, brought: "joined", says: "Testing Ethos" },
  { at: "tester_events", what: "how a tester uses Ethos, their device, and what broke", brought: "joined", says: "Testing Ethos" },
];

/** Tables about nobody: prices, how long the server took, and what the server alone may read. */
export const ABOUT_NOBODY: readonly string[] = ["shop_prices", "take_log", "guest_login", "founders"];

/** Whether a key or a name is this row's. */
export const isAt = (row: { at: string }, name: string): boolean => (row.at.endsWith("*") ? name.startsWith(row.at.slice(0, -1)) : row.at === name);
