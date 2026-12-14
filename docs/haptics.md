# Haptics

What Ethos plays under a finger and in the hand, and where (#571; the YAY wave's score, plan section 2D). The vocabulary lives once, in `lib/haptics.ts`; this page is its table, held to it by `lib/haptics.test.ts`. The glance's haptics are worked out from its sounds in `lib/haptic-cues.ts`, and the app's own patterns are carried to the phone by `lib/native-haptics.ts`.

## Four phones, one vocabulary

- **The iPhone app with EthosHapticsPlugin** (WP4, real only after an Xcode build, its XCTest and a TestFlight install): every win plays its own Core Haptics pattern, one AHAP file per moment, by name. The score is transients (intensity and sharpness, ms from the sound's start, each on that sound's hit) and at most one continuous event after the landing. The page hands a timed moment over 150 ms early (`NATIVE_LOOKAHEAD_MS`) and the plugin schedules it on the engine's clock, aimed at the screen's clock plus the cue's time, with `NATIVE_HAPTIC_OFFSET_MS` (default -5, calibrated on the phone) added. The plugin is used only when the shell's bridge names it, its `contract` is this page's (1), the phone has a Taptic Engine, and the binary ships the pattern asked for (`bundled`).
- **The iPhone app without it** (every binary today): the "old app" rendering, the Taptic Engine's impacts and notifications through `@capacitor/haptics`, at the score's times, at least 80 ms apart and at most six calls a moment. Since the first TestFlight (14 Dec: "haptics are very subtle i didnt even notice them") nothing is a light impact or a selection tick: a tap is a medium impact, the screen's filled tap (Record, Continue, Next, Start) a heavy one, and every call of a win a heavy impact or a success. Imported the first time a moment plays, so a browser never downloads it. The app is detected by `window.Capacitor.isNativePlatform()`, which the shell's bridge sets before any script runs (`isNativeApp()` in `lib/native.ts`).
- **Android** and anything with the Vibration API: an on, off, on pattern in ms, a leading 0 being a silent lead-in to the hit. Pulse starts stand at least 50 ms apart, and every pulse, a tap's echo included, is at least 20 ms, so a cheap ERM motor is felt and not just heard.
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
| intensity | every transient 0.50 or more (0.25 before the first TestFlight); 1.0 on every big or huge landing, and only there |
| a landing against its sound (`SOUND_HITS[...].land`) | 0 to 18 ms after it, on the landing's attack, in all three renderings |
| the old app | calls at least 80 ms apart, at most 6; no light impact or selection tick anywhere; a win's every call heavy or a success |
| Android | pulse starts at least 50 ms apart; every pulse at least 20 ms |
| the plugin's limits | a pattern at most 2.6 s, at most 64 events, no continuous event over 1.2 s |

## The moments

"app" is the plugin's score as `ms: intensity/sharpness` (a "~" marks a continuous event), then the old app's calls after the bar. A tap's echo has no score: the plugin plays only wins.

| moment | where | app (plugin \| old app) | vibrate (ms) | rank |
|---|---|---|---|---|
| `tap` | a control that does something: the proof token, the room's door at its lift, the ladder's workbench taps | medium | 20 | 0 |
| `primary` | the screen's filled tap: Record, the results' way on, Continue on the streak's moment, Remind me, the pact's Next, every flow's tap, Today's Start, Lessons' Up next, Take this one, the Shop's Buy | heavy | 30 | 0 |
| `toggle` | Settings' switches (and Haptics turned on), the Shop's wear | medium | 20 | 0 |
| `select` | a segmented control (the Log switch, the theme, Voice or Video, the level, the match check), a tab bar tap, a picture row, the introduction's answers | medium | 20 | 0 |
| `sheetOpen` | a sheet rising under the tap that asked for it | medium | 20 | 0 |
| `sheetSnap` | a sheet let go after a drag, home or away, or closed from its scrim | medium | 20 | 0 |
| `swipeLand` | a tab swipe landing on its neighbour, as the app moves | medium | 20 | 0 |
| `detent` | the tab bar's well dragged into each tab, the price stair's slider at each step (several at once 50 ms apart on Android, a guard apart in the app) | medium | 20 | 0 |
| `longPress` | the room's door hold filling | heavy | 30 | 1 |
| `countdownTick` | the last three seconds of think time and of the boss's reading | medium | 20 | 0 |
| `recordStart` | the take starts: the mic open, the clock running (the recorder, Hostile Q&A) | heavy | 30 | 1 |
| `recordStop` | Stop claims the take (the recorder); Done, once the mic is closed (Hostile Q&A); Stop on the say test | heavy, medium at 100 | 30, 40, 20 | 1 |
| `spin` | a reel starts (Today's topic, the roulette, the boss wheel), as the spin tap's TapTick | medium | 20 | 0 |
| `reelTick` | removed (#306): each candidate taking the reel's window, at least 68 ms apart (the guard and 8 for a late timer, `SPIN.tickGap`), kept while components/Reel.tsx calls it | medium | 20 | 0 |
| `reelLand` | the reel's stop, or a tap that lands it early: one tick | medium | 20 | 0 |
| `cutIn` | Hostile Q&A's next question arrives | heavy, medium at 90 | 20, 40, 20 | 1 |
| `lineCross` | the glance's count passes your line, with its note (#537) | 7: .50/.50 \| heavy 7 | 20 | 1 |
| `starLand` | each star on the glance, as its ding plays and its star stamps | 6: .60/.45; 5: .80/.60; 10: 1/.75 and 96: .50/.70 \| heavy 6; heavy 5; heavy 10 and heavy 96 | 25 / 35 / 45, 51, 20 | 1 |
| `threeStars` | three stars: the chord that resolves them (was `coinsPaid`) | 14: 1/.50 \| success 14 | 40 | 1 |
| `coinsCredited` | a coin the ledger credited, as the header's +1 pops: one per coin, 120 ms apart | 48: .55/.80 \| heavy 48 | 0, 48, 20 | 1 |
| `comeback` | the header's +3 after a day without a recording | 48, 168: .60/.80, 288: .70/.80 \| heavy x3 | 0, 48, 20, 100, 20, 100, 20 | 2 |
| `ding` | a trait's reading risen, a badge landing, a better line said | 7: .80/.60 \| heavy 7 | 30 | 1 |
| `ringClose` | a ring closing on screen, open to full | 66: .60/.60 \| heavy 66 | 0, 66, 20 | 1 |
| `freezeEarned` | a streak freeze earned: its chip lands under the week | 0: .70/.60, 90: .60/.60 \| heavy 0, heavy 90 | 20, 70, 20 | 1 |
| `pactKept` | the pact's promise: one landing tap, no bloom | 7: .75/.45 \| heavy 7 | 35 | 2 |
| `roundWon` | a game round won, a swap proved, a first, Hostile's claim held | 6: .50/.50, 106: .90/.70 \| heavy 6, success 106 | 0, 6, 20, 80, 35 | 2 |
| `recordSet` | a trait's record broken, a game's best round | 6: .90/.60, 86: .50/.70 \| heavy 6, heavy 86 | 0, 6, 35, 45, 20 | 2 |
| `newBest` | a new best Ethos number: nothing during the swell, the strike on its glass | 266: 1/.80, 346: .55/.60, ~346 to 646 at .30/.30 \| success 266, heavy 346 | 0, 266, 50, 30, 20 | 2 |
| `lessonDone` | a lesson's last practice | 14: .60/.50, 124: .70/.50, 226: 1/.80, ~226 to 526 at .30/.20 \| heavy, heavy, success 226 | 0, 14, 20, 90, 20, 82, 50 | 2 |
| `levelUp` | a level reached: a trait's, a game's rung, the account's | 6: .50/.60, 86: .60/.60, 166: .75/.70, 246: 1/.85, ~246 to 546 at .30/.40 \| heavy, heavy, heavy, success | 0, 6, 20, 60, 20, 60, 20, 60, 50 | 2 |
| `bossBeaten` | the week's boss beaten: your most recent boss's number passed | 6: .60/.20, 246: 1/.60, 336: 1/.60, boom 336 to 516 at .40/.10 \| heavy, heavy, success | 0, 6, 20, 220, 50, 40, 60 | 2 |
| `mastered` | a game mastered, a unit done | 6: .50/.60, 166: .70/.60, 261: 1/.80, 351: 1/.80, boom 351 to 531 \| heavy, heavy, heavy, success | 0, 6, 20, 140, 20, 75, 50, 40, 60 | 2 |
| `streakDay` | the take that made today count, once a day per phone (the flame's swell is not felt) | 66: .50/.50, 156: .60/.50, 246: .75/.60, 386: 1/.70, 586: .50/.95 \| heavy x5 | 0, 66, 20, 70, 20, 70, 20, 120, 40, 160, 20 | 2 |
| `streakBest` | the longest run yet, passed by a day | as `streakDay`, the roll 1/.80, ~386 to 586 at .30/.30 \| success at 386 | as `streakDay`, the roll 50 | 2 |
| `streakMilestone` | the streak on 7, 14 or 30 days | 66: .50, 196: .60, 326: .75, 456: 1/.80, 536: 1/.80, 656: .50/.95, boom 536 to 716 \| heavy x4, success, heavy | 0, 66, 20, 110, 20, 110, 20, 110, 50, 30, 50, 70, 20 | 2 |
| `streakCentury` | the streak on 50, 100 or 200 days | as `streakMilestone`, boom 536 to 776 | as `streakMilestone`, the second pulse 80 then 40 | 2 |
| `streakYear` | the streak on 365 days, and each year after | as `streakMilestone`, boom 536 to 836 | as `streakMilestone`, the second pulse 100 then 20 | 2 |
| `scoreSettle` | removed: the trait ring's real rise, kept while app/practice/[trait]/page.tsx calls it (it becomes `ding`) | medium | 20 | 0 |
| `streakFlame` | removed: the streak's flame lighting, kept while components/StreakMoment.tsx calls it | heavy | 20 | 1 |
| `weekFill` | removed: the streak's count rolling, kept while components/StreakMoment.tsx calls it | success | 30 | 2 |
| `hop` | the Paw landing on its step on the price ladder, only under a person's own tap or drag | medium | 20, 40, 20 | 1 |
| `purchaseDone` | the Shop's buy landing: a confirmation, never a payoff | medium | 20 | 0 |
| `saved` | a thing asked for is kept: the reminder's hour, a word saved | medium | 20 | 0 |
| `error` | a failure after an act: the mic refused, a take refused for good, Hostile's turn failing, a buy refused, a reminder that did not save | error | 30, 40, 30, 40, 30 | 2 |
| `warning` | a take kept but not scored: offline, the server silent, too short | warning | 20, 60, 20 | 2 |
| `pactShake` | each shake (or hold step) of the pact, rising as it fills | medium / heavy / heavy and heavy at 80 | 20 / 30 / 40, 40, 20 | 1 |

## The app's patterns

Each scored moment has one AHAP file, named for the moment in kebab case and a step numbered from 1, so the plugin's `[a-z0-9-]` names fit: `line-cross`, `star-land-1` to `star-land-3`, `three-stars`, `coins-credited`, `comeback`, `ding`, `ring-close`, `freeze-earned`, `pact-kept`, `round-won`, `record-set`, `new-best`, `lesson-done`, `level-up`, `boss-beaten`, `mastered`, `streak-day`, `streak-best`, `streak-milestone`, `streak-century`, `streak-year`. That is 23 patterns, about 31 KB raw and 10 KB gzipped.

The score in `lib/haptics.ts` is the only source. After changing it, write the files again and check them:

```
node scripts/haptics/onsets.mts | python3 -I scripts/haptics/make_ahap.py - public/haptics native/www/haptics
node scripts/haptics/onsets.mts > /tmp/score.json
python3 -I scripts/haptics/validate_ahap.py --score /tmp/score.json --twin native/www/haptics public/haptics/*.ahap
```

- `onsets.mts` dumps the 23 scores (`ahapPatterns`), the plugin's contract and limits, the budget, and every note of every sound a pattern is felt with (`lib/sound-recipes.ts`), bundled through esbuild as `scripts/check-haptics.mjs` does.
- `make_ahap.py` writes each event exactly as the score states it: transients unscaled, a continuous event held flat for its length, and no `ParameterCurve`, because an intensity curve scales every event while it runs, the transients after it included (the milestone's settle at 656 ms sits inside its boom). It writes `manifest.json` beside them: the contract, the limits, and per pattern its bytes, sha256, moment, rank, guard span, length and a sync line per transient naming the note it sits on ("246 ms transient 1.00/0.85 <- D7 glass (hit at 240 ms, +6)"). Nothing is dated or random, so a second run writes the same bytes.
- `validate_ahap.py` checks the format (haptic events only, known parameters between 0 and 1), the plugin's limits, the budget (80 ms apart, 0.5 or more, one glow or boom after the first transient), the manifest's sizes and hashes, and with `--score` that every file says what the score says and every transient sits 0 to 18 ms after a hit of its sound; `--twin` holds the two folders byte for byte. `npm test` holds the same (`lib/haptics.test.ts`): a score changed without its files fails.
- `native/ios-tests` is the Mac's gate: `swift test --package-path native/ios-tests` reads every file through Apple's own `CHHapticPattern(contentsOf:)`, which needs no Taptic Engine.

**The plugin** (`EthosHapticsPlugin`, in `native/ios/App/App/CapacitorView.swift`, registered in `capacitorDidLoad()` before the page loads, so the page sees it in `Capacitor.PluginHeaders` from its first script): `capabilities` lists only the bundled patterns that parsed and keep the limits, so the page falls back to the old app for anything else; `preload` starts the engine and builds players; `play` schedules on the engine's clock, and a higher rank stops lower-rank patterns still playing at its start; `stop` stops every player and the engine. The engine plays haptics only (no audio), shuts itself down when idle, and stops when the app leaves. Once a launch, on the first `preload` (the page sends one only with Haptics on), it asks the site for `/haptics/manifest.json` with the last copy's ETag, never on Low Data Mode (the request refuses constrained networks); a pattern replaces the bundled one only when its bytes match the manifest's sha256 and keep the limits, so a deploy can retune the feel without an App Store build. Every pattern, bundled or fetched, is refused over 2.6 s, over 64 events, with a continuous event over 1.2 s, or with anything but haptic events.

**The audio session.** At launch the shell sets the app's session to ambient, mixing with other audio: iOS's default for an app (solo ambient) stops the person's music at the first ding. Like Safari, ambient is muted by the Ring/Silent switch. It is not activated at launch, so opening Ethos interrupts nothing. `setAllowHapticsAndSystemSoundsDuringRecording(false)` is set outright: no motor while the mic records.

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
- The plugin itself: no Swift has been compiled here. The first push touching `native/` runs `.github/workflows/ios.yml` on GitHub's Mac, which proves it compiles; `swift test --package-path native/ios-tests` proves Apple's reader takes every file; a TestFlight install proves `EthosHaptics` reaches the page (`capabilities` answers with 23 names). Until then every binary plays the old app's calls above.
- The audio session: Spotify keeps playing under a ding; a take still records after one (WebKit switches to play-and-record for the mic by itself); the silent switch mutes the kit; whether a sound can start without a tap.
- On Android: each pattern with its sound, a top moment cutting a lower one, a cheap ERM phone feeling the line's 20 ms pulse.
