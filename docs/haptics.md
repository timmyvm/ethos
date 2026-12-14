# Haptics

What Ethos plays under a finger and in the hand, and where (#571; the YAY wave's score, plan section 2D). The vocabulary lives once, in `lib/haptics.ts`; this page is its table, held to it by `lib/haptics.test.ts`. The glance's haptics are worked out from its sounds in `lib/haptic-cues.ts`, and the app's own patterns are carried to the phone by `lib/native-haptics.ts`.

## Four phones, one vocabulary

- **The iPhone app with EthosHapticsPlugin** (WP4, real only after an Xcode build, its XCTest and a TestFlight install): every win plays its own Core Haptics pattern, one AHAP file per moment, by name. The score is transients (intensity and sharpness, ms from the sound's start, each on that sound's hit) and at most one continuous event after the landing. The page hands a timed moment over 150 ms early (`NATIVE_LOOKAHEAD_MS`) and the plugin schedules it on the engine's clock, aimed at the screen's clock plus the cue's time, with `NATIVE_HAPTIC_OFFSET_MS` (default -5, calibrated on the phone) added. The plugin is used only when the shell's bridge names it, its `contract` is this page's (1), the phone has a Taptic Engine, and the binary ships the pattern asked for (`bundled`).
- **The iPhone app without it** (every binary today): the "old app" rendering, the Taptic Engine's impacts (light, medium, heavy), notifications (success, warning, error) and selection ticks through `@capacitor/haptics`, at the score's times, at least 80 ms apart and at most six calls a moment. Imported the first time a moment plays, so a browser never downloads it. The app is detected by `window.Capacitor.isNativePlatform()`, which the shell's bridge sets before any script runs (`isNativeApp()` in `lib/native.ts`).
- **Android** and anything with the Vibration API: an on, off, on pattern in ms, a leading 0 being a silent lead-in to the hit. Pulse starts stand at least 50 ms apart, and every pulse above a tap's echo is at least 10 ms, the floor a cheap ERM motor can feel.
- **An iPhone's Safari**: no vibration exists there. The only haptic is the tick a native switch plays under a person's own tap (#449), so Safari feels a moment only on a control that carries a `TapTick`. No win is felt in Safari.

One switch turns all of it off: Settings, Accessibility, Haptics (`prefs.haptics`), read at every call. A phone with no Taptic Engine (the app on an iPad) is respected silently: the row is not offered and every call is caught.

## Rules every moment lives by

- **Confirms what the eye sees** (Apple's HIG): each lands on the frame its visual lands on, and with its sound (#505). The glance's are worked out of its sound cues, slot for slot, on the screen's clock (`performance.now()` from the first frame), never the sound's schedule, which `lib/sound.ts` pulls early by the output's latency.
- **The guard** (`GUARD_MS`, 60): never two pulses within 60 ms, counted pulse by pulse on the rendering this phone plays. Through the plugin, an AHAP moment holds the guard only over its `guardSpanMs`, its first transient to its last, never its fading tail: a tap during a best's swell or under its glow still plays. In the old app, the native calls. On Android, the whole pattern from its call to its last pulse, held to a long pulse's end, because a second `vibrate` cancels what is left of the first.
- **Inside the guard, rank decides** (0 a tap's echo, 1 a moment, 2 an outcome). A lower rank is dropped. A higher rank plays on time and cuts what is left of the lower one (the rank cut: the plugin stops it at the higher one's start), waiting only until 60 ms after the lower's last pulse already felt: Record's press and the take starting a breath later are both felt. Equal ranks layer in the app; on Android, where one vibrator plays one pattern, the later waits for the earlier's end. A tap's echo inside another echo is dropped.
- **The mic.** Nothing is felt between Record's press and the take's end. `stopHaptics()` (called by `silenceAll()` on Record's press, a route change and the page hidden) silences every moment playing or waiting, and the plugin's patterns with it; a tap's echo already felt is left alone, so Record's own press is felt before the mic opens. The shell never allows haptics during recording.
- **Playback.** While a take plays back, no moment plays: the kit never plays over the person's voice. A tap's own echo still does.
- **On the press, never after an await.** A `TapTick` in the app or on Android listens on its button and plays its moment before React's handler runs. A link holds no TapTick, so a link that is a screen's one tap (Today's Start, Lessons' Up next, a flow's link) asks for `primary` in its own `onClick`. A keyboard's or a screen reader's press plays nothing, as the system's own buttons do.
- **Not on scroll, not on a render, and not on a screen nobody touched**, unless it is the moment they are watching (the glance, the streak's moment). A sheet's rise is felt only within a second of a tap or key (`fromTap`). The Paw's hop is felt only under a person's own tap or drag (`gesture`), never on a landing after Checkout or a page load.
- **Reduced motion stills the picture only.** Haptics keep their sounds' times, so a person with Reduce Motion on, or an app on silent, still counts the stars in the hand.
- **The engine.** `warmHaptics()` on Stop's press starts the app's engine, which the record session or its idle shutdown can have stopped (a cold start makes the first star late). `preloadHaptics(moments)` builds the players as the glance mounts and as the streak's moment opens.

## The budget

Every pattern, and every glance laid out from `glanceHaptics`, keeps `HAPTIC_BUDGET`. `patternFindings` and `glanceFindings` check it; `npm test` and `node scripts/check-haptics.mjs` run them over every moment and over every glance (one to three stars, every top, the line anywhere, up to five coins, reduced motion or not).

| rule | value |
|---|---|
| transients apart, in a moment and across a sequence | at least 80 ms |
| transients in any second, and in a glance | at most 8, and 12 (past 12, a glance's trailing coins are felt as one tap) |
| quiet before a top moment's first transient (its own pickups belong to it) | at least 180 ms: a one- or two-star glance's top sits at stars done, 190 ms after the last star's tap |
| continuous events | none under the stars; at most one a moment, from its landing on, at most 300 ms at 0.30 or less |
| the huge tier's boom, the one exception | 180 to 300 ms at 0.40/0.10 |
| intensity | every transient 0.25 or more; 1.0 only on a big or huge landing |
| a landing against its sound (`SOUND_HITS[...].land`) | 0 to 18 ms after it, on the landing's attack, in all three renderings |
| the old app | calls at least 80 ms apart, at most 6 |
| Android | pulse starts at least 50 ms apart; pulses at least 10 ms above a tap's echo |
| the plugin's limits | a pattern at most 2.6 s, at most 64 events, no continuous event over 1.2 s |

## The moments

"app" is the plugin's score as `ms: intensity/sharpness` (a "~" marks a continuous event), then the old app's calls after the bar. A tap's echo has no score: the plugin plays only wins.

| moment | where | app (plugin \| old app) | vibrate (ms) | rank |
|---|---|---|---|---|
| `tap` | a control that does something: the proof token, the room's door at its lift, the ladder's workbench taps | light | 6 | 0 |
| `primary` | the screen's filled tap: Record, the results' way on, Continue on the streak's moment, Remind me, the pact's Next, every flow's tap, Today's Start, Lessons' Up next, Take this one, the Shop's Buy | medium | 8 | 0 |
| `toggle` | Settings' switches (and Haptics turned on), the Shop's wear | selection | 12 | 0 |
| `select` | a segmented control (the Log switch, the theme, Voice or Video, the level, the match check), a tab bar tap, a picture row, the introduction's answers | selection | 6 | 0 |
| `sheetOpen` | a sheet rising under the tap that asked for it | light | 8 | 0 |
| `sheetSnap` | a sheet let go after a drag, home or away, or closed from its scrim | light | 6 | 0 |
| `swipeLand` | a tab swipe landing on its neighbour, as the app moves | selection | 6 | 0 |
| `detent` | the tab bar's well dragged into each tab, the price stair's slider at each step (several at once 50 ms apart on Android, a guard apart in the app) | selection | 6 | 0 |
| `longPress` | the room's door hold filling | heavy | 12 | 1 |
| `countdownTick` | the last three seconds of think time and of the boss's reading | light | 6 | 0 |
| `recordStart` | the take starts: the mic open, the clock running (the recorder, Hostile Q&A) | heavy | 30 | 1 |
| `recordStop` | Stop claims the take (the recorder); Done, once the mic is closed (Hostile Q&A); Stop on the say test | medium, light at 100 | 20, 40, 20 | 1 |
| `spin` | a reel starts (Today's topic, the roulette, the boss wheel), as the spin tap's TapTick | medium | 20 | 0 |
| `reelTick` | removed (#306): each candidate taking the reel's window, at least 68 ms apart (the guard and 8 for a late timer, `SPIN.tickGap`), kept while components/Reel.tsx calls it | selection | 6 | 0 |
| `reelLand` | the reel's stop, or a tap that lands it early: one selection tick | selection | 6 | 0 |
| `cutIn` | Hostile Q&A's next question arrives | heavy, light at 90 | 10, 40, 10 | 1 |
| `lineCross` | the glance's count passes your line, with its note (#537) | 7: .25/.50 \| selection 7 | 10 | 1 |
| `starLand` | each star on the glance, as its ding plays and its star stamps | 6: .40/.40; 5: .55/.55; 10: .70/.70 and 96: .35/.70 \| light 6, medium 5, heavy 10 | 15 / 25 / 40 | 1 |
| `threeStars` | three stars: the chord that resolves them (was `coinsPaid`) | 14: .60/.45 \| medium 14 | 20 | 1 |
| `coinsCredited` | a coin the ledger credited, as the header's +1 pops: one per coin, 120 ms apart | 48: .35/.80 \| light 48 | 0, 48, 10 | 1 |
| `comeback` | the header's +3 after a day without a recording | 48, 168, 288: .35/.80 \| light x3 | 0, 48, 10, 110, 10, 110, 10 | 2 |
| `ding` | a trait's reading risen, a badge landing, a better line said | 7: .55/.55 \| medium 7 | 25 | 1 |
| `ringClose` | a ring closing on screen, open to full | 66: .40/.60 \| light 66 | 0, 66, 15 | 1 |
| `freezeEarned` | a streak freeze earned: its chip lands under the week | 0, 90: .35/.60 \| light 0, light 90 | 10, 80, 10 | 1 |
| `pactKept` | the pact's promise: one landing tap, no bloom | 7: .55/.40 \| medium 7 | 25 | 2 |
| `roundWon` | a game round won, a swap proved, a first, Hostile's claim held | 6: .35/.50, 106: .75/.70 \| light 6, success 106 | 0, 6, 10, 90, 30 | 2 |
| `recordSet` | a trait's record broken, a game's best round | 6: .75/.60, 86: .35/.70 \| medium 6, light 86 | 0, 6, 30, 50, 10 | 2 |
| `newBest` | a new best Ethos number: nothing during the swell, the strike on its glass | 266: 1/.80, 346: .45/.60, ~346 to 646 at .25/.30 \| success 266, light 346 | 0, 266, 45, 35, 15 | 2 |
| `lessonDone` | a lesson's last practice | 14: .45/.50, 124: .50/.50, 226: 1/.80, ~226 to 526 at .30/.20 \| light, light, success 226 | 0, 14, 12, 98, 15, 87, 45 | 2 |
| `levelUp` | a level reached: a trait's, a game's rung, the account's | 6: .35/.60, 86: .45/.60, 166: .55/.70, 246: 1/.85, ~246 to 546 at .25/.40 \| light, light, medium, success | 0, 6, 10, 70, 12, 68, 15, 65, 45 | 2 |
| `bossBeaten` | the week's boss beaten: your most recent boss's number passed | 6: .40/.20, 246: 1/.60, 336: 1/.60, boom 336 to 516 at .40/.10 \| medium, heavy, success | 0, 6, 15, 225, 50, 40, 50 | 2 |
| `mastered` | a game mastered, a unit done | 6: .40/.60, 166: .50/.60, 261: 1/.80, 351: 1/.80, boom 351 to 531 \| light, medium, heavy, success | 0, 6, 15, 145, 20, 75, 50, 40, 50 | 2 |
| `streakDay` | the take that made today count, once a day per phone (the flame's swell is not felt) | 66: .30/.50, 156: .40/.50, 246: .50/.60, 386: .90/.70, 586: .35/.95 \| light, light, medium, heavy, light | 0, 66, 10, 80, 12, 78, 15, 125, 35, 165, 10 | 2 |
| `streakBest` | the longest run yet, passed by a day | as `streakDay`, the roll .95/.80, ~386 to 586 at .25/.30 \| success at 386 | as `streakDay`, the roll 40 | 2 |
| `streakMilestone` | the streak on 7, 14 or 30 days | 66: .30, 196: .40, 326: .50, 456: 1/.80, 536: 1/.80, 656: .35/.95, boom 536 to 716 \| light, light, medium, heavy, success, light | 0, 66, 10, 120, 12, 118, 15, 115, 50, 30, 50, 70, 10 | 2 |
| `streakCentury` | the streak on 50, 100 or 200 days | as `streakMilestone`, boom 536 to 776 | as `streakMilestone`, the second pulse 80 then 40 | 2 |
| `streakYear` | the streak on 365 days, and each year after | as `streakMilestone`, boom 536 to 836 | as `streakMilestone`, the second pulse 100 then 20 | 2 |
| `scoreSettle` | removed: the trait ring's real rise, kept while app/practice/[trait]/page.tsx calls it (it becomes `ding`) | light | 14 | 0 |
| `streakFlame` | removed: the streak's flame lighting, kept while components/StreakMoment.tsx calls it | heavy | 20 | 1 |
| `weekFill` | removed: the streak's count rolling, kept while components/StreakMoment.tsx calls it | success | 30 | 2 |
| `hop` | the Paw landing on its step on the price ladder, only under a person's own tap or drag | medium | 10, 40, 10 | 1 |
| `purchaseDone` | the Shop's buy landing: a confirmation, never a payoff | light | 10 | 0 |
| `saved` | a thing asked for is kept: the reminder's hour, a word saved | light | 10 | 0 |
| `error` | a failure after an act: the mic refused, a take refused for good, Hostile's turn failing, a buy refused, a reminder that did not save | error | 30, 40, 30, 40, 30 | 2 |
| `warning` | a take kept but not scored: offline, the server silent, too short | warning | 20, 60, 20 | 2 |
| `pactShake` | each shake (or hold step) of the pact, heavier as it fills | light / medium / heavy | 18 | 1 |

## The app's patterns

Each scored moment has one AHAP file, named for the moment in kebab case and a step numbered from 1, so the plugin's `[a-z0-9-]` names fit: `line-cross`, `star-land-1` to `star-land-3`, `three-stars`, `coins-credited`, `comeback`, `ding`, `ring-close`, `freeze-earned`, `pact-kept`, `round-won`, `record-set`, `new-best`, `lesson-done`, `level-up`, `boss-beaten`, `mastered`, `streak-day`, `streak-best`, `streak-milestone`, `streak-century`, `streak-year`. That is 23 patterns. `ahapPatterns()` lists each with its moment, step, rank, sound and score, which is what scripts/haptics (WP4) writes to `public/haptics/<name>.ahap` and `native/www/haptics/`. The test that every file ships waits for `public/haptics/manifest.json`.

## Silent on purpose

- A loss, in every channel: a take with no star (its credited "+1" too), a take under your line, a close finish (no near miss), a boss that did not beat your last one (its stars only), a Hostile claim not held. A streak broken, a freeze spent, freezes at 0.
- Scroll, and a count's every step (XP's ticks on You are heard, not felt).
- Everything between Record's press and the take's end: a phone's motor in the silence Demos asks for is a sound the envelope hears as yours (F1). Hostile's verdict rows, which are a model's read (F8), except "Held the claim" when it wins.
- A page after Checkout, a premium price drop landing, an account created: nobody touched them.
- A sheet or a screen that opens by itself, and anything on a screen nobody touched.
- Every moment in an iPhone's Safari that is not under a TapTick.

## Left for the phone in the hand

- None of this has been felt: no browser on this machine has a Taptic Engine. `scripts/check-haptics.mjs` proves the budget, the routing (the plugin by name with its delay, the old app's calls, Android's patterns), the moments firing on a fixture walk and Safari's tick. Timothy's iPhone is the test of the feel.
- On the phone, after TestFlight: star 1 felt right after Stop; each pattern within 20 ms of its sound (set `NATIVE_HAPTIC_OFFSET_MS` from a second phone's recording); each Haptics play setting in Sounds & Haptics, and Accessibility, Touch, Vibration off (it must silence Ethos); whether a pattern plays on silent at all.
- On Android: each pattern with its sound, a top moment cutting a lower one, a cheap ERM phone feeling the line's 10 ms pulse.
