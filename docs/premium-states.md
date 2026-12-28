# Premium states: every state of the core flow, one product, the worst moments

> Written for the look before 23 December 2026. DESIGN.md is the one to follow. Its "Deferred" list is still open where future.md says so.

Timothy, 22 Dec 2026: "implement this", on Tim Gabe's video "The Psychology of Premium Apps". The plan and the audit behind it are in the session's scratch (premium/plan.md); this page is what shipped, the patterns it left in the code, and what waits.

## The video's three tests

1. **Every state of the core flow.** After any tap the person knows what just happened, can take it back, and knows what to do next.
   For Ethos that is the recorder after Stop: a take that did not go through is never "nothing", it is the take, its cause and one next step.
2. **One product, not eighty screens.** Screen 80 sits next to screen 1, so one fact is said one way everywhere: a count, a date, a name.
   For Ethos: the free allowance (the scored recordings and Hostile's rounds, on one meter), a take too short to score, a waiting take and the score's name each read the same on every screen that shows them.
3. **The worst moments.** Break it on purpose (offline mid-flow, a failed payment, an empty list) and design those states as carefully as success.
   For Ethos: a stalled send, a purchase Apple took but Ethos has not confirmed, a failed sign-in, a read that did not load.

## The shared patterns now in the app

**S1. The allowance meter** (`components/ui/Allowance.tsx` `AllowanceMeter`, words in `lib/allowance-copy.ts`, times in `lib/time-label.ts`).
- 6px dots, one per scored recording, ink when used and ink at 13% when free; never sage (given, not earned) and never plum (not paid).
- The count in caption 13/600 stone-600: `scoredToday(n)`, "2 of 3 scored today". At the cap a second line, `SCORED_BACK`: "Ethos score back at midnight." (the meter tops up at the person's local midnight, `lib/metering.ts` `localDate`).
- The count is the meter's accessible name. It shows under Record from the first scored recording of the day (`lib/rep-screen.ts` `underRecord`, the count from `lib/scored-left.ts` `scoredUsedToday`), never on ready=1 or on Premium, and under a capped take's filler hero with "See Premium" from day 3.
- Times are clock times: `clockTime`, `backAt` ("at 4:52 pm", "at midnight", "tomorrow at 9:05 am"). "About N hours", "back tomorrow" and "or go Premium" are gone from the allowance.
- On the glance it rides on the word ceiling up to 12 (`lib/glance.ts` `GLANCE_WORDS_ALLOWANCE`, read by `scripts/look-glance.mjs`).
- Hostile Q&A's free rounds stand on the same meter (the review round): "2 of 3 rounds used" (`roundsUsed`), dots counting used, under Record my take as the recorder's stands under Record, and on Today's and Practice's Hostile rows as the same dots (`lib/home-modes.ts` `hostileTile`, `.allowance-dot`). The window is the limiter's last 24 hours, so no line says "today". At the cap the back line is a clock time, `nextRound(backAt(nextAt))`: "Next round tomorrow at 4:12 pm.", with See Premium under it as the capped glance has. A row's one line beside three dots is the short form, `nextShort`: "Next tomorrow at 4:12 pm", and its name says the whole ("3 of 3 rounds used. Next round tomorrow at 4:12 pm."). The server's own refusal names no day and no "about" (`hostileCapLine`: "All 3 free rounds are used. The next one opens within 15 hours."); the screen says its own from the same count.

**S2. A take that did not go through** (`lib/take-outcome.ts` `takeOutcome`, `components/rep/TakePanel.tsx`, `components/rep/ScoringStage.tsx` `rest`, the recorder's `outcome` phase in `app/rep/page.tsx`).
- One panel from Stop to the outcome (the review round, "Nothing teleports"): `TakePanel` is the wait's panel and the take at rest, one `<section>` that stays mounted. Its height springs from the wait's to the rest's (SPRING.base), the length and the wave move from where they stood (a FLIP), Demos fades where he stood, and the topic card stays off at every height. The ledger lands at `--duration-fast`, the shelf after it at `--duration-base`, so the tap never arrives before its words. `TakeAtRest` is the same panel standing alone, for Hostile.
- The warm panel at rest: "Recorded", the length, the still wave (`ScoringWave still`) and Play on the take's own audio.
- A title that names the cause ("Saved on this device", "No speech heard in 0:06", "This one can't be scored", "Over 25 MB, more than one score takes", "Too long to send without an account"), one body sentence at body size in stone-600, one tap in `FooterShelf` that can work now.
- Only what is true about where the take lives: `held` is whether `outboxPut` answered yes. Not held (IndexedDB blocked or full: a private window, Lockdown Mode), the title is "Only on this screen", offline it says "Keep this screen open. It sends when you're back online.", the stalled wait says "Keep this screen open until it sends." and offers no way off, and no line says "next time Ethos opens" or "lands in your Log".
- Every kept take can be taken back: "Delete this take" lets it go behind the undo toast ("Take deleted." with Undo, `UNDO_MS`), which puts the same take back in the outbox. The recorder has no tab bar and stands Record at its foot, so its toast docks under the screen bar (`UndoToast` `at="under-bar"`), clear of the way back and of Record. "Record a new one", offered only for a held take, says under Record "Your first take still sends. It waits on Today until then."
- A guest's file over 4 MB is kept (not a final reject, `isFinalReject(413, {tooBig})`), with the server's line and Create an account; an account's 413 is let go with Record a shorter one. A 429 whose line ends on the account way (`lib/account-way.ts` `ACCOUNT_WAY`) offers Create an account as its tap.
- Said once: the recorder keeps one always-mounted `role="status"` (`data-recorder-said`) that takes the outcome's title and line, or the too-short line; the outcome's title takes the focus (tabIndex -1, no ring), and after a too-short take the focus lands on Record.
- A tap that cannot work yet is `DISABLED_CLASS` and says when it will: "Sends at 4:52 pm" (a timer sends it then), "Waiting for a connection" (it sends itself when the device is back online).
- Record steps down to the "Record a new one" text-link. "Email us" (`problemMailto`, `content/settings-help.ts`) only where the fault is on Ethos's side.
- A take stopped under the minimum length keeps the ready layout, with one line under Record: "Stopped at 0:01, so nothing was sent. A score needs 20 words."
- A lost mic says where it stopped: "The mic cut out at 0:41." or "Stopped at 0:41 when Ethos left the screen."

**S3. A take too short to score** (`lib/glance.ts` `unscoredTitle`, `unscoredNote`, `unscoredLedger`, `KEPT_LINE`; `components/RepResult.tsx`; `components/StarGoals.tsx`).
- One bar everywhere, `MIN_WORDS_TO_SCORE`: the title "12 of 20 words", "A score needs 20 words." under it, Demos's "8 more words and I can score it." with the take's first filler as a chip that plays.
- Star 1 keeps "20+ words", open; stars 2 and 3 ask nothing. Every number shows no score rows, one ledger line ("Length 9s, 1 filler, 80 words a minute.").
- "This one still counts toward your streak." only on a stored take, and not the day after a miss while the repair is open (two takes of 20+ words keep that run; `streakLine` on RepResult).
- The stored page (`app/rep/[id]/page.tsx`) tells the same story; the Log's row reads "Too short" (`components/log/LogRow.tsx`); the boss week (`lib/boss.ts` `takeThisWeek`) and lesson progress (`lib/lesson-progress.ts`) count only a scorable take.

**S4. A take in transit** (`components/rep/ScoringStage.tsx`, `lib/rep-outbox.ts` `ladder`, `lib/waiting-takes.ts`, `lib/outbox-flush.ts`).
- After 15 s with nothing received (`STALLED_AFTER_MS`): "Still sending, 0:15 so far." / "Your recording is saved on this device." with a ticking clock and Back to Today. The wave's scan rests while the send is stalled, failed or tried again.
- On the ladder: "Try 1 of 4 didn't go through." / "Next try in 0:28." with Send now. A silent send is cut at 90 s (`SILENT_SEND_MS`) and joins the ladder under the same key.
- On Today and the Log, the newest waiting take is a row (`lib/home-modes.ts` `waitingTile`, `WAITING_LINE`): "Send it now", "Sends itself when you're online", "Needs your yes to send", "Sending now", "Didn't go through. Send it again". Both screens run `waitingState` for it, and the Log's row is named by what its tap does (`waitingAction`: "Send it now, 0:12 of Today's practice"). Each has Delete at its end (`useDeleteWaiting`, behind the undo toast), except while it sends; on the Log, Delete stands in the waiting dot's slot, and the dot stands there only while it sends. The streak chip's name says "Today counts once it's sent".
- "Sends itself when you're online" is kept inside the flush's 20 s age rule too: the flush names when each take it skipped comes of age (`lib/outbox-flush.ts` `comingOfAge`) and `components/OutboxRetry.tsx` flushes again then.
- A landing says itself once on Today or the Log (`OutboxLandedToast`, `landedLine`): "Your 0:34 recording scored 665. It's in your Log."
- Silence is never stored: 0 words at any length is `unheard` and answers 422. A take left is kept on the phone from 10 s (`KEEP_FROM_S`).

**S5. Money status** (`lib/paywall-v2-copy.ts` `MONEY_COPY`, `MONEY_LINES`, `buyFailedLine`, `emailUsParts`; `components/premium/AppSheetV2.tsx`).
- A purchase StoreKit did not complete is said by its cause: offline (StoreKit's network error, or the phone offline) "You're offline, so the App Store didn't take the purchase. Try again once you're back.", with no one to email; anything else the payment-method line.
- Refused (Apple completed it, Ethos's server answered 400 or 422, `lib/native-store.ts` `refused`) is its own state on the kept panel's recipe: "Apple took the purchase and Ethos couldn't confirm it", "Email us with the time you bought it.", Email us as the one tap, Close, no Subscribe.
- One slot in caption cream/80, `role=alert` for a failure and `role=status` otherwise, no terracotta. One sentence on what happened, the tap set to what can work now, and "Email us".
- Kept (Apple took the money, Ethos has not confirmed it) is its own state: "Your purchase went through with Apple", Check again (Restore's path), Email us, Close; Premium turns on in place if the shell confirms it.
- Ask to Buy reads "Waiting for approval on your Apple Account." with Done; the plan picker and terms step off.

**S6. Unknown is never drawn as empty, and drawn one way** (`components/ui/Unknown.tsx`).
- `<Unknown label>`: a short rounded bar where the value would stand, named for what it stands for; `s` (10x2, stone-400) in a line, `l` (64x4, the ground's ink at 30%) in a hero slot. Today's streak chip ("Streak didn't load"), the Log's stage ("No score yet"), a Log row with no Ethos score and Profile's name and goal ("Name didn't load", "Goal didn't load") all draw it; no em dash glyph is on screen anywhere.
- A screen's failed read is one line, `ErrorLine`, with Try again and, online, Email us (`problemMailto` with the screen's name): Today under the greeting ("Your numbers didn't load.", short enough to keep Try again and Email us on its line at 390), the Log and You under their heads (`lib/load.ts` `readFailureLine`: "The log didn't load."). No card in other words.
- Settings shows "Name didn't load" (`app/settings/page.tsx`); Profile disables its name field until a read lands (`app/settings/profile/page.tsx`); Say it better uses `readFailure` (`app/say/page.tsx`).

**The support door** is "Email us" everywhere, opening `problemMailto(where)`: the recorder's server faults, the money states, Hostile's failures, a screen's failed read, the sign-in's default line and the error screen ("Email us this reference", `app/error.tsx`).

**One take, one object.** Hostile's take or answer that did not send is `TakeAtRest` too, with Play on its own audio, the caps "Recorded" and the hero clock, and its waiting tap is the recorder's waiting shape (`lib/ui.ts` `WAITING_TAP_CLASS`). Its failure is said in an always-mounted live region and takes the focus to its title. A 5xx is "Ethos's server failed.", no answer "The server didn't answer."

**Words for where it lives.** The outcome lines say "this device", never "this phone": the web app runs on laptops too.

## What changed, per package

**P1, recorder outcomes** (`lib/take-outcome.ts`, `components/rep/TakeAtRest.tsx`, `components/ui/Allowance.tsx`, `lib/time-label.ts`, `lib/scored-left.ts`, `app/rep/page.tsx`; gate `scripts/check-take-outcomes.mjs`).
"That recording didn't score" with a live "Score it again" for every cause became one title per cause over the take at rest, with a tap that can work now or says when it will. Too short is a line under Record, not an error. The meter replaced "You've used today's 3 scored recordings. Ethos score back tomorrow." On a lesson an unscored practice does not fill the bar.

**P2, in transit** (`components/rep/ScoringStage.tsx`, `lib/rep-outbox.ts`, `lib/waiting-takes.ts`, `lib/outbox-flush.ts`, `components/OutboxRetry.tsx`, `components/home/ModeRows.tsx`, `app/page.tsx`, `app/history/page.tsx`, `lib/unheard.ts`, `app/api/analyze/route.ts`; gate `scripts/check-in-transit.mjs`).
A stall now says how long and that the take is safe; the ladder counts its tries; a waiting take is a row on Today and the Log and lands with a toast; Today's failed read is a line under the greeting; silence is not stored.

**P3, too short tells one story** (`lib/glance.ts`, `lib/coach-line.ts`, `components/RepResult.tsx`, `components/StarGoals.tsx`, `app/rep/[id]/page.tsx`, `lib/boss.ts`, `lib/lesson-progress.ts`, `components/log/LogStage.tsx`).
The glance, Every number, the stored page, the boss week and the lessons agree on the 20-word bar. One name for the score: "Ethos score" in Settings' wipe line, "712 Ethos" for the Interview best.

**P4, money, Hostile and sign-in** (`components/premium/AppSheetV2.tsx`, `lib/paywall-v2-copy.ts`, `app/hostile/page.tsx`, `lib/hostile.ts`, `lib/auth.ts`, `components/AuthForm.tsx`, `app/settings/page.tsx`, `app/settings/profile/page.tsx`, `app/say/page.tsx`, `app/error.tsx`; gate `scripts/check-hostile-failures.mjs`).
The money states say what happened with a person to email; Hostile keeps the take on the warm panel with "Not sent" or "The verdict didn't come back" and resends only what failed; sign-in never shows a raw server message (`SIGN_IN_FAILED`, `AUTH_OFFLINE`, `AUTH_NO_ANSWER`, `AUTH_SERVER_FAILED`); unknown values read as a dash or "didn't load".

**Integration** (this merge): the allowance's ride on the glance ceiling (`GLANCE_WORDS_ALLOWANCE`), the streak line held back while the repair is open, the wait's scan resting during a stall, and the recorder's offline tap reading "Waiting for a connection" in its words, as Hostile's does (it said "Send it again" with those words only as its name).

## The review round (this commit)

The review walked the four packages like a user and broke them on purpose. What it found and what changed: a take called saved that only memory held (now `held`, "Only on this screen"); Hostile's dots meaning rounds left beside the recorder's meaning used (one meter); a take the network got back to inside 20 s waiting for the next open (`comingOfAge`); a 413 that named a false cause and dropped a guest's way on (`too-long`); the outcome landing as a cut (one `TakePanel`); outcomes not announced and focus lost (one live region, focus on the title); every failed purchase blaming the payment method (offline, refused); the Log and Today saying one waiting take two ways (`waitingState` on both); Hostile's held take a different object (`TakeAtRest`, `WAITING_TAP_CLASS`); nothing in the flow that could be taken back (Delete this take, with Undo); the cause in the weakest type (body size, stone-600); unknown drawn three ways (`Unknown`); a failed read drawn three ways (`ErrorLine` with Email us). Gates: `check-take-outcomes` (413-guest, idb-blocked, idb-stall, delete, strip, the live region and focus), `check-in-transit` (i, j), `check-hostile-failures`, `check-today`, `check-app-money` (offline, refused).

## Deferred, and why

- **Start over with undo, an under-10 s discard toast** (L1-12, L1-18): needs the recorder's send path to take a held Blob. A kept take after Stop can be deleted with Undo since the review round; Start over mid-take still cannot.
- **Open Settings for the mic and an automatic re-check** (L1-13, B14): the `app-settings:` hand-off is native and unproven on a device; it ships with the next TestFlight.
- **Delete one stored recording** (L1-14): needs a one-row server delete (audio and held caches) and the confirm pattern. A take not yet sent can be deleted since the review round.
- **Hostile's round given back when the verdict fails** (L1-16, server half): the round was claimed by an earlier request and needs a refund key across requests. P4 fixed the retry and the words.
- **One allowance everywhere, the rest** (L2-01 on Settings' Plan and Today's card, L2-05, L2-14): Hostile is on the meter since the review round; boss spins and the server's limit lines at exact times are not yet.
- **The failure rule on every screen** (L2-07, B08, B13): ErrorState with an action and Email us, a typed signed-out failure in `lib/client-data.ts`, and `lib/account-settings.ts`'s own fallback for unknown server messages (it still says the sign-in line in Settings' account forms).
- **One product polish** (L2-09 confirms, L2-10 doors, L2-13 empty pattern, L2-16 dates, L2-17 back labels): after the core.
- **The boss's unscored glance line** ("Too short to count. Your week is still open."): true since `takeThisWeek` changed, not wired.
- **"Run it back" for Retake** (L2-11): costs glance words and is Timothy's naming.
- **An offline game in the shell** (B18): ships only with a shell build.
- Known and older than this round: the 428 consent path still offers Agree in place and its Not now leaves the screen; the recording phase's 600pt gap loses to the 700pt rule in the built CSS; only the newest waiting take gets a row; the waiting row pushes the boss row under the nav at 390x844, as the kept row did.
