# Future

Ethos has been live on speakethos.com since 28 November 2026 and on the App Store in Australia since 19 December. The engine, the daily loop, and streaks and progress have shipped. In the app Apple sells Premium. On the web the paywall is built but checkout is switched off, so nobody can pay there yet. The look of 30 December is live. The fuller one of 31 December is on a branch, `claude/affectionate-newton-emgvm8` (DECISIONS #989 to #1023).

How to use this file: read it top to bottom. Sections and the lines inside them are in priority order. Each line names an owner ([Timothy], [Claude] or [either]) and a size (S, M or L). Delete a line when it ships, and log each decision in DECISIONS.md (the next free number is #1024). The house rules are in CLAUDE.md and are not repeated here: push to main only when Timothy says "push", one batch at a time; work on the session branch; run the look loop on every UI task; read COPY-RULES.md before writing any string; keep the banned words out.

## The new look: before it goes live, and the day it does

In this order. `STATE.md` says what it is and `docs/duo/plan.md` why.

1. [Timothy] M. **Try the private preview on your phone, and say push.** Vercel makes one of every push to `claude/affectionate-newton-emgvm8`, and it opens only for somebody signed in to Vercel. Nothing goes to main before that word. One thing in it should not wait long: since 25 December Premium's sheet has had dark words on dark purple, on the web and in the app, and only the branch has that mended (#1005).
   **And pick a Demos:** `/workbench/demos-study` has him as he is beside three more grown-up drawings, A, B and C, each in the places he stands (#994). He is the most childlike thing left. **Claude: it would raise the app more than any other one change.**
2. [Timothy, then Claude] S. **A yes to one new column in the live database:** `supabase/migrations/0044_voice.sql`. It keeps how loud each part of a recording was, as 48 numbers, so a groove is cut from the voice and not only from the words. No recording already there changes. Nothing breaks without it, but every recording made before it has its groove drawn from the pauses for good, so it is worth having on the first day. After the yes, Claude applies it and has the database read its own shape again, as #839 did for 0043.
   **And one to eight prices:** `supabase/migrations/0045_things_to_wear.sql`. Eight rows in `shop_prices` and nothing else. The Shop asks for one of them by itself, so the hats, the glasses and the blue vinyl are in it from that minute, with no new version of anything. Until then it shows the four things it has always had.
3. [Timothy] S. **How many recordings people with no account may make in a day, all of them together.** Everybody now talks before they make an account, so this is how many new people Ethos can meet. Today it is 300 a day and 60 an hour (`guestall` in `lib/rate-limit.ts`) and 240 minutes of audio (`GUEST_MINUTES.all` in `lib/guest-minutes.ts`), and the minutes run out first, at 120 to 240 recordings. Then a new person reads "Recording without an account is full for now." Recommended: 1,000 a day and 200 an hour, with 2,000 minutes beside them, which is about US$50 a day at the very most. An App Review reviewer counts against it too. And one setting only you can reach: Supabase, Authentication, Rate Limits, anonymous sign-ins. It starts at 30 an hour for each address, and so does Ethos's own (`guestip` in `lib/rate-limit.ts`): one classroom on one Wi-Fi goes past both. 150 there and 100 here would hold a class.
4. [Timothy] S. **Whether recordings by people who never make an account are deleted after 30 days.** Today they are kept until that person deletes them, and Privacy says so. A yes is a sweep like the guest login's (`lib/guest-accounts.ts`) and a new line on Privacy. It deletes real people's recordings, so it is nobody else's to say.
5. [Timothy] S. **Whether day 1 stays open in the free Log.** It is built that way (`lib/log.ts` `logList`): the first run tells everybody that in three months they can play day one back, and seven days alone would make that untrue. It is one recording more than free used to show. **Claude: yes.**
6. [Timothy] S. **The app's own new version, 1.0.1.** The merge touches the app's own files, so GitHub builds 1.0.1 by itself and sends it to TestFlight; nothing goes on sale. (GitHub had no Mac free for main's build on 31 December, so it never ran: start the iOS workflow again from its page.) It carries the new icon, launch screen and offline page, which no deploy can reach. Install it, look, and submit it the same day: Apple asks that a changed app says so in a new version (2.5.19). docs/native/ios.md, "The next one is 1.0.1"; docs/native/app-review.md, section 8.
7. [Timothy] M. **On an iPhone, where nobody has tried any of it:**
   - talk for ten seconds, press the cross, wait ten, Keep talking, talk ten more, Stop. What Demos heard after the wait must stand at its right second. If the phone leaves a hole in the file, every time after it is wrong;
   - one real purchase, and a Restore after it;
   - one real round of Hostile Q&A, from a side to the verdict;
   - one real weekly boss: the check now has to say which point each thing you said was about, and only answers we wrote ourselves have been through it;
   - with no signal: open Ethos once, turn on airplane mode, close it, open it, press Talk and record; then turn the signal on and see it land once;
   - delete a recording and swipe the app away at once; open it again and it should be gone;
   - the keyboard on your name: does the key stay in sight, and is the label clear of it?
   - the games' rooms: the door that turns, the sand, and Hostile's lamp going over to you. On an old phone too: the dark in that room is one big sheet that turns for 0.7 s, and it has only been seen on a computer;
   - what cannot be opened (a game that opens tomorrow): are its two soft taps one no, or two mistakes?
   - turn the record on Today, fast, on the phone's own speaker: is the scratch too loud, or too thin? Both dials are `SCRATCH` in `lib/sound.ts`;
   - Premium's crate, and a sleeve pressed;
   - the pages of 31 December, in Safari and in the app, where nobody has seen them move: Talk, Stop, the score and the way home should be one black panel that travels and never blinks, and Settings, Appearance should have him waving in one;
   - a reminder, ringing with the app closed;
   - the feel of a key: down under the finger, back up when it lifts. And the record: Talk, Not now, the last Continue home, and a swipe back from the recorder's left edge, where nothing should move;
   - record as a guest, then sign in to an account you already have, by password, by Google and by Apple: the recording should be in that account's Log. It has only met a stand-in for the sign-in server;
   - give an email in the app, open the letter in Mail, pick a password in Safari, press "Open the app", and sign in.
8. **The day it goes live.**
   - [Timothy] S. Paste the three emails and their subjects into Supabase and set their link to 3600 seconds (docs/email.md). Not before: they wear the new look. On the same screen, "Allow manual linking" has to be on, or Google and Apple cannot be added to a guest.
   - [Timothy] S. Swap the App Store's eight pictures (`marketing/store/render.mjs` draws both sizes) and paste the new App Review notes with 1.0.1 (docs/native/app-review.md).
   - [Claude] S. The date on the Privacy page (`updated` in `app/(marketing)/privacy/page.tsx`; `lib/web-analytics-pages.test.ts` holds it).

## Waiting on Timothy

**Now**
- [Timothy] M. **Before the next app version is submitted**: say which of these were done for 1.0.0, and do the rest. T9 (the email relay, and one mail to a Hide My Email address), Supabase's Allow manual linking, App Privacy's Purchase History (T17), the phone matrix (T19), the version page (T20), the firewall exemptions (T21), the second account (T25) and its ended plan by Restore (T26), the video if one is wanted (T27). In Vercel too: `APPLE_SANDBOX_ACCOUNTS` with the second account before T26, and `APPLE_SANDBOX_OPEN=1` from submission to approval. docs/native/app-review.md has the order.
- [Timothy] S. **Left from 1.0.0's approval** (19 Dec, #842): take `APPLE_SANDBOX_OPEN` out of Vercel and redeploy, and put the guest login's `daily_cap` back to 40 (docs/guest-login.md). If 1.0.1 goes in this week, leave both until it is approved, because its review needs them. The three plans' review screenshot is owed a new one from the sheet as it is drawn now.
- [Timothy] S. **Before checkout opens: the business behind the Terms** (#561, docs/compliance/lawsuit-prevention.md, "Only Timothy can do"). The trading name and ABN on the Terms and on Stripe's receipts; the state whose law governs; GST registration, or drop "GST included" from the Terms and Checkout; one free legal read of Terms and Privacy (a state Law Society referral or a university law clinic). And when the transcriber's replacement is picked, Privacy's processor list changes with it.
- [Timothy] S. **Money rule.** CLAUDE.md says "Money buys cosmetics only", but Premium sells more scored recordings, history, Presence and games (#73, #514). Proposed rewording: "Money never buys a number: no star, no day in a row, no higher score" (psych-20 call 2). The paywall already ends on this line (#521). **Claude: yes.** Then it's a one-line edit plus a DECISIONS line.
- [Timothy] S. **Pick the provider that replaces the transcriber and add its key.** The model named in `lib/transcribe.ts` is retired on 26 Feb (see Deadlines).
- [Timothy] S. **Spend ceilings.** The OpenAI and Anthropic monthly limits are set (Timothy, 14 Dec). Left: ask for the next Anthropic tier before launch (the first caps spend at $500 a month, about 290 daily users); add a free uptime check on `/`; turn Supabase's spend cap off once the 50% and 80% alerts are confirmed on both consoles.
- [Timothy] S. **Security, the one step left by hand** (#455, #456). Vercel Firewall: a rule for paths starting `/api/` except `/api/billing/webhook`: 120 requests per 60 s per IP, answer 429. Turn Bot Protection on in Log mode, and switch to Challenge only once the log shows the three reminder clocks and Stripe are not caught. Claude's Vercel connector cannot read the firewall, so confirm it in the dashboard.
- [Timothy] S. **The Apple double charge** you raised in November. The repo has no record of it; check it with Apple.
- [Timothy] S. **A share link on the 7, 14 and 30-day screens** (`components/StreakMoment.tsx`, psych-20 call 1). **Claude: not now.** The share card was cut on 12 Nov (#458, #461), and the median account has 4.5 recordings. Ask again once 20 people a week reach day 7.

**Next**
- [Timothy] S. **Supabase Auth settings.**
  - Raise the JWT expiry from 1 h to 1 day (speed fix 9). It takes about 970 ms off the day's first open, which is 2.6 s today. No code assumes a one-hour token (checked 18 Nov). Trade-off: a stolen token lives longer. **Claude: yes.**
  - Email sign-ups stop at about 30 an hour ("Too many tries in a row"). Raise the limit to about 500 an hour and send through Resend, Postmark or SES with SPF and DKIM.
- [Timothy] S. **One sitting with your iPhone**, on the account `/active` lets in, once the new look is on it:
  1. docs/reminders-ops.md step 6: Home Screen, record, the reminder, Allow, then Send with the app closed.
  2. Playback: is a recording still silent when you play it back (12 Nov, #458)? If so, Claude has Apple's phones record MP4 (`lib/speech-recorder.ts` records WebM Opus), once one recording proves its words still come back.
  3. Feel and hear it (#574 to #623; docs/haptics.md, docs/yay/plan.md 5.5). Say what is too much, too little or late.
     - [Timothy] In the app: are the stars loud enough on the speaker at normal media volume, with one star and with three (#575, #576)? Is a press strong enough, or too strong, now every call is medium or heavy (#589)? Is every step of the first run felt, from an answer to the first press of Record (#617)?
     - [Timothy] In the app: does each star land as one thing, seen, heard and felt? Is the boss's number a hit? Does what Demos heard come too slowly after three stars? Film it with a second phone, sound on, and send it: Claude sets `NATIVE_HAPTIC_OFFSET_MS` (default -5) so taps land within 20 ms of their sounds.
     - [Timothy] In the app: music keeps playing under a ding, and a recording still works after one; the silent switch mutes the sounds; each iOS Haptics play setting, and Accessibility, Touch, Vibration off, silences Ethos; a sound plays after a long wait for a score (the kit is held awake, #584); the stripe's sound sits on its pattern, and a day off earned is felt; each push in Hostile's verdict is felt; You's level and a new badge land with their sounds; Settings' Haptics switch plays one as it turns on.
     - [Timothy] A blind listen: does `ding` on a better line said remind you of another app? If yes, it moves to bell or a lower glass.
     - [Timothy] iPhone Safari: with the silent switch on nothing plays; music keeps playing under a ding; the longest sounds have their air on the first boss or mastered game of a visit; an answer ticks under the finger and still picks once; with no haptics in Safari the score still lands on sound and motion alone, and with less motion and sound off you can still count the stars.
     - [either] Android Chrome, if one is at hand: each pattern lands with its sound; a top moment cuts a lower one; a cheap phone feels the 20 ms pulses, and dragging along Premium's months is not too much; Continue on the stripe is felt as one tap.
     - [either] Bluetooth headphones: the stars still land on their frames (latency compensation is capped at 150 ms).
  4. Turn text size up two steps (#451) and open every tab and the recorder.
  5. Swipe between the tabs: does the page stay under the finger (#465, #466)? On Today it starts from the words over the record or the row under it, because a finger on the record turns it.
  6. Read the help for a blocked mic, from the Home Screen icon and in the app.
  7. Video is still off on every iPhone (#412, `videoOffered` in `lib/pose-client.ts`). Say if you want it: Claude opens it for you alone, and one recording with the camera on says whether the page survives.
  8. Check iPhone audio arrives at about 2,900 bytes a second (32 kbps). If it doesn't, uploads run 5 to 8 s slower.
- [Timothy] S. **Hostile Q&A and uploads use up the free 3 scored recordings a day** (#514; there is one meter, lib/metering.ts). Keep them shared, or give them their own allowance?
- [Timothy] S. **Premium's cost, before checkout opens.** A Premium user at the caps costs about $58 a month (a heavy one about $6) against about US$3.9 net at the A$6.99 floor (scale audit M5, call 5). Options: a daily cap on judged reads; a cheaper coach model (only after a parity run, because the Ethos number must not move); or a new price. Best decided once take_log gives the real cost per recording: it holds one row so far.

**Later**
- [Timothy] S. **Left from the Apple guidelines pass** (DECISIONS, the open queue): what the Premium key does on the web while checkout is off (#171; it asks for a code); Start over, right under Stop and with no undo (#407); quiet hours, which are said and cannot be set (`app/settings/notifications/page.tsx`); a word's sheet opening over Every number (#411, #427); the score's name (#18).
- [Timothy] S. **Add the unslop skill to .claude/skills?** (#454, open queue.)
- [Timothy] M. **Retention and backups** (scale audit DB-14, DB-16, BKP-1): a rule for idle accounts (the ones with no name on them are number 4 at the top); whether old audio is ever cut; an audio backup (about $2 a month per 100 GB). The database backup has no restore runbook.

## Next up

1. [either] L. **Swap the transcriber and write the parity script.** This is Claude's half of the 26 Feb deadline. Put the new provider behind `transcribe()` (lib/transcribe.ts) with the same output shape. Write a script that re-transcribes stored recordings and compares filler counts, word counts and pause placement against today's model. No such script exists in scripts/ yet.
2. [Claude] S. **In the app, an account made with an email ends in Safari.** Most new accounts are now a first recording that takes a name, and that link (`lib/auth.ts`, the one to `/auth/reset?first=1`) opens in the browser, says it is theirs, and goes on there. The sign-up link already says to open the app (`markFromApp`); this one does not (#718). Universal Links for `/auth/*` would end it.
3. [Claude] M. **What is left of the states work** (#848 to #851, docs/premium-states.md "Deferred"): undo for Start over; a free Hostile round given back when its verdict never comes; the server's limits said with a time ("at 4:12 pm", where `lib/rate-limit.ts` says "in about 2 hours"); a failure of its own for being signed out (`lib/client-data.ts`); the wait saying it is waiting, not "Still sending", while the AI services sheet is up (`components/rep/Reading.tsx`, #758).
4. [Claude] S. **The app, after 1.0.1 is approved.** Native push only if a reminder must read the server when it rings; our own StoreKit code in place of capgo if wanted (#626); `guestMade` back down (`lib/rate-limit.ts`); the reminder asked after a recording inside the app too (#688); /calibrate's 404 in the app (#676); revoke at deletion for an Apple account that kept no token, by asking Apple's sheet once more at Delete (#752).

## Roadmap

**Payments on** (build order step 4). [either] M
- Decided: the price ladder (#377 to #384, #197) and the sheet are built, and its tables are in production. Checkout stays off until `NEXT_PUBLIC_CHECKOUT_OPEN` is set (`components/premium/WebSheet.tsx`).
- Left: run scripts/stripe-setup.mjs with the test key; add `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and `STRIPE_PORTAL_CONFIGURATION` in Vercel; test with card 4242, then repeat with the live key; run check-app-money on a build with the flag set; set the flag and redeploy.
- Known manual step: a plan paid for an account deleted in the gap is refunded by hand.
- Blocked by: the business behind the Terms, and the Premium cost call.

**Native iPhone app** (#401, #570). [either] L
- Built and on the App Store (#570, #624, #842). `ios/` is generated on GitHub's Mac (#572, docs/native/ios.md).
- Left, on Timothy: the lines under Waiting on Timothy, Now.
- Blocked by: a link inside the app to the cheaper web price waits until 1 Mar 2027 (see Deadlines).
- [Claude] Add `swift test --package-path native/ios-tests` (Apple's reader over every haptic pattern, #597) to .github/workflows/ios.yml's Mac job. `setAllowHapticsAndSystemSoundsDuringRecording` stays false (#587).

**Marketing site** (build order step 5, after payments). [either] L
- Today: a landing (`app/welcome/Landing.tsx`), /about, /privacy and /terms (`app/(marketing)`). Nothing on the site links to the App Store.
- Left: write 5 symptom-first headlines and five-second test them on the persona (open queue; drafts in docs/growth/05-conversion-copy.md); lead with the interview next week or Friday's pitch (docs/plan-next.md §6); add Timothy's own line on About (#521).
- Real user numbers on About wait until a line has no rescoring from before 16 Nov mixed in (psych-20 build 4).

**Coming back after a miss** (closure.md, #282). [Claude] L
- Why it matters: 6 of 21 testers recorded on only 1 to 3 days.
- Tune `KEEP_FROM_S` (lib/kept-take.ts, 10 s) on our own data (#551).
- Row 18: rest mode. The run holds and paused days are drawn as paused.
- Row 15: the reminder hour gets an if-then cue ("after coffee").

**Reminders at home, the rest** (#529, docs/growth/notify-at-home.md §6 and §7). [Claude] M
- A ten-minute clock (`cron.schedule` every 10), so the push lands 20 minutes before the habit rather than on the hour.
- A `push_sends` log, one row a person a day: the per-person claim (a phone and an iPad get two pushes today), a recording within an hour of a push counting half, and one day in ten moved 20 minutes to learn.
- Measure: a recording within 60 minutes of the push, by day, before and after #529.

**A nudge before a run ends, and on boss day** (#479). [either] M
- Each needs its own claim column, copy and schedule (app/api/push/cron/route.ts), and must carry a number (#430).
- The narrowest version: for a run of 7 days or more where the reminder brought no recording, send one push between 21:00 and 21:30, never two days running, and only if no day off covers the gap (docs/growth/07-lifecycle.md L2).
- It breaks the one-push-a-day rule, so Timothy rules first; L2 tests it once 50 people hold a 7-day run.

**From the casino research** (docs/growth/casinos.md §8; #532, #533, #538). [Claude] M each
- From about week three, size the big sounds to what is rare for this person (a record in a skill, an all-time best, three stars if seldom), which reopens #505's fixed sound per event.
- After Run it back, the second score beside the first ("5 slips, then 2").
- Read /active's "Next day, by outcome" (#540) once enough people record: a class at 5 or more recordings shows a share.

**Weekly boss prep and scenarios** (docs/plan-next.md §8). [either] L
- A prep sheet per boss topic: a brief, the facts, the likely questions.
- Then scenarios with their own prompts and scoring, job interview first. Writing the content is most of the work.

**Scoring calibration** (docs/percentiles.md items 1 to 6). [either] M
- Items 1, 2, 4 and 5 change numbers already shipped and wait on no data: fillerScore gives the median speaker about 15/100, and the 130 to 160 pace zone covers only the 26th to 65th percentile (both lib/index-score.ts). Item 3 shipped as #490's plain pause words.
- Item 6 fits the norms to a few hundred Ethos recordings. Recheck the star thresholds, `VOICED_THRESHOLD` 0.18 (lib/envelope.ts) and every Presence constant (lib/presence.ts) on the same set; all are v1 guesses.
- Changes apply to new recordings only, with a one-time note like #491's (#422).

**Speed** (docs/speed/audit.md). [Claude] M
- Measure the new look first (scripts/measure-speed.mjs, on a production build): every number in the audit is from the old one.
- Fix 4: serve pages from the service worker with a version handshake (public/sw.js), about 0.4 s off each warm open. Fix 7: drop the CORS preflights (check Access-Control-Max-Age first). Fix 18's client split: about 25 KB gz, some risk to sign-in.
- Fixes 15, 16 and 20 once take_log holds a week of data.
- Hold Say it better's count between opens: Today's idle warm reads up to 200 transcripts every open (`TAKES_READ`, lib/say-store.ts, #507).

**On a computer, the rest** (#911). [Claude] M
- The rail, the dialogs and a bigger record are built. Left: the second column Duolingo has there (the days in a row and the lessons beside Today, a recording beside the Log), and the ground on the day's stripe, which stops at the edges of the column.
- Leave Demos out of the rail: he appears at moments, never as furniture.

## Deadlines

- **Fri 26 Feb 2027: OpenAI retires the transcription model Ethos uses.** [either] L
  - 65 days from 23 December. Every recording, Hostile answer and Say it better line goes through lib/transcribe.ts, which names it.
  - The replacement must return word timestamps and keep the ums (`DISFLUENCY_PROMPT`, lib/transcribe.ts); OpenAI's suggested successors return no word times (scale audit M1). Candidates: an open model of the same family, hosted, with word timestamps; or Deepgram or AssemblyAI with disfluencies on.
  - Switch only after the parity run passes; aim for early February. Safety net: a 400 that names the model becomes a 502, so the outbox keeps the recording (lib/whisper-fault.ts), but nothing scores.
- **Mon 1 Mar 2027: the Federal Court order takes effect in Australia, by this date at the latest** (#401). [either] S
  - A link inside the iOS app to the cheaper web price waits for this date. Apple is appealing, so check the outcome first. Outside the app it is allowed now.
- **Mon 15 Nov 2027: delete tester data.** [either] S
  - The consent promised deletion within 12 months of the test's end on 15 Nov 2026 (content/tester.ts). Version 3 phones keep sending to tester_events until the tester stops it in Settings (#405).
  - Follow docs/testers.md, "Keeping it 12 months, then deleting it", then check that tester_admin.testers and tester_events both count 0. Put it in the calendar.

## Polish backlog

**Left open by the new look**
- [Claude] S. The last two parts of `scripts/check-tester-collect.mjs` (7 and 8) still look for a tester's row on Today, which left before December's looks; a tester's days are behind Settings now. They want to start there.
- [Claude] S. On a computer two pages are still not on the same edges as the rest: the recorder of Say it better, and the one where a guest puts a name to their recording (#1021).
- [Claude] M. Every page fetches about 22 kB of styles that only the front door, the results, Say it better and Settings wear (#1019). The few rules that others share with them go to `app/globals.css` first, because the order they load in settles ties.
- [either] S. With VoiceOver on an iPhone and our server failing: "Trying again in 7" counts down inside something that is read aloud as it changes (`components/rep/Reading.tsx`), and may be said every second.
- Crowd noise can only be reached by typing `/rep?mods=crowd`, on Premium. The other three harder settings live in lessons, Speed rush and Q&A; none has a switch.
- Hostile Q&A never tells the server which side they took, so the Log cannot say "you were for it". [Timothy] One field: is it all right to keep? It does not send how loud they were either, so its groove is drawn from the pauses.
- `spend_coins` checks the price and the coins and not whether the thing is theirs already. The Shop reads that first (#974), and two phones in the same second would still pay twice. One line in the function, in a migration of its own.
- "Restarts" are counted more fairly on new recordings (#964), and the norm they are measured against still counts a word stumbled over twice as published research does. Fit it to our own recordings once there are a few hundred (docs/percentiles.md).
- "Like" in "I like it" is counted as a filler. The same kind of fix as #964 would do for it.
- From the last word of a recording to Today is three to six presses. A tap hurries each, and somebody in a rush will still feel it.
- A skill picked in Settings, Working on waits until the nine practices they have begun are done, so Today still names the old one. The page says so; it may still look as if the pick did not take.
- Three states have not been looked at (`docs/duo/audit/CHECKLIST.md`): recording with the camera on, its nudges, and what iOS itself puts up.
- [Timothy] About 100 pictures of the old Demos (38 MB, half in `public/`, half in `assets/`) are read by nothing. Say so and they go.

**Skills and lessons**
- Demos's free text can still say "restarts". Add a clause to the plain-words rule in lib/coach.ts (#502).

**Days in a row**
- /active ignores a day kept by two recordings (#518): lib/active.ts calls computeStreak without `keptDays`. You, Today and the badges count it.
- On the day after a miss, Today says nothing about the run that two recordings would keep (#518). The recorder and the results do (`repairCue` in lib/rewards.ts, lib/way-on.ts); until the second recording the count at the top reads 1.
- Decide: a 0-star recording earns 0 XP but still counts as a day (lib/streak.ts, #510). Either require star 1, as the repair rule does (#518), or keep it as is. Also line up the two word counts.

**Sound and haptics** (the YAY wave, #574 to #623)
- [Claude] S. If Timothy still calls it quiet after TestFlight: the stars and `three` go louder only by being shorter or less peaky (recipe notes, not gains), or by relaxing the climb gate (#576). Measure the loudest score against a typical recording's playback while there (plan section 4's rule, unmeasured).
- [Claude] M. Android's haptic timers ran up to 120 ms late behind the old results' own work. Measure it again on the new score, and cut what blocks it if it is still so.
- [Claude] S. Owed-once values are per phone, not per account (#588, lib/owed-once.ts): a second account on the same phone could hear a level or badge it earned before. Key them by account if it is ever reported.

**Counts, reminders, Say it better**
- Pick one pause count for the whole app. Since day one counts every pause before a sentence, "Most pauses yet" counts only the ones that landed (#523, lib/rewards.ts), and "Held the room" counts any held pause (lib/achievements.ts). The change has to respect #422 (nothing stored is rescored).
- The push names yesterday's carried cue (#520), but the app's own reminder uses the last recording's line (lib/native-reminders.ts), and the warm-up's "Last time" can disagree with both.
- In Say it better, one heard_at column both marks a phrase heard and decides whether a result says so (supabase/migrations/0036_say_better.sql). So a second swap in the same recording is never said (#509). Splitting the column is a product call.

**Contrast and docs**
- Re-measure colour contrast with axe on every tab, in both themes. It has been deferred since the September audit (H-5), and the palette has changed twice since.
- docs/vision.md still describes a terracotta tap, and says "Next milestone: build order step 1".
- About 30 docs still carry the banned words, among them docs/brand.md (its "no pure white" rule contradicts #289 too), docs/growth/00, 01, 03, 04 and 05, docs/mechanics.md, docs/onboarding-plan.md and design/organic-redesign/README.md. Fix each whenever you are in it.

## Ops and housekeeping

- [either] S. **Migration history.** 0017_rate_limit_refund and 0032_tester_stop_writes are in effect (read back on 23 Dec) but missing from production's history, because they were applied by hand. Mark them applied (`supabase migration repair --status applied ...`) so a `db push` never reruns them. Take a backup before any migration applied by hand. Also set `profiles.judged_rollover`'s default, and 0013's insert, from 1 to 3 (#514): it still reads 1.
- [Claude] M. **Then retire the fallbacks for migrations that are now applied:** refundRateLimit's by-hand half in lib/rate-limit.ts (0017); a 0-star recording stored as 1 in lib/db.ts (0035); all of `OPTIONAL_COLUMNS` there but `voice`; app/api/avatar/route.ts (503 until 0033); the 42703 "column missing" fallbacks in lib/client-data.ts, lib/carried-cue.ts and the substance reader beside them.
- [Timothy] S. **Vercel env names.** The connector could not list them on 28 Nov (403). Check the set by hand in Vercel against STATE.md's table. `.env.example` leaves out every `APPLE_` one, both `TESTER_` limits and three switches.
- [Claude] M. **Gates that fail on a busy machine.** Until these are fixed, run the gates one at a time. check-sheet-touch's bounce and glide: timestamp each frame and measure px per 16.7 ms. The catch checks in check-sheet-touch and check-swipe: waitForFunction until the motion runs, not a fixed 90 ms. Goal: every gate passes in parallel.
- [Claude] M. **Scale hardening** (all marked Later in docs/scale/audit.md): one done-today query per reminder tick (DB-4); XP and coin totals from a running total (DB-9); the spine reads only new rows (DB-10); a 503 on an Auth outage for /api/audio, /api/recordings and /api/account (FAIL-2); a weekly sweep for audio with no row (FAIL-1); the email-limit error points to Google sign-in (OPS-2); a one-day max-age on icons and pictures (STAT-2); JWTs verified locally with getClaims (DB-13).
- [either] S. **Security judgement calls, none done** (#456). `TESTER_CODE` falls back to a weak default and the route ignores the test's end (app/api/tester/route.ts). /workbench is public in a browser (the app's agent gets a 404, #676). script-src keeps 'unsafe-inline'. Sessions use the implicit flow. vitest 3's advisories wait on a major version (package.json). Drop the postcss override once Next ships a patched postcss.

## Watch

- **The Apple log lines.** `apple.revoke_no_token` and `apple.siwa_unconfigured` lines mean T8 is missing; `limit.guestlogin` lines while a build is in review mean the guest cap is being burned; `apple.sandbox_refused` lines are test purchases on unlisted accounts (expected from TestFlight testers, never from the second account); `apple.revoke_unknown` is a deletion whose account couldn't be read.
- **The guests' ceilings.** limit.guestall and limit.guestminutes log lines show the first day either fills. Raise them once a real day passes 100 guest recordings.
- **The first reminder that carries a cue** (#520). At the first tick after the 28 Nov ship, none of the 6 subscribers was due. Compare the sender's due count against sent, and check net._http_response for 30 s timeouts.
- **Transcription timings.** Watch whisper_ms p99 against the 50 s deadline, plus coach_error, in analyze.stages.
- **Capacity limits.** Anthropic's first tier runs out at about 290 daily users. When Supabase's cache hit ratio drops under 99% (about 3k to 5k daily users), move compute up a size. Lexicon lookups should use index scans since 0038.
- **Audio quality.** iPhone audio should arrive at about 2,900 bytes a second. Compare the cohort's fillers a minute before and after 18 Nov (docs/speed/whisper-parity.md).
- **Page speed.** Record Speed Insights p75 FCP, LCP and INP before and after the new look goes live, and before and after each speed fix.

## Decided against

- The banned register, anywhere (CLAUDE.md).
- Paying for progress: money never buys a star, a day in a row, a higher score, a day off or XP. A day off costs 14 earned coins (#377, #521, #859).
- A decoy third plan (#377).
- Per-day price framing such as "43c a day" (#521).
- Identity labels such as "Variety is yours now" (#521).
- A Demos with hunger or moods who gets sad when you skip (#521).
- A push with no number in it, such as "New week" (#430).
- Chests (#89).
- Scores hidden until tomorrow (closure.md §6; a test fails on it).
- The weekly XP league, until a pool has 15 or more active people a week (#173). When it comes, rank on base XP (docs/growth/00-READ-FIRST.md).
- The share card (#458, #461).
- Rescoring stored recordings when a rule changes (#422).
- Correcting anyone mid-recording (#91).
- Marking or counting Start over (#470).
- Turning the practice interview's scripted rejection into a scored or AI interview (#475).
- A road, a flame, or anything else a customer would know as Duolingo's (#854, #857).
- `MIC_FILLS_PAUSE` back on (lib/pause-quality.ts), until the trace can tell a swallowed um from a breath (#476).
- Moving "Held the room" to a new pause count, which would take the badge from people who earned it (#523).
- Removing guestall. Raise it, never remove it (#456).
- Supabase CAPTCHA before Turnstile is wired into sign-in, sign-up, reset and guest sessions; turned on early, it locks everyone out (#456).
- Moving REPAIR_FROM earlier. It would change runs, days off and badges overnight (#518).
- Tracing Duolingo's art, or feeding it to an image generator (#516).
