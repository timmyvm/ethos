# Celebration: everything after the last exercise

Reference app: Duolingo iOS. We copy geometry, layout, pacing, states and behaviour. We do not copy its drawings, characters, logo or sentences. Labels quoted below are there to identify a screen, not to be reused.

Sizes are in pt. Colours are hex, sampled from flat areas. `C/` means `(session scratch, not kept) mobbin/celebration/`. Ready-made overview sheets are in `C/_sheets/`. Working CSS for the main pieces is in `research/celebration-recipe.html` (rendered: `celebration-recipe.png`). It was laid over four real screens: every box lands within 1 pt (`celebration-proof.png`). Words and art in it are placeholders.

## 0. The ten rules

1. **Work is green, collecting is blue.** The forward button inside a lesson is green (red after a mistake, gold in a legendary run). The moment the lesson ends it turns blue and stays blue until the path comes back. All 37 distinct white reward screens in the Dec 2025 and May 2026 captures obey this.
2. **On a coloured ground the button is white.** Its label takes the ground colour, its lip is white at 70% opacity.
3. **One screen, one fact, one number.** The number is drawn in its topic colour: yellow for the result, orange for the streak, blue for gems, the month's colour for quests.
4. **The button has one home.** Its bottom edge is 50 above the bottom of the screen. If there is a second action, the main button moves up 56 and the text action takes the home slot. The only screens that shift it have a list above it (goal picker 16 higher, league nudge 9 higher) or a tab bar below it.
5. **The stack is anchored to the bottom.** Button, cards and last line of text are at fixed heights. A shorter message lowers the headline; it never moves the cards.
6. **The button waits for the number.** While a number, flame or bar is still moving there is no button on screen. It arrives when the number has landed. Nine mid-animation captures have no button; two chest captures do (section 7).
7. **A lip means you can press it.** Stat cards, quest cards and week rows have an even outline and no lip. Goal rows, share squares and buttons have a lip.
8. **The headline gives a reason, and one card shines for that reason.** Perfect lights the accuracy card, fast lights the time card, top score lights the XP card. Never two.
9. **Only the result screen is guaranteed.** Every other screen appears only when something changed that day. The chess, maths and story captures go result, then path, and that is all.
10. **Special days change the ground, not the layout.** A milestone uses the same positions on a full-bleed colour.

## 1. What was looked at

Four generations of the app are on Mobbin. Dates come from calendars and badges inside the captures.

| Generation | Frame | Where it is used below |
|---|---|---|
| Jul 2024 | 393 x 852 | history only |
| Dec 2024 | 393 x 852 | history, plus some mid-animation frames |
| **Dec 2025** | 393 x 852 | **main reference** |
| **May 2026** | 402 x 874 | **newest look**: quests, chest, boost, event reward |

Where two disagree I use the newest and say so. May 2026 has a softer typeface, new chest art and a brighter quest pink. Cap heights, button box, radii, borders and margins are the same as Dec 2025, so the geometry below holds for both.

Accuracy. Mobbin re-encodes its images, so flat colours drift by up to 5 per channel (white often reads #FFFDFE). A few captures (league result, Dec 2024 achievements) are in a different colour profile and read #53ADF0 where the rest read #1CB0F7. The hex values below are from the cleanest captures. Edges are good to about 0.3 pt. Type sizes are worked out from cap height (size = cap height / 0.712), so treat them as plus or minus 1.

## 2. The queue: order and button colour

Mobbin stitches flows from more than one sitting (day 5 and day 6 both appear in the first table), so read this as the order of the slots, not one single run.

### 2.1 A normal lesson, Dec 2025

Flow: https://mobbin.com/flows/c199f9a9-7a91-4795-8ba5-5a3c24847009 · `C/flow-lesson-dec2025/01..13` · sheet `C/_sheets/order-lesson-dec2025.jpg`

| # | Slot | Shown when | Main button | Second action | Ground |
|---|---|---|---|---|---|
| 1 | Stamp over the last exercise | last answer right | CONTINUE, **green** | none | lesson |
| 2 | Splash | captured once, so how often is unknown. It has no button, so it must be timed | none | none | white with a tilted band |
| 3 | **Result**, three stat cards | always | CLAIM XP, **blue** | share square on stories | white |
| 4 | Course score unlocked or raised | score changed | CONTINUE, blue | text link | white |
| 5 | Gem chest for that score | with 4 | CONTINUE, blue | none | white |
| 6a | Streak, ordinary day | first lesson of the day | I'M COMMITTED, blue | none | white |
| 6b | Streak, milestone day | goal reached | SHARE +20 GEMS, **white** | CONTINUE, white text | **orange** |
| 7 | Next streak goal | goal reached | I CAN DO IT, blue | none | white |
| 8 | Cosmetic unlocked by the streak | new widget skin | CONTINUE, blue | none | white |
| 9 | Friend streak | friend also practised | CONTINUE, blue | none | white |
| 10 | Friends quest progress | quest running | SEND XP BOOST 20, blue | MAYBE LATER, blue text | white |
| 11 | Daily quest progress | a quest moved | CONTINUE, blue | none | white |
| 12 | League nudge | near a line in the table | I CAN DO IT, blue | none | white |
| 13 | Path, counters already updated | always | none | none | white |

"Shown when" is read from the text on each screen, not from any documentation.

The order runs outward: what I just did, how far I am in the course, my habit, my friends, my tasks, my rank.

### 2.2 The very first lesson, Dec 2025

Flow: https://mobbin.com/flows/28c4b535-cb39-44f8-a273-6d20d428a8ab · `C/flow-goal-dec2025/01..09`

1. Result ("first lesson" headline), CLAIM XP, blue.
2. Mascot with clipboard and one speech bubble that opens the habit topic, CONTINUE, blue.
3. Streak day 1. First as a moving hero with nothing else on screen, then settled with the week row, I'M COMMITTED, blue.
4. Pick a streak goal: three rows, COMMIT TO MY GOAL, grey until a row is picked, then blue.
5. Widget offer, ADD WIDGET, blue, plus NOT NOW as text.
6. Partner event, full-bleed teal, JOIN THE QUEST, white, plus NO THANKS in white text.
7. Create a profile, CREATE PROFILE, blue, plus LATER as text.

The account ask comes last, after the first number, the first streak day and the first promise.

### 2.3 A day when all quests finish, May 2026

Flow: https://mobbin.com/flows/c37d3e49-5729-4d1c-9a11-f531e09ddd49 · `C/flow-suit-may2026/01..08` · sheet `C/_sheets/order-event-may2026.jpg`

Subscription ad (indigo #3D4EFF, lip #4123E8) > weekend quest progress (I CAN DO IT, blue) > all daily quests complete (OPEN CHEST, blue) > rare chest, no button, tap anywhere > epic chest, no button > boost, full-bleed purple (CLAIM MORE REWARDS, white, plus NO THANKS) > event progress (CLAIM SUIT, blue) > the item itself (share square + WEAR NOW, blue, plus SAVE IN PROFILE).

### 2.4 Older orders, for comparison

- Dec 2024, second lesson (https://mobbin.com/flows/40841c36-1296-4b96-95a1-1e1c60c64b83, `C/flow-lesson-dec2024/12..22`): result > mascot hops onto the course disc > score > the same score with a progress bar to the next one > chest > streak 2 > daily quest update > invite a friend > subscription offer > path.
- Jul 2024 (https://mobbin.com/flows/706ba483-579e-4628-9903-ba0809870d18, `C/flow-lesson-jul2024/15..23`): result > streak > quest complete (CLAIM REWARD) > chest bursts (no button) > gems counted > one full-bleed gold stat with a share offer > streak challenge > achievement > path.
- Legendary, Dec 2025 (https://mobbin.com/flows/1968c744-b6a3-43b2-98ad-2c49a55b3c2b, `C/flow-legendary-dec2025/`): gold prompt on black > exercises with **gold** buttons > checkpoint > result (blue) > black "earned" screen (gold button) > path, the disc is now gold.
- A second lesson on the same day, chess, maths or a story (https://mobbin.com/flows/7f446798-f87a-4eb5-8cfe-03e817a1290a, `C/flow-chess-dec2025/07..08`): result > path. Two screens in total.

### 2.5 What the label says

| Kind of screen | Label pattern | Examples seen |
|---|---|---|
| Something is owed to you | verb + the thing | claim XP, claim reward, open chest, claim suit |
| You are asked for a promise | first person | I'm committed, I can do it, commit to my goal |
| A fact to read | continue | continue |
| Closing a rare event | got it | got it |
| Refusal | short text button, no box | not now, maybe later, no thanks, later |

## 3. The button after a lesson

### 3.1 Box

| Part | Value |
|---|---|
| Position | x 16 to 377 (361 wide), top 753.4, bottom 801.4. On a 402 x 874 frame: x 16 to 386, top 776.3, bottom 824.3. Both leave 50 under it (34 safe area + 16). |
| Height | 48 = 44 face + 4 lip |
| Radius | 13 |
| Label | capitals, bold, cap height 11.0 (about 15), letter spacing about 0.8, centred on the 44 face, so 22 below the top |
| Disabled | 44 tall, **no lip, sits 4 lower** (757.4 to 801.4). Fill #E5E5E5, label #AFAFAF. The Dec 2025 goal picker uses a white label. |
| Icon in button | 22.6 x 21.6 chest, or 15.3 x 18 white gem plus price. Gap to label about 9. |

The disabled box is the pressed box in grey: face down, lip gone. When the button becomes available it rises 4.

### 3.2 Two actions

- Main button: top 697.4, bottom 745.4 (56 higher).
- Text action: same 48 slot at the bottom, no fill, capitals 15 bold, cap centre at 775.7. Blue #1CB0F6 on white, white on colour.
- Share square beside the main button: 54 x 48, radius 13.5, 2 outline #E5E5E5 and grey lip, blue icon 20 x 25 with a 2.3 stroke. Gap 7. The main button narrows to 302.

### 3.3 Colours

| Use | Face | Lip | Label | Seen on |
|---|---|---|---|---|
| Collect, continue, promise | #1CB0F6 | #1899D6 | #FFFFFF | every white screen after a lesson |
| Work (for contrast) | #58CC02 | #58A700 | #FFFFFF | check, continue inside a lesson |
| On a coloured ground | #FFFFFF | white at 70% (50 to 80% seen) | the ground colour | streak milestone, boost, call result, badge intro, shop purchase |
| Legendary | #FFC700, with two diagonal bands of #FFD900, each 69.5 wide at 45 degrees | #FFB100 | #8B3F00 | black screens only. Flat gold with no bands inside the lesson |
| Subscription | #3C4DFF | #4021ED | #FFFFFF | ads and offers in the queue |
| Secondary on colour | none, 2 outline + lip in the ground's pale tint | same tint | white | REPLAY on the song result |

Lip on white, measured: orange #FEE0B6 (70%), blue #BBE7FD (70%), teal #B4E0DD (70%), dark navy #C1BAC9 (70%), purple #E4D6EF (80%), magenta #D38FB6 (50%), gold #FEE17C (50%). All 173 buttons that were measured: `C/_sheets/buttons-measured.txt`.

## 4. Page frame, type and topic colours

### 4.1 Margins

- Buttons, bordered cards, goal rows: 16.
- Stat cards and the week row: 29, narrower than the button, so they read as a group and not as controls.
- Event screens: 24.
- No header, no close button and no progress bar in the queue. The top 54 is status bar, the rest is empty until the art. Detail pages opened from a list (achievement, event item) do get a grey close at top left and a grey share at top right, both 23 to 29 tall, #AFAFAF (the close is dark #4B4B4B in May 2026).
- The wallet (gem 21 x 26 and a 15 bold count, right edge at 375, y 74 to 100) appears only on screens where gems change or can be spent: quest progress, friends quest, freeze sheet, free chest.

### 4.2 Type

All rounded sans. Bold means the heavy cut.

| Role | Cap height | About | Line pitch | Colour |
|---|---|---|---|---|
| Splash headline | 37.7 | 53 bold | 64 | #FFC800 |
| Gems, friend streak headline | 24.8 | 34 bold | 40 | topic |
| Result, quest, "day streak", rarity | 22.0 | 30 bold | 38 | topic |
| Call result headline | 19.6 | 27 bold | | white |
| Statement (a full sentence) | 16.5 | 23 bold | 32, or 28 under a chest, stars, gold | #4B4B4B |
| Result subline | 14.6 | 20 regular | 30 | #777777 |
| Speech bubble, row title | 13.8 | 19 regular or bold | 28 | #4B4B4B |
| Stat value | 13.3 | 18 bold | | card colour |
| Button, day label, count | 11.0 | 15 bold | | |
| Row note | 11.0 | 15 regular | | #777777 |
| Stat tab label | 8.0 | 11 bold capitals | | white |

A statement highlights one phrase in the topic colour (the item, the amount, the minutes). Never more than one.

### 4.3 Topic colours

| Topic | Colour | Notes |
|---|---|---|
| XP and result | #FFC800 | bolt icon #FFDC00 |
| Accuracy | #58CC02 | target icon |
| Time, gems, freeze | #1CB0F6 | |
| Streak | #FF9600 | number is a gradient, see 5.6 |
| Perfect streak | #FF7643 | flat |
| Quests | the month's colour: December #CC348D, May #FA5BB7 | headline and bars. The quest tab header uses the same hue (May identical, December a darker #9A2C6A) |
| Boost | purple #8754CA to #5A33A6 | |
| League | text stays #4B4B4B, zones green #58A700 | |
| Legendary | gold on #000000 | |

## 5. The screens

### 5.1 Stamp on the last exercise

https://mobbin.com/screens/5031be58-3ae8-4951-926f-4d448430399a · `C/flow-lesson-dec2025/01.webp`
Call version: https://mobbin.com/screens/e8f6a18b-fce7-4236-bb62-739cb54cb3e7 · `C/flow-videocall-dec2025/06.webp`

White heavy italic capitals, 28 tall, on a thick outline in one colour (#FF9600 for the lesson, #FFC800 for the call). The outline is 6.5 above the letters and 12.5 below them, so the word looks like a sticker with a thick edge. The whole stamp is 201 x 48. Letters sit at slightly different heights. It covers the exercise for a moment. The green answer sheet and the green CONTINUE are already up behind it.

### 5.2 Splash

https://mobbin.com/screens/b2f67911-aff3-46eb-a7b5-e2055efb1772 · `C/lesson-complete-splash.webp`

- No button, no cards.
- Mascot at 286 x 323 (73% of the width), y 197 to 520, with a 17 pale outline (#DBFFBA) like a die-cut sticker.
- Behind it a band crosses the whole screen, tilted about 12 degrees, up to the right. Core #A7EE70, pale edges #DBFFBA about 35 thick, with torn steps and lighter speed streaks.
- Headline under it on two lines, 53 bold, cap tops at 640 and 703.
- Four rounded squares of confetti, 10 to 19, #FEE66F, rotated.

It works as a cut: one loud frame, then the calm result.

### 5.3 Result

Thirteen Dec 2025 versions, sheet `C/_sheets/results-all.jpg`. Main one: https://mobbin.com/screens/332ade08-19cd-4e37-8885-6b6493f71fa6 · `C/flow-lesson-dec2025/02.webp`

Fixed, whatever the message:

| Element | y |
|---|---|
| Stat cards | 600.5 to 683.8 |
| Button | 753.4 to 801.4 |
| Baseline of the last text line | 547.4 (53 above the cards) |

Moves with the message:

| Message | Headline cap top | Subline cap tops | Art, feet or lowest point |
|---|---|---|---|
| No subline | 525 | none | 452 to 469 |
| One line | 480.6 | 532.7 | 405 to 440 |
| Two lines | 450.9 | 502.6 and 532.9 | 381 to 415 |

- Headline: 30 bold #FFC800, one line, centred. Baseline of the headline to cap top of the subline: 29.
- Subline: 20 regular #777777, up to 350 wide.
- Art: mascot alone, 156 to 258 wide, 180 to 202 tall, mid-air, no floor line and no shadow. 56 to 76 of air between its feet and the headline (one flying pose leaves 96 and fills it with falling feathers).
- Strong results have their own poses. Perfect: medal and muscles, or star eyes, with five or six pale sparkles (#BEF195, 15 to 30). Fast: flying or on skates. Top score: posing. Plain results draw from a small pool (waving, tearful). A 50% result gets the tearful one, never a sad one.

What the message says, from the captures:

| Trigger | Subline states | Card that shines |
|---|---|---|
| 0 mistakes | the zero | accuracy |
| under 2 minutes | the time | time |
| most XP | the XP | total XP |
| new record | none, the headline is the number | the record card |
| first lesson | that it was the first | none |
| nothing special | no subline at all | none |

Perfect beats fast. All perfect lessons captured were also under 75 seconds and only the accuracy card shone.

### 5.4 Stat cards

Detail sheet: `C/_sheets/detail-stat-cards.jpg`

| Part | Value |
|---|---|
| Three-up | each 99 x 83, gap 18.5, margins 29.5 |
| Two-up | each 159 x 83, gap 17.5, margins 29 (https://mobbin.com/screens/6e26e8dc-69ab-4266-9349-cd089a76856a) |
| Outer radius | 17 |
| Outline | 3, same colour as the tab, even on all sides, **no lip** |
| Tab | 21.3 tall, flat colour, label 11 bold white capitals, cap top 7.6 below the card top |
| Panel | white, radius 14, 93 x 58.6 |
| Icon | 18 x 24 bolt, 22 target with dart, 21.7 clock |
| Icon to value | about 9 |
| Value | 18 bold in the card colour, pair centred in the panel |
| Shine | three diagonal stripes in the tab only, 40 degrees. Starting 25.6, 44 and 72.6 from the card's left edge, 13, 22 and 13 wide. White at 30, 20 and 30%. They stop 2.6 above the panel. Same place in every capture, so it is a drawn mark, not a moving glint. |

Order: total XP (yellow), accuracy (green), time (blue). In Jul 2024 time came second; since Dec 2024 it is last.

Tab words. They are a grade, and the grade is never bad:

| Accuracy | Word | | Time | Word |
|---|---|---|---|---|
| 50, 71, 78, 88% | good | | up to 1:28 | blazing |
| 93, 94% | great | | 1:40 to 2:49 | speedy |
| 100% | amazing (perfect! in games) | | 3:34 to 4:46 | quick |
| | | | 7:45 | committed |

The first tab always names its unit. The other two drop the unit and name the grade, because the icon and the % or the colon already say what it is.

On dark or coloured grounds the same card changes only colours. Call: outline and tab #CC81FF to #B379FD, tab label #401582, panel #2C1A50, value white. Song: tab #FFC3E8, label #A5216D, panel same as the ground, value white. Outline is 2 there.

### 5.5 Course score, the "level up"

https://mobbin.com/screens/5f4733fd-f692-45a0-9a37-9f40f56bb452 · `C/flow-lesson-dec2025/03.webp`
With progress bar, Dec 2024: https://mobbin.com/screens/504e220c-1057-441d-a89e-ebe50b7b9afa · `C/flow-lesson-dec2024/15.webp`

- Mascot landing on a course disc, 133 x 135, y 208 to 343.
- Course tile 83 x 65, radius 12.5, then 20 of space, then the number: **67 tall (about 94 bold), #4B4B4B**, y 411 to 479. The pair is centred.
- Statement at 524, pitch 32.
- Dec 2024 split this in two taps. Tap one: mascot and number. Tap two: the mascot is gone, the number has risen by 90 and grown a tenth, and a bar has appeared between "5" and "6" (bar 297 x 20, radius 10, full pill green tip, 15 bold numbers outside each end). Same number, more meaning.

### 5.6 Streak, ordinary day

Day 6: https://mobbin.com/screens/f6675d16-c6b5-4847-aa9f-fb66a2d61e88 · `C/streak-day6-freeze-row.webp`
Day 1: https://mobbin.com/screens/58c9920b-ef13-4098-ae02-2baa5d109c45 · `C/streak-day1-final.webp`

Top to bottom, day 1:

| Element | y | Detail |
|---|---|---|
| Speech bubble | 136 to 196, tail tip 207.5 | 2 outline #E5E5E5, radius 12, 19 regular, padding 17. Two lines: 88 tall, starts at 112. Tail 15 wide, 12 long, rounded tip, points at the mascot |
| Flame with mascot leaning on it | 228 to 417 | 177 wide |
| Number | 435 to 526 | **91 tall (about 128 bold)**. Vertical gradient #FEB92C to #FF9F0C. No outline |
| "day streak" | cap top 549.5 | 30 bold #FF9600 |
| Day labels | cap top 634.5 | 15 bold #AFAFAF, today #FF9600 |
| Day discs | 657.4 to 691.7 | see 5.8 |
| Button | 753.4 | promise, blue |

Flat on the page. In Dec 2024 the week row sat in a bordered card with a sentence under it (361 x 166, radius 16.3, discs 28, pitch 44, `C/flow-lesson-dec2024/18.webp`). By Dec 2025 the card is gone, the discs grew to 34, and the sentence moved into the mascot's mouth.

### 5.7 Streak, milestone day

https://mobbin.com/screens/84ec5a7b-37ce-4c38-808d-7c3c91c3c0aa · `C/streak-day5-orange-share.webp`

- Ground #FF9600 edge to edge, status bar text stays black.
- Flame mascot 156 x 178 (y 130 to 307), flat yellow #FFE900 with one soft glow.
- Number 91 tall, gradient #FFF5BE to #FFE968. "day streak" white at 461.6.
- Labels #FFF6D0, today's #FFFFFF. Discs 34: done #FEE66F with orange check, today #FFFFFF with orange check, to come #CD6E08.
- White share button with a chest icon, then CONTINUE as white text.
- The number sits 95 higher than on the white version: no bubble above, two buttons below.

Sharing is the main button only on this kind of day, and it pays 20 gems. The same recipe in gold ran in Jul 2024 for a daily accuracy number, 83 tall white digits on #FFC800 (https://mobbin.com/screens/18d49135-ed38-4820-bf85-af3f4188900c, `C/flow-lesson-jul2024/20.webp`).

### 5.8 Week row

- Seven discs, 34 across, pitch 50, from x 29.3 to 363.7. Two-letter labels centred above, 11 of cap height, 12 above the disc.
- The row starts on day one of the run (all five captures, runs of 1 to 6 days) and always shows the days still to come.

| State | Disc | Label |
|---|---|---|
| Done | #FF9600, white check 16 x 11.7 with round ends | #AFAFAF |
| Today | same disc | **#FF9600** |
| Frozen | ice ring #72D6FF with a gloss of #A3E3FF, core #14B2F7, white check, two drips that hang 7 below the disc | #AFAFAF |
| To come | #E5E5E5, empty | #AFAFAF |
| Next goal day | grey disc wearing the milestone's sunglasses | #AFAFAF |
| Missed (older explainer) | grey #AFAFAF with a white cross | #AFAFAF |

### 5.9 Choosing a goal, and the next goal

Picker: https://mobbin.com/screens/0164fbbf-cd13-4c13-90f0-336963decf5f · `C/flow-goal-dec2025/06.webp`. Empty state: https://mobbin.com/screens/e2891a87-9018-41a0-a755-cb0ed32913b7 · `/05.webp`

- Three rows 361 x 62 (2 outline, 4 at the bottom), radius 12.5, gap 12, tops at 455.6, 529.5, 603.5.
- Left text 19 bold at x 35. Right text 15 regular #777777 ending at 358: what you earn.
- Selected: fill #DDF4FF, outline and lip #84D8FF, both texts #1899D6. No tick.
- Picking a row also changes the number on the mascot's calendar and the sentence in the bubble. The button is grey before that.
- Button sits 16 higher than usual (737.3 to 785.3).

When a goal is reached the next one is not a picker. The mascot holds the calendar and bets on the next number, one button, "I can do it" (https://mobbin.com/screens/9cd76ce4-3e66-47ed-99cc-93aa95605cc9, `C/flow-lesson-dec2025/07.webp`).

### 5.10 Streak page headers, perfect week, society

https://mobbin.com/flows/971a833b-d067-4302-86b1-34df80ae62ac · `C/flow-streak-dec2025/` · Dec 2024: https://mobbin.com/flows/d1739059-58c7-4b20-8630-8833869d34bb · `C/flow-streak-dec2024/`

| State | Header ground | Number |
|---|---|---|
| Active | #FF9600 | white, 49 tall, 8 outline #EF8E1D |
| Not extended today | cream #FFF4D3 (Dec 2024). If a freeze saved yesterday: ice #DFF4FF (Dec 2025) | white, 8 outline in a tint of the ground (#84D8FF on ice), then a card with the hours left and a text action |
| Perfect, no freezes | white | flat #FF7643, 50 tall, no outline |
| Society, 7 days and up (Dec 2024) | gold with diagonal bands | white, dark gold outline, tag above it |

Calendar: a normal run is a pale band #FFF9E7 with orange dates and a solid disc at its start. A perfect week is a pill 33 tall, gradient #FF4B4B to #FFB000, with a 5 pale yellow rim (#FEF09B) once the week is complete. Next milestone is a small flag behind the date; next perfect week is a small flame. Tapping one opens a grey bubble that names it. Month tag: 27 tall, radius 8, #FF9600, white 15 bold capitals, overlapping the card's top edge, with a white gap cut around it (good, great, perfect).

Long streaks pay in cosmetics: an app icon (CLAIM REWARD, blue, inside the card) and a special chest at a later round number (875 for an 847 day streak, 600 for 588). The goal bar runs 1, 3, 5 on day one and 825 to 850 at day 847.

### 5.11 Freeze used

https://mobbin.com/screens/3b18d128-382c-4604-9f98-214c7d239779 · `C/streak-freeze-used-sheet.webp`

Bottom sheet over the path the next time you open the app, not in the queue. Page dimmed 40% black. Sheet top at 374 of 852, radius about 18, grabber 36 x 5 #AFAFAF, 6 from the edge. Wallet at right. Statement with the item in blue. Two slots 98 x 128: the used one drawn in full with ice, the empty one flat #E5E5E5 with a white "2" (33 tall) and a dashed grey outline about 4 outside it. REFILL with the price, NO THANKS under it. The tone is "you were protected", not "you missed a day".

### 5.12 Friend streak

https://mobbin.com/screens/eebf51b7-7358-477b-ba2b-e2ed8aedbef2 · `C/friend-streak-day1.webp`

Orange 34 bold headline on two lines at 222. Two avatars, each 115 with a 4.3 orange ring and 3 of white inside it, overlapping by 35, the left one on top, total 195 wide, y 385 to 500. Under them a double flame 34 x 26 and the count, 22 tall. CONTINUE.

### 5.13 Quest progress, daily

Progress, Dec 2025: https://mobbin.com/screens/60b2c7e0-b3c5-4ebe-ae99-976f7cb8ece6 · `C/quest-point-plus1.webp`
All complete, May 2026: https://mobbin.com/screens/d530dada-6595-4901-8541-1895451c7863 · `C/quests-all-complete.webp`

| Part | Value |
|---|---|
| Headline | 30 bold in the month's colour. States the gain, or that all are done |
| Card | full width, 2 outline #E5E5E5, radius 17.5, no lip. Three rows 102 to 104 tall (126 with a two-line title), hairlines between |
| Row title | 19 bold #4B4B4B at x 45, cap top 24.5 below the row top |
| Bar | 258 x 24, starts at x 45, 21 below the title's baseline. Left end round (12), right end cut flat by the chest |
| Fill | month colour, with a highlight 4.7 tall, 3.7 below the top edge, inset 7, white at 20% |
| Track | #E5E5E5 |
| Minimum fill | a full 24 ball |
| Count | centred in the bar, 15 bold. White on the fill with a 2.5 outline in the fill colour, so it cuts the highlight cleanly. #AFAFAF on the empty track |
| Chest | 41 x 39 closed, 43 x 58 open with the reward floating out of it. Bronze, silver, gold down the list. A 2.7 white line follows its outline and separates it from the bar |

Older look (Jul to Dec 2024): one quest, yellow bar 20 tall, topic icon at the left, number in brown.

May 2026 adds two tiles under the card (187 x 153, radius 15): the event that moved is filled #FFE5F7 with a #F8BBDF outline, the other is white with a barely visible outline. Then OPEN CHEST.

### 5.14 Quest progress, shared and weekend

https://mobbin.com/screens/8ae78daf-2be0-4ffa-9dca-1cb6f50b76e2 · `C/friends-quest-progress.webp`
https://mobbin.com/screens/75eb49d6-36de-47cd-85e2-d4a821a546d0 · `C/flow-suit-may2026/02.webp`

A toy scene with the bar built into its base. Friends: panel 294 x 311, radius 16 to 19, bar 251 x 24, two tones of one colour for the two people (#CF3592 and #AB1E72), track a darker tint of the panel. The two friends' busts stand on the panel's top edge. Weekend: panel 301 wide, a statue that gets carved as the bar fills. Statement under it says how many are left and how long. The action helps the friend (20 gems), or is just a promise.

### 5.15 Gem chest

https://mobbin.com/screens/9308054a-b850-4e11-a3ac-c4977aa10991 · `C/flow-lesson-dec2025/04.webp`

- "+50" headline 34 bold blue, cap top 184.5.
- Chest 157 x 169, y 275 to 444, standing on a floor line 184 x 8, #E8E5E9, round ends.
- Statement at 498, pitch 28, says why.
- While it bursts: chest tilts 2 to 6 degrees and lifts up to 30 off the floor, the floor line shrinks to 133, ten rounded squares (9 to 29 across) in two or three tints of the reward colour fan out in an arc, a light triangle crosses its right side (https://mobbin.com/screens/0a78a849-75f6-42e1-8868-2344ddaa78b6, `C/flow-lesson-jul2024/18.webp` and `C/flow-levelup-jul2024/06.webp`).

### 5.16 Chest you tap to upgrade, May 2026

Rare: https://mobbin.com/screens/7f725edb-d343-472f-8895-ab2e708a6521 · `C/flow-suit-may2026/04.webp`
Epic: https://mobbin.com/screens/f58776e8-cc51-489b-a4b4-439217b3cfbb · `/05.webp`

The one screen with no button. The whole screen is the target.

- Ground is the rarity: rare #55C9FF, epic #A976F7. Nothing else changes, so a win repaints the room.
- Rarity word, white capitals, cap height 21.7, y 244.
- Chest 215 x 190 centred at y 430, its panels in the ground colour, gold frame constant. Five pale sparkles.
- Three tries as discs: 36 across, pitch 58, y 603 to 639. To come: darker tint of the ground with an arrow. **Current: white, lifted 13, with a 22 x 6 shadow left behind.** Used: flat, arrow gone.
- Hint 23 bold white at 677: invites the tap, then counts what is left.

### 5.17 Boost

May 2026: https://mobbin.com/screens/c48db5ee-647d-445b-8566-e4ea7457e3e4 · `C/flow-suit-may2026/06.webp`. Dec 2025: https://mobbin.com/screens/d70f7467-e78c-4eaf-b67e-1ff8a0c225c6 · `C/flow-claim-dec2025/02.webp`

Ground gradient #8754CA to #5A33A6 with faint bubbles, bolts inside some of them. Potion 129 x 150. "x3" 44 tall white (about 61 bold). Statement white, the duration in #FFC800. White button, purple label #906BC8.

### 5.18 Event progress, the item, and the claim states

Progress: https://mobbin.com/screens/2e232372-827c-46f4-828e-9ce42af9d4ad · `C/flow-suit-may2026/07.webp`
Item: https://mobbin.com/screens/2df438b2-5c11-49f3-af79-1e4de036b85d · `/08.webp`

- Banner 354 x 119, radius 15, characters break 4 to 7 over its top edge.
- Three tiles 113 x 135, radius 17, gap 7.7, 2 outline. A 28 strip at the foot holds the count or a lock and the price. Ready: outline #87D6FF, strip #ECF9FF with shine stripes, blue count, silhouette glowing. Locked: everything grey, #E5E5E5 and #AFAFAF.
- Item screen: the top third is a sky gradient #AFE7FD to white with soft circles and sparkles, rarity word in its colour, the item bobbing over a floor ellipse, statement, share square + main button, then a text action.

| State | What changes |
|---|---|
| Claimable | main button blue |
| Claimed | same button goes grey and flat and the label becomes a fact ("wearing now"). The other actions stay (https://mobbin.com/screens/53295092-90a0-4bba-8acb-6481757faaa5, `C/suit-wearing-now-disabled.webp`) |
| Locked | close at top left, grey flat LOCKED, no share (https://mobbin.com/screens/164b4807-1059-4bdf-bf9c-65226708833f, `C/suit-epic-locked.webp`) |
| Saved | toast at the foot: 372 x 70, radius 17, white, 2 outline, 6 at the bottom, 17 bold text at left, over the text action (https://mobbin.com/screens/38c349b9-f5b0-4484-9745-c4ef35fa4d2c, `C/suit-image-saved-toast.webp`) |
| In a shop row | CLAIM in blue text turns to CLAIMED in #AFAFAF, the chest icon changes from closed to open (`C/flow-claim-dec2024-b/01,03.webp`) |

### 5.19 League

Nudge in the queue: https://mobbin.com/screens/5966689f-bae2-476e-8afd-57402080775b · `C/league-will-you-make-it.webp`

- Trophy 74 x 101 at 75. Statement asks if you will make it.
- List in a card 361 x 435 (y 279 to 713), 2 outline, radius 16.5. Rows 80. **The first and last rows are cut by the card edge**, so it reads as a window on a longer list.
- Your row is a full-width band that tells your status: grey #E5E5E5 outside the promotion zone, green #D7FFB8 with green text inside it, yellow in first place. Zone line in #58A700, 19 bold capitals, with arrows both sides.
- Button sits 9 higher than usual.

Result, on opening the league tab: https://mobbin.com/screens/99e7f2d1-6876-4848-b5cf-dbd596d2e0ce · `C/flow-league-dec2025/03.webp`. Same window (339 tall, rows 72), here with the green row. First place: row #FFF4B0, gold text, a 5 pale glow that spills past the card (`C/flow-league-dec2024/04.webp`).
Promotion: https://mobbin.com/screens/790f98ad-76bd-4145-91ba-9c8173dc99d4 · `/04.webp`. New trophy 158 x 205 in the middle, the old one and the next locked one cut by the screen edges at two thirds of its size, four line fireworks, statement at 474. Then, for a top three finish, the gem chest (`C/flow-league-dec2024/06.webp`).
A friend's win is a bottom sheet with SEND CONGRATS: https://mobbin.com/screens/5933bbc6-72c6-45b3-8be7-ecb6ea680f41 · `C/friend-congrats-sheet.webp`.

### 5.20 Achievement

Earned: https://mobbin.com/screens/6e64c8e4-fabb-471b-b515-a3c87be4ba99 · `C/achievement-perfect-week-claim.webp`
Not yet: https://mobbin.com/screens/cf300909-93e0-42c1-9612-5ef9e96d0dea · `C/achievement-locked-progress.webp`

- Badge 234 x 258, y 213 to 470. The character breaks out of a gem-shaped frame. The tier number is part of the badge: 56 tall, white, 8 outline in the frame colour, 9 extrusion below in a darker shade.
- Date chip 108 x 33, radius 9, #FFF5D4, text #CB7A00 15 bold capitals.
- Statement three lines, pitch 32. CLAIM REWARD, blue.
- Not yet: the same badge as a pale grey shape (#EBEBEB with white facets), bar 329 x 29, radius 14, yellow fill, count inside, statement in #AFAFAF, no button.
- In the Jul 2024 queue it came last, with share square + CONTINUE (https://mobbin.com/screens/a1cf8bc2-e854-4cc3-9842-9d39caedf681, `C/flow-lesson-jul2024/22.webp`).

### 5.21 Legendary

https://mobbin.com/screens/5f698e13-7b77-4a3f-813f-f06e5ee279c8 · `C/legendary-earned-2025.webp`

Pure black. Gold coin 97 across with an 8 edge, gold mascot under it, faint rays (peak #201902), two white sparkles. White statement at 514, pitch 28. Gold striped button, 53.5 tall here, 49 on the prompt. The only black screens after a lesson, and the only gold buttons.

### 5.22 Monthly badge

Intro: https://mobbin.com/screens/88c72596-6ce9-4bc1-901c-8fd76bed3452 · `C/monthly-badge-intro.webp`. Wall: https://mobbin.com/screens/021cfe8b-04e2-456b-821e-fe8a8ffb72ea · `C/monthly-badges-2025.webp`

Full-bleed in the month's colour (#A81E6F), badge disc in the middle, white statement at 502, white button. On the wall, earned badges are in colour with a dark month label and missed ones are the same art in grey with a grey label. The earned screen itself is not on Mobbin.

### 5.23 After a speaking call

The closest thing to a speaking app. Flow: https://mobbin.com/flows/34ada7d9-2e67-4b37-bf3f-04c44f95f7c3 · `C/flow-videocall-dec2025/06..12` · sheet `C/_sheets/speaking-call-dec2025.jpg`

1. **Goal stamp during the call**, the XP pill at top right gets a white ring.
2. **How was it?** One question, three rows (363 x 57, radius 13.5, gap 11), CONTINUE dimmed until one is picked. Ground #1E123D, row outline #4E4769, selected fill #342A58 with outline #867F9F.
3. **Result.** Ground gradient #A458DB to #1E1440. Partner's face in a 142 circle, white sparkles, three dashes and a dot. Three cards: XP, time, **words used**. White CLAIM XP. Cards sit right under the headline (488 to 574), unlike the lesson result.
4. **Review.** Headline 30 bold. One key takeaway with a purple badge: a single sentence with the exact word in bold. Then the whole transcript.
   - Partner's lines: left, avatar 36, bubble fill #38315C, 2 outline #5C5378, radius 12, 61 tall for one line, a speaker icon to replay it.
   - Your lines: right, no fill, same outline.
   - **The note is inside your own bubble**, under a change of fill. Good: fill #322D4A, text #DFFEC4, bold word plus tick, then one sentence. Tip: fill #2C1D54, text #E2A0FD, bold word plus sparkle, then what to say instead. Most lines carry no note.
   - 16 between bubbles. The button stays fixed under a 2 line.

### 5.24 Stars and song

Stars: https://mobbin.com/screens/49b43503-7498-461b-91b8-780b9d45119d · `C/stars-earned-20xp.webp`. Three stars 37 across in an arc, middle one 19.5 higher, earned #FFC800, empty #E5E5E5, the statement gives the gain and dares you to go on. In Dec 2024 its button was green; by Dec 2025 it is blue, which shows the rule being tightened.
Song: https://mobbin.com/screens/c5bc0107-ffbb-4322-b95a-0108ef5b585f · `C/music-song-complete.webp`. Pink ground, open ring gauge with the three stars in its gap, score 45 tall, "new best" above it, two stacked buttons (outline replay, white continue).

### 5.25 Year in review and share cards

2025: https://mobbin.com/flows/8ef21cb7-747d-43e9-8c97-cee44a0ed74a · `C/flow-yir-dec2025/`. 2024: https://mobbin.com/flows/c9b06caa-92f5-433f-8ed5-5660b8cff004 · `C/flow-yir-dec2024/`

- One fact per page, swiped vertically. The top 40% fades from the topic colour to white. Mascot scene, then a centred 21 regular text with **one or two numbers in bold topic colour**, then one dry line.
- Outlined SHARE button 162 x 49 in the middle (697 to 746), then a 24 grey arrow disc and "2 / 10".
- One finale: a closed door, "swipe up", then your title. From there the button becomes white and full width with a second outline 3.5 thick, 2 to 3 outside it.
- Share card 361 x 456, radius 17: mark at left and a 12 bold capital title at right, art, a claim in the first person (21 bold), a 2 x 2 grid of white tiles (159.5 x 63, radius 12, gap 10) with icon, 18 bold number and 14 grey label.
- Share sheet: card floats over the dimmed page as a carousel with two dots. White panel 207 tall, grey capital title, close at left, round 51 targets at a pitch of 88 with 13 labels. https://mobbin.com/screens/ad1dd30e-896f-4060-9179-6ab3d9f4a6fd · `C/flow-yir-dec2025/09-share-sheet-a.webp`; item version https://mobbin.com/screens/207ec34a-5e16-4268-b006-ca2a6e7368f1 · `C/suit-share-sheet.webp`.

### 5.26 Unit complete

There is no unit-complete screen on Mobbin. What the path shows: Jul to Dec 2024 a green trophy with laurels and the unit number, Dec 2025 a scalloped badge with the course score on a ball (`C/flow-videocall-dec2025/01.webp`). Finishing a unit now raises the course score, so 5.5 is the celebration.

## 6. How numbers are drawn

Sheet: `C/_sheets/detail-numbers.jpg`

| Where | Height | Drawing |
|---|---|---|
| Streak extended | 91 | gradient, no outline |
| Course score | 67 | flat #4B4B4B |
| Achievement tier | 56 | white, 8 outline, 9 extrusion in a darker shade |
| Perfect streak, streak page | 50 | flat #FF7643 |
| Active streak, streak page | 49 | white, 8 outline in a tint of the ground |
| Song score, boost multiplier | 44 to 45 | flat white |
| Freeze slot | 33 | white on grey |
| "+50 gems" | 25 | flat topic colour, sign in front, unit after |
| Friend streak count | 22 | flat topic colour with icon |
| Stat card, league XP | 13.5 | flat card colour |
| In a progress bar | 11 | white, 2.5 outline in the fill colour |

Rules: the heavy cut always. One number per screen at the large size. The unit is a separate line ("day streak") or much smaller. No thin type, no tracking tricks, no drop shadows. An outline is used only where the number sits on art or colour.

## 7. How things arrive

Stills only, so the order is certain and the timing is not.

What the frames prove:

| Evidence | What it shows |
|---|---|
| `C/flow-goal-dec2024/03 > 04 > 05` | Streak: grey flame and a grey "0". Then the flame turns orange and lands squashed (162 x 120 against 126 x 144 at rest), five bits fly, the digit is already "1". Only then does the group shrink (flame 102 x 121) and rise, and the label, week row and button come in |
| `C/streak-day1-anim > streak-day1-final` | Dec 2025: hero alone in the middle, digit top at 564.5, art and bubble 1.1 times larger. Then everything slides up 130, the art shrinks to 1.0, the number keeps its size, and the row and button fill the space below |
| `C/flow-lesson-jul2024/18 > 19` | Chest: burst and "+5" with no button, then statement and button |
| `mobbin/f7-learning-goal/11 > 12` (Jul 2024) | Quest bar: a ring 53 across, 12 thick, in the bar colour at 40% bursts at the bar's tip, three droplets, no button. Next frame the button is there |
| `mobbin/f7-learning-goal/02 > 03` | Older streak: ring 168 across, 12 thick, orange at 60%, bursts behind the number. Then card and button |
| `mobbin/f7-learning-goal/04` | A small flame drops into today's disc before the check appears |
| `C/story-complete-share.webp` | XP reads "05", so the digits probably roll per column. The clock hand is caught at -50, 15, 22, 45 and 55 degrees across captures, so it swings |
| `C/flow-lesson-dec2024/14 > 15` | Two taps, one screen: the number stays, the mascot leaves, the bar enters |

Exception: on two chest screens the statement and button are already up while the chest is still settling.

Suggested timing, mine and not measured: splash 900 ms. Result: art 0, headline 120, subline 200, cards 320 / 420 / 520, each count 450 long, button at 1100. Streak: old number 0 to 450, ignite and squash 450 to 750, slide 1100 to 1450 (ease out), discs 40 apart, button at 1700. A tap before the end should jump to the settled frame. With reduced motion show the settled frame at once.

## 8. Effects kit

Sheet: `C/_sheets/detail-effects.jpg`

| Effect | Geometry | Used for |
|---|---|---|
| Rounded squares | 9 to 29 across, corner about a quarter of the side, rotated, two or three tints of one colour | chest, splash, streak |
| Four-point sparkles | 15 to 30, one pale tint, five of them, still | perfect result, chest, promotion |
| Ring burst | thickness 12, colour at 40 to 60%, droplets inside | a number or bar landing |
| Line fireworks | eight strokes, 32 to 55 across, long and short alternating in two colours | promotion (Dec 2025), every result before Dec 2025 |
| Shine stripes | three bars at 40 degrees, still | the card or button that matters |
| Rays | faint wedges from behind the object | purchase, legendary |

One hue per burst, the hue of the reward. No rainbow confetti anywhere after a lesson.

## 9. What can be pressed

| Thing | Pressable | Sign |
|---|---|---|
| Main button | yes | solid colour, 4 lip |
| Share square, goal rows | yes | 2 outline, 4 at the bottom |
| Text action | yes | coloured capitals, no box |
| Tap-to-upgrade screen | the whole screen | lifted white disc, hint |
| Stat cards, quest card, week row, badge, league window, share-card tiles | no | flat, even outline or no outline |
| Disabled button | no | grey, 44 tall, no lip, 4 lower |

No pressed frame was captured in this area. The disabled geometry shows where a pressed button ends: face down 4, lip covered.

## 10. What changed over two years

| | Jul 2024 | Dec 2024 | Dec 2025 | May 2026 |
|---|---|---|---|---|
| Result art | mascot and a character on a floor line, fireworks | same | mascot alone in the air, sparkles only when perfect | not captured |
| Stat card | 106 x 84, 2 outline, margin 16 | 102 x 86, 2 outline, margin 23.5 | 99 x 83, 3 outline, margin 29.5 | not captured |
| Subline | 19 | 19 | 20 | not captured |
| Streak number | outlined, flame growing out of it | 92, gradient | 91, gradient, mascot added | not captured |
| Week row | in a bordered card, discs 28 | in a bordered card, discs 28 to 30 | flat on the page, discs 34 | not captured |
| Quests | one yellow bar per screen | same | one card, three rows, chest at the end of each bar | same card, new pink, event tiles |
| Gem reward | separate chest screen | separate chest screen | gem pops from the small chest inside the quest row | tap-to-upgrade chest |

Direction: fewer boxes, bigger marks, one character, more of the talking done by the mascot's bubble.

## 11. For a speaking app (my view, not observed)

- The three cards map straight onto measured speech: one points card, then two measures. Let the shine mark the measure that moved.
- Take the reason-first headline. Do not take the grade words blindly: 50% is called "good" here. If the numbers are the product, the tab should name a band that is true.
- Put the review (5.23, step 4) between the result and the streak. A note inside the person's own sentence is the best idea in this area for an app about speaking.
- Keep the queue short. Twelve taps is what a big day costs here. Result, streak, and at most two more is plenty.
- Leave out the ad slot and the paid boost.

## 12. Gaps

- No screen for: unit or section complete, streak lost or repaired, 30 or 100 day milestone in the queue, monthly badge earned, friends quest finished or gift received, league demotion or staying put, an achievement inside the Dec 2025 queue.
- No May 2026 capture of the result or streak screens. The Dec 2025 versions are the newest available.
- No timing, sound, haptics, or tap-to-skip behaviour. Mobbin has stills.
- No pressed state in this area.
- Typeface names cannot be confirmed from images.
- The order in 2.1 is assembled from more than one session by Mobbin.
- All 82 Mobbin links in this file were checked and resolve.

## 13. Index of screens not linked above

| Screen | Mobbin | Local |
|---|---|---|
| Fast result, crying with laughter | https://mobbin.com/screens/e40fbb2d-6f69-4bb6-b27f-8cc5968c95c0 | `C/lesson-fast-whoa.webp` |
| Fast result, skates | https://mobbin.com/screens/b3bdc9ab-f666-4a33-b1b6-9113bfa4cebd | `C/lesson-fast-speedrun.webp` |
| Top score result | https://mobbin.com/screens/b1d13f57-0e24-464c-a719-d61d34e6696c | `C/lesson-high-scorer.webp` |
| Perfect result, medal | https://mobbin.com/screens/fe966528-929c-475b-b917-9b342e3868a5 | `C/lesson-perfect-brag.webp` |
| Perfect result, star eyes | https://mobbin.com/screens/8086bc1d-dede-4e4f-bc90-181f53bd642f | `C/lesson-perfect-parade.webp` |
| Result at 50% | https://mobbin.com/screens/31fdc425-1a41-4b78-b4e6-762bff0b9306 | `C/lesson-complete-50pct.webp` |
| First lesson result | https://mobbin.com/screens/a5edfc91-474c-4ff6-b1b2-e418bfe5a383 | `C/lesson-first-legend.webp` |
| Story result with share square | https://mobbin.com/screens/c00bbcbd-f4c9-4b5c-acf0-00dd9be39813 | `C/story-complete-share.webp` |
| Game result | https://mobbin.com/screens/6be60a24-80c6-4411-9918-9a1768aa0275 | `C/adventure-complete-perfect-label.webp` |
| Match won, other stats | https://mobbin.com/screens/cdc6c47f-f54a-4ac8-838f-cd25e99b2988 | `C/chess-match-complete.webp` |
| Chess lesson, perfect | https://mobbin.com/screens/854f4d63-c283-41d8-862e-8034d4b7e6a9 | `C/chess-perfect-brag.webp` |
| Widget skin unlocked | https://mobbin.com/screens/58c15548-1cf4-4584-a7ea-4d81c6999105 | `C/flow-lesson-dec2025/08.webp` |
| Legendary prompt | https://mobbin.com/screens/a7bd4bf7-1e07-4223-8d38-4b7b993b5479 | `C/legendary-review-prompt.webp` |
| Legendary checkpoint | https://mobbin.com/screens/ab0bc966-e857-4d24-aa99-53e55da3c1b5 | `C/legendary-checkpoint-20xp.webp` |
| Shop purchase, rays | https://mobbin.com/screens/a971f389-6765-4fee-83ff-90cbaf991ed9 | `C/timer-boost-bought-rays.webp` |
| Achievement list | https://mobbin.com/screens/27423508-e523-49a9-a2bd-2c8eabe9e661 | `C/achievements-list.webp` |
| Quest tab, challenge completed | https://mobbin.com/screens/db515e34-0a3a-4369-93ba-d2224676d4cf | `C/friends-quest-tab.webp` |
| Quest tab, December | https://mobbin.com/screens/9f9ad31c-ec4e-4a7c-98a0-764d40835315 | `C/december-quest-tab.webp` |
| Quest page, May | https://mobbin.com/screens/f35dbc35-4569-483e-9d66-cc3a7832b8f2 | `C/may-quest-sheet.webp` |
| Free chest from the shop | https://mobbin.com/screens/a7f22450-0c7c-4beb-9468-446875dbd31d | `C/flow-claim-dec2024-b/02.webp` |
| Friends quest invite | https://mobbin.com/screens/9aa8f20b-e6a2-4e29-8225-eff2032fa8f8 | `C/flow-lesson-dec2024/20.webp` |
| Level up with a boost in the chest, Jul 2024 | https://mobbin.com/flows/56b89c8b-be6b-4cd7-99a0-467cb81a2c9c | `C/flow-levelup-jul2024/` |
| Legendary, Jul 2024 | https://mobbin.com/flows/4aba2c6b-a150-4820-9bbe-1604eb942aa3 | `C/flow-legendary-jul2024/` |
| First lesson and goal, Dec 2024 | https://mobbin.com/flows/e8ee7348-2019-4b8f-8179-7f4961ef6ea8 | `C/flow-goal-dec2024/` |
| League, Dec 2024 | https://mobbin.com/flows/65833d62-a2fd-40f7-a094-df3d006bce2c | `C/flow-league-dec2024/` |

Widget skin unlocked, geometry: a row of square tiles bleeding off both edges. Centre 174, radius 24. Neighbours 146 (0.84), radius 20.5, gap 19. The next one is a grey silhouette, so you see what tomorrow brings. Statement above it at 237 instead of below.
