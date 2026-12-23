# The plan: Ethos, made to be pressed

23 Dec 2026. Timothy: "Make Ethos feel as good to touch as Duolingo ... buttons are physical. You see them go down when you press and pop back up when you let go. Everything else sits flat on the background. It should be so consistent that every single screen, popup and error clearly belongs to the same app. The onboarding should be almost 1:1 with Duolingo's ... Where they clash with this, ignore them and rewrite them."

**State: waiting for "go".** Only the prototype is built (`/workbench/feel`, `components/press`, `components/demos`). Nothing in the live app imports it. **Nothing goes to main until he says push.**

What each folder here is:
- `research/`: Duolingo, area by area, measured from Mobbin's full-size captures and Timothy's own recording. `research/SYSTEM.md` is the settled system. Text and numbers only; no captures are kept in this repo.
- `audit/`: every pressable, surface, popup, screen, test and picture in Ethos today, with file:line. `audit/CHECKLIST.md` is the numbered list to tick off: 374 screens and states, 243 with a camera in `scripts/`, 38 with a scratch camera worth moving there, 93 with none.
- `look/`: the prototype's screens as they stand.
- `review.md`: what a design critic and a tester found in the prototype, what was done, and the five things to carry into the build.

---

## 1. The rule

**A lip means press me, and something happens here. What you read, type in, or use to go to another page is flat.**

"Everything pressable has a lip" is close and wrong: a settings row and a tab are places, not buttons (`research/SYSTEM.md`, section 12, tested on 20 of their screens; 14 follow it outright). Five lines hold it:

1. It acts or answers: a lip. Picture buttons, offers and the unit's banner too.
2. It cannot, for any reason (not yet, busy, spent, out of reach): the same thing already down. No lip, sitting lower. So becoming ready is seen as it coming up.
3. Read, type or go: flat, with an even 2px line or none. No drop shadow, no blur, no gradient, and a toast is flat too.
4. Selected is still up. It changes colour, never height.
5. A lip never sits inside a lip. If a card holds a key, the card is flat.

And information has no box: rows, lists and numbers stand straight on the ground (#500, "I don't fuck with all the cards"). Boxes are for keys, and for a few things you read as one object.

## 2. The decisions, taken unless he stops them

| # | Decision | Why | Breaks |
|---|---|---|---|
| 1 | **The accent is orange, buttons included**: `--go` #f5600a, white words at 19 bold | Timothy, 23 Dec: "the accent colour needs to stay orange." This is his own orange (#528, "a nice orange, clean orange color, white text"); what he called ugly in November was the muddy #c67139 on a flat pill. Demos and the buttons are one family, as Duo and green are. White on it is 3.2:1, enough for a word at 19 bold and nothing smaller, so small words are `--go-ink` #b83e00 on the ground or the tint. I first proposed blue; he turned it down | #459 "the tap has no colour of its own" |
| 2 | Demos is the flat vector rig (`components/demos`) everywhere | #843: the furry art read as AI-made and cost trust; "Duolingo style buddy, 2 but 3d layers". One rig, so a pose is the same parts moved, and he can blink, talk and listen. His ears and tail rings are peach, not cream, so his outline holds on white | #298, #316, #555's art (the character stays), DESIGN "pictures" |
| 3 | Today and Lessons are one **road**; tabs are Road, Games, Log, You | They are two systems today: Today files `topic:<id>`, lessons count only `lesson:<id>:<n>`, so someone who only taps Start stays on 0 of 45. The winding path was his own ask in August | #275 five tabs, #393 Today's card, #257 and #269's list |
| 4 | On the road, today's practice **is** the next practice of the lesson you are on. Its card is always open; any other stop's card floats over the road, so nothing you tap ever moves | One thing to do next, one tap to start it. The unit order is the focus first, then the weakest trait, so the road still answers the numbers | `todayHref`, the reminder, Cmd-K, #489, #431 |
| 5 | Nothing on the road is locked | #257, #269. Ahead is tinted in its unit's colour, never grey | none |
| 6 | First recording before the account; "Later" once; the second recording needs one | Duolingo's order, his ask. The guest path is already built and was walked end to end in the audit | #410 |
| 7 | The practice interview (the room) leaves the first run and becomes a stop in Games | It cannot be the first screen of a flow that is Duolingo's. Every word of it stays | #475, #497 |
| 8 | Results are one thing a screen: the score, what he heard, then the streak | Duolingo's pacing, and each screen is lighter than the glance. The word ceilings stay as the budget for the whole run of screens. The number stands on the ground at 84 in the accent, because the numbers are the product, and under it is the recording itself, drawn as a wave with each um in pink where it was said. No cards: three cards with a coloured tab is Duolingo's lesson complete. The three stars stay the moment they are now: over his raised paws, each on its own note and its own haptic, one line saying what each was for (#504, and Timothy, 14 Dec: "I need haptics on every YAY moment") | #427 one glance |
| 9 | Button words are written the way he would say them: sentence case, Lexend 800 19/24 | Capitals were Duolingo's voice, and at 15 they could not wear white on orange. Eyebrows are the only capitals left | none |
| 10 | Sound and haptics stay the app's own kit, moved to the new moments | Duolingo's keys are silent and its sounds are all in one key; so is ours (D major). Demos keeps the blip under his words (#501, "it needs more pop in the text sound"), and says nothing while a mic is open | the haptic on release |

## 3. The system

The source is `components/press/press.css`, measured against `research/SYSTEM.md`. On go it moves into `app/globals.css` (76 tests in 24 files open that one file; a second stylesheet is a blind spot to all of them) and the old blocks go.

| Part | Geometry | Owner |
|---|---|---|
| Key | 44 face + 4 lip, corner 12, orange, white Lexend 800 19/24 in sentence case, full width inside 16 gutters | `Key` |
| Second key | the ground's colour, 2px edge, 2 more at the foot, 48 in all | `Key tone="plain"` |
| Text key | words only, in the 48 slot under the main key, 8 between them | `Key tone="quiet"` |
| Busy key | down, in its own colour, three dots | `Key busy` |
| Answer row or tile | 58 + 2, 2px edge, corner 12, 12 between | `Choices` |
| Row that goes somewhere | 56 tall, no box, no line; it dips in colour under a finger | `.go-row` |
| Switch | a key on a rail: 56 x 32, the knob has the lip | `.switch` |
| Road stop | 70 x 57 on an 8px lip, ring of three | `.node` |
| Unit banner | one key, 4px lip; it opens how to do the unit | `.banner` |
| Record | 132 x 122 on a 9px lip, a mic on it, orange like everything you press; while it is live it latches half way down and turns red, the only red key there is | `.rec` |
| Card, bubble | 2px even edge, corner 15 to 16, no lip | `.flat`, `Bubble` |
| Bar | 16 tall, one light stripe | `Meter` |
| Verdict panel | the colour slides up **behind** the key; the key changes its word and never moves | `Panel` |
| Sheet | corner 16, handle 36 x 5, the ground dims 40% first, then it rises; nothing blurs | `Sheet`, then `Overlay` |

The main key's foot is 50 from the bottom of the phone on every screen, or 106 with a text key under it. 593 of the 720 Duolingo buttons measured stand on one of those two lines.

**Motion** is three things (`research/motion-sound.md`, from 60 fps recordings):
- *A press takes no time.* Down on the first frame. Up in one frame to a quarter of the lip past rest, then home in 67ms. Duolingo's ordinary keys snap up and only its newest mic key pops; he asked to see them "pop back up", so ours all pop. A key becoming ready for the first time rises higher (62%, 133ms).
- *One spring carries what travels* (`--move`, 400ms, no overshoot): panels, sheets, answers.
- *Only what was not there a moment ago bounces* (`land`, 8% past, 215ms): stars, numbers, a bubble.

On a results screen each event is a quarter of a second and the rest after it is as long; a tap skips to the end; the key comes up last. If a tap takes you away, the key goes grey where it is and never comes back up first.

**The press engine** (`components/press/engine.ts`) is one listener for the document, not a rule per button:
- down on `pointerdown`, never waiting for iOS's `:active`; a list row waits 45ms so a scroll does not dent it; a quick tap still shows for 95ms;
- a finger that slides off lets it up, and no click follows;
- a key does nothing for its first 350ms on a screen, so the second half of a double tap never presses it; one that goes grey is `aria-disabled`, so it keeps the keyboard's place;
- Enter and Space press it;
- it runs before React does (inline in the head), so the first screen's button works before the page wakes;
- the haptic moves to the way **down** in the app and on Android. In an iPhone's Safari it can only come on release (`TapTick`), and stays there.

**Sound** is `lib/sound.ts` as it stands: keys are silent; a blip under each of his words; stars on `star-1` to `star-3` and the chord; the streak's hit on the frame the flame lands. Nothing plays, and nothing buzzes, from Record to the end of the take, his own voice included.

**Reduced motion and Lite:** the key still goes down and up, at once. Today Lite removes every press and never gives it back (`lib/graphics.ts`).

## 4. The first run

`components/press/Walk.tsx` is the stage. Demos never leaves it; the key at the foot is one object from the first line to the last.

| # | Screen | Words | Then |
|---|---|---|---|
| 0 | Splash | his face on orange, "ethos" | web now; the app's launch screen needs a new build |
| 1 | Landing | "Speaking practice that counts your ums." Get started, I already have an account | server-drawn, a real link |
| 2 | Beat | "Hi, I'm Demos. I listen for a living." | |
| 3 | Beat | "Just 6 quick questions before your first recording." | the number comes from the list, never typed |
| 4 | Goal | "What do you want to be good at?" his four goals | `answers.goal` |
| 5 | Wait | "Building your road": 45 practices, 365 topics | both counts from content |
| 6 | Level | "How much have you practised?" | `answers.level` |
| 7 | Pains | "What do you notice when you talk?" tick several, he answers each; "Not sure yet" in place of Skip | `answers.pains`, the unit order |
| 8 | Age | "How old are you?" | `lib/age-gate.ts`; no Skip; before any recording |
| 9 | Beat | "Now let's set up a routine." | |
| 10 | Daily goal | 1, 2 or 3 minutes; "I'm committed" | **new**: needs a reader on the road, or it is not shown |
| 11 | Beat | "That's 21 minutes out loud in week one." | arithmetic on the pick, drawn under it: a bar a minute |
| 12 | Reminder | the real message, one button | only where it can ring: the app, Android, desktop, an installed iPhone |
| 13 | Three months | every um counted, 90 recordings, a line from day one | no outcome promised |
| 14 | Start | an easy one, or find my level | the first topic and its length |
| 15 | Beat | "The first one's never perfect. That's why I count from it." | |
| 16 | Record, score, what he heard, streak | | AI consent after Stop, as now |
| 17 | Profile | name, then Apple, Google, email; Later | |

Must survive (audit/onboarding.md, section 9): the under-16 stop and its lock on the device; AI consent before anything is sent; no screen of ours with a way out in front of iOS's own mic or notification prompt; Apple above Google, unaltered; the terms line under every account ask.

Left out, and why: a user count (no true one), the widget (no extension yet), Premium before a score.

**Budget: hello to Record in 41 seconds or less**, Duolingo's own time in his recording. The prototype's scripted walk is 27.9, reading each screen for about a second. The key comes back up when the scene has settled, never when he has finished talking, so nobody waits on his words.

## 5. The recorder and results

Keep, whatever it looks like (audit/record-results.md, section 9):
- X with nothing recorded just leaves. X while recording holds the take, and the popup says the real time.
- Record and Stop stand in one place, so the key that latches is the key that lets go. Today Stop stands 19 to 37px lower.
- Nothing sounds or buzzes between Record and the end of the take.
- Stop is the only control while the mic is hot; "Start over" never stands where Record was; under 1.5s goes back to idle.
- The screen stays awake; the take is saved before it is sent; every exit goes through `exit()`.
- One clock for the count, the star, the sound and the haptic.
- Record and its line are on the first screen at 320x568, under an iPhone's insets too.

New: "Can't talk now" under Record on every speaking screen; the ears move with the voice (today the whole picture does); the wave's rest line is always there.

## 6. The order

Each step ends with the look loop (four sizes, both themes, beside the reference), the suite green, and its rows in `audit/CHECKLIST.md` ticked.

1. **The parts.** Tokens and press system into `globals.css`; `Key`, `Choices`, `Panel`, `Sheet` on `Overlay`, `Toast`, `EmptyState`, `ErrorState`, `Field`, `Switch`; the engine in the head; Demos behind one `<Demos pose size>` for all 39 places. **`scripts/check-press.mjs`**: holds every pressable on every screen and fails one that does not go down. Draw up the list of gates that are green today first (12 of 45 are not).
2. **First run.** Section 4, the guest rule, the profile ask, the words that become false (Privacy, About, App Review notes).
3. **Every day.** The road (`lib/road.ts` over `lessonProgress`, which must return which practices are done, not only how many), the recorder, results, every number, the streak.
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
