# Premium states: every state of the core flow, one product, the worst moments

Timothy, 22 Dec 2026: "implement this", on Tim Gabe's video "The Psychology of Premium Apps". The plan and the audit behind it are in the session's scratch (premium/plan.md); this page is what shipped, the patterns it left in the code, and what waits.

## The video's three tests

1. **Every state of the core flow.** After any tap the person knows what just happened, can take it back, and knows what to do next.
   For Ethos that is the recorder after Stop: a take that did not go through is never "nothing", it is the take, its cause and one next step.
2. **One product, not eighty screens.** Screen 80 sits next to screen 1, so one fact is said one way everywhere: a count, a date, a name.
   For Ethos: the free allowance, a take too short to score and the score's name each read the same on every screen that shows them.
3. **The worst moments.** Break it on purpose (offline mid-flow, a failed payment, an empty list) and design those states as carefully as success.
   For Ethos: a stalled send, a purchase Apple took but Ethos has not confirmed, a failed sign-in, a read that did not load.

## The shared patterns now in the app

**S1. The allowance meter** (`components/ui/Allowance.tsx` `AllowanceMeter`, words in `lib/allowance-copy.ts`, times in `lib/time-label.ts`).
- 6px dots, one per scored recording, ink when used and ink at 13% when free; never sage (given, not earned) and never plum (not paid).
- The count in caption 13/600 stone-600: `scoredToday(n)`, "2 of 3 scored today". At the cap a second line, `SCORED_BACK`: "Ethos score back at midnight." (the meter tops up at the person's local midnight, `lib/metering.ts` `localDate`).
- The count is the meter's accessible name. It shows under Record from the first scored recording of the day (`lib/rep-screen.ts` `underRecord`, the count from `lib/scored-left.ts` `scoredUsedToday`), never on ready=1 or on Premium, and under a capped take's filler hero with "See Premium" from day 3.
- Times are clock times: `clockTime`, `backAt` ("at 4:52 pm", "at midnight", "tomorrow at 9:05 am"). "About N hours", "back tomorrow" and "or go Premium" are gone from the allowance.
- On the glance it rides on the word ceiling up to 12 (`lib/glance.ts` `GLANCE_WORDS_ALLOWANCE`, read by `scripts/look-glance.mjs`).

**S2. A take that did not go through** (`lib/take-outcome.ts` `takeOutcome`, `components/rep/TakeAtRest.tsx`, the recorder's `outcome` phase in `app/rep/page.tsx`).
- The warm panel stays at rest: "Recorded", the length, the still wave (`ScoringWave still`) and Play on the take's own audio.
- A title that names the cause ("Saved on this device", "No speech heard in 0:06", "This one can't be scored"), one body sentence, one tap in `FooterShelf` that can work now.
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
- On Today and the Log, the newest waiting take is a row (`lib/home-modes.ts` `waitingTile`, `WAITING_LINE`): "Send it now", "Sends itself when you're online", "Needs your yes to send", "Sending now", "Didn't go through. Send it again". The streak chip's name says "Today counts once it's sent".
- A landing says itself once on Today or the Log (`OutboxLandedToast`, `landedLine`): "Your 0:34 recording scored 665. It's in your Log."
- Silence is never stored: 0 words at any length is `unheard` and answers 422. A take left is kept on the phone from 10 s (`KEEP_FROM_S`).

**S5. Money status** (`lib/paywall-v2-copy.ts` `MONEY_COPY`, `MONEY_LINES`, `emailUsParts`; `components/premium/AppSheetV2.tsx`).
- One slot in caption cream/80, `role=alert` for a failure and `role=status` otherwise, no terracotta. One sentence on what happened, the tap set to what can work now, and "Email us".
- Kept (Apple took the money, Ethos has not confirmed it) is its own state: "Your purchase went through with Apple", Check again (Restore's path), Email us, Close; Premium turns on in place if the shell confirms it.
- Ask to Buy reads "Waiting for approval on your Apple Account." with Done; the plan picker and terms step off.

**S6. Unknown is never drawn as empty.**
- Today's failed read is one line under the greeting with Try again, the streak chip a dash named "Streak didn't load" (`app/page.tsx`).
- Settings shows "Name didn't load" (`app/settings/page.tsx`); Profile disables its name field and shows a dash until a read lands (`app/settings/profile/page.tsx`); Say it better uses `readFailure` (`app/say/page.tsx`).
- The Log with no score yet draws a 64x4 bar labelled "No score yet" (`components/log/LogStage.tsx`), never a black dash over "/1000".

**The support door** is "Email us" everywhere, opening `problemMailto(where)`: the recorder's server faults, the money states, Hostile's failures, the sign-in's default line and the error screen ("Email us this reference", `app/error.tsx`).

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

## Deferred, and why

- **Start over with undo, an under-10 s discard toast** (L1-12, L1-18): needs the recorder's send path to take a held Blob. First item of the next round.
- **Open Settings for the mic and an automatic re-check** (L1-13, B14): the `app-settings:` hand-off is native and unproven on a device; it ships with the next TestFlight.
- **Delete one recording** (L1-14): needs a one-row server delete (audio and held caches) and the confirm pattern.
- **Hostile's round given back when the verdict fails** (L1-16, server half): the round was claimed by an earlier request and needs a refund key across requests. P4 fixed the retry and the words.
- **One allowance everywhere** (L2-01 on Settings' Plan and Today's card, L2-03 to L2-05, L2-14): Hostile's pips counting used, "Next round at 4:12 pm", Practice tiles, boss spins and the server's limit lines at exact times, all on P1's `AllowanceMeter` and `backAt`.
- **The failure rule on every screen** (L2-07, B08, B13): ErrorState with an action and Email us, a typed signed-out failure in `lib/client-data.ts`, and `lib/account-settings.ts`'s own fallback for unknown server messages (it still says the sign-in line in Settings' account forms).
- **One product polish** (L2-09 confirms, L2-10 doors, L2-13 empty pattern, L2-16 dates, L2-17 back labels): after the core.
- **One component for the wait's panel and the take at rest** (the plan's integration step 2): ScoringStage and TakeAtRest draw the same panel today but are two components.
- **The boss's unscored glance line** ("Too short to count. Your week is still open."): true since `takeThisWeek` changed, not wired.
- **"Run it back" for Retake** (L2-11): costs glance words and is Timothy's naming.
- **An offline game in the shell** (B18): ships only with a shell build.
- Known and older than this round: the 428 consent path still offers Agree in place and its Not now leaves the screen; the recording phase's 600pt gap loses to the 700pt rule in the built CSS; only the newest waiting take gets a row; the waiting row pushes the boss row under the nav at 390x844, as the kept row did.
