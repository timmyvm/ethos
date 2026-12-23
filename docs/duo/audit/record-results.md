# record-results: the recorder and what follows

Map of today's code before the redesign. Repo `/home/user/ethos`, read only. Line numbers are from commit `d678a49`. The prototype commit after it, `3b7dcef`, only adds files (`app/workbench/feel/`, `components/demos/`, `components/press/`), so they still hold.

Paths are from `/home/user/ethos`. "page" on its own means `app/rep/page.tsx`. "globals" means `app/globals.css`.

How to read the claims:
- **Measured** means I drove the running server (http://localhost:3123, the repo's own fixtures) in Chromium 159 and read the numbers off the page. Scripts and shots are in `(session scratch, not kept) record-results-tools/`.
- Everything else is read from the code at the line given.
- What I did not read or see is in section 13. Please check it before relying on a gap.

One slip to own up to: I ran two test files with vitest, which rewrote its git-ignored cache `node_modules/.vite/vitest/da39a3ee5e6b4b0d3255bfef95601890afd80709/results.json`. No tracked file was touched.

## Contents

1. The five things that matter most
2. The state machine
3. Every branch and what decides it
4. Every screen, top to bottom, with sizes
5. Room left on each screen
6. The press today, measured
7. Controls: counts and exact class strings
8. Shells: cards, sheets, waits, errors
9. Load-bearing, and only the old look
10. What will break or bite
11. Tests and cameras that pin today's look
12. Faults and dead code found on the way
13. Not read, not seen
- Appendix A: every custom class used here and where its rule is
- Appendix B: every styled element in these files, with its exact class string (1,395)

---

## 1. The five things that matter most

1. **Record is the one filled tap that does not move when you press it.** `.rec-wait` animates `transform` forever (globals 2052 to 2063), and a running animation beats `.press:active { transform: scale(.97) }` (globals 1219). Measured: computed transform stays `matrix(1.02 ...)` while pressed. Every other tap shrinks 3%.
2. **The recorder jumps under the thumb.** At iPhone sizes with the status bar and home bar counted, Stop stands 19 to 37px lower than Record did (measured, section 5). A key that latches down while you talk has to keep one position through both phases.
3. **There is no room to spare, and the cameras do not know it.** They measure without the phone's insets. With them, the recording screen has 8 to 24px left on Today's practice across five iPhone sizes, and at a lesson's third practice it already scrolls 2 to 3px on two of them (an SE and a 16). The results glance at a lesson's end has 2px left at 375x667, and scrolls 18px there once the 20px status bar is counted.
4. **One set of strings covers 36 of the taps; the rest are written by hand.** `lib/ui.ts` feeds 34 plain taps and 2 arrow taps in this part. Around them: 9 grey pills, 31 words-only taps in 20-odd spellings, 2 Record circles, 9 row doors, 6 sheet shells, 6 error recipes, 4 waits.
5. **Two other recorders and an upload do the same job in their own way**: Hostile Q&A (its own live screen, clock, bar and wait), Say it better's test (a copy of the Record circle, "Checking" on the button), Upload (two grey boxes as its wait).

---

## 2. The state machine

One client component holds the recorder and the results: `Phase = "idle" | "frame" | "recording" | "analyzing" | "results" | "error" | "outcome"` (page 403 to 413). It stays mounted through Retake, Practice N and Another round; what resets it is `lessonKey` (page 2262 to 2321).

```text
 TODAY  app/page.tsx: Start -> /rep?topic=..&trait=..&ready=1   (first take of the day is "ready")
 LESSONS lessons/[id] Start -> /rep?lesson=..&q=..&back=..       GAMES games -> /rep?game=..&q=..&level=..
 BOSS   boss -> 90 s reading -> /rep?boss=..                     TRAIT practice/[trait] -> /rep?lesson=trait-..&back=..
   |
   v
+-----------------------------  IDLE  ------------------------------+
| "ready" layout when ready=1, not a game, not the boss, has tips   |  page 2583
| back link -> streak moment first if one is still owed (2659, 2829)|
+-------+-----------------+--------------------+--------------------+
        | Record          | Record, game locked| ?kept=<id> in the address
        |                 v                    v
        |          PAYWALL SHEET (3375)   take from the outbox -> ANALYZING (1813)
        |
        +-- "think time" setting on, not used yet, question not hidden (2248, lib/rep-screen.ts:235)
        |        v
        |   THINK (frame), 30 s (306): notes, tips, "I'm ready" --------+
        |        | 0:00 -> back to IDLE; the next Record starts it      |
        v        v                                                      |
   startRep() (1831): sound unlocked in the tap, everything silenced,   |
   "recordStart" felt, THEN the mic opens (1848, 1854, 1855, 1868) <----+
        |            nothing on screen says it is opening (a ref, 1152)
        +-- refused / no device --> ERROR: how to allow the mic, "Check again" (2162, 3321)
        v
+---------------------------  RECORDING  ---------------------------+
| the only control is Stop, plus a quiet "Start over" beside it     |
+----+----------+-------------+----------------+--------------------+
     | Stop     | the cap     | mic lost       | Start over         | left the screen
     | (2411..) | (2411,100ms)| (2050)         | (2182)             | (2443): kept if 10 s or more,
     v          v             v                v                    |  not a game or the boss
   stopRep() (1607)                          IDLE
     | under 1.5 s (1636, lib/unheard.ts:42) --> IDLE + "Stopped at 0:01, so nothing was sent."
     v
+---------------------------  ANALYZING  ---------------------------+
| saved on the phone BEFORE it is sent (1790)                       |
| tries again at 2, 8, 30 s; "still scoring" after 15 s             |
|   (ScoringStage.tsx:21); 428 -> AI consent sheet                  |
+----+-----------------+----------------------+---------------------+
     | scored (1358)   | already stored       | refused, unheard, or not sent (1252, 1552)
     |                 v (1288)               v
     |            /rep/<id>              OUTCOME: the same amber panel at rest, a sentence,
     |                                   one tap, quiet links; sends itself when back online (1579)
     v                                   or when a limit's time is up (1590)
+----------------------------  RESULTS  ----------------------------+
| tester only: "How did that feel?" first (3749)                    |
| GLANCE: stars, score, delta, proof token, Demos's line,           |
|   "Every number" door -> SHEET (whole recording) -> word sheet    |
|   one tap, one quiet link, one stone line                         |
| over it: reminder sheet once ever, 2.4 s in (ReminderAsk.tsx:64)  |
|   later asks are a row in Demos's bubble; support sheet if needed |
+----+--------------------------------------+-----------------------+
     | stays in the session                 | leaves (tap, quiet link or header back)
     | Retake, Run it back, Practice n of N,|
     | Another round -> same screen, IDLE   v
     |                        exit() (3956) -> exitBeat (lib/rep-screen.ts:276)
     |                          1. STREAK MOMENT, if owed -> Continue -> same exit again
     |                          2. then at most ONE of:
     |                             SAVE WALL (guest) | TASTE PAYWALL (free game) | SINCE DAY ONE
     v                                      v
   next take                           go() (3904) -> TODAY, the lesson, the game, the boss
```

### Where the flow runs from (doors into the recorder)

`repHref` builds every address (`lib/rep-config.ts:419`). Callers: Today `app/page.tsx:637, 645, 758` and `lib/home.ts:313`; a lesson `app/lessons/[id]/page.tsx:309`, `components/lessons/LessonCard.tsx:270`; a unit's page `app/lesson/[unit]/page.tsx:115`; a trait's page `app/practice/[trait]/page.tsx:368`; the boss `app/boss/page.tsx:163`; games `app/games/page.tsx:279`; the introduction `app/welcome/page.tsx:265`; the results themselves `app/rep/page.tsx:3990` and `lib/way-on.ts:49`. `lib/achievements.ts` also holds seven literal addresses (113 to 177).

---

## 3. Every branch and what decides it

### Before the take

| Branch | Decided at | What it depends on |
|---|---|---|
| Ready layout or idle layout | page 2583 to 2584 | `ready=1`, not a game, not the boss, at least one tip |
| Warm-up line over the tactic | page 2607 to 2609 | ready, a cue carried from an earlier day and not answered, not skipped today |
| What stands under Record | `underRecord`, `lib/rep-screen.ts`; page 2595 to 2596 | in order: what just happened, the repair, scored recordings used today (free plan only, never on ready), the milestone |
| Record opens the paywall | page 3375; `locked` at 617 to 625 | a Premium game this account cannot play |
| Think time first | page 2248 to 2260; `thinksFirst` `lib/rep-screen.ts:235` | the setting is on and the time is not used; a question revealed on Record skips it |
| Voice or Video toggle drawn | page 3294; `videoOffered` `lib/pose-client.ts:125` | the camera's model can run here. Never on an iPhone or iPad, never with Lite graphics |
| Back link plays the streak moment first | page 2659 to 2668, 2829 to 2834 | a moment still owed |

### During and after

| Branch | Decided at | What it depends on |
|---|---|---|
| Take kept when the screen is left | page 1116 to 1149, 2443 to 2474; `lib/kept-take.ts` | 10 s or more, not a game, not the boss |
| Too short to send | page 1636; `MIN_TAKE_MS = 1500`, `lib/unheard.ts:42` | ran under 1.5 s |
| Live tip shown | page 2622 to 2628; `lib/live-tips.ts` | time in the take, no nudge, Demos not cutting in |
| Demos cuts in | `lib/round-live.ts:34, 52` | the game's plan and whether you are speaking |
| Already stored | page 1288 to 1292 | the server had this take: go to `/rep/<id>` |
| Outcome screen's words, tap and links | `lib/take-outcome.ts`; page 2699 to 2792 | the cause: unheard, offline, server, limit with a time, consent, sign in, too long |
| Resend by itself | page 1579 (back online), 1590 (a limit's time) | the cause |
| AI consent | `app/rep/layout.tsx:22`, `components/AiConsentGate.tsx` | the server answers 428; Not now goes to Today with the take kept |

### The glance's one tap and its quiet link

`primaryLabel` page 4334, `quietLabel` page 4339, `wayOn` `lib/way-on.ts:25`.

| Case (first that holds) | The tap | The quiet link |
|---|---|---|
| Too short to score | Retake | Back to the lesson, or the way on |
| Day after a miss, first scored take (4293) | One more | Done for today |
| Close finish, within the day's first 3 takes (4313) | Run it back | the way on |
| Game round | Another round: X | Retake |
| Lesson, practices left | Practice n of N (does not leave) | Retake |
| Lesson done, one is next | Next lesson: X | Retake |
| Sent from a trait's page | Back to the lesson | Retake |
| Otherwise | Done for today | a harder practice once a day (4323), else Retake |

So one screen has eight possible labels on its filled tap. The longest I saw is "Next lesson: The closed mouth", which wraps to two lines and makes the tap 60 tall at 320 wide.

### On the way out

| Screen | Decided at | Rule |
|---|---|---|
| Streak moment | `exitBeat` `lib/rep-screen.ts:290` | the exit leaves, a moment is owed, not just played. One a day per phone |
| Save wall | `gateMoment` `lib/onboarding.ts:284 to 294` | an anonymous account's first recording, or a run of 3 or more; once each |
| Taste paywall | page 3930 to 3945, 4759 to 4777 | free plan, today's free Premium game, once per game |
| Since day one | `proMomentDue` `lib/pro-moment.ts:30 to 52` | leaves, free plan, 3 or more days spoken, something to compare, once |
| Reminder ask | `lib/reminder-ask.ts:65 to 102` | the day's first scored take, once a day, never in the iPhone app; held back on the glance that explains new scoring (page 3769 to 3781) |

**The save wall is close to unreachable.** `components/AccountGate.tsx` with `lib/account-gate.ts:43 to 49` sends guests to sign up first. Only somebody whose confirmation email is still on its way can meet it. Worth a decision before anyone redraws it.

---

## 4. Every screen, top to bottom, with sizes

Sizes are measured at 390x844 unless said. Page gutter is 20 (`px-5`) on every screen here. No insets in these numbers; add the status bar (20 to 62) at the top.

### 4.1 Idle (Today's practice, a lesson, a game)

| Block | y | Size | Looks like | Code |
|---|---|---|---|---|
| Back link | 0 | 44 tall | chevron 22, 16/600 ink | page 2836, `.screen-bar-back` globals 5166 |
| Topic card | 80.6 | 350 x 300 | gradient in the practice's colour, coloured glow under it, corner 28 (drawn about 38 by the corner block); label 13/600, picture 112, topic 26/800 white at the foot | `components/rep/TopicCard.tsx:377 to 459` |
| What to do | 404.6 | 20/700 | plain heading | page 2928 |
| Three tips | 444.6 | 112 tall, 3 across, gap 8 | 1px edge, small shadow, icon 24, chevron 16, words 14/600 | `components/rep/TipStrip.tsx:75` |
| Voice / Video | 609 | 196 x 48 | grey well, white thumb with a shadow, 15/700 | `components/ModeToggle.tsx` |
| Record | 680 | 96 circle | ink, the largest shadow in the app (`0 24px 48px`), breathing 2%, "Record" 15/700 | page 3371 to 3400 |
| Line under it | 793 | 13/600 | three 6px dots and "2 of 3 scored today", or a sentence | page 3442 to 3460 |

At 375x667: card y60 h183 with no picture (floor is 168, so 15px of give), tips y307 h133, toggle y456, Record y516, line y616. At 320x568: card h159, tips y253 h134, Record y451, line to 569.5, which is 1.5px past the fold with the toggle drawn.

A game adds a level control (`components/rep/LevelControl.tsx:20 to 55`) and the best plaque (`components/rep/BestPlaque.tsx`, globals 3956 to 4052). A lesson with a modifier adds a "No notes x1.25 XP" row.

### 4.2 Ready (the day's first take)

Card 449 tall (312 at 375x667, 257 at 320x568) with the picture at 180, 147 or 92 and the topic at 40, 34 or 28/800 by length (`.home-display`, globals 6800 on); one tip as a 44px row; toggle; Record; line. No scroll at any size.

### 4.3 Think time

Back 44 · small card 146.5 at y60 · "29" 36/800 with "SECONDS TO THINK" 11/700 capitals y300 · "Shape it like this" 13/600 · three tips 112 · notes field 103.6 tall, 1px edge, grey · "Hidden once you record." 13 · **I'm ready** 48 at y670. About 126px of empty ground under the tap (measured). Page 3048 to 3083 and 3470 to 3479.

### 4.4 Recording

| Block | y | Size | Code |
|---|---|---|---|
| Back row, held empty | 0 | 44 (folds to 0 under 600 tall) | page 2821 to 2828 |
| Topic card, small | 60 | 350 x 146.5, topic 20/700 | `TopicCard` with `compact` |
| Clock | 237 | 56/800, " / 1:30" 15/600; rust in the last 10 s | page 3086 to 3103 |
| Live tip | 320 | row held at 24, 15/400 grey, fades | page 3109 to 3118 |
| Wave | about 360 | 56 bars, height `clamp(56px, 100dvh - 724px, 120px)` | page 3132 to 3141 |
| Demos listening | 502 | 160 (`clamp(120px, 18vh, 160px)`); gone under 600 tall | `components/rep/DemosHears.tsx` |
| Ring round Stop | 673 | 120, 4px stroke, radius 58 | page 3334 to 3370, globals 1994 to 2038 |
| Stop | 685 | 96 circle, `bg-terracotta-600`, "Stop" 15/700 | page 3371 |
| Start over | level with Stop, to its left | 44 tall, 13/600 grey | page 3408 to 3416 |

With the camera on, the self view replaces the wave (page 3215 to 3259). A lesson's modifier row ("No notes x1.25 XP", 27 tall) stays on this screen under the card, which is why a lesson's third practice is the tightest one.

### 4.5 The wait

Amber panel y44, 246 tall, corner 20, inset edge: "RECORDED" 11/700 capitals, the length 56/800, Demos at 150, the wave 64 (`components/rep/TakePanel.tsx:103 to 163`). Under it grey lines where your words will stand, then the words themselves at 17/1.5. At the foot six rows, 30px each, that tick as each part is measured (`components/rep/ScoringStage.tsx:344 to 362`). No scroll at any of the three sizes.

When a send fails, the foot becomes "Try 1 of 4 didn't go through." 15/600, "Next try in 0:02." and two 13/600 links, Send now in terracotta and Back to Today (`ScoringStage.tsx:228 to 283`).

### 4.6 It did not come back (outcome)

Same amber panel grown to 577 to 629 tall with a Play pill in its corner · a title 17/700 · two lines 15/400 · the tap 48 · up to three 13/600 links in a 44 row (`TakePanel.tsx:226 to 240`, page 3166 to 3192). The amber field with one wave in it is about 70% of the screen and carries nothing else.

### 4.7 Too short to send

The idle screen with "Stopped at 0:01, so nothing was sent. A score needs 20 words." at 13/600 under Record. No other change (measured).

### 4.8 The microphone is blocked

A `.card` (1px edge, corner 16, padding 16) with the steps for this browser and "Check again" (`components/PermissionHelp.tsx:47, 93`), in Record's place.

### 4.9 The glance

| Block | 390x844 | 375x667 | 320x568 | Code |
|---|---|---|---|---|
| Header: back, coins | y0 h44 | same | same | page 4836 to 4895, `HeaderCoins` 3559 |
| Lesson bar | 3 x 4px at y52 | same | same | page 3583 |
| Stars 40 with their goals 13/600 | y88 | y56 | y56 | `components/StarGoals.tsx:32 to 90` |
| Score 72/800, "/1000" 15/400 | y160 h90 | y120 | y120 | `components/ui/EthosScore.tsx:35 to 118` |
| 3px track with a 10px dot | y235 | y195 | y195 | same |
| Delta 15/700 | y245 | y205 | y205 | `RepResult.tsx:1445` |
| Earned line 15/600 | when there is one | | | `RepResult.tsx` Glance |
| Proof token | y279 h53.6 | y235 h53.6 | y228 h44, one line | globals 4252 to 4407 |
| Demos's line | bubble y370 h82, 20/26 | bubble 211 x 104 beside him | plain text 17/24, no bubble | `RepResult.tsx:1605 to 2180` |
| Demos | 149 (88 to 240) | 112, at the left | gone | same |
| Every number | y663 h52, rule over it | y486 | y387 | page 4934 to 4946 |
| Shelf: tap 48, link 44 | y715 h129, rule over it | y538 | y439 | page 4948 to 4990 |
| Stone line 13/400 | inside the shelf, adds 15 | same | same | `data-come-back` |

The door and the shelf together are 181 to 208px of fixed foot, with two hairlines 52px apart. The shelf's `pt-3` (page 4948) changes nothing: measured padding is still 16.

Three layouts, chosen at `RepResult.tsx:1855 to 1856`: his own room; beside his line at 112; no Demos and no bubble.

### 4.10 Every number (the sheet)

`components/rep/WholeRecording.tsx:91`. Panel from y12 to the foot, 1px side edges, top corners 20, grabber 40x4, head 61 with the title 17/700 and Done, scroll area, foot 77 with the same tap as the glance. Content measured at 2,346px tall at 390: Demos's line 324, Hear it back 246, the scores 836, your words 711, closing note 74. Order from `sheetSections` (`lib/glance.ts:1002 to 1028`); sections sit 28 apart.

### 4.11 Reminder ask

First time, a sheet (measured from about y394 to the foot at 390): grabber, Demos 120 on a sky disc, "Same time tomorrow?" 26/800, 16/400 line, hour field 56 with a 1px edge, tap 48, Not now 44 (`components/rep/ReminderAsk.tsx:457 to 535`). Afterwards, inside Demos's bubble: a line, a 46px pill split into "Remind me 3 to 5 pm" and a chevron with a native select over it, and Not now (`ReminderAsk.tsx:305 to 350`). **At 320x568 that row makes the glance scroll 20px** (measured twice).

### 4.12 Streak moment

`components/StreakMoment.tsx:290 to 459`, globals 8804 to 8929. Measured at 390 / 375x667 / 320x568: flame 320 / 179 / 146 · count 160 / 127 / 108 at 800 weight, rolling · "days running" 26/700 · week row of seven 28px boxes, corner 8, letters 11/700 · line 15/400 · shelf with Continue 48. No scroll. The flame takes what is left, 112 to 380.

### 4.13 Since day one, and the save wall

One template (`SinceStage`, `components/ComparisonCard.tsx:237 to 292`; globals 8944 to 9515). Measured: label 13/600 · a near-black block 573 / 436 / 319 tall, corner about 27, with a line drawn through every take, "9.3 to 2.8" at 56 and 72/800 in pale green, then a three-row ledger · a paragraph 15/400 · tap 48 · Not now 44. No scroll. The save wall uses the same block with "Save my progress" (page 5100 to 5170).

### 4.14 A stored recording (`/rep/[id]`)

Keeps the tab bar. Back · date 15/500 · title 34/800 · source line · trait chip · "Your Ethos" with 56/800 and stars 22 · Demos 113 beside a bubble · "Your scores" with nine rows in one card, 63 each · every filler as chips · Say this instead · the transcript at 20/600. 2,498px tall at 390 (`app/rep/[id]/page.tsx`, `RepResult` with `section="all"`, 1072 to 1432).

### 4.15 The other recorders and the pages that lead in

| Screen | Top to bottom at 390x844 | Scrolls |
|---|---|---|
| **Boss lobby** `app/boss` | back · sky card 185 with the app's second-largest shadow, Demos 132 · "Spin" grey pill 44 · "Your pick" 20/800 with a Premium pill · one card with a row 56 · about 336px of empty ground · Start reading 48 | no |
| **Boss reading** | back · sky card 258 with 1:27 at 56/800 · a card of five points at 16 · "I'm ready early" grey pill 48 | 166 at 375x667, 400 at 320x568 |
| **Hostile intro** `app/hostile` | back · label · 26/700 title · Demos 366 · claim card 164 with a shuffle icon 44 · three numbers 24/800 with 11px capitals · Record my take 48 | no |
| **Hostile live** | back (still live) · label · claim 15/700 · 200px of ground · "RECORDING" 11/700 in rust with a dot · 58 at 56/800 counting **down** · "SECONDS LEFT" · 6px bar 220 wide · Demos 72 · 230px of ground · Done 48 | no |
| **Hostile thinking** | Demos 140 and "Demos is chewing on that…" 15/400 in the middle. Nothing else | no |
| **Hostile question** | label · "You said: ..." 15 · the question at 34/800, word by word · "AI-generated question" 13 · Demos 346 · claim card 100 · Record my answer 48 | no |
| **Hostile verdict** | label · title · card with three scored rows · Demos 62 beside a bubble · card with four numbers · Another claim 48 · Back to Practice | 271 |
| **Upload** `app/upload` | back · title 34/800 · line · dashed grey box 350 x 463 · line · Choose a file 48 · tab bar | 73 at 320x568 |
| **Upload waiting** | title · one line · two grey shimmering boxes, 96 and 160 · 370px of ground · tab bar | no |
| **Upload done** | the stored recording's layout | yes, 2,470 tall |
| **Say it better** `app/say` | lilac curved stage 221 with a picture · title 26/700 · "0 of 5" 36/800 · five 4px bars · Test 3 48 · lists of rows · tab bar | yes |
| **Say it better, test** `app/say/test` | back with "1 of 3" · three 4px bars · lilac block 520 with a 280 picture · title 26/700 · line · Record circle 96 · Show it instead 44 | no |
| **Unit page** `app/lesson/[unit]` | pink curved stage 459 with Demos 183 · label · title 26/700 · line · three tips 133 · Start with an arrow 48 | 39 at 320x568 |
| **Lesson page** `app/lessons/[id]` | pink curved stage 222 · chip · title · your number · line · three numbered practices with 32px squares · Start 48 | 160 at 375x667 |
| **Trait page** `app/practice/[trait]` | pink curved stage 562 with a 320 ring · label · title · line · note · tap 48 | no |

---

## 5. Room left on each screen

Measured by letting `main`'s minimum height go for one read, so every flexible part stands at its own minimum. Negative means it scrolls. **These are the px a new border, lip or gap can spend.**

### Without the phone's insets (what the repo's cameras measure)

| Screen | 320x568 | 320x692 | 375x667 | 390x844 |
|---|---|---|---|---|
| Idle, Today's practice, as an iPhone draws it (no toggle) | 34 | 117 | 75 | 245 |
| Idle, Today's practice, with Voice/Video | **-22** | 57 | 15 | 173 |
| Idle, lesson 1 of 3, no toggle | 81 | 163 | 96 | 245 |
| Idle, lesson 3 of 3 with "No notes", no toggle | 42 | 124 | 36 | 185 |
| Idle, lesson 3 of 3, with toggle | **-14** | 64 | **-24** | 113 |
| Idle, Q&A level 2, no toggle | 22 | 80 | 27 | 140 |
| Idle, Q&A level 2, with toggle | **-34** | 20 | **-33** | 68 |
| Ready, no toggle | 130 | 230 | 185 | 332 |
| Recording, Today's practice | 118 | 89 | 28 | 62 |
| Recording, lesson 3 of 3 | 106 | 77 | 17 | 50 |
| Recording, Q&A | 153 | 116 | 68 | 89 |
| Glance, Today's practice | 48 | 69 | 55 | 144 |
| Glance with the reminder row | **-20** | 75 | 99 | 86 |
| Glance, lesson 1 of 3 | 36 | 57 | 43 | 132 |
| **Glance, a lesson's end** | 8 | 14 | **2** | 117 |
| Glance, too short to score | 103 | 116 | 114 | 255 |
| Glance, Q&A round | 48 | 45 | 45 | 144 |

### With the phone's own insets (what a person has)

The iPhone app draws under the status bar (`capacitor.config.ts`, `contentInset: "never"`), so every top inset comes straight off these. Voice/Video hidden, as on an iPhone.

| Phone | insets, top / bottom | Idle | Recording | Glance | Idle, lesson 3 | Recording, lesson 3 | Glance, lesson end |
|---|---|---|---|---|---|---|---|
| SE, 375x667 | 20 / 0 | 55 | 8 | 35 | 16 | **-3** | **-18** |
| 13 mini, 375x812 | 50 / 34 | 142 | 17 | 44 | 103 | 6 | 17 |
| 14, 390x844 | 47 / 34 | 198 | 15 | 79 | 138 | 3 | 52 |
| 16, 393x852 | 59 / 34 | 194 | 9 | 75 | 134 | **-2** | 48 |
| 17, 402x874 | 62 / 34 | 213 | 24 | 94 | 153 | 13 | 67 |

`scripts/look-glance.mjs` shoots 390x844 and 375x667 with no insets (line 114), which is why its "scrolls" check (771) has never caught the SE or the recording screen.

### Record against Stop, top edge

| | Record | Stop | Moves |
|---|---|---|---|
| 390x844, no insets | 681 | 685 | 4 down |
| 375x667, no insets | 516 | 525 | 9 down |
| 320x692, no insets | 553 | 532 | 21 up |
| 320x568, no insets | 429 | 393 | 36 up |
| SE with insets | 516 | 535, 542 on a long topic | 19 to 26 down |
| 14 with insets | 681 | 709, 714 | 28 to 33 down |
| 16 with insets | 689 | 719, 726 | 30 to 37 down |

---

## 6. The press today, measured

- `.press:active` (globals 1219 on): `scale(0.97)`, or 0.985 on `.card` and `.elev-3`; a thin veil over the fill (`--press-veil`, 1212); the shadow drops one level (1053 to 1064). Down in 60ms, back on a 354ms spring. A 48px tap becomes 46.56 and its top edge moves 0.72px. That is the whole press.
- Stop goes from 96 to 94.56.
- **Record does not move** (section 1). The same class is on Say it better's Record (`app/say/test/page.tsx:561`).
- Row doors only tint, 8% ink (`.press-row`, globals 5565 to 5571).
- The proof token scales to 0.98.
- Reduced motion removes the scale altogether (globals 1270 to 1280), so there a press is the veil alone.
- The haptic plays on the click, which is the finger lifting, not landing (`components/ui/TapTick.tsx:51 to 62`). On an iPhone's Safari it is a transparent label laid over the button (`.tap-tick`, globals 633, `inset: 0`).
- "I'm ready" (page 3471), the boss's Start reading and I'm ready early, Save my progress and See Premium have no `TapTick`.
- **From the press on Record until the mic opens, nothing on the screen changes.** The start is held in a ref (page 1152, 1836) and `phase` moves only at 2126, after the device is open.

---

## 7. Controls: counts and exact class strings

### Shared strings (`lib/ui.ts`)

```text
ACTION_SHAPE (34)         press font-display block min-h-12 w-full rounded-tap px-6 py-3.5 text-center text-body leading-5 font-bold transition-colors duration-200 ease-out
ACTION_CLASS (37)         ACTION_SHAPE + " tap"
ACTION_TONAL_CLASS (45)   ACTION_SHAPE + " tap-tonal"
ACTION_ARROW_CLASS (55)   press font-display flex min-h-12 w-full items-center justify-between gap-3 rounded-tap py-1.5 pr-1.5 pl-5.5 text-left text-body leading-5 font-bold transition-colors duration-200 ease-out tap
DISABLED_CLASS (66)       grey fill, stone-400 word, and `disabled:shadow-none`
WAITING_TAP_CLASS (78)    ACTION_SHAPE + " border " + DISABLED_CLASS
INPUT_CLASS (99), INPUT_ANSWER_CLASS (107)   1px edge fields, 44 and 56 tall
```

### Counts in this part

| Kind | Count | Where |
|---|---|---|
| Filled tap, plain | 34 | rep page 2773, 2787, 3471, 5158, 5228 · ReminderAsk 509, 514 · StreakMoment 446 · boss 442, 446 · hostile 881, 971, 1093, 1223, 1238, 1310 · upload 236, 293 · calibrate 333, 364 · say 204, 222, 240, 253 · say/test 353, 382, 535 · lessons/[id] 308, 329 · LessonScreen 605, 610 · PermissionHelp 93 · SupportSheet 41 · AiConsentGate 215 |
| Filled tap with an arrow disc | 2 | rep page 4745 · LessonScreen 600 |
| Waiting tap | 2 | rep page 2766 · hostile 1310 |
| Tonal tap | 0 | only the paywall and Today |
| Grey pill, by hand | 9 | ReminderAsk 316 (a split pill) · boss 321, 508 · upload 280 · calibrate 322, 460, 471 · MatchCheck 224 · ErrorState 43 |
| Words-only tap | 31, in 20-odd spellings | rep page 3172, 3176, 3180, 3184, 3409, 4602, 4682, 4953, 4968, 5161, 5231 · ReminderAsk 338, 527 · RoundCard 582 · CueWarmup 51 · ScoringStage 270, 276 · hostile 906, 1200, 1230, 1323, 1328 · calibrate 431 · say/test 477, 540, 586 · SupportSheet 44, 65 · AiConsentGate 226 · TesterPaused 20 · SwapSheet 149 |
| Record circle | 2 | rep page 3371 · say/test 561 |
| Row door with a chevron | 9 | rep page 4935, 5019 · rep/[id] 345, 388 · boss 354 · say 297, 330 · WordSheet 416 · SayCard 111 |
| Icon or small pill with an edge | 6 | AudioScrubber 161 (44 square), 249, 268 · WordSheet 297, 365, 383 |
| Play on the amber panel | 1 | TakePanel 200 |
| Tip tile, tip row | 2 | TipStrip 75, 273 |
| Tappable card | 3 | PresenceCard 42, 102 · practice/[trait] 449 |
| `<button>` in all these files | 87 | plus 31 links |
| `TapTick` in them | 20 | |

Exact strings for the hand-written ones are in Appendix B at the lines above. The commonest grey pill is:

```text
press font-display min-h-12 w-full rounded-tap border border-edge bg-surface px-4 text-row
```

The Record circle:

```text
press font-display elev-3 relative h-24 w-24 rounded-full text-body font-bold transition-colors dur-base   + "rec-wait tap" | "bg-terracotta-600 text-cream"
```

**A lip exists already, once**: `components/tester/FeltCheck.tsx:45`, `rounded-control border-2 border-b-4 bg-surface`, on the three answers testers see.

---

## 8. Shells: cards, sheets, waits, errors

- **`.card`: 22 uses** (1px edge, corner 16, small shadow, a sheen in dark; globals 907 to 934). RoundCard 188, DimensionList 247, boss 353 and 495, hostile 817, 1089, 1115, 1159, calibrate 257 and 348, practice/[trait] 449, Moment 27, AudioScrubber 116, AccuracyCard 47, PresenceCard 42, 102, 146, 195, PermissionHelp 47, SpeechBubble 59, SayCard 59, ErrorState 36.
- **Shadows: 15 uses of `elev-*`**. elev-3: Record, say/test's Record and the six sheets. elev-2: calibrate 348, SayCard 59 (and `HeroStage` on the boss). elev-1: ComparisonCard 280, boss 409, upload 252 and 253, calibrate 456.
- **Six sheet shells**, each writing its own panel, padding and grabber: WholeRecording 91 (`px-5`, `bg-ground`), ReminderAsk 457, SupportSheet 32, SwapSheet 62, AiConsentGate 179 (`px-6`, `bg-raised`), WordSheet 244. All sit in `components/ui/Overlay.tsx`, which owns the drag, focus, Escape, scroll lock and the 2px blur behind (globals 1556 to 1622). The plum paywall is a seventh look.
- **Four waits**: the amber panel and ticking rows; Hostile's Demos and a line; Upload's two grey boxes; "Checking" on say/test's circle.
- **Six error recipes**: the amber outcome screen; `ErrorState` card and `ErrorLine`; a rust box `rounded-control border border-edge bg-surface px-4 py-3 text-caption leading-relaxed text-rust` written three times (upload 224, hostile 1371, calibrate 33); the `PermissionHelp` card; plain sentences on say/test (517 to 525); reminder failures said inside Demos's bubble (ReminderAsk 385 to 407).

---

## 9. Load-bearing, and only the old look

### Keep these whatever it looks like

| Rule | Where | Why |
|---|---|---|
| The glance is one screen, no scroll | `RepResult.tsx:1855`, page 4934 to 4990; camera `look-glance.mjs:771` | the point of the glance. True today only without insets |
| Record and its line on the first screen | page 2796 to 2817, heights stepped at 600 and 700 tall, 359 wide | the tap a person came for |
| Word ceilings | `lib/glance.ts`: 25 (47), tester 36 (49), first ever 28 (50), lesson done 30 (56), +16 ask (64), +16 new rules (78), +8 stars (92), +8 kept (266), +8 repair (740), +12 allowance (755) | tap, quiet link and door labels count. Over budget, Demos's cue is dropped first and silently (870) |
| The proof token is outside the count | `lib/glance.ts:904` | by its `data-say-token` attribute |
| Exactly one filled tap | `look-glance.mjs:772` counts `.tap, .tap-tonal` | keep a class the camera can count |
| The mic rule | page 1848 to 1868 | nothing sounds or buzzes between Record and the end of the take; the start is felt before the mic opens; sound is unlocked inside the tap |
| Screen held awake | page 652 to 653; also boss reading, Hostile's four live phases (222), say/test | a locked screen kills the take |
| Sound kit held awake while scoring | page 659 | the stars' sounds ride on it |
| Stop is the only control while the mic is hot | page 2676, 2821 to 2828 | leaving would lose the take. Hostile breaks this: its back link stays live |
| Start over never stands where Record was | page 3401 to 3408 | a second tap on Record used to throw the take away |
| Under 1.5 s goes back to idle | page 1636 | absorbs a double tap, since Stop does stand on Record |
| The `<video>` stays mounted | page 3215 to 3259 | the camera is attached to it before it shows |
| One take panel from Stop to outcome | page 3149 to 3195 | a failure is the same object, not a new screen |
| Saved before it is sent | page 1790 | |
| All exits go through `exit()` | page 3956 | the streak moment, then at most one ask. Results live only in memory |
| The sheet's order, its same tap, playback stopping on close | `lib/glance.ts:1002`, page 5007 | |
| One clock for sound, haptic and picture | `glanceBeats` `lib/glance.ts:1185`, `useGlanceBeats` `RepResult.tsx:257`, 1907 to 1950 | a star lands on its note |
| 44px targets, focus moves to the result's name, live regions | page 3756 to 3767 | |

### Only the old look, free to go

- Pills everywhere (`rounded-tap` is 999px), ink taps with no lip, the shrinking press and its veil.
- Shadows: `--shadow-1/2/3` (globals 1000 to 1015), `.elev-*` (1024 to 1064), Record's 48px blur, the segmented thumb, `.tap-tonal`'s drop shadow (786).
- 1px hairline cards with a shadow, the dark sheen, the 1px sheet edges.
- The topic card's gradient, glow and top light (globals 6608 to 6630).
- The amber panel's gradient and inset edge (3058 to 3367).
- The arrow disc (799 to 829).
- The near-black `.card-stage` behind Since day one and the save wall (1090).
- The curved coloured stages on Say it better, the unit, lesson and trait pages. Shape and colour are look; the picture-title-tap order works.
- The paper grain over the whole app (1110 to 1123) and the 2px blur behind sheets.
- The continuous corner block that draws every radius a third larger (8056 to 8110).
- 11px capitals ("RECORDED", "SECONDS TO THINK", "SECONDS LEFT"), beside 13/600 sentence-case labels doing the same job.
- Record's endless breathing.

---

## 10. What will break or bite

1. **`.rec-wait` beats any press built on transform** (globals 2061 against 1219). Take the breathing off the element that moves, or drop it.
2. **The circle must hold one place.** Today it moves 19 to 37px between idle and recording on a real phone (section 5).
3. **A gap with no state.** Between the press and the mic opening the button is back in its waiting look (page 1836 to 2126). A physical key would go down, pop up, then latch down again. It needs an "opening" state that keeps it down, and lets it up on refusal.
4. **The ring.** Its inner edge is 56 from the centre (radius 58, stroke 4) and the button's is 48, so 8px of gap. A 6px lip leaves 2; an 8px lip touches (page 302 to 305, globals 1994 to 2000). The box is hard-coded 120. say/test uses radius 56 (`app/say/test/page.tsx:53`).
5. **A bigger Record does not fit everywhere.** The prototype's key (`components/press/press.css:261`, commit `3b7dcef`) is 132 x 122 on a 9px lip, 131 tall against 96 today, 35px more; under 700 tall it steps to 112 x 103 on 8 (15px more), under 580 to 98 x 90 on 8 (2px more). With today's layout around it, the big one is over on the recording screen of every phone with insets (24 left at best, 35 needed), and the middle one is over on an SE there (8 left) and level with the room left on idle at 375x667 with Voice/Video (15). So the recording screen has to give something up first: the wave, Demos or the small card.
6. **The glance at a lesson's end is full** (2px at 375x667, already 18 over with the status bar). Two rules going from 1px to 2px is enough to scroll it. Something has to leave the foot: the door, the stone line or the earned line.
7. **A lip drawn as a box-shadow gets wiped** by `.press.elev-*:active` and `.press.card:active` (globals 1053 to 1064) and by `disabled:shadow-none` (`lib/ui.ts:66`).
8. **Clipping.** A lip that hangs outside its box is cut by `overflow: hidden` when it sits at the edge of: the reminder's split pill (ReminderAsk 316), `.best-slot > *` (globals 3943), `.cue-slot > *` (8745), the take panel (TakePanel 107), the results sheet (WholeRecording 91).
9. **The haptic label covers the button, not its lip.** `.tap-tick` is `inset: 0` (globals 633). If the lip is an extended hit area, a tap on the lip in Safari is a tap with no tick.
10. **Links cannot carry `TapTick`** (its own comment: a label inside an `<a>` stops the link). 14 of the 36 filled taps are links: rep page 2773, 5158 · boss 442 · hostile 1238 · upload 293 · say 222, 240, 253 · say/test 353, 382 · lessons/[id] 308 · LessonScreen 600, 605 · SupportSheet 41. Upload 236 is a `<label>` over a file input. A press system built for `<button>` has to cover all three.
11. **The topic card is shared with Today.** Same transition names (`practice-card`, `-object`, `-eyebrow`, `-topic`: TopicCard 386, 419, 430, 454; HomeHero 197, 234, 278, 432), a hard-coded 28px corner in the flight (TopicCard 311 to 320), and the recorder animates the card's own height through its first child (page 2342 to 2348). Restyle both cards in one change.
12. **The sounds find the picture by class name.** `RepResult.tsx:1923 to 1924` looks for `[data-star-goals] .star-land, .turn-after, .goal-land` and `.turn-fill[data-turning]`. Rename one and the stars drift off their notes with no error.
13. **New words on the glance silently cost Demos's cue** (`lib/glance.ts:870`).
14. **LessonScreen is the introduction too** (`app/welcome/page.tsx:33`), and its tap string is imported by `app/error.tsx:5` and `app/auth/callback/page.tsx:9`. Whoever rebuilds the introduction will move the unit and trait pages.
15. **The corner block must list every new surface** (globals 8056 to 8110; `lib/corners.test.ts`), and it draws `rounded-card` 16 as about 21.6. A 13px key corner has to be a radius outside that system, or that system goes.
16. **Hooks the cameras use**: `data-record`, `data-record-cue`, `data-allowance`, `data-glance`, `data-glance-door`, `data-glance-line`, `data-step-action`, `data-quiet-action`, `data-results-back`, `data-footer-shelf`, `data-come-back`, `data-say-token-door`, `data-whole-recording`, `data-streak-moment`, `data-continue`, `data-since-stage`, `data-reminder-moment`, `data-take-outcome`, `data-take-tap`, `data-take-delete`, `data-in-transit`, `.tap`, `.tap-tonal`. Keep them on whatever replaces these elements.
17. **Hostile redraws React for every level sample** (`setLevel`, `app/hostile/page.tsx:304, 593`). The recorder keeps the level in a ref. A live halo on a Record key should copy the recorder.
18. **Reduced motion leaves a press with only a veil** (globals 1270 to 1280). If the lip is the press, decide what a press is there.

---

## 11. Tests and cameras that pin today's look

CI runs `npm test` and `npm run build` only (`.github/workflows/ci.yml`). The browser cameras in `scripts/` run by hand. There are 348 test files in `lib/`, many of which read the source as text.

| Test | Pins | Must change |
|---|---|---|
| `lib/tap.test.ts` | the tap is ink; `press ... min-h-12 ... rounded-tap`; the veil's values (77, 78); 36px disc (175); arrow on three screens only (216); no terracotta fill but Stop's, by regex on `rec-wait tap` (101, 102); 5 tonal taps on the paywall (156) | yes, most of it |
| `lib/corners.test.ts` | the 1.35 corner block, pills stay round (52 to 56) | yes if the block goes |
| `lib/topic-card-ready.test.ts` | the family gradient at 172deg (61), type steps at 40 and 60 characters | the gradient half |
| `lib/hero-stage.test.ts` | `intro-stage tone-sky practice-stage hero-stage elev-2` (60) | yes |
| `lib/today-colour.test.ts` | Today's card colours and contrast | with the card |
| `lib/type-scale.test.ts` | sizes 34/26/20/17/16/15/14/13/11 and at most 1 bracketed size | yes if the scale moves |
| `lib/type-floor.test.ts`, `lib/type-tracking.test.ts` | nothing under 11px; heavy type no tighter than -0.012em | only if tracking changes |
| `lib/icon-polish.test.ts` | icon weight against word weight, arrow 16 beside 15/700 | for new pairs |
| `lib/streak-moment.test.ts` (917 lines) | the flame, count and week's rooms: 112 to 380, 72 to 160, four bands no more than 64 | only if the layout changes |
| `lib/toast-edge.test.ts` | the toast's 1px inner edge and shadow | yes |
| `lib/rep-result-all.test.ts` | two full HTML snapshots of the stored page (36 KB) | regenerate |
| `lib/glance.test.ts` (98 tests), `lib/rep-result-glance.test.ts` | the words, not the look | should stay green |

Cameras that will complain first: `check-taps`, `check-corners`, `look-taps`, `look-buttons`, `look-glance` (scroll, one filled tap, 64px bands), `check-gaps` (no empty band over 64px at 390x844), `check-motion-layer` (the press drop, Record's wait), `check-colour`, `check-targets`.

---

## 12. Faults and dead code found on the way

- Glance with the reminder row scrolls 20px at 320x568 (measured).
- Recording screen scrolls 2 to 3px on an SE and a 16 at a lesson's last practice, with insets (measured).
- Glance scrolls 18px on an SE at a lesson's end, with insets (measured).
- Idle scrolls 22px at 320x568, 24px at 375x667 on a lesson's third practice, and up to 34px on a Q&A round, all only with Voice/Video drawn, so on the web and not on an iPhone (measured).
- Hostile's back link stays live while the mic is hot (`app/hostile/page.tsx:763`, always drawn, no guard; seen on the live screen). The recorder makes its own inert.
- `RepResult` still carries a "score / numbers / words" version of the results. Its own comment says it is not used live (117 to 125) and the four callers pass only `glance`, `detail` or `all` (page 4903, 5009, `app/rep/[id]/page.tsx:369`, `app/upload/page.tsx:263`). `debrief` (579) and its branch (1006 to 1071, 1115 to 1214) can go, and with it one more score layout.
- The shelf's `pt-3` (page 4948) does nothing.
- Fixtures seed `ethos.gates.*` while the code reads `ethos.gate.*` (`lib/onboarding.ts:166 to 169`).
- The save wall is close to unreachable (section 3).
- `lib/live-tips.ts` comments still use the banned word for a practice; not user-facing.

---

## 13. Not read, not seen

Not read: `DECISIONS.md`, `COPY-RULES.md`. About two thirds of `app/globals.css` (read: 1 to 330, 480 to 520, 700 to 1330, 1540 to 2110, 2410 to 2500, 2700 to 2750, 3056 to 3368, 3514 to 3803, 3826 to 4412, 4597 to 4640, 5156 to 5215, 5270 to 5465, 5555 to 5730, 6560 to 6875, 8036 to 8112, 8723 to 9586). `lib/glance.ts` 300 to 720. `lib/streak-moment.ts`, `lib/since-day-one.ts`, `lib/round-copy.ts`, `lib/games.ts`, `lib/sound.ts`, `lib/haptics.ts` (names only). `components/ui/Overlay.tsx` past its first 140 lines, `components/Paywall.tsx` and `components/premium/*`, the Demos art components. Most tests and scripts (names and headers only).

Not seen on screen: the dark theme, Increase Contrast, reduced motion, the video recorder, the best plaque and round card, the tester's questions, the capped glance, the support, swap and word sheets, the taste paywall, the save wall, the boss's own results, and anything on a real iPhone. Chromium has no continuous corners from iOS, no real haptics and no iOS keyboard.

---

## Appendix A: every custom class used here and where its rule is

Uses counts elements in the files of Appendix B. `c/` is `components/`, `a/` is `app/`. Rule lines are in `app/globals.css`.

| Class | Uses | Rule at | Used in |
|---|---|---|---|
| `.arrive` | 33 | 1328, 2314 | a/rep/page.tsx:3049,3084,3408,3443,3458+1; c/RepResult.tsx:750,1204,1253; c/rep/ScoringStage.tsx:155,165,187,265,308+1; c/rep/TakeAtRest.tsx:37; c/rep/TakePanel.tsx:200,233; +8 files |
| `.arrive-x` | 3 | 1331, 2315 | a/rep/page.tsx:4899; c/LessonScreen.tsx:696,928 |
| `.best-moment` | 1 | 4095 | c/Moment.tsx:41 |
| `.best-moment-line` | 1 | 4100 | c/Moment.tsx:47 |
| `.best-moment-mark` | 1 | 3970, 3984 | c/Moment.tsx:42 |
| `.best-moment-past` | 1 | 4122 | c/Moment.tsx:51 |
| `.best-moment-value` | 1 | 4108 | c/Moment.tsx:48 |
| `.best-moment-words` | 1 | 4116 | c/Moment.tsx:49 |
| `.best-plaque` | 1 | 3956, 3966, 4024, 8067 | c/rep/BestPlaque.tsx:24 |
| `.best-plaque-head` | 1 | 3988, 4039 | c/rep/BestPlaque.tsx:30 |
| `.best-plaque-line` | 1 | 3995 | c/rep/BestPlaque.tsx:31 |
| `.best-plaque-mark` | 1 | 3969, 3983, 4028, 4035 | c/rep/BestPlaque.tsx:26 |
| `.best-plaque-note` | 1 | 4008, 4049 | c/rep/BestPlaque.tsx:39 |
| `.best-plaque-short` | 1 | 4016, 4042 | c/rep/BestPlaque.tsx:34 |
| `.best-plaque-value` | 1 | 4001, 4045 | c/rep/BestPlaque.tsx:35 |
| `.best-slot` | 1 | 3935, 3940, 3943, 3947, 3948, 3952 | a/rep/page.tsx:2934 |
| `.bg-none` | 1 | 1230 | c/Moment.tsx:27 |
| `.boss-topic` | 2 | 3591 | a/boss/page.tsx:296,489 |
| `.boss-topic-key` | 1 | 3584 | a/boss/page.tsx:293 |
| `.card` | 22 | 907, 919, 927, 1053, 1225, 1230, 8066 | c/rep/RoundCard.tsx:188; c/DimensionList.tsx:247; a/boss/page.tsx:353,495; a/hostile/page.tsx:817,1089,1115,1159; a/calibrate/page.tsx:257,348; +9 files |
| `.card-stage` | 1 | 1090, 1099 | c/ComparisonCard.tsx:280 |
| `.card-thump` | 1 | 1973, 1980 | c/RepResult.tsx:1946 |
| `.chip-pop` | 1 | 1954, 1980 | a/rep/page.tsx:3566 |
| `.closing-note` | 1 | 4134, 4148, 4151, 4173, 4176 | c/rep/ClosingNote.tsx:22 |
| `.closing-note-detail` | 1 | 4179 | c/rep/ClosingNote.tsx:40 |
| `.closing-note-line` | 1 | 4154 | c/rep/ClosingNote.tsx:29 |
| `.closing-note-mark` | 1 | 4142, 4148, 4151 | c/rep/ClosingNote.tsx:28 |
| `.closing-note-value` | 2 | 4161, 4173, 4176 | c/rep/ClosingNote.tsx:33,37 |
| `.cue-slot` | 2 | 8731, 8736, 8739, 8745, 8746, 8749, 8752, 8753, 8757 | a/rep/page.tsx:2949,2960 |
| `.demos` | 11 | 613, 6348 | c/rep/CutInPill.tsx:47; c/rep/DemosHears.tsx:191,202; c/rep/TakePanel.tsx:129; a/hostile/page.tsx:801,963,993,1079,1133; a/lesson/[unit]/page.tsx:143; +1 files |
| `.demos-breath` | 1 | 2173, 2302 | a/lesson/[unit]/page.tsx:143 |
| `.demos-fit` | 2 | 2704 | a/say/page.tsx:173; c/LessonScreen.tsx:1085 |
| `.demos-fit-room` | 3 | 2712 | a/say/page.tsx:174; a/say/test/page.tsx:315; c/LessonScreen.tsx:1086 |
| `.demos-ground` | 1 | 2819, 2829, 2836 | a/lesson/[unit]/page.tsx:140 |
| `.detail-head` | 17 | 496, 675, 847 | c/RepResult.tsx:860,868; c/rep/CueWarmup.tsx:55; c/rep/TakePanel.tsx:234; c/rep/WholeRecording.tsx:77; a/hostile/page.tsx:1354; +6 files |
| `.disclosure-mark` | 5 | 2340, 2344, 2350, 2357, 3773, 6863 | c/rep/TipStrip.tsx:89,295,305; c/DimensionList.tsx:364; c/LessonScreen.tsx:1280 |
| `.dot-pop` | 1 | 1905, 1980 | c/RepResult.tsx:2202 |
| `.dur-base` | 3 | 1169 | a/rep/page.tsx:3371; a/say/test/page.tsx:561; c/ModeToggle.tsx:96 |
| `.dur-fast` | 3 | 1165 | c/rep/DemosHears.tsx:191,202; a/hostile/page.tsx:835 |
| `.dur-max` | 2 | 1173 | a/rep/page.tsx:3110; c/rep/TopicCard.tsx:412 |
| `.earned-burst` | 3 | 2475, 2483, 2494, 2497, 2500, 2501, 2502, 2503, 2504 and 20 more | c/RepResult.tsx:1188,1246,1799 |
| `.earned-lit` | 2 | 3839, 3842, 3847, 3850 | c/StarGoals.tsx:64; c/Stars.tsx:56 |
| `.elev-1` | 5 | 1027, 1062, 1225 | c/ComparisonCard.tsx:280; a/boss/page.tsx:409; a/upload/page.tsx:252,253; a/calibrate/page.tsx:456 |
| `.elev-2` | 2 | 1030, 1059, 1225 | a/calibrate/page.tsx:348; c/say/SayCard.tsx:59 |
| `.elev-3` | 8 | 1033, 1056, 1225 | a/rep/page.tsx:3371; c/rep/ReminderAsk.tsx:457; c/rep/WholeRecording.tsx:91; a/say/test/page.tsx:561; c/WordSheet.tsx:244; +3 files |
| `.eyebrow` | 36 | 675, 834 | a/rep/page.tsx:3063,4624,5118,5131,5217; c/RepResult.tsx:1078,1273; c/rep/CueWarmup.tsx:50; c/rep/RoundCard.tsx:201,218; c/rep/TopicCard.tsx:426; +12 files |
| `.fade-in` | 3 | 1340 | c/RepResult.tsx:1167,1228,1821 |
| `.family-fill` | 1 | 3324, 3332, 3337, 3341, 6608, 6640, 6647, 6654, 6661 and 9 more | c/rep/TopicCard.tsx:377 |
| `.figures-fixed` | 9 | 9526 | a/rep/page.tsx:3051,3088; c/rep/ScoringStage.tsx:236,254; c/rep/TakePanel.tsx:116; a/hostile/page.tsx:950,1286; c/AudioScrubber.tsx:239; +1 files |
| `.fill` | 3 | 1645, 2327 | c/rep/RoundCard.tsx:367; c/DimensionList.tsx:372,372 |
| `.font-display` | 125 | 969, 9286 | a/rep/page.tsx:2928,3051,3088,3098,3371+5; c/RepResult.tsx:923,1059,1066,1098,1509+3; c/rep/ReminderAsk.tsx:305,465,472,504; c/rep/RoundCard.tsx:116,146,209; c/rep/ScoringStage.tsx:358; +31 files |
| `.game-tile` | 1 | 3624, 3639, 3659, 3662, 3665 | a/upload/page.tsx:208 |
| `.game-tile-plain` | 1 | 3649, 3653 | a/upload/page.tsx:208 |
| `.goal-land` | 1 | 1736, 1787, 2327 | c/StarGoals.tsx:74 |
| `.ground-breath` | 1 | 2866, 3050 | a/lesson/[unit]/page.tsx:141 |
| `.home-display` | 1 | 6779, 6800, 6808, 6816, 6835, 6840, 6846, 6856 | c/rep/TopicCard.tsx:439 |
| `.hostile-q-room` | 1 | 3124 | a/hostile/page.tsx:1072 |
| `.hostile-question` | 1 | 3108, 3114, 3118 | a/hostile/page.tsx:1034 |
| `.hostile-question-long` | 1 | 3114 | a/hostile/page.tsx:1034 |
| `.hostile-question-longer` | 1 | 3118 | a/hostile/page.tsx:1034 |
| `.intro-stage` | 1 | 2738, 2747, 2753, 2762, 2776, 8086 | c/LessonScreen.tsx:1077 |
| `.intro-stage-bubble` | 1 | 2725 | c/LessonScreen.tsx:1081 |
| `.label-data` | 6 | 675, 715 | a/rep/page.tsx:3054,3250; c/rep/TakePanel.tsx:115; c/rep/TipStrip.tsx:56; a/hostile/page.tsx:1285; c/LessonScreen.tsx:1279 |
| `.label-micro` | 13 | 675, 725 | a/hostile/page.tsx:869,946,953,1393; a/calibrate/page.tsx:392,393,394,395,396+3; c/PresenceCard.tsx:241 |
| `.lesson-tile` | 1 | 3798 | a/rep/[id]/page.tsx:349 |
| `.min-w-0` | 45 | 6507 | a/rep/page.tsx:4748,4839,4843; c/RepResult.tsx:878,1253,1376,2062,2123; c/rep/BestPlaque.tsx:29; c/rep/CueWarmup.tsx:50; c/rep/CutInPill.tsx:54; +16 files |
| `.moment-chip` | 2 | 4192, 4199, 4202, 4228, 4235 | c/rep/MomentChip.tsx:35; c/say/useMoments.tsx:157 |
| `.moment-pill` | 2 | 4202, 4206, 4225, 4228, 4232, 4235 | c/rep/MomentChip.tsx:45; c/say/useMoments.tsx:165 |
| `.notch-dot` | 1 | 1824, 1980 | c/ui/EthosScore.tsx:103 |
| `.pause-mark` | 1 | 8764, 8774 | c/rep/CueWarmup.tsx:73 |
| `.pb-safe` | 3 | 1193 | a/boss/page.tsx:245; a/hostile/page.tsx:755; c/LessonScreen.tsx:661 |
| `.practice-week` | 1 | 3552, 3555, 3558, 3561 | a/boss/page.tsx:279 |
| `.press` | 56 | 820, 823, 1053, 1056, 1059, 1062, 1219, 1225, 1230 and 8 more | a/rep/page.tsx:3371,3409,4682,4843,4953+3; c/rep/ReminderAsk.tsx:286,321,338,472,527; c/rep/RoundCard.tsx:582; c/rep/TakePanel.tsx:200; c/rep/TipStrip.tsx:75,273; +17 files |
| `.press-row` | 9 | 1260, 5565, 5568, 5610, 5613 | a/rep/page.tsx:4935,5019; a/rep/[id]/page.tsx:345,388; a/boss/page.tsx:354; a/say/page.tsx:297,330; c/WordSheet.tsx:416; +1 files |
| `.proof-better` | 1 | 4321, 4383 | c/RepResult.tsx:2063 |
| `.proof-check` | 1 | 4310, 4379 | c/RepResult.tsx:2057 |
| `.proof-door` | 1 | 4282, 4285, 4288, 4292, 4306, 4375, 4405, 8100 | c/RepResult.tsx:2047 |
| `.proof-play` | 1 | 4349 | c/RepResult.tsx:2075 |
| `.proof-said` | 1 | 4337, 4390 | c/RepResult.tsx:2065 |
| `.proof-token` | 1 | 4252, 4263, 4272, 4277, 4282, 4285, 4288, 4369, 4372 and 6 more | c/RepResult.tsx:2046 |
| `.rec-ring` | 2 | 1994, 2007, 2327 | a/rep/page.tsx:3336; a/say/test/page.tsx:547 |
| `.rec-ring-fill` | 2 | 2020, 2024 | a/rep/page.tsx:3357; a/say/test/page.tsx:549 |
| `.rec-ring-track` | 2 | 2017 | a/rep/page.tsx:3342; a/say/test/page.tsx:548 |
| `.rec-ring-window` | 1 | 2033, 2036 | a/rep/page.tsx:3345 |
| `.rec-wait` | 2 | 2061, 2065 | a/rep/page.tsx:3371; a/say/test/page.tsx:561 |
| `.rec-wave` | 1 | 3357, 3360 | a/rep/page.tsx:3130 |
| `.rep-ground` | 3 | 3130, 3141 | c/rep/TakePanel.tsx:128; a/hostile/page.tsx:800,1078 |
| `.reveal` | 8 | 1337, 2320 | c/rep/RoundCard.tsx:132,132; c/rep/TipStrip.tsx:106,314; c/DimensionList.tsx:383; a/boss/page.tsx:378; c/LessonScreen.tsx:1290; +1 files |
| `.rounded-card` | 7 | 1225, 8078 | c/rep/TipStrip.tsx:75,106; a/upload/page.tsx:198; a/calibrate/page.tsx:456; a/practice/[trait]/page.tsx:300,617; c/SpeechBubble.tsx:59 |
| `.rounded-control` | 17 | 8077 | a/rep/page.tsx:3066,5019; c/rep/ReminderAsk.tsx:472; c/rep/TipStrip.tsx:273; c/rep/WholeRecording.tsx:80; a/rep/[id]/page.tsx:345,388; +6 files |
| `.rounded-full` | 25 | 8106 | a/rep/page.tsx:3002,3014,3249,3371; c/RepResult.tsx:835,1346; c/rep/LevelControl.tsx:48; c/rep/ReminderAsk.tsx:461; c/rep/ScoringStage.tsx:351,353; +10 files |
| `.rounded-sheet` | 9 | 1225, 8079 | a/rep/page.tsx:3222; c/rep/TakePanel.tsx:103; c/ComparisonCard.tsx:280; a/hostile/page.tsx:817,1089,1277; a/calibrate/page.tsx:288; +2 files |
| `.rounded-t-sheet` | 6 | 8080 | c/rep/ReminderAsk.tsx:457; c/rep/WholeRecording.tsx:91; c/WordSheet.tsx:244; c/SupportSheet.tsx:32; c/AiConsentGate.tsx:179; +1 files |
| `.rounded-tap` | 18 | 8105 | a/rep/page.tsx:4682,4968; c/rep/ReminderAsk.tsx:316,338; c/rep/RoundCard.tsx:582; c/rep/TakePanel.tsx:200; a/boss/page.tsx:321,508; +6 files |
| `.say-answer` | 4 | 4607, 4620 | a/say/test/page.tsx:448; c/say/SwapSheet.tsx:92; c/say/parts.tsx:109,114 |
| `.say-said` | 4 | 4608, 4625 | a/say/test/page.tsx:448; c/say/SwapSheet.tsx:92; c/say/parts.tsx:109,114 |
| `.say-stage` | 2 | 4636 | a/say/page.tsx:166; a/say/test/page.tsx:420 |
| `.say-weak` | 5 | 4606, 4613 | a/say/page.tsx:278; a/say/test/page.tsx:448; c/say/SwapSheet.tsx:74; c/say/parts.tsx:109,114 |
| `.say-weak-quiet` | 1 | 4632 | a/say/page.tsx:278 |
| `.says-word` | 2 | 2193, 2198, 2223, 2232, 2236, 2242, 3037 | a/hostile/page.tsx:1054,1498 |
| `.scoring-demos` | 1 | 3231, 3313 | c/rep/TakePanel.tsx:129 |
| `.scoring-dot` | 1 | 3257, 3261, 3313 | c/rep/ScoringStage.tsx:353 |
| `.scoring-panel` | 3 | 3199, 3203 | c/rep/TakePanel.tsx:103; a/hostile/page.tsx:1277; c/tester/FeltCheck.tsx:99 |
| `.scoring-spot` | 1 | 3213 | c/rep/TakePanel.tsx:127 |
| `.scoring-step` | 1 | 3243, 3247, 3250, 3261, 3313 | c/rep/ScoringStage.tsx:346 |
| `.screen-bar-back` | 3 | 5166, 5184, 5194, 5197 | a/rep/page.tsx:4843; c/LessonScreen.tsx:675,904 |
| `.section-head` | 19 | 495, 675, 5279, 5291 | a/rep/page.tsx:4666; c/RepResult.tsx:829,852,921,931,967+4; a/rep/[id]/page.tsx:497; a/boss/page.tsx:350; a/calibrate/page.tsx:385,448; +3 files |
| `.section-head-count` | 7 | 859 | c/RepResult.tsx:831,970,1342,1416; a/say/page.tsx:272,289,323 |
| `.segmented` | 1 | 5618, 5673, 8069 | c/ui/Segmented.tsx:65 |
| `.segmented-option` | 1 | 1260, 5655, 5668, 5673, 5677, 5680 | c/ui/Segmented.tsx:81 |
| `.segmented-thumb` | 1 | 5630, 5647, 5683, 5689, 5696, 8090 | c/ui/Segmented.tsx:73 |
| `.since-arrow` | 1 | 9221 | c/ComparisonCard.tsx:161 |
| `.since-board` | 1 | 9384, 9406, 9469, 9499 | a/rep/page.tsx:5142 |
| `.since-chart` | 1 | 9102 | c/ComparisonCard.tsx:145 |
| `.since-claim` | 1 | 9201, 9466 | c/ComparisonCard.tsx:183 |
| `.since-claim-arrow` | 1 | 9225 | c/ComparisonCard.tsx:185 |
| `.since-day` | 2 | 9231 | c/ComparisonCard.tsx:187,188 |
| `.since-day-to` | 1 | 9240 | c/ComparisonCard.tsx:188 |
| `.since-dot` | 1 | 9152, 9178, 9189, 9193 | c/ComparisonCard.tsx:152 |
| `.since-dots` | 1 | 9134 | c/ComparisonCard.tsx:148 |
| `.since-eyebrow` | 2 | 9094 | a/rep/page.tsx:5131; c/ComparisonCard.tsx:84 |
| `.since-foot` | 1 | 9329, 9484 | c/ComparisonCard.tsx:97 |
| `.since-from` | 1 | 9073, 9210, 9416, 9427 | c/ComparisonCard.tsx:184 |
| `.since-gap` | 1 | 9056 | c/ComparisonCard.tsx:81 |
| `.since-head` | 1 | 8994 | c/ComparisonCard.tsx:82 |
| `.since-hero` | 1 | 8974, 9029, 9054, 9055, 9061, 9064, 9068, 9286, 9353 and 8 more | c/ComparisonCard.tsx:287 |
| `.since-ledger` | 1 | 9081, 9085, 9089, 9273, 9279, 9292, 9297, 9302, 9323 and 11 more | c/ComparisonCard.tsx:216 |
| `.since-ledger-a` | 1 | 9313 | c/ComparisonCard.tsx:232 |
| `.since-ledger-arrow` | 1 | 9317 | c/ComparisonCard.tsx:235 |
| `.since-ledger-b` | 1 | 9323, 9326, 9396, 9479 | c/ComparisonCard.tsx:238 |
| `.since-ledger-label` | 1 | 9310, 9401, 9512 | c/ComparisonCard.tsx:227 |
| `.since-line` | 2 | 8948, 9448, 9491 | a/rep/page.tsx:5153,5226 |
| `.since-none` | 1 | 9285 | c/ComparisonCard.tsx:238 |
| `.since-path` | 1 | 9125 | c/ComparisonCard.tsx:149 |
| `.since-plot` | 1 | 9114, 9121, 9175, 9189, 9193 | c/ComparisonCard.tsx:146 |
| `.since-ring` | 1 | 9142 | c/ComparisonCard.tsx:151 |
| `.since-screen` | 2 | 8944, 9444 | a/rep/page.tsx:5117,5216 |
| `.since-stage` | 1 | 8951, 8971, 9023, 9029, 9054, 9055, 9061, 9064, 9068 and 16 more | c/ComparisonCard.tsx:280 |
| `.since-take` | 1 | 9367, 9373, 9405, 9460, 9498 | a/rep/page.tsx:5135 |
| `.since-to` | 1 | 9076, 9216, 9419, 9430 | c/ComparisonCard.tsx:186 |
| `.stage-ink` | 5 | 3699 | c/rep/TipStrip.tsx:292; c/rep/TopicCard.tsx:412,426; c/ui/EthosScore.tsx:113; a/boss/page.tsx:480 |
| `.stagger` | 3 | 1449, 1460, 1463, 1466, 1469, 1472, 1475, 1478, 1481 and 1 more | c/rep/TipStrip.tsx:57; c/LessonScreen.tsx:293; c/WordSheet.tsx:377 |
| `.star-land` | 3 | 1720, 1781, 1983, 2322 | c/RepResult.tsx:2045; c/StarGoals.tsx:64; c/Stars.tsx:56 |
| `.streak-count` | 1 | 8858 | c/StreakMoment.tsx:360 |
| `.streak-day` | 1 | 8901, 8910, 8913, 8920, 8924 | c/StreakMoment.tsx:406 |
| `.streak-flame` | 1 | 8839, 8849, 8854 | c/StreakMoment.tsx:334 |
| `.streak-flame-slot` | 1 | 8832 | c/StreakMoment.tsx:321 |
| `.streak-gap` | 4 | 8808, 8815, 8820, 8824, 8828 | c/StreakMoment.tsx:314,349,402,442 |
| `.streak-place` | 3 | 8879, 8885, 8889 | c/StreakMoment.tsx:369,380,387 |
| `.streak-stage` | 1 | 8804 | c/StreakMoment.tsx:313 |
| `.streak-week` | 1 | 8894 | c/StreakMoment.tsx:403 |
| `.take-play` | 1 | 9578 | c/rep/TakePanel.tsx:200 |
| `.take-play-mark` | 1 | 9583 | c/rep/TakePanel.tsx:206 |
| `.tap` | 4 | 778, 783 | a/rep/page.tsx:3371; a/say/test/page.tsx:561; c/say/SayCard.tsx:83,96 |
| `.tap-arrow-disc` | 1 | 799, 811, 816, 820, 823, 827 | c/ui/TapArrow.tsx:16 |
| `.text-link` | 58 | 876, 886, 893 | a/rep/page.tsx:3172,3176,3180,3184,3256+9; c/rep/CueWarmup.tsx:51; c/rep/ReminderAsk.tsx:338,527; c/rep/RoundCard.tsx:582; c/rep/ScoringStage.tsx:270,276; +17 files |
| `.text-stone-600` | 28 | 6866, 6869 | a/rep/page.tsx:3256,3443,3448,4727; c/RepResult.tsx:861,1362; c/rep/ReminderAsk.tsx:354,392,412,466; c/rep/RoundCard.tsx:582; c/rep/TakePanel.tsx:237; +10 files |
| `.text-title` | 20 | 494 | a/rep/page.tsx:5142; c/RepResult.tsx:1509,1986; c/rep/ReminderAsk.tsx:465; c/rep/TopicCard.tsx:439; c/StreakMoment.tsx:397; +9 files |
| `.tip-detail` | 1 | 3175 | c/rep/TipStrip.tsx:106 |
| `.tip-glyph` | 2 | 3160, 3165, 3172, 3772, 6856, 6862 | c/rep/TipStrip.tsx:86,283 |
| `.tip-tile` | 1 | 3144, 3150, 3172 | c/rep/TipStrip.tsx:75 |
| `.tone-ink` | 3 | 3466, 5291 | a/say/test/page.tsx:432; a/practice/[trait]/page.tsx:301; c/LessonScreen.tsx:231 |
| `.topic-card` | 3 | 3089, 3093, 3165, 3365 | c/rep/TakePanel.tsx:103; a/hostile/page.tsx:1277; c/tester/FeltCheck.tsx:99 |
| `.topic-demos` | 2 | 3098, 3124 | a/hostile/page.tsx:799,1077 |
| `.topic-eyebrow` | 3 | 3093 | c/rep/TakePanel.tsx:115; a/hostile/page.tsx:1285; c/tester/FeltCheck.tsx:106 |
| `.topic-rest` | 1 | 3352 | c/rep/TopicCard.tsx:439 |
| `.trait-dot` | 3 | 3754 | c/RepResult.tsx:2208; c/DimensionList.tsx:347; c/WordSheet.tsx:253 |
| `.transcript` | 1 | 7604 | c/InteractiveTranscript.tsx:97 |
| `.turn-fill` | 1 | 1665, 1673, 1692, 1800, 8102 | c/ui/EthosScore.tsx:96 |
| `.turn-notch` | 1 | 1681 | c/ui/EthosScore.tsx:101 |
| `.turn-track` | 1 | 1656 | c/ui/EthosScore.tsx:95 |
| `.tw` | 1 | 680, 7617, 7635, 7642, 7648, 7653, 7654, 7657, 7658 and 1 more | c/InteractiveTranscript.tsx:102 |
| `.tw-key` | 1 | 7666, 7674, 7680 | c/InteractiveTranscript.tsx:160 |
| `.vt-shared` | 4 | 7447 | c/rep/TopicCard.tsx:377,412,427,451 |
| `.wait-filler` | 1 | 3292 | c/rep/ScoringStage.tsx:312 |
| `.wait-value` | 1 | 3267 | c/rep/ScoringStage.tsx:358 |
| `.wait-words` | 1 | 3275, 3301 | c/rep/ScoringStage.tsx:302 |
| `.wait-words-in` | 1 | 3281 | c/rep/ScoringStage.tsx:306 |
| `.wait-words-text` | 1 | 3286 | c/rep/ScoringStage.tsx:308 |
| `.word-in-sentence` | 1 | 7720, 7728, 7732, 7738, 7745 | c/WordSheet.tsx:283 |
| `.word-row` | 2 | 7760 | c/WordSheet.tsx:352,381 |
| `.word-sheet` | 1 | 7688 | c/WordSheet.tsx:244 |
| `.word-sheet-list` | 1 | 7757 | c/WordSheet.tsx:348 |
| `.word-sheet-word` | 1 | 7694, 7703, 7710, 7716 | c/WordSheet.tsx:264 |
| `.you-word` | 1 | 4581 | c/say/parts.tsx:64 |

## Appendix B: every styled element in these files, with its exact class string

Pulled from the source with the TypeScript parser: line of the element's opening tag, tag, class expression, inline style, `data-` hooks. Comments inside class expressions are dropped.

#### app/rep/page.tsx (5250 lines, 125 styled elements)

```text
  487  <main>  px-5 pt-7
 2766  <button>  WAITING_TAP_CLASS   [data-take-tap]
 2773  <Link>  PRIMARY   [data-take-tap]
 2787  <button>  PRIMARY   [data-take-tap]
 2795  <main>  `relative isolate flex min-h-dvh flex-col px-5 pt-[env(safe-area-inset-top)] ${ phase === "outcome" ? "" : "pb-8 max-[359px]:pb-5" } ${ game ? "[@media(min-height:601px)_and_(max-height:700px)]:pb-5 [@media(max-height:600px)]:pb-3" : "" }`
 2821  <div>  `flex self-start ${ micHot ? "invisible pointer-events-none [@media(max-height:600px)]:h-0 [@media(max-height:600px)]:overflow-hidden" : "" }`
 2836  <BackLink>  
 2856  <div>   phase === "idle" ? "flex flex-1 flex-col justify-center pb-8 max-[359px]:pb-4 [@media(max-height:600px)]:pb-2 [@media(min-height:601px)_and_(max-height:700px)]:pb-4" : "" 
 2870  <div>   phase === "idle" ? `mt-4 flex ${ ready ? "max-h-[clamp(480px,calc(100svh-364px),580px)]" : "max-h-[clamp(300px,calc(100svh-544px),400px)]" } min-h-[168px] flex-1 flex-col max-[359px]:mt-2 max-[359px]:min-h-0 [@media(max-height:600px)]:min-h-0 ${game ? "[@media(max-height:700px)]:mt-2" : ""}` : "mt-4"    [data-best-room]
 2925  <div>  `mt-6 max-[359px]:mt-4 [@media(max-height:600px)]:mt-3 ${game ? "[@media(min-height:601px)_and_(max-height:700px)]:mt-4" : ""}`
 2928  <h2>  font-display text-lead font-bold [@media(max-height:600px)]:text-detail
 2934  <div>  best-slot   [data-open]
 2937  <BestPlaque>  mt-4 [@media(max-height:700px)]:mt-2
 2946  <TipLine>  mt-2
 2949  <div>  cue-slot   [data-open data-moving]
 2960  <div>  cue-slot   [data-open data-moving]
 2976  <TipStrip>  `mt-3 max-[359px]:mt-2 ${game ? "[@media(max-height:700px)]:mt-2" : ""}`
 2989  <LevelControl>  mt-3 [@media(min-height:601px)_and_(max-height:700px)]:mt-2 [@media(max-height:600px)]:mt-1
 3000  <div>  mt-2 flex flex-wrap items-center gap-1.5
 3002  <span>  rounded-full bg-surface px-2.5 py-1 text-caption font-bold text-ink
 3012  <div>  mt-3 flex flex-wrap items-center gap-1.5
 3014  <span>  rounded-full bg-surface px-2.5 py-1 text-caption font-bold text-ink
 3021  <span>  text-caption font-semibold text-stone-500
 3026  <p>  mt-2 text-caption text-stone-500
 3032  <div>  `flex flex-col items-center gap-6 [@media(max-height:700px)]:gap-3 ${ phase === "idle" ? "" : phase === "outcome" ? "flex-1" : "flex-1 justify-center" } ${ phase === "recording" ? "[@media(max-height:600px)]:gap-4" : "" } ${ phase === "idle" ? "[@media(max-height:600px)]:gap-2!" : "" }`
 3049  <div>  arrive w-full
 3050  <div>  flex items-baseline justify-between
 3051  <div>  font-display text-num-l tabular-nums figures-fixed
 3054  <div>  label-data
 3063  <div>  eyebrow mt-5
 3064  <TipStrip>  mt-3
 3066  <textarea>  mt-3 w-full rounded-control border border-edge bg-surface p-4 text-read transition-colors placeholder:text-stone-400 focus:border-terracotta-500
 3077  <p>  mt-2 text-caption text-stone-400
 3084  <div>  arrive flex w-full flex-col items-center gap-6 [@media(max-height:700px)]:gap-3
 3088  <div>  `font-display text-num-hero tabular-nums figures-fixed transition-colors ${ config.maxSeconds - seconds <= 10 ? "text-rust" : "" }`
 3093  <span>  inline-block
 3098  <span>  font-display text-body font-semibold tracking-normal text-stone-500
 3109  <div>  relative flex h-6 items-center
 3110  <span>  `text-center text-body leading-tight text-stone-500 transition-opacity dur-max ${ liveTip ? "opacity-100" : "opacity-0" }`
 3120  <div>  pointer-events-none absolute left-1/2 top-0 z-10 hidden w-max max-w-[calc(100vw-40px)] -translate-x-1/2 [@media(max-height:600px)]:block
 3130  <div>  `rec-wave w-full transition-opacity duration-(--duration-base) ease-(--ease-out) ${ cutIn ? "opacity-25" : "" }`   [data-family data-trait]
 3150  <div>  flex w-full flex-1 flex-col   [data-take-outcome]
 3166  <FooterShelf>  mt-4
 3169  <div>  mt-2 flex min-h-11 flex-wrap items-center justify-center gap-x-7   [data-take-links]
 3172  <button>  text-link
 3176  <button>  text-link   [data-take-delete]
 3180  <a>  text-link
 3184  <Link>  text-link
 3215  <div>  `${ captureMode === "voice_video" && phase === "recording" ? "block" : "hidden" }`
 3222  <div>  `relative overflow-hidden rounded-sheet transition-shadow ${ ring === "ok" ? "ring-2 ring-hairline" : `ring-4 ${RING_TONE}` }`
 3229  <video>  block w-[220px] -scale-x-100 bg-stage
 3239  <div>  pointer-events-none absolute inset-x-2 top-2 flex justify-center
 3249  <div>  absolute bottom-2 right-2 rounded-full bg-stage/80 px-2.5 py-1
 3250  <span>  label-data whitespace-nowrap !text-sage-mist
 3256  <div>  mt-2.5 h-[18px] text-center text-link text-stone-600
 3277  <div>  w-[clamp(120px,18vh,160px)] max-[359px]:w-[clamp(96px,14vh,160px)] [@media(max-height:600px)]:hidden
 3316  <p>  mt-3 max-w-[320px] text-center text-caption text-stone-500
 3330  <div>  relative
 3336  <svg>  rec-ring   [data-on]
 3342  <circle>  rec-ring-track
 3345  <circle>  rec-ring-window
 3357  <circle>  rec-ring-fill
 3371  <button>  `press font-display elev-3 relative h-24 w-24 rounded-full text-body font-bold transition-colors dur-base ${ phase === "recording" ? "bg-terracotta-600 text-cream" : "rec-wait tap" }`   [data-record]
 3408  <span>  arrive absolute inset-y-0 right-full mr-4 flex items-center
 3409  <button>  press min-h-11 whitespace-nowrap px-3 text-link text-stone-500
 3443  <p>  arrive relative -mt-2 [@media(max-height:600px)]:-mt-1 max-w-[300px] text-center text-caption font-semibold text-balance text-stone-600   [data-record-cue data-just-now]
 3448  <p>  `relative -mt-2 [@media(max-height:600px)]:-mt-1 max-w-[280px] text-center text-caption font-semibold text-balance ${ underRecordLine.cue.tone === "earned" ? "text-sage-700" : "text-stone-600" }`   [data-record-cue]
 3458  <AllowanceMeter>  arrive -mt-2 [@media(max-height:600px)]:-mt-1
 3462  <p>  max-w-[280px] text-center text-caption text-stone-400
 3464  <Link>  font-semibold text-stone-500
 3471  <button>  PRIMARY
 3484  <p>  sr-only
 3491  <p>  sr-only   [data-recorder-said]
 3566  <span>  `flex shrink-0 items-center gap-1.5 text-link text-sage-700 ${shown <= 0 ? "invisible" : timeline.beats.coins ? "chip-pop" : ""}`   [data-coins-shown]
 3592  <SegmentBar>  mt-2
 4592  <div>  flex flex-col items-center
 4593  <AllowanceMeter>  mt-1.5
 4602  <button>  text-link mt-1.5 text-plum-700   [data-capped-door]
 4613  <MatchCheck>  mt-4 [@media(max-height:599px)]:mt-2
 4623  <div>  mt-4
 4624  <p>  eyebrow
 4625  <TesterPaused>  mt-1
 4631  <p>  mt-4 text-center text-caption text-stone-500 [@media(max-height:599px)]:mt-2   [data-mic-lost]
 4666  <h2>  section-head
 4667  <div>  mt-3 space-y-3
 4682  <button>  press -ml-3 mt-1 -mb-3 flex min-h-11 w-fit items-center rounded-tap px-3 text-link text-stone-500   [data-games-log-door]
 4697  <div>  [&>*:first-child]:mt-0!
 4726  <p>  font-display text-detail
 4727  <p>  mt-1 text-body text-stone-600 text-pretty
 4728  <p>  mt-1 text-caption text-stone-500 text-pretty
 4745  <button>  ACTION_ARROW_CLASS
 4748  <span>  min-w-0 py-1 text-balance
 4825  <main>  flex min-h-dvh flex-col px-5 pt-[env(safe-area-inset-top)]
 4829  <h1>  sr-only   [data-results-head]
 4833  <div>  flex min-h-11 items-center justify-between gap-3
 4839  <span>  inline-flex min-h-11 min-w-0 items-center truncate font-display text-detail
 4843  <button>  screen-bar-back press -ml-3 inline-flex min-h-11 min-w-0 items-center   [data-results-back]
 4851  <span>  truncate
 4877  <div>  `flex flex-1 flex-col ${ leaving ? "animate-[fade-out_var(--duration-base)_var(--ease-out)_forwards]" : "" }`
 4886  <div>  arrive flex flex-1 flex-col justify-center gap-8 pb-8 pt-5
 4890  <FeltStage>  max-h-[40dvh] flex-1 [@media(max-height:639px)]:hidden
 4899  <div>  arrive-x flex flex-1 flex-col [:root[data-motion=reduce]_&]:[animation-duration:var(--duration-base)]!
 4935  <button>  press-row -mx-5 mt-3 flex min-h-[52px] shrink-0 items-center justify-between gap-3 border-t border-hairline px-5 text-left   [data-glance-door]
 4943  <span>  font-display text-detail font-semibold
 4948  <FooterShelf>  askingFelt ? "" : "pt-3
 4952  <div>  flex min-h-12 items-center justify-center
 4953  <button>  text-link press inline-flex min-h-11 items-center px-4
 4967  <div>  mt-1 flex justify-center
 4968  <button>  press min-h-11 rounded-tap px-3 text-link text-stone-500   [data-quiet-action data-ride]
 4982  <p>  -mt-1 min-h-[17px] text-center text-caption text-stone-500   [data-come-back data-repair-line]
 5019  <button>  press-row -mx-2 mt-2 flex min-h-11 w-[calc(100%+16px)] items-center justify-between gap-3 rounded-control px-2 text-link text-ink   [data-say-door]
 5117  <main>  since-screen flex min-h-dvh flex-col px-5
 5118  <div>  eyebrow
 5131  <p>  eyebrow since-eyebrow
 5135  <p>  since-take font-display font-extrabold tabular-nums
 5137  <span>  sr-only
 5142  <h1>  since-board font-display text-title text-balance
 5153  <p>  since-line text-body leading-relaxed text-stone-500
 5158  <Link>  PRIMARY
 5161  <button>  press mt-3 block min-h-11 w-full py-2 text-center text-link text-stone-500
 5216  <main>  since-screen flex min-h-dvh flex-col px-5
 5217  <div>  eyebrow
 5226  <p>  since-line text-body text-stone-500
 5228  <button>  PRIMARY
 5231  <button>  press mt-3 block min-h-11 w-full py-2 text-center text-link text-stone-500
```

#### components/RepResult.tsx (2216 lines, 160 styled elements)

```text
  731  <p>  invisible text-balance
  733  <Says>  text-balance
  735  <p>  text-balance
  750  <div>  `${className} ${waiting ? "invisible" : timed ? "arrive" : ""}`   style={timed && !waiting ? ({ animationDelay: `${bubbleAt}ms` } as CSSProperties) : undefined}
  754  <SpeechBubble>  text-center
  761  <div>  max-h-8 flex-1
  829  <h2>  section-head
  831  <span>  section-head-count
  833  <div>  mt-3 flex flex-wrap gap-1.5
  835  <span>  rounded-full bg-stone-100 px-2.5 py-1 text-caption text-ink
  836  <span>  tabular-nums text-stone-500
  852  <h2>  section-head
  853  <p>  mt-1 text-caption text-stone-400
  859  <div>  mt-3
  860  <h3>  detail-head
  861  <p>  mt-1 text-body text-stone-600 text-pretty   [data-coach-strength]
  867  <div>  coach.strength ? "mt-4" : "mt-3
  868  <h3>  detail-head
  873  <div>  mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-body
  874  <span>  text-stone-500 line-through
  878  <span>  flex min-w-0 items-center gap-x-3
  879  <svg>  shrink-0 text-stone-400
  893  <span>  font-semibold
  899  <p>  mt-1.5 text-caption text-stone-500
  909  <p>  text-body text-stone-500
  921  <h2>  section-head
  922  <p>  mt-1 text-caption text-stone-500
  923  <p>  font-display mt-3 text-row   [data-take-length data-take-ledger]
  931  <h2>  section-head
  936  <p>  mt-1 text-caption text-stone-500   [data-take-length]
  943  <p>  mt-1 text-caption text-stone-500   [data-no-index]
  947  <div>  mt-3
  967  <h2>  section-head
  970  <span>  section-head-count
  993  <div>  i === 0 ? "" : "mt-7   [data-sheet-section]
 1011  <div>  `flex flex-col items-center text-center ${ spreads ? (round ? "mt-4 [@media(max-height:600px)]:mt-3" : "mt-6 [@media(max-height:600px)]:mt-4") : "" }`
 1016  <div>  mb-4 w-full [@media(max-height:600px)]:mb-3
 1019  <span>  `[&>span]:gap-3! ${waiting ? "invisible" : ""}`
 1029  <EthosScore>  `${round ? "mt-3" : "mt-6"} justify-center ${counting ? "" : "invisible"}`
 1036  <Delta>  `mt-2 ${counting ? "" : "invisible"}`
 1048  <span>  `[&>span]:gap-3! ${waiting ? "invisible" : ""}`
 1058  <div>  mt-6 flex items-baseline justify-center gap-1.5
 1059  <span>  font-display text-num-xl tabular-nums
 1062  <span>  text-body font-normal text-stone-500
 1066  <p>  mt-2 font-display text-body font-bold text-stone-500
 1078  <p>  eyebrow mt-5
 1079  <div>  mt-1 flex items-center gap-3
 1081  <span>  ml-auto
 1085  <Delta>  mt-1
 1089  <p>  mt-2 text-caption text-balance text-stone-500   [data-rules-note]
 1097  <div>  mt-5 flex items-baseline gap-3.5
 1098  <span>  font-display text-num-hero tabular-nums
 1102  <div>  text-body font-semibold
 1105  <div>  text-caption text-stone-500
 1109  <span>  ml-auto self-center
 1130  <div>  flex w-full flex-1 flex-col items-center
 1141  <div>  `relative ${round ? "mt-3" : "mt-5"} w-full [@media(max-height:600px)]:mt-3 ${ lineInRoom ? "min-h-[300px] flex-1" : spreads ? `min-h-[140px] flex-1 ${round ? "[@media(max-height:600px)]:min-h-[84px]" : "[@media(max-height:600px)]:min-h-0"}` : "h-[240px]" }`   [data-coach-room data-line-in-room]
 1152  <div>  absolute inset-0 [container-type:size]
 1156  <div>  `absolute bottom-5 left-1/2 -translate-x-1/2 [container-type:size] ${ lineInRoom ? "size-[clamp(88px,calc(100cqh_-_110px),270px)]" : "size-[clamp(88px,calc(100cqh_-_40px),200px)] [@media(max-height:600px)]:bottom-2 [@media(max-height:600px)]:size-[clamp(64px,calc(100cqh_-_12px),200px)]" }`
 1167  <DemosArt>  fade-in
 1188  <span>  earned-burst
 1204  <p>  `mt-2 text-center text-caption text-stone-400 ${waiting ? "invisible" : timed ? "arrive" : ""}`   style={timed && !waiting ? ({ animationDelay: `${bubbleAt}ms` } as CSSProperties) : undefined}
 1225  <div>  mt-7 flex w-full items-start gap-3 text-left
 1226  <div>  relative shrink-0
 1228  <DemosArt>  fade-in
 1246  <span>  earned-burst
 1253  <div>  `min-w-0 flex-1 ${timed ? "arrive" : ""}`   style={timed ? ({ animationDelay: `${bubbleAt}ms` } as CSSProperties) : undefined}
 1271  <p>  text-balance
 1272  <p>  parts.read ? "mt-2.5 border-t border-hairline pt-2.5" : undefined
 1273  <span>  eyebrow block
 1274  <span>  mt-0.5 block font-semibold text-balance
 1280  <p>  mt-2 pl-1 text-caption text-stone-400
 1291  <div>  mt-7 w-full text-left
 1299  <section>  mt-7
 1306  <h2>  section-head
 1315  <p>  mt-1 text-caption text-stone-500   [data-no-index]
 1320  <div>  mt-3
 1339  <section>  mt-7
 1340  <h2>  section-head
 1342  <span>  section-head-count
 1344  <div>  mt-3 flex flex-wrap gap-1.5
 1346  <span>  rounded-full bg-stone-100 px-2.5 py-1 text-caption text-ink
 1351  <span>  tabular-nums text-stone-500
 1362  <p>  mt-7 text-body text-stone-600 text-pretty   [data-coach-strength]
 1363  <span>  font-semibold text-ink
 1368  <section>  mt-7
 1369  <h2>  section-head
 1370  <div>  mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-body
 1371  <span>  text-stone-500 line-through
 1376  <span>  flex min-w-0 items-center gap-x-3
 1377  <svg>  shrink-0 text-stone-400
 1391  <span>  font-semibold
 1398  <p>  mt-1.5 text-caption text-stone-500
 1406  <div>  mt-7
 1412  <section>  mt-7
 1413  <h2>  section-head
 1416  <span>  section-head-count
 1474  <p>  `${size} tabular-nums ${tone} ${className}`
 1480  <p>  `${size} text-sage-700 ${className}`
 1483  <p>  `${size} text-stone-500 ${className}`
 1503  <div>  centred ? "flex flex-col items-center" : "mt-5   [data-unscored]
 1505  <span>  [&>span]:gap-3!
 1509  <h2>  `font-display text-title ${centred ? "mt-5" : ""}`
 1510  <p>  mt-2 text-body text-stone-500 text-pretty
 1512  <p>  font-display mt-3 text-row   [data-take-ledger]
 1584  <span>  whitespace-nowrap
 1717  <span>  font-semibold tabular-nums   [data-glance-chip]
 1742  <span>  font-semibold text-sage-700   [data-glance-held]
 1761  <span>  whitespace-nowrap
 1773  <p>  text-balance   [data-glance-line]
 1775  <span>  sr-only
 1779  <p>  mt-0.5 text-balance text-detail leading-[24px] font-normal text-stone-500   [data-glance-cue]
 1799  <span>  earned-burst   [data-pieces]
 1813  <div>  fit ? "h-full w-full" : "inline-block   style={{ transformOrigin: "50% 100%" }}   [data-demos-react]
 1821  <DemosArt>  fade-in
 1841  <div>  `w-full ${waiting ? "invisible" : ""}`
 1938  <div>  flex w-full flex-1 flex-col   [data-glance]
 1939  <p>  sr-only   [data-glance-said]
 1945  <div>  max-h-6 flex-1 basis-0
 1946  <div>  `mt-5 flex flex-col items-center text-center [@media(max-height:700px)]:mt-3 ${huge ? "card-thump" : ""}`   [data-glance-score]
 1953  <EthosScore>  `mt-4 justify-center [@media(max-height:700px)]:mt-2 ${counting ? "" : "invisible"}`
 1968  <Delta>  `mt-1 ${deltaClass}`
 1986  <h2>  font-display mt-3 text-title
 1991  <p>  mt-1 text-body font-semibold text-balance text-stone-500   [data-streak-line]
 1999  <div>  mt-4 flex items-baseline justify-center gap-1.5 [@media(max-height:700px)]:mt-2
 2000  <span>  font-display text-num-xl tabular-nums
 2001  <span>  text-body font-normal text-stone-500
 2003  <div>  mt-1
 2010  <p>  `mt-1 flex items-center gap-1.5 text-body font-semibold text-sage-700 ${comebackClass}`   [data-comeback]
 2018  <p>  `mt-1 text-body font-semibold text-balance ${view.earned.tone === "earned" ? "text-sage-700" : "text-ink"} ${earnedClass}`   [data-earned]
 2028  <span>  view.earned.delta > 0 ? "text-sage-700" : "text-rust
 2044  <div>  `mt-3 flex max-w-full justify-center [@media(max-height:700px)]:mt-2 ${counting ? "" : "invisible"}`
 2045  <span>  star-land max-w-full   style={{ "--land-after": `${landed}ms` } as CSSProperties}
 2046  <span>  proof-token
 2047  <button>  proof-door   [data-say-token-door]
 2057  <span>  proof-check
 2062  <span>  flex min-w-0 flex-col
 2063  <span>  proof-better
 2065  <span>  `proof-said ${view.proof.struck === "wide" ? "[@media(max-width:374px)]:hidden" : ""}`   [data-proof-said]
 2075  <span>  proof-play
 2079  <span>  font-semibold tabular-nums   [data-say-chip]
 2092  <p>  `mt-1.5 max-w-[300px] text-caption text-balance text-stone-500 ${counting ? "" : "invisible"}`   [data-rules-note]
 2103  <div>  `mt-3 flex flex-1 flex-col justify-center text-left font-body text-detail leading-[24px] font-normal text-ink ${arrival}`
 2106  <div>  text-center
 2116  <div>  min-h-3 max-h-14 flex-1 basis-0   [data-glance-band]
 2117  <div>  flex w-full shrink-0 flex-col
 2118  <div>  flex w-full items-start gap-3 text-left
 2119  <div>  relative shrink-0
 2123  <div>  `min-w-0 flex-1 ${arrival}`
 2129  <div>  max-h-12 flex-1 basis-0   [data-glance-band]
 2135  <div>  min-h-4 max-h-14 flex-1 basis-0 [@media(max-height:700px)]:min-h-3   [data-glance-band]
 2140  <div>  `shrink-0 ${arrival}`   [data-coach-room]
 2141  <SpeechBubble>  text-center
 2157  <div>  `relative mt-3 min-h-[88px] basis-0 [@media(max-height:700px)]:min-h-16 ${scorable ? "max-h-[240px]" : "max-h-[290px]"} ${ moment ? "grow-[4]" : "grow" }`
 2162  <div>  absolute inset-0 [container-type:size]
 2163  <div>  `absolute bottom-0 left-1/2 -translate-x-1/2 [container-type:size] ${ scorable ? "size-[min(100cqh,240px)]" : "size-[min(100cqh,290px)]" }`
 2175  <div>  max-h-12 flex-1 basis-0   [data-glance-band]
 2201  <span>  whitespace-nowrap
 2202  <span>  `mr-1.5 inline-flex align-[0.08em]${at !== undefined ? " dot-pop" : ""}`   style={at !== undefined ? ({ "--pop-at": `${at}ms` } as CSSProperties) : undefined}   [data-trait]
 2208  <span>  toned ? "trait-dot" : "size-2 shrink-0 rounded-[2px] bg-stone-200
```

#### components/rep/BestPlaque.tsx (45 lines, 9 styled elements)

```text
   24  <p>  `best-plaque ${className}`
   25  <span>  sr-only
   26  <span>  best-plaque-mark
   29  <span>  min-w-0 flex-1
   30  <span>  best-plaque-head
   31  <span>  best-plaque-line
   34  <span>  best-plaque-short
   35  <span>  best-plaque-value
   39  <span>  best-plaque-note
```

#### components/rep/ClosingNote.tsx (50 lines, 7 styled elements)

```text
   22  <div>  `closing-note ${className}`   [data-look data-trait data-ink]
   28  <span>  closing-note-mark
   29  <p>  closing-note-line
   33  <span>  closing-note-value
   37  <span>  closing-note-value
   40  <p>  closing-note-detail text-body text-stone-500
   42  <span>  block
```

#### components/rep/CueWarmup.tsx (78 lines, 9 styled elements)

```text
   36  <span>  whitespace-nowrap
   48  <section>  className   [data-warmup]
   49  <div>  flex items-center justify-between gap-3
   50  <p>  eyebrow min-w-0
   51  <button>  text-link -my-3 shrink-0 py-3
   55  <h2>  detail-head mt-0.5 text-balance
   56  <p>  mt-1.5 text-body leading-snug text-balance text-ink   [data-warmup-line]
   60  <p>  mt-1 text-caption text-stone-500 [@media(max-height:600px)]:hidden
   73  <span>  pause-mark   [data-trait]
```

#### components/rep/CutInPill.tsx (59 lines, 3 styled elements)

```text
   40  <div>  `flex w-max max-w-full items-start gap-3 ${className}`   style={{ transformOrigin: "0 50%" }}
   47  <Image>  demos mt-2.5 w-9 shrink-0
   54  <SpeechBubble>  min-w-0 text-balance
```

#### components/rep/DemosHears.tsx (213 lines, 7 styled elements)

```text
  166  <div>  relative   style={{ width: fluid ? "100%" : size }}
  170  <div>  pointer-events-none absolute bottom-[calc(100%-2px)] left-1/2 z-10 -translate-x-1/2
  174  <div>  w-max max-w-[min(280px,calc(100vw-40px))]   style={{ transformOrigin: "50% 100%" }}
  179  <SpeechBubble>  text-balance text-center
  185  <div>  demos-hears relative   style={{ width: "100%", transformOrigin: "50% 100%" }}
  191  <Image>  `demos block h-auto w-full transition-opacity dur-fast ease-out ${on ? "opacity-0" : "opacity-100"}`
  202  <Image>  `demos absolute inset-0 block h-auto w-full transition-opacity dur-fast ease-out ${on ? "opacity-100" : "opacity-0"}`
```

#### components/rep/LevelControl.tsx (55 lines, 4 styled elements)

```text
   36  <div>  `flex min-h-11 flex-wrap items-center gap-2 ${className}`
   44  <span>  whitespace-nowrap px-3
   48  <span>  rounded-full bg-surface px-2.5 py-1 text-caption font-bold text-ink
   52  <span>  text-caption font-semibold text-stone-500
```

#### components/rep/MomentChip.tsx (57 lines, 3 styled elements)

```text
   35  <button>  moment-chip align-baseline   [data-pause-moment data-glance-chip data-say-chip]
   45  <span>  moment-pill   [data-playing]
   46  <svg>  shrink-0 text-terracotta-500
```

#### components/rep/ReminderAsk.tsx (540 lines, 35 styled elements)

```text
  245  <Overlay>  w-full max-w-[430px]
  286  <label>  `press relative flex items-center justify-center text-stone-500 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-ink ${className}`
  287  <span>  sr-only
  289  <select>  `absolute ${reach} cursor-pointer appearance-none opacity-0`   [data-reminder-hour]
  305  <div>  mt-1.5 flex flex-col items-center font-display [@media(max-height:599px)]:mt-0 [@media(min-height:600px)_and_(max-height:700px)]:mt-1   [data-reminder-ask]
  308  <p>  font-body text-detail leading-[24px] font-normal text-stone-500 [@media(max-height:700px)]:hidden
  309  <div>  `mt-2 flex flex-wrap items-center justify-center gap-x-1 gap-y-1 [@media(max-height:700px)]:mt-0 ${ compact ? "[@media(max-height:700px)]:hidden" : "" }`
  316  <div>  `flex items-stretch overflow-hidden rounded-tap border border-edge bg-surface ${ status === "saving" ? "opacity-60" : "" }`
  321  <button>  press min-h-11 whitespace-nowrap pl-4 pr-2 text-row   [data-reminder-remind]
  338  <button>  press min-h-11 whitespace-nowrap rounded-tap px-2 text-link text-stone-500
  352  <p>  `hidden flex-wrap items-center justify-start gap-x-3 self-stretch [@media(max-height:599px)]:justify-center font-body text-detail leading-[24px] text-stone-500 [@media(max-height:599px)]:leading-[20px] [@media(max-height:700px)]:flex ${status === "saving" ? "opacity-60" : ""}`
  353  <span>  inline-flex items-center gap-0.5 whitespace-nowrap
  354  <button>  relative font-semibold text-stone-600 underline underline-offset-2 after:absolute after:-inset-x-1 after:-inset-y-[10px] after:content-['']
  366  <button>  relative whitespace-nowrap font-normal text-stone-500 after:absolute after:-inset-x-2 after:-inset-y-[10px] after:content-['']
  381  <p>  mt-0.5 [@media(max-height:700px)]:mt-0 text-detail leading-[24px] font-normal text-stone-500   [data-reminder-ask]
  390  <p>  mt-0.5 [@media(max-height:700px)]:mt-0 text-detail leading-[24px] font-normal text-stone-500   [data-reminder-ask]
  392  <button>  relative font-semibold text-stone-600 underline underline-offset-2 after:absolute after:-inset-x-2 after:-inset-y-[10px] after:content-['']
  404  <p>  mt-0.5 [@media(max-height:700px)]:mt-0 text-detail leading-[24px] font-normal text-pretty text-stone-500   [data-reminder-ask]
  411  <p>  mt-0.5 [@media(max-height:700px)]:mt-0 text-detail leading-[24px] font-normal text-pretty text-stone-500   [data-reminder-ask]
  412  <span>  font-semibold text-stone-600
  457  <div>  elev-3 w-full max-w-[430px] rounded-t-sheet bg-raised px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2   [data-reminder-moment]
  461  <div>  mx-auto h-1 w-10 rounded-full bg-stone-300
  462  <div>  mt-3 flex justify-center
  465  <h2>  font-display mt-4 text-center text-title font-extrabold text-balance
  466  <p>  mx-auto mt-1.5 max-w-[30ch] text-center text-read text-balance text-stone-600
  472  <label>  `press relative mt-5 flex min-h-14 items-center justify-center gap-1.5 rounded-control border border-edge bg-surface font-display text-detail font-bold focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-ink ${ saving || status === "saved" ? "opacity-60" : "" }`
  477  <span>  sr-only
  479  <span>  text-stone-500
  482  <select>  absolute inset-0 cursor-pointer appearance-none opacity-0   [data-reminder-hour]
  498  <p>  mt-3 text-center text-detail text-stone-500
  502  <div>  mt-4
  504  <p>  flex min-h-12 items-center justify-center gap-2 font-display text-detail font-bold
  509  <button>  `${ACTION_CLASS} relative`
  514  <button>  `${ACTION_CLASS} relative ${saving ? "opacity-60" : ""}`   [data-reminder-remind]
  527  <button>  `press mt-1 min-h-11 w-full text-link font-semibold text-stone-500 ${ status === "saved" || denied ? "invisible" : "" }`
```

#### components/rep/RoundCard.tsx (593 lines, 43 styled elements)

```text
  116  <span>  `font-display text-num-l leading-none tabular-nums transition-colors duration-(--duration-base) ${ sage ? "text-sage-700" : "text-ink" }`
  129  <span>  `text-body text-stone-500 ${fade} ${late}`
  132  <p>  `${reveal.number ? "text-caption" : "text-body"} text-pretty text-stone-500 ${fade} ${ reveal.number ? late : "" }`
  146  <p>  `shrink-0 text-right font-display text-row font-bold text-sage-700 ${fade} ${late}`
  151  <p>  `max-w-[170px] shrink-0 text-right text-caption text-balance text-stone-500 ${fade} ${late}`
  157  <div>  flex items-end justify-between gap-3
  159  <div>  flex min-w-0 flex-wrap items-baseline gap-x-2
  164  <div>  min-w-0
  169  <div>  mt-1 flex items-start justify-between gap-3
  170  <div>  min-w-0
  188  <section>  card w-full p-4 text-left
  190  <div>  flex items-center gap-4
  200  <div>  min-w-0 flex-1
  201  <div>  eyebrow
  202  <div>  mt-1 flex flex-wrap items-baseline gap-x-2
  206  <div>  mt-1
  208  <p>  `mt-1.5 text-caption ${fade} ${late}`
  209  <span>  font-display text-row font-bold text-sage-700
  210  <span>  ml-2 text-stone-500
  217  <div>  flex min-h-5 items-center justify-between gap-3
  218  <div>  eyebrow
  240  <div>  mt-2
  304  <span>  inline-flex origin-bottom
  353  <div>  relative mt-2 h-9 overflow-hidden
  354  <div>  absolute inset-0
  358  <span>  `absolute w-[2px] ${SPEECH_MARK}`   style={{ left: pct(k.t), height: k.h, top: 25 - k.h / 2 }}
  367  <span>  `absolute h-3 min-w-[8px] ${f.verdict === "held" ? LANDED_MARK : SEARCHING_MARK} ${ still || stage === 0 ? "" : "fill" }`   style={{ left: pct(f.gapFrom as number), width: `calc(${pct(f.gap as number)} + 1px)`, top: 19, animationDelay: still ? undefined : `${Math.round(((f.gapFrom as number) / d) * SWEEP_MS)}
  382  <span>  absolute inset-y-0 flex -translate-x-1/2 flex-col items-center text-ink   style={{ left: pct(f.at as number) }}
  391  <span>  mt-0.5 w-[2px] flex-1 bg-ink
  448  <div>  relative size-[88px] shrink-0
  449  <svg>  -rotate-90
  455  <circle>  stroke-sand
  459  <circle>  stroke-sage-600
  471  <circle>  stroke-ink
  483  <span>  absolute inset-0 flex items-center justify-center text-ink
  511  <div>  mt-2.5
  512  <div>  relative h-6 overflow-hidden
  513  <div>  absolute inset-0
  514  <span>  absolute inset-x-0 top-2 h-2 bg-sand
  515  <span>  absolute top-2 right-0 h-2 bg-[var(--pop-sky)]   style={{ left: pct(lo) }}
  521  <span>  `absolute inset-y-0 w-[3px] -translate-x-1/2 ${win ? "bg-sage-600" : "bg-ink"}`   style={{ left: pct(last) }}
  528  <span>  absolute inset-y-0 w-[2px] -translate-x-1/2 bg-stone-400   style={{ left: pct(followUp.at as number) }}
  582  <button>  press -my-2.5 -mr-2 inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-tap px-2 text-link text-stone-600
```

#### components/rep/ScoringStage.tsx (384 lines, 29 styled elements)

```text
  155  <p>  arrive mt-1 text-body text-balance max-[359px]:hidden [@media(max-height:600px)]:hidden
  165  <div>  arrive flex w-full flex-1 flex-col items-center   [data-scoring-wait data-take-at-rest]
  183  <div>  w-full
  187  <div>  arrive flex w-full flex-col   style={{ animationDelay: "var(--duration-base)" }}
  197  <div>  mt-5 flex w-full shrink-0 flex-col items-center
  201  <ol>  w-full
  236  <span>  figures-fixed
  254  <span>  figures-fixed
  265  <div>  arrive flex max-w-[320px] flex-col items-center text-center   [data-in-transit]
  266  <p>  text-body font-semibold text-balance
  267  <p>  mt-0.5 text-body text-balance text-stone-500
  268  <div>  mt-3 flex items-center gap-6
  270  <button>  text-link text-terracotta-700   [data-send-now]
  276  <Link>  `text-link ${transit.kind === "failed" ? "" : "text-terracotta-700"}`
  302  <div>  wait-words relative mt-5 w-full flex-1 transition-opacity duration-(--duration-base) ease-(--ease-out)   style={held && !early ? { opacity: 0.45 } : undefined}
  306  <div>  wait-words-in absolute inset-0
  308  <p>  wait-words-text arrive
  309  <span>  sr-only
  312  <span>  wait-filler   [data-trait]
  327  <div>  flex flex-col gap-[0.75em] pt-[0.375em]
  329  <Skeleton>  `h-[0.75em] shrink-0 ${w}`
  346  <li>  scoring-step flex min-h-[30px] items-center gap-3 text-body   [data-state]
  347  <span>  wait-mark flex h-4 w-4 shrink-0 items-center justify-center
  351  <span>  h-[2px] w-2 rounded-full bg-current
  353  <span>  scoring-dot h-2 w-2 rounded-full
  356  <span>  min-w-0 flex-1
  358  <span>  wait-value arrive font-display font-semibold tabular-nums
  374  <p>  `mt-1 text-body font-semibold ${m ? "text-wrap" : "text-balance"}`
  377  <span>  whitespace-nowrap
```

#### components/rep/TakeAtRest.tsx (42 lines, 1 styled elements)

```text
   37  <div>  arrive flex w-full flex-1 flex-col   [data-take-at-rest]
```

#### components/rep/TakePanel.tsx (240 lines, 18 styled elements)

```text
  103  <section>  `topic-card scoring-panel relative flex w-full flex-col overflow-hidden rounded-sheet px-5 pt-5 ${ rest ? "min-h-[176px] flex-1 pb-4" : "shrink-0" }`   [data-take-panel]
  113  <div>  relative flex items-end justify-between
  114  <div>  rest ? "" : "pb-5
  115  <div>  label-data topic-eyebrow
  116  <div>  font-display mt-1.5 text-num-hero tabular-nums figures-fixed text-ink
  121  <div>  `-mr-1 w-[150px] shrink-0 transition-opacity duration-(--duration-base) ease-(--ease-out) ${ rest ? "pointer-events-none absolute top-0 right-0 opacity-0" : "relative" }`
  127  <span>  scoring-spot
  128  <span>  rep-ground
  129  <DemosFigure>  demos scoring-demos relative block h-auto w-full
  143  <div>  rest ? "relative -mx-1 mt-3 min-h-10 flex-1" : `-mx-1 -mt-1 ${ticks.length ? "pb-6" : "pb-4"}`
  144  <div>  rest ? "absolute inset-0 flex items-center" : "relative mx-auto w-full max-w-[300px]
  147  <span>  absolute inset-y-0 w-[2px] -translate-x-1/2 bg-ink   style={{ left: `${(t / seconds) * 100}%` }}
  153  <span>  absolute top-full left-1/2 mt-1 inline-flex -translate-x-1/2 text-ink
  200  <button>  take-play press arrive mt-3 inline-flex min-h-11 items-center gap-2 self-start rounded-tap px-4 text-link
  206  <span>  take-play-mark flex
  233  <div>  arrive mt-5 shrink-0   style={{ animationDelay: "var(--duration-fast)" }}   [data-take-ledger]
  234  <h2>  detail-head text-balance outline-none
  237  <p>  mt-1 text-body text-stone-600 text-pretty
```

#### components/rep/TipStrip.tsx (345 lines, 19 styled elements)

```text
   55  <div>  className
   56  <div>  label-data
   57  <div>  `grid ${cols} ${tight ? "gap-2" : "gap-3"} ${label ? "mt-3" : ""} ${ladder ? "stagger" : ""}`   style={ladder ? ({ "--stagger-lead": "260ms" } as React.CSSProperties) : undefined}
   75  <button>  `tip-tile press flex flex-col items-start rounded-card border text-left ${tight ? "px-2.5 py-4 max-[359px]:py-3 [@media(max-height:600px)]:py-2" : "p-4"}`   [data-on]
   85  <span>  flex w-full items-center justify-between
   86  <span>  tip-glyph
   89  <span>  disclosure-mark -mr-1 text-stone-400   [data-open]
   93  <span>  `mt-3 font-semibold leading-[21px] text-ink text-balance ${tight ? "text-row [@media(max-height:600px)]:mt-2" : "text-body"}`
  106  <p>  reveal tip-detail mt-3 rounded-card px-4 py-3 text-row font-normal leading-snug
  234  <span>  whitespace-nowrap
  272  <div>  className
  273  <button>  `press -mx-1 flex min-h-11 w-[calc(100%+0.5rem)] items-center rounded-control px-1 text-left ${ compact ? "gap-2" : "gap-3" }`
  283  <span>  tip-glyph
  292  <span>  stage-ink font-display min-w-0 text-link font-bold leading-tight text-balance
  295  <span>  disclosure-mark ml-1.5 inline-flex align-[-2px]   [data-open]
  302  <span>  font-display min-w-0 flex-1 text-body font-bold leading-tight
  305  <span>  disclosure-mark text-stone-400   [data-open]
  314  <p>  `reveal mt-1.5 text-row font-normal leading-snug text-stone-600 ${ compact ? "pl-[26px]" : "pl-8" }`
  338  <span>  whitespace-nowrap
```

#### components/rep/TopicCard.tsx (461 lines, 7 styled elements)

```text
  377  <section>  `family-fill vt-shared flex flex-col p-5 ${ compact ? "" : "min-h-[168px] flex-1 justify-between pb-6 max-[359px]:min-h-0 [@media(max-height:600px)]:min-h-0 [@media(max-height:600px)]:pt-4 [@media(max-height:600px)]:pb-4" }`   style={{ viewTransitionName: "practice-card" }}   [data-family data-object]
  405  <span>  pointer-events-none absolute right-4 top-4 size-[112px] max-[359px]:size-[96px]   style={boxPx !== null ? { width: boxPx, height: boxPx } : undefined}
  412  <LessonGlyph>  topic-art vt-shared absolute inset-0 size-full origin-top-right select-none text-[var(--stage-ink)] opacity-0 transition-opacity dur-max ease-out data-[loaded]:opacity-100   style={{ viewTransitionName: "practice-object" }}   [data-loaded]
  426  <div>  eyebrow relative text-[var(--stage-ink)]
  427  <span>  vt-shared inline-block   style={compact ? undefined : { viewTransitionName: "practice-eyebrow" }}
  439  <h1>  `relative font-display text-balance ${ compact ? "mt-1.5 text-lead font-bold leading-snug" : display ? "home-display mt-2" : "topic-rest mt-2 text-title font-extrabold leading-[1.18]" }`   [data-long data-longer]
  451  <span>  vt-shared block   style={compact ? undefined : { viewTransitionName: "practice-topic" }}
```

#### components/rep/WholeRecording.tsx (114 lines, 10 styled elements)

```text
   54  <Overlay>  w-full max-w-[430px]
   76  <div>  flex min-h-11 items-center justify-between gap-3
   77  <h2>  detail-head min-w-0 outline-none
   80  <button>  press font-display -mr-3 min-h-11 min-w-11 shrink-0 rounded-control px-3 text-detail font-semibold text-ink   [data-look]
   91  <div>  elev-3 flex max-h-[calc(100dvh-max(12px,env(safe-area-inset-top)))] w-full max-w-[430px] flex-col overflow-hidden rounded-t-sheet border border-b-0 border-transparent bg-ground text-ink dark:border-card-edge dark:bg-surface   [data-whole-recording]
   95  <div>  `shrink-0 border-b px-5 pt-2 transition-colors duration-(--duration-base) ${ under ? "border-hairline" : "border-transparent" }`   [data-sheet-head]
  101  <div>  mx-auto h-1 w-10 rounded-full bg-stone-300
  102  <div>  mt-1
  104  <div>  min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-5 pt-3 pb-8   [data-sheet-scroll]
  111  <div>  shrink-0 border-t border-hairline px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]
```

#### components/StarGoals.tsx (90 lines, 7 styled elements)

```text
   46  <ul>  mx-auto flex w-full max-w-[18rem] justify-center   [data-star-goals]
   55  <li>  flex min-w-0 flex-1 flex-col items-center
   58  <span>  relative inline-flex   style={middle ? { marginTop: 4 } : undefined}
   60  <span>  inline-flex text-stone-400
   64  <span>  `inline-flex ${earned ? "earned-lit" : "text-stone-400"} ${landing ? "star-land absolute inset-0" : ""}`   style={timing}
   74  <span>  `${middle ? "mt-0.5" : "mt-1.5"} whitespace-nowrap text-caption font-semibold ${ earned ? "text-sage-700" : isCloseGoal(goal) ? "text-ink" : "text-stone-500" } ${landing ? "goal-land" : ""}`   style={timing}   [data-star-goal]
   82  <span>  sr-only
```

#### components/Stars.tsx (75 lines, 2 styled elements)

```text
   45  <span>  inline-flex shrink-0 items-start align-middle   style={{ gap: Math.max(2, Math.round(size / 5)) }}
   56  <span>  `inline-flex ${earned ? "earned-lit" : "text-stone-400"} ${ landing ? "star-land" : "" }`   style={{ ...(arch && i === middle ? { marginTop: 4 } : null), ...(landing ? ({ "--i": i - 1, "--land-after": `${landAfterMs}ms` } as React.CSSProperties) : null), }}
```

#### components/StreakMoment.tsx (460 lines, 27 styled elements)

```text
  291  <main>  flex min-h-dvh flex-col bg-ground px-5 pt-[env(safe-area-inset-top)]   [data-streak-moment data-from data-to data-tier data-light-at data-roll-at data-roll-ms data-line-at data-steps data-bursts data-chip-at data-end-ms]
  313  <div>  streak-stage flex flex-1 flex-col items-center text-center   [data-arrive]
  314  <span>  streak-gap   [data-gap]
  321  <div>  streak-flame-slot
  324  <span>  pointer-events-none absolute left-1/2 top-1/2 h-0 w-0   [data-burst]
  326  <i>  absolute   style={{ left: -3, top: -3, width: 6, height: 6, borderRadius: 1, background: p.colour, opacity: 0 }}
  334  <div>  streak-flame   style={{ transformOrigin: "50% 55%", transform: calm ? `scale(${time.hold})` : undefined }}   [data-flame-steps]
  349  <span>  streak-gap   [data-gap]
  354  <h1>  flex flex-col items-center outline-none
  355  <span>  sr-only   [data-streak-line]
  360  <span>  streak-count text-num-xl   style={{ "--places": places.length } as CSSProperties}
  365  <span>  inline-flex   [data-count]
  369  <span>  streak-place
  377  <span>  inline-flex   [data-count]
  380  <span>  streak-place   [data-arriving]
  387  <span>  streak-place
  397  <span>  font-display mt-1 text-title   [data-line]
  402  <span>  streak-gap   [data-gap]
  403  <div>  streak-week
  405  <span>  flex flex-col items-center gap-1.5
  406  <span>  streak-day w-full   [data-day]
  412  <span>  grid place-items-center   [data-mark]
  418  <span>  `font-display text-suffix ${d.today ? "font-extrabold text-ink" : "font-bold text-stone-400"}`
  425  <p>  mt-4 text-body text-stone-500 text-pretty   [data-line data-under-week]
  433  <span>  font-display mt-3 inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-link font-bold   style={{ background: "var(--pop-sky-wash)", color: "var(--pop-sky-ink)" }}   [data-freeze-chip]
  442  <span>  streak-gap   [data-gap]
  446  <button>  `${ACTION_CLASS} relative`   [data-continue]
```

#### components/ComparisonCard.tsx (292 lines, 28 styled elements)

```text
   72  <SinceStage>     style={room}
   81  <span>  since-gap
   82  <div>  since-head
   84  <p>  eyebrow since-eyebrow
   97  <p>  since-foot text-caption
  145  <div>  since-chart   [data-since-chart]
  146  <div>  since-plot
  147  <svg>  block size-full overflow-visible
  148  <path>  since-dots
  149  <path>  since-path
  151  <span>  since-ring   style={{ left: "0%", top: `${y0 * 100}%` }}
  152  <span>  `since-dot ${end}`   style={{ left: "100%", top: `${y1 * 100}%` }}
  161  <svg>  `since-arrow ${className}`
  182  <p>  sr-only
  183  <div>  since-claim
  184  <span>  since-from font-display font-extrabold tabular-nums
  185  <SinceArrow>  since-claim-arrow
  186  <span>  `since-to font-display font-extrabold tabular-nums ${tone(row)}${better(row)}`
  187  <span>  since-day
  188  <span>  since-day since-day-to
  216  <ul>  since-ledger   style={room ? { flexGrow: rows.length } : undefined}   [data-pairs data-room]
  226  <span>  sr-only
  227  <span>  since-ledger-label text-caption
  232  <span>  since-ledger-a font-display text-num-s tabular-nums
  235  <SinceArrow>  since-ledger-arrow
  238  <span>  `since-ledger-b font-display text-num-m tabular-nums ${r.b === "—" ? "since-none" : r.tone ?? "text-cream"}`
  280  <section>  since-stage card-stage elev-1 rounded-sheet text-cream   style={style}   [data-since-stage data-room data-line]
  287  <div>  since-hero arrive
```

#### components/DimensionList.tsx (444 lines, 22 styled elements)

```text
  243  <p>  mb-3 text-body text-ink text-pretty   [data-dimension-headline]
  247  <div>  card px-4 py-1
  326  <details>  border-b border-hairline py-3 last-of-type:border-b-0   [data-band]
  331  <summary>  relative block cursor-pointer select-none list-none after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] [&::-webkit-details-marker]:hidden   [data-trait]
  335  <span>  flex min-h-6 items-baseline gap-3
  345  <span>  flex min-w-0 flex-1 items-baseline gap-2
  346  <span>  text-row flex h-[calc(var(--text-row--line-height)*1em)] shrink-0 items-center self-start
  347  <span>  `size-2 shrink-0 ${trait ? "trait-dot" : ""}`
  349  <span>  font-display min-w-0 text-row font-bold text-balance   [data-row-name]
  354  <span>  `shrink-0 text-caption font-semibold ${BAND_TEXT[row.band]}`   [data-band-word]
  358  <span>  font-display w-8 shrink-0 text-right text-body font-extrabold tabular-nums
  360  <span>  sr-only
  364  <span>  disclosure-mark shrink-0 self-center text-stone-400
  371  <span>  mt-2 ml-4 mr-[26px] block h-1.5 overflow-hidden bg-sand
  372  <span>  `block h-full ${strong ? "bg-sage-600" : "bg-bar-plain"} ${fill ? "fill" : ""}`   style={{ width: `${row.score}%` }}   [data-bar]
  383  <div>  reveal mt-2 pl-4 text-caption leading-relaxed text-stone-500
  385  <div>  mt-1 text-stone-600   [data-trend]
  387  <div>  mt-1 text-stone-600
  414  <span>  font-semibold tabular-nums text-ink   [data-pause-moment]
  420  <span>  whitespace-nowrap
  436  <p>  `text-balance ${take ? "mt-1 leading-7" : ""}`
  438  <span>  whitespace-nowrap   [data-moment-run]
```

#### components/ui/EthosScore.tsx (118 lines, 9 styled elements)

```text
   87  <span>  `flex items-baseline gap-1 ${className}`   [data-ethos-score]
   88  <span>  sr-only
   90  <span>  `font-display ${SIZE[size]} font-extrabold tabular-nums`
   92  <span>  `font-display ${SIZE[size]} ${line != null ? "relative " : ""}font-extrabold tabular-nums`   [data-score]
   95  <span>  turn-track   [data-turn]
   96  <span>  turn-fill   style={{ "--to": counting && !turning ? 0 : Math.min(1, value / 1000) } as CSSProperties}   [data-turning]
  101  <span>  turn-notch   style={{ left: `${Math.min(100, Math.max(0, line / 10))}%` }}
  103  <span>  notch-dot   style={{ left: `${Math.min(100, Math.max(0, line / 10))}%`, "--pop-at": `${Math.max(0, crossAt)}ms` } as CSSProperties}   [data-notch-dot]
  113  <span>  `whitespace-nowrap text-body font-normal ${onStage ? "stage-ink" : "text-stone-500"}`
```

#### app/rep/[id]/page.tsx (519 lines, 40 styled elements)

```text
  160  <main>  px-5 pb-[var(--nav-clear)] pt-7
  162  <ErrorState>  mt-4
  173  <main>  px-5 pb-[var(--nav-clear)] pt-7
  181  <span>  block py-1
  182  <Skeleton>  h-3 w-36
  195  <main>  px-5 pb-[var(--nav-clear)] pt-7
  197  <p>  font-display mt-4 text-row
  300  <main>  px-5 pb-[var(--nav-clear)] pt-7
  320  <div>  mt-2 flex flex-wrap items-center gap-1.5
  323  <span>  font-display inline-flex h-[22px] items-center rounded-full bg-surface px-2 text-caption font-bold leading-none text-ink
  333  <span>  ml-0.5 text-caption font-semibold text-stone-500
  345  <Link>  press-row -mx-2 mt-3 flex min-h-11 items-center gap-3.5 rounded-control px-2 py-1.5
  349  <span>  lesson-tile relative size-10 shrink-0 rounded-[8px]   [data-trait]
  354  <LessonGlyph>  absolute inset-[18%]
  356  <span>  min-w-0 flex-1
  357  <span>  font-display block truncate text-row
  360  <span>  block text-caption text-stone-500
  388  <Link>  press-row -mx-2 mt-2 flex min-h-11 items-center justify-between gap-3 rounded-control px-2 text-link text-ink   [data-say-door]
  406  <SkeletonRegion>  mt-7 border-t border-hairline pt-4
  410  <Skeleton>  h-7 w-40
  411  <Skeleton>  mt-3 h-24 w-full
  415  <div>  mt-7 border-t border-hairline pt-4
  447  <MatchCheck>  mt-7 border-t border-hairline pt-4
  458  <TesterPaused>  mt-7 border-t border-hairline pt-4
  483  <Skeleton>  mt-2 h-[22px] w-16
  484  <div>  mt-5 flex items-center gap-3.5
  485  <Skeleton>  h-14 w-28
  486  <Skeleton>  h-4 w-28
  487  <Skeleton>  ml-auto h-5 w-[74px]
  489  <div>  mt-7 flex items-start gap-3
  490  <Skeleton>  size-28 shrink-0
  491  <Skeleton>  h-20 flex-1
  497  <Line>  section-head mt-7
  498  <div>  mt-3
  499  <Line>  text-body
  500  <Line>  text-body
  502  <Skeleton>  mt-3 h-[576px] w-full
  514  <div>  `relative ${className}`
  515  <span>  invisible
  516  <Skeleton>  `absolute inset-y-[22%] left-0 ${width}`
```

#### app/boss/page.tsx (523 lines, 39 styled elements)

```text
  245  <main>  `flex min-h-dvh flex-col px-5 pt-[env(safe-area-inset-top)] ${ phase === "lobby" ? "" : "pb-safe" }`
  273  <HeroStage>  mt-4   [data-look]
  279  <p>  `practice-week font-display mt-3 text-link font-bold ${taken !== null ? "arrive" : ""}`   [data-done]
  293  <p>  boss-topic-key font-display mt-1.5
  296  <h1>  boss-topic font-display
  297  <Reel>  `min-w-0 flex-1 ${topic ? "" : "invisible"}`
  301  <span>  block
  314  <div>  mt-4 flex min-h-11 items-center gap-3
  316  <p>  arrive text-link font-medium text-stone-500
  321  <button>  `press font-display min-h-11 shrink-0 rounded-tap border border-edge bg-surface px-5 text-row ${DISABLED_CLASS}`
  331  <span>  text-link tabular-nums text-stone-500
  349  <div>  mt-7 flex items-center justify-between gap-3
  350  <h2>  section-head
  353  <div>  card mt-3 px-4
  354  <button>  press-row flex min-h-14 w-full items-center gap-3 py-2 text-left
  363  <span>  shrink-0 text-ink
  366  <span>  min-w-0 flex-1
  367  <span>  font-display block text-detail font-semibold text-ink
  370  <span>  block text-link font-medium text-stone-500
  374  <Disclosure>  library ? "rotate-90" : "
  378  <div>  reveal mt-3
  379  <label>  sr-only
  382  <input>  INPUT_CLASS
  407  <div>  mt-3 flex flex-wrap gap-2
  409  <button>  `press relative rounded-full px-3.5 py-2 text-caption font-semibold before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-[''] ${ t.id === topic?.id ? "elev-1 border border-card-edge bg-raised text-ink" : "bg-stone-100 text-stone-600" }`
  427  <p>  text-caption text-stone-500
  442  <Link>  ACTION_CLASS
  446  <button>  `${ACTION_CLASS} ${DISABLED_CLASS}`
  466  <HeroStage>  mt-4 flex-1   [data-look]
  472  <div>  arrive mt-auto pt-3
  473  <div>  font-display text-num-hero leading-none tabular-nums
  480  <p>  stage-ink font-display mt-1.5 text-link font-bold
  489  <h1>  boss-topic font-display mt-1.5
  495  <div>  card arrive mt-5 p-4
  496  <p>  eyebrow
  497  <ul>  mt-3 list-disc space-y-2.5 pl-5 text-read text-stone-800 marker:text-stone-400
  499  <li>  text-pretty
  504  <p>  mt-3 border-t border-hairline pt-3 text-caption text-stone-500
  508  <button>  press font-display mt-5 min-h-12 w-full rounded-tap border border-edge bg-surface text-row
```

#### app/hostile/page.tsx (1509 lines, 113 styled elements)

```text
  755  <main>  `flex min-h-dvh flex-col px-5 pt-[env(safe-area-inset-top)] ${ phase === "intro" || phase === "error" ? "" : "pb-safe" }`
  775  <div>  flex-[1_1_0%]
  776  <p>  eyebrow mt-4
  777  <h1>  font-display mt-1.5 text-title
  794  <div>  relative mt-3 min-h-[100px] flex-[1000_1_0%] max-h-[calc((min(100vw,430px)-40px)*1.06)] [@media(max-height:600px)]:min-h-[64px]
  798  <div>  absolute inset-0 [container-type:size]
  799  <div>  topic-demos pointer-events-none absolute -bottom-3 left-1/2 w-[clamp(76px,calc(100cqh+12px),110cqw)] -translate-x-1/2   [data-demos]
  800  <span>  rep-ground
  801  <DemosFigure>  demos relative block h-auto w-full
  817  <section>  card relative rounded-sheet p-5
  818  <div>  flex min-h-[22px] items-center gap-2
  819  <p>  eyebrow min-w-0 flex-1
  820  <button>  press -my-3 -mr-3 grid size-11 shrink-0 place-items-center rounded-control text-stone-500
  834  <div>  font-display mt-2 min-h-[3.75rem] text-title font-extrabold
  835  <span>  `arrive dur-fast block text-balance ${ ready ? "" : "invisible" }`
  851  <div>  mt-2 flex min-h-6 items-center justify-between gap-3
  852  <p>  text-caption text-stone-500
  857  <div>  mt-4
  866  <dl>  mt-7 grid grid-cols-3 gap-3 pb-4 [@media(max-height:600px)]:mt-4 [@media(max-height:600px)]:pb-2
  868  <div>  flex flex-col-reverse
  869  <dt>  label-micro mt-1
  870  <dd>  font-display text-num-m tabular-nums
  881  <button>  `${ACTION_CLASS} ${DISABLED_CLASS}`
  896  <div>  mt-2 flex flex-col items-center
  897  <AllowanceMeter>  arrive
  906  <button>  text-link mt-1.5 text-plum-700   [data-hostile-premium]
  918  <div>  flex flex-1 flex-col
  919  <p>  eyebrow mt-4
  927  <h1>  font-display mt-1.5 text-body font-bold
  930  <div>  flex flex-1 flex-col items-center justify-center
  935  <div>  flex items-center gap-2
  938  <span>  h-2.5 w-2.5 rounded-full bg-rust   style={{ transform: `scale(${1 + level * 1.4})`, opacity: 0.55 + level * 0.45, }}
  946  <span>  label-micro !text-rust
  950  <div>  font-display mt-3 text-num-hero tabular-nums figures-fixed
  953  <div>  label-micro mt-2
  957  <div>  mt-5 h-1.5 w-full max-w-[220px] overflow-hidden bg-sand
  958  <div>  h-full bg-stone-400   style={{ width: `${Math.round(level * 100)}%` }}
  963  <Image>  demos mt-7 w-[72px]
  971  <button>  `${ACTION_CLASS} mt-7`
  984  <div>  flex flex-1 flex-col items-center justify-center text-center
  993  <Image>  demos w-[140px]
 1000  <p>  mt-4 text-body text-stone-500
 1009  <div>  flex flex-1 flex-col
 1015  <div>  flex-[1_1_0%]
 1016  <p>  eyebrow mt-4
 1023  <QuoteLine>  mt-3 text-body text-stone-500
 1034  <Says>  `hostile-question font-display mt-3 text-title text-balance${ pending.question.length > LONGER_TOPIC ? " hostile-question-longer" : pending.question.length > LONG_TOPIC ? " hostile-question-long" : "" }`
 1050  <p>  mt-2 text-caption text-stone-400   style={{ "--says-lead": `${questionLead + SAYS_LINE_MS}ms` } as CSSProperties}
 1054  <span>  says-word
 1057  <div>  mt-4
 1072  <div>  hostile-q-room relative mt-3 flex-[1000_1_0%] max-h-[calc((min(100vw,430px)-40px)*1.06)]
 1076  <div>  absolute inset-0 [container-type:size]
 1077  <div>  topic-demos pointer-events-none absolute -bottom-3 left-1/2 w-[clamp(116px,calc(100cqh+12px),110cqw)] -translate-x-1/2   [data-demos]
 1078  <span>  rep-ground
 1079  <DemosFigure>  demos relative block h-auto w-full
 1089  <section>  card relative rounded-sheet px-5 py-4
 1090  <p>  eyebrow
 1091  <p>  font-display mt-1 text-detail font-bold text-balance
 1093  <button>  `${ACTION_CLASS} mt-4`
 1106  <p>  eyebrow mt-4
 1107  <h1>  font-display mt-1.5 text-title
 1114  <p>  mt-7 text-caption text-stone-500
 1115  <div>  card mt-2 px-4 py-1
 1132  <div>  `mt-7 flex items-start gap-3 ${landed >= 4 ? "arrive" : "opacity-0"}`
 1133  <Image>  demos w-[62px] shrink-0
 1140  <div>  min-w-0 flex-1
 1145  <p>  invisible
 1148  <p>  mt-2 pl-1 text-caption text-stone-400
 1159  <div>  card mt-7 p-4
 1160  <p>  eyebrow
 1161  <div>  mt-3 flex gap-3
 1200  <Link>  text-link press mt-1 inline-flex min-h-11 items-center gap-1.5
 1210  <p>  mt-3 text-caption leading-relaxed text-stone-500
 1216  <div>  flex-1
 1223  <button>  `${ACTION_CLASS} mt-7`
 1230  <Link>  text-link press mx-auto mt-1 inline-flex min-h-11 items-center
 1238  <Link>  `${ACTION_CLASS} mt-7`
 1252  <p>  eyebrow mt-4
 1253  <h1>  font-display mt-1.5 text-title text-balance
 1260  <div>  mt-5 flex flex-1 flex-col   [data-look]
 1261  <div>  flex flex-1 flex-col   [data-look]
 1277  <section>  topic-card scoring-panel mt-5 flex min-h-[148px] flex-1 flex-col justify-between overflow-hidden rounded-sheet px-5 pt-5 pb-4   [data-look]
 1282  <dl>  grid grid-cols-3 gap-3
 1284  <div>  flex flex-col-reverse
 1285  <dt>  label-data topic-eyebrow mt-1
 1286  <dd>  font-display text-num-m tabular-nums figures-fixed text-ink
 1290  <div>  relative -mx-1 mt-3 max-h-[200px] min-h-10 flex-1
 1291  <div>  absolute inset-0 flex items-center
 1296  <div>  mt-5   [data-look]
 1298  <p>  mt-1 text-body text-pretty text-stone-600
 1303  <div>  mt-4
 1310  <button>  failure.waiting ? WAITING_TAP_CLASS : ACTION_CLASS   [data-look]
 1321  <div>  mt-1 flex justify-center gap-6
 1323  <button>  text-link press inline-flex min-h-11 items-center   [data-look]
 1328  <a>  text-link press inline-flex min-h-11 items-center   [data-look]
 1340  <p>  sr-only   [data-hostile-said]
 1354  <h2>  detail-head text-balance outline-none
 1369  <p>  mt-3 rounded-control border border-edge bg-surface px-4 py-3 text-caption leading-relaxed text-rust
 1392  <div>  min-w-0 flex-1
 1393  <div>  label-micro block min-h-[26px] leading-[1.3]
 1396  <div>  `font-display mt-1 text-num-m leading-none tabular-nums ${earned ? "text-sage-700" : ""}`
 1403  <div>  mt-1.5 min-h-[34px] text-caption leading-snug text-stone-500
 1430  <div>  `border-b border-hairline py-3 last:border-b-0 ${shown ? "arrive" : "opacity-0"}`
 1433  <div>  flex items-baseline justify-between gap-3
 1434  <div>  flex min-w-0 items-center gap-2
 1435  <div>  font-display text-row leading-tight
 1439  <span>  flex size-5 shrink-0 items-center justify-center self-center rounded-full bg-sage-600 text-white
 1449  <div>  font-display shrink-0 text-num-m leading-none tabular-nums
 1453  <p>  mt-2 text-caption leading-relaxed text-stone-500
 1456  <p>  mt-1 text-caption leading-relaxed text-stone-600
 1484  <p>  className   style={ { "--says-step": `${step.toFixed(1)}ms`, "--says-lead": `${lead}ms`, } as CSSProperties }
 1493  <span>  sr-only
 1498  <span>  `says-word ${quote ? "font-semibold text-ink" : ""}`   style={{ "--i": i } as CSSProperties}
```

#### app/upload/page.tsx (301 lines, 17 styled elements)

```text
  168  <main>  flex min-h-dvh flex-col px-5 pb-[var(--nav-clear)] pt-7
  176  <p>  mt-3 text-read text-stone-800 text-pretty
  180  <input>  peer sr-only
  198  <label>  `press mt-7 flex min-h-[220px] flex-1 cursor-pointer flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-[var(--color-sand-dashed)] bg-surface text-center ${PEER_FOCUS}`
  208  <span>  game-tile game-tile-plain
  211  <span>  font-display text-row text-ink
  212  <span>  text-caption tabular-nums text-stone-500
  222  <p>  mt-3 rounded-control border border-edge bg-surface px-4 py-3 text-caption leading-relaxed text-rust
  229  <p>  mt-3 text-caption text-stone-500
  236  <label>  `${ACTION_CLASS} mt-6 cursor-pointer ${PEER_FOCUS}`
  246  <div>  mt-3 space-y-3
  247  <p>  text-body text-stone-500
  252  <Skeleton>  elev-1 h-24
  253  <Skeleton>  elev-1 h-40
  279  <div>  mt-7 flex gap-3
  280  <button>  press font-display min-h-12 flex-1 rounded-tap border border-edge bg-surface px-4 text-row
  293  <Link>  `${ACTION_CLASS} flex-1`
```

#### app/calibrate/page.tsx (521 lines, 61 styled elements)

```text
  241  <main>  `flex min-h-dvh flex-col px-5 pt-7 ${live ? "pb-16" : ""}`
  249  <p>  mt-3 text-read text-stone-800 text-pretty
  257  <div>  card mt-7 p-4
  258  <p>  eyebrow
  259  <ol>  mt-3 space-y-2.5 text-body text-ink
  261  <li>  flex gap-2.5
  262  <span>  font-display w-4 shrink-0 font-extrabold tabular-nums text-stone-400
  268  <span>  text-pretty
  288  <div>  `relative mt-7 overflow-hidden rounded-sheet ${ live ? "bg-stage ring-2 ring-hairline" : "min-h-[200px] flex-1 bg-surface" }`
  295  <p>  absolute inset-x-0 bottom-4 text-center text-caption text-stone-500
  303  <video>  `block w-full -scale-x-100 ${live ? "" : "hidden"}`
  316  <p>  `mb-3 ${NOTICE_CLASS}`
  322  <button>  press font-display min-h-12 w-full rounded-tap border border-edge bg-surface px-4 text-row
  333  <button>  `${ACTION_CLASS} ${DISABLED_CLASS}`
  348  <div>  card elev-2 mt-3 p-4
  351  <p>  eyebrow
  354  <h2>  detail-head mt-1
  355  <p>  mt-2 text-read text-stone-800 text-pretty
  359  <p>  `mt-3 ${NOTICE_CLASS}`
  364  <button>  `${ACTION_CLASS} mt-4`
  371  <div>  font-display mt-4 text-center text-num-hero tabular-nums
  384  <div>  mt-7
  385  <h2>  section-head
  388  <div>  mt-3 overflow-x-auto
  389  <table>  w-full text-caption
  391  <tr>  text-left
  392  <th>  label-micro pb-2 pr-3
  393  <th>  label-micro pb-2 pr-3
  394  <th>  label-micro pb-2 pr-3
  395  <th>  label-micro pb-2 pr-3
  396  <th>  label-micro pb-2 pr-3
  397  <th>  label-micro pb-2 pr-3
  398  <th>  label-micro pb-2 pr-3
  399  <th>  label-micro pb-2 pr-3
  400  <th>  pb-2
  405  <tr>  border-t border-hairline
  406  <td>  font-display py-3 pr-3 font-bold
  409  <td>  py-3 pr-3 tabular-nums
  412  <td>  py-3 pr-3 tabular-nums
  415  <td>  py-3 pr-3 tabular-nums
  418  <td>  py-3 pr-3 tabular-nums
  421  <td>  py-3 pr-3 tabular-nums
  424  <td>  py-3 pr-3 tabular-nums
  427  <td>  font-display py-3 pr-3 font-extrabold tabular-nums
  430  <td>  py-3
  431  <button>  text-link press min-h-11 px-1
  447  <div>  mt-7
  448  <h2>  section-head
  450  <p>  `mt-3 ${NOTICE_CLASS}`
  456  <pre>  elev-1 mt-3 overflow-x-auto rounded-card bg-stage p-4 text-caption leading-relaxed text-cream
  459  <div>  mt-3 flex gap-2.5
  460  <button>  press font-display min-h-12 flex-1 rounded-tap border border-edge bg-surface px-4 text-row
  471  <button>  press font-display min-h-12 flex-1 rounded-tap border border-edge bg-surface px-4 text-row
  478  <p>  mt-3 text-caption leading-relaxed text-stone-400
  499  <div>  absolute inset-0
  500  <span>  `${corner} left-4 top-4 rounded-tl-lg border-l-2 border-t-2`
  501  <span>  `${corner} right-4 top-4 rounded-tr-lg border-r-2 border-t-2`
  502  <span>  `${corner} bottom-4 left-4 rounded-bl-lg border-b-2 border-l-2`
  503  <span>  `${corner} bottom-4 right-4 rounded-br-lg border-b-2 border-r-2`
  504  <div>  absolute inset-0 flex items-end justify-center [container-type:size]
  505  <svg>  h-[72cqh] max-h-[260px] w-auto text-stone-300
```

#### app/say/page.tsx (390 lines, 57 styled elements)

```text
  153  <main>  mx-auto flex min-h-dvh max-w-[430px] flex-col px-5 pb-[var(--nav-clear)]   [data-trait]
  160  <div>  `relative -mx-5 flex flex-col px-5 pt-[env(safe-area-inset-top)] ${empty ? "min-h-[232px] flex-1" : "h-[220px] shrink-0"}`   [data-gap-stage]
  166  <div>  say-stage absolute inset-x-0 bottom-0 -top-96
  167  <div>  absolute inset-x-0 -bottom-px h-6 rounded-[50%_50%_0_0/100%_100%_0_0] bg-ground
  169  <BackLink>  relative z-[1] self-start
  170  <div>  relative min-h-0 flex-1
  172  <div>  absolute inset-0 flex items-end justify-center pb-6
  173  <div>  demos-fit h-full w-full flex-1
  174  <div>  demos-fit-room
  180  <div>  absolute inset-0 flex items-center justify-center pb-6
  181  <SayArt>  size-[132px]
  187  <h1>  font-display mt-4 text-center text-title outline-none
  188  <p>  sr-only
  196  <ErrorState>  mt-5
  199  <div>  mt-3 flex flex-col items-center
  200  <Skeleton>  h-9 w-24
  201  <Skeleton>  mt-2 h-4 w-44
  202  <Skeleton>  mt-3 h-1 w-full max-w-[280px]
  204  <button>  `${ACTION_CLASS} ${DISABLED_CLASS} mt-5`
  205  <span>  sr-only
  206  <Skeleton>  mx-auto h-3 w-20
  209  <div>  ROW
  210  <Skeleton>  h-6 w-48
  218  <div>  arrive flex flex-col
  219  <p>  mx-auto mt-2 max-w-[30ch] text-center text-read text-pretty text-stone-600
  222  <Link>  `${ACTION_CLASS} mt-5`
  230  <section>  mt-2 flex flex-col items-center
  231  <p>  flex items-baseline gap-1.5   [data-say-count]
  232  <span>  font-display text-num-l tabular-nums text-sage-700
  233  <span>  font-display text-detail tabular-nums text-stone-500
  235  <p>  text-body text-stone-500
  236  <SaySlots>  mt-3 max-w-[280px]
  240  <Link>  `${ACTION_CLASS} mt-5`   [data-say-test]
  246  <div>  mt-5   [data-say-dry]
  247  <p>  text-center text-body text-stone-500
  253  <Link>  `${ACTION_CLASS} mt-3`
  260  <ErrorLine>  mt-3
  269  <section>  mt-7   [data-say-list]
  270  <h2>  section-head
  272  <span>  section-head-count
  275  <ul>  mt-1
  277  <li>  ROW
  278  <span>  say-weak say-weak-quiet
  286  <section>  mt-7   [data-say-list]
  287  <h2>  section-head
  289  <span>  section-head-count
  291  <ul>  mt-1
  297  <button>  `press-row ${ROW}`   [data-say-row]
  305  <SwapPair>  flex-1
  308  <span>  font-display text-row font-semibold tabular-nums text-sage-700
  320  <section>  mt-7   [data-say-list]
  321  <h2>  section-head
  323  <span>  section-head-count
  325  <ul>  mt-1
  330  <button>  `press-row ${ROW}`   [data-say-row]
  338  <SwapPair>  flex-1
  341  <span>  font-display text-row font-semibold text-stone-500
```

#### app/say/test/page.tsx (606 lines, 54 styled elements)

```text
  302  <main>  mx-auto flex min-h-dvh max-w-[430px] flex-col px-5   [data-trait data-say-end]
  303  <div>  pt-[env(safe-area-inset-top)]
  310  <div>  flex flex-1 flex-col items-center justify-center
  311  <SpeechBubble>  text-center
  314  <div>  relative mt-2 max-h-[324px] min-h-[88px] w-full flex-1
  315  <div>  demos-fit-room
  323  <ul>  mt-3   [data-say-end-list]
  327  <li>  py-1.5 text-detail font-normal
  333  <span>  flex size-6 items-center justify-center rounded-full bg-sage-600 text-white
  337  <span>  sr-only
  340  <span>  font-display text-row font-semibold text-stone-500
  351  <p>  mb-3 text-center text-body text-stone-500
  353  <Link>  ACTION_CLASS
  370  <main>  mx-auto flex min-h-dvh max-w-[430px] flex-col px-5   [data-trait]
  371  <div>  pt-[env(safe-area-inset-top)]
  374  <div>  flex flex-1 flex-col items-center justify-center text-center
  375  <SayArt>  size-[132px]
  376  <h1>  font-display mt-4 text-title
  377  <p>  mt-1 max-w-[30ch] text-body text-pretty text-stone-500
  382  <Link>  ACTION_CLASS
  398  <main>  mx-auto flex min-h-dvh max-w-[430px] flex-col px-5   [data-trait data-say-walk]
  402  <div>  flex items-center justify-between pt-[env(safe-area-inset-top)]
  404  <span>  font-display text-link tabular-nums text-stone-500
  411  <div>  mt-1 flex h-1 w-full gap-1
  415  <span>  `h-1 min-w-3 flex-1 ${r === "said" ? "bg-sage-600" : r ? "bg-stone-400" : "bg-sand"}`
  420  <section>  say-stage relative mt-4 flex min-h-[208px] flex-1 flex-col rounded-sheet px-5 pb-5 pt-3
  425  <div>  relative min-h-[64px] flex-1
  426  <div>  absolute inset-0 flex items-center justify-center [container-type:size]
  427  <SayArt>  size-[min(100cqh,280px)]
  432  <p>  font-display mt-2 flex min-h-6 flex-wrap items-center gap-x-2 text-link tone-ink
  443  <p>  font-display mt-2 text-lead font-bold text-pretty text-ink   [data-say-sentence]
  448  <span>  mode === "weak" ? "say-weak" : mode === "said" ? "say-said" : "say-answer
  457  <Skeleton>  mt-2 h-4 w-32
  458  <Skeleton>  mt-3 h-6 w-full
  459  <Skeleton>  mt-2 h-6 w-2/3
  465  <div>  mt-5 min-h-[56px] text-center
  468  <p>  font-display flex items-center justify-center gap-2 text-detail text-sage-700   [data-say-result]
  469  <span>  inline-flex
  477  <button>  press relative mt-1 min-h-11 rounded-tap px-3 text-link text-stone-500
  495  <p>  font-display text-detail text-ink
  498  <p>  mt-1 text-body text-stone-500
  501  <p>  text-body text-stone-500   [data-say-result]
  506  <div>  text-left
  511  <h1>  font-display text-title
  512  <p>  mt-1 text-body text-stone-500
  533  <FooterShelf>  flex flex-col items-center
  535  <button>  `${ACTION_CLASS} relative w-full`   [data-say-next]
  540  <button>  press relative min-h-11 rounded-tap px-4 text-link text-stone-500
  546  <div>  relative
  547  <svg>  rec-ring   [data-on]
  548  <circle>  rec-ring-track
  549  <circle>  rec-ring-fill
  561  <button>  `press font-display elev-3 relative h-24 w-24 rounded-full text-body font-bold transition-colors dur-base ${ phase === "recording" ? "bg-terracotta-600 text-cream" : phase === "checking" || !item ? DISABLED_CLASS : "rec-wait tap" }`   [data-record]
  586  <button>  press relative mt-2 min-h-11 rounded-tap px-4 text-link text-stone-500 disabled:opacity-0
```

#### app/lesson/[unit]/page.tsx (153 lines, 5 styled elements)

```text
   28  <main>  px-5 pt-7
  136  <div>  arrive relative size-[clamp(128px,calc(100cqh_-_112px),180px)]
  140  <div>  demos-ground
  141  <span>  ground-breath
  143  <Image>  demos demos-breath pointer-events-none relative mx-auto size-full
```

#### app/lessons/[id]/page.tsx (353 lines, 41 styled elements)

```text
  131  <main>  mx-auto flex min-h-dvh max-w-[430px] flex-col px-5   [data-trait]
  152  <div>  relative -mx-5 flex min-h-[204px] flex-1 flex-col px-5 pt-[env(safe-area-inset-top)]
  156  <div>  absolute inset-x-0 bottom-0 -top-96 bg-[var(--tone-stage,var(--color-surface))]
  160  <div>  absolute inset-x-0 -bottom-px h-6 rounded-[50%_50%_0_0/100%_100%_0_0] bg-ground
  164  <BackLink>  relative z-[1] self-start
  167  <div>  relative min-h-0 flex-1
  171  <div>  absolute inset-0 flex items-center justify-center pb-6 [container-type:size]
  175  <span>  lesson-art relative block aspect-square w-[clamp(120px,calc(100cqh-16px),176px)] shrink-0
  180  <LessonGlyph>  absolute inset-0 text-[var(--tone)]
  185  <TraitChip>  mt-5 self-center
  186  <h1>  font-display mt-3 text-center text-title
  197  <div>  mt-7
  198  <Skeleton>  h-[22.125px] w-28
  199  <Skeleton>  mt-3 h-[26.5px] w-56
  203  <section>  arrive mt-7
  204  <div>  flex items-baseline justify-between gap-3
  205  <h2>  detail-head
  206  <span>  text-caption text-stone-500
  208  <p>  mt-3 flex flex-wrap items-baseline gap-x-1.5
  209  <span>  font-display text-num-m tabular-nums
  212  <span>  text-body text-stone-500
  219  <p>  `${shown === null && (reading !== undefined || failed) ? "mt-7" : "mt-3"} text-read text-pretty text-stone-800`
  233  <h2>  detail-head mt-7
  234  <ol>  mt-3 flex flex-col gap-5 pb-3
  245  <li>  flex gap-3.5   [data-done]
  250  <span>  `font-display flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-row font-extrabold tabular-nums ${ did ? "bg-surface text-ink" : here ? "bg-ink text-ground" : "bg-surface text-stone-500" }`
  262  <div>  min-w-0 flex-1 pt-1
  263  <span>  sr-only
  267  <p>  `text-read text-pretty ${did ? "text-stone-500" : "text-stone-800"}`
  272  <span>  relative block
  273  <span>  invisible
  274  <Skeleton>  absolute inset-y-[18%] left-0 w-3/4
  286  <p>  mt-1.5 text-caption text-stone-500
  287  <span>  font-semibold text-ink
  308  <Link>  ACTION_CLASS
  323  <ErrorLine>  text-center
  329  <button>  `${ACTION_CLASS} ${DISABLED_CLASS}`
  335  <span>  sr-only
  336  <Skeleton>  mx-auto h-3 w-28
  340  <p>  mt-2.5 text-center text-caption text-stone-400
  352  <BackLink>  relative z-[1] self-start
```

#### app/practice/[trait]/page.tsx (628 lines, 22 styled elements)

```text
   71  <main>  px-5 pt-7
  156  <ErrorLine>  text-center
  207  <Ring>  COIN
  263  <span>  invisible
  300  <div>  rounded-card bg-(--tone-stage) p-4
  301  <h2>  detail-head tone-ink
  302  <p>  mt-2 text-read text-stone-800 text-pretty
  344  <div>  space-y-3
  433  <Ring>  COIN
  449  <Link>  card press flex items-center gap-3 p-4   [data-trait]
  455  <span>  font-display text-link font-extrabold leading-none tabular-nums
  459  <span>  min-w-0 flex-1
  460  <span>  eyebrow block
  461  <span>  font-display block text-body font-bold
  518  <span>  `${FIGURE} opacity-60`
  522  <CountUp>  FIGURE
  529  <span>  `mt-1 max-w-[80%] text-center text-caption leading-tight font-medium text-stone-500 text-balance [@container(min-height:312px)]:mt-1.5 [@container(min-height:312px)]:max-w-[68%] [@container(min-height:312px)]:text-body ${ raw === null ? "invisible" : "" }`
  536  <span>  `font-display mt-2 text-link font-semibold text-stone-500 ${ percentile === null ? "invisible" : "" }`
  596  <Ring>  COIN
  617  <div>  `rounded-card border p-4 ${ lit ? "border-sage-300 bg-sage-50" : "border-edge bg-surface" }`
  624  <div>  eyebrow
  625  <p>  mt-1.5 text-read text-stone-800 text-pretty
```

#### components/LessonScreen.tsx (1550 lines, 84 styled elements)

```text
  220  <div>  spread ? "flex flex-1 flex-col" : undefined
  225  <div>  min-h-2 flex-1
  229  <div>  centred ? "text-center" : undefined
  231  <div>  `eyebrow ${toneEyebrow ? "tone-ink" : ""}`
  236  <h1>  `font-display mt-1 text-balance ${ (titleSize ?? (howToLeads ? "detail" : "title")) === "detail" ? "text-detail" : "text-title" }`
  247  <p>  `arrive mt-2 text-read text-pretty ${centred ? "mx-auto" : ""}`
  252  <p>  `mt-2 text-read text-stone-800 text-pretty ${centred ? "mx-auto" : ""}`
  260  <p>  mt-1.5 text-caption text-stone-400
  264  <div>  `flex-1 ${howToLeads ? "min-h-7" : "min-h-6"}`
  267  <div>  `${spread ? "" : howToLeads ? "mt-7" : "mt-6"} ${centred ? "text-left" : ""}`
  272  <h2>  detail-head
  282  <TipStrip>  mt-3
  293  <ol>  `mt-3 space-y-3 ${ladder ? "stagger" : ""}`   style={ladder ? { "--stagger-lead": "260ms" } as React.CSSProperties : undefined}
  298  <li>  flex gap-3.5 text-body
  299  <span>  font-display w-4 shrink-0 text-caption font-extrabold text-sage-700 tabular-nums
  305  <span>  min-w-0
  314  <div>  centred ? "text-left" : undefined
  318  <div>  flex-1
  600  <Link>  ACTION_ARROW_CLASS
  601  <span>  min-w-0
  605  <Link>  ACTION_CLASS
  610  <button>  action.brand ? action.brand.className : `${ACTION_CLASS} ${DISABLED_CLASS}`
  641  <div>  mb-3
  643  <p>  mb-3 text-center text-caption text-stone-400
  661  <main>  `flex min-h-dvh flex-col px-5 ${ onBack || header || swipe ? "pt-[env(safe-area-inset-top)]" : "pt-7" } ${swipe ? "touch-pan-y" : "pb-safe"}`   [data-trait]
  673  <div>  flex min-h-11 items-center gap-4
  675  <button>  screen-bar-back press -ml-3 shrink-0
  682  <span>  backLabel === "Back" ? "sr-only" : undefined
  685  <div>  min-w-0 flex-1
  688  <div>  `flex flex-1 flex-col ${center && !stage ? "justify-center" : ""} ${ swipe ? `pb-4 ${short.body}` : "" } ${shelfFollows ? "[@media(max-height:540px)]:flex-none" : ""} ${follows ? "flex-none" : ""}`
  696  <div>  `flex flex-col ${stage ? `mt-4 min-h-0 flex-1 ${short.stage}` : grow ? "flex-1" : ""} ${ stepKey === undefined ? "" : swipe ? arrival : "arrive-x" }`   [data-arrival]
  724  <div>  `mt-7 ${grow ? "flex flex-1 flex-col" : ""}`
  744  <FooterShelf>  `${short.foot} ${ shelfFollows ? "[@media(max-height:540px)]:mt-4 [@media(max-height:540px)]:border-transparent" : "" } ${follows ? "mt-4!" : ""}`
  753  <div>  mb-3
  755  <p>  mb-3 text-center text-caption text-stone-400
  758  <div>  flow-root min-h-14
  761  <div>  mt-8 pb-6
  762  <div>  mb-5
  767  <p>  mt-3 text-center text-caption text-stone-400
  870  <main>  flex min-h-dvh flex-col px-5   [data-trait]
  871  <div>  relative -mx-5 flex min-h-[260px] flex-1 flex-col px-5 pt-[env(safe-area-inset-top)]   style={ stageGrows ? { minHeight: 220 } : stageMax ? { maxHeight: stageMax, minHeight: 220, flexGrow: 1000 } : undefined }   [data-gap-stage]
  895  <div>  absolute inset-x-0 bottom-0 -top-96 bg-[var(--tone-stage,var(--color-surface))]
  900  <div>  absolute inset-x-0 -bottom-px h-6 rounded-[50%_50%_0_0/100%_100%_0_0] bg-ground
  903  <div>  relative flex min-h-11 items-center
  904  <button>  screen-bar-back press -ml-3 shrink-0
  914  <div>  relative min-h-0 flex-1
  919  <div>  absolute inset-0 flex flex-col items-center justify-center pb-6 [container-type:size]
  920  <div>  flex flex-col items-center
  928  <div>  `relative ${ stageGrows ? "pt-5 pb-2" : stageMax ? "flex flex-1 flex-col pt-3 pb-2" : "mt-5 pb-4" } ${stepKey === undefined ? "" : "arrive-x"}`
  939  <div>  mt-6
 1026  <SaysGhost>  h-0 overflow-hidden text-balance [grid-area:1/1]
 1030  <div>  grid
 1032  <div>  [grid-area:1/1]
 1033  <SaysGhost>  text-balance
 1034  <SaysGhost>  lineClass
 1036  <div>  self-center [grid-area:1/1]
 1047  <h1>  sr-only
 1050  <div>  grid
 1052  <div>  [grid-area:1/1]
 1077  <div>  `intro-stage tone-${stage} flex min-h-0 flex-1 flex-col items-center justify-center px-4 pb-5 pt-5`
 1080  <div>  `w-full max-w-[320px] shrink-0 ${pop}`
 1081  <SpeechBubble>  intro-stage-bubble w-full text-center
 1085  <Talker>  demos-fit mt-4 w-full flex-1
 1086  <div>  demos-fit-room
 1094  <div>  `max-w-[330px] self-center ${pop}`
 1096  <SpeechBubble>  text-center
 1100  <Talker>  mt-6
 1117  <div>  mt-6 flex items-start gap-3
 1118  <Talker>  shrink-0
 1139  <h1>  sr-only
 1153  <p>  sr-only
 1221  <div>  relative grid min-w-0 flex-1
 1222  <div>  invisible [grid-area:1/1]
 1224  <div>  grid
 1226  <div>  [grid-area:1/1]
 1228  <SaysGhost>  classes[k] ?? classes[classes.length - 1]
 1235  <div>  pointer-events-none invisible absolute inset-x-0 top-0
 1238  <p>  classes[k] ?? classes[classes.length - 1]   [data-fit-line]
 1244  <div>  `self-start justify-self-start [grid-area:1/1] ${pop}`   style={width === null ? undefined : { width }}   [data-bubble-fit]
 1272  <div>  mt-6 border-y border-hairline
 1273  <button>  press flex min-h-11 w-full items-center justify-between py-2 text-left
 1279  <span>  label-data
 1280  <span>  disclosure-mark text-stone-400   [data-open]
 1290  <div>  reveal pb-3 text-body text-stone-600
```

#### components/Moment.tsx (67 lines, 11 styled elements)

```text
   18  <div>  `font-display text-body font-bold leading-tight ${earned ? "text-sage-700" : ""}`
   27  <div>  `card p-4 ${ earned ? "border-sage-300 bg-sage-100 dark:bg-none" : "" }`
   38  <p>  sr-only
   41  <div>  best-moment
   42  <span>  best-moment-mark
   45  <div>  min-w-0 flex-1
   47  <div>  best-moment-line
   48  <span>  best-moment-value
   49  <span>  best-moment-words
   51  <span>  best-moment-past
   60  <div>  mt-1 text-caption leading-relaxed text-stone-500
```

#### components/AudioScrubber.tsx (341 lines, 25 styled elements)

```text
  116  <div>  card p-4   [data-trait]
  133  <div>  flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5
  134  <div>  eyebrow
  136  <div>  flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-stone-500
  151  <div>  mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-stone-500   [data-pause-key]
  156  <div>  mt-4 flex items-center gap-3
  161  <button>  press flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-edge bg-surface text-terracotta-500
  172  <div>  relative flex-1 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-terracotta-500
  181  <div>  relative h-8 overflow-hidden bg-sand
  187  <span>  `absolute top-0 h-full ${mark === "landed" ? `${BAND_MIN} ` : ""}${PAUSE_MARK[mark]}`   style={{ left: `${pct(p.t)}%`, width: `${pct(p.len)}%` }}   [data-pause-mark]
  197  <span>  `absolute top-0 h-full w-[3px] ${FILLER_MARK}`   style={{ left: `${pct(f.t)}%` }}
  205  <span>  `absolute top-0 h-full w-[3px] ${CUT_IN_MARK}`   style={{ left: `${pct(m.t)}%` }}
  220  <span>  `absolute top-0 h-full w-[2px] ${onLanded ? PLAYHEAD_ON_LANDED : PLAYHEAD}`   style={{ left: `${pct(t)}%` }}   [data-playhead data-on]
  227  <input>  absolute inset-0 h-8 w-full cursor-pointer opacity-0
  239  <span>  w-11 shrink-0 text-right text-caption tabular-nums figures-fixed text-stone-500
  245  <div>  mt-3 flex flex-wrap gap-2
  249  <button>  press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-edge bg-surface py-1 pl-2.5 pr-3 text-link text-ink
  257  <span>  inline-flex text-stone-500
  261  <span>  font-normal tabular-nums text-stone-500
  268  <button>  press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-edge bg-surface py-1 pl-2.5 pr-3 text-link text-ink
  274  <svg>  text-terracotta-500
  278  <span>  font-normal tabular-nums text-stone-500
  334  <span>  inline-flex items-center gap-1 whitespace-nowrap
  335  <span>  relative grid h-3 w-3 place-items-center overflow-hidden bg-sand
  336  <span>  `${thin ? "h-full w-[3px]" : "absolute inset-0"} ${mark}`
```

#### components/AccuracyCard.tsx (114 lines, 17 styled elements)

```text
   47  <div>  card p-4
   48  <div>  eyebrow
   49  <p>  mt-1 text-caption text-stone-400
   55  <div>  mt-3 flex items-baseline gap-3
   56  <div>  font-display text-num-l tabular-nums
   59  <div>  text-caption text-stone-500
   60  <div>  text-row text-stone-700
   64  <div>  text-rust
   79  <ul>  mt-4 space-y-2.5 border-t border-hairline pt-4
   81  <li>  text-body leading-relaxed
   82  <span>  `mr-2 inline-block rounded-full px-2 py-0.5 text-caption font-semibold ${VERDICT[c.verdict].className}`
   87  <span>  text-stone-700
   88  <span>  mt-0.5 block text-stone-500
   91  <span>  text-stone-400
  103  <div>  mt-4 border-t border-hairline pt-4
  104  <div>  eyebrow
  105  <ul>  mt-1.5 list-disc space-y-1 pl-4 text-body leading-relaxed text-stone-500 marker:text-stone-400
```

#### components/PresenceCard.tsx (246 lines, 31 styled elements)

```text
   42  <button>  press card flex w-full flex-col p-4 text-left
   46  <span>  flex w-full items-baseline justify-between gap-2
   47  <span>  eyebrow
   53  <span>  mt-1 flex items-baseline gap-1
   54  <span>  font-display text-num-l font-extrabold text-stone-400
   55  <span>  whitespace-nowrap text-body font-normal text-stone-500
   57  <span>  mt-1 text-caption text-stone-500
   66  <p>  eyebrow
   67  <EthosScore>  mt-1
   69  <p>  `font-display mt-1 text-link font-bold tabular-nums ${ delta > 0 ? "text-sage-700" : "text-stone-500" }`
  102  <button>  press card mt-7 block w-full p-4 text-left
  106  <span>  flex items-center justify-between gap-2
  107  <span>  eyebrow
  110  <span>  mt-2 block text-body text-stone-600 text-pretty
  120  <span>  mt-3 flex min-h-11 items-center justify-between gap-3 border-t border-hairline pt-3
  121  <span>  font-display text-row text-ink
  133  <section>  mt-7
  134  <h2>  section-head
  135  <ul>  mt-3 space-y-2
  137  <li>  text-body text-stone-600
  146  <div>  card mt-3 grid grid-cols-3 divide-x divide-hairline
  195  <div>  card mt-7 p-4
  196  <div>  eyebrow
  197  <video>  mt-3 w-full rounded-control bg-stage
  205  <div>  relative mt-3 h-2 bg-sand
  207  <button>  absolute top-1/2 h-3.5 w-1.5 -translate-y-1/2 bg-sage-500   style={{ left: `${Math.min(99, (m.t / duration) * 100)}%` }}
  222  <p>  mt-3 text-caption leading-relaxed text-stone-500
  240  <div>  min-w-0 px-3 py-4
  241  <div>  label-micro whitespace-nowrap
  242  <div>  font-display mt-1.5 text-num-m tabular-nums
  243  <div>  mt-1 text-caption text-balance text-stone-500
```

#### components/InteractiveTranscript.tsx (164 lines, 7 styled elements)

```text
   85  <p>  mt-3 text-read text-stone-800
   91  <div>  mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-stone-500
   97  <div>  transcript mt-3
  102  <span>  tw   [data-word-mark data-word-key data-open]
  123  <span>  sr-only
  159  <span>  inline-flex items-center gap-1.5
  160  <span>  tw-key   [data-word-mark]
```

#### components/WordSheet.tsx (485 lines, 43 styled elements)

```text
   82  <Overlay>  w-full max-w-[430px]
  244  <div>  word-sheet elev-3 rounded-t-sheet bg-raised px-6 pt-3   [data-trait]
  248  <div>  mx-auto mb-4 h-1 w-10 rounded-full bg-stone-300
  250  <div>  eyebrow flex min-h-[18px] items-center gap-1.5
  253  <span>  trait-dot
  263  <div>  mt-1 flex items-start justify-between gap-4
  264  <h2>  word-sheet-word min-w-0 break-words   [data-word-mark]
  267  <button>  press font-display -mr-3 min-h-11 min-w-11 shrink-0 rounded-control px-3 text-detail font-semibold text-ink   [data-look]
  281  <p>  mt-3 line-clamp-3 text-body text-stone-500
  283  <span>  word-in-sentence   [data-word-mark data-widened]
  297  <button>  press mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-edge bg-surface py-1 pl-3 pr-4 text-link text-ink
  303  <span>  text-terracotta-500
  306  <span>  tabular-nums
  309  <p>  mt-3 flex min-h-11 items-center text-link text-stone-500
  310  <span>  ml-1 tabular-nums
  315  <section>  mt-6
  316  <h3>  detail-head
  317  <p>  mt-1.5 text-read text-stone-600
  319  <p>  mt-3 text-caption text-stone-500
  325  <p>  mt-6 text-read text-stone-500
  327  <section>  mt-6
  331  <div>  flex h-[22px] items-center
  332  <Skeleton>  h-5 w-28
  335  <h3>  detail-head
  337  <h3>  detail-head
  340  <p>  mt-1.5 text-read text-stone-600
  344  <p>  mt-1 text-body text-stone-500
  345  <span>  text-ink
  348  <div>  word-sheet-list mt-1   [data-held]
  352  <li>  word-row border-b border-hairline last:border-b-0
  353  <Skeleton>  h-5 w-32
  354  <Skeleton>  h-11 w-[86px]
  361  <div>  pt-3
  362  <p>  text-body text-stone-500
  365  <button>  press font-display mt-3 inline-flex min-h-11 items-center rounded-control border border-edge bg-surface px-4 text-row
  377  <ul>  stagger
  381  <li>  word-row border-b border-hairline last:border-b-0
  382  <span>  font-display min-w-0 text-detail break-words
  383  <button>  `press relative inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-control border px-3.5 text-link ${ s ? "border-transparent bg-surface text-ink" : "border-edge bg-raised text-ink" }`
  407  <p>  mt-2 flex min-h-11 items-center text-link text-stone-500
  412  <p>  mt-2 flex min-h-11 items-center text-link text-stone-500
  416  <Link>  press-row -mx-2 mt-2 flex min-h-11 items-center justify-between gap-3 rounded-control px-2 text-link text-ink
  428  <p>  sr-only
```

#### components/PermissionHelp.tsx (107 lines, 12 styled elements)

```text
   47  <div>  card w-full p-4
   48  <div>  flex items-center gap-3.5
   53  <Image>  demos w-14 shrink-0
   62  <div>  font-display text-detail font-extrabold
   67  <p>  mt-1 text-caption leading-relaxed text-stone-500
   75  <p>  mt-4 text-body text-stone-600
   80  <ol>  mt-4 space-y-2
   82  <li>  flex gap-2.5 text-body
   83  <span>  font-display mt-px w-3 shrink-0 text-row tabular-nums text-stone-500
   86  <span>  text-stone-600
   93  <button>  `${ACTION_CLASS} mt-5`
  100  <p>  `${onRecheck ? "mt-2.5" : "mt-4"} text-center text-caption text-stone-400`
```

#### components/ModeToggle.tsx (147 lines, 3 styled elements)

```text
   41  <div>  flex flex-col items-center
   68  <p>  mt-1.5 text-center text-caption text-stone-500
   96  <span>  `flex min-w-[96px] items-center justify-center gap-1.5 px-3 text-body font-bold transition-colors dur-base ${tone}`
```

#### components/SpeechBubble.tsx (87 lines, 2 styled elements)

```text
   59  <div>  `relative px-4 py-3.5 font-body font-normal ${ plum ? "rounded-card border border-cream/16 bg-[#4f3655] text-cream" : "card text-ink" } ${voice === "lead" ? "text-lead leading-[26px]" : "text-detail leading-[24px]"} ${className}`   [data-speech]
   68  <span>  `absolute h-3.5 w-3.5 rotate-45 ${plum ? "border-cream/16 bg-[#4f3655]" : "border-card-edge bg-raised"} ${ tail === "down" ? "-bottom-[7px] left-1/2 -translate-x-1/2 border-b border-r" : tail === "up" ? `-top-[7px] left-1/2 -translate-x-1/2 border-t border-l ${plum ? "" : "dark:bg-[color-mix(in_srgb,var(--color-raised),#fff_3%)]"}` : `-left-[7px] top-[22px] border-b border-l ${plum ? "" : "dark:bg-[color-mix(in_srgb,var(--color-raised),#fff_2%)]"}` }`
```

#### components/SupportSheet.tsx (69 lines, 8 styled elements)

```text
   31  <Overlay>  w-full max-w-[430px]
   32  <div>  elev-3 w-full max-w-[430px] rounded-t-sheet bg-raised px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2   [data-look]
   37  <h2>  font-display mt-1 text-title font-extrabold text-balance
   40  <p>  mt-3 text-read text-pretty text-stone-800
   41  <a>  `${ACTION_CLASS} mt-6`
   44  <a>  text-link mt-2 flex min-h-11 items-center justify-center
   52  <p>  mt-3 text-caption text-pretty text-stone-500
   65  <button>  text-link mt-4 flex min-h-11 w-full items-center justify-center
```

#### components/AiConsentGate.tsx (275 lines, 15 styled elements)

```text
  134  <Overlay>  w-full max-w-[430px]
  179  <div>  elev-3 w-full max-w-[430px] rounded-t-sheet bg-raised px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2   [data-ai-consent]
  183  <div>  mx-auto h-1 w-10 rounded-full bg-stone-300
  184  <h2>  font-display mt-5 text-title font-extrabold text-balance
  185  <p>  mt-2 text-read text-pretty text-stone-600
  186  <ul>  mt-4 space-y-3
  188  <li>  flex gap-3 text-read text-pretty text-stone-800   [data-ai-processor]
  189  <span>  mt-[0.6em] size-1.5 shrink-0 rounded-full bg-stone-400
  191  <span>  font-semibold text-ink
  197  <p>  mt-4 text-read text-pretty text-stone-600
  199  <a>  press -my-3 inline-flex min-h-11 items-center font-semibold text-terracotta-700 underline decoration-[color-mix(in_srgb,currentColor_40%,transparent)] underline-offset-2
  210  <p>  mt-3 text-detail font-normal text-stone-500
  214  <div>  mt-6
  215  <button>  `${ACTION_CLASS} relative ${saving ? "opacity-60" : ""}`   [data-ai-consent-agree]
  226  <button>  press mt-1 min-h-11 w-full text-link font-semibold text-stone-500   [data-ai-consent-not-now]
```

#### components/tester/FeltCheck.tsx (120 lines, 13 styled elements)

```text
   23  <section>  `text-center ${className}`
   25  <div>  mb-3 flex justify-center
   28  <h2>  font-display text-title text-balance text-ink
   31  <p>  mt-2 text-body text-stone-500
   32  <div>  mx-auto mt-7 grid max-w-[360px] grid-cols-3 gap-3
   36  <button>  `press font-display flex min-h-[124px] flex-col items-center justify-center gap-3.5 rounded-control border-2 border-b-4 bg-surface px-2 text-detail text-ink transition-colors disabled:cursor-default ${ lit ? "border-ink" : "border-edge" }`
   62  <svg>  block
   64  <rect>  b < level ? "fill-ink" : "fill-sand
   99  <section>  `topic-card scoring-panel flex min-h-[148px] flex-col justify-between overflow-hidden rounded-sheet px-5 pt-5 pb-4 ${className}`
  106  <div>  eyebrow topic-eyebrow
  107  <div>  font-display mt-1.5 text-num-l tabular-nums figures-fixed text-ink
  113  <div>  relative -mx-1 mt-3 max-h-[120px] min-h-10 flex-1
  114  <div>  absolute inset-0 flex items-center
```

#### components/tester/MatchCheck.tsx (237 lines, 10 styled elements)

```text
  149  <section>  `text-left ${className}`
  152  <div>  flex items-center justify-between gap-3
  153  <h2>  font-display text-row text-ink
  158  <Segmented>  mt-3
  167  <div>  reveal mt-4
  168  <label>  eyebrow block
  171  <textarea>  `${INPUT_CLASS} mt-1.5 block resize-none py-2.5 leading-snug`
  200  <div>  `mt-2 flex min-h-11 items-center justify-between gap-3 ${ glance && !noteOpen ? "[@media(max-height:700px)]:mt-1 [@media(max-height:700px)]:min-h-6" : "" } ${glance && !noteOpen && status === "saved" ? "[@media(max-height:599px)]:sr-only" : ""}`
  210  <p>  text-caption text-stone-500
  224  <button>  `press font-display min-h-11 shrink-0 rounded-tap border border-edge bg-surface px-4 text-row ${DISABLED_CLASS}`
```

#### components/tester/TesterPaused.tsx (28 lines, 3 styled elements)

```text
   18  <section>  `flex min-h-11 items-center justify-between gap-3 ${className}`
   19  <p>  text-body text-stone-500
   20  <Link>  text-link press inline-flex min-h-11 shrink-0 items-center
```

#### components/say/SwapSheet.tsx (164 lines, 24 styled elements)

```text
   61  <Overlay>  w-full max-w-[430px]
   62  <div>  elev-3 w-full rounded-t-sheet bg-raised px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2   [data-trait data-say-sheet]
   65  <p>  text-body text-stone-400 line-through
   66  <span>  sr-only
   69  <h2>  font-display mt-0.5 text-title font-extrabold text-balance
   71  <section>  mt-5
   72  <h3>  detail-head
   73  <p>  mt-1.5 text-read leading-relaxed text-pretty text-stone-800
   74  <span>  say-weak
   76  <p>  mt-2 flex min-h-6 items-center gap-2 text-caption text-stone-500
   89  <section>  mt-5
   90  <h3>  detail-head
   91  <p>  mt-1.5 text-read leading-relaxed text-pretty text-stone-800
   92  <span>  says ? "say-said" : "say-answer
   96  <section>  mt-5
   97  <h3>  detail-head
  100  <p>  font-display mt-1 text-row font-semibold text-sage-700   [data-say-times]
  104  <ul>  mt-2.5 flex flex-wrap gap-x-3 gap-y-3
  109  <li>  flex min-h-6 items-center
  119  <span>  font-display text-link text-stone-500
  128  <p>  mt-1 text-body text-stone-500
  134  <div>  h-3
  148  <div>  mt-5 flex justify-center
  149  <button>  press min-h-11 rounded-tap px-4 text-link text-stone-500   [data-say-remove]
```

#### components/say/parts.tsx (137 lines, 15 styled elements)

```text
   18  <img>  `block object-contain ${className}`
   54  <span>  min-w-0 text-stone-400 line-through
   60  <span>  flex min-w-0 max-w-full items-center gap-2.5
   61  <svg>  shrink-0 text-stone-400
   64  <span>  you-word min-w-0 break-words
   72  <span>  `grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 ${className}`
   74  <span>  justify-self-end
   75  <span>  col-span-2 flex min-w-0
   80  <span>  `flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 ${className}`
  109  <span>  mode === "weak" ? "say-weak" : mode === "said" ? "say-said" : "say-answer
  114  <span>  mode === "weak" ? "say-weak" : mode === "said" ? "say-said" : "say-answer
  115  <span>  sr-only
  131  <SegmentBar>  className
  133  <div>  `h-1 w-full bg-sand ${className}`
  134  <div>  h-full bg-sage-600   style={{ width: `${(n / m) * 100}%` }}
```

#### components/say/useMoments.tsx (174 lines, 5 styled elements)

```text
  150  <span>  font-display text-link tabular-nums text-stone-500   [data-say-chip]
  157  <button>  moment-chip align-baseline   [data-say-chip]
  165  <span>  moment-pill   [data-playing]
  166  <svg>  shrink-0 text-terracotta-500
  169  <span>  font-semibold
```

#### components/say/SayCard.tsx (124 lines, 22 styled elements)

```text
   59  <section>  card elev-2 relative mt-5 overflow-hidden p-5   [data-look]
   64  <SayArt>  pointer-events-none absolute top-3 right-2 size-[88px]
   65  <h2>  section-head pr-24
   70  <ErrorLine>  mt-3
   75  <Skeleton>  mt-3 h-9 w-24
   76  <Skeleton>  mt-2 h-4 w-44
   77  <Skeleton>  mt-3 h-1 w-full
   78  <Skeleton>  mt-5 h-12 w-full
   81  <div>  arrive
   82  <p>  mt-1.5 max-w-[24ch] text-body text-pretty text-stone-500
   83  <Link>  `${tap} mt-5`
   88  <div>  arrive
   89  <p>  mt-2 flex items-baseline gap-1.5   [data-say-count]
   90  <span>  font-display text-num-l tabular-nums text-sage-700
   91  <span>  font-display text-detail tabular-nums text-stone-500
   93  <p>  text-body text-stone-500
   94  <SaySlots>  mt-3
   96  <Link>  `${tap} mt-5`   [data-say-test]
  102  <p>  mt-4 text-body text-stone-500
  111  <Link>  press-row -mx-5 -mb-5 mt-4 flex min-h-12 items-center justify-between gap-3 border-t border-hairline px-5 py-3 text-row   [data-say-door]
  116  <span>  font-display
  117  <span>  tabular-nums
```

#### components/ui/TapArrow.tsx (20 lines, 1 styled elements)

```text
   16  <span>  tap-arrow-disc
```

#### components/ui/FooterShelf.tsx (45 lines, 1 styled elements)

```text
   34  <div>  `${sticky ? "sticky bottom-0 z-10" : ""} -mx-5 mt-auto bg-ground px-5 pt-4 pb-[max(16px,env(safe-area-inset-bottom))] ${ hairline ? "border-t border-hairline" : "" } ${className}`   [data-footer-shelf data-shelf]
```

#### components/ui/Segmented.tsx (103 lines, 3 styled elements)

```text
   65  <div>  `segmented ${className}`   style={{ "--segments": options.length } as React.CSSProperties}   [data-size]
   73  <span>  segmented-thumb   style={{ transform: `translateX(${index * 100}%)` }}   [data-arrive]
   81  <button>  segmented-option aria-disabled:cursor-default aria-disabled:!text-stone-300
```

#### components/ui/ErrorState.tsx (101 lines, 7 styled elements)

```text
   36  <div>  `card p-4 ${className}`
   40  <p>  font-display text-row
   41  <p>  mt-1 text-caption leading-relaxed text-stone-500
   43  <button>  press font-display mt-3 min-h-11 w-full rounded-tap border border-edge bg-surface px-4 py-2.5 text-row
   86  <p>  `text-caption text-stone-500 ${className}`   [data-error-line]
   88  <button>  link
   94  <a>  `${link} ml-3`   [data-error-email]
```
