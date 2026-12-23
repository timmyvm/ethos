# The plan: Ethos, made to be pressed

23 Dec 2026. Timothy: "Make Ethos feel as good to touch as Duolingo ... buttons are physical. You see them go down when you press and pop back up when you let go. Everything else sits flat on the background. It should be so consistent that every single screen, popup and error clearly belongs to the same app. The onboarding should be almost 1:1 with Duolingo's ... Where they clash with this, ignore them and rewrite them."

**State: waiting for "go".** Only the prototype is built (`/workbench/feel`, `components/press`, `components/demos`). Nothing in the live app imports it. **Nothing goes to main until he says push.**

What each folder here is:
- `research/`: Duolingo, area by area, measured from Mobbin's full-size captures and Timothy's own recording. `research/SYSTEM.md` is the settled system. Text and numbers only; no captures are kept in this repo.
- `audit/`: every pressable, surface, popup, screen, test and picture in Ethos today, with file:line. `audit/CHECKLIST.md` is the numbered list to tick off.

---

## 1. The rule

**If you can press it, it has a lip. If it has no lip, it is flat, and it is for reading.**

Everything follows from it: no drop shadow, no blur, no gradient anywhere; an even 2px edge on what you read; a thicker foot only on what you press; nothing flat ever wears one. A control that cannot work yet is the same control already pressed in (no lip, sitting lower, grey), so becoming ready is seen as it coming up.

## 2. The decisions, taken unless he stops them

| # | Decision | Why | Breaks |
|---|---|---|---|
| 1 | The button is blue (`--go` #2b66ff) | Orange was passed over in four forms (#459). Blue leaves Demos as the only warm thing on a screen. White on it is 4.7:1; Duolingo's green is 2.1:1 | #459 "the tap has no colour of its own" |
| 2 | Demos is the flat vector rig (`components/demos`) everywhere | #843: the furry art read as AI-made and cost trust; "Duolingo style buddy, 2 but 3d layers". One rig, so a pose is the same parts moved, and he can blink, talk and listen | #298, #316, #555's art (the character stays), DESIGN "pictures" |
| 3 | Today and Lessons are one **road**; tabs are Road, Games, Log, You | They are two systems today: Today files `topic:<id>`, lessons count only `lesson:<id>:<n>`, so someone who only taps Start stays on 0 of 45. The winding path was his own ask in August | #275 five tabs, #393 Today's card, #257 and #269's list |
| 4 | On the road, today's practice **is** the next practice of the lesson you are on | One thing to do next. The unit order is the focus first, then the weakest trait, so the road still answers the numbers | `todayHref`, the reminder, Cmd-K, #489, #431 |
| 5 | Nothing on the road is locked | #257, #269. Ahead is tinted in its unit's colour, never grey | none |
| 6 | First recording before the account; "Later" once; the second recording needs one | Duolingo's order, his ask. The guest path is already built and was walked end to end in the audit | #410 |
| 7 | The practice interview (the room) leaves the first run and becomes a stop in Games | It cannot be the first screen of a flow that is Duolingo's. Every word of it stays | #475, #497 |
| 8 | Results are one thing a screen: the score, what he heard, then the streak | Duolingo's pacing, and each screen is lighter than the glance. The word ceilings stay as the budget for the whole run of screens | #427 one glance |
| 9 | Button words are capitals; nothing else but eyebrows and stat tabs is | It makes the button its own kind of thing at a glance | DESIGN principle 4 |

## 3. The system

The source is `components/press/press.css`, measured against `research/SYSTEM.md`. On go it moves into `app/globals.css` (76 tests in 24 files open that one file; a second stylesheet is a blind spot to all of them) and the old blocks go.

| Part | Geometry | Owner |
|---|---|---|
| Key | 46 face + 4 lip, corner 13, Lexend 800 15/20 capitals +0.045em. Down 4px in 45ms, up on a spring in 190ms, down for at least 95ms | `Key` |
| Second key | the ground's colour, 2px edge, 2 more at the foot | `Key tone="plain"` |
| Quiet key | words only, gives 2px | `Key tone="quiet"` |
| Choice row or tile | 58 tall, 2px edge, 4 at the foot, corner 14, 10 between | `Choices` |
| Road stop | 70 x 57 on an 8px lip, ring of three | `.node` |
| Record | 132 x 122 on a 9px lip; latches down while the mic is live | `.rec` |
| Card, list, bubble | 2px even edge, corner 15 to 16, no lip | `.flat`, `Bubble` |
| Bar | 16 tall, one light stripe | `Meter` |
| Verdict panel | slides from the foot in the colour of what happened, its key inside it | `Panel` |
| Sheet | corner 16, handle 36 x 5, the ground dims, nothing blurs | `Sheet`, then `Overlay` |

**The press engine** (`components/press/engine.ts`) is one listener for the document, not a rule per button:
- down on `pointerdown`, never waiting for iOS's `:active`; a list row waits 45ms so a scroll does not dent it;
- a finger that slides off lets it up, and no click follows;
- Enter and Space press it;
- it runs before React does (inline in the head), so the first screen's button works before the page wakes;
- the haptic moves to the way **down** in the app and on Android. In an iPhone's Safari it can only come on release (`TapTick`), and stays there.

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
| 11 | Beat | "That's 21 minutes out loud in your first week." | arithmetic on the pick |
| 12 | Reminder | the real message, one button | only where it can ring: the app, Android, desktop, an installed iPhone |
| 13 | Three months | every um counted, 90 recordings, a line from day one | no outcome promised |
| 14 | Start | an easy one, or find my level | the first topic and its length |
| 15 | Beat | "The first one's never perfect. That's why I count from it." | |
| 16 | Record, score, what he heard, streak | | AI consent after Stop, as now |
| 17 | Profile | name, then Apple, Google, email; Later | |

Must survive (audit/onboarding.md, section 9): the under-16 stop and its lock on the device; AI consent before anything is sent; no screen of ours with a way out in front of iOS's own mic or notification prompt; Apple above Google, unaltered; the terms line under every account ask.

Left out, and why: a user count (no true one), the widget (no extension yet), Premium before a score.

**Budget: hello to Record in 41 seconds or less**, Duolingo's own time in his recording. The prototype's scripted walk is 28.

## 5. The recorder and results

Keep, whatever it looks like (audit/record-results.md, section 9):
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
