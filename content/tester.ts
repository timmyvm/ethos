/**
 * Tester mode's words (COPY-RULES.md, "Testers"). Timothy asks a few
 * friends to speak every day for two weeks and say, around each
 * recording, how it felt and whether the score felt right; these are
 * the only strings they meet that nobody else does.
 *
 * The consent is versioned. The server stores the version a tester
 * agreed to in the same write that makes them a tester (migration 0020,
 * app/api/tester), so a changed word here is a different consent:
 * `lib/tester.test.ts` pins the text to its version and fails until
 * CONSENT_VERSION goes up with it.
 *
 * Nothing secret lives here. The code itself is the server's alone.
 */

/**
 * 2 (30 Oct): says where every recording goes (the services Privacy
 * names, linked) where 1 said "Nothing is shared", and names the name,
 * age and email the report shows Timothy. Migration 0021 takes answers
 * only from a tester on 2 or later.
 *
 * 3 (30 Oct): Timothy's full list. Everything kept while testing is
 * named, the device, how the app is used, the connection and problems
 * among it, with how long it is kept and how fast it goes when asked.
 * The browser collects those only for a tester on 3 or later
 * (lib/tester-collect.ts, app/api/tester/collect), migration 0022 takes
 * answers only from 3 on, and a tester on 1 or 2 reads this once on
 * their next open and agrees again (components/tester/TesterLayer.tsx).
 */
export const CONSENT_VERSION = 3;

/**
 * The consent screen: everything kept, then what for, who sees it, how
 * long, deleting it and the parent. One negation, no em dash, one agree
 * tap, and the tap after the last line.
 */
export const CONSENT = {
  title: "Testing Ethos",
  line: "Everything Ethos keeps while you test, and why.",
  /** For a tester who agreed to an older list: what changed, once. */
  renewLine: "Testing now also keeps how you use Ethos, your device, your connection and problems. Read it all, then agree again.",
  keptLead: "What's kept",
  kept: [
    {
      lead: "Your recordings",
      text: "Every audio recording you make, every file you upload (video included), and the camera's numbers when it's on. The live camera's video stays on your phone.",
    },
    { lead: "Transcripts", text: "Everything you say, word for word, with timestamps." },
    { lead: "Your scores", text: "Every score, star, streak and number Ethos gives you." },
    {
      lead: "Your answers",
      text: "Everything you answer in the introduction (your name, age, goal and the hour you picked), your email if you make an account, and every answer and note after a recording.",
    },
    { lead: "How you use it", text: "Which screens you open, what you tap, when, and for how long." },
    {
      lead: "Your device",
      text: "Phone model, operating system, browser, screen size, language, time zone, and whether Ethos is on your home screen.",
    },
    { lead: "Your connection", text: "IP address and basic network info." },
    { lead: "Problems", text: "Errors and crashes, and what was on screen when they happened." },
  ],
  items: [
    { lead: "What for", text: "Making the scores accurate and fixing what breaks." },
    {
      lead: "Who sees it",
      text: "Only Timothy, who makes Ethos. Nothing is sold, and it goes only to the services that run the app, named in Privacy.",
      /** The word in `text` that opens the Privacy page's Testers section. */
      link: { word: "Privacy", href: "/privacy#testers" },
    },
    {
      lead: "How long",
      text: "Up to 12 months after the test ends, then it's deleted. If you keep using Ethos, your recordings and scores stay in your account.",
    },
    {
      lead: "Deleting it",
      text: "Ask Timothy and it's all deleted within 7 days. Deleting your account in Settings deletes it too.",
    },
    { lead: "Under 18?", text: "A parent or guardian has said yes." },
  ],
  agree: "I agree",
  decline: "Not now",
} as const;

/** The code entry: four digits, checked by the server. */
export const CODE_COPY = {
  title: "Tester code",
  line: "The four digits you were sent.",
  label: "Tester code",
  action: "Continue",
  /** The server's sentences, kept here so the route and its tests agree. */
  wrong: "That code doesn’t match. Check it and try again.",
  tooMany: "Too many tries. Give it an hour.",
  offline: "The server didn’t answer. Try again.",
  /** Every place in the test is taken (TESTER_LIMIT). */
  full: "Testing is full. Message Timothy.",
} as const;

/** Testing, switched on (and what a tester sees from Settings). */
export const JOINED_COPY = {
  title: "You’re testing Ethos",
  line: "After each recording, how it felt, then whether the score felt right.",
  since: (date: string) => `Since ${date}.`,
  agreed: "What you agreed to",
  saveFailed: "Testing didn’t switch on. Try again in a minute.",
  changed: "This screen changed since it opened. Read it again.",
  toWelcome: "Back to the introduction",
  toSettings: "Back to Settings",
  /** How a friend tells Timothy which answers are theirs (lib/tester.ts testerNumber). */
  number: "Your tester number",
  demos: "Send Timothy your tester number.",
  copy: "Copy",
  copied: "Copied",
  /* Stop testing (#416). Collection carries on after the test (#405), so
     the way out is here, said plainly. */
  goesOn: "Testing keeps going after 15 November until you stop it here. What you sent so far stays, as you agreed.",
  stop: "Stop testing",
  stopTitle: "Stop testing?",
  /** What ends, and what does not (components/ui/Confirm.tsx). */
  stopGoes: "The questions after your recordings, and anything about how you use Ethos.",
  stopStays: "Your recordings and scores, and what you sent so far, as you agreed.",
  stopNo: "Keep testing",
  stopFailed: "Testing didn’t stop. Try again in a minute.",
  stopped: "You’ve stopped testing",
  thanks: "Thanks for everything you sent.",
} as const;

/**
 * The one tap before the score shows (results, testers only): how the
 * recording felt, before any number can lean on the answer. Skip goes
 * straight to the score.
 */
export const FELT_COPY = {
  question: "How did that feel?",
  line: "Before you see the score.",
  options: [
    { value: "rough", label: "Rough" },
    { value: "okay", label: "Okay" },
    { value: "strong", label: "Strong" },
  ],
  skip: "Skip",
} as const;

/** The match check after the score: which way the score was off, if it was. */
export const MATCH_COPY = {
  /**
   * The question with the number it is about, so an answer is never
   * about a number the tester has to remember: the Index from the
   * numbers frozen as they landed, or the plain question without one.
   */
  questionFor: (index: number | null | undefined) =>
    typeof index === "number" && Number.isFinite(index) ? `Did ${Math.round(index)} feel right?` : "Did the score feel right?",
  options: [
    { value: "too_low", label: "Too low" },
    { value: "about_right", label: "About right" },
    { value: "too_high", label: "Too high" },
  ],
  notePrompt: "What felt off?",
  notePlaceholder: "Optional",
  saveNote: "Save note",
  saving: "Saving…",
  answerSaved: "Answer saved",
  noteSaved: "Note saved",
  failed: "Your answer didn’t save.",
} as const;

/**
 * A tester on an older consent, where the questions would be: nothing is
 * asked or kept until they agree to the one this app shows, and this is
 * how they find out (review D1).
 */
export const PAUSED_COPY = {
  line: "Testing is paused.",
  action: "Agree again",
} as const;

/**
 * The test's window (docs/testers.md): Monday 2 November to Sunday 15
 * November 2026, fourteen days on Melbourne's calendar, the one it was
 * announced on and the report counts days spoken on (0022). Testers
 * could join from Friday 30 October, so Today shows the test from then,
 * saying when the test starts, and says the test itself from its first
 * day to a week after its last (#402, #404, lib/tester-days.ts).
 */
export const TEST = {
  first: "2026-11-02",
  last: "2026-11-15",
  /** The first day Today shows it: the day testers could join. */
  shownFrom: "2026-10-30",
  days: 14,
  zone: "Australia/Melbourne",
  /**
   * 00:00 on Monday 16 November in Melbourne (AEDT, UTC+11): the test is
   * over and Today says so. Collection carries on (#405).
   * lib/tester-days.test.ts
   * holds it to the day after `last` on Melbourne's calendar.
   */
  endsAt: "2026-11-15T13:00:00Z",
  /** Days after the last that Today still shows the days and the number. */
  shownAfter: 7,
} as const;

/**
 * Tester presence (#402): Today's row during the test, the days it opens
 * (the mark, the number, the days spoken, one ask), the number's Send,
 * and Settings' row. One sentence per ask, no money, no pay rule.
 */
export const TEST_COPY = {
  chip: "Tester",
  /** Today's row, which opens the days. There is no "day 16 of 14": before the first and after the last it says so. */
  row: (phase: "before" | "on" | "after" | "gone", day: number) =>
    phase === "after" || phase === "gone"
      ? { title: "The test is over", line: `See your ${TEST.days} days` }
      : phase === "before"
        ? { title: "You’re in the test", line: "It starts on Monday 2 November" }
        : { title: `Test day ${day} of ${TEST.days}`, line: "See what today needs" },
  /** After the count: "1 of 14 days spoken". */
  unit: `of ${TEST.days} days spoken`,
  send: "Send",
  sent: "Sent",
  copy: JOINED_COPY.copy,
  copied: JOINED_COPY.copied,
  /** The key's name begins with the word it shows. */
  sendLabel: "Send your tester number to Timothy",
  copyLabel: "Copy your tester number",
  /** What the share sheet opens with. */
  share: (number: string) => `My Ethos tester number is ${number}.`,
  ask: {
    send: JOINED_COPY.demos,
    record: "Speak today, then answer both questions.",
    answer: "Answer",
    done: (day: number) => `Day ${day} is done.`,
    last: `Day ${TEST.days} is done, the last day of the test.`,
    over: "The test is over, and Timothy will message you about the chat.",
    soon: "The test starts on Monday 2 November.",
  },
  settingsDay: (day: number) => `Day ${day} of ${TEST.days}`,
} as const;

/** The doors in. */
export const DOOR_COPY = {
  settingsCode: "Tester code",
  settingsTesting: "Testing Ethos",
  settingsOn: "On",
  /** A tester on an older consent: the door opens on the new one. */
  settingsRenew: "Agree again",
} as const;
