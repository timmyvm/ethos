# The plan: Ethos, made to be pressed

23 Dec 2026. Timothy: "Make Ethos feel as good to touch as Duolingo ... buttons are physical. You see them go down when you press and pop back up when you let go. Everything else sits flat on the background. It should be so consistent that every single screen, popup and error clearly belongs to the same app. The onboarding should be almost 1:1 with Duolingo's ... Where they clash with this, ignore them and rewrite them."

**After seeing it, 23 Dec:** "the accent colour needs to stay orange. And i like the how a persons progression is visual, it create ambition and a sense of a achievement! Though, I feel as if a roadmap rips duolingos whole thing and will give customers a bad impression!"

So the plan has two halves now. **What is Duolingo's on purpose:** how a button feels, the order and pacing of the introduction, one thing on a screen, a sound for every good moment. **What is Ethos's:** every picture, prop and word. Section 1a is the line between them.

**State: go.** Shown the plan with the record as the home, he said "looks gooodd" (23 Dec), and the whole app is being built this way on `claude/adoring-faraday-s6l31x`. The rulebook is `DESIGN.md`. The prototype it grew from went once the last screen was built (23 Dec; it is at `3b7dcef`, `app/workbench/feel`). **Nothing goes to main until he says push.**

What each folder here is:
- `research/`: Duolingo, area by area, measured from Mobbin's full-size captures and Timothy's own recording. `research/SYSTEM.md` is the settled system. Text and numbers only; no captures are kept in this repo.
- `audit/`: every pressable, surface, popup, screen, test and picture in Ethos today, with file:line. `audit/CHECKLIST.md` is the numbered list to tick off: 374 screens and states, 243 with a camera in `scripts/`, 38 with a scratch camera worth moving there, 93 with none.
- `look/`: the prototype's screens as they stand.
- `review.md`: what a design critic, a tester and ten judges found in the prototype, what was done, and the five things to carry into the build.

---

## 1. The rule

**A lip means press me, and something happens here. What you read, type in, or use to go to another page is flat.**

"Everything pressable has a lip" is close and wrong: a settings row and a tab are places, not buttons (`research/SYSTEM.md`, section 12, tested on 20 of their screens; 14 follow it outright). Five lines hold it:

1. It acts or answers: a lip. Picture buttons and offers too.
2. It cannot, for any reason (not yet, busy, spent, out of reach): the same thing already down. No lip, sitting lower. So becoming ready is seen as it coming up.
3. Read, type or go: flat, with an even 2px line or none. No drop shadow, no blur, no gradient, and a toast is flat too.
4. Selected is still up. It changes colour, never height.
5. A lip never sits inside a lip. If a card holds a key, the card is flat.

And information has no box: rows, lists and numbers stand straight on the ground (#500, "I don't fuck with all the cards"). Boxes are for keys, and for a few things you read as one object.

## 1a. What is ours

The road was not the only thing. `research/signatures.md` goes through the prototype screen by screen beside Duolingo's own and names nineteen things a customer or a designer would recognise. All nineteen are gone. Three things took their place, and they run through the whole app:

**The line** (`components/press/Line.tsx`). A row of dots is a minute nobody has spoken yet; as you talk each one stands up into a bar as tall as you were loud, and where you go quiet it stays a dot. It is the progress bar of the introduction, the minute on the recorder, the recording on the score (an um is pink and wears its number), what you would leave behind on the way out, and the mark under the tab you are on. There is no other progress bar.

**The record** (`lib/record.ts`, `components/record/Disc.tsx`). English already uses it for both things Ethos is about, what you have said and how far you have come: on the record, track record. Every recording is one groove. When you stop talking the line from your score comes down (Demos ducks), bends round and is cut into the vinyl, so the newest groove is that line, wide enough to read. The one before it is half as wide, and so on back to a thread: the first week is a ring for every recording, and one more is seen to be one more whichever it is. Forty five fill a record, which is five skills of nine practices; then gold goes round it once, with every groove, break and um still in it, and it stands behind the next one. Pressing the gold ones opens the shelf. Every new record is pressed in a colour of its own (black, navy, green, plum, oxblood, petrol, indigo, umber), so day 90 does not look like day 12. After a year there are about seven.

The whole of it is the key that starts today's recording: 12px of lip under something as wide as the phone. It goes down when you press it, Demos and the needle go down with it, and it stays down until you are home again. Turn it with a finger and it spins, runs on and stops upright, and never starts anything. Demos leans on the far edge and holds the microphone, which is the top of the needle's arm: a voice goes in up there and comes out as a groove.

Nothing on it is decoration, so it can be laid from `reps` as they are stored today, and everybody who already has recordings has a record on the first day:
- a groove **breaks where they paused** (`pauses`, the ones the score calls held: 0.8 s and over) and is **nicked white at each um** (`fillers`), one mark an um, never two in one place. So it gets fuller by talking and cleaner by getting better: the white thins out towards the middle;
- its **colour is the skill that recording was for**, never where it happens to lie, so somebody who hops between lessons gets a true one. One made before this was filed under a topic and not a lesson: it has no skill, and is cut in plain cream;
- how loud each part was is **not stored today**. Until it is, the bars are made up from the pauses, always the same way for the same recording. The recorder already measures it twenty times a second and sends it to be scored (`lib/envelope.ts`), and then nobody keeps it. So the build keeps 48 numbers of it with each new recording (one column, one migration), and from then on the newest groove is really their voice;
- the skill they are on is at its brightest and the others a shade under it, until the record is full and all five light up before it turns;
- the point of it is said in words as well as drawn: straight from a recording the home says "3 ums today. 8 on day 1.", a ring opens on how many ums are on it, and a record goes gold on "53 ums in this record’s first nine, 6 in its last". Only ever when it is fewer.

A missed day leaves no gap on it, nothing on it is locked, and no number on it is made up.

**His tail** (`components/demos/tail.ts`). A red panda's tail is striped, a streak is a stripe, and to earn your stripes is to have done the thing. Four stripes are his; every day in a row adds a gold one, and the tail is the picture beside that number at the top of the home. On its own screen it lies along the ground and up the side of the phone; past twelve days it goes round him. When a run ends he has his own four, as he always did, so nothing is ever seen to be cut off him.

| Theirs | Ours |
|---|---|
| A winding road of round buttons, a START card in front of one of them | The record: one key as wide as the phone |
| A flame with a number in it, "day streak", a week of ticks | His tail, a gold stripe a day |
| A pill bar with a light stripe | The line |
| Clipboard and pencil, a grey oval underfoot | Headphones and a tally counter that clicks once an answer, 1 to 6; a single line to stand on |
| Casual, Regular, Serious. "I'm committed" | A good answer, a toast, a pitch. "Count me in" |
| A yellow book and a dial, a "Recommended" flag | The time, over as much of the row of dots as it is; "my pick" on the one he would |
| The mascot's face with no head on his own colour | The name, and the line saying something once; the icon is all of his head, a cream line round it, on our orange, with a mic |
| The mascot at the left with a speech bubble, on every question | What he says is the heading, word by word in his own voice, and he leans on the first answer from behind it, as he leans on the record |
| Character, bubble, "Tap to speak", "Can't speak now" | The minute, a clock, and him listening |
| Three cards with a coloured tab | The number, 158 tall, over the recording it came from |
| A red slab, a yellow slab, "Got it" | Said where it happened: six red dots that nobody spoke into |
| The mascot's face asking you to stay | What you would be leaving: the seconds, and the line they made |
| "Create a profile" | "Put your name on it": the record with your score on its label, and "by" a blank |

Six of his lines were theirs with the noun changed; they are rewritten.

## 2. The decisions, taken unless he stops them

| # | Decision | Why | Breaks |
|---|---|---|---|
| 1 | **The accent is orange, buttons included**: `--go` #f5600a, white words at 19 bold | Timothy, 23 Dec: "the accent colour needs to stay orange." This is his own orange (#528, "a nice orange, clean orange color, white text"); what he called ugly in November was the muddy #c67139 on a flat pill. Demos and the buttons are one family, as Duo and green are. White on it is 3.2:1, enough for a word at 19 bold and nothing smaller, so small words are `--go-ink` #b83e00 on the ground or the tint. I first proposed blue; he turned it down | #459 "the tap has no colour of its own" |
| 2 | Demos is the flat vector rig (`components/demos`) everywhere | #843: the furry art read as AI-made and cost trust; "Duolingo style buddy, 2 but 3d layers". One rig, so a pose is the same parts moved, and he can blink, talk and listen. His ears and tail rings are peach, not cream, so his outline holds on white | #298, #316, #555's art (the character stays), DESIGN "pictures" |
| 3 | Today and Lessons are one screen, and **the record** is what is on it; tabs are Today, Games, Log, You | They are two systems today: Today files `topic:<id>`, lessons count only `lesson:<id>:<n>`, so someone who only taps Start stays on 0 of 45. It replaces the winding path, his own ask in August and his own no in December | #275 five tabs, #393 Today's card, #141's road, #257 and #269's list |
| 4 | Today's recording **is** the next practice of the skill you are on. The topic is the headline with a key beside it for another one, the record is the start button, and the row under it says how many you have made, what is nearest ("6 more to finish the Pausing ring", "7 more and it goes gold") and opens all fifteen lessons. The week's boss is in Games, and takes that row on the day it opens | One thing to do next, one tap to start it, any lesson in two. The order is the focus first, then the weakest trait, so the record still answers the numbers | `todayHref`, the reminder, Cmd-K, #489, #431 |
| 5 | Nothing on the record is locked, and a missed day is never drawn | #257, #269. Clear vinyl is what is left of this one, and a ring of the recorder's own dots is where the next groove goes | none |
| 6 | First recording before the account; "Later" once; the second recording needs one | Duolingo's order, his ask. The guest path is already built and was walked end to end in the audit | #410 |
| 7 | The practice interview (the room) leaves the first run and becomes a stop in Games | It cannot be the first screen of a flow that is Duolingo's. Every word of it stays | #475, #497 |
| 8 | Results are one thing a screen: the score, what he heard, the groove it cuts, then the stripe | Duolingo's pacing, and each screen is lighter than the glance. The word ceilings stay as the budget for the whole run of screens. The score reads from the left like a sentence: three stars, 612 at 158 in the accent, the recording, then what was counted in it. He reads the recording once through before that, and each um turns pink as he gets to it, in silence. The stars stay his approved moment: each one caught over his paws on its own note and its own haptic, with what it was for, and then to its seat (#504, and Timothy, 14 Dec: "I need haptics on every YAY moment") | #427 one glance |
| 9 | Button words are written the way he would say them: sentence case, Lexend 800 19/24 | Capitals were Duolingo's voice, and at 15 they could not wear white on orange. There are no capitals left anywhere | none |
| 10 | Sound and haptics stay the app's own kit, moved to the new moments | Duolingo's keys are silent and its sounds are all in one key; so is ours (D major). Demos keeps the blip under his words (#501, "it needs more pop in the text sound"), and says nothing while a mic is open | the haptic on release |

## 3. The system

The source is the top of `app/globals.css`, measured against `research/SYSTEM.md`; `lib/kit.test.ts` holds it.

| Part | Geometry | Owner |
|---|---|---|
| Key | 44 face + 4 lip, corner 12, orange, white Lexend 800 19/24 in sentence case, full width inside 16 gutters | `Key` |
| Second key | the ground's colour, 2px edge, 2 more at the foot, 48 in all | `Key tone="plain"` |
| Text key | words only, in the 48 slot under the main key, 8 between them | `Key tone="quiet"` |
| Busy key | down, in its own colour, three dots | `Key busy` |
| Answer row or tile | 58 + 2, 2px edge, corner 12, 12 between | `Choices` |
| Row that goes somewhere | 56 tall, no box, no line; it dips in colour under a finger | `.go-row` |
| Switch | a key on a rail: 56 x 32, the knob has the lip | `.switch` |
| The line | 48 slots across; a dot is as wide as its bar: 5 on the recorder and the score, 3.5 at 26 tall as the progress bar | `Line` |
| The record | a true circle, as wide as there is room for less 8 a side, on a 12px lip; all of it one key, orange at the rim and the label. Never flattened and no diagonal shine: that is their lesson button. A picture of one, which cannot be pressed, has no lip | `Disc` |
| Record | a true circle, 128 on a 9px lip, a mic on it, orange like everything you press; while it is live it latches half way down and turns red, the only red key there is | `.rec` |
| Card, bubble | 2px even edge, corner 15 to 16, no lip | `.flat`, `Bubble` |
| Something went wrong | said where it happened, in the place of what it stopped; no slab, no new button. Where it needs a decision, a sheet | none |
| Something went on without you | a flat strip over the tabs that leaves by itself in four seconds | `.note` |
| Tab | picture and word, the line's dot under it, a bar under the one you are on that slides across | `.tab` |
| Sheet | corner 16, handle 36 x 5, the ground dims 40% first, then it rises; nothing blurs | `Sheet`, then `Overlay` |

The main key's foot is 50 from the bottom of the phone on every screen, or 106 with a text key under it. 593 of the 720 Duolingo buttons measured stand on one of those two lines.

**Motion** is three things (`research/motion-sound.md`, from 60 fps recordings):
- *A press takes no time.* Down on the first frame. Up in one frame to a quarter of the lip past rest, then home in 67ms. Duolingo's ordinary keys snap up and only its newest mic key pops; he asked to see them "pop back up", so ours all pop. A key becoming ready for the first time rises higher (62%, 133ms).
- *One spring carries what travels* (`--move`, 400ms, no overshoot): sheets, answers, the bar under the tabs.
- *Only what was not there a moment ago bounces* (`land`, 8% past, 215ms): stars, numbers, a bubble.

On a results screen each event is a quarter of a second and the rest after it is as long; a tap skips to the end; the key comes up last. If a tap takes you away, the key goes grey where it is and never comes back up first.

**The press engine** (`components/press/engine.ts`) is one listener for the document, not a rule per button:
- down on `pointerdown`, never waiting for iOS's `:active`; a list row waits 45ms so a scroll does not dent it; a quick tap still shows for 95ms;
- a finger that slides off lets it up, and no click follows;
- a key does nothing for its first 350ms on a screen, so the second half of a double tap never presses it; one that goes grey is `aria-disabled`, so it keeps the keyboard's place;
- Enter and Space press it;
- it runs before React does (inline in the head), so the first screen's button works before the page wakes;
- the haptic moves to the way **down** in the app and on Android. In an iPhone's Safari it can only come on release (`TapTick`), and stays there.

**Sound** is `lib/sound.ts` as it stands: keys are silent; a blip under each of his words; stars on `star-1` to `star-3` and the chord; the streak's hit on the frame the stripe comes out. Nothing plays, and nothing buzzes, from Record to the end of the take, his own voice included.

**Reduced motion and Lite:** the key still goes down and up, at once. Today Lite removes every press and never gives it back (`lib/graphics.ts`).

## 4. The first run

`components/press/Walk.tsx` is the stage. Demos never leaves it; the key at the foot is one object from the first line to the last, and on a line of his own he stands on it.

The order and the pacing are Duolingo's. The page is not. What he says is the heading at the top left, he stands on the key for a line on its own, and when there is an answer to press he leans on it from behind. It is the same page as the recorder and the home: words at the top left, him behind the thing you press. Timothy asked for the layout almost 1:1, and it was built that way first; a reviewer who put it beside theirs found the road again, on ten screens. So this is the one that ships, and `?bubbles=1` shows the other.

What he says he will do, he does. A reply only promises what the app then measures, the pain they pick first is the skill their record starts on, the minutes they pick are the minutes every later number is worked out from, and "Not now" leads to a home with nothing on it and no score.

| # | Screen | Words | Then |
|---|---|---|---|
| 0 | Splash | "ethos" in white on orange, and the line under it says something once | web now; the app's launch screen needs a new build |
| 1 | Landing | "Um, so I, like, just wanted to um, say", each um caught and counted as it lands. "Speaking practice that counts your ums." Get started, Log in | server-drawn, a real link |
| 2 | Beat | "Hi, I'm Demos. I listen for a living." | |
| 3 | Beat | "Six questions. Then you talk and I count." | the number comes from the list, never typed |
| 4 | Goal | "What do you want to be able to do?" his four goals, all verbs | `answers.goal` |
| 5 | Wait | topics go by, slow down, stop on one and go on to another: "365 topics. I'm picking you two." | the count from content; the two are the ones offered at 14, and the second is for the goal they just gave |
| 6 | Level | "Talked to a room before?" | `answers.level` |
| 7 | Pains | "What do you notice when you talk?" tick several, he answers each; "Not sure yet" in place of Skip | `answers.pains`, the order of the skills |
| 8 | Age | "How old are you?" | `lib/age-gate.ts`; no Skip; before any recording |
| 9 | Beat | "Right. Let's find you a minute." | |
| 10 | Each day | "How long will you talk each day?" 1 a good answer, 2 a toast, 3 a pitch; "Count me in" | **new**: the home reads it, "0:31 of 2:00 today. One more?" |
| 11 | | he answers on the same screen: "14 minutes out loud by Tuesday.", and the week stands up under it, a voice a minute | arithmetic on the pick and on today |
| 12 | Reminder | "Can I knock at 6? Once a day, no more." the real message, "Go on then" | only where it can ring: the app, Android, desktop, an installed iPhone |
| 13 | Three months | "In three months you can play day one back." The record those minutes make is made in front of them: day one alone, the rest cut after it, each full one gold and behind | 2 a day is 180, and four records; no outcome promised |
| 14 | Start | "An easy one first, or a real one?" 0:30 and 1:00, each over that much of the row of dots | the first topic and its length |
| 15 | Beat | "The first one's never perfect. That's why I count from it.", and small under it: "Your phone will ask to use the mic.", who scores it, that it can be deleted, and what recording agrees to | true, from the Privacy page and the Terms |
| 16 | Record, read, score, what he heard, the first groove, the first stripe | | AI consent after Stop, as now |
| 17 | Profile | "Put your name on it", then Apple, Google, email; Later | |

Must survive (audit/onboarding.md, section 9): the under-16 stop and its lock on the device; AI consent before anything is sent; no screen of ours with a way out in front of iOS's own mic or notification prompt; Apple above Google, unaltered; the terms line under every account ask.

Left out, and why: a user count (no true one), the widget (no extension yet), Premium before a score.

**Budget: hello to Record in 41 seconds or less**, Duolingo's own time in his recording. The prototype's scripted walk is 28.5, reading each screen for about a second. The key comes back up when the scene has settled, never when he has finished talking, so nobody waits on his words.

## 5. The recorder and results

Keep, whatever it looks like (audit/record-results.md, section 9):
- X with nothing recorded just leaves. X while recording holds the take, and the sheet says the real time.
- Record and Stop stand in one place, so the key that latches is the key that lets go. Today Stop stands 19 to 37px lower.
- Nothing sounds or buzzes between Record and the end of the take.
- Stop is the only control while the mic is hot; "Start over" never stands where Record was; under 1.5s goes back to idle.
- The screen stays awake; the take is saved before it is sent; every exit goes through `exit()`.
- One clock for the count, the star, the sound and the haptic.
- Record and its line are on the first screen at 320x568, under an iPhone's insets too.

New: the row of dots is the minute, so there is no other bar and past the goal it draws in to make room; "Not now" under Record on every speaking screen; the ears move with the voice (today the whole picture does); nothing heard is said on the dots it did not hear, and trying again is pressing Record.

## 6. The order

Each step ends with the look loop (four sizes, both themes, beside the reference), the suite green, and its rows in `audit/CHECKLIST.md` ticked.

1. **The parts.** Tokens and press system into `globals.css`; `Key`, `Choices`, `Line`, `Sheet` on `Overlay`, `Toast`, `EmptyState`, `ErrorState`, `Field`, `Switch`; the engine in the head; Demos behind one `<Demos pose size>` for all 39 places. **`scripts/check-press.mjs`**: holds every pressable on every screen and fails one that does not go down. Draw up the list of gates that are green today first (12 of 45 are not).
2. **First run.** Section 4, the guest rule, the profile ask, the words that become false (Privacy, About, App Review notes).
3. **Every day.** The record (`lib/record.ts` over `reps` and `lessonProgress`, which must return which practices are done, not only how many; people who already have recordings get theirs cut the first time they open it; the 48 numbers of loudness kept with each new one), the recorder, results, every number, the tail.
4. **Everything else.** Games, the boss, Hostile Q&A, Say it better, the Log, You, Shop, Settings (15 pages), sign-in, Premium, About, Privacy, Terms.
5. **Every interruption.** Popups, errors, empty, loading, offline, locked, from the checklist.
6. **Look, fix, repeat**, screen by screen against Duolingo.
7. **The rulebook.** DESIGN.md and STATE.md rewritten; COPY-RULES' button case; CLAUDE.md's lines that say otherwise, for Timothy's yes; `lib/tap.test.ts`, `lib/corners.test.ts`, `lib/hero-stage.test.ts` and the look gates rewritten to the new system, never worked round. Kept as they are: contrast, 44px targets, copy, money, privacy.

## 7. Before main

- **A new App Store build first.** A push to main is the App Store app the same minute, but the icon, the launch screen and `native/www/index.html` are in the binary. Without a new build the furry Demos opens into the flat one. Until it is out, the app's shell keeps the old splash ground.
- **The guest ceilings.** All guests share 60 scored calls an hour and 300 a day (`lib/rate-limit.ts`), and 240 Whisper minutes a day. With the account after the first score, every new person is a guest. Raise them with a spend limit Timothy sets.
- `public/sw.js` CACHE goes up with the art and the shell.
- The paywall's rollback golden freezes v1's markup, which the web still draws: retake it on purpose or retire the rollback.
- Privacy says the account comes before the first recording, and so do the App Review notes. They change in the same push.
