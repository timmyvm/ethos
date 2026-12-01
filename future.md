# Future

Ethos has been live on speakethos.com since 28 Nov 2026 (main 5fb7b47). The engine, the daily loop, and streaks and progress have shipped. The paywall is built, but checkout is switched off, so nobody can pay yet.

How to use this file: read it top to bottom. Sections and the lines inside them are in priority order. Each line names an owner ([Timothy], [Claude] or [either]) and a size (S, M or L). Delete a line when it ships, and log each decision in DECISIONS.md (the next free number is #533). The house rules are in CLAUDE.md and are not repeated here: push to main only when Timothy says "push", one batch at a time; work on the session branch; run the look loop on every UI task; read COPY-RULES.md before writing any string; keep the banned words out.

## Waiting on Timothy

**Now**
- [Timothy] S. **Money rule.** CLAUDE.md:28 says "Money buys cosmetics only", but Premium sells more scored recordings, history, Presence and games (#73, #514). Proposed rewording: "Money never buys a number: no star, no streak day, no higher score" (psych-20 call 2). The paywall already ends on this line (#521). **Claude: yes.** Then it's a one-line edit plus a DECISIONS line.
- [Timothy] S. **Share link on the 7, 14 and 30-day streak screens** (psych-20 call 1). **Claude: not now.** The share card was cut on 12 Nov (#458, #461), and the median account has 4.5 recordings. Ask again once 20 people a week reach day 7.
- [Timothy] S. **Pick the provider that replaces whisper-1 and add its key.** It dies on 26 Feb (see Deadlines).
- [Timothy] S. **Spend ceilings** (about 15 min; scale audit M2, OPS-3, PLAN-1). On OpenAI and Anthropic, set a monthly hard limit, alerts at 50% and 80%, and auto-reload; an OpenAI balance at zero stops all scoring. Ask for the next Anthropic tier before launch (Start caps spend at $500 a month, about 290 daily users). Add a free uptime check on `/`. Turn Supabase's spend cap off only once those alerts exist.
- [Timothy] S. **Security steps done by hand**, owed since 11 Nov (STATE.md:178, #455, #456), in order:
  1. Supabase Storage, `brand` bucket: delete `src-bundle.json` and `src/`. They hold the 10 Aug source tree, coach prompt included, and the CDN still served them on 11 Nov.
  2. Vercel Firewall: add a rule for paths starting `/api/` except `/api/billing/webhook`: 120 requests per 60 s per IP, answer 429. Turn Bot Protection on in Log mode, and switch to Challenge only once the log shows the three reminder clocks and Stripe are not caught.
  3. Vercel Deployment Protection: turn Vercel Authentication on for previews, which are public today.
  4. Supabase Auth: turn leaked password protection on. Keep CAPTCHA off (see Decided against).
  5. Approve deleting the 5 recordings from 11 Aug that have no owner (user id is null; their audio is still stored).
  6. Confirm the service-role key was rotated after it passed through the 10 Aug chat (docs/launch/secrets-audit.md, finding a). Then fix docs/archive/BUILT.md:236.
- [Timothy] S. **The Apple double charge** raised this session. The repo has no record of it; check it with Apple.

**Next**
- [Timothy] S. **Vercel plan.** Confirm the plan under Settings, Billing; the code still assumes Hobby (app/api/push/cron/route.ts:7). Move to Pro ($20 a month a seat) before checkout opens or before about 300 daily users. Hobby keeps logs for 1 h, pauses the app at 350 to 450 daily users, and forbids taking money.
- [Timothy] S. **Supabase Auth settings.**
  - Raise the JWT expiry from 1 h to 1 day (speed fix 9). It takes about 970 ms off the day's first open, which is 2.6 s today. No code assumes a one-hour token (checked 18 Nov). Trade-off: a stolen token lives longer. **Claude: yes.**
  - Email sign-ups stop at about 30 an hour ("Too many tries in a row"). Raise the limit to about 500 an hour and send through Resend, Postmark or SES with SPF and DKIM.
- [Timothy] M. **Apple Developer account.** It blocks the native iPhone app (see Roadmap). Also answer: Swift rewrite or Capacitor wrap.
- [Timothy] S. **One sitting with your iPhone**, on the account /active lets in:
  1. docs/reminders-ops.md step 6: Home Screen, record, Remind me, Allow, then Send a test with the app closed.
  2. Playback: is it still silent (12 Nov, #458)? If so, Claude switches Apple devices to MP4, once one take proves Whisper reads MP4 (lib/speech-recorder.ts:23 records WebM Opus).
  3. Feel the tap tick (#449). Then decide whether a walk's Next and the results' way on should tick too.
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

1. [Timothy] M. **Commission Demos's Rive rig.** The brief is `docs/demos-rive.md` (layers, animations, the state machine's inputs, a vector .riv under 150 KB); send it to Eugene with `assets/elephant/`. When the file lands, [Claude] wires it with `@rive-app/react-canvas` in place of DemosArt and DemosHears, the stills kept for reduced motion and lite graphics. Until then he blinks, talks and lifts his ears in code (#531).
2. [either] L. **Swap Whisper and write the parity script.** This is Claude's half of the 26 Feb deadline. Put the new provider behind `transcribe()` (lib/transcribe.ts) with the same output shape. Write a script that re-transcribes stored recordings and compares filler counts, word counts and pause placement against whisper-1. No such script exists in scripts/ yet.
3. [Claude] M. **Add a take_log table.** analyze.stages (Whisper ms, coach ms, attempts, tokens, outcome) only lives in Vercel logs, which keep 1 h on Hobby. Store one row per recording with nothing personal in it, and show a daily sum on /active (scale audit M9). This unblocks speed fixes 15, 16 and 20, a real cost per recording (today's $0.074 per daily user is ±50%), and the Premium cost call.
4. [Claude] S. **Fix Hostile's "Your take, measured" card.** It still says "WPM" (app/hostile/page.tsx:926). It also shows "Held pauses ≥0.8s" in sage (:937), counting mid-sentence pauses too, which is the fault #495 fixed on the Log. Switch to `WORDS_A_MINUTE`, and to `pausesBetween` under `PAUSES_PER_RECORDING`'s words (lib/metric-labels.ts). No camera reaches the verdict screen yet, so build one first.
5. [Claude] S. **Stop blaming Demos for a capped recording.** When a free account reopens its 4th recording of a day, the screen says "Demos didn't judge this one" (components/RepResult.tsx:54). That is wrong: the day's 3 scored recordings were used up. Read `dimensions.capped` (stored since #524) and give the real reason; #524 suggests "Ethos score back tomorrow". Rows from 19 to 26 Nov have no marker and keep the old line.
6. [Claude] S. **Add the Terms agreement line.** Sign-up and the introduction only show Privacy and Terms links (app/signup/page.tsx:41, app/welcome/page.tsx:750). Add one sentence saying that creating an account means agreeing to the Terms (#446, open queue). It must ship before money is taken.
7. [Claude] S. **Put the arrow on the one-lesson page's Start.** The results' "Next lesson" lands on that page. So far the arrow is only on the results' way on and Lessons' Up next (#459, #460). Add `ACTION_ARROW_CLASS` with `<TapArrow />` and update lib/tap.test.ts. The boss's Start and a walk's Next come after.
8. [Claude] M. **Fix Since day one past 90 recordings** (#526). For a free account past 90 recordings, "Day 1" is the oldest of the newest 90, because the list read stops at 90 (lib/client-data.ts:182). The foot counts every recording, while the line draws only measured ones (lib/since-day-one.ts:142). Fix: take the real first measured recording from `fetchRepSpine` (lib/client-data.ts:418), count the foot from the spine, and add a test with 120 recordings.

## Roadmap

**Payments on** (build order step 4). [either] M
- Decided: the price ladder (#377 to #384, #197) and the paywall sheet are built. Checkout stays off until `NEXT_PUBLIC_CHECKOUT_OPEN` is set (components/Paywall.tsx:73).
- Left: apply migrations 0012 and 0013; run scripts/stripe-setup.mjs with the test key; add `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and `STRIPE_PORTAL_CONFIGURATION` in Vercel; test with card 4242, then repeat with the live key; set the flag and redeploy; check the AU price in the store on a device (#197).
- Known manual step: a plan paid for an account deleted in the gap is refunded by hand.
- Blocked by: Vercel Pro, the Terms line (Next up 6), and the Premium cost call.

**Native iPhone app** (#401). [either] L
- Decided: Ethos goes native (Timothy, 31 Oct). The App Store sells one monthly price through Apple, A$12.99 (the ladder's first step), so the web is never dearer. Premium belongs to the account, so a web plan works in the app (Guideline 3.1.3(b)). Sign in with Apple ships with this build.
- Left: the shell; the App Store product and its in-app purchase; a server path that turns Apple's notifications into Premium (`premium_source` allows only 'code' or 'stripe', supabase/migrations/0012_price_ladder.sql:41); the Apple provider in Supabase; native push for reminders (Web Push today); the App Store page.
- The shell question (Swift or Capacitor): the web app already expects a web-view shell. Restore purchases shows for an `EthosApp/` user agent (lib/settings-index.ts:125) and talks to the shell through `ethos:restore-purchases` events. A wrap keeps every screen; a Swift app redraws them all. **Claude leans wrap.**
- Blocked by: the Apple Developer account. A link inside the app to the cheaper web price also waits until 1 Mar 2027 (see Deadlines).

**Marketing site** (build order step 5, after payments). [either] L
- Today: /about, /privacy and /terms live in app/(marketing) (#283). There is no App Store page.
- Left: write 5 symptom-first headlines and five-second test them on the persona (open queue; drafts in docs/growth/05-conversion-copy.md); lead with the interview next week or Friday's pitch (docs/plan-next.md §6); add Timothy's own line on About (#521).
- Real user numbers on About wait until a line has no rescoring from before 16 Nov mixed in (psych-20 build 4). For the design, use the design-taste-frontend skill (DESIGN.md).

**From the casino research** (docs/growth/casinos.md §8; Your line shipped as #532). [Claude] M each
- Firsts, then your line, then records: a first-month schedule where every early recording pays something true and the payouts thin as you improve, with an honest plateau line after five under the line.
- Close finish with Run it back: "2 slips from a third star" with each slip's timestamp, a one-tap retake on the same topic, a hard stop after the day's third take. Reopens #523's deleted near-miss code and #49.
- The turn: the Ethos number counts up over about 0.9s with a tick at your line and one note if it crosses; same curve for every take, never slowing near the line. Reopens #505's silent count.
- Measure first: log each scored take's outcome class (over, under, close, first, record, comeback) and read next-day return by class.

**Measure the north star.** [Claude] M
- docs/vision.md names day-14 retention, but nothing reports it.
- Build a founder-only read on /active: accounts grouped by the week of their first recording, the share still recording on day 14, and the share with a 14-day streak. Keep it pure and tested, like lib/active.ts.

**Coming back after a miss** (closure.md, #282). [Claude] L
- Why it matters: 6 of 21 testers recorded on only 1 to 3 days.
- Row 11 first, because it has the strongest evidence (a study of 61,293 members): the biggest moment and coin grant land on the first recording after a missed day.
- Row 10: a recording abandoned past about 30 s waits on Today as a one-tap card until midnight. It is never pushed.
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
- In light mode, the icon disc above the card is a pale 52px wash on white, and at 390 wide it is smaller than the 170 aimed for (#517). Making it bigger drops the greeting from 34 to 32pt.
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
- [Claude] M. **Flaky gates.** Until these are fixed, run the gates one at a time (STATE.md:205). check-sheet-touch bounce (:1110) and glide (:599): timestamp each frame and measure px per 16.7 ms. The catch checks in check-sheet-touch (:624) and check-swipe (:358): waitForFunction until the motion runs, not a fixed 90 ms. Goal: all 33 gates pass in parallel.
- [Claude] M. **Cap guests' Whisper minutes.** Nothing caps them today. A script can send about 90 min in a 4 MB file, about $0.53 a call, or about $160 a day across the ceiling (ABUSE-1). Meter minutes per guest and for all guests together. Also add the create-an-account line to the shared Wi-Fi refusal (M15).
- [Claude] S. **Workbench pages.** Delete home-cards (with components/home/HomeCards.tsx), traits (with components/TraitCard.tsx), home-dial, home-b and ladder-a, plus ladder-a's line in lib/paywall-head.test.ts:102 and the two shots at scripts/look-shift.mjs:101-102. Keep icons, sound, room and ladder-b.
- [Claude] S. **Dead exports.** Nothing imports components/ui/EmptyState.tsx, `PriceDropOnLoad`, eight icons in components/Icon.tsx (`IconSpark` to `IconXp`), `saveAvatar`, `clearLadderCache`, `heldCoins`, `totalEarned`, `poseAvailable`, `armedHereChecked`, `soundOut`, `resetTapTick`, `isTaken`, `ROUND_REVEAL_MS`, `FLAT_GRID` or StatIcon's `large` prop. About a dozen more are used only by tests; check each before deleting. Run tsc and vitest after.
- [Claude] S. **Stale comments.** lib/streak.ts:145-150 still says a push "moves" REPAIR_FROM; say the date is fixed at 2026-11-28. components/Splash.tsx:19 says a 900ms floor; it is 600 since #508 (lib/splash-timing.ts:11).
- [Claude] M. **Scale hardening** (all marked Later in docs/scale/audit.md): one done-today query per reminder tick (DB-4); XP and coin totals from a running total (DB-9); the spine reads only new rows (DB-10); a 503 on an Auth outage for /api/audio, /api/recordings and /api/account (FAIL-2); a weekly sweep for audio with no row (FAIL-1); the email-limit error points to Google sign-in (OPS-2); a one-day max-age on icons, clips and art (STAT-2); JWTs verified locally with getClaims (DB-13).
- [either] S. **Security judgement calls, none done** (#456). `TESTER_CODE` falls back to "1234" and the route ignores the test's end (app/api/tester/route.ts:138). /workbench is public. script-src keeps 'unsafe-inline'. Sessions use the implicit flow. vitest 3's advisories wait on vitest 5 (package.json:37). Drop the postcss override once Next ships a patched postcss.

## Watch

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
