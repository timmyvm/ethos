# Checklist: every state of the app, one row each

**Ticked 23 Dec 2026, in the new look: 358 looked at, 13 gone, 3 open.** Two came on 24 Dec, both looked at (375, 376). `[x]` is a state somebody looked at in a picture, `gone` one that no longer exists, `[ ]` one nobody has looked at yet: 149, 150 and 374. Ticked with a part of it still unseen: 82, 83, 84, 96, 152, 242, 263, 291, 313, 332, 346, 349 and 360. 361 and 370 to 372 were drawn on a computer and never seen on a phone. The Component and Camera columns are the old look's: where a screen is drawn now, and its camera, is the table in STATE.md.

Read at commit 3b7dcef, 23 Dec 2026. One line a state, so the redesign can be ticked off. All 45 routes are in it. Nothing in the repo was changed. This was written from the code; I looked at none of these states on a screen, and I ran no camera, test or gate.

**374 rows.** 243 have a camera in `scripts/`. 38 have only a scratch camera from this audit, which will vanish with the scratch folder. **93 have none.** 31 are in no map at all (marked **new**).

Rows with no camera: 18 29 34 36 43 45 47 48 49 50 51 54 55 57 59 60 62 70 78 83 87 91 104 107 109 110 111 112 113 116 117 119 121 122 124 126 127 130 131 132 139 140 144 145 148 149 150 151 162 169 177 196 200 205 207 215 219 229 230 232 233 242 249 255 262 263 273 277 285 286 287 288 296 300 302 313 316 319 320 325 327 332 350 358 359 360 363 367 368 369 371 372 374.

## How to read it

- **Component**: where the state is drawn (path from /home/user/ethos). Where a state is chosen in `lib/`, that line.
- **Camera**: the script in /home/user/ethos/scripts and its scene. `look.mjs` scenes marked "before" already have a photograph in (session scratch, not kept) before. A scene name in brackets after a camera with "none" means that part of the row still has no picture.
- **scratch cam.mjs** is (session scratch, not kept) audit/overlays-work/cam.mjs; **first-run.mjs** and **after-walk.mjs** are in (session scratch, not kept) audit/tmp-onboarding. Copy the ones worth keeping into `scripts/`.
- **Map**: which audit file describes it. OV = overlays.md row, ON = onboarding.md section or step, TP = tabs-pages.md section, RR = record-results.md section, PR = pressables.md, TG = tests-gates.md. "component only" = a map names the component and not this state.
- Two routes draw nothing: `/path` goes to `/lessons` and `/words` goes to `/say`. The 17 route layouts draw nothing but the consent sheet (rep, hostile, say, upload); the root one holds the tab bar, the splash, the sign-in note and the Google cover.

Trap: headless Chromium says notifications are "denied", so stub that before photographing any result or the Notifications page.

## The table

### A. First run and age

| # | Done | Screen or state | Route or trigger | Component | Camera | Map |
|---|---|---|---|---|---|---|
| 1 | [x] | Room: the door | /welcome, fresh device | `components/room/Room.tsx:959` | look-welcome room-door; look-room 01; before/welcome | ON 0 |
| 2 | [x] | Room: the hold filling, stepping in | press Hold to step in | `components/room/Room.tsx:361` | look-room 02, 03 | ON 0 |
| 3 | [x] | Room: he speaks (open, push, why, verdict), Skip at top right | in the scene | `components/room/Room.tsx:1025` | look-room 04 to 13 | ON 0 |
| 4 | [x] | Room: Your turn bar with its live meter and Done | mic open in the scene | `components/room/Room.tsx:1043` | look-room 08, 11 | ON 0 |
| 5 | [x] | Room: the ending sheet, Demos steps in (heard, and with no mic) | end of the scene | `components/room/Room.tsx:1082` | look-room 14 to 16 | OV 19 |
| 6 | gone | Room: hand-off to the name | Next on the ending | `components/room/Room.tsx:1071` | look-room 16 | component only |
| 7 | [x] | Name: empty | step 1 | `app/welcome/page.tsx:1178` | look-welcome; look-intro-pop; before/welcome | ON 1 |
| 8 | [x] | Name: typed, Demos replies, Next lit | type a name | `app/welcome/page.tsx:1229` | look-welcome -answered; before/welcome | ON 1 |
| 9 | [x] | Age: rows, nothing picked | step 2 | `app/welcome/page.tsx:1276` | look-welcome; before/welcome | ON 2 |
| 10 | [x] | Age: answered, reply in the bubble | tap a row | `app/welcome/page.tsx:1446` | look-welcome -answered; before/welcome | ON 2 |
| 11 | [x] | Age: Under 16 picked (no reply, Next leads out) | tap Under 16 | `app/welcome/page.tsx:539` | scratch only: first-run.mjs 20 | ON 2 |
| 12 | [x] | Under 16: the stop, in the walk | Next after Under 16, or ethos.under16 set | `app/welcome/page.tsx:759` | scratch only: first-run.mjs 21 | OV 20 |
| 13 | [x] | Pains: none, one, and three picked (the rest grey) | step 3 | `app/welcome/page.tsx:1240` | look-welcome (none and answered); before/welcome | ON 3 |
| 14 | [x] | Level: none and answered | step 4 | `app/welcome/page.tsx:1276` | look-welcome; before/welcome | ON 4 |
| 15 | [x] | Crafting: ticking, then done | step 5 | `app/welcome/page.tsx:1022` | before/welcome/crafting; look-welcome crafting | OV 21 |
| 16 | gone | Plan, on the walk (Next, or Start with an account) | step 6 | `app/welcome/page.tsx:643` | before/welcome/plan | ON 6 |
| 17 | gone | Plan, opened from You to edit (no bar, Done, back runs through the questions) | /welcome?step=plan | `app/welcome/page.tsx:713` | look-icons-flat-a welcome-plan | ON 8 (door only) |
| 18 | gone | A question opened from You (the road never taken) | /welcome?step=ageBand | `app/you/page.tsx:1292` | **none** | **new** |
| 19 | gone | Shake to promise: ask, sinking, shaken, done | end of the plan | `components/ShakePact.tsx:209` | look-pact; before/welcome/pact | OV 15 |
| 20 | [x] | Account ask: web (Google, email) | step 7 | `app/welcome/page.tsx:778` | before/welcome/account; look-intro-pop account | ON 7 |
| 21 | [x] | Account ask: iPhone app (Apple over Google) | step 7, app shell | `app/welcome/page.tsx:876` | check-apple-signin | ON 7 |
| 22 | [x] | Account ask: inside another app's browser (email is the main tap) | Instagram user agent | `app/welcome/page.tsx:895` | check-social-signup instagram-account-ask | OV 35 |
| 23 | [x] | Account ask: Apple or Google refused | provider error | `app/welcome/page.tsx:871` | check-apple-signin welcome-refused | OV 63 |
| 24 | [x] | Opening Google…, held while the browser leaves | tap Continue with Google | `app/welcome/page.tsx:857` | check-google-return welcome-return (after it comes back) | OV 86 |

### B. Sign in, sign up, links

| # | Done | Screen or state | Route or trigger | Component | Camera | Map |
|---|---|---|---|---|---|---|
| 25 | [x] | Sign up, empty | /signup | `components/AuthForm.tsx:424` | look.mjs signup; before | TP 4.10 |
| 26 | [x] | Sign in, empty | /signin | `components/AuthForm.tsx:424` | look.mjs signin; before | TP 4.10 |
| 27 | [x] | Both, in the iPhone app with Apple's button | app shell | `components/AppleButton.tsx:147` | check-apple-signin | TP 4.10 |
| 28 | [x] | Both, inside another app's browser | Instagram user agent | `components/AuthForm.tsx:656` | check-social-signup | OV 35 |
| 29 | [x] | Loading: the form's held shape | session being read | `components/AuthForm.tsx:335` | **none** | OV 84 |
| 30 | [x] | "On this device" tile: a guest's recordings and streak over the form | guest with recordings | `components/AuthForm.tsx:434` | check-signup-existing guest-recordings | TP (word only) |
| 31 | [x] | Password field: outline closing as you type, Show and Hide | type a password | `components/NewPassword.tsx:34` | check-show-password (Show, Hide) | TP 4.10 |
| 32 | [x] | Under 16 on sign up | ethos.under16 set | `components/AuthForm.tsx:338` | scratch only: first-run.mjs 22 | OV 20 |
| 33 | [x] | Error: wrong email or password | sign in fails | `components/AuthForm.tsx:626` | scratch only: cam.mjs auth | OV 60 |
| 34 | [x] | Error: offline, server down, too many tries | network or 429 | `components/AuthForm.tsx:626` | **none** | OV 60 (generic) |
| 35 | [x] | Error: Apple under its button | Apple fails | `components/AuthForm.tsx:490` | check-apple-signin | OV 60 |
| 36 | [x] | Error: Google under its button | Google fails to open | `components/AuthForm.tsx:514` | **none** | OV 60 |
| 37 | [x] | Email already has an account: note asks for that password in place | sign up with a known email | `components/AuthForm.tsx:628` | check-signup-existing guest-asked | TP (two words) |
| 38 | [x] | Email already has an account: wrong password, with Sign in and Forgot | wrong password there | `components/AuthForm.tsx:626` | check-signup-existing guest-wrong, none-wrong | **new** |
| 39 | [x] | Check your inbox: new account | sign up sent | `components/AuthForm.tsx:349` | scratch only: cam.mjs forgotsent is the reset twin | OV 62 |
| 40 | [x] | Check your inbox: account never confirmed, link sent again | known, unconfirmed email | `components/AuthForm.tsx:353` | check-signup-existing none-unconfirmed | **new** |
| 41 | [x] | Check your inbox: inside another app's browser (no filled tap) | Instagram user agent | `components/AuthForm.tsx:393` | check-social-signup instagram-inbox | **new** |
| 42 | [x] | Forgot: the form | /auth/forgot | `app/auth/forgot/page.tsx:89` | look.mjs forgot; before | TP 4.10 |
| 43 | [x] | Forgot: error | send fails | `app/auth/forgot/page.tsx:109` | **none** | OV 60 |
| 44 | [x] | Forgot: sent | after Send | `app/auth/forgot/page.tsx:51` | scratch only: cam.mjs forgotsent | OV 62 |
| 45 | [x] | Reset: checking the link | /auth/reset, first 400 ms | `app/auth/reset/page.tsx:49` | **none** | **new** |
| 46 | [x] | Reset: pick a new password | link good | `app/auth/reset/page.tsx:171` | look.mjs reset; before | TP 4.10 |
| 47 | [x] | Reset: pick your password (first=1, the emailed first password) | /auth/reset?first=1 | `app/auth/reset/page.tsx:124` | **none** | **new** |
| 48 | [x] | Reset: link expired (two wordings) | dead link | `app/auth/reset/page.tsx:145` | **none** | OV 62 |
| 49 | [x] | Reset: error in the box | save fails | `app/auth/reset/page.tsx:196` | **none** | OV 60 |
| 50 | [x] | Reset: saved / It's yours | after Save | `app/auth/reset/page.tsx:129` | **none** | OV 62 |
| 51 | [x] | Callback: Signing you in… / Confirming… | /auth/callback | `app/auth/callback/page.tsx:189` | **none** | OV 61 |
| 52 | [x] | Callback: You're in | session made | `app/auth/callback/page.tsx:205` | check-auth-onboard 06, 07 | OV 61 |
| 53 | [x] | Callback: You're confirmed, now open the app (no tap) | app's email link opened in Safari | `app/auth/callback/page.tsx:195` | check-apple-signin callback-from-app-safari | OV 61 |
| 54 | [x] | Callback: Email changed | email link | `app/auth/callback/page.tsx:211` | **none** | OV 61 |
| 55 | [x] | Callback: Google is linked | link from Settings | `app/auth/callback/page.tsx:211` | **none** | OV 61 |
| 56 | [x] | Callback: Google sign-in didn't finish | cancelled at Google | `app/auth/callback/page.tsx:243` | check-google-return callback-cancelled | OV 61 |
| 57 | [x] | Callback: Google didn't link | cancelled, from Settings | `app/auth/callback/page.tsx:231` | **none** | OV 61 |
| 58 | [x] | Callback: That Google account already has Ethos (and its error line) | identity exists | `app/auth/callback/page.tsx:318` | check-google-return callback-taken | OV 61 |
| 59 | [x] | Callback: That Google account has its own Ethos account | identity exists, from Settings | `app/auth/callback/page.tsx:267` | **none** | OV 61 |
| 60 | [x] | Callback: One more link | half of an email change | `app/auth/callback/page.tsx:283` | **none** | OV 61 |
| 61 | [x] | Callback: That link has expired | otp_expired | `app/auth/callback/page.tsx:295` | scratch only: cam.mjs auth | OV 61 |
| 62 | [x] | Cover: That Google account already has Ethos. Signing you in… | any page | `components/GoogleTakenSwitch.tsx:75` | **none** | OV 23 |
| 63 | [x] | Note on arrival: signed in, account created | first page after sign in | `components/AuthNote.tsx:39` | look-auth-note | OV 30 |

### C. Today

| # | Done | Screen or state | Route or trigger | Component | Camera | Map |
|---|---|---|---|---|---|---|
| 64 | [x] | Open day: the practice card with Start and Another topic | / | `components/home/HomeHero.tsx:189` | look.mjs today; look-today-cards; before | TP 4.1 |
| 65 | [x] | Spoken day: One more, trait chip, tactic, spin, difficulty | a take today | `components/home/HomeHero.tsx:240` | look-today-cards states spoken; look-two-second today | TP 4.1 |
| 66 | [x] | First ever day | no recordings | `app/page.tsx:733` | look-today-cards day-zero; LOOK_FRESH=1 look.mjs today | OV 88 |
| 67 | [x] | Back after a gap: Welcome back | a missed day | `lib/home.ts:409` | look-comeback; look-streak repair | TP 4.1 |
| 68 | gone | Tactic opened on the card | tap the tactic | `components/home/HomeHero.tsx:257` | look-two-second today | component only |
| 69 | [x] | Another topic: the roulette, turning and landed | tap Another topic or spin | `components/home/HomeHero.tsx:341` | look-topics reroll | TP 4.1 |
| 70 | gone | Difficulty list open (and its "Up to 2 at a time") | tap the sliders | `components/ModPicker.tsx:78` | **none** | OV 99 |
| 71 | [x] | Loading: card, chip, foot | reads in flight | `components/home/HomeHero.tsx:207` | scratch only: cam.mjs skeletons | OV 74 |
| 72 | [x] | Numbers didn't load, and the streak chip with a dash | read fails | `app/page.tsx:722` | check-in-transit g; scratch cam.mjs repfail | OV 58 |
| 73 | gone | Hostile row: rounds left, one left, at the cap | fixtures | `components/home/ModeRows.tsx:59` | look-today-cards hostile-cap, hostile-one-left | TP 4.1 |
| 74 | [x] | Weekly boss row: open, done this week | fixtures | `components/home/ModeRows.tsx:105` | look-today-cards boss-done | TP 4.1 |
| 75 | [x] | A kept take row: Recording kept | left the recorder after 10 s | `components/home/ModeRows.tsx:43` | look-kept | OV 41 |
| 76 | [x] | A waiting take row, five lines (send now, offline, needs your yes, sending, failed) and its Delete | outbox holds a take | `components/home/ModeRows.tsx:75` | check-in-transit c, e | OV 41 |
| 77 | [x] | A freeze covered a quiet day | freeze spent | `app/page.tsx:857` | look-icons-flat-a today-freeze | OV 32 |
| 78 | [x] | Guest: N recordings live only in this browser | guest whose email link is on its way | `app/page.tsx:885` | **none** (LOOK_GUEST=1 does not reach it) | OV 34 |
| 79 | gone | Foot: two figures | any recordings | `components/home/TodayFoot.tsx:20` | look-today-cards scrolled | TP 4.1 |
| 80 | [x] | Toast: Take deleted, Undo | delete a waiting take | `app/page.tsx:910` | check-in-transit j-today-deleted | OV 27 |
| 81 | [x] | Toast: Recording kept until you agree, Agree | Not now on the consent sheet | `components/AiConsentKept.tsx:41` | check-ai-consent today-kept; check-in-transit f | OV 28 |
| 82 | [x] | Toast: Your 0:34 recording scored 665 (one, unscored, several) | held take lands | `components/OutboxRetry.tsx:121` | check-in-transit i-today-landed | OV 29 |
| 83 | [x] | Toast: ...so it wasn't kept (no speech heard, or unreadable): a loss said in the good-news toast | held take refused for good | `lib/rep-outbox.ts:252` | **none** | **new** |
| 84 | [x] | Tester's tile, ten asks: send, record, answer, done, last, over, soon, paused, wait, unknown | tester row | `components/tester/TestTile.tsx:278` | look-presence (needs its own dates) | OV J (tile named) |

### D. Lessons, a lesson, a unit, a trait

| # | Done | Screen or state | Route or trigger | Component | Camera | Map |
|---|---|---|---|---|---|---|
| 85 | [x] | Lessons: some done, Up next card, focus aside | /lessons | `app/lessons/page.tsx:122` | look.mjs lessons; before | TP 4.2 |
| 86 | [x] | Lessons: none done | no recordings | `app/lessons/page.tsx:153` | LOOK_FRESH=1 look.mjs lessons | OV 95 |
| 87 | [x] | Lessons: all fifteen done (no Up next) | 45 practices | `app/lessons/page.tsx:153` | **none** | TP 4.2 |
| 88 | [x] | Lessons: loading | read in flight | `app/lessons/page.tsx:148` | scratch only: cam.mjs skeletons | OV 75 |
| 89 | [x] | Lessons: Your progress didn't load | read fails | `app/lessons/page.tsx:145` | scratch only: cam.mjs repfail | OV 58 |
| 90 | [x] | One lesson: not started, part way | /lessons/[id] | `app/lessons/[id]/page.tsx:234` | look.mjs lesson; look-lessons-pool | TP 4.3 |
| 91 | [x] | One lesson: done (Run it again, Encores count too) | 3 of 3 | `app/lessons/[id]/page.tsx:317` | **none** | TP 4.3 |
| 92 | [x] | One lesson: loading (a grey tap with no words) | read in flight | `app/lessons/[id]/page.tsx:332` | scratch only: cam.mjs skeletons | OV 75 |
| 93 | [x] | One lesson: failed (line in place of the tap) | read fails | `app/lessons/[id]/page.tsx:323` | scratch only: cam.mjs repfail | OV 58 |
| 94 | gone | Unit intro: No fillers | /lesson/filler | `app/lesson/[unit]/page.tsx:78` | look.mjs unit; before | TP 4.4 |
| 95 | [x] | Trait 1 of 6: the ring, percentile, Why it matters | /practice/[trait] | `app/practice/[trait]/page.tsx:225` | look.mjs practice; look-shift lesson-1-name | RR 4.15 |
| 96 | [x] | Trait 1, no recording yet (Record once to place this trait), reading, and failed | no reading | `app/practice/[trait]/page.tsx:270` | scratch only: cam.mjs repfail (failed only) | OV 58 (failed only) |
| 97 | [x] | Trait 2 of 6: Why it matters, The part people miss | next | `app/practice/[trait]/page.tsx:285` | look-shift lesson-2-why; look-restarts trait-why | **new** |
| 98 | [x] | Trait 3 of 6: The technique | next | `app/practice/[trait]/page.tsx:311` | look-shift lesson-3-how | **new** |
| 99 | [x] | Trait 4 of 6: Same words, moved (only traits with an example) | next | `app/practice/[trait]/page.tsx:333` | look-shift lesson-4-example | **new** |
| 100 | [x] | Trait 5 of 6: Sixty seconds, Record | next | `app/practice/[trait]/page.tsx:357` | look-shift lesson-5-practice | **new** |
| 101 | [x] | Trait 6 of 6: after the take (up 26, measured again, no reading yet), the ring moves, the next trait's card | /practice/[trait]?done=1 | `app/practice/[trait]/page.tsx:376` | look-shift lesson-6-after | **new** |

### E. Practice, the boss, Hostile, upload

| # | Done | Screen or state | Route or trigger | Component | Camera | Map |
|---|---|---|---|---|---|---|
| 102 | [x] | Practice: free account | /games | `app/games/page.tsx:293` | look.mjs games; before | TP 4.5 |
| 103 | [x] | Practice: Premium, a grid of tiles with levels, bests, Mastered | plan code | `app/games/page.tsx:447` | LOOK_PLAN=code LOOK_GAMES=1 look.mjs games | TP 4.5 |
| 104 | [x] | Practice: today's free game spent (Next in…) | played today | `app/games/page.tsx:472` | **none** | TP 4.5 |
| 105 | [x] | Practice: boss done this week | boss taken | `app/games/page.tsx:330` | look-boss-log practice-taken | TP 4.5 |
| 106 | [x] | Practice: plan loading | read in flight | `app/games/page.tsx:434` | scratch only: cam.mjs skeletons | OV 76 |
| 107 | [x] | Practice: Your plan didn't load | profile read fails | `app/games/page.tsx:431` | **none** | OV 58 |
| 108 | [x] | Boss: this week's topic, spins left | /boss | `app/boss/page.tsx:274` | look.mjs boss; look-boss-log boss-earned; before | RR 4.15 |
| 109 | [x] | Boss: Spin turning, and no spins left (opens the paywall) | tap Spin | `app/boss/page.tsx:323` | **none** | **new** |
| 110 | [x] | Boss: taken this week (free): "It resets Monday" and See your take | boss taken, free plan | `app/boss/page.tsx:315` | **none** | **new** |
| 111 | [x] | Boss: Pick a topic open: search field and topic chips | Premium | `app/boss/page.tsx:377` | **none** | **new** |
| 112 | [x] | Boss: no topic by that name | search a non-topic | `app/boss/page.tsx:426` | **none** | OV 93 |
| 113 | [x] | Boss: reading, the 90 second clock over the points | Start reading | `app/boss/page.tsx:459` | **none** (look-glance boss walks through it and saves nothing) | RR 4.15 |
| 114 | [x] | Hostile: the claim and three numbers | /hostile | `app/hostile/page.tsx:768` | look.mjs hostile; look-today-three hostile; before | RR 4.15 |
| 115 | [x] | Hostile: at the cap (dead tap, next round's time, See Premium) | 3 rounds today | `app/hostile/page.tsx:895` | look-today-three hostile cap | **new** |
| 116 | [x] | Hostile: recording, the clock counting down | Record my take | `app/hostile/page.tsx:917` | **none** | RR 4.15 |
| 117 | [x] | Hostile: Demos is chewing on that… / weighing it up… | after Done | `app/hostile/page.tsx:983` | **none** | OV 44 |
| 118 | [x] | Hostile: the question | server asks | `app/hostile/page.tsx:1008` | look-bands question | RR 4.15 |
| 119 | [x] | Hostile: small error box on the claim or the question | too few words, question fails | `app/hostile/page.tsx:1366` | **none** | OV 43 |
| 120 | [x] | Hostile: mic blocked (three places, no Check again) | mic refused | `app/hostile/page.tsx:858` | check-awake hostile-mic-blocked | OV 47 |
| 121 | [x] | Hostile: not sent, offline, or server failed | send fails | `app/hostile/page.tsx:1254` | **none** | OV 42 |
| 122 | [x] | Hostile: The verdict didn't come back | verdict fails | `app/hostile/page.tsx:1274` | **none** | OV 42 |
| 123 | [x] | Hostile: verdict, another round left | verdict lands | `app/hostile/page.tsx:1104` | look-hostile verdict | RR 4.15 |
| 124 | [x] | Hostile: verdict, no round left; and a take that did not reach the Log | last round | `app/hostile/page.tsx:1213` | **none** | **new** |
| 125 | [x] | Upload: choose a file | /upload | `app/upload/page.tsx:174` | look.mjs upload; before | RR 4.15 |
| 126 | [x] | Upload: refused (over 4MB, over the minutes, timed out, no answer) | bad file | `app/upload/page.tsx:221` | **none** | OV 65 |
| 127 | [x] | Upload: being scored | file picked | `app/upload/page.tsx:245` | **none** | OV 83 |
| 128 | [x] | Upload: its result (Another file, See the Log) | scored | `app/upload/page.tsx:257` | look.mjs upload-results; look-first-take upload; before | RR 4.15 |
| 129 | [x] | Bench: set up | /calibrate | `app/calibrate/page.tsx:258` | look.mjs calibrate; before | component only |
| 130 | [x] | Bench: opening the camera; camera or engine didn't load | Start the camera | `app/calibrate/page.tsx:294` | **none** | OV 66 |
| 131 | [x] | Bench: live, a take's card, its countdown, its warning | camera on | `app/calibrate/page.tsx:346` | **none** | OV 66 (warning) |
| 132 | [x] | Bench: the Measured table and Proposed constants | takes done | `app/calibrate/page.tsx:383` | **none** | **new** |

### F. The recorder

| # | Done | Screen or state | Route or trigger | Component | Camera | Map |
|---|---|---|---|---|---|---|
| 133 | [x] | Idle: Today's practice | /rep?mode=daily | `app/rep/page.tsx:2795` | look.mjs rep-idle; before | RR 4.1 |
| 134 | [x] | Idle: a lesson, with its modifier row | /rep?lesson=… | `app/rep/page.tsx:3011` | look-glance walks through it; check-gaps rep-idle | RR 4.1 |
| 135 | [x] | Idle: a game, level control and best plaque | /rep?game=… | `app/rep/page.tsx:2989` | look-scored-used game-qa, -rush, -interview, -new | RR 4.1 |
| 136 | [x] | Idle: question hidden until Record, or from memory now | Q&A, no notes | `app/rep/page.tsx:2902` | look-scored-used game-qa | **new** |
| 137 | [x] | Ready: the day's first take, one tactic (closed, open) | &ready=1 | `app/rep/page.tsx:2583` | look-topics ready; look-two-second ready | RR 4.2 |
| 138 | [x] | Ready: yesterday's cue as a warm-up, with Skip | carried cue | `components/rep/CueWarmup.tsx:15` | look-sticks ready, skip | OV 97 |
| 139 | gone | Tip tiles: closed, one open | tap a tile | `components/rep/TipStrip.tsx:75` | **none** | OV 96 |
| 140 | [x] | Voice / Video switch; Video couldn't load, Voice works | web only | `app/rep/page.tsx:3294` | **none** | RR 3 (switch only) |
| 141 | [x] | Line under Record: milestone, streak repair, scored today 1 to 3 | idle | `app/rep/page.tsx:3448` | look-scored-used; look-streak record1, record2 | OV 48 |
| 142 | [x] | Line under Record: stopped too soon | stop inside 1.5 s | `app/rep/page.tsx:3442` | check-take-outcomes short | OV 39 |
| 143 | [x] | Mic is only on while you're recording. Privacy | first take, or Video | `app/rep/page.tsx:3462` | LOOK_FRESH=1 look.mjs rep-idle | ON 10 |
| 144 | [x] | In another app's browser: open in your browser | Instagram user agent | `app/rep/page.tsx:3315` | **none** | OV 35 |
| 145 | [x] | A locked Premium game: Record opens the paywall | free plan | `app/rep/page.tsx:3375` | **none** | RR 3 |
| 146 | [x] | Think time | setting on, tap Record | `app/rep/page.tsx:3048` | scratch only: after-walk.mjs 32 | OV 26 |
| 147 | [x] | Recording: voice (clock, tip, wave, Demos, Stop, Start over) | Record | `app/rep/page.tsx:3084` | look.mjs rep-recording; look-lite rep-live; before | RR 4.4 |
| 148 | [x] | Recording: last ten seconds in rust; the Interview window on the ring | near the cap | `app/rep/page.tsx:3090` | **none** | RR 4.4 |
| 149 | [ ] | Recording: video, your picture with the skeleton, the held counter | Video on | `app/rep/page.tsx:3235` | **none** | RR 4.4 (half a line; no skeleton, no counter) |
| 150 | [ ] | Recording: video, a nudge (thick ring, a line such as Eyes down) | posture drops | `app/rep/page.tsx:3257` | **none** | **new** |
| 151 | [x] | Recording: Demos cuts in (over the wave, beside him, on the video) | Q&A | `components/rep/CutInPill.tsx:22` | **none** | OV 98 |
| 152 | [x] | Mic blocked: steps for the browser, Check again | refused | `components/PermissionHelp.tsx:46` | check-awake mic-blocked-installed (one of seven browser families) | OV 47 |
| 153 | [x] | No mic found | no device | `components/PermissionHelp.tsx:76` | scratch only: cam.mjs nomic | OV 47 |
| 154 | [x] | Wait: just stopped, words in, Demos reading | Stop | `components/rep/ScoringStage.tsx:88` | look-wait 1 to 4 | OV 36 |
| 155 | [x] | Wait: still sending, 0:15 so far | 15 s of nothing | `components/rep/ScoringStage.tsx:228` | look-wait stalled (WAIT_STALL=1); check-in-transit a | OV 37 |
| 156 | [x] | Wait: Try 1 of 4 didn't go through, Next try in 0:28 | send fails | `components/rep/ScoringStage.tsx:243` | check-in-transit b | OV 37 |
| 157 | [x] | Outcome: offline, Waiting for a connection | network gone | `app/rep/page.tsx:3149` | check-take-outcomes offline | OV 38a |
| 158 | [x] | Outcome: the server failed 4 times | 500 | `app/rep/page.tsx:3149` | check-take-outcomes 500 | OV 38b |
| 159 | [x] | Outcome: scoring down | 503 | `app/rep/page.tsx:3149` | check-take-outcomes 503 | OV 38c |
| 160 | [x] | Outcome: today's limit, this hour's limit | 429 | `app/rep/page.tsx:2762` | check-take-outcomes 429-day, 429-hour | OV 38d, e |
| 161 | [x] | Outcome: guest full; signed out | 401, 403 | `app/rep/page.tsx:2773` | check-take-outcomes 401 (guest full: none) | OV 38f, g |
| 162 | [x] | Outcome: needs your yes | Not now on consent, then the take | `app/rep/page.tsx:2781` | **none** | OV 38h |
| 163 | [x] | Outcome: No speech heard in 0:06, Play what the mic caught | 422 unheard | `components/rep/TakePanel.tsx:200` | check-take-outcomes unheard | OV 38i |
| 164 | [x] | Outcome: too long (guest), over 25 MB (account) | 413 | `app/rep/page.tsx:3149` | check-take-outcomes 413, 413-guest | OV 38j |
| 165 | [x] | Outcome: This one can't be scored | 400 | `app/rep/page.tsx:3149` | check-take-outcomes strip; scratch cam.mjs outcome | OV 38k |
| 166 | [x] | Outcome: Only on this screen | storage refused | `app/rep/page.tsx:3149` | check-take-outcomes idb-blocked, idb-stall | OV 38l |
| 167 | [x] | The mic went before Stop, said on the wait and the glance | track ends | `app/rep/page.tsx:4627` | check-take-outcomes lost | OV 40 |
| 168 | [x] | Toast: Take deleted, Undo, under the bar | Delete this take | `app/rep/page.tsx:3497` | check-take-outcomes delete | OV 27 |
| 169 | [x] | Empty page while the recorder's address is read | /rep, first paint | `app/rep/page.tsx:487` | **none** | OV 87 |

### G. After the take: the glance

| # | Done | Screen or state | Route or trigger | Component | Camera | Map |
|---|---|---|---|---|---|---|
| 170 | [x] | Ordinary take: stars, score, delta, Demos's line, door, tap | scored | `app/rep/page.tsx:4907` | look.mjs rep-glance; look-glance daily; before | RR 4.9 |
| 171 | [x] | First take ever (Day 0) | first scored take | `components/RepResult.tsx:1445` | look-glance first, baseline-* | RR 4.9 |
| 172 | [x] | A best, or a level up, on the earned line | record | `components/RepResult.tsx:2189` | look-glance best; look-proof level | RR 4.9 |
| 173 | [x] | Coming back: +3 coins | after a missed day | `components/RepResult.tsx:2011` | look-glance comeback | component only |
| 174 | [x] | Repair: One more keeps a 5-day streak alive | day after a miss | `app/rep/page.tsx:4983` | look-glance repair; look-streak glance1 | RR 3 |
| 175 | [x] | Lesson: practice 1 and 2, with the lesson bar | lesson | `app/rep/page.tsx:4870` | look-glance lesson | RR 4.9 |
| 176 | [x] | Lesson's end: Next lesson, two-line tap | practice 3 | `app/rep/page.tsx:4745` | look-glance lesson3 | RR 3 |
| 177 | [x] | Run it back (close finish) | one slip from a star | `app/rep/page.tsx:4313` | **none** | RR 3 |
| 178 | [x] | Not scored: 12 of 20 words | too few words | `components/RepResult.tsx:1501` | look-glance unscored, short | OV 49 |
| 179 | [x] | Capped: 3 of 3 scored today, See Premium | 4th take | `app/rep/page.tsx:4591` | look-glance capped, capped-early; look-scored-used capped | OV 48 |
| 180 | [x] | Scoring changed note under the delta | first take under new rules | `components/RepResult.tsx:2094` | look-glance rules | component only |
| 181 | [x] | Proof token: a better phrase said, its chip playing | saved swap said | `components/RepResult.tsx:2055` | look-proof; look-say-it-better glance | RR 4.9 |
| 182 | [x] | Tester: How did that feel? before the score | tester | `components/tester/FeltCheck.tsx:20` | look-testers felt; look-presence felt | OV 107 |
| 183 | [x] | Tester: Did 665 feel right?, a note field, saved, failed | tester | `components/tester/MatchCheck.tsx:148` | look-testers results, results-low, results-fail | OV 108 |
| 184 | [x] | Tester: testing is paused, Agree again | older consent | `components/tester/TesterPaused.tsx:17` | look-testers results-paused, log-paused | **new** |
| 185 | [x] | Reminder ask in Demos's bubble: ask, saved, failed, denied, blocked, install | day's first take, later days | `components/rep/ReminderAsk.tsx:305` | look-reminders glance-* | OV 103 |
| 186 | [x] | Short phone: Demos beside his line; under 600 tall no Demos | 375x667, 320x568 | `components/RepResult.tsx:1855` | look-glance (LOOK_SIZES) | RR 4.9 |

### H. After the take: every number, and leaving

| # | Done | Screen or state | Route or trigger | Component | Camera | Map |
|---|---|---|---|---|---|---|
| 187 | [x] | Every number: the sheet, top to foot | tap the door | `components/rep/WholeRecording.tsx:43` | look.mjs rep-sheet; look-glance; before | OV 3 |
| 188 | [x] | ...Records broken cards (Moment, trophy) | a best | `components/Moment.tsx:14` | look-glance best; look-icons-flat-a moment | component only |
| 189 | [x] | ...Accuracy, a boss's take (covered, wrong, never mentioned) | boss | `components/AccuracyCard.tsx:33` | look-glance boss | component only |
| 190 | [x] | ...The round card (Q&A, Speed rush, Interview; won, lost, too short) | game | `components/rep/RoundCard.tsx:44` | look-glance game, game0 | RR B |
| 191 | [x] | ...Hear it back: player, keys, a filler playing, no audio, won't decode | any take | `components/AudioScrubber.tsx:116` | look-pause-moments words-*, stored-silent, stored-broken | component only |
| 192 | [x] | ...Demos's read and Say this instead, saved row | coach ran | `components/RepResult.tsx:842` | look-say-instead sheet | RR 4.10 |
| 193 | [x] | ...The scores, a row opened, pause moments | tap a row | `components/DimensionList.tsx:326` | look-pause-moments two, long; look-restarts sheet-row | OV 102 |
| 194 | [x] | ...Not scored: count and one ledger line | too few words | `components/RepResult.tsx:920` | look-glance short | OV 49 |
| 195 | [x] | ...Presence with the clip and its markers (Premium) | Video take | `components/PresenceCard.tsx:175` | look-glance video | OV 100 |
| 196 | [x] | ...Presence doors (free) | Video take, free | `components/PresenceCard.tsx:42` | **none** | OV 100 |
| 197 | [x] | ...What you said, words marked; nothing was picked up | transcript | `components/InteractiveTranscript.tsx:85` | look-words step (words) | OV 94 |
| 198 | [x] | ...Closing note, level opened, game mastered | lesson or ladder | `components/rep/ClosingNote.tsx:13` | look-plain-words closing | RR B |
| 199 | [x] | A word: filler | tap a word | `components/WordSheet.tsx:314` | look-words sheet-filler; scratch cam.mjs words | OV 4 |
| 200 | [x] | A word: nothing to swap | small word | `components/WordSheet.tsx:325` | **none** | OV 4 |
| 201 | [x] | A word: loading | read in flight | `components/WordSheet.tsx:328` | look-words sheet-word-loading; look-try-instead | OV 4 |
| 202 | [x] | A word: didn't load, and offline | read fails | `components/WordSheet.tsx:361` | look-words sheet-word-failed; look-try-instead sheet-offline | OV 4 |
| 203 | [x] | A word: Try instead rows, Save, Saved | answer lands | `components/WordSheet.tsx:376` | look-words sheet-word, sheet-saved | OV 4 |
| 204 | [x] | A word: Keep it | already right | `components/WordSheet.tsx:335` | look-try-instead sheet-keep | OV 4 |
| 205 | [x] | A word: That didn't save | save fails | `components/WordSheet.tsx:407` | **none** | OV 4 |
| 206 | [x] | AI consent: before scoring, before a round, before a word | server asks | `components/AiConsentGate.tsx:134` | check-ai-consent recorder-sheet, hostile-sheet | OV 5 |
| 207 | [x] | AI consent: Your answer didn't save | Agree fails | `components/AiConsentGate.tsx:210` | **none** | OV 5 |
| 208 | [x] | The support line | words of self-harm | `components/SupportSheet.tsx:18` | scratch only: cam.mjs support | OV 7 |
| 209 | [x] | First reminder sheet: ask, saving, saved, failed, blocked | first take, web only | `components/rep/ReminderAsk.tsx:427` | look-reminders; scratch after-walk.mjs 37 | OV 2 |
| 210 | [x] | Your streak: first day | first take, leaving | `components/StreakMoment.tsx:290` | look-streak first | OV 16 |
| 211 | [x] | Your streak: the count rolls | day's first take, leaving | `components/StreakMoment.tsx:290` | look-streak roll, done | OV 16 |
| 212 | [x] | Your streak: a freeze in the week, a kept day, a long run | freeze, repair | `components/StreakMoment.tsx:290` | look-streak freeze, repair | OV 16 |
| 213 | [x] | Before you go (save your progress) | guest with an email on its way | `app/rep/page.tsx:5080` | look-since-day-one save* | OV 17 |
| 214 | [x] | Since day one: better, worse, flat, no score | free, third day | `app/rep/page.tsx:5184` | look-since-day-one progress* | OV 18 |
| 215 | [x] | Taste paywall after the free game | leaving a free Premium game | `app/rep/page.tsx:4759` | **none** | RR 3 |

### I. The Log and a stored recording

| # | Done | Screen or state | Route or trigger | Component | Camera | Map |
|---|---|---|---|---|---|---|
| 216 | [x] | Daily: number, line, list | /history | `app/history/page.tsx:279` | look.mjs log; look-log-simple daily; before | TP 4.6 |
| 217 | [x] | Daily: falling, and level with your first | score fell | `components/log/LogStage.tsx:117` | look-log-simple falling | component only |
| 218 | [x] | Daily: one recording, Demos on the stage | one take | `components/log/LogStage.tsx:75` | look-log-simple single | TP 4.6 |
| 219 | [x] | Daily: recordings but no score yet | none long enough to score | `components/log/LogStage.tsx:136` | **none** | **new** |
| 220 | [x] | Daily: none | no recordings | `app/history/page.tsx:323` | look-log-simple empty | OV 89 |
| 221 | [x] | Daily: loading | read in flight | `app/history/page.tsx:220` | look-log-simple loading | OV 77 |
| 222 | [x] | Daily: The log didn't load | read fails | `app/history/page.tsx:213` | scratch only: cam.mjs repfail | OV 58 |
| 223 | [x] | Rows: a best, too short, not scored, just landed | list | `components/log/LogRow.tsx:72` | check-in-transit d, h; look-icons-flat-a log-best | TP 4.6 |
| 224 | [x] | Row: the take waiting to send, and Delete | outbox | `app/history/page.tsx:290` | check-in-transit c-log, j-log | OV 41 |
| 225 | [x] | N older recordings, Premium | free, over 7 days | `app/history/page.tsx:368` | look-log-simple daily-scrolled, daily-full | TP 4.6 |
| 226 | [x] | Toasts on the Log: landed, Take deleted | same as Today | `app/history/page.tsx:402` | check-in-transit d | OV 27, 29 |
| 227 | [x] | Games: both lists | ?view=games | `components/log/GamesLog.tsx:73` | look-boss-log log-games; look-log-simple games | TP 4.6 |
| 228 | [x] | Games: nothing yet | no rounds | `components/log/GamesLog.tsx:130` | look-boss-log log-games-empty | OV 90 |
| 229 | [x] | Games: loading | read in flight | `components/log/GamesLog.tsx:181` | **none** | OV 77 |
| 230 | [x] | Games: Your games didn't load | read fails | `components/log/GamesLog.tsx:68` | **none** | OV 57 |
| 231 | [x] | Stored recording: coached, uncoached, capped | /rep/[id] | `app/rep/[id]/page.tsx:310` | look.mjs rep-detail; look-log-plain; before | RR 4.14 |
| 232 | [x] | Stored: too short to score | unscored take | `components/RepResult.tsx:1978` | **none** | OV 49 |
| 233 | [x] | Stored: with video numbers (Premium, free, loading) | Video take | `app/rep/[id]/page.tsx:405` | **none** | OV 81 (loading) |
| 234 | [x] | Stored: loading | read in flight | `app/rep/[id]/page.tsx:480` | scratch only: cam.mjs skeletons | OV 81 |
| 235 | [x] | Stored: This recording didn't load | read fails | `app/rep/[id]/page.tsx:162` | scratch only: cam.mjs repfail | OV 55 |
| 236 | [x] | Stored: isn't in your Log | unknown id | `app/rep/[id]/page.tsx:193` | scratch only: cam.mjs missing | OV 56 |

### J. Say it better

| # | Done | Screen or state | Route or trigger | Component | Camera | Map |
|---|---|---|---|---|---|---|
| 237 | [x] | The page: due, now say, learning | /say | `app/say/page.tsx:230` | look-say-it-better page | RR 4.15 |
| 238 | [x] | The page: nothing due | all learned today | `app/say/page.tsx:246` | look-say-it-better page-dry | OV 91 |
| 239 | [x] | The page: nothing saved | new account | `app/say/page.tsx:214` | look-say-it-better page-new | OV 91 |
| 240 | [x] | The page: loading | read in flight | `app/say/page.tsx:198` | scratch only: cam.mjs skeletons | OV 82 |
| 241 | [x] | The page: didn't load | read fails | `app/say/page.tsx:196` | scratch only: cam.mjs repfail | OV 57 |
| 242 | [x] | A swap that didn't come off, or didn't come back | remove or Undo fails | `app/say/page.tsx:260` | **none** | OV 58 |
| 243 | [x] | A swap's sheet, with Remove | tap a row | `components/say/SwapSheet.tsx:61` | look-say-it-better sheet | OV 6 |
| 244 | [x] | Toast: removed, Undo | Remove | `app/say/page.tsx:380` | look-say-it-better undo | OV 27 |
| 245 | [x] | Test: ask, recording, checking | /say/test | `app/say/test/page.tsx:398` | look-say-it-better walk | OV 45 |
| 246 | [x] | Test: said it, not said, shown instead | an answer | `app/say/test/page.tsx:466` | look-say-it-better walk | OV 45 |
| 247 | [x] | Test: not heard; offline; failed; too many lines | send fails | `app/say/test/page.tsx:517` | look-say-it-better unheard, offline (failed, limited: none) | OV 45 |
| 248 | [x] | Test: mic blocked | refused | `app/say/test/page.tsx:507` | look-say-it-better blocked | OV 45 |
| 249 | [x] | Test: loading a line | read in flight | `app/say/test/page.tsx:457` | **none** | OV 82 |
| 250 | [x] | Test: how you did, Demos and the list | last line | `app/say/test/page.tsx:312` | look-say-it-better walk | RR 4.15 (none) |
| 251 | [x] | Test: nothing to test today | none due | `app/say/test/page.tsx:368` | scratch only: cam.mjs empties | OV 92 |
| 252 | [x] | Test: didn't load (its Try again does nothing) | read fails | `app/say/test/page.tsx:368` | scratch only: cam.mjs sayretry | OV 46 |

### K. You and the Shop

| # | Done | Screen or state | Route or trigger | Component | Camera | Map |
|---|---|---|---|---|---|---|
| 253 | [x] | You: free account | /you | `app/you/page.tsx:612` | look.mjs you; look-you-card card; before | TP 4.7 |
| 254 | [x] | You: Premium, nine traits | plan | `app/you/page.tsx:867` | LOOK_PLAN=active3 look.mjs you | TP 4.7 |
| 255 | [x] | You: guest, Save your progress | guest whose email link is on its way | `app/you/page.tsx:802` | **none** (LOOK_GUEST=1 does not reach it) | OV 34 |
| 256 | [x] | You: day one | no recordings | `app/you/page.tsx:612` | LOOK_FRESH=1 look.mjs you | OV 95 |
| 257 | [x] | You: loading | reads in flight | `app/you/page.tsx:829` | scratch only: cam.mjs skeletons | OV 78 |
| 258 | [x] | You: Your numbers didn't load | read fails | `app/you/page.tsx:604` | scratch only: cam.mjs repfail | OV 58 |
| 259 | [x] | Name: editing (field, Save, Cancel), none yet (Add your name), didn't save | pencil | `app/you/page.tsx:640` | look-you-card none (editing, failed: none) | TP 4.7 |
| 260 | [x] | Your XP didn't load; Level with a dash | XP read fails | `app/you/page.tsx:755` | scratch only: cam.mjs profilefail | OV 58 |
| 261 | [x] | Level climbing after a take | XP since last visit | `app/you/page.tsx:725` | look-trait-xp | component only |
| 262 | [x] | Photo: saving (dimmed) | photo picked | `components/you/Avatar.tsx:47` | **none** | component only |
| 263 | [x] | Photo problems, five lines with their door | upload fails | `components/picture/PictureChoices.tsx:83` | **none** | OV 67 |
| 264 | [x] | Your picture, the sheet | tap the coin | `components/picture/PictureChoices.tsx:105` | look-picture; look-you-card photo sheet | OV 13 |
| 265 | gone | The road card: made, or invited | introduction done or not | `app/you/page.tsx:1289` | look-boss-log you-road (made) | TP 4.7 |
| 266 | [x] | Trait rows: levels, Not yet, 4 more traits | any | `app/you/page.tsx:848` | look-levels rows; look-levels-edges | TP 4.7 |
| 267 | [x] | A trait's sheet: taught, untaught, Not yet | tap a row | `app/you/page.tsx:1350` | look-levels sheets; look-trait-xp | OV 1 |
| 268 | [x] | Earned: badges earned, not earned yet, the fold | any | `app/you/page.tsx:959` | look.mjs you | TP 4.7 |
| 269 | [x] | Say it better card: due, dry, new | any | `components/say/SayCard.tsx:59` | look-say-it-better you, you-dry, you-new | OV 91 |
| 270 | [x] | Say it better card: loading, didn't load | read | `components/say/SayCard.tsx:70` | scratch only: cam.mjs skeletons, repfail | OV 58, 82 |
| 271 | [x] | Plan slot: free door; Premium from a code, Explore | plan | `app/you/page.tsx:1105` | look-you-card premium; look.mjs you | TP 4.7 |
| 272 | [x] | Plan slot: web plan card (price, floor, ending, declined, pending) | LOOK_PLAN | `components/premium/PlanCard.tsx:130` | LOOK_PLAN=… look.mjs you | TP 4.7 |
| 273 | [x] | Plan slot: App Store plan card (renews, trial, ending, declined) | apple plan | `components/premium/PlanCard.tsx:186` | **none** | TP 4.7 (six variants counted) |
| 274 | [x] | Plan slot: loading; Premium didn't load | plan read | `app/you/page.tsx:1091` | scratch only: cam.mjs skeletons, profilefail | OV 58, 78 |
| 275 | [x] | Plan slot: back from paying, switching, slow, on | ?checkout=done | `components/premium/Moments.tsx:36` | look.mjs checkout-return; before | OV 25 |
| 276 | [x] | Shop: buy, short of the price, owned, worn, freezes full | /shop | `app/shop/page.tsx:284` | look.mjs shop; look-picture shop; before (full: none) | TP 4.8 |
| 277 | [x] | Shop: buying, the other doors shut | tap Buy | `app/shop/page.tsx:371` | **none** | OV 86 |
| 278 | [x] | Shop: the note, bought and failed in the same card | Buy lands | `app/shop/page.tsx:243` | scratch only: cam.mjs shopnote (failed) | OV 31 |
| 279 | [x] | Shop: loading | ledger read | `app/shop/page.tsx:257` | scratch only: cam.mjs skeletons | OV 79 |
| 280 | [x] | Shop: Your coins didn't load, and the dash for a balance | ledger fails | `app/shop/page.tsx:252` | scratch only: cam.mjs profilefail | OV 57 |

### L. Premium and money

| # | Done | Screen or state | Route or trigger | Component | Camera | Map |
|---|---|---|---|---|---|---|
| 281 | [x] | Web paywall: at rest | any Premium door | `components/Paywall.tsx:256` | look.mjs paywall; before | OV 10 |
| 282 | [x] | Web paywall: the stair at another month, and at its end | tap or drag the stair | `components/premium/Stair.tsx:71` | look.mjs paywall-scrub, -end; before | OV 10 |
| 283 | [x] | Web paywall: invite code, empty, wrong, unlocking | I have a code | `components/Paywall.tsx:870` | look.mjs paywall-code (wrong: none); before | OV 10 |
| 284 | [x] | Web paywall: busy, error, needs an account | Start | `components/Paywall.tsx:950` | look.mjs paywall-busy, -error, -account (needs checkout on) | OV 10 |
| 285 | [x] | Web paywall: a plan held for its card (unpaid, pending) | already has a broken plan | `components/Paywall.tsx:945` | **none** | OV 10 |
| 286 | [x] | Web paywall: You're in | unlocked | `components/Paywall.tsx:766` | **none** | OV 10 |
| 287 | [x] | App: this build sells nothing | old build | `components/Paywall.tsx:752` | **none** | OV 10 |
| 288 | gone | App: v1 sheet on StoreKit (only with v2 off) | rollback flag | `components/Paywall.tsx:803` | **none** (check-app-money holds its HTML, saves no picture) | OV 10 |
| 289 | [x] | App paywall: loading | StoreKit answering | `components/premium/AppSheetV2.tsx:1034` | look-paywall-v2 loading | OV 9 |
| 290 | [x] | App paywall: three plans, trial and no trial | plans land | `components/premium/AppSheetV2.tsx:1112` | look-paywall-v2 plans-*, trial, no-trial, trial-denied | OV 9 |
| 291 | [x] | App paywall: Questions, one open | tap a question | `components/premium/AppSheetV2.tsx:936` | look-paywall-v2 question-* | OV 102 |
| 292 | [x] | App paywall: no product; purchase failed; test build | store errors | `components/premium/AppSheetV2.tsx:755` | look-paywall-v2 no-product, failed, test-only | OV 9 |
| 293 | [x] | App paywall: waiting for approval | Ask to Buy | `components/premium/AppSheetV2.tsx:777` | look-paywall-v2 pending | OV 9 |
| 294 | [x] | App paywall: restoring, nothing to restore | Restore | `components/premium/AppSheetV2.tsx:821` | look-paywall-v2 restoring, restore-none | OV 9 |
| 295 | [x] | App paywall: kept, Check again, Checking | Apple took it, Ethos hasn't confirmed | `components/premium/AppSheetV2.tsx:706` | look-paywall-v2 kept | OV 9 |
| 296 | [x] | App paywall: refused, Email us | Ethos refused it | `components/premium/AppSheetV2.tsx:737` | **none** | OV 9 |
| 297 | [x] | App paywall: another account's; needs an account; already have it | account states | `components/premium/AppSheetV2.tsx:665` | look-paywall-v2 other, needs-account, have | OV 9 |
| 298 | [x] | App paywall: You're in, paid and trial, reminder line in five states | bought | `components/premium/AppSheetV2.tsx:607` | look-paywall-v2 youre-in-* | OV 9 |
| 299 | [x] | Your plan: price, floor, ending, declined, pending, unpaid, ended | tap the plan | `components/premium/ManageSheet.tsx:81` | LOOK_PLAN=… look.mjs manage | OV 11 |
| 300 | [x] | Your plan: billed by Apple | App Store plan | `components/premium/ManageSheet.tsx:417` | **none** | OV 11 |
| 301 | [x] | Your plan: Cancel your plan? | Cancel plan | `components/premium/ManageSheet.tsx:383` | look.mjs manage-confirm | OV 68 |
| 302 | [x] | Your plan: done line after cancel or keep, busy, error at the foot | after a tap | `components/premium/ManageSheet.tsx:378` | **none** | OV 11 (error) |
| 303 | [x] | Your price dropped | first days of a cheaper month | `components/premium/Moments.tsx:103` | look.mjs price-drop | OV 12 |
| 304 | [x] | What Premium gives you | Explore, code plan | `components/premium/PremiumHave.tsx:26` | look-true-lines have | OV 8 |

### M. Settings

| # | Done | Screen or state | Route or trigger | Component | Camera | Map |
|---|---|---|---|---|---|---|
| 305 | [x] | Settings: account | /settings | `app/settings/page.tsx:121` | look.mjs settings; look-settings index; before | TP 4.9 |
| 306 | [x] | Settings: guest login's account | guest_login | `app/settings/page.tsx:150` | LOOK_GUEST=1 look-settings | **new** |
| 307 | [x] | Settings: in the app | app shell | `app/settings/page.tsx:170` | look-native settings; check-native-reminders | component only |
| 308 | [x] | Settings: loading; Name didn't load, Plan didn't load | reads | `app/settings/page.tsx:141` | scratch only: cam.mjs skeletons, profilefail | OV 59, 80 |
| 309 | [x] | Profile: name, picture list, goal | /settings/profile | `app/settings/profile/page.tsx:74` | look-settings profile; look-picture profile | TP 4.9 |
| 310 | [x] | Profile: didn't load, name didn't save, Saved, Goal with a dash | read or save | `app/settings/profile/page.tsx:84` | scratch only: cam.mjs profilefail (load) | OV 33, 58 |
| 311 | [x] | Goal picker | /settings/profile/goal | `app/settings/profile/goal/page.tsx:21` | look-settings goal | TP 4.9 |
| 312 | [x] | Focus picker | /settings/practice/focus | `app/settings/practice/focus/page.tsx:22` | look-settings focus | TP 4.9 |
| 313 | [x] | Pickers: Saved on this phone, it didn't reach your account | sync fails | `components/settings/AnswerPicker.tsx:86` | **none** | OV 58 |
| 314 | [x] | Account: email and password account | /settings/account | `app/settings/account/page.tsx:172` | look-settings account | TP 4.9 |
| 315 | [x] | Account: Google-only, Set a password | google account | `app/settings/account/page.tsx:172` | look-settings account-google | TP 4.9 |
| 316 | [x] | Account: waiting on a new email | email change pending | `app/settings/account/page.tsx:165` | **none** | **new** |
| 317 | [x] | Account: Apple or Google linked, linking, didn't link | app or web | `app/settings/account/page.tsx:187` | check-apple-signin account-linked | OV 64 |
| 318 | [x] | Account: guest login (Delete and sign out) | guest login | `app/settings/account/page.tsx:148` | check-apple-signin account-guest-plan | OV 72 |
| 319 | [x] | Account: not signed in, Save your progress | guest whose email link is on its way | `components/settings/SaveProgress.tsx:10` | **none** (LOOK_GUEST=1 does not reach it) | OV 34 |
| 320 | [x] | Account: loading | session read | `app/settings/account/page.tsx:141` | **none** | OV 80 |
| 321 | [x] | Account: sign out of all devices, its confirm and failure | tap the row | `app/settings/account/page.tsx:220` | scratch only: cam.mjs confirms | OV 71 |
| 322 | [x] | Email form; its error; sent | /settings/account/email | `app/settings/account/email/page.tsx:70` | look-settings email (error, sent: none) | OV 60, 62 |
| 323 | [x] | Password form; its error; saved | /settings/account/password | `app/settings/account/password/page.tsx:79` | look-settings password; check-show-password (error, saved: none) | OV 60, 62 |
| 324 | [x] | Notifications, web: off, on, ask, armed, test sent, failed, blocked, Safari tab | /settings/notifications | `app/settings/notifications/page.tsx:375` | look-reminders settings-* | TP 4.9 |
| 325 | [x] | Notifications, web: hour inside quiet hours, one test a minute, lapsed, browser can't | edge answers | `app/settings/notifications/page.tsx:431` | **none** | **new** |
| 326 | [x] | Notifications, app: off, on, denied, kept hour | app shell | `app/settings/notifications/page.tsx:175` | check-native-reminders | TP 4.9 |
| 327 | [x] | Notifications, app: didn't save, test failed | scheduling fails | `app/settings/notifications/page.tsx:202` | **none** | OV 58, 64 |
| 328 | [x] | Plan: free, See Premium | /settings/plan | `app/settings/plan/page.tsx:176` | look-settings plan | TP 4.9 |
| 329 | [x] | Plan: Premium, from a code; being updated | code, settling | `app/settings/plan/page.tsx:171` | LOOK_PLAN=code look-settings plan | **new** |
| 330 | [x] | Plan: paid row, loading, didn't load | plan read | `app/settings/plan/page.tsx:155` | look.mjs settings-manage; scratch cam.mjs profilefail | OV 58, 80 |
| 331 | [x] | Plan, app: trial line and the Remind me row (reading, ask, booking, set with Remove, iOS said no) | App Store trial | `app/settings/plan/page.tsx:227` | look-paywall-v2 plan-trial, -set, -cancelled, -sandbox | **new** |
| 332 | [x] | Plan, app: Restore purchases, Restoring…, its answer line | tap Restore | `app/settings/plan/page.tsx:182` | **none** | **new** |
| 333 | [x] | Practice settings (video rows only where Video runs) | /settings/practice | `app/settings/practice/page.tsx:47` | look-settings practice | TP 4.9 |
| 334 | [x] | Appearance; why Lite graphics is on (crash, graphics, this iPhone) | /settings/appearance | `app/settings/appearance/page.tsx:34` | look-settings appearance; look-lite settings | TP 4.9 (reasons: none) |
| 335 | [x] | Accessibility; Larger text row where the phone allows it | /settings/accessibility | `app/settings/accessibility/page.tsx:60` | look-settings accessibility; check-text-size | TP 4.9 |
| 336 | [x] | Privacy and data | /settings/data | `app/settings/data/page.tsx:392` | look-settings data | TP 4.9 |
| 337 | [x] | AI services: allowed, withdrawing, not allowed, didn't withdraw | Withdraw | `app/settings/data/page.tsx:433` | check-privacy-data app-allowed, app-withdrawn (failed: none) | TP 4.9 |
| 338 | [x] | Your data: building, ready to save (app), didn't build, share didn't open | Download | `app/settings/data/page.tsx:483` | check-privacy-data app-file-ready (failures: none) | OV 58, 86 |
| 339 | [x] | Delete my recordings: confirm, failed, N recordings deleted | tap the row | `app/settings/data/page.tsx:504` | look-settings data-confirm; scratch cam.mjs confirms | OV 69, 33 |
| 340 | [x] | Delete my account: confirm, App Store line, typed, deleting, failed | tap the row or ?delete=1 | `app/settings/data/page.tsx:554` | check-privacy-data *-confirm; check-sheets delete-confirm | OV 70 |
| 341 | [x] | Account deleted: All gone | after delete | `app/settings/data/page.tsx:365` | check-privacy-data app-apple-goodbye | OV 24 |
| 342 | [x] | What Ethos keeps | /settings/data/stored | `app/settings/data/stored/page.tsx:13` | look-settings stored | TP 4.9 |
| 343 | [x] | Help: closed, a question open | /settings/help | `app/settings/help/page.tsx:51` | look-settings help; look-native help | OV 102 |
| 344 | [x] | Help: cancel question loading, didn't load | plan read | `app/settings/help/page.tsx:61` | scratch only: cam.mjs profilefail | OV 58, 80 |

### N. Tester and owner pages (friends only; the test ended 15 Nov 2026)

| # | Done | Screen or state | Route or trigger | Component | Camera | Map |
|---|---|---|---|---|---|---|
| 345 | [x] | Tester code: empty, wrong, right | /tester | `app/tester/page.tsx:205` | look-testers code, code-wrong, code-right | OV 105 |
| 346 | [x] | Consent, first time; saving; failed | code right | `app/tester/page.tsx:168` | look-testers consent, consent-full (failed: none) | OV 104 |
| 347 | [x] | Consent asked again on opening the app (renew) | older consent | `app/tester/page.tsx:172` | look-testers renew | **new** |
| 348 | [x] | You're testing Ethos: the arrival, with Demos and the number | agreed | `app/tester/page.tsx:425` | look-testers joined | OV 106 |
| 349 | [x] | The tester's own page, number, Copied or Sent | /tester, joined | `app/tester/page.tsx:469` | look-presence tester-page, strip-send | OV 106 |
| 350 | [x] | Stop testing: confirm, failed, stopped | tap Stop testing | `app/tester/page.tsx:480` | **none** | OV 73 |
| 351 | [x] | Who is active: loaded, loading, failed, clock stopped, three cards that didn't load | /active, owner | `app/active/page.tsx:104` | look-active (three inner cards: none) | OV 57 (page only) |

### O. The shell, everywhere

| # | Done | Screen or state | Route or trigger | Component | Camera | Map |
|---|---|---|---|---|---|---|
| 352 | [x] | Tab bar: each of five lit, pressed, dragged | five tabs | `components/Nav.tsx:377` | check-apple nav-drag, nav-labels; every tab shot | TP 5 |
| 353 | [x] | Tab swipe, mid-drag | drag sideways | `components/TabSwipe.tsx:495` | look-swipe | TP 5 |
| 354 | [x] | Page header scrolled: bar and small title | scroll any page | `components/ui/ScreenHeader.tsx:57` | check-apple you-scrolled | TP 5 |
| 355 | [x] | Opening splash and its lift | cold open | `components/Splash.tsx:27` | look.mjs splash; look-speed splash; before | OV 22 |
| 356 | [x] | Nothing here (404, and any unknown lesson, unit or trait) | /nope | `app/not-found.tsx:6` | look-active active-not-founder; scratch cam.mjs notfound | OV 51 |
| 357 | [x] | That screen didn't load (crash) | a render throws | `app/error.tsx:29` | scratch only: cam.mjs crash | OV 50 |
| 358 | [x] | A crash in the layout: Next's own page (no file exists) | layout throws | `app/layout.tsx:174` | **none** | OV 52 |
| 359 | [x] | Moving to a page not yet loaded: nothing says so (no loading.tsx) | slow network | `app/lesson/[unit]/page.tsx:28` | **none** | OV 87 |
| 360 | [x] | Web with no internet: the cached page or Today, no message | offline | `public/sw.js:34` | **none** | OV 54 |
| 361 | [x] | iPhone app opened with no internet | offline launch | `native/www/index.html:97` | look-native offline | OV 53 |
| 362 | [x] | Command menu: hint, open, typed, nothing found | computer, Command K | `components/CommandSheet.tsx:24` | look-command | OV 14 |
| 363 | [x] | A focus ring, by keyboard, on every kind of control | Tab key | `app/globals.css:1133` | **none** | PR 2 |

### P. Public pages

| # | Done | Screen or state | Route or trigger | Component | Camera | Map |
|---|---|---|---|---|---|---|
| 364 | [x] | About, as a stranger and from inside the app | /about | `app/(marketing)/about/page.tsx:85` | look.mjs about; look-true-lines about; before | TP 4.11 |
| 365 | [x] | Terms, with the price table: loading, App Store, web | /terms | `components/TermsBilling.tsx:100` | look.mjs terms; before (web only) | OV 85 |
| 366 | [x] | Privacy | /privacy | `app/(marketing)/privacy/page.tsx:159` | look.mjs privacy; look-testers privacy; before | TP 4.11 |

### Q. Seen outside the app's screens

Ours to draw; each still says "old look" until it is changed.

| # | Done | Screen or state | Route or trigger | Component | Camera | Map |
|---|---|---|---|---|---|---|
| 367 | [x] | Email: confirm sign up | sign up by email | `supabase/auth-email-templates/confirm-signup.html:34` | **none** | PR 4 (one line) |
| 368 | [x] | Email: reset password | Forgot | `supabase/auth-email-templates/reset-password.html:1` | **none** | PR 4 (one line) |
| 369 | [x] | Email: change email | new email | `supabase/auth-email-templates/change-email.html:1` | **none** | PR 4 (one line) |
| 370 | [x] | The reminder as a notification | reminder hour | `lib/reminder-copy.ts:56` | look-true-lines push (a drawing of it) | OV 109 |
| 371 | [x] | The iPhone's launch screen | cold open, app | `native/ios/App/App/Base.lproj/LaunchScreen.storyboard:30` | **none** | TG 12 |
| 372 | [x] | Home Screen icon and web install icons | install | `app/manifest.ts:13` | **none** | **new** |
| 373 | [x] | Link preview card | a shared link | `lib/og.ts:24` | og-card.mjs draws it | **new** |
| 374 | [ ] | iOS asks (mic, notifications, motion), Apple's purchase and sign in sheets, pickers: only our words and the screen behind | system | `scripts/ios-plist.mjs:19` | **none** (only a phone shows them) | OV 109 |
| 375 | [x] | "Was this you?": somebody recorded here with no account, and then a link opened with one in it | a link with an account in it, over a guest with recordings | `components/auth/FromBefore.tsx` | look-auth from-before, from-before-not; check-signup-existing resent-link, not-me | **new** |
| 376 | [x] | "Signed in. Your 612 came with you.": on the strip, and under "You're in" | signed in over a guest with recordings | `lib/auth-landing.ts`, `lib/auth.ts` callbackWelcome | look-auth note-came, note-came-many, back-came | **new** |

## Look at each finished screen in these too (not rows; they multiply every row)

Dark. 320x568 and 375x667. An iPhone's insets (59 top, 34 foot). Lite graphics and Reduced motion (the press must still show). Increase Contrast. Larger text (320x692 layout). In the app's shell, where the web's paywall, reminder ask and Apple button differ. A wide window, where the page is a 430 column and the command hint appears.

## What the eight maps missed

1. Five of the six screens of a trait's page (rows 97 to 101). record-results 4.15 describes only the first; tabs-pages lists the other names in one table cell.
2. The boss's lobby has three more faces (rows 109 to 111): turning or out of spins, taken this week, and the topic library open. record-results shows one.
3. Video while recording: your picture with the skeleton drawn over it, a thick ring and a line when you slip, "holding 12s" (rows 149, 150), and "Video couldn't load. Voice works." (row 140; the other three reasons at `app/rep/page.tsx:3303-3306` can no longer show, because the switch is only drawn when Video works or failed to load). `components/PoseSkeleton.tsx` is named by no map.
4. A loss dressed as good news: "Ethos heard no speech in your 0:34 recording, so it wasn't kept." uses the same toast as a score landing, goes away by itself and offers nothing (row 83, `lib/rep-outbox.ts:252`).
5. Settings, Plan in the app: the trial's reminder row has five states, and Restore purchases answers in a grey foot line (rows 329, 331, 332).
6. Notifications says about a dozen different things in the same 13px grey line; tabs-pages lists four states (rows 324 to 327).
7. Sign-up that meets an account you already have changes into a sign-in on the same page, and Check your inbox has three versions (rows 37 to 41). Reset has a "first password" version and a checking screen (45, 47).
8. Hostile at its daily cap and its verdict with no round left (rows 115, 124).
9. The Log with recordings but no score (219); Settings as a guest-login account (306); an email change waiting (316); a tester asked to agree again, or paused (184, 347).
10. What people see outside the app: three emails still in coral #E76F51 with a 14px corner, the link preview, the Home Screen icon, the launch screen (rows 367 to 373). pressables has one line on the emails.
11. Drawn components no map names: `StreakBadge`, `PoseSkeleton`, `room/art/Interviewer`, `LevelMeter` (the wave), `ui/LevelMeter` (You's level bar), `ui/TrendMark`, `ScoringWave`, `icons/flat/FlatIcon` and `FlatDrawing`. `ServiceWorker`, `NativeShell`, `SpeedVitals`, `WebAttribution`, `TesterLayer`, `TakeAudio` and `LazyAuthNote` are not named either and have no look of their own.

## Claims checked, five or more from each map, and the wrong ones

Most held. These did not:

| Map | It says | The code |
|---|---|---|
| overlays row 34 | Guest banners: camera `LOOK_GUEST=1` | That flag makes a guest-login account, which is signed in (`scripts/look-fixtures.mjs:307-315`). The banners need an anonymous session (`app/page.tsx:885`, `app/you/page.tsx:573`), and `lib/account-gate.ts:43-49` sends that person to sign up unless their email link is on its way. No camera reaches them, and almost nobody sees them |
| overlays row 51 | No camera in `scripts/` for the 404 | `look-active.mjs:60` shoots `active-not-founder`, which is `<NotFound />` (`app/active/page.tsx:97`) |
| overlays section 1 | Stacking order, seven layers | Leaves out the splash at 100, between the pact and the Google cover (`app/globals.css:2546`) |
| art-motion section 6 | "The only lips in the app" are four, and the answer row "is the only one that travels" | The price stair has a lip that goes in 2px (`app/globals.css:5870-5909`). surfaces counts seven, pressables six: use surfaces |
| art-motion section 3 | `restMs` at `lib/idle-clips.ts:67` | The file is 52 lines; it is at 48. The times given are right |
| pressables section 8 | `lib/tap.test.ts` has 21 tests | 17, as overlays and tests-gates say |
| pressables section 6 | The list of things faded to 60% | Leaves out your photo while it saves (`components/picture/PictureCoin.tsx:86`) |
| tabs-pages 4.10 | `AuthForm.tsx:321` is "no server set up" | It is the loading shape while the session is read. There is no "not set up" screen; that is an error line |
| tabs-pages 4.2 | About has no tab title of its own | It sets one (`app/(marketing)/about/page.tsx:14`), with the same words as the default. `/practice/[trait]` and `/calibrate` do lack one and are not listed |
| tests-gates section 3 | "Four lipped things", then lists five | Five there; the key cap and the Paw make seven |

Nothing wrong found in onboarding, record-results or surfaces. Checked there: the step list and bar maths, `needsAccount`, Skip passing the age unanswered, who reads `ethos.under16`, no Terms line on the save wall; one `setPhase("recording")` at 2126, 22 cards, the 1.5 s cut, Hostile's live back link, eleven scripts seeding `ethos.gates.*`; 9,586 lines, 58 live cards, eight grabbers, five classes with no CSS behind them, `PriceDropOnLoad` unused. Line references were checked by script: 1,845 of them name a file that exists and all but the one above fall inside it. That does not prove each points at the right thing.

## Not done

I read the maps' findings, not every row of their long appendices (record-results B, tabs-pages 10, pressables 12, surfaces 3 to 16). I did not open every scene of every camera, so "has a camera" means the script says it shoots that state, and two are known to miss: `look-welcome.mjs` photographs crafting again where it says plan, and the tester cameras need `LOOK_TODAY` set inside the test's dates. States that differ only by a number or a name are one row.
