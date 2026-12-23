# Motion, sound and feel

Area: motion-sound. How the app moves, sounds and feels, with numbers taken from real 60 fps recordings, plus what Duolingo itself has said in public.

We copy the system (timing, order, what triggers what). We do not copy the drawings, characters, words or the actual sounds. No clip, frame or sound in this folder may ship.

**Where each fact comes from**

| Tag | Meaning |
|---|---|
| **M** | measured by me, frame by frame, in a public clip |
| **D** | said by Duolingo or its staff, with a link |
| **B** | from Duolingo's old brand site, read through a search index. The site is gone: `design.duolingo.com` now redirects to the blog |
| **T** | third party |
| **S** | from another spec in this folder |
| **I** | my own reading or advice |

Two files to open:

- **Working reference, neutral colours:** `(session scratch, not kept) research/motion-sound-recipe.html`. Press, answer panel, bar, stat cards, rows, mic key. Tested in Chromium against the recordings: panel within 0.8%, pop within 0.3%, bar within 2.6%. It has a "Release: snap / pop" switch.
- **The proof for section 2:** `(session scratch, not kept) research/motion-sound-one-spring.png`

---

## 0. The ten things that make it feel the way it does

1. **A key moves in zero time.** Down in one frame, up in one frame. No easing, no scaling, no darkening. (1)
2. **One spring carries everything that travels.** Feedback panel in and out, and the whole screen sideways, share one curve with no overshoot. The bottom sheet is almost the same. (2)
3. **Everything a tap causes starts on the same frame.** Colour, label, panel, bar and sound. (3)
4. **If the tap takes you away, the key never comes back up.** It goes from down-and-blue to down-and-grey and stays there while the screen leaves. (1)
5. **Bounce is kept for things that were not there a moment ago.** 8% past full size, settled in 0.2 s. Keys, options, panels and screens do not bounce. (6)
6. **Fast event, long rest.** Each thing on a results screen takes 130 to 250 ms, then nothing moves for 280 to 580 ms. That rest is what makes it read as a sequence. (7)
7. **Keys are silent.** Sound is only for outcomes. (10)
8. **Every sound is in one key**, and a run of successes climbs the chord. (10)
9. **Haptics are spent on big moments, on purpose, to make people stop and look.** (11)
10. **On a mistake, the character reacts first and the verdict comes half a second later.** Seen in a chess exercise only. (4)

---

## 1. The key

Clip: [Button Tactile Interaction](https://60fps.design/shots/duolingo-button-tactile-interaction), Dec 2024. Frames 10, 11, 40, 41: `(session scratch, not kept) mobbin/motion-sound/press-cta-frames-10-11-40-41.webp`

### 1.1 What moves (M)

| | Rest | Pressed | Change takes |
|---|---|---|---|
| Face | 44 tall | 44 tall, 4 lower | **1 frame (16.7 ms or less)** |
| Lip (the darker edge under the face) | 4 | gone | same frame |
| Bottom edge | fixed | fixed, to 0.02 pt | never moves |
| Label | on the face | moves with it, 4 lower | same frame |
| Width | 398 | 398 | no scaling |
| Face colour | `#1B9AF4` in the clip | `#1B9AF4` | no darkening |
| Coming back up | | | **1 frame** |

There is no frame in between, in either direction. Every press I found goes down the same way. On the way up there are two exceptions, the last two rows:

| Press | Build | Lip | Travel | Held | Up |
|---|---|---|---|---|---|
| Filled key on a dialog | Dec 2024 | 4 | 4 | 500 ms | 1 frame |
| Main key, CHECK | Dec 2024 | 4 | 4 | 233 ms | 1 frame |
| Answer row, outlined | Dec 2024 | 2 + 2 border | 2 | 150 ms | 1 frame |
| Goal rows, outlined, three taps | Jul 2025 | 2 + 2 border | 2 | 67 ms each | 1 frame |
| Main key, TRY AGAIN | Jul 2025 | 4 | 4 | 133 ms | 1 frame, then rides out with its panel |
| Main key, CONTINUE | Nov 2025 | 4 | 4 | 200 ms | does not come up, see 1.2 |
| **Big mic key** | Jul 2026 | **6** (on a 78 tall key) | 6 | 133 ms | **overshoots, see 1.3** |

The lip grows with the object: 2 on outlined rows, 4 on a 48 key, 6 on a 78 key, 8 on a path node (S, home-path.md).

### 1.2 What happens on release (M)

| The tap leads to | The key does this |
|---|---|
| A result on the same screen | comes up in one frame, already carrying its new label and colour |
| Choosing an answer | row comes up first, turns its selected colour **1 or 2 frames later**. In the 2024 build both in one frame. No bounce |
| The main key becoming available | grey-and-down to coloured-and-up in **one frame**, the same frame the answer is selected |
| Leaving the screen | **stays down**, turns grey on the release frame, then fades with the screen over about 300 ms (`streak-ordinary-day-2025-11.webp`, frames 406 and 418) |

So "disabled", "pressed" and "used" are one position. The web app has the same rule (S, dark-web.md section 3).

### 1.3 The one key that pops (M)

Clip: [Voice Speak Button](https://60fps.design/shots/duolingo-voice-speak-button-interaction), Jul 2026. The mic key on speaking exercises:

- **Let go:** one frame from 6 down to 1.5 above rest, back to rest over 4 more frames (67 ms).
- **Ready again** (grey to blue): one frame from 6 down to 3.4 above, peak 3.9, back to rest in 133 ms.

As a share of the lip: 24% on release, 62% on "ready again". No ordinary key did this in the builds where I saw one pressed (Dec 2024 to Nov 2025), and in this same 2026 clip the ordinary main key arrives without it.

### 1.4 CSS

```css
.key { height: 44px; margin-bottom: 4px; border-radius: 12px;
       background: var(--face); box-shadow: 0 4px 0 var(--lip); }   /* no transition */
.key[data-down], .key:disabled { transform: translateY(4px); box-shadow: none; }
.key:disabled { background: var(--off); color: var(--off-ink); }

/* optional pop on release, in shares of the lip (measured on the mic key) */
@keyframes let-go { 0% { transform: translateY(calc(var(--d) * -.24)); box-shadow: 0 calc(var(--d) * 1.24) 0 var(--lip) } }  /* 67ms linear  */
@keyframes ready  { 0% { transform: translateY(calc(var(--d) * -.54)); box-shadow: 0 calc(var(--d) * 1.54) 0 var(--lip) }
                   14% { transform: translateY(calc(var(--d) * -.62)); box-shadow: 0 calc(var(--d) * 1.62) 0 var(--lip) } }  /* 133ms linear */
```

Press on `pointerdown`, act on release. Keep a quick tap visible: the shortest press in the recordings was 67 ms (4 frames).

**My advice (I).** Down must be 0 ms. A 45 ms ease means the key is still moving three frames after the finger has arrived, and that lag is what makes web buttons feel soft. For the way up there are two honest choices:

- **Snap** (0 ms) is exactly what their ordinary keys do.
- **Pop** (one frame to slightly above, then 67 ms to settle) is what their newest mic key does. The brief asks to *see* keys pop back up, so I would use pop on the main key and the record key, and snap on rows, tabs and small keys. A long springy return (190 ms) is neither.

### 1.5 What others publish about this button (T), and what is wrong with it

| Claim | Where | What the frames show |
|---|---|---|
| Pressed face turns `#58A700` | [shadcn.io](https://www.shadcn.io/design/duolingo) | No. `#58A700` is the lip. The face keeps its colour |
| Darkens to 95% on press | [blakecrosley.com](https://blakecrosley.com/guides/design/duolingo) | No |
| 180 ms press with overshoot | [open-design.ai](https://open-design.ai/systems/duolingo/) | No. One frame |
| Moves 2 px, shadow trims | [webdesignhot.com](https://www.webdesignhot.com/api/design-md/duolingo.md) | 4 on filled keys. 2 only on outlined ones |
| Radius 16, height 50, label 15 bold capitals with 0.8 tracking (web) | shadcn.io, read from the live stylesheet | Agrees with dark-web.md. The iOS key is 48 tall, radius 12 |

---

## 2. One spring for everything that travels (M)

| Move | Clip, uploaded | Best fit | Error |
|---|---|---|---|
| Right-answer panel in, 161 pt | [5 in a Row Thunder](https://60fps.design/shots/duolingo-5-in-a-row-thunder-animation), Dec 2024 | ω 23, ζ 1 | 0.4% |
| Wrong-answer panel in, 168 pt | [Chess Incorrect](https://60fps.design/shots/duolingo-chess-incorrect-interaction), Jul 2025 | ω 22.5, ζ 1 | 0.3% |
| Panel out | same | ω 23, ζ 1 | 0.4% |
| Whole screen sideways | [Lesson Complete](https://60fps.design/shots/duolingo-lesson-complete-interaction), Aug 2024 | ω 23.5, ζ 1 | 0.3% |
| Bottom sheet up, 482 pt | [Allow Notifications](https://60fps.design/shots/duolingo-allow-notifications-sheet), Aug 2024 | ω 21, ζ 1 | 0.7% |
| Bar inside a lesson | 5 in a Row Thunder | ω 35.5, ζ 1 | 1.1% |
| Bar on a goals screen | [Daily Quest Fill](https://60fps.design/shots/duolingo-daily-quest-chest-progress-fill-animation), Jul 2025 | ω 9, ζ 1 | 0.7% |

Error is the average miss, letting each clip's start slide by up to one frame. ζ 1 means the spring stops dead, with **no overshoot**. ω 23 is stiffness 529, damping 46, mass 1.

Half way at 73 ms, 90% at 169 ms, 97% at 233 ms, done at 400 ms. So it covers most of the distance almost at once and then eases for a long time. These look like no-bounce springs set to about 0.25, 0.4 and 1.0 s (I).

```css
--move: linear(0,.078 5%,.235 10%,.402 15%,.55 20%,.67 25%,.763 30%,.832 35%,.883 40%,.919 45%,.945 50%,.963 55%,.975 60%,.989 70%,.996 80%,.999 90%,1);
--move-ms: 400ms;        /* panels, sheets, screens */
--fill-ms: 260ms;        /* the bar inside a lesson, its own list is in the recipe */
--slow-ms: 1000ms;       /* the bar on a results screen, same --move list */
```

Without `linear()`: `cubic-bezier(.23, 1, .32, 1)` at 440 ms. That is within 0.7% if you allow it to start one frame late, and 3% off if you do not.

A panel leaves as calmly as it arrives. It is not faster on the way out.

---

## 3. The right answer, frame by frame (M)

Clip: 5 in a Row Thunder, Dec 2024. Picture: `(session scratch, not kept) mobbin/motion-sound/correct-answer-frame-by-frame-2024-12.webp`

| ms | What happens |
|---|---|
| 0 | Finger on an answer. Row drops 2 |
| 150 | Finger up. **One frame:** row comes up and turns blue, main key goes from grey and down to green and up, label changes to CHECK |
| 300 | Finger on CHECK. Key drops 4 |
| 533 | Finger up. **One frame:** key comes up saying CONTINUE, the chosen row turns green, the bar turns gold and starts to move, "5 IN A ROW" appears, the panel's top edge enters from below. The sound belongs to this frame too (10.2) |
| 533 to 933 | Panel rises on the 400 ms spring, **behind the key, which does not move** |
| 533 to 733 | Bar grows 16.5 pt. 87% there in 100 ms |
| 583 | Spark shapes leave the bar's tip, two small sparkles appear inside the row's corners |
| 533 to 1130 | Only on a run of five: a bolt joins bar, answer and key, flickers and leaves |
| 1300 | Everything still. Nothing loops |

Panel height is 161 pt including the area under the key.

**Bar on a goals screen:** fills on the slow spring (97% at 600 ms), then waits. About a second after it started, a ring opens at its tip to about 80 pt across and thins to nothing over 550 ms (`goal-bar-fill-and-ring-2025-07.webp`). Fill, pause, ring. The ring marks the landing, so it must not overlap the movement.

---

## 4. The wrong answer, frame by frame (M)

Clip: Chess Incorrect, Jul 2025. Picture: `wrong-answer-frame-by-frame-2025-07.webp`. This is a chess exercise with no CHECK step, so the order may differ slightly elsewhere.

| ms | What happens |
|---|---|
| 0 | The piece lands |
| about 70 | The character starts to flinch: head down, then eyes shut |
| 150 to 430 | A thin red ring opens from the piece and fades |
| **567** | Verdict. One frame: the grey key becomes a red TRY AGAIN and the hint button beside it goes. Panel starts to rise |
| 570 to 650 | The opponent's reply is played while the panel rises |
| 612 | The low sound starts |
| about 850 | Eyes open again. He looks unimpressed, not angry |
| 950 | Panel settled |
| on TRY AGAIN | Key drops 4. On release the panel and key slide away together, and the board steps back to where you were |

- The person sees the feeling before the judgement. There are 567 ms between the move and the verdict.
- Nothing shakes. No red flash, no screen tint.
- The red lives only in the panel's text and key. The panel ground is the normal raised grey (dark mode).

---

## 5. Sheets, toasts and the mascot's beat (M)

**Bottom sheet** (`bottom-sheet-2024-08.webp`)

| ms | |
|---|---|
| 0 to 240 | Page dims to 43.5% black, ease-in-out |
| 350 | Sheet starts to rise. **The dim finishes first** |
| 350 to 800 | Sheet up, nearly the same spring, no overshoot |
| from the first visible frame | The mascot in it is already moving |

**Toast** (`toast-2026-02.webp`, clip is about 15 fps so these are rough)

| ms | |
|---|---|
| 0 to 200 | A small disc hops up from the bottom edge |
| 200 to 400 | Falls back a little |
| 400 to 580 | Stretches sideways into the full bar |
| 580 to 650 | Text fades in |
| next 4400 | Holds |
| last 200 | Text fades first, bar shrinks to a disc and goes |

**Mascot beat between questions** (`mascot-beat-between-questions-2024-08.webp`). He leaps in from below (150 ms), the line fades in 150 ms after he arrives, he hangs for about 500 ms, he drops out (270 ms). **1.1 s in all, no tap needed.** The bar and the close button stay put.

**Tapping an illustrated object** such as a chest (`tap-on-an-illustrated-object-2025-10.webp`): it squashes for about 100 ms, then hops with a few degrees of tilt, twice, over about 800 ms. Drawings squash. Interface parts never do.

---

## 6. How a new thing arrives (M)

**The pop.** Rows appearing one by one, Jul 2026, `speaking-finale-rows-and-panel-2026-07.webp`:

| Frame after it shows | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Scale | .886 | .984 | 1.043 | 1.073 | **1.078** | 1.078 | 1.073 | 1.062 | 1.054 | 1.035 | 1.024 | 1.011 | 1.003 |

Peak 8% over at 75 ms, settled at about 215 ms. **The next row starts 183 ms after the last one, just as it lands.** They take turns; they do not overlap like a wave.

**The stat card.** Every frame: `stat-card-arrival-every-frame.webp`

| ms | |
|---|---|
| 0 to 67 | Scales from 0.3 to 1, no overshoot, as a **grey** outline with "0:00" already in colour |
| 100 | Outline turns the card's colour in one frame |
| 100 to 250 | The label tab rises out of the top edge, its text rising inside it, cut by the edge |
| 117 to 250 | Digits roll upward, right-hand digit first. Only **three values in between** (0:00, 0:01, 2:33, 3:44, 3:45). It is a slot reel, not a counter |

A quarter of a second in all, then still.

---

## 7. The results queue (M)

Clip: Lesson Complete, Aug 2024. Picture: `results-queue-2024-08.webp`

| ms | Event | Rest after it |
|---|---|---|
| 217 to 617 | Whole screen slides in from the right, title and key included | 400 |
| 1017 | First card arrives, rolls 00, 10, 20 | 350 |
| 1600 | Tab rises: reason one. 20 to 23 | 470 |
| 2233 | Tab text swaps in one frame: reason two. 23 to 28 | 400 |
| 2750 | Card turns purple in one frame: bonus. 28 to 56 | 280 |
| 3183 | Tab swaps: the total | 350 |
| 3533 | Second card | 580 |
| 4367 | Third card, done at 4617 | |

- Something happens about every half second. Each event is short and the space around it is not.
- One card explains itself by changing its label. It does not spawn new cards.
- Words swap in one frame. Only numbers roll.
- In this 2024 build the main key is there from the start. In the Nov 2025 streak and the Dec 2025 results (S, celebration.md) it waits until the numbers have landed. Follow the newer rule.

---

## 8. The streak

### 8.1 An ordinary day, the newest version I found (M)

Clip: [127 Day Streak](https://60fps.design/shots/duolingo-127-day-streak-animation), Nov 2025. Pictures: `streak-ordinary-day-2025-11.webp`, `streak-ignition-every-few-frames-2025-11.webp`

| ms | What happens | Why it works (I) |
|---|---|---|
| 0 to 470 | Cold flame, yesterday's number, both grey. Nothing moves | You are shown "before" |
| 470 to 570 | Flame squashes to a pill | wind-up |
| 620 to 820 | The pill warms: grey, gold, pink | |
| 880 to 1500 | It leaps, whirls and hangs at the top | the wait |
| 1530 | Falls, stretched thin. The last digit is already sagging | |
| **1600** | **Lands flat.** Ring opens almost to the screen edges and is gone in 220 ms. The digit rolls, and at 1670 the whole number turns hot in one frame | the number changes because something hit it |
| 1600 to 1870 | Stays flat | a held squash gives it weight |
| 1890 to 2420 | Shoots up to more than twice its height and flickers | |
| 2420 to 2800 | Drops to normal size. Everything slides up to make room | |
| 2220, 2350, 2520 | "day streak", week row, line of text arrive, about 150 ms apart | |
| 2920 to 3420 | Today's dot hops out of the row and lands in its place | |
| 3670 to 4000 | The key fades in | the key arrives last |
| on CONTINUE | Everything but the flame fades in 300 ms. The flame squashes to a pill, then a sparkle, and is gone 1.1 s after release | the exit matches the entrance |

Colours here (dark mode): number gradient `#F53B55` to `#FB4927`, label `#FC5014`, flame `#FC5406` with a pink rim `#FCB0E0` and a white core.

### 8.2 A milestone day (M, D)

Clip: [3 Day Streak](https://60fps.design/shots/duolingo-3-day-streak-animation), Oct 2024, and Duolingo's own GIF on [its blog](https://blog.duolingo.com/how-duolingo-streak-builds-habit/), timed in `duolingo-blog-streak-gif-timed-2022.webp`.

| s | |
|---|---|
| 0.2 to 0.45 | Old number rolls to the new one, both grey, then the new one turns orange in one frame |
| 0.5 to 1.4 | Mascot fades in and idles |
| 1.4 to 1.7 | He crouches, arms out |
| 1.75 to 3.0 | Leaps and spins in the air |
| 3.0 to 3.4 | Tucks in and starts to glow |
| **3.4 to 3.6** | Screen turns orange, ring, wings out |
| 3.6 to 4.8 | **Holds the pose for 1.2 s** |
| 5.6 to 6.1 | Everything slides up |
| 6.2 to 6.5 | Week card pops in |
| 6.7, 7.3 | The two missing days fill, today last, with sparks |
| 7.75 | The key fades in, against 3.7 on an ordinary day |

### 8.3 What Duolingo says about it (D)

- "Timing is everything in animation. Multiple passes of rough animation are done to experiment with different variations on an idea before refining the overall rhythm and energy." [Blog, 2022](https://blog.duolingo.com/streak-milestone-design-animation/)
- They dropped balloons with numbers on them as "Cute, but not quite celebratory enough, energy-wise." Same post.
- The new animation made a new learner 1.7% more likely to still be there after 7 days. [Blog, 2022](https://blog.duolingo.com/how-duolingo-streak-builds-habit/)
- They show the number more than the flame now, because the fire idea does not mean the same thing everywhere (Shuttleworth interview, section 11).

---

## 9. Speaking exercises (M). Closest to our product

Clip: Voice Speak Button, Jul 2026. Pictures: `mic-key-live-meter-2026-07.webp`, `speaking-success-card-2026-07.webp`

**The mic key is also the level meter.** 171 x 78 pt including a 6 lip. On release the mic icon is replaced, inside the key, by nine capsules 6.3 wide on a 12 pitch. Silent: 8 tall. Speaking: up to 35, tallest in the middle, like a hill. There is no second visualiser anywhere. The key stays **up** while it listens.

| ms after the word is recognised | |
|---|---|
| 0 | Mic key locks: grey and down, one frame. The card dips slightly |
| 150 to 170 | Card lifts, the word turns green, a pale band sweeps across it for 400 ms. **The note plays here** |
| 270 to 700 | Two small sparkles in opposite corners |
| 800 | Next card springs up from the stack |
| **1550** | Mic key pops back up, ready. **No tap needed. You just keep talking** |

When the stack is done: the card shrinks away (250 ms), **730 ms of an empty screen**, then panel, two-note sound and combo label on one frame, and the words you got come back as a list, one pop every 183 ms.

"CAN'T SPEAK NOW" sits in quiet capitals at the bottom the whole time.

**If the wait is not ours to control** (D). Lily's video call covers processing delay by thinking: "if there's any processing delay, it looks like she's pondering what you said. It's subtle but crucial." [Rive, 2025](https://rive.app/blog/duolingo-s-ai-powered-video-call-brings-lily-to-life). Eight head moves and eight body moves combine into 64 idles, so she never visibly loops.

---

## 10. Sound (M unless tagged)

Six of the clips carry the app's own audio. I measured pitch, length and level. Nothing here comes from Duolingo in writing.

### 10.1 One key: F sharp major

| Sound | Notes | Gap | Length | Seen in |
|---|---|---|---|---|
| Right | **F#6 up to A#6** (1480, 1865 Hz), with F#4, F#5 and F#7 ringing under and over it | 130 ms | 560 ms | three clips, Dec 2024, Jul 2026, Sep 2026. Unchanged |
| Wrong | **F#5 down to C5** (740, 523 Hz) | 125 ms | 505 ms | Jul 2025 |
| Words said right, one after another | C#5, F#5, A#5, C#6, F#6, each with its lower octave | one each | 300 ms | Jul 2026 |
| Streak | whoosh, low thump, then F#5, C#6, A#5, A#6 as a shimmer | | 2.6 s | Nov 2025 |
| Chest upgrades | low rumble rising for 250 ms, hit, then notes from the same chord | | 430 ms each | Oct 2025 |

A musician's blog heard the same two pairs in 2022: "a pair of sixteenths notes from F# to A#" and, for wrong, "from F# to C ... a Tritone" (T, [right](https://www.losdoggies.com/archives/8816), [wrong](https://www.losdoggies.com/archives/8842)).

- **Tone:** close to pure, like a small struck bar. Fast attack (5 ms or less), 20 dB down after about 270 ms, short tail.
- **Wrong is lower and duller, and no louder.** Its energy settles near 600 Hz, against about 1700 for right.
- **The small per-word notes are 4 to 10 dB quieter** than the final sound in the same clip, so the last one still lands.
- **A run of successes climbs the chord.** The final F# to A# finishes it. That is why the end of an exercise feels like an arrival.

### 10.2 When it plays

- On the frame the verdict appears: 13 ms before, 22 ms after and 45 ms after, in the three clips I trust. (The Dec 2024 clip is 290 ms late. I put that down to the recording.)
- With the picture's hit, not with its start: the word's note comes when the card turns green, about 170 ms after the key locks.
- **Never on a press.** TRY AGAIN, CONTINUE and the mic key are digital silence through the whole press and release, in clips where other sounds play. CHECK's release is silent too (a voice is still talking during its press).
- The one exception is a thing you pick up. A chess piece makes a very quiet tick, 20 to 30 ms, when lifted and when dropped (Sep 2026). Nothing did in the Jul 2025 clip.
- The streak had no sound in December 2024 (D: "we don't have sound effects on the streak"). By November 2025 it did.

### 10.3 For us (I)

- Our kit (`lib/sound-recipes.ts`) is already in one key, D major, for the same reason. Keep it. This is evidence that it is the right shape.
- Use the climbing chord for anything counted out loud: D, F#, A, D, F#.
- F# rising to A# is their signature. D major has no A#, so we cannot land on it by accident.
- The size of a good "yes": two notes, 130 ms apart, the second a third to a fifth higher, half a second in all.

---

## 11. Haptics

### 11.1 What is known

| Fact | Source |
|---|---|
| Settings has three separate switches: Sound effects, Haptic feedback, Animations | **D**, [blog, Jan 2026](https://blog.duolingo.com/learning-with-hearing-aids/) |
| A Delight team works on "lesson combos, random reward chests, lesson complete, animations, sound effects, haptics" | **D**, [job post, Apr 2026](https://freehire.me/jobs/senior-ios-engineer-ii-duolingo-3mj7ayhe) |
| "there being a really cool haptic pattern as you extend your streak ... all of this stuff wins" | **D**, Jackson Shuttleworth, group product manager for retention, on [Lenny's Podcast, Dec 2024](https://www.lennysnewsletter.com/p/behind-the-product-duolingo-streaks) ([transcript](https://pickscribe.com/v/_CCwoQZH5hI), automatic, lightly cleaned) |
| Why: "it causes you to pause on that screen ... I want you to stop ... you got to be careful not to do this for too many screens" | same |
| Engineers made them by feel at first, then product designers, now the motion studio they bought: "haptics very close to that" | same |
| The streak's buzz is noticeably stronger than the others | **T**, [Samsung forum](https://eu.community.samsung.com/t5/galaxy-s24-series/vibration-motor-causing-crackling-rattling-sound-near-camera/td-p/13205726) |

**Not known:** which pattern plays on right, wrong, a press or a selection. No public source says, and recordings cannot show it. Anyone who gives exact values is guessing.

### 11.2 Platform rules worth following

[Apple](https://developer.apple.com/design/human-interface-guidelines/playing-haptics): "match the intensity and sharpness of a haptic with the intensity and sharpness of the animation it accompanies." "Avoid overusing haptics." "Make haptics optional." "Ensure that haptic vibrations don't disrupt experiences involving device features like the camera, gyroscope, or microphone." The last one matters most to a recording app.

On the web: Safari on iPhone still has no vibration API ([caniuse](https://caniuse.com/vibration), through iOS 27). The switch-control trick works on 17.4 to 26.4 from code. From 26.5 it needs a real finger tap on a native switch and gives one tick (T, [@haptics](https://haptics.kushagragolash.dev/)). So in Safari on 26.5 and later, a verdict that arrives by itself cannot be felt.

### 11.3 For us (I)

| Moment | Haptic | Lands on |
|---|---|---|
| Main key down | one firm tap | the frame the face hits the bottom, not the release |
| Row or tab chosen | one lighter tap | same |
| Good verdict | success | the panel's first frame, with the sound |
| Number or star lands | one tap each, last strongest | the landing |
| Streak | building ticks, then one heavy | the flame's impact |
| While the mic is open | nothing | |

---

## 12. When it gets louder, and when it does not

The same event is told at three sizes (M, and S for the look of the ordinary one):

| | Ordinary right answer | 5 in a row | 9 in a row, bonus (Sep 2026) |
|---|---|---|---|
| Bar | green | turns gold, spark shapes | turns blue, crackles |
| Centre | nothing | thin bolt, 600 ms | full-height bolt, large object spins in, character changes |
| Key | green | green | electric blue, then back to green |
| Lasts | 0.4 s | 0.65 s | about 1.7 s |

So most answers are quiet, which is why the loud one works. Picture: `combo-9-celebration-2026-09.webp`

What they say (D):

- "Every new feature needs to have some amount of fun and delight. We might not need the most elaborate animations in the first iteration of a feature, but there should always be a hint of the magic that learners love." [Handbook](https://handbook.duolingo.com)
- "Tight visual design, perfect copy, and seamless interactions are the baseline. Nothing should feel clunky or inconsistent." Handbook
- "Instead of telling learners how to use Duolingo with pop-over messages and lengthy onboarding flows, we let design, animation, and simple prompts do the 'showing.'" Handbook
- A LinkedIn post by their motion team, seen only as a search summary, lists five principles: make people feel something; every animation has a beat, even without sound; play with expectations; motion matches its purpose; get to the point.

---

## 13. Flat ground, raised keys (D)

The strongest support for "everything else sits flat" is their own February 2026 post, [How we refreshed our core tabs](https://blog.duolingo.com/core-tabs-redesign/):

- "We also cleaned up our visual spacing by purposefully using the whitespace around the components instead of forcing containers around them."
- "we evolved our type system to be consistent and intentional with a minimal number of styles."
- "we created tiered sizes based on each tab's purpose while keeping the titles consistently positioned."
- "Good design means knowing what to remove and what to keep."
- They tried four directions: solid colour headers, soft gradients, cards, and flat with white space. What shipped looks closest to the flat one, with coloured headers only where a tab has a character to show (I, from their pictures).

Before and after: `duolingo-blog-core-tabs-before-after-2026.webp`. The card outline and the inner dividers go. The two keys keep their lips. All six tabs: `duolingo-blog-core-tabs-all-six-2026.webp`.

---

## 14. Colour names

Named after animals. Hex values agree across the sources marked.

| Name | Hex | Job | Source |
|---|---|---|---|
| Feather Green (Owl) | `#58CC02` | main action, right | T, and measured in S |
| Mask Green | `#89E219` | mascot's face | B names it, T gives the hex |
| Tree Frog | `#58A700` | **lip of green**, green text | T, S |
| Sea Sponge / Turtle | `#D7FFB8` / `#A5ED6E` | right: fill / border | T, S |
| Macaw | `#1CB0F6` | second action, links | B |
| Whale | `#1899D6` | **lip of blue**, selected text | T, S |
| Blue Jay | `#84D8FF` | selected border | T, S |
| Cardinal | `#FF4B4B` | wrong | B |
| Fire Ant | `#EA2B2B` | **lip of red**, wrong text | T, S |
| Bee | `#FFC800` | points, gold | B |
| Fox | `#FF9600` | streak, in the older look | B |
| Beetle | `#CE82FF` | purple, bonus | T |
| Humpback | `#2B70C9` | deep blue | T |
| Eel | `#4B4B4B` | text, in place of black | B |
| Wolf | `#777777` | second text | B |
| Hare | `#AFAFAF` | muted text, disabled label | B |
| Swan | `#E5E5E5` | border, lip of white, disabled fill, track | B |
| Polar | `#F7F7F7` | quiet fill | B |
| Snow | `#FFFFFF` | ground | B |

T is mostly [brand-atoms](https://brand-atoms.pages.dev/brands/duolingo), which says it copied the brand site and live stylesheet in May 2026. **The pattern to copy:** each action colour is a pair, face and lip, and a set of five greys does everything else.

---

## 15. Type

| | |
|---|---|
| Display | **Feather Bold**, custom, 2019, by Fontsmith with Johnson Banks. Headlines and logo, set in lowercase (T). "we redrew the logotype drawing inspiration from Duo's feathery form" ([Johnson Banks](https://www.johnsonbanks.co.uk/templates/work/duolingo)) |
| Interface, until 2025 | **DIN Next Rounded** ([Fonts In Use](https://fontsinuse.com/uses/59497/duolingo-app)) |
| Interface, now | **Duolingo Sans**, custom, by Bézier, designed 2025, "for the exclusive use by Duolingo. Several weights in upright and italic." ([Fonts In Use](https://fontsinuse.com/typefaces/250493/duolingo-sans)). Most articles still say DIN |
| Key label | 15, 700, capitals, 0.8 tracking (T, web; S agrees) |
| Rule | Never both faces in one sentence (T, [Canny](https://www.canny-creative.com/brand-breakdown/brand/duolingo/)) |

None can be licensed except DIN Next Rounded, which is a paid font.

---

## 16. Illustration rules

From the blog (D, [2020](https://blog.duolingo.com/shape-language-duolingos-art-style/)) and the retired brand site (B). Picture: `duolingo-blog-shape-language-2020.webp`

- **Three shapes only:** rounded rectangle, circle, rounded triangle. Pointed corners are off-brand. (B)
- **Count them.** Their own cat: 6 shapes "Not enough shapes / too abstract", **14 "Good!"**, 30 "Too many shapes". (D)
- "using the fewest details needed to get the point across." (D)
- "Keep your illustration to a few colors. Too many colors can hurt legibility when an object scales to a small size." No exact number is given. (B)
- Flat view, one line of sight. (B)
- Ground shadow is a **pill, never an oval**, because an oval implies perspective. (B) The app has since moved on: characters on the path stand on ovals (S, home-path.md).
- "framed with white negative space" and "clearly silhouetted". (D)
- Head and body are one or two shapes each. Eyes are geometric. The mouth is the least geometric part and sits to one side. (B)
- "In icon design as well as character design, if the overall shape is not appealing, then the details within that shape can't compliment it successfully." ([2013](https://blog.duolingo.com/reshaping-duo/)) (D)
- Exaggerate "key details almost to the point of caricature." (D)
- **Outlines:** I found no written rule. No outlines appear in their published examples. (I)

---

## 17. Accessibility

**Switches (D).** Lesson experience: Sound effects, Haptic feedback, Animations, Motivational messages, Listening exercises, Friends Quests, Friend Streaks. In-lesson: "Can't listen now", "Can't speak now", a slow replay button.

**Reduced motion.** On the web, slides and the bubble pop switch off and content still changes (S, dark-web.md). What the app does with the iOS setting is not documented.

**Contrast (computed).** Do not copy these. Theirs mostly fail the 4.5:1 rule for text:

| Pair | Ratio |
|---|---|
| White on green key | 2.1 |
| White on blue key | 2.4 |
| White on red key | 3.3 |
| Green text on right panel | 2.7 |
| Red text on wrong panel | 3.5 |
| Selected label on its tint | 2.8 |
| Muted grey on white | 2.2 |
| Body text on white | 8.7 |
| Dark label on green key, dark mode | 9.3 |

Their own dark mode shows the fix: a dark label on a bright face.

**With motion off, keep the press (I).** It is feedback, not decoration, and at 0 ms there is nothing to reduce. Show settled frames for everything else.

---

## 18. How they build it (D)

- Characters and reward moments run in Rive. "In Rive, the design is the final product." Animators build the timelines, creative technologists the logic, engineers get one file and a page of notes on its inputs. ([Rive, 2024](https://rive.app/blog/creative-technologists-duolingo-s-solution-to-the-designer-to-developer-handoff))
- Lily's file is under 1 MB because it blends parts instead of storing every reaction. (Rive, 2025)
- Mouths: 20+ shapes per character, driven by timings sent beside the audio, not by video. A tap on a word replays that word and its mouth. The last state is the reaction to right or wrong. ([Blog, 2022](https://blog.duolingo.com/world-character-visemes/))
- They bought two motion studios, Gunner (2022) and Hobbes (2024). (T)
- "self-QA with design overlays." (core tabs post)

---

## 19. Against the current prototype

Read from `components/press/press.css` and `engine.ts` in the repo at 05:06 UTC today, while it was being edited. Nothing was changed.

**Already right, leave alone:** instant `pointerdown`, a minimum hold (95 ms; the shortest press I saw was 67), letting go when the finger slides off, fixed bottom edge, disabled = pressed, the main key going down and grey while a screen leaves, no haptic while the mic is open, one musical key.

| Part | Prototype | Recordings | Suggest |
|---|---|---|---|
| **Key, down** | 45 ms ease-out | 0 | **0. Change this first** |
| Key, up | 190 ms, `cubic-bezier(.34,1.7,.5,1)` | 0; or 67 ms with a 24% pop on the mic key | `let-go`, 67 ms, on main and record keys. 0 elsewhere |
| Record key | 60 ms down, 240 up | 0 down, 67 up | same, plus `ready`, 133 ms, when it becomes available again |
| Path node | 50 ms down, 200 up | not seen in a clip | 0 down |
| Choice, colour | 130 ms fade | one frame, after the row is up | 0 ms, one frame late |
| Main key becoming available | 160 ms fade, 190 ms rise | one frame for both | 0, or `ready` 133 ms |
| Answer panel | 260 ms | 400 ms spring | `--move` 400 ms |
| Sheet and dim | 320 and 180 ms, started together | dim 240, sheet starts at 350 and takes 440 | start the sheet after the dim. If 350 feels slow, 200 |
| Progress bar | 560 ms | 260 in a lesson, 1000 on a goals screen | two speeds |
| Stat cards | 380 ms each, 180 ms apart | 250 ms each, about 830 ms start to start | 250 each, 500 to 600 apart |
| Icon buttons, tabs | scale down in 45 ms | keys never scale | fine for things with no lip, but go down in 0 |

---

## 20. Checks for the look loop

1. Record the press at 60 fps. Is there any frame where the key is half way?
2. After Continue, does the key come up before the screen has gone? It should not.
3. On a verdict, do colour, label, panel, bar and sound share one frame?
4. Does anything that slides also bounce? It should not.
5. On results, is there a rest of at least a quarter of a second between events?
6. Do two sounds ever overlap and clash?
7. Is the loudest moment on this screen also the most important one?
8. With sound, haptics and motion all off, is everything still understandable?

---

## 21. Clips used

Each clip has its own page on 60fps.design, open without an account and listed in the site's public sitemap. The per-app collection page is paid beyond six clips. I had opened that page, and its source names every clip, before I saw the gate; from then on I went by the sitemap and the open pages. I took 14 clips, each to answer one question, for study only, which the site's terms allow. Dates are upload dates, so each build is that old or older. The site's written descriptions are AI-made and two were wrong when checked (they have a sheet sliding away and a counter ticking up that the frames do not show), so nothing here relies on them.

| Clip | Uploaded | Used for |
|---|---|---|
| [Button Tactile](https://60fps.design/shots/duolingo-button-tactile-interaction) | 2024-12-12 | press |
| [5 in a Row Thunder](https://60fps.design/shots/duolingo-5-in-a-row-thunder-animation) | 2024-12-15 | right answer, bar, sound |
| [Chess Incorrect](https://60fps.design/shots/duolingo-chess-incorrect-interaction) | 2025-07-05 | wrong answer, sound |
| [Voice Speak Button](https://60fps.design/shots/duolingo-voice-speak-button-interaction) | 2026-07-20 | mic key, meter, pop, notes |
| [Battery Fill Up](https://60fps.design/shots/duolingo-battery-fill-up-interaction) | 2026-09-07 | big combo, sound |
| [Lesson Complete](https://60fps.design/shots/duolingo-lesson-complete-interaction) | 2024-08-18 | results queue, screen push |
| [127 Day Streak](https://60fps.design/shots/duolingo-127-day-streak-animation) | 2025-11-26 | ordinary streak, sound |
| [3 Day Streak](https://60fps.design/shots/duolingo-3-day-streak-animation) | 2024-10-29 | milestone |
| [Set New Streak Goal](https://60fps.design/shots/duolingo-set-new-streak-goal-interaction) | 2025-07-14 | option taps |
| [Daily Quest Fill](https://60fps.design/shots/duolingo-daily-quest-chest-progress-fill-animation) | 2025-07-14 | slow bar, ring |
| [Allow Notifications](https://60fps.design/shots/duolingo-allow-notifications-sheet) | 2024-08-18 | sheet |
| [Copy Link Toast](https://60fps.design/shots/duolingo-copy-link-toast-bounce-interaction) | 2026-02-02 | toast |
| [Chest Open](https://60fps.design/shots/duolingo-chest-open-interaction) | 2025-10-09 | illustrated object, sound |
| [5 in a Row](https://60fps.design/shots/duolingo-5-in-a-row) | 2024-08-18 | mascot beat |

Evidence sheets: `(session scratch, not kept) mobbin/motion-sound/`. Accuracy: positions to about 0.3 pt, times to one frame (16.7 ms), clip colours shift a little from encoding.

---

## 22. Gaps

- **Haptic patterns.** No public source for right, wrong, press or selection.
- **No Duolingo post about the keys, or about sound.** Everything on both is measured.
- **The wrong answer in an ordinary lesson.** Only a chess clip. Whether the character still leads by half a second after CHECK is not known.
- **Path node press, unit complete, word-tile flight to the line.** No clip taken.
- **Question to question on iOS.** The recording in the repo covers the web version (S, dark-web.md section 4).
- **What the iOS app does with the system's Reduce Motion setting.**
- **Tap to skip** on results and streak. Not visible in any clip.
- **The old brand site** could only be read through a search index. `web.archive.org` could not be reached from here (connection reset, twice), so quotes tagged B are as the index gave them.
- **LinkedIn** answered 429 and I did not press it. The five motion principles are a search summary, not a quote. **Design Week** and **Medium** refused the request, and I left them.
- **An outline rule** for illustration. None found in writing.
