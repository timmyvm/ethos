# Ethos copy rules

Third on CLAUDE.md's reading list, after STATE.md and DESIGN.md. These govern every
user-facing string.

## Budgets (hard limits per screen)

- **Zero em dashes.** Not one. Commas, full stops and colons do the same
  work in fewer characters, and the dash was the tell (asserted in
  `lib/copy.test.ts`, and written into the coach's prompt so generated
  copy obeys it too).
- Say it in as few words as you can. Someone opened this app to speak,
  not to read: one line beats three, and a number beats a line.
- One "X, not Y" / negation construction. It's the brand's favorite move,
  which is exactly why it can't appear five times.
- One mantra appearance. "Never money" is a principle, not a chorus. Say
  it once where it lands hardest and trust the reader after that.
- Section captions: one sentence. If a mechanic needs more, it doesn't belong
  here (see placement rules).
- Zero rhetorical fragments used as sentences ("No guessing." "Just practice.")
  in the ledger. Demos may spend his one laugh on one ("Like, every one."), and
  a marketing page allows one.
- **No full stop on a title** (#454, held by `lib/title.test.ts` and
  `scripts/check-type.mjs`). A heading, a card's title, an error's
  title and a sheet's headline name what is under them: "Not scored",
  "Keep it", "Your words didn't load", "See what the camera measured".
  A title of two sentences keeps both stops ("22 days of talking. Keep
  all of them."). What Demos says is speech and keeps its stop wherever
  he says it; a line that is both (the plan's headline) is written as
  speech and cut with `asTitle` where it stands as a title.

## Keys, sheets and things that went wrong

- **A key says what pressing it does, the way he would say it**: "Talk for a
  minute", "Count me in", "Get it for 9 coins", "Delete 38 recordings".
  Sentence case, two to four words, no full stop, no "OK", no "Submit", no
  "Yes". One orange key a screen. The way out under it is quiet and is never
  guilt: "Later", "Not now", "Keep them".
- **No capitals anywhere**, and no small label over a title that says what the
  title is about to.
- **Asking if they are sure**: what goes, what stays, and a red key with the
  verb and the thing on it. Never a question with Yes and No.
- **When it goes wrong**: what happened, that what they said is safe (when it
  is), one thing to do. Never "Oops", never "Something went wrong" by itself,
  never a code. It stands where the thing it stopped would have stood.
- **Nothing there yet** says what will be there and has the key that starts it.

## Vocabulary

One name for one thing: on every screen, in every email, to a screen
reader. `lib/one-name.test.ts` holds it. Code and the database keep their
own words (rep, take, trait, streak, freeze, index); nobody reads them aloud.

| Say | For | Never |
|---|---|---|
| recording | what somebody makes by talking. A game has *rounds*; Hostile Q&A has *your opening* and two *answers*. Its length may stand for it only after "your": "Your 0:41 is safe" | take, rep, session, clip |
| a score, with a small s | the one out of 1000, and the word stands by it wherever it is big, with what it is out of where there is room ("score, out of 1000"). A free account has three a day: "today's 3 scores", "More at midnight", and the fourth is "stars only". A count of ums or days is a number | a number, the Ethos number, Ethos score, Index |
| your usual score | what it is held against: the middle one of the last seven | average, your line |
| What made 746; What I counted | the small key under a score, and the sheet it opens; the second where there is no score | Every number |
| Fillers, Pausing, Restarts, Pace, Variety | the five *skills*, and nothing else. Premium adds Structure, Credibility, Engagement, Steadiness: *all nine*. What each is, in one plain line, is `WHAT_IT_IS` in `lib/numbers.ts` and nowhere else | trait, dimension, Filler control, a level, XP |
| um; ums and likes; filler words | A count says what it counted, and names nothing that is not in it: "4 ums" where all of them were an um or an uh, "2 um, 1 like, 1 basically" where there is room. Where there is room for one phrase: "ums and likes", "likes", or, where somebody's own word is among them, "7 filler words" with each of them named beside it (`fillerWord`) | 4 fillers, verbal tic |
| ums, likes and restarts | what stars are counted in | fillers and restarts, slips, mistakes |
| a sentence started twice | one of them: "3 sentences started twice". *Restarts* is the skill, and the count beside the ums ("3 um, 1 like, 2 restarts") | sentence restart, restarted, self-correction |
| clean pause | after a full sentence, 0.8 to 3.5 seconds, no um beside it; and wherever somebody could be meeting it for the first time it says so ("6 clean pauses, after a full sentence") | landed, held, composed |
| Put your name on it | the title of one page, `/welcome/name`, and said nowhere else. Everywhere else a guest reads the fact: "The next one needs an account", "Create an account" | on a card, on You, in Settings |
| you told me | what they ticked in the first run. "You said" is only ever about their voice | you said freezing |
| days in a row, best run | | streak |
| a day off | what covers a day somebody missed | freeze |
| record, groove, ring | 45 recordings; one of them; the nine of one skill. A full record *goes gold*, and an um is a *white mark* on it | path, road, map |
| lesson, practice | one of the fifteen; one of its three | drill, unit, exercise |
| Today, Games, the Log, You | the four places, always with their capital: "Back to Today". *Your* Log is what is in it | home, history, profile |
| the weekly boss, Interrupted, Hostile Q&A, Speed rush, Interview, Sell me this pen | the games. The boss has *points* and a few other *topics*, Hostile has *rounds*, each said on its own page and nowhere else. As the boss Demos is *him*, never *me*: "All 5 beats him" | Q&A by itself |
| Say it better, a phrase | the list and what is on it: "You say 3 of 10 now" | swap, upgrade, on your own |
| Say it again; Another round | the same topic once more; the same game | Run it back, Again (beside a play key that is playing it again) |
| offline, online; a signal | "You're offline". What waits "sends itself when you're online"; where there is a signal and nobody answered, "I’ll keep trying", because that is what happens. No third way. A page "needs a signal" and "opens by itself when you're online" | when you're back, later, a connection |
| Ethos didn't answer; that didn't go through | what a fault was to them. A second time: "Still nothing. Leave it with me and look again later." | the server, an error |
| Opens tomorrow, Opens on Sunday, Kept safe | what is not open yet, and when. *Free* only ever means no money | Free tomorrow, Not open yet |
| Talk | the microphone's key, on every page that has one | Record, Start |
| press | what a finger does, but in the steps of a phone's or a browser's own settings | tap, click |
| mic; this phone, this device | "this device" wherever it may be a laptop | microphone, unless it is a phone's own setting |
| I, me | whoever is speaking, on every page he could be the one saying it: sign-in, errors, Games, the Shop, the reminder, "Write to me". *We* is only the Terms, Privacy and a receipt. *He* is only the boss, and the man with the pen | we, us, Demos says, the AI, the coach, the app |

- **The free plan is counted in scores**: "3 scores a day", "2 scores left
  today", "You've had today's 3 scores. More at midnight". A fourth one
  still has everything that was counted, so the allowance is never "judged",
  "analysis" or "reads". It is `DAILY_GRANT`, written through
  `lib/allowance-copy.ts`, never typed.
- **By the minute** is only for how fast somebody talks, for two recordings
  held against each other ("Fewer ums and likes, 6.1 to 3.8 a minute"), and
  for the one sentence on a skill's sheet. Everywhere else it is what they
  did: "4 ums and likes in 63 seconds", "9 in 58 on day 1".
- **Nothing is praised that did not go up in this recording.** "Better",
  "fewer", a tick: each has the number before it and the number now.
- **The boss's points are written twice** (`lib/cold-topics.ts`): `told` is
  what somebody reads, a point the way they would tell a friend, and `truth`
  is what the check holds it to. A fact in one is in the other.
- **Quotes are printed ones**: ’ “ ”, never a keyboard's, and a quoted word
  is in double ones. What is also matched, stored or sent to a model
  (topics, tactics, the coach's lines) keeps the keyboard's and goes
  through `curly` (`lib/typeset.ts`) where it is drawn.
- **A number never parts from its unit** at the end of a line: a no-break
  space between them where a line can turn there.

## Placement: explain at the moment it matters, or not at all

- **Default to no explanation** (#163). If a mechanic is legible from its
  numbers, labels and states, let people infer it. People know what
  a coin is, what a day off does, what a locked door means. Printed
  mantras and per-card disclaimers are gone; the mechanic is the message,
  and the tests on the mechanic are where the principles live.

- Mechanics text lives where the mechanic HAPPENS, first time only:
  what a day off is appears when one is earned or used, not permanently on
  You. Coin economics live in the Shop, not under the balance.
- A number with a good label needs no paragraph. "1 a day" already explains
  coin earning; the philosophy under it was for us, not the user.
- Instructions on the recording screen: what to do, one line. Why it works moves
  to the tips card, which is already expandable. Hardware details (mic
  permission) appear the first time only, then never again.
- If a string exists to justify a design decision to the user, cut it. The
  decision log is DECISIONS.md, not the interface.

## Voice: two registers (#560)

Timothy, 10 Dec: "playful at times, accurate and factual at others",
written the way a professional app copywriter at Duolingo would. Ethos
talks in two registers, and every string belongs to exactly one. Pick
the register before you write the line.

**The ledger: factual.** Anything that measures, charges, stores or
instructs. Numbers and their units, results rows, What made it, the Log,
You's figures, Settings, Privacy, prices and the paywall's terms,
permissions, an error's cause, the tester consent, the recording
screen's one instruction. Plain, exact, present tense, the unit always
named. A number is never rounded into a vibe ("great pace") and never
dressed up. If someone could screenshot it to argue with us, it is the
ledger, and the ledger never jokes.

**Demos: playful.** Anything that greets, waits, cheers, nudges or
consoles. Demos's bubbles, a reminder's title, a new day's stripe, firsts
and records, a lesson finished, empty states, the wait while
a recording is scored, welcome back, the introduction, a 404. Here Ethos has
a character: a red panda who listens for a living. Dry, warm, a little
smug about a good pause, delighted by a clean sentence, unbothered by a
bad day. He counts every um and holds none of them against you. He
talks like a friend who happens to be a speech nerd, never like a
sergeant, a hype man or a therapist.

**Where they meet: play frames, the number proves.** A playful line can
stand beside a number, never in its place and never bending it.
Feedback (anything that says how you did) still traces to a timestamp or
a number; the play is the frame around it. "Day 7. A whole week of
talking on purpose." "Last time: 4 ums and likes in 62
seconds. Fancy 3?"

The toolkit (what Duolingo does well, kept honest):

- **Specific beats cute.** Echo their word, their number, their hour.
  "Every one was “like”. Like, every one." lands; "You're doing great!" does not.
- **The measured things are characters.** Ums, likes, restarts and
  pauses can be teased; the person never is.
- **Demos can laugh at himself:** his ears, his counting, being a red
  panda with opinions about full stops.
- **Understate the win.** "That'll do." for a record beats "AMAZING".
  One exclamation mark per screen, on a celebration only.
- **Speech is the house joke.** Mic checks, pauses, full stops, "um":
  wordplay about talking is ours. Puns rarely.
- **A line seen every day rotates.** A small set picked by the day, so
  the joke never goes stale. A line seen once can be the best one.
- **One laugh per screen.** A moment gets one; a ledger screen gets none.

Never borrowed from Duolingo: guilt ("Demos is sad you left"), threats
to the days in a row, fake urgency or scarcity, a joke at the person's expense,
sarcasm about effort, manufactured insecurity, emoji in the interface.
A missed day gets warmth, never a jab. The rules above still hold in
both registers: no em dashes, no full stop on a title, the banned words,
"rep" never.

- Short declaratives in both registers. "is/are" over "serves
  as/becomes/turns into".
- Banned constructions (the AI tells): "which is why …", "It's not X,
  it's Y", chained fragments ("Not A. Not B. Just C."), tailing negations
  ("…, no guessing"), explaining a feature by what it ISN'T.
- Numbers speak for themselves. "17 recordings" beats any sentence about
  consistency.

## True or gone (#561, docs/compliance/lawsuit-prevention.md)

Every string is a claim someone could hold Ethos to. These four have cost
other apps money; they stay out of ours.

- A setting does what its label and note say, or it is not shown.
- Privacy, Terms and Settings' "What Ethos keeps" say what the code does
  today, and change in the same commit as the code.
- No sentence about what nobody else does ("Nobody…", "the only…"). Say
  what Ethos does.
- No promise of an outcome (the job, the nerves gone) and no health words
  (therapy, anxiety treatment). Ethos measures a skill.

## Testers (`content/tester.ts`, docs/testers.md)

The friends testing the scores meet a few strings nobody else does. They
follow every rule above, and `lib/tester.test.ts` checks the ones a test
can.

- **The consent names everything kept, then five things, and one tap.**
  Title "Testing Ethos", the line "Everything Ethos keeps while you
  test, and why." (a tester agreeing again reads "Testing now also
  keeps how you use Ethos, your device, your connection and problems.
  Read it all, then agree again.", which names what is new), then, as
  lead and sentence:
  - What's kept, each named on its own line: Your recordings, Transcripts,
    Your scores, Your answers, How you use it, Your device, Your
    connection, Problems. Timothy's list of 30 Oct, every item kept; the
    recordings line names every file you upload "(video included)",
    because Upload sends a file as it is, and the camera's numbers, with
    "The live camera's video stays on your phone." (Privacy's first
    promise).
  - What for: Making the scores accurate and fixing what breaks.
  - Who sees it: Only Timothy, who makes Ethos. Nothing is sold, and it
    goes only to the services that run the app, named in Privacy.
    ("Privacy" opens the Privacy page's Testers section.)
  - How long: Up to 12 months after the test ends, then it's deleted.
    If you keep using Ethos, your recordings and scores stay in your
    account. (The 12-month removal takes what testing added; a friend
    who stays keeps their practice, as everyone does.)
  - Deleting it: Ask Timothy and it's all deleted within 7 days.
    Deleting your account in Settings deletes it too.
  - Under 18?: A parent or guardian has said yes.

  "I agree" is the one tap, and it comes after the last line: on a
  short phone it is reached by scrolling past "Under 18?", never
  before it. "Not now" leaves and stores nothing. Its one negation is
  "Nothing is sold." It never says "Nothing is shared": every
  recording goes to the services that score and store it.
- **The consent is versioned.** Change a word and `CONSENT_VERSION`
  goes up with it: the server stores the version each tester agreed to,
  and a tester on an older version reads the new one before anything
  more is kept (version 2, 30 Oct, named the services; migration 0021.
  Version 3, 30 Oct, named everything; migration 0022). A tester on an
  older version is asked once, on their next open, with no code to
  type; Settings' row reads "Testing Ethos, Agree again" until they do.
- **The tester number is how a friend says who they are.** "Your
  tester number", the account id's first eight characters in two fours
  ("3F9A 1C2E"), with Send (the phone's share sheet, "My Ethos tester
  number is 3F9A 1C2E." typed in) or Copy where there is none. On the
  moment it switches on, Demos says "Send Timothy your tester number."
- **The mark is one chip.** "Tester" with a flask, mint, on Today's
  test tile, the felt step and the match question, and nowhere else. A
  label, never a tap. The flask alone, in mint ink with no fill, stands
  before Today's "Test day 2 of 14": on a short phone that line is the
  test's one sign on the first screen. No new words.
- **Today says the test.** The eyebrow reads "Test day 2 of 14" for a
  tester during the test. The test tile holds the mark and the number,
  then one ask, each one sentence: "Testing is paused." with Agree
  again; "Send Timothy your tester number." with Send until it is sent;
  "Speak today, then answer both questions."; "Did 665 feel right?"
  with Answer; or "Day 2 is done." ("Day 14 is done, the last day of
  the test." on the 12th). Under the ask, "1 of 14 days spoken", the
  days as the line (a bar for one spoken on, a dot for one not yet), and
  the dates at its ends. The ask comes
  before the count so it is never under an iPhone's nav. After the
  12th it reads "The test is over, and Timothy will message you about
  the chat." No money and no pay rule: the A$35 stays in Timothy's DM.
  Settings' row reads "Day 2 of 14", then "On" once the test is over.
- **The match check is two questions, one either side of the score.**
  Before the score shows, one tap: "How did that feel?" over "Before
  you see the score.", Rough, Okay, Strong, or Skip; tapping goes
  straight on to the score. After the
  score, by its number, on the same screen as it (the glance, #427):
  "Did 665 feel right?" ("Did the score feel right?" when there is no
  number). Too low, About right, Too high. Too low and Too high open
  "What felt off?", optional. The save line says "Answer saved" for
  every answer, "Note saved", or "Your answer didn't save." with Try
  again. Both are answers, never the orange key: the screen's one key
  stays its own. Above "How did that feel?" the recording
  stands on the scoring panel it was read on: "Recorded", its length,
  its wave at rest. No score is on screen while it asks.
- **A tester on an older consent reads "Testing is paused."** with
  "Agree again", where the question would be (results and the Log),
  grey: nothing is asked or kept until they agree.
- **A full test says so.** Past the tester limit a right code reads
  "Testing is full. Message Timothy."
- **The doors are named for what they hold.** "Tester code" (the
  top right of the room's door, caption size and muted, and
  Settings), offered only until the test ends (#496), then "Testing
  Ethos, On" for a tester, and "You're testing Ethos" once it is on.

## The test for every string

Read it aloud. If it sounds like a fortune cookie, a pitch deck, or a
footnote defending the roadmap, rewrite it as something a busy human would
say to another busy human, or delete it.
