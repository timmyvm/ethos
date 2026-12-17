# Future

Ethos has been live on speakethos.com since 28 Nov 2026 (main 5fb7b47). The engine, the daily loop, and streaks and progress have shipped. The paywall is built, but checkout is switched off, so nobody can pay yet.

How to use this file: read it top to bottom. Sections and the lines inside them are in priority order. Each line names an owner ([Timothy], [Claude] or [either]) and a size (S, M or L). Delete a line when it ships, and log each decision in DECISIONS.md (the next free number is #832). The house rules are in CLAUDE.md and are not repeated here: push to main only when Timothy says "push", one batch at a time; work on the session branch; run the look loop on every UI task; read COPY-RULES.md before writing any string; keep the banned words out.

## Waiting on Timothy

**Now**
- [Timothy] M. **Before submitting 1.0.0**: T9 (the email relay), Supabase's Allow manual linking, App Privacy's Purchase History (T17), the phone matrix (T19), the version page (T20), the firewall exemptions (T21), the second account (T25), its ended plan by Restore (T26), the video (T27), Vercel Pro (T28). In Vercel too: `APPLE_SANDBOX_ACCOUNTS` with the second account before T26, and `APPLE_SANDBOX_OPEN=1` at submission (#749). docs/native/app-review.md has the order.
- [Timothy] S. **Before checkout opens: the business behind the Terms** (#561, docs/compliance/lawsuit-prevention.md, "Only Timothy can do"). The trading name and ABN on the Terms and on Stripe's receipts; the state whose law governs; GST registration, or drop "GST included" from the Terms and Checkout; one free legal read of Terms and Privacy (a state Law Society referral or a university law clinic). And when whisper-1's replacement is picked, Privacy's processor list changes with it.
- [Timothy] S. **Money rule.** CLAUDE.md:28 says "Money buys cosmetics only", but Premium sells more scored recordings, history, Presence and games (#73, #514). Proposed rewording: "Money never buys a number: no star, no streak day, no higher score" (psych-20 call 2). The paywall already ends on this line (#521). **Claude: yes.** Then it's a one-line edit plus a DECISIONS line.
- [Timothy] S. **Share link on the 7, 14 and 30-day streak screens** (psych-20 call 1). **Claude: not now.** The share card was cut on 12 Nov (#458, #461), and the median account has 4.5 recordings. Ask again once 20 people a week reach day 7.
- [Timothy] S. **Pick the provider that replaces whisper-1 and add its key.** It dies on 26 Feb (see Deadlines).
- [Timothy] S. **Spend ceilings.** The OpenAI and Anthropic monthly limits are set (Timothy, 14 Dec). Left: ask for the next Anthropic tier before launch (Start caps spend at $500 a month, about 290 daily users); add a free uptime check on `/`; turn Supabase's spend cap off once the 50% and 80% alerts are confirmed on both consoles.
- [Timothy] S. **Security steps done by hand**, owed since 11 Nov (STATE.md, #455, #456). Done on 14 Dec, checked live: the `brand` bucket's `src-bundle.json` and `src/` are gone; Vercel Authentication covers every URL but the custom domains (speakethos.com stays public); leaked password protection is on. Timothy confirmed the service-role key was rotated, and the 5 ownerless recordings from 11 Aug stay (#561). Left:
  - Vercel Firewall: add a rule for paths starting `/api/` except `/api/billing/webhook`: 120 requests per 60 s per IP, answer 429. Turn Bot Protection on in Log mode, and switch to Challenge only once the log shows the three reminder clocks and Stripe are not caught. Claude's Vercel connector cannot read the firewall, so confirm it in the dashboard.
- [Timothy] S. **The Apple double charge** raised this session. The repo has no record of it; check it with Apple.

**Next**
- [Timothy] M. **Paywall v2 and the 7-day trial: release 1.0.1** (#764, #767 to #810; docs/paywall-v2/plan.md section 6; the notes and checklist in docs/native/app-review.md section 8). Built and gated with the switch off, and on main since 17 Dec with both flags unset (#831: Timothy moved the merge before 1.0.0's submission). Claude runs each remaining step only on Timothy's go:
  1. 1.0.0 is approved **and released**: App Store Connect starts a new version only once the current one is Ready for Distribution, so 1.0.1 can't be made while 1.0.0 is Pending Developer Release (Apple's "Create a new version" help). Apply 0043 in production, then run `notify pgrst, 'reload schema';` so PostgREST's cache has the three columns before any code writes them. Read-only check in production: `select column_name, data_type, is_nullable, column_default from information_schema.columns where table_schema = 'public' and table_name = 'apple_subscriptions' and column_name in ('in_trial', 'trial_started_at', 'cancelled_in_trial_at') order by column_name;` returns three rows: `cancelled_in_trial_at` timestamp with time zone, YES, null; `in_trial` boolean, NO, false; `trial_started_at` timestamp with time zone, YES, null. scripts/check-apple-sql.mjs runs every migration against an in-memory PGlite and never reaches production: run it locally for the migration itself (35 ok), never as proof of production.
  2. Done 17 Dec, before step 1 (#831): main is the session branch with both flags unset, and v1's sheet stays byte-identical in every shell (the golden; what else reaches production unflagged is in #781). Until 0043 is applied, a verify takes the fallback and logs `apple.before_0043`. After step 1, reload the schema and redeploy; from then on the logs show no `apple.before_0043` line, and one would mean a process still took the fallback, so reload and redeploy again.
  3. Replace the agent with "EthosApp/1.0.1" in capacitor.config.ts:26 (`appendUserAgent`) and lib/native.ts:27 (`SHELL_AGENT`), never appended to "EthosApp/1.0" (`shellVersion` reads the first match). Update lib/ios-plist.test.ts:233 and lib/native.test.ts (`SHELL_AGENT` now reads 1.0.1 at :69; keep a literal "EthosApp/1.0" case beside it and in :85's loop), then npm test. Set the release value of `APP_VERSION` to 1.0.1 (.github/workflows/ios.yml:46) and build 1.0.1 from the Run workflow button. One approach for the agent: this fixed string for 1.0.1. The iPad plan's `EthosApp/${APP_VERSION}` (docs/ipad/plan.md 5.1) makes push builds say 0.6, which no v2 gate matches, so it lands with 1.1, after step 11 has set `all` and no v2 gate reads the version.
  4. Set `NEXT_PUBLIC_APP_PAYWALL_V2=new-shell` and deploy. TestFlight 1.0.1 shows v2's no-trial shelf.
  5. Submission day: set `APPLE_SANDBOX_OPEN=1` in Vercel production, check that `NEXT_PUBLIC_APP_TRIAL_COPY` is unset (only a rollback sets it; after one, unset it in this same deploy), and redeploy, so a reviewer's own account reaches the trial's "You're in". Safe before step 6: with no offer StoreKit reports none, and v2 shows v1's terms.
  6. Create the introductory offer by the API (one week, free, `startDate` today; plan 5.1) in every territory the subscription is sold in, one POST each, scripted, and log the ids (#780). R1 starts here. From here Terms' App Store section says the trial in every shell, 1.0.0's included: it reads the offer from StoreKit, not the switch (#793).
  7. Wait until TestFlight 1.0.1 on a Sandbox Apple Account shows the trial (up to an hour).
  8. Hard gate: an eligible sandbox account on the Australian storefront and one on the United States storefront each see the trial shelf, buy, and get the trial's "You're in" with a customer's dates, in the phone's time zone: the end 7 days after the purchase, and a cancel-by date 2 days before the end's date, or 3 for a purchase between midnight and 1 am (`lib/trial.ts` `cancelBy`: the latest day whose next midnight is at least 25 hours before the end; #787). Bought Wed 16 Dec at 10:00: ends Wed 23 Dec, cancel by Mon 21 Dec. Settings, Plan then says the same end and cancel-by date with the reminder row (until the sandbox renews it, a few minutes); the same account after Clear Purchase History (or a new one) gets it again; a used account gets v1's terms. The rollback build was gated before step 2 (`new-shell` with `NEXT_PUBLIC_APP_TRIAL_COPY=off`: every check-app-money leg passing, the count and date in STATE.md, Checks, "The App Store build (#624)", #803; run it again on the merged head if the code changed and expect that count). If it fails: remove `APPLE_SANDBOX_OPEN` and set `NEXT_PUBLIC_APP_TRIAL_COPY=off`, then deploy once, as step 10 does (#786); an hour after that deploy (same day), delete every offer; stop. A later try starts again at step 5: unset `NEXT_PUBLIC_APP_TRIAL_COPY` in the same deploy as `APPLE_SANDBOX_OPEN=1`, as step 10's resubmission does, then steps 6 to 9 with new offers.
  9. Replace the subscription's review screenshot with v2's trial sheet (1320 x 2868, as #761's was), fill What's New, and submit with the notes in app-review.md section 8 (its checklist has the rest: the guest login's cap at 200, `APPLE_SANDBOX_ACCOUNTS`).
  10. If 1.0.1 is rejected: remove `APPLE_SANDBOX_OPEN` and set `NEXT_PUBLIC_APP_TRIAL_COPY=off`, then deploy once, so both go live together; an hour after that deploy (same day), delete every offer; put back the v1 screenshot. On resubmission: unset `NEXT_PUBLIC_APP_TRIAL_COPY` in the same deploy as step 5's `APPLE_SANDBOX_OPEN=1` (safe for the same reason), then steps 6 to 9 with new offers. Rollback build gated: every check-app-money leg passing, the count in STATE.md, Checks, "The App Store build (#624)".
  11. On approval: remove `APPLE_SANDBOX_OPEN` and set `NEXT_PUBLIC_APP_PAYWALL_V2=all`, then deploy once (a server variable changes only with a deploy). The `all` build was gated: every check-app-money leg passing, the count and date in STATE.md, Checks, "The App Store build (#624)". The guest login's `daily_cap` back to 40.
- [Timothy] S. **Paywall v2's charge timeline: keep it or take it out** (#774). The rail on the trial shelf (Today, the cancel-by date, the day billing starts) is Claude's addition, not the plan's: the reference it was credited to is not in the repo. It now says no price. Without it the shelf is the plan's 3.1 exactly; Claude takes it out in one commit on your word. Both are drawn in docs/look/paywall-v2/integrated/.
- [Timothy] S. **Vercel plan.** Confirm the plan under Settings, Billing; the code still assumes Hobby (app/api/push/cron/route.ts:7). Move to Pro ($20 a month a seat) before submitting 1.0.0 (T28), so review day's logs are still there the next morning; checkout and about 300 daily users need it too. Hobby keeps logs for 1 h, pauses the app at 350 to 450 daily users, and forbids taking money.
- [Timothy] S. **Once 1.0.0 is approved**: remove `APPLE_SANDBOX_OPEN` from Vercel and redeploy (beside `daily_cap` back to 40). `APPLE_SANDBOX_OPEN` comes back at paywall v2 step 5 and goes again at step 8 if its gate fails, at step 10 or at step 11; `daily_cap` goes to 200 for 1.0.1's review (step 9) and back to 40 at step 11.
- [Timothy] S. **Supabase Auth settings.**
  - Raise the JWT expiry from 1 h to 1 day (speed fix 9). It takes about 970 ms off the day's first open, which is 2.6 s today. No code assumes a one-hour token (checked 18 Nov). Trade-off: a stolen token lives longer. **Claude: yes.**
  - Email sign-ups stop at about 30 an hour ("Too many tries in a row"). Raise the limit to about 500 an hour and send through Resend, Postmark or SES with SPF and DKIM.
- [Claude] S. **After approval (1.1).** Native push only if a reminder must read the server when it rings; our own StoreKit code in place of capgo if wanted (#626); Universal Links for `/auth/*`; `guestMade` back down once 1.1 is approved; the results screen's reminder ask inside the app (#688); a guest's in-app email upgrade landing in Safari with the open-the-app line (an open item from Sign in with Apple, #718); /calibrate's 404 in the app (left from P3, #676); revoke at deletion for an Apple account that kept no token (made before T8, or its code exchange lost), by asking Apple's sheet once more at Delete (#752); the scoring screen behind the AI sheet says it is waiting, not Sending (app/rep/page.tsx, #758).
- [Timothy] S. **One sitting with your iPhone**, on the account /active lets in:
  1. docs/reminders-ops.md step 6: Home Screen, record, Remind me, Allow, then Send a test with the app closed.
  2. Playback: is it still silent (12 Nov, #458)? If so, Claude switches Apple devices to MP4, once one take proves Whisper reads MP4 (lib/speech-recorder.ts:23 records WebM Opus).
  3. Feel and hear the YAY wave (#574 to #623; docs/yay/plan.md 5.5). It reaches TestFlight only once this branch is on main: until then the app plays main's quiet kit. Say what is too much, too little or late.
     - [Timothy] In the app (TestFlight): is the ladder loud enough now on the speaker at normal media volume (a 1-star take, then a 3-star glance with a lesson, #575, #576)? Are taps strong enough, or too strong, now every call is medium or heavy (#589)? Is every step of the introduction felt: Not now, each answer, Next, Skip, the pact's shakes rising and its promise, the first Record (#617)?
     - [Timothy] In the app: star 1 is felt right after Stop; the stamp, the ding and the tap feel like one hit; Demos's line at about 2.7 s on a 3-star glance with a coin is not slow; the boss's 4 px thump reads as a hit. Record the phone with a second phone's Voice Memos and send it: Claude sets `NATIVE_HAPTIC_OFFSET_MS` (default -5) so taps land within 20 ms of their sounds.
     - [Timothy] In the app: Spotify keeps playing under a ding, and a take still records after one; the silent switch mutes the kit; each iOS Haptics play setting, and Accessibility, Touch, Vibration off, silences Ethos; a sound plays after a long analysis (the kit is held awake, #584); the streak's flat steps read, its chime sits on its pattern, the freeze chip lands felt; Hostile's check stamps on the round's ding; the trait ring dings as it lifts; You's level counts up with its stamp and a new badge dings when scrolled to; Settings' Haptics switch demos itself.
     - [Timothy] A blind listen: does `ding` on a better line said remind you of another app? If yes, it moves to bell or a lower glass.
     - [Timothy] iPhone Safari: the silent switch on means nothing plays; music keeps playing under a ding; the huge tier's `air` is there on the first boss or mastered of a visit; answer rows tick under the finger and still pick once; with no haptics in Safari, the glance still lands on sound and motion alone, and with reduced motion and sound off you can still count the stars.
     - [either] Android Chrome, if one is at hand: each pattern lands with its sound; a top moment cuts a lower one; a cheap ERM phone feels the 20 ms pulses and a price stair drag's detents are not too much; Continue on the streak moment is felt as one tap.
     - [either] Bluetooth headphones: the stars still land on their frames (latency compensation is capped at 150 ms).
  4. Turn text size up two steps (#451). Is the gap over the first row deeper than at the default size? On a Dynamic Island phone, does the recording clock sit 4px under the card (`WAVE_H`)?
  5. Check the tab swipe no longer jumps under the finger (#465, #466).
  6. Read the Home Screen mic-help wording.
  7. Make one Voice + Video recording. If the page survives, Video comes back on iPhone (#412, `setVideoOff` in the recorder page).
  8. Check iPhone audio arrives at about 2,900 bytes a second (32 kbps). If it doesn't, uploads run 5 to 8 s slower.
- [Timothy] S. **Hostile Q&A and uploads use up the free 3 scored recordings a day** (#514; there is one meter, lib/metering.ts). Keep them shared, or give them their own allowance?
- [Timothy] S. **Premium's cost, before checkout opens.** A Premium user at the caps costs about $58 a month (a heavy one about $6) against about US$3.9 net at the A$6.99 floor (scale audit M5, call 5). Options: a daily cap on judged reads; a cheaper coach model (only after a parity run, because the Index must not move); or a new price. Best decided once take_log gives the real cost per recording.
- [Timothy] S. **Guest budget.** guestall allows 60 an hour and 300 a day (lib/rate-limit.ts:59), and 20 to 25 new guests in an hour fill it. Pick a daily guest spend, and Claude sizes guestall to match.

**Later**
- [Timothy] S. **Two taste calls, drawn and waiting** (#454, docs/look/unslop/options-not-taken.png): Today's title reading "Today", and cards with no outline. Both reverse #393 or restyle every card. Also: add the unslop skill to .claude/skills (open queue)?
- [Timothy] S. **Left from the HIG pass** (DECISIONS open queue): an account before the first recording (#410); the paywall's tap while checkout is off (#171); "Start over" 16px from Stop (#407); a confirm step on a Shop buy; Quiet hours is a row that cannot be set (app/settings/notifications/page.tsx:266); a waiting mark inside buttons; AI labels on the judged dimensions (#293); the word sheet over "Every number" (#411, #427); the results' back label (#427); "Done" against a close mark (D15); the score's name (#18).
- [Timothy] M. **Retention and backups** (scale audit DB-14, DB-16, BKP-1): a rule for idle guest accounts (for example, 30 days); whether old audio is ever cut; an audio backup (about $2 a month per 100 GB). The database backup has no restore runbook.

## Next up

1. [either] L. **Swap Whisper and write the parity script.** This is Claude's half of the 26 Feb deadline. Put the new provider behind `transcribe()` (lib/transcribe.ts) with the same output shape. Write a script that re-transcribes stored recordings and compares filler counts, word counts and pause placement against whisper-1. No such script exists in scripts/ yet.

## Roadmap

**Payments on** (build order step 4). [either] M
- Decided: the price ladder (#377 to #384, #197) and the paywall sheet are built. Checkout stays off until `NEXT_PUBLIC_CHECKOUT_OPEN` is set (components/Paywall.tsx:73).
- Left: apply migrations 0012 and 0013; run scripts/stripe-setup.mjs with the test key; add `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and `STRIPE_PORTAL_CONFIGURATION` in Vercel; test with card 4242, then repeat with the live key; set the flag and redeploy; check the AU price in the store on a device (#197).
- Known manual step: a plan paid for an account deleted in the gap is refunded by hand.
- Blocked by: Vercel Pro and the Premium cost call. (The Terms line shipped as #543.)

**Native iPhone app** (#401, #570). [either] L
- Built (#570, #624): the Capacitor shell around the live site, Google sign-in through the system sheet, the icon, launch screen and offline page; and, in the App Store approval build, Sign in with Apple, the App Store subscription with Restore, the AI consent, local-notification reminders, portrait, no link previews, and the review kit. `ios/` is generated on GitHub's Mac (#572, docs/native/ios.md).
- Left, on Timothy: T8, T9, T11, T14 and T17 to T28 (T12, T13 and T16 done 15 Dec, #761) (Before submitting 1.0.0, above; docs/native/app-review.md has the order).
- Blocked by: a link inside the app to the cheaper web price waits until 1 Mar 2027 (see Deadlines).
- Haptics in the shell (#571, #589 to #599): the Ethos plugin plays the 23 AHAP patterns on the engine's clock, the old primitives where it cannot. `setAllowHapticsAndSystemSoundsDuringRecording` stays false (#587): the take's start is felt on Record's press before the mic opens and its stop after it closes. Left: [Claude] add `swift test --package-path native/ios-tests` (Apple's reader over every pattern, #597) to .github/workflows/ios.yml's Mac job, now that the App Store wave's rewrite of that file has landed (#624); the first push touching native/ proves the plugin compiles, since nothing here ran Xcode.

**Marketing site** (build order step 5, after payments). [either] L
- Today: /about, /privacy and /terms live in app/(marketing) (#283). There is no App Store page.
- Left: write 5 symptom-first headlines and five-second test them on the persona (open queue; drafts in docs/growth/05-conversion-copy.md); lead with the interview next week or Friday's pitch (docs/plan-next.md §6); add Timothy's own line on About (#521).
- Real user numbers on About wait until a line has no rescoring from before 16 Nov mixed in (psych-20 build 4). For the design, use the design-taste-frontend skill (DESIGN.md).

**From the casino research** (docs/growth/casinos.md §8; Your line #532, Close finish and Run it back #533). [Claude] M each
- Firsts and the plateau line shipped as #538. Left: from about week three, size the big sounds to what is rare for this person (a trait record, an all-time best, three stars if seldom), which reopens #505's fixed sound per event.
- Close finish and Run it back shipped as #533. Left from the spec: the second glance's "Take 1: 5 slips. Take 2: 2 slips." row, and each slip as its own chip.
- Outcome logging shipped as #540 (/active, "Next day, by outcome"). Read it weekly once testers have a few weeks of takes; a class at 5 or more takes shows a share.

**Coming back after a miss** (closure.md, #282). [Claude] L
- Why it matters: 6 of 21 testers recorded on only 1 to 3 days.
- Row 11 shipped as #535 (3 coins for coming back). Apply migration 0039 before it reaches main.
- Row 10 shipped as #551 (a take left past 30 s is kept, and scored from a row on Today until midnight). Tune `KEEP_FROM_S` on our own data.
- Row 18: rest mode. The streak holds and paused days are drawn as paused.
- Row 15: the reminder hour gets an if-then cue ("after coffee").

**Streak-at-risk and boss nudges** (#479). [either] M
- Each nudge needs its own claim column, copy and schedule (app/settings/notifications/page.tsx:47), and must carry a number (#430).
- The narrowest version: for a streak of 7 or more where the reminder brought no recording, send one push between 21:00 and 21:30, never two days running, and only if no freeze bridges the gap (docs/growth/07-lifecycle.md L2).
- It breaks the one-push-a-day rule, so Timothy rules first; L2 tests it once 50 people hold a 7-day streak.

**Weekly boss prep and scenarios** (docs/plan-next.md §8). [either] L
- A prep sheet per boss topic: a brief, the facts, the likely questions.
- Then scenarios with their own prompts and scoring, job interview first. Writing the content is most of the work.

**Scoring calibration** (docs/percentiles.md items 1 to 6). [either] M
- Items 1, 2, 4 and 5 change numbers already shipped and wait on no data: fillerScore gives the median speaker about 15/100 (lib/index-score.ts:93); the 130 to 160 pace zone (:155) covers only the 26th to 65th percentile. Item 3 shipped as #490's plain pause words.
- Item 6 fits the norms to a few hundred Ethos recordings. Recheck the star thresholds, `VOICED_THRESHOLD` 0.18 (lib/envelope.ts:54) and every Presence constant (lib/presence.ts:116) on the same set; all are v1 guesses.
- Changes apply to new recordings only, with a one-time note like #491's (#422).

**Speed** (docs/speed/audit.md). [Claude] M
- Fix 4: serve pages from the service worker with a version handshake (public/sw.js:238), about 0.4 s off each warm open. Fix 7: drop the CORS preflights (check Access-Control-Max-Age first). Fix 19: generateStaticParams for the practice, lesson and unit pages, 0.4 to 0.9 s each. Fix 18's client split: about 25 KB gz, some risk to sign-in.
- Fixes 15, 16 and 20 once take_log holds a week of data. Measure each fix with scripts/measure-speed.mjs.
- Hold Say it better's count between opens: Today's idle warm reads up to 200 transcripts every open (`TAKES_READ`, lib/say-store.ts:253, #507).

**Desktop shell** (STATE.md:177). [Claude] M
- Desktop is a 430px column today. Plan: the same stage, constrained, with a side rail for the streak and the day trail, plus a home for the command menu's hint (#438).
- Leave Demos out of the rail: he appears at moments, never as furniture.

## Deadlines

- **Wed 16 Dec to Tue 22 Dec: the App Store submission** (#624, docs/native/app-review.md). [either] S
  - Wed 16 Dec 18:00, D2: reminders ringing on TestFlight or the app's reminder hidden (P5's fallback, #629, #754).
  - Wed 16 Dec 22:00, D1: Sign in with Apple signing in on TestFlight or fallback A (#714).
  - Fri 18 Dec 12:00, D3: Paid Apps Active and one sandbox purchase verified by the server, or fallback B (#695).
  - Tue 22 Dec 09:00: the last safe submission or resubmission.
- **Fri 26 Feb 2027: OpenAI retires whisper-1.** [either] L
  - 88 days from today. Every recording, Hostile answer and Say it better line goes through lib/transcribe.ts:87.
  - The replacement must return word timestamps and keep the ums (`DISFLUENCY_PROMPT`, lib/transcribe.ts:32); OpenAI's suggested successors return no word times (scale audit M1). Candidates: a hosted whisper-large-v3 with word timestamps, or Deepgram or AssemblyAI with disfluencies on.
  - Switch only after the parity run passes; aim for early February. Safety net: a 400 that names the model becomes a 502, so the outbox keeps the take (lib/whisper-fault.ts), but nothing scores.
- **Mon 1 Mar 2027: the Federal Court order takes effect in Australia, by this date at the latest** (#401). [either] S
  - A link inside the iOS app to the cheaper web price waits for this date. Apple is appealing, so check the outcome first. Outside the app it is allowed now.
- **Mon 15 Nov 2027: delete tester data.** [either] S
  - The consent promised deletion within 12 months of the test's end on 15 Nov 2026 (COPY-RULES.md:99). Version 3 phones keep sending to tester_events until the tester stops it in Settings (#405).
  - Follow docs/testers.md:254-270, then check that tester_admin.testers and tester_events both count 0. Put it in the calendar.

**Reminders at home, the rest** (#529, docs/growth/notify-at-home.md §6 and §7). [Claude] M
- A ten-minute clock (`cron.schedule` every 10), so the push lands 20 minutes before the habit rather than on the hour.
- A `push_sends` log, one row a person a day: the per-person claim (a phone and an iPad get two pushes today), a recording within an hour of a push counting half, and one day in ten moved 20 minutes to learn.
- Measure: a recording within 60 minutes of the push, by day, before and after #529.

## Polish backlog

**Since day one and the save wall** (#526)
- The "/1000" is centred by a hard-coded 40px pad (app/globals.css:9017-9024), but it grows with text size (#451). Use a 1fr auto 1fr grid instead.
- The verdict test compares against a typed "—" (components/ComparisonCard.tsx:237). Use `DASH` (lib/since-day-one.ts:51) or `r.to === null`.
- A capped save wall's two-row board reads sparse at 430x932.
- Run the anti-slop static check on it; it never ran.

**Today**
- On viewports 360 to 373 wide and under about 600 tall, Another topic can sit under the tab bar (#513).
- Add a day-zero skeleton (#355).

**Recorder and games**
- The one failing gate: with text two steps up at 320x692, the Q&A game's Record sits 20px below the screen (scripts/check-text-size.mjs:302). It fails the same way on 5f6a61b. Give the idle screen its own spacing step, as e9116bf and f82757f did at 320x568.
- At 320x568, the Hostile Q&A and Weekly boss rows sit below the fold. On an SE with larger text, the topic is about 33pt (#513).
- Use IconSwap for Record/Stop and for RoundCard's key (STATE.md:130).
- Where the Voice/Video switch shows (never on an iPhone), a five-line topic at 320x568 still pushes the scored-recordings line under the first screen (#522, left open).

**Practice and lessons**
- The trait page's "Sentence restarts, up 26." and "Fillers, up 26." read as more of the bad thing (app/practice/[trait]/page.tsx:380, #502).
- Demos's free text can still say "restarts". Add a clause to the plain-words rule in lib/coach.ts (#502).
- Add the matched push from a Lessons row's art into its lesson's stage. STATE calls it the detail with the most feel left in it.
- Open the trait page and the unit intro from the held log, as the lesson page does (`heldReps`, app/lessons/[id]/page.tsx:59; STATE.md:186).

**Streak**
- Badges and /active ignore a day kept by two recordings (#518): lib/achievements.ts:60 and lib/active.ts:138 call computeStreak without kept days. Decide whether badges count bridged days, then pass the kept days in, with tests.
- On a repair day, Today's chip shows a lit 1 until the second recording turns it to 6, and Today says nothing about the repair (#518).
- Decide: a 0-star recording earns 0 XP but still lights the streak (lib/streak.ts:53, #510). Either require star 1, as the repair rule does (#518), or keep it as is. Also line up the two word counts.

**Sound and haptics** (the YAY wave, #574 to #623)
- [Claude] S. If Timothy still calls it quiet after TestFlight: the stars and `three` go louder only by being shorter or less peaky (recipe notes, not gains), or by relaxing the climb gate (#576). Measure the loudest glance against a typical take's playback while there (plan section 4's rule, unmeasured).
- [Claude] M. Android's haptic timers run late by the glance's own long tasks: the rewards read 530 to 640 ms in runs 50 to 120 ms, and a line crossing inside it (S2's at 543) was felt up to 140 ms late. Cut that read's main-thread work.
- [Claude] M. "Unit done" (#609) needs a unit model for content/lessons.ts; the glance's `unit` flag waits for it.
- [Claude] S. The kit's weight: the YAY code adds 3 to 14 kB to a route's first load (the recorder 410 to 424 kB, the say test +13, You +11), from lib/sound.ts, lib/sound-recipes.ts and lib/haptics.ts roughly doubling. Load the AHAP scores and the recipes of the rare tiers on first use if Speed asks for it.
- [Claude] S. Owed-once values are per phone, not per account (#588): a second account on the same phone could hear a level or badge it earned before. Key them by account if it is ever reported.
- [Claude] S. Stale gates against today's walk: check-onboarding stops at "When do you want your minute?", check-room still expects the hour question, check-corners seeds the plan's step 6 though the plan's Next opens the pact first (#552). Bring them to the walk as it is.

**Counts, reminders, Say it better**
- Pick one pause count for the whole app. Today, Since day one counts every pause before a sentence, "Most pauses yet" counts only the ones that landed (#523), and "Held the room" counts any held pause (lib/achievements.ts:130). The change has to respect #422 (nothing stored is rescored).
- The push names yesterday's carried cue (#520), but the phone's own reminder tiers use the last recording's line (lib/reminders.ts:24), and the warm-up's "Last time" can disagree with both.
- In Say it better, one heard_at column both marks a phrase heard and decides its proof token (supabase/migrations/0036_say_better.sql:43). So a second swap in the same recording never gets its token (#509). Splitting the column is a product call. At 320x568 the token hides the struck phrase (#509).
- The first recording's glance no longer says the saved cue; the reminder ask already hid it on most first recordings (#519, left open).

**Contrast and docs**
- Re-measure colour contrast with axe on every tab, in both themes. It has been deferred since the September audit (H-5), and the palette changed in #289.
- Fix the stale lines:
  - STATE.md:92 calls the hourly clock "owed", but :174 says it is live.
  - STATE.md:182 offers a footer shelf on /boss, which already has one (app/boss/page.tsx:424).
  - DESIGN.md:23 says a stat's mark is "a 3D object" (flat since #516) and names "the two Premium surfaces" (STATE.md:13 names three).
  - DESIGN.md:30 says the bubble is 20 in the introduction; it is 19.
  - COPY-RULES.md:150-151 says the tap is terracotta; it has been ink since #459.
  - COPY-RULES.md:26 and lib/title.test.ts use "Keep all of them" as the example title, which #521 left open.
  - docs/vision.md:120 (a terracotta tap) and :123 ("Next milestone: build order step 1").
  - The SAMPLE_PAUSES comment in app/(marketing)/about/page.tsx:30 claims a "sample" label the pause bar does not carry, and still says "landed" and "searching" (#521).
- About 30 docs still carry the banned words: docs/brand.md (4, and its "no pure white" rule contradicts #289), docs/growth/05-conversion-copy.md (4), growth 00, 01, 03 and 04, docs/mechanics.md:172, docs/onboarding-plan.md, design/organic-redesign/README.md. Fix each whenever you are in it.

## Ops and housekeeping

- [either] S. **Migration history.** 0017_rate_limit_refund and 0032_tester_stop_writes are in effect but missing from production's history, because they were applied by hand; 0032's header says 0019 to 0031 went in the same way. Mark them applied (`supabase migration repair --status applied ...`) so a `db push` never reruns them. Confirm 0033_avatars and 0035_star_zero are live (STATE.md:104, :108). Take a backup before any migration applied by hand. Also set `profiles.judged_rollover`'s default, and 0013's insert, from 1 to 3 (#514).
- [Claude] M. **Then retire the fallbacks for migrations that are now applied:** lib/rate-limit.ts:173-199 and its test at :59-63 (0017); lib/db.ts:471-477 (0035, stores a 0-star recording as 1); lib/db.ts:277 `OPTIONAL_COLUMNS`; app/api/avatar/route.ts:16 (503 until 0033); the 42703 "column missing" fallbacks in lib/client-data.ts, lib/carried-cue.ts and the substance reader beside them.
- [Timothy] S. **Vercel env names.** The connector could not list them on 28 Nov (403). Check the set by hand in Vercel.
- [Claude] M. **Flaky gates.** Until these are fixed, run the gates one at a time (STATE.md:205). check-sheet-touch bounce (:1110) and glide (:599): timestamp each frame and measure px per 16.7 ms. The catch checks in check-sheet-touch (:624) and check-swipe (:358): waitForFunction until the motion runs, not a fixed 90 ms. Goal: all 41 gates pass in parallel.
- [Claude] S. **Workbench pages.** Delete home-cards (with components/home/HomeCards.tsx), traits (with components/TraitCard.tsx), home-dial, home-b and ladder-a, plus ladder-a's line in lib/paywall-head.test.ts:102 and the two shots at scripts/look-shift.mjs:101-102. Keep icons, sound, room and ladder-b.
- [Claude] S. **Dead exports.** Nothing imports components/ui/EmptyState.tsx, `PriceDropOnLoad`, eight icons in components/Icon.tsx (`IconSpark` to `IconXp`), `saveAvatar`, `clearLadderCache`, `heldCoins`, `totalEarned`, `poseAvailable`, `armedHereChecked`, `soundOut`, `resetTapTick`, `isTaken`, `ROUND_REVEAL_MS`, `FLAT_GRID` or StatIcon's `large` prop. About a dozen more are used only by tests; check each before deleting. Run tsc and vitest after.
- [Claude] S. **Stale comments.** lib/streak.ts:145-150 still says a push "moves" REPAIR_FROM; say the date is fixed at 2026-11-28. components/Splash.tsx:19 says a 900ms floor; it is 600 since #508 (lib/splash-timing.ts:11).
- [Claude] M. **Scale hardening** (all marked Later in docs/scale/audit.md): one done-today query per reminder tick (DB-4); XP and coin totals from a running total (DB-9); the spine reads only new rows (DB-10); a 503 on an Auth outage for /api/audio, /api/recordings and /api/account (FAIL-2); a weekly sweep for audio with no row (FAIL-1); the email-limit error points to Google sign-in (OPS-2); a one-day max-age on icons, clips and art (STAT-2); JWTs verified locally with getClaims (DB-13).
- [either] S. **Security judgement calls, none done** (#456). `TESTER_CODE` falls back to "1234" and the route ignores the test's end (app/api/tester/route.ts:138). /workbench is public in a browser (the app's agent gets a 404, #676). script-src keeps 'unsafe-inline'. Sessions use the implicit flow. vitest 3's advisories wait on vitest 5 (package.json:37). Drop the postcss override once Next ships a patched postcss.

## Watch

- **After 1.0 ships: the Apple log lines.** `apple.revoke_no_token` and `apple.siwa_unconfigured` lines mean T8 is still missing; `limit.guestlogin` lines while a build is in review mean the guest cap is being burned; `apple.sandbox_refused` lines are test purchases on unlisted accounts (expected from TestFlight testers, never from the second account); `apple.revoke_unknown` is a deletion whose account couldn't be read.
- **Wed 2 Dec: the first real streak repair.** Run look-streak.mjs repair and repair-unread, and look-glance.mjs repair (STATE.md, Checks). REPAIR_FROM is 2026-11-28 (lib/streak.ts:151).
- **The first reminder that carries a cue** (#520). At the first tick after the 28 Nov ship, none of the 6 subscribers was due. Compare the sender's due count against sent, and check net._http_response for 30 s timeouts.
- **Near the 64px limit at 430x932.** save-noindex is 63px inside its stage, and a dead-flat Since day one line is 60px (scripts/check-gaps.mjs). A copy change can tip either one over.
- **guestall.** limit.guestall log lines show the first day it fills. Raise it once a real day passes 100 guest recordings.
- **Whisper timings.** Watch whisper_ms p99 against the 50 s deadline, plus coach_error, in analyze.stages.
- **Capacity limits.** Anthropic's Start tier runs out at about 290 daily users; Vercel Hobby pauses the app at 350 to 450. When Supabase's cache hit ratio drops under 99% (about 3k to 5k daily users), move compute up a size. Lexicon lookups should use index scans since 0038.
- **Audio quality.** iPhone audio should arrive at about 2,900 bytes a second. Compare the cohort's fillers a minute before and after 18 Nov (docs/speed/whisper-parity.md).
- **Page speed.** Record Speed Insights p75 FCP, LCP and INP before and after each speed fix.

## Decided against

- The banned register, anywhere (CLAUDE.md).
- Paying for progress: money never buys a star, a streak day, a higher score, a freeze or XP. A freeze costs 14 earned coins (#377, #521).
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
- Turning the room's scripted rejection into a scored or AI interview (#475).
- `MIC_FILLS_PAUSE` back on (lib/pause-quality.ts:149), until the trace can tell a swallowed um from a breath (#476).
- Moving "Held the room" to a new pause count, which would take the badge from people who earned it (#523).
- Since day one: designs B or C as wholes, a stage fallback, C's "— → 662" row, a sparkline on the save wall, C's two-column board and day-1 underline, B's line-end labels, Demos on that stage (#526).
- Removing guestall. Raise it, never remove it (#456).
- Supabase CAPTCHA before Turnstile is wired into sign-in, sign-up, reset and guest sessions; turned on early, it locks everyone out (#456).
- Moving REPAIR_FROM earlier. It would change streaks, freezes and badges overnight (#518).
- Tracing Duolingo assets, or feeding them to Higgsfield (this session's rule for the flat style, #516).
