# STATE.md, Ethos on one page (25 December 2026)

What there is, where it lives and the rule that must hold. When a line stops being true, change it the same day, and keep the page under 25 kB: history goes in `DECISIONS.md`, how a thing works at the top of its file, what is still to do in `future.md`. The look before this one: `docs/archive/STATE-2026-12-22.md`, to search only.

## 1. What Ethos is now

- You talk for a minute. Ethos counts your ums, your pauses and your pace, shows where each one was, and gives the recording a number out of 1000. It is a website (Next.js on Vercel, Supabase behind it) and an iPhone app that is a shell around the website.
- Demos, a red panda, does the counting. Nothing is said that has no second or number under it.
- **Live is the old look.** speakethos.com serves `main` (`d678a490`) to everybody. So does the iPhone app (1.0.0, App Store, Australia, since 19 December), because it loads the site.
- **The new look is on the branch `claude/adoring-faraday-s6l31x`.** It goes to `main` when Timothy says push, and not before. A push to `main` is a release, the app included.
- Why it is as it is: `docs/duo/plan.md`, and #852 onwards in `DECISIONS.md`. What is owed round that push: the first section of `future.md`.

## 2. The look

`DESIGN.md` is the rulebook and has the look loop. `COPY-RULES.md` is for the words. The kit is `components/press/` and `components/ui/`, its sizes and colours are `app/globals.css`, every press is one listener (`components/press/engine.ts`), and Demos is drawn in code (`components/demos/`).

## 3. The screens

The tabs are Today, Games, Log, You (`lib/tabs.ts`, `components/Nav.tsx`). Camera means `scripts/look-<name>.mjs`, which photographs every state. On a computer the tabs are a rail and ⌘K (`lib/commands.ts`) opens most of these.

| Route | What it is for | Drawn by | Camera | Reached from |
|---|---|---|---|---|
| `/` | Today. The record of all they have said is the key that starts the next practice; one row under it says the one thing worth knowing. Once the day is done there is no orange left on it | `components/home/`, `components/record/Disc.tsx`; words and order `lib/home.ts` | today | tab. `/lessons` and `/path` open it with the fifteen lessons up |
| `/rep` | The recorder | `app/rep/page.tsx`, `components/rep/`, `lib/rep-config.ts` | recorder | Talk, a lesson, a skill, a game, the boss, the end of the first run |
| (after Stop) | One thing a screen: a boss's points, the score, what Demos heard, the groove, the day's stripe, then at most one thing asked | `components/result/ResultFlow.tsx`, order `lib/result-steps.ts` | results | a recording that landed |
| `/rep/[id]` | A stored recording: hear it, its numbers, its words, delete it | `app/rep/[id]/page.tsx`, `components/RepResult.tsx` | results (`stored`) | the Log |
| `/lessons/[id]` | One of 15 lessons, three practices each: a record of its own, with a ring for each | `components/lessons/OneLesson.tsx`, `content/lessons.ts` | lessons | a stored recording, ⌘K |
| `/practice/[trait]` | One of the five skills, told and played two ways, then talked, and it ends on the number that made | `components/lessons/SkillWalk.tsx`, `content/traits.ts` | lessons | You ("Hear the difference"), ⌘K |
| `/games` | Every game: the boss, Interrupted (`qa` in the code), Hostile Q&A, the pen, Speed rush, Interview. One round of one of the last two is free each day | `app/games/page.tsx`, `lib/games-menu.ts`, `lib/games.ts` | games | tab |
| `/boss` | The week's topic, a dot for each of its points, and the one number to beat: read it, then explain it from memory | `app/boss/page.tsx`; the week `lib/boss.ts`, what beats it `lib/boss-fight.ts` | games (`boss`) | Games; Today, the first time they open it in a week |
| `/hostile` | Hostile Q&A: take a side, two questions back, a verdict. One screen that never leaves, and the last round stays on it until another begins | `app/hostile/page.tsx`, `components/hostile/`, `app/api/hostile` | hostile | Games |
| `/interview` | "Sell me this pen", a scripted interview. Keeps and sends nothing | `components/room/Room.tsx`, `lib/room-script.ts` | room | Games |
| `/upload` | Score a file made elsewhere | `app/upload/page.tsx`, `lib/upload.ts` | games (`upload`) | Games |
| `/history` | The Log: every recording, and the games' side (`?view=games`) | `components/log/`, `lib/log.ts` | log | tab; Games |
| `/you` | Their name, his tail for the days in a row, the five skills, what is earned | `app/you/page.tsx`, `components/you/`, `lib/you.ts` | you | tab |
| `/shop` | Coins for days off and pictures of Demos | `app/shop/page.tsx`, `lib/shop.ts` | you (`shop`) | You |
| `/say`, `/say/test` | Say it better: better phrases for what they said, a few said aloud each day | `app/say/`, `components/say/`, `lib/say.ts` | say-it-better | You; a recording |
| `/settings/…` | One page and what it opens. Every switch keeps itself. Your name at the top is the account, and the one place it is deleted from; Plan is the one page that says Premium in a browser | `app/settings/`, `lib/settings-index.ts` | settings | You |
| `/welcome` | The first run: six questions, then a recording. Fourteen presses to the microphone | `app/welcome/FirstRun.tsx`, order `lib/welcome-steps.ts` | welcome | a phone that has never opened Ethos |
| `/welcome/name` | "Put your name on it": the account, asked for after the first score | `components/account/` | auth | the first result; a second recording |
| `/signin`, `/signup`, `/auth/…` | Signing in, and what a link or another company answered | `components/AuthForm.tsx`, `components/auth/`, `app/auth/` | auth | the landing; Sign out; the emails |
| `/tester`, `/active` | A friend's test and its consent; who is active, for Timothy alone | `app/tester/page.tsx`, `app/active/page.tsx` | testers, presence, active | Settings, for a tester; no door |
| `/about`, `/privacy`, `/terms` | Public pages | `app/(marketing)/` | none: `peek` | the landing, Settings |
| `/offline?for=…` | A page this phone never kept, with no signal: it says so, and opens the real one when there is a signal | `app/offline/page.tsx`, `public/sw.js` | shell | the worker sends them |
| `/calibrate`, `/workbench/…` | What the camera measures; benches for the parts, the sounds, the pictures and everything that goes wrong, which the app answers with a 404 | `app/calibrate/`, `app/workbench/` | games (`camera`) | the address only |

Over any of them: the Premium sheet (`components/Paywall.tsx`, camera premium), the sheet that asks about the AI services (`components/AiConsentGate.tsx`), the one strip over the tabs, for what happened without them and what can be taken back (`components/ui/Strip.tsx`), and the 404 and the crash (`app/not-found.tsx`, `components/Broken.tsx`).

What there is to talk about: 365 topics (`lib/topics.ts`), the 45 practices' own (`content/lessons.ts`), 52 for the boss (`lib/cold-topics.ts`), the games' questions (`lib/games.ts`).

## 4. From Record to the Log

1. **Record.** The mic opens at the press (`lib/speech-recorder.ts`), and loudness is noted twenty times a second (`lib/envelope.ts`). A minute is the goal, 90 seconds the end. The camera's picture never leaves the phone. What becomes of a recording whatever happens (a late mic, a call, the cross, Back) is one table, `lib/take-state.ts`.
2. **Left half way.** The cross pauses it, and so does Start over from ten seconds on; a round's clock goes on. Ten seconds or more is kept on the phone until midnight or the next recording (`lib/kept-take.ts`), and Today offers it to whoever made it. Nothing of theirs that is playing goes on into an open microphone (`hushFloor`, `components/press/playing.tsx`).
3. **Stop.** Under 1.5 seconds nothing is sent. Anything else is written to the phone first (`lib/rep-outbox.ts`, IndexedDB `ethos-outbox`) under a key, so one recording is never stored twice (`reps.client_id`).
4. **Consent.** Nothing reaches an AI service before a yes. Without one the server answers 428 and has stored nothing (`lib/ai-consent-server.ts`).
5. **The upload.** Four tries, 2, 8 and 30 seconds apart, each cut after 90 seconds of nothing. A page reloaded on the wait opens on it again (`lib/on-wait.ts`). Somebody with no session gets a guest's (`ensureSession`); where the sign-in server refuses one, nothing is sent and the recording waits on the phone.
6. **`app/api/analyze`.** Limits first (`lib/rate-limit.ts`, table `rate_limits`; guests' minutes, `lib/guest-minutes.ts`). Then, side by side, the audio goes to the private bucket `audio` and the words come back with their times (`lib/transcribe.ts`). Nobody talking is a 422, and nothing is kept.
7. **Counting.** Pauses, fillers, restarts, pace, variety and stars are arithmetic (`lib/metrics.ts`, `lib/pause-quality.ts`). No AI touches them.
8. **The meter and the coach.** A free account has three scored recordings a day (`lib/metering.ts`, `profiles.judged_*`); one is given back if the coach fails. The coach (`lib/coach.ts`) judges four qualities and must cite a moment for each, or it is asked again.
9. **The row.** `lib/db.ts` `saveRep` writes `reps`, then `lexicon` (better phrases) and `xp_events`. `take_log` keeps how long it all took and nothing personal.
10. **What comes back** arrives in lines as it is known (`lib/analyze-stream.ts`), and the results say it a screen at a time. Words that sound like somebody thinking of harming themselves bring the support line up first (`lib/support-line.ts`), and then nothing is asked.
11. **When it fails**, `lib/take-outcome.ts` names the cause and the one thing that works now. What can work later stays on the phone and sends itself (`lib/outbox-flush.ts`); Today and the Log show it waiting. With no network at all, a phone that has opened Ethos once can open it and record (`public/sw.js`).
12. **What the phone keeps, so an open draws before it reads** (`lib/held.ts`, `lib/kept-grooves.ts`, `lib/kept-count.ts`): dates, stars, numbers, the profile, what is earned, and where each pause and um fell. No word that was said, no audio, no balance.

## 5. The numbers

| Number | Where | The rule |
|---|---|---|
| Ethos number, /1000 | `lib/index-score.ts` | Half counted (pauses 150, fillers 100, pace 100, variety 100, restarts 50), half judged (structure 150, credibility 150, engagement 100, confidence 100). Whole or not at all, and never scored again when a rule changes |
| Their usual | `lib/your-line.ts` | The middle one of the last seven scored. How far under it is never said |
| Stars, 0 to 3 | `lib/metrics.ts` `starsFor` | Twenty words, then under 11 slips a minute, then under 3. Counted, never given |
| The five skills | `content/traits.ts`, `lib/life.ts` | Fillers, Pausing, Restarts, Pace, Variety. Free, each with a colour of its own |
| The four behind Premium | `lib/trait-sheet.ts` `JUDGED` | Structure, credibility, engagement, confidence, as rows on You. Every scored recording still says its own to everybody |
| Days in a row | `lib/streak.ts` | Worked out from the recordings, on the person's own calendar |
| Days off | `lib/freeze-sync.ts` | One for every seven days of the longest run, or 14 coins; three held at most; spent by itself; keeps a run and never adds to it. The code and the table say freeze |
| Coins | `lib/coins.ts`, `lib/coin-sync.ts` | 1 a day you speak, 3 the day you come back. `coin_ledger` is only ever added to. Money never buys one |
| Levels | account `lib/xp.ts`, skills `lib/traits.ts`, games `lib/ladder.ts` | A recording with no star pays nothing. A skill's is worked out, never stored |
| The record | `lib/record.ts`, `lib/life.ts` | A groove for each recording with enough in it to score. It breaks at each pause, is nicked white at each um, and its colour is the skill it was for (cream for none, gold for a boss they beat). 45 fill it, five skills of nine, and it goes gold. Nothing on it is locked, stored or made up, and a missed day is never drawn |

## 6. People

| Who | What they can do |
|---|---|
| No account | The first run and a recording with a score (one too short does not count). Then an account; "Later" is offered once and lets them look, not record (`lib/account-gate.ts`). All of them together have 60 recordings an hour and 300 a day (`lib/rate-limit.ts`) |
| Under 16 | Nothing that records or signs up, on that phone (`lib/age-gate.ts`). An account under an hour old with nothing recorded is deleted by the answer (`lib/age-stop.ts`); one with an age of 16 or more, or a recording, goes on |
| An account | Every lesson; 3 scored recordings a day; day 1, the newest one and the last 7 days in the Log (`lib/log.ts` `logList`); the week's boss once; Hostile Q&A 3 rounds in 24 hours; one Premium game a day |
| Premium | Every recording scored, the whole Log, all nine skills, any boss topic any time, both games, more Hostile Q&A (`lib/paywall-gives.ts`). It is `profiles.premium`, and `premium_source` says who gave it: code, stripe or apple |
| A tester | The same, two questions round each recording, and a fuller record of how they use it (`docs/testers.md`). The test ended 15 November; what they agreed to runs until they stop it in Settings |
| The guest login | An account App Review can use: new at each sign-in, deleted at sign-out (`docs/guest-login.md`) |

- **Consent** to the AI services is version 1 in the sign-in record (`lib/ai-consent.ts`), withdrawn in Settings, Privacy and data.
- **Deleting:** one recording from its page; all of them, or the account, in Settings. What each takes, and signing out, is one table, `lib/what-is-kept.ts`; a test fails on anything kept that it does not name. A deleted one is off every screen at once, offered back on the Log until they leave it, and then owed until the server has done it (`lib/going.ts`). `lib/account-delete.ts` ends a web plan first; it cannot cancel Apple's, and says so. **Export** is all the account holds but the audio (`lib/whole-file.ts`).
- **Where things are:** recordings in `reps`, their audio in the bucket `audio`, a photo in `avatars`, answers in `onboarding`, plans in `billing` (web) and `apple_subscriptions`. On the phone: the copy in section 4, what is still waiting to send, and choices (`ethos.prefs`).
- Recordings by somebody who never makes an account are kept until they delete them.
- **The link in an email opens somewhere else**, from the app always in Safari, and a password picked there ends every other session. So the phone that asked keeps the address (`lib/email-asked.ts`) and asks what came of it each time it is looked at (`lib/email-news.ts`).
- **Signing in to an account they already have** brings all the guest had, and the empty guest is deleted: `lib/left-guest.ts` keeps the guest's session aside, `lib/bring.ts` asks until the server has it, `lib/bring-guest.ts` moves it, down the same table. Where the account came in a link, they are asked first, by the topic, the day and the length and never by the sound (`components/auth/FromBefore.tsx`).
- **Signing out** takes the session off the phone whatever the network does (`lib/end-session.ts`).

## 7. Money

- **Web:** one plan through Stripe, A$12.99 in month 1 and a dollar less each month to A$6.99 (`lib/pricing.ts`, `lib/billing.ts`, `components/premium/WebSheet.tsx`). `NEXT_PUBLIC_CHECKOUT_OPEN=1` opens it. **It is off in production**, so in a browser there is no sheet, no price and no word Premium but on Settings, Plan, which takes an invite code (`lib/use-on-sale.ts`, `app/api/redeem`).
- **iPhone app:** weekly, monthly and yearly, sold by Apple, with a two-week trial where Apple offers it (`components/premium/AppSheet.tsx`, `lib/native-store.ts`, `lib/premium-plans.ts`, `app/api/billing/apple/`). **It is live.** `PREMIUM_IN_APP` in `lib/app-money.ts` takes it out. A purchase is kept outside its sheet (`lib/bought.ts`), so what came of it is said however long Apple takes (`components/premium/Owed.tsx`). Nothing opens it by itself.
- The app never shows a web price, a code or Stripe (`lib/app-money.ts`; App Review 3.1.1). Money buys no coin, no star, no day in a row and no higher number.
- Every Premium door asks `lib/entitlement.ts` (`EVERYTHING_FREE` is false). A plan that could not be read is unknown, never free.

## 8. The app, reminders, emails, clocks, services, switches

- **iPhone app** (`docs/native/ios.md`): `capacitor.config.ts` loads speakethos.com. Only that file, the icon, the launch screen, `native/www/index.html` (no network) and the Swift in `native/` are in the binary. GitHub builds one (`.github/workflows/ios.yml`) on a push that touches them, and sends it to TestFlight from `main` or by hand. The next is 1.0.1, with the redrawn icon, launch screen and offline page.
- **App Store pictures:** `marketing/store/render.mjs` draws all eight from the running app.
- **Reminders** (`docs/reminders-ops.md`): web push on the web (`app/api/push/cron`), local notifications in the app (`lib/native-reminders.ts`), one set of words (`lib/reminder-copy.ts`). One a day, never on a day they have spoken, never in quiet hours.
- **Emails** (`docs/email.md`): three, all Supabase Auth's: confirm, reset, change address. They live in `supabase/auth-email-templates/` and are pasted in by hand.
- **Clocks:** in the database, `push-tick` at minute 1 of every hour and `sweep-kept-rows` at minute 31. On GitHub, `push-cron.yml` is the spare for the first, `ci.yml` tests and builds every push, `audit.yml` checks the packages on Mondays.
- **Services:** Supabase in Seoul (sign-in, database, files), Vercel beside it (`vercel.json`), OpenAI (speech to words), Anthropic (the coach), Stripe, Apple.
- **When something is wrong in production:** Vercel's logs, a line of JSON for what matters (`analyze.stages`, `limit.guestall`, `apple.…`). `/active` says whether the reminders' clock ticks.

| Variable | What it changes |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Without them recordings are scored and not kept |
| `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` | No words, so nothing; no coach, so no Ethos number |
| `NEXT_PUBLIC_SITE_URL` | Where an email's link comes back to |
| `NEXT_PUBLIC_CHECKOUT_OPEN`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PORTAL_CONFIGURATION` | Paying on the web |
| `PREMIUM_UNLOCK_CODE` | The invite code. Unset, there is none |
| `APPLE_IAP_KEY_ID`, `APPLE_IAP_ISSUER_ID`, `APPLE_IAP_KEY_P8` | Asking Apple about a plan |
| `APPLE_SANDBOX_ACCOUNTS`, `APPLE_SANDBOX_OPEN` | Whose test purchases count: those named, or anybody's |
| `APPLE_TEAM_ID`, `APPLE_SIWA_KEY_ID`, `APPLE_SIWA_KEY_P8` | Telling Apple when an account is deleted |
| `NEXT_PUBLIC_APP_TRIAL_COPY`, `NEXT_PUBLIC_APP_SOCIAL_SIGNIN` | `off` takes the trial, or Apple's and Google's buttons, out of the app |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Web push |
| `CRON_SECRET`, `PUSH_TICK_SECRET` | Who may tick the reminders: GitHub, an outside clock |
| `TESTER_CODE`, `TESTER_LIMIT`, `TESTER_EVENTS_MB`, `ADMIN_EMAILS` | The tester's code, how many, how much is kept; who may open `/active` |
| `NEXT_PUBLIC_WEB_ANALYTICS` | `1` counts visits. Off in production |
| `NEXT_DIST_DIR`, `ETHOS_TEST_NOW` | On a machine: where a build goes; what day the tests think it is |

A `NEXT_PUBLIC_` one is built in: change it, then deploy.

## 9. The database

- 44 migrations in `supabase/migrations/`. **0044 is not in production:** one column, `reps.voice`, 48 numbers for how loud a recording was. Without it everything works and a groove is drawn from the pauses.
- They are applied by hand, on Timothy's word, never by a deploy. So code works before and after: `lib/db.ts` and `lib/client-data.ts` ask again without a column the database does not know.
- The connector that applies them hangs on the words drop and delete, so a migration holds neither, comments included (`lib/migrations.test.ts`; 0020 shows how to do without).
- A person reads only their own rows. The browser writes, inside rules the database holds, their name and picture, the first run's answers, saved phrases, a tester's answers, and the coins and days off they have earned. Recordings, levels, plans and the meter are the server's alone, and only the server can see `rate_limits`, `push_subscriptions`, `shop_prices`, `take_log`, `guest_login` and `apple_tokens`.
- The three buckets are private; a recording plays from a link that runs out. A new table has no way in for the browser until a migration gives it a grant and a policy (0029, 0030).

## 10. Checking your work

```
NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
node scripts/peek.mjs /games "/you :: click text=Plan" --size 320x568,393x852     (any screen, photographed)
npx tsc --noEmit && npm test
```

With that address the cameras and gates answer for the database themselves (`scripts/look-fixtures.mjs`): nobody's data, no key. The top of each file in `scripts/` says what it does and how to run it. One at a time: on a busy machine they fail for no reason. **Always** run the camera of the screen you touched, both themes, 320 and 393 wide, look at it, and press everything with `check-press`. Then:

| Gate (`scripts/check-….mjs`) | What it holds |
|---|---|
| `check-today`, `check-log`, `check-lessons`, `check-settings` | That the page does what it promises, at every size. |
| `check-back` | The phone's own back shuts the top sheet, then the next, then leaves the page; `--webkit` is Safari's engine |
| `check-carry` | Going to the recorder and home again, through what comes after a recording, to the boss and back, a frame at a time: one of him, one record, nothing jumps, and a double tap is one press |
| `check-computer`, `check-command` | On a laptop: the rail, the dialogs, a mouse, a keyboard, ⌘K |
| `check-targets`, `check-type`, `check-text-size`, `check-gaps`, `check-a11y` | Everything pressed is 44, nothing is too small or cut, and it holds with a phone's text turned up |
| `check-every-sheet` | Every sheet, opened: over the whole phone, the page behind it out of reach |
| `check-take-outcomes`, `check-in-transit`, `check-awake`, `check-send` | No recording is ever lost, and each failure says what happened |
| `check-ai-consent`, `check-privacy-data`, `check-deleted` | Nothing is sent before a yes; what is deleted never comes back |
| `check-onboarding`, `check-auth-onboard`, `check-signup-existing`, `check-apple-signin`, `check-social-signup` | The first run, and every way on to an account |
| `check-gate`, `check-letter` | Who is asked for an account; a guest's email, opened in another browser |
| `check-offline` (a production build) | With no network: the recorder from anywhere, and each recording sent once it is back |
| `check-app-money`, `check-sheet-touch` (a production build, and one with `NEXT_PUBLIC_CHECKOUT_OPEN=1`) | Prices, plans, nothing of the web's in the app; a finger on the sheets |
| `check-native-reminders`, `check-reminder-ask` | Who is asked, and what rings |
| `check-testers-sql`, `check-apple-sql` | Every migration, run on Postgres: who can read and write what |

## 11. Traps

1. **`next build` writes over the folder `next dev` is serving.** Build with `NEXT_DIST_DIR=.next-build`.
2. **A read that failed is not an empty one.** It is `null` or thrown, never `[]`, 0 or "free plan": those are screens that lie. Nor is it "nobody": who somebody is, is the session their phone holds (`sessionState`, `lib/auth.ts`), and only the server's word ends it (`sessionOver`). For the id alone ask `phoneAccount` (`lib/phone-session.ts`): with no signal and a token over an hour old the auth client takes half a minute to say null.
3. **Supabase returns 1,000 rows at most and says nothing.** Page what can grow, as `fetchRepSpine` does.
4. **`reps.lesson_id` has nine shapes** (`lesson:…`, `topic:…`, `game:…`, `boss:…`, `practice:…`, `hostile-take`, `upload`, and two from the old road), and old rows keep theirs. Read them through `lib/log.ts` and `lib/life.ts`.
5. **A day is the person's own.** Use `dayKey` (`lib/days.ts`), never a UTC date. Tests that read the real clock fail at midnight: `ETHOS_TEST_NOW` finds them.
6. **`public/sw.js` serves files from the phone first, on localhost too.** A file changed at its old path reaches nobody until `CACHE` goes up. The cameras block it; in a browser of your own, use a private window.
7. **The app is the site, on whatever build that phone still has.** Ask the shell what it can do before calling anything native.
8. **`next dev` is not the app.** Speed, a tab nobody has opened yet coming in whole under a thumb (`components/TabPictures.tsx`), everything about `public/sw.js`, and `check-app-money` are only true on a production build.
9. **Headless Chromium says notifications are denied, and has no voice.** Give a page its state before it opens (`scripts/phone.mjs`).
10. **What the layout puts in the head must come from a plain module**, never a "use client" one: that broke one load in fifty (`lib/theme-boot.ts`). Code fetched late may never come: a sheet goes through `late` (`components/ui/Late.tsx`), and anything in the layout falls back to nothing.
11. **`localStorage` can throw at its own name**, `typeof` included, where a browser blocks a site's data. Keep things through `phoneStore`, `tabStore` and `openStore` (`lib/store.ts`), which hold what a browser refuses while the page stands. `lib/store.test.ts` finds what goes round them.

## 12. Open

What is left to do, and what is known to be wrong, is in `future.md`: "Left open by the new look" first.
