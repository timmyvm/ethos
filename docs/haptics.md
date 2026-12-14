# Haptics

What Ethos plays under a finger, and where (#571, superseding #449's limits inside the app). The vocabulary lives once, in `lib/haptics.ts`; this page is its table, held to it by `lib/haptics.test.ts`.

## Three phones, one vocabulary

- **The iPhone app** (Capacitor): the Taptic Engine through `@capacitor/haptics`, imported the first time a moment plays, so a browser never downloads it. Impacts (light, medium, heavy), notifications (success, warning, error), selection ticks, and for a big moment a timed sequence of them. The app is detected by `window.Capacitor.isNativePlatform()`, which the shell's bridge sets before any script runs (`isNativeApp()` in `lib/native.ts`, the one check the shell and the haptics share).
- **Android** and anything with the Vibration API: a millisecond pattern, the values the old `buzz()` calls played.
- **An iPhone's Safari**: no vibration exists there. The only haptic is the tick a native switch plays under a person's own tap (#449), so Safari feels a moment only on a control that carries a `TapTick` (Record, Stop, spins, Settings' switches, the Shop, the picture rows, the results' way on, every flow's tap). Everything else is silent there, as it was.

One switch turns all of it off: Settings, Accessibility, Haptics (`prefs.haptics`). Its note says what this phone plays: "A tick when you tap Record or Stop." in Safari, "For taps, stars and your streak." in the app and on Android. A phone with no Taptic Engine (the app on an iPad) is respected silently: the row is not offered and every call is caught.

## Rules every moment lives by

- **Confirms what the eye sees** (Apple's HIG): each lands on the frame its visual lands on, and with its sound (#505). The glance's are worked out of its sound cues (`lib/haptic-cues.ts`), slot for slot, on the same clock.
- **Never two within 60 ms** (`GUARD_MS`), counted from the last pulse of a sequence as this phone plays it: the native steps in the app, the pattern on Android, where the guard is held to a long pulse's end, because a second `vibrate` cancels what is left of the first. A moment inside the guard is dropped, unless it outranks the one before (rank 0 a tap's echo, 1 a moment, 2 an outcome), when it waits out the guard: Record's press and the take starting a breath later are both felt.
- **On the press, never after an await.** A `TapTick` in the app or on Android listens on its button and plays its moment before React's handler runs. A link holds no TapTick, so a link that is a screen's one tap (Today's Start, Lessons' Up next, a flow's link) asks for `primary` in its own `onClick`. A keyboard's or a screen reader's press plays nothing, as the system's own buttons do.
- **Not on scroll, not on a render, and not on a screen nobody touched**, unless it is the moment they are watching (the glance landing, the streak's moment, the reel). A sheet's rise is felt only within a second of a tap or key (`fromTap`): the price drop and the reminder's ask open by themselves and rise unfelt.

## The moments

| moment | where | native | vibrate (ms) |
|---|---|---|---|
| `tap` | a control that does something: the proof token, the room's door at its lift, the ladder's workbench taps | impact light | 6 |
| `primary` | the screen's filled tap: Record, the results' way on, Continue on the streak's moment, Remind me, the pact's Next, every flow's tap, Today's Start, Lessons' Up next, Take this one, the Shop's Buy | impact medium | 8 |
| `toggle` | Settings' switches (and Haptics turned on), the Shop's wear | selection | 12 |
| `select` | a segmented control (the Log switch, the theme, Voice or Video, the level, the match check), a tab bar tap, a picture row, the introduction's answers | selection | 6 |
| `sheetOpen` | a sheet rising under the tap that asked for it | impact light | 8 |
| `sheetSnap` | a sheet let go after a drag, home or away, or closed from its scrim | impact light | 6 |
| `swipeLand` | a tab swipe landing on its neighbour, as the app moves | selection | 6 |
| `detent` | the tab bar's well dragged into each tab, the price stair's slider at each step | selection | 6 |
| `longPress` | the room's door hold filling | impact heavy | 12 |
| `countdownTick` | the last three seconds of think time and of the boss's reading | impact light | 6 |
| `recordStart` | the take starts: the mic open, the clock running (the recorder, Hostile Q&A) | impact heavy | 30 |
| `recordStop` | Stop claims the take (the recorder); Done, once the mic is closed (Hostile Q&A); Stop on the say test | impact medium, light at 100 | 20, 40, 20 |
| `spin` | a reel starts: Today's topic, the roulette, the boss wheel | impact medium | 20 |
| `reelTick` | each candidate taking the reel's window, spacing out as it brakes, never closer than 68 ms to the one before or to the spin (the guard, and 8 for a late timer) | selection | 6 |
| `reelLand` | the reel's stop, or a tap that lands it early | impact medium | 10, 30, 10 |
| `cutIn` | Hostile Q&A's next question arrives | impact heavy, light at 90 | 10, 30, 10 |
| `lineCross` | the glance's count passes your line, with its note (#537) | selection | 6 |
| `starLand` | each star on the glance, as its ding plays, 60 ms into its landing | impact light / medium / heavy | 10 / 14 / 18 |
| `scoreSettle` | a number landing: a starless glance's count stopping, the trait ring's real rise | impact light | 14 |
| `nearMiss` | the glance's count stopping 1 to 3 under your line (#49) | impact light | 6, 30, 6 |
| `coinsPaid` | the payout on three stars | impact light at 0, 70, 140 | 8, 40, 8, 40, 8 |
| `roundWon` | a game round's reveal and its sound, a swap proved, a first, Hostile's claim held | notification success | 12, 40, 18 |
| `newBest` | a personal best on the glance | notification success, light at 150 | 12, 40, 24 |
| `lessonDone` | a lesson's last practice, on the glance | notification success, heavy at 160 | 12, 40, 18, 40, 24 |
| `levelUp` | a level reached (a trait's or a game's rung), the week's boss scored | heavy, heavy at 110, success at 240 | 20, 40, 20, 40, 40 |
| `ringClose` | a ring closing on its edge (never on arrival) | notification success | 12, 40, 18 |
| `streakFlame` | the streak's flame lighting, as its sound starts | impact heavy | 20 |
| `weekFill` | the streak's count rolling and today's day filling (at once under reduced motion) | notification success | 30 |
| `comeback` | a glance after a break (#535), where no bigger moment owns it | impact medium, light at 120 | 14, 60, 14 |
| `hop` | the Paw landing on its step on the price ladder | impact medium | 8, 40, 8 |
| `purchaseDone` | the Shop's buy landing | notification success | 20, 40, 20 |
| `saved` | a thing asked for is kept: the reminder's hour saved | notification success | 12, 40, 12 |
| `error` | a failure after an act: the mic refused, a take refused for good, Hostile's turn failing, a buy refused, a reminder that did not save | notification error | 30, 40, 30, 40, 30 |
| `warning` | a take kept but not scored: offline, the server silent, too short | notification warning | 20, 60, 20 |
| `pactShake` | each shake (or hold step) of the pact, heavier as it fills | impact light / medium / heavy | 18 |
| `pactKept` | the pact's promise | notification success, heavy at 150 | 30, 50, 90 |

## Silent on purpose

- Scroll, and a count's every step (XP's ticks on You are heard, not felt).
- The recorder's cut-ins while the mic is hot: a phone's motor in the silence Demos asks for is a sound the envelope hears as yours (F1). Hostile's verdict rows, which are a model's read (F8), except "Held the claim" when it wins, which has its sound.
- A sheet or a screen that opens by itself, and anything on a screen nobody touched.
- Every moment in an iPhone's Safari that is not under a TapTick.

## Left for the phone in the hand

- iOS mutes the Taptic Engine while a session records audio, unless the app allows it (`AVAudioSession.setAllowHapticsAndSystemSoundsDuringRecording(true)`). Until the shell decides, Record's press is felt (before the mic opens) and the take's start and stop may not be. That switch belongs to the shell (ios/), not here.
- The renderings were chosen from the HIG and the sound kit, not felt on a phone: no browser on this machine has a Taptic Engine. `scripts/check-haptics.mjs` proves the routing, the moments firing on a fixture walk and Safari's tick; Timothy's iPhone is the test of the feel.
