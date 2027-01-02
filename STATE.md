# STATE.md, Ethos on one page (2 January 2027)

What there is, where it lives and the rule that must hold. Change a line the day it stops being true, and keep the page under 25 kB: history is `DECISIONS.md`, what is still to do `future.md`.

## 1. What Ethos is now

- You talk for a minute. Demos, a red panda, counts your ums, your pauses and your pace, shows where each one was, and gives the recording a score out of 1000. It is a website (Next.js on Vercel, Supabase behind it) and an iPhone app that is a shell around it.
- **Live is the look of 31 December** (#989 on), since 2 January 2027. speakethos.com serves `main` to everybody, and so does the iPhone app (1.0.0, App Store, Australia), because it loads the site.
- **A push to `main` is a release, the app included.** It is Timothy's word and nobody else's.

## 2. The look

`DESIGN.md` is the rulebook, `COPY-RULES.md` the words. The kit is `components/press/` and `components/ui/`; its colours, sizes and parts, and the computer's layout, are `app/globals.css`; how each screen looks is its own file in `app/look/` (in no layer, so it wins). Every press is one listener (`components/press/engine.ts`), and Demos is drawn in code (`components/demos/`). He stays as he is drawn: Timothy saw three more grown-up drawings of him and kept this one (#1031).

## 3. The screens

The tabs are Today, Games, Log, You (`lib/tabs.ts`, `components/Nav.tsx`). Camera: `scripts/look-<name>.mjs`, every state. ⌘K (`lib/commands.ts`) opens most of them.

| Route | What it is for | Drawn by | Camera | Reached from |
|---|---|---|---|---|
| `/` | Today. The last score with its dial, and the days in a row over the week's stripes; the topic; and the record of all they have said, in its booth, which is the key that starts the next one. One row under it says the one thing worth knowing | `components/home/`, `components/record/Disc.tsx`; words and order `lib/home.ts` | today | tab. `/lessons` and `/path` open it with the fifteen lessons up |
| `/rep` | The recorder: a game in its room, everything else in the booth, where the clock, the line and sixty ticks round the key are the minute | `app/rep/page.tsx`, `components/rep/`, `lib/rep-config.ts` | recorder | Talk, a lesson, a skill, a game, the boss, the end of the first run |
| (after Stop) | One thing a screen: how a round ended; the score in its dial over what was counted; what Demos heard; the days in a row; at most one thing asked; and the record, only where something was won | `components/result/ResultFlow.tsx`, order `lib/result-steps.ts` | results | a recording that landed |
| `/rep/[id]` | A stored recording: hear it, its words, what made its score as bars that add up to it, delete it | `app/rep/[id]/page.tsx`, `components/RepResult.tsx` | results (`stored`) | the Log |
| `/lessons/[id]` | One of 15 lessons, three practices each | `components/lessons/OneLesson.tsx`, `content/lessons.ts` | lessons | a stored recording, ⌘K |
| `/practice/[trait]` | One of the five skills: what it is, one thing said two ways, how to do it, and a minute | `components/lessons/SkillWalk.tsx`, `content/traits.ts` | lessons | You, ⌘K |
| `/games` | The week's boss as a poster, and every game as a tile in the colour of its room, with its best score: Interrupted (`qa` in the code), Hostile Q&A, the pen, Speed rush, Interview. One round of one of the last two is free each day | `app/games/page.tsx`, `lib/games-menu.ts`, `lib/games.ts`; the rooms `components/rep/sets/` | games | tab |
| `/boss` | The week's topic: read it, then explain it from memory, one go a week. What beats him is said first: all his points, or a score over the last one | `app/boss/page.tsx`; the week `lib/boss.ts`, what beats it `lib/boss-fight.ts` | games (`boss`) | Games; Today, the first day of his week |
| `/hostile` | Hostile Q&A: take a side, two questions back, a verdict | `app/hostile/page.tsx`, `components/hostile/`, `app/api/hostile` | hostile | Games |
| `/interview` | "Sell me this pen", scripted. Keeps and sends nothing | `components/room/Room.tsx`, `lib/room-script.ts` | room | Games |
| `/upload` | Score a file made elsewhere | `app/upload/page.tsx`, `lib/upload.ts` | games (`upload`) | Games |
| `/history` | The Log: the last score, how far up since day 1 and the line of every score in a booth; three numbers under it; and a month of days, which until the 15th begins two weeks earlier. A practised day has its score and opens its recordings; one the free plan holds back is flat; today starts today's. `?view=games` is the games' side | `components/log/`, `lib/log.ts`, `lib/log-calendar.ts`, `lib/log-games.ts` | log | tab; Games |
| `/you` | Their name; his tail round the count of days in a row; best score, recordings and coins (to the Shop); the five skills with their numbers; the lessons; what is earned, on a shelf | `app/you/page.tsx`, `components/you/`, `lib/you.ts` | you | tab |
| `/shop` | A room to try things on in, and a shelf of them for coins: days off, pictures of Demos, things for him to wear | `app/shop/page.tsx`, `lib/shop.ts`, `components/demos/wear/` | you (`shop`) | You |
| `/say`, `/say/test` | Say it better: better phrases for what they said, how many they say now, and a few a day said aloud in the recorder's booth | `app/say/`, `components/say/`, `lib/say.ts` | say-it-better | You; a recording |
| `/settings/…` | Who they are, one key; the goal, the minutes, the skill and the reminder, a key each with what it is set to; the rest in held groups. Plan is a page for somebody who has one and a sheet for everybody else | `app/settings/`, `components/settings/`, `lib/settings-index.ts` | settings | You |
| `/welcome` | The first run: six questions, then a recording | `app/welcome/FirstRun.tsx`, order `lib/welcome-steps.ts` | welcome | a phone that has never opened Ethos |
| `/welcome/name` | "Put your name on it": the account, asked for after the first score | `components/account/` | auth | the first result; a second recording |
| `/signin`, `/signup`, `/auth/…` | Signing in, and what a link or another company answered. `AuthPage` draws the booth with their record | `components/AuthForm.tsx`, `components/auth/`, `app/auth/` | auth | the landing; Sign out; the emails |
| `/tester`, `/active` | A friend's test; who is active, for Timothy alone | `app/tester/page.tsx`, `app/active/page.tsx` | testers, presence, active | Settings, for a tester; no door |
| `/about`, `/privacy`, `/terms` | What a stranger reads: Ethos in its own instruments, what is free, and what Premium adds where it is sold | `app/(marketing)/` | none: `peek` | the landing, Settings |
| `/offline?for=…` | A page this phone never kept | `app/offline/page.tsx`, `public/sw.js` | shell | the worker sends them |
| `/calibrate`, `/workbench/…` | What the camera measures; benches for the parts, a 404 in the app | `app/calibrate/`, `app/workbench/` | games (`camera`) | the address |

Over any of them: the Premium sheet (`components/Paywall.tsx`, camera premium), the AI services' (`components/AiConsentGate.tsx`), the strip over the tabs (`components/ui/Strip.tsx`), the 404 and the crash (`app/not-found.tsx`, `components/Broken.tsx`).

What there is to talk about: 381 topics (`lib/topics.ts`), the 45 practices' own (`content/lessons.ts`), 52 for the boss (`lib/cold-topics.ts`), the games' questions (`lib/games.ts`).

## 4. From Record to the Log

1. **Record.** The mic opens at the press (`lib/speech-recorder.ts`), and loudness is noted twenty times a second (`lib/envelope.ts`). A minute is the goal, 90 seconds the end. The camera's picture never leaves the phone. What becomes of a recording is one table, `lib/take-state.ts`.
2. **Left half way.** The cross pauses it, and so does Start over from ten seconds on; a round's clock goes on. From ten seconds on it is written down as it is said, and kept on the phone until midnight or the next recording (`lib/kept-take.ts`): Today offers it to whoever made it.
3. **Stop.** Under 1.5 seconds nothing is sent. Anything else is written to the phone first (`lib/rep-outbox.ts`, IndexedDB `ethos-outbox`) under a key, so one recording is never stored twice (`reps.client_id`).
4. **Consent.** Nothing reaches an AI service before a yes. The first run asks on the way to the microphone, and the recorder asks whoever said Not now after Stop, before the first byte goes. Without one the server answers 428 and has stored nothing (`lib/ai-consent-server.ts`). A yes said with no signal waits on the phone and goes on the account with the signal.
5. **The upload.** Four tries, 2, 8 and 30 seconds apart, each cut after 90 seconds of nothing. A page reloaded on the wait opens on it again (`lib/on-wait.ts`). Somebody with no session gets a guest's (`ensureSession`).
6. **`app/api/analyze`.** Limits first (`lib/rate-limit.ts`; guests' minutes, `lib/guest-minutes.ts`). Then the audio goes to the private bucket `audio` as the words come back with their times (`lib/transcribe.ts`). Nobody talking is a 422, and nothing is kept.
7. **Counting.** Pauses, fillers, restarts, pace, variety and stars are arithmetic (`lib/metrics.ts`, `lib/pause-quality.ts`, `lib/restarts.ts`). No AI touches them. When a rule changes, old recordings keep the count they had (`pauseRules`, `restartRules`).
8. **The meter and the coach.** A free account has three scored recordings a day (`lib/metering.ts`, `profiles.judged_*`); one is given back if the coach fails. The coach (`lib/coach.ts`) judges four qualities and must cite a moment for each, or it is asked again.
9. **The row.** `lib/db.ts` `saveRep` writes `reps`, then `lexicon` (better phrases) and `xp_events`.
10. **What comes back** arrives in lines as it is known (`lib/analyze-stream.ts`), and the results say it a screen at a time. Words that sound like somebody thinking of harming themselves bring the support line up first (`lib/support-line.ts`), wherever they are heard, also in a recording that lands with nobody there. Once its sheet has been up nothing is asked or praised, on any tab, for the rest of the visit (`resting`, `lib/account-gate.ts`).
11. **When it fails**, `lib/take-outcome.ts` names the cause, whose trouble it was, and the one thing that works now. What can work later stays on the phone and sends itself (`lib/outbox-flush.ts`); Today and the Log show it waiting, and one that lands late has its whole show when it is pressed (`lib/late-show.ts`). Once opened, Ethos records with no network (`public/sw.js`).
12. **What the phone keeps, so an open draws before it reads** (`lib/held.ts`, `lib/kept-grooves.ts`, `lib/kept-count.ts`): dates, stars, numbers, the profile, what is earned, and where each pause and um fell. No word that was said, no audio, no balance.

## 5. The numbers

| Number | Where | The rule |
|---|---|---|
| Score, /1000 (`ethosIndex` in the code) | `lib/index-score.ts` | Half counted (pauses 150, fillers 100, pace 100, variety 100, restarts 50), half judged (structure 150, credibility 150, engagement 100, confidence 100). Whole or not at all, and never scored again when a rule changes |
| Their usual | `lib/your-line.ts` | The middle one of the last seven scored. How far under it is never said |
| Stars, 0 to 3 | `lib/metrics.ts` `starsFor` | Twenty words, then under 11 slips a minute, then under 3. Counted, never given |
| The five skills | `content/traits.ts`, `lib/life.ts` | Fillers, Pausing, Restarts, Pace, Variety. Free, each with a colour of its own |
| The four behind Premium | `lib/trait-sheet.ts` `JUDGED` | Structure, credibility, engagement, confidence, as rows on You. Every scored recording still says its own to everybody |
| Days in a row | `lib/streak.ts` | Worked out from the recordings, on the person's own calendar |
| Days off | `lib/freeze-sync.ts` | One for every seven days of the longest run, or 14 coins; three held at most; spent by itself; keeps a run and never adds to it. The code and the table say freeze |
| Coins | `lib/coins.ts`, `lib/coin-sync.ts` | 1 a day you speak, 3 the day you come back. `coin_ledger` is only ever added to. Money never buys one |
| Levels | account `lib/xp.ts`, skills `lib/traits.ts`, games `lib/ladder.ts` | A recording with no star pays nothing. Only a game's is on a screen: it opens a harder round |
| The record | `lib/record.ts`, `lib/life.ts` | A groove for each recording with enough in it to score. It breaks at each pause, is nicked white at each um, and its colour is the skill it was for (gold for a boss they beat). 45 fill it, and it goes gold |

## 6. People

| Who | What they can do |
|---|---|
| No account | The first run and a recording with a score (one too short does not count). Then an account; "Later" is offered once and lets them look, not record (`lib/account-gate.ts`). All of them together have 60 recordings an hour and 300 a day (`lib/rate-limit.ts`) |
| Under 16 | Nothing that records or signs up, on that phone (`lib/age-gate.ts`). An account under an hour old with nothing recorded is deleted by the answer (`lib/age-stop.ts`) |
| An account | Every lesson; 3 scored recordings a day; all of day 1, the newest one and the last 7 days in the Log, from a midnight (`freeFrom`); the week's boss once; Hostile Q&A 3 rounds in 24 hours; one Premium game a day |
| Premium | Every recording scored, the whole Log, all nine skills, any boss topic any time, both games, more Hostile Q&A (`lib/paywall-gives.ts`). It is `profiles.premium`, and `premium_source` says who gave it: code, stripe or apple |
| A tester | The same, two questions round each recording, and a fuller record of how they use it (`docs/testers.md`) |
| The guest login | An account App Review can use: new at each sign-in, deleted at sign-out (`docs/guest-login.md`) |

- **Consent** to the AI services is version 1 in the sign-in record (`lib/ai-consent.ts`), withdrawn in Settings, Privacy and data.
- **Deleting:** one recording from its page; all of them, or the account, in Settings. What each takes, and signing out (`lib/end-session.ts`, whatever the network does), is one table, `lib/what-is-kept.ts`; a test fails on anything kept that it does not name. A deleted one is off every screen at once, and offered back until they leave the Log (`lib/going.ts`). `lib/account-delete.ts` ends a web plan first; it cannot cancel Apple's, and says so. **Export** is all the account holds but the audio (`lib/whole-file.ts`).
- **Where things are:** recordings in `reps`, their audio in the bucket `audio`, a photo in `avatars`, answers in `onboarding`, plans in `billing` (web) and `apple_subscriptions`. On the phone: the copy in section 4, what is still waiting to send, and choices (`ethos.prefs`).
- **The link in an email opens somewhere else**, from the app always in Safari. So the phone that asked keeps the address (`lib/email-asked.ts`) and asks what came of it each time it is looked at (`lib/email-news.ts`).
- **Signing in to an account they already have** brings all the guest had, and the empty guest is deleted: `lib/left-guest.ts` keeps the guest's session aside, `lib/bring.ts` asks until the server has it, `lib/bring-guest.ts` moves it, down the same table. Where the account came in a link they are asked first (`components/auth/FromBefore.tsx`).

## 7. Money

- **Web:** one plan through Stripe, A$12.99 in month 1 and a dollar less each month to A$6.99 (`lib/pricing.ts`, `lib/billing.ts`, `components/premium/WebSheet.tsx`). `NEXT_PUBLIC_CHECKOUT_OPEN=1` opens it, on the page and on `/api/billing/checkout`. **It is off in production**, so in a browser there is no sheet, no price and no word Premium at all; an invite code goes in at the foot of Settings, Help (`lib/use-on-sale.ts`, `components/premium/Code.tsx`, `app/api/redeem`).
- **iPhone app:** weekly, monthly and yearly, from Apple, with a two-week trial where it offers one (`components/premium/AppSheet.tsx`, `lib/native-store.ts`, `lib/premium-plans.ts`, `app/api/billing/apple/`). **It is live.** `PREMIUM_IN_APP` in `lib/app-money.ts` takes it out.
- The app never shows a web price, a code or Stripe (App Review 3.1.1). Money buys no coin, star, day in a row or higher number.
- Every Premium door asks `lib/entitlement.ts` (`EVERYTHING_FREE` is false). A plan that could not be read is unknown, never free.

## 8. The app, reminders, emails, clocks, services, switches

- **iPhone app** (`docs/native/ios.md`): `capacitor.config.ts` loads speakethos.com. Only that file, the icon, the launch screen, `native/www/index.html` and the Swift in `native/` are in the binary, which GitHub builds (`.github/workflows/ios.yml`) on a push that touches them and sends to TestFlight from `main`. The next is 1.0.1: the redrawn icon, launch screen and offline page.
- **App Store pictures:** `marketing/store/render.mjs` draws all eight in both sizes, and the one beside the three plans, from the running app in two minutes (#1027). The set of 2 January is in `marketing/store/drawn` and is not in App Store Connect yet. The review notes that go in with it are in `docs/native/app-review.md`, and `lib/app-review-notes.test.ts` holds them to what the app says.
- **Reminders** (`docs/reminders-ops.md`): web push on the web (`app/api/push/cron`), local notifications in the app (`lib/native-reminders.ts`), one set of words (`lib/reminder-copy.ts`). One a day, never on a day they have spoken, never in quiet hours.
- **Emails** (`docs/email.md`): Supabase Auth's three (confirm, reset, change address), from `supabase/auth-email-templates/`, pasted in by hand.
- **Clocks:** in the database, `push-tick` at minute 1 of every hour and `sweep-kept-rows` at minute 31. On GitHub, `push-cron.yml` is the spare for the first, `ci.yml` tests and builds every push, `audit.yml` checks the packages on Mondays.
- **Services:** Supabase in Seoul, Vercel beside it, OpenAI (speech to words), Anthropic (the coach), Stripe, Apple. What went wrong is in Vercel's logs, a line of JSON each (`analyze.stages`, `limit.guestall`, `apple.…`).

| Variable | What it changes |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Without them recordings are scored and not kept |
| `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` | No words, so nothing; no coach, so no score |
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

- 46 migrations in `supabase/migrations/`. **Production has them all** (read back on 2 January 2027). The last three: `reps.voice` (a groove from how loud it was), eight wear prices, and `spend_coins` refusing a second buy of a picture or a thing to wear.
- They are applied by hand, on Timothy's word, never by a deploy, so code works before and after, and what is applied is asked of the database (`list_migrations`), never of this page. The connector hangs on the words drop and delete, so none holds either (`lib/migrations.test.ts`; 0020 shows how).
- A person reads only their own rows. The browser writes, inside rules the database holds, their name and picture, the first run's answers, saved phrases, a tester's answers, and the coins and days off they have earned. Recordings, levels, plans and the meter are the server's alone, and only the server can see `rate_limits`, `push_subscriptions`, `shop_prices`, `take_log`, `guest_login` and `apple_tokens`.
- The three buckets are private; a recording plays from a link that runs out. A new table is shut to the browser until a migration gives it a grant and a policy (0029, 0030).

## 10. Checking your work

```
NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
node scripts/peek.mjs /games "/you :: click text=Plan" --size 320x568,393x852
npx tsc --noEmit && npm test
sh scripts/graph.sh && graphify callers starsFor
```

With that address the cameras and gates answer for the database themselves (`scripts/look-fixtures.mjs`). The top of each file in `scripts/` says how to run it; one at a time, or they fail for no reason. Then the look loop (`DESIGN.md`, section 9). Give a gate a page's exact address: one that redirects (plain `/rep`) measures nothing and passes.

| Gate (`scripts/check-….mjs`) | What it holds |
|---|---|
| `check-today`, `check-log`, `check-lessons`, `check-settings` | The page does what it promises, at every size |
| `check-back` | The phone's own back shuts the top sheet, then leaves the page; `--webkit` is Safari's engine |
| `check-carry` | From one screen to the next, a frame at a time: nothing drawn twice, nothing jumps |
| `check-computer`, `check-command` | A laptop: the rail, the two halves (on the same edges from Talk to home), the dialogs, a mouse, a keyboard, ⌘K |
| `check-room`, `check-score` | The games' rooms, played to Stop; the score arriving, on a slow phone |
| `check-targets`, `check-type`, `check-text-size`, `check-gaps`, `check-a11y` | Everything pressed is 44, nothing is too small or cut, and it holds with a phone's text turned up |
| `check-every-sheet` | Every sheet, opened: the page behind it out of reach |
| `check-take-outcomes`, `check-in-transit`, `check-awake`, `check-send` | No recording is ever lost, and each failure says what happened |
| `check-ai-consent`, `check-privacy-data`, `check-deleted` | Nothing is sent before a yes; what is deleted never comes back |
| `check-onboarding`, `check-auth-onboard`, `check-signup-existing`, `check-apple-signin`, `check-social-signup`, `check-gate`, `check-letter` | The first run, who is asked for an account, every way on to one, and the quiet after the support line (`ONLY=heavy,praise`) |
| `check-offline` (a production build) | With no network: the recorder from anywhere, each recording sent once it is back |
| `check-app-money` (a production build, and one with `NEXT_PUBLIC_CHECKOUT_OPEN=1`) | Prices, plans, nothing of the web's in the app |
| `check-sheet-touch` | A finger on the sheets: a pull closes one, but not one that began with it scrolled |
| `check-native-reminders`, `check-reminder-ask` | Who is asked, and what rings |
| `look-safari` (on GitHub's Mac: push it, or run **Safari** from Actions) | A camera and not a gate: every page and sheet, the first run and a whole recording in Safari's engine, beside Chrome's |
| `check-testers-sql`, `check-apple-sql` | Every migration, run on Postgres: who can read and write what |

## 11. Traps

1. **`next build` writes over the folder `next dev` is serving.** Build with `NEXT_DIST_DIR=.next-build`.
2. **A read that failed is not an empty one.** It is `null` or thrown, never `[]`, 0 or "free plan": those are screens that lie. Nor is it "nobody": who somebody is, is the session their phone holds (`sessionState`, `lib/auth.ts`), and only the server's word ends it (`sessionOver`). For the id alone ask `phoneAccount` (`lib/phone-session.ts`): with no signal the auth client can take half a minute to say null.
3. **Supabase returns 1,000 rows at most and says nothing.** Page what can grow, as `fetchRepSpine` does.
4. **`reps.lesson_id` has nine shapes** (`lesson:…`, `topic:…`, `game:…`, `boss:…`, `practice:…`, `hostile-take`, `upload`, and two from the old road), and old rows keep theirs. Read them through `lib/log.ts` and `lib/life.ts`.
5. **A day is the person's own.** Use `dayKey` (`lib/days.ts`), never a UTC date.
6. **`public/sw.js` serves files from the phone first, on localhost too.** A file changed at its old path reaches nobody until `CACHE` goes up.
7. **The app is the site, on whatever build that phone still has.** Ask the shell what it can do before calling anything native.
8. **`next dev` is not the app.** Speed, everything about `public/sw.js`, and `check-app-money` are only true on a production build.
9. **Headless Chromium says notifications are denied, and has no voice.** Give a page its state before it opens (`scripts/phone.mjs`).
10. **What the layout puts in the head must come from a plain module**, never a "use client" one: that broke one load in fifty (`lib/theme-boot.ts`). Code fetched late may never come: a sheet goes through `late` (`components/ui/Late.tsx`).
11. **`localStorage` can throw at its own name** where a browser blocks a site's data. Keep things through `phoneStore`, `tabStore` and `openStore` (`lib/store.ts`); `lib/store.test.ts` finds what goes round them.
12. **With less motion on, every change has a 1ms transition**, so a size read as it is set is the old one. What is measured has `transition: none`.
13. **A `:has()` inside a `:has()` takes its whole rule with it, and says nothing** (`lib/css-has.test.ts`).
14. **A page the server draws must not import `lib/games-menu.ts` or `lib/home.ts`.** They reach React's hooks, and every page answers 500.
15. **Safari is on GitHub's Mac and not here** (`.github/workflows/safari.yml`; a line `look: pages moves` in a commit says which parts), and it is the newest one. For the older: up to iOS 26, 100% of a height a column shares out is none. Up to 18.1 an angle of `vw` or `cqw` is infinite, and a list over its room is centred. `dvh` moves as the bars go: `svh` (`lib/safari-css.test.ts`).
