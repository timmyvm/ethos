# Audit part `tabs-pages`: every other page

The five tabs, one lesson, the unit screen, the Shop, all of Settings, sign-in and its links, the tester's door, Who is active, About, Terms and Privacy, plus the tab bar, the swipe, the page push and the header.

Read from the committed code (HEAD d678a49, 23 Dec 2026). The working tree also holds an uncommitted prototype (`app/workbench/feel`, `components/press`, `components/demos`): it is not part of the inventory, and section 1.8 checks its road against the real data.

**How it was checked.** Every file below was read, except where said. Boxes were measured in Chromium at 390x844, light, on the dev server's free-account fixture (section 9). A press was held with a mouse and read back. Nothing in the repo was changed, and no test, type check, build or gate was run.

**Not read, or read in part:** `app/boss`, `app/hostile`, `app/rep`, `app/welcome`, `app/upload`, `app/calibrate`, `app/say` and `app/practice/[trait]` past its head comment (other parts of the audit), the paywall and `components/premium/*`, `components/LessonScreen.tsx`, `components/RepResult.tsx`, `components/tester/TestTile.tsx` and `components/picture/usePicture.tsx` in full, Privacy's lines 170 to 483 (headings only), `components/TermsBilling.tsx` (markup only). **Not rendered:** the failed, loading, guest and Premium states, `/auth/callback` (it timed out), and dark mode's boxes. **Never tried on an iPhone.**

---

## 1. Can Lessons be a Duolingo-style path?

**Yes, with the data that exists. Today nothing draws a path, and nothing is locked.**

### 1.1 What is there now

- `app/path/page.tsx:10-12` is a redirect to `/lessons`. No screen draws a road or a star map. `STATE.md:208` still says one exists; it does not.
- Lessons (`app/lessons/page.tsx`, 230 lines) is a list: one "Up next" stage with its tap, then five open sections, one a trait, three rows each. 1,911px tall at 390.
- The winding road Today once carried (`PathRoad`, DECISIONS #141, line 168) is gone from the code: #257 and #269 replaced it in September. This clone is shallow, so its file cannot be recovered here.

### 1.2 The data, exactly

```ts
// content/traits.ts:19, :21, :84
type TraitId = "pause" | "fillers" | "repairs" | "pace" | "range"
TraitDef { id, name, skill, unit, unitOne, what, why, distinction, howTo: string[3], walkthrough?, move }
TRAITS: TraitDef[5]           // in that order

// content/lessons.ts:28, :36, :162
LessonPractice { topicId, prompt, tips: string[3], mods?: ["no-notes"] }   // the mod on the third only
Lesson { id, trait, title, blurb, art: "/lessons/<id>.svg", practices: LessonPractice[3] }
LESSONS: Lesson[15]           // three a trait, in TRAITS order
lessonById(id) :171 · lessonFor(lesson, pool) :198 · settledPrompt(lesson, i) :208 · lessonsForTrait(trait) :213

// lib/client-data.ts:380, :429, :246
RepSpine { id, created_at, lesson_id, stars, ethos_index, mode, scorable? }   // every recording the account holds
fetchRepSpine(): Promise<RepSpine[]>        // paged 1,000 at a time
heldSpine(): RepSpine[] | null              // the last read, so a tab opened again draws in its first frame

// lib/lesson-progress.ts
practiceLessonId(id, n) :21  -> "lesson:<id>:<n>"    parsePracticeId(stored) :26
lessonProgress(rows): Record<lessonId, 0..3> :49      // distinct practices; a row with scorable === false is skipped
nextPractice(lesson, done) :67 = min(done + 1, 3)

// lib/lesson-up-next.ts
upNextLesson(done, focus) :21 -> Lesson | null        // null once all fifteen are done
FOCUS_ASIDE :46 = "Your focus" · traitForSaid(said) :54 · lastReadings(rows) :80 -> { trait: number in its own unit }

// lib/path.ts:151
starsByLesson(rows) -> best 0..3 for each stored id, so it already works on "lesson:<id>:<n>"

// lib/rep-config.ts:419, resolved and clamped to 1..3 at :320-356
repHref({ lesson, q, back }) -> /rep?lesson=<id>&q=<n>&back=...
```

There is no progress table: progress is derived from `lesson_id` on stored recordings (DECISIONS #269, line 393).

### 1.3 The mapping

| On the path | From | New work |
|---|---|---|
| Unit banner, one a trait (5) | `TRAITS[i].name`, `lastReadings()[trait]` with `unit`/`unitOne`, "Your focus" when `focus === trait` | the banner itself; a one-line unit title if wanted (no field holds one) |
| Node, one a lesson (15) | `LESSONS[i]`, its glyph `art` as a mask (one colour, so white on the node's fill works) | the round key |
| Ring of three round a node | `lessonProgress(rows)[id]` | a segmented ring. `components/Ring.tsx` draws one arc; `components/ui/SegmentBar.tsx` draws three bars |
| The current node and its bubble | `upNextLesson(done, focus)`; "Start" or "Carry on" as `LessonCard.tsx:241` | the bubble |
| Tap on a node | `/lessons/<id>` today, or a sheet or popover holding the same words | the popover, if chosen |
| The banner's book button | `/practice/<trait>` exists: name, why, how, example, practice, after (`app/practice/[trait]/page.tsx:56`). Only Cmd-K and one fallback open it now (`lib/commands.ts:83`, `lib/trait-sheet.ts:78`) | a door to it |

**Node = lesson, never node = practice.** A practice has no title, only its topic's prompt ("The worst job you've ever done"). The 45 practices use 20 topics (15 of them twice, 5 three times), and six change for the school pool (`content/lessons.ts:113-122`).

**The one missing function.** `lessonProgress` builds the set of practices done (`:52-60`) and returns only its size (`:62`). A ring that lights the right segments needs the set. The size is not always "the first n": after a take of practice 1 too short to score, the quiet link still goes on to practice 2 (`lib/way-on.ts:43-52`, `app/rep/page.tsx:4269-4285`), so practice 2 can count while 1 does not. The lesson page already gets this wrong today: it ticks `n <= done` (`app/lessons/[id]/page.tsx:239`). `app/rep/page.tsx:3822-3831` works the missing one out by hand.

**Length.** Fifteen nodes and five banners at the prototype's sizes come to about 2,000px, the length of today's list. By arithmetic, 45 practices at one a day last about six weeks. After that `upNextLesson` returns null and the page offers nothing.

### 1.4 The locking rules today

**There are none.** Any lesson opens in any order, on any plan.

- DECISIONS #257 (line 369): "There is no fixed order any more and no gate". #269 (line 393): "you choose them".
- No Premium gate on a lesson: the third practice's harder setting is always the free one (`content/lessons.ts:52-53`, `lib/rep-config.ts:328-334`).
- The lesson page offers only the next practice (`app/lessons/[id]/page.tsx:125, 308-321`). `/rep?lesson=x&q=3` opens the third without a check (`lib/rep-config.ts:323-327`).
- `unlocksAt` (stars) gates only the old road's seven units (`lib/path.ts:70-148`), which no tab shows.

`upNextLesson` walks: a started lesson in the focus trait, any started lesson, the first unfinished in the focus trait, the first unfinished. So a lock across the whole road would contradict it for anyone whose focus is not Pausing: it sends them to a node further down. A lock inside each unit would not. Moving the focus trait's unit to the top also settles it: the lit node is then the first unfinished one going down, except when a later lesson is part way.

**What the redesign should do.** No locks. Unstarted nodes wear their unit's colour or a quiet one, grey is kept for "not read yet", done nodes are marked earned, and the current one wears the ring and the bubble. An earlier page of glossy pictures made a first-time user think she had to pay for the lessons (`app/lessons/page.tsx:27-29`, `components/lessons/LessonCard.tsx:18-23`); a road of grey padlocks risks the same reading.

### 1.5 The fifteen, in path order

| # | Trait | id | Title | Blurb |
|---|---|---|---|---|
| 1 | Pausing | the-landing | Finish, then go quiet | Finish your sentence, then stay silent for a second or two. |
| 2 | | inside-or-after | Pause between sentences | Pause at the end of a sentence, not in the middle. |
| 3 | | the-long-one | The two-second pause | Hold a two-second pause, then hear how calm it sounds. |
| 4 | Fillers | the-cold-open | Your first sentence | Plan your first sentence. Most ums happen in the first five seconds. |
| 5 | | closed-mouth | The closed mouth | Close your mouth between sentences. An open mouth says um on its own. |
| 6 | | the-crutch | The word you overuse | Everyone overuses one word, often "basically" or "literally". The recording finds yours. |
| 7 | Sentence restarts | finish-it | Finish it anyway | Finish the sentence you started, even if a better one comes to mind. |
| 8 | | know-the-landing | Know how it ends | Know where your sentence ends before you start it. |
| 9 | | or-rather | Fix it after | Said it wrong? Finish, then fix it in a new sentence. |
| 10 | Pace | room-to-land | Let it sink in | Give your main point a second to sink in before you move on. |
| 11 | | one-gear-down | Slow your main point | Slow down only for the sentence that matters most. |
| 12 | | change-gear | Change speed once | Change your speed at least once. One speed the whole time sounds memorised. |
| 13 | Variety | name-it-once | Name it once | Say "my new phone" once, then just "it". |
| 14 | | short-and-concrete | The actual thing | Name the actual thing: "my charger", not "that thing". |
| 15 | | second-pass | Same idea, new words | Coming back to an idea? Say it in new words. |

Titles run 12 to 23 characters, so each fits one line of a popover.

### 1.6 Today and Lessons are two systems

- Today's practice comes from `choosePractice` (`lib/next-practice.ts:88`): the weakest trait's walk through 1,645 items (`content/path.ts:191`), filed as `topic:<id>` (`lib/rep-config.ts:276`).
- Day one is the old road's first piece, filed as `f1` (`app/page.tsx:564, 601, 632-637`; `app/welcome/page.tsx:262-265`).
- Neither moves a lesson. Someone who only ever taps Start on Today has 0 of 45 on Lessons for ever.

If the path is the front page, either Start on the path must BE today's practice (`repHref({ lesson, q })`), or the path must say it is separate. That is a product choice, not a style one, and it also moves the reminder and Cmd-K, which open the same practice as Today (`lib/next-practice.ts:80-86`).

### 1.7 Where a longer road could come from

`ANGLES` (`content/path.ts:53-124`) holds twelve short titles for each trait, sixty in all ("The full stop", "Pause after your first point"), with tips and topics behind them. They would make a 60-stop road without new copy. The catch: a take of one is stored as `topic:<id>` with no item id, so nothing records which angle was done. That needs a stored id from the day it ships.

Two older sets also remain, and neither is the path: `UNITS` (`lib/path.ts:70`, seven units, 27 pieces in `lib/drills.ts` and 2 boss) still feeds day one, `/lesson/[unit]`, `lib/portfolio.ts`, `lib/progress.ts` and You's badge links (`lib/achievements.ts:113-177`).

### 1.8 The prototype's road against the data

| The prototype draws (`app/workbench/feel/Feel.tsx`, `UNITS`, `Road`, `Tabs`; still being edited) | What the data says |
|---|---|
| Fillers first, then Pausing | The arrays start with Pausing. Order by focus, or keep the fixed one and scroll to the current node |
| "Say it without the um" under the unit's name | No field holds a unit line. Five new strings |
| A boss node ending the unit | One boss a week for the whole account (`lib/boss.ts:85-106`), never one a trait |
| "Today's practice, 3 of 3" on the current node | Today's practice is not a lesson's practice (1.6) |
| "Not there yet" and "Jump here" on later nodes | No rule like it exists; every lesson is open |
| Four tabs: Road, Practice, Log, You | Five tabs in one list, `lib/tabs.ts:16-22`, read by the bar, the swipe, the push, tab places, Cmd-K and keys 1 to 5 |
| Tab pictures with no words | Words came back under the marks because icons alone "name nothing a first-time user can guess" (`components/Nav.tsx:367-376`) |
| Its own scrolling area inside a fixed frame | The app scrolls the page itself. Tab places, tap-to-top and the header's title read `window.scrollY` (`components/Nav.tsx:182-206`, `components/ui/ScreenHeader.tsx:145`), and the swipe's pictures are put at the same places (`components/TabSwipe.tsx:213`) |
| A coin count at the top | The owner's markup took coins and the Shop's link off You (#317, DECISIONS line 489) |

---

## 2. What a press does today

Held with a mouse and read back in Chromium:

| Thing | Down | Up |
|---|---|---|
| `.press` button (`app/globals.css:1219, 1247, 1265`) | scale 0.97 and a veil (white 16% on ink) in 60ms | a critically damped spring |
| `.press.card` | scale 0.985, its shadow goes | the same |
| `.press-row` rows (Settings, Lessons, Log, badges) | the row lights, 8% ink (`:5565-5571`), no movement | fades over 420ms |
| `.home-mode` rows (Today) | lights in its tone's wash (`:7067-7080`), no movement | fades |
| Anything, with less movement or lite graphics on | **no movement at all** (`:1271`), only the veil | nothing |

- It is CSS `:active` only. There is no pointer listener behind it except the tab bar's (`components/Nav.tsx:279-365`).
- On these pages only the tester's code boxes have a lip: `rounded-control border-2 border-b-4` (`app/tester/page.tsx:285`). The recipe already lives next door: the introduction's answers have the same edge and do go down (`active:translate-y-0.5 active:border-b-2`, `app/welcome/page.tsx:1446`), as does the tester's felt check (`components/tester/FeltCheck.tsx:45`).
- `TapTick` (the haptic in Safari) works on buttons only, never on links (`components/ui/TapTick.tsx`, `lib/tap-tick.test.ts:98`). Today's Start, Lessons' Carry on and Practice's Start are links.

**Who has less movement on:** iOS Reduce Motion, the Settings switch, and lite graphics. Lite turns itself on for iPhones that draw at 2x (SE, XR, 11 and older), phones reporting 3 GB or less, after a lost WebGL context, and after a "crash" (`lib/graphics.ts:49-52, 84-97, 152-171`). If the new press is written under the old rule, all of those people press buttons that do not move.

**A bug that spreads it.** Each page puts up an "alive" mark in the head (`lib/graphics.ts:169`) and takes it down on `pagehide`, but that listener is added only once React has run (`components/Theme.tsx:75`). Leave a page before then and the next page reads a crash: lite and less movement from then on, until someone changes it in Settings. Reproduced here: three pages in a row, the second left early, and the third came up `data-graphics="lite" data-motion="reduce"`, `ethos.lite = "crash"`. The first-run redirect was already patched for it (`lib/walk-boot.ts:75`); nothing else is. The fix is to add the `pagehide` listener in the boot script itself. It also means any screenshot script that moves between pages quickly is photographing the lite app.

---

## 3. The kinds of pressable things

217 tags in 56 files that make these pages (215 without two hidden username fields). About 25 recipes. Section 10 lists every one.

| Kind | Count | Where it is written | What it should become |
|---|---|---|---|
| Text link (`.text-link`, `FOOT_LINK`, `INLINE_LINK`, underlined words) | 48 | `app/globals.css:876` and local strings | inside a sentence it stays text; standing alone it is the quiet key |
| Ink pill, `ACTION_CLASS` | 36 | `lib/ui.ts:34-37` | the primary key, one file |
| `LinkRow` | 21 | `components/settings/Rows.tsx:118` | the flat row that lights, one file |
| `ActionRow` | 13 | `Rows.tsx:165` | the same row |
| Field | 13 (2 hidden) | `lib/ui.ts:99` `INPUT_CLASS`, `components/AuthForm.tsx:800` | 2px edge |
| Other rows inside a settings group | 11 | `group-row press-row ...` | the same row |
| Grey 44px pill with a 1px edge | 10 | `games:519`, `ErrorState.tsx:43`, `settings/data:516,519,601,604`, `settings/account:231,240`, `GuestSignOut.tsx:89,98` | the secondary key; the last one of each pair is the danger key |
| `Toggle` | 9 | `Rows.tsx:57`, `app/globals.css:5574` | flat switch |
| Open rows that light | 7 | Lessons, Log (a button or a link), badges, More badges, older recordings, See all | one row rule |
| Back | 6 | `components/ui/ScreenHeader.tsx`, `components/MarketingBack.tsx`, Today's own `:783` | one back key |
| Card that is a button | 5 | `games:597,601,672`, `you:1292,1306` | 2px edge and a lip |
| `.home-glyph` | 3 | Today | round icon key |
| `.home-start`, `.home-another`, `.home-mode` | 2 each | Today | key, quiet key, row |
| Sage pill | 2 | `shop:351, 371` | a "good" key |
| Google 2, Apple 1 | 3 | `components/AuthForm.tsx:698`, `components/AppleButton.tsx` | same height and corner, their own colours |
| One of a kind | the rest | You's Save, pencil, Add your name, Explore, plan door, gear; Avatar's coins; Profile's terracotta Save; tester's two; Done on a sheet; Undo on a toast; the arrow pill | folded into the kinds above |

The cheap half: `lib/ui.ts` changes 36 taps and `components/settings/Rows.tsx` changes 43 rows and switches. The slow half is the text links and the one-offs, each written where it stands.

---
## 4. Route by route

Each table reads top to bottom. "New" is what the redesign has to do there.

### 4.1 Today, `/` (`app/page.tsx`, 922 lines; 1,058px tall)

| Block | Where | Now | New |
|---|---|---|---|
| Bar: avatar coin, streak chip | `app/page.tsx:667-717`, `components/home/AvatarCoin.tsx:19`, `.today-earned` `globals.css:3858` | 44px coin left, a 36px sage chip right that is not a tap | flat stat row; the coin and the chip are icon keys or plain text, never half of each |
| Date and "Hi, name" | same; fitted to one line `:322-362` | 34/800 large title | keep or drop for the stat row |
| "Your numbers didn't load." | `:721-725` `ErrorLine` | one grey line, Retry, email us | the one inline error |
| Practice card | `components/home/HomeHero.tsx:193-332` (435 lines), `.home-hero` `globals.css:6547` | 350x398, radius 28 (37.8 in Chromium), gradient, glow and shadow in the trait's colour (`:6597-6623`) | flat family colour, no gradient, no glow |
| Start | `HomeHero.tsx:288`, `.home-start` `:6956` | a link, 310x48, pale tint, drop shadow | the key, on a colour |
| Another topic | `:322`, `.home-another` `:6926` | 44px text on the card | the quiet key |
| Spin, difficulty | `:292, :304, :396`, `.home-glyph` `:6978` | 48px glass circles | round icon keys |
| Way back from the roulette | `app/page.tsx:777` | `screen-bar-back press arrive -mb-3 -ml-2.5 mt-1` | the one back key |
| Difficulty list | `components/ModPicker.tsx:78` | grouped rows | flat rows with a check |
| Hostile Q&A, Weekly boss, a waiting take, a kept take | `components/home/ModeRows.tsx:75-117`, `.home-mode` `:7044` | open rows 350x81, 72px mark, no edge or fill | the one row rule (see the owner's words, section 6) |
| Tester's tile | `app/page.tsx:839-850` | testers only | the same row rule |
| Freeze note | `:857-869` | a line with the freeze mark | flat, as is |
| Two figures | `components/home/TodayFoot.tsx:20-55`, `.home-foot` `:7209` | 24/800 numbers on the ground | flat stat boxes if kept |
| "N recordings live only in this browser." | `:885-894` | a sentence and a link | keep |
| Toasts, AI consent, paywall, price drop | `:900-919` | shared overlays | other part |

**Data:** `fetchReps` (90 newest), `fetchRepSpine`, freezes, profile, plan and price drop, kept and waiting takes, the device's clock, the person's topic pool.
**States:** reading (neutral card), first ever ("Your first recording"), not spoken today, spoken today ("One more", with the trait chip, tactic, spin and difficulty), back after a gap ("Welcome back"), roulette, difficulty open, failed read, guest.
**Tied to the recorder:** the card, its glyph, lead and topic fly into the recorder's card by shared view-transition names (`HomeHero.tsx:197, 234, 278, 432` and `components/rep/TopicCard.tsx:386, 419, 430, 454`; `globals.css:7382-7424`). Restyle both or Start jumps.
**Dead:** `app/page.tsx:24` imports `TopicRoulette` and never uses it. `components/home/HomeCards.tsx` is used only by the workbench.

### 4.2 Lessons, `/lessons` (`app/lessons/page.tsx`, 230 lines; 1,911px)

| Block | Where | Now | New |
|---|---|---|---|
| Title, "N of 45 practices" | `:124-140` | large title and one quiet line | stat row or a progress bar |
| Up next | `:153`, `components/lessons/LessonCard.tsx:237-288` | `HeroStage` 350x160 with shadow, arrow pill 350x48 | goes: it is the current node and its bubble |
| Five sections | `:157-193` | `section-head` with the trait's 8px dot, "Your focus", the last reading | five unit banners |
| Fifteen rows | `LessonCard.tsx:154-214` | `press-row relative -mx-5 flex items-center gap-3.5 px-5 py-3 focus-visible:-outline-offset-3!`, 390x68, 44px glyph tile, three 4px bars, chevron | fifteen round keys |

**States:** reading (grey stage, held lines, bars invisible), failed (no stage, no bars, one line), all done (no stage and nothing in its place), focus set or not.
**Tab title:** none of its own; the browser shows the site's default. Lessons, one lesson, About, Forgot and Reset all do.

### 4.3 One lesson, `/lessons/[id]` (353 lines; 844px, no tab bar)

| Block | Where | Now | New |
|---|---|---|---|
| Tinted stage, back link, glyph | `:152-184` | trait wash with a 24px arc of ground, glyph 120 to 176px | flat colour header, or the popover replaces the page |
| Trait chip, title | `:185-188` | solid tone chip, 26px title | keep |
| Your number | `:196-217` | the trait's last reading | keep, flat |
| Blurb | `:219-223` | one sentence | keep |
| The three practices | `:234-295` | a plain list: 32px numbered squares, a check when done. **Not tappable** | three rows or the ring's three parts |
| Start / Practice N of 3 / Run it again | `:306-344` in `FooterShelf` | `ACTION_CLASS`, exactly 16px off the foot | the key on a flat foot |

**States:** reading (a grey button with no words), failed (line and retry in place of the button), none, part way, done ("Encores count too."), not found.
**Who links here:** the results' way on (`lib/way-on.ts:54`), a stored recording (`app/rep/[id]/page.tsx:346`), the recorder's way back (`app/rep/page.tsx:4012, 4268`), You's trait sheet (`lib/trait-sheet.ts:78`), Cmd-K's fifteen rows (`lib/commands.ts:73`). If the page goes, the address must still open that lesson on the path. The service worker also stores `/lessons` and the fifteen glyphs by name (`public/sw.js:41-62`).

### 4.4 The unit screen, `/lesson/[unit]` (153 lines)

One `LessonScreen` with a title, a line and three tactics (`:78`). Only the unit `filler` has the words (`lib/path.ts:84-92`), so every other id is a 404 (`:61`). Reached from day one only. Fold it into day one or the first node's popover.

### 4.5 Practice, `/games` (`app/games/page.tsx`, 680 lines; 1,130px)

| Block | Where | Now | New |
|---|---|---|---|
| Weekly boss stage | `:304-359` | `HeroStage` 350x186, Demos 132 with a clock, the week's topic, "Done this week" in sage | flat colour card |
| Start / Again | `:360-366` | ink pill 350x48 | key |
| Your game scores | `:375-382` | `press inline-flex min-h-11 items-center rounded-tap px-3 text-link text-stone-500` | quiet key |
| Free: Q&A, Hostile Q&A | `:391-420`, `GameTile` `:543-609` | `press game-card card flex min-h-[124px] flex-col p-3 text-left`, 169x127 | a card that is a key: 2px edge and a lip |
| Upload a recording | `WideTile` `:670-679` | 350x56 | the same, one line |
| More games, PREMIUM | `:426-429` | head and chip | keep the chip's word, flat |
| Today's free Premium game | `:463-483` | a wide tile, "Free today" | the same card |
| The rest of Premium | `:491-526` | one flat card, rows that are not doors, one grey pill "Unlock" | flat list, then the Premium key |

**Data:** profile (plan), 90 newest recordings, game rounds, the device's clock.
**States:** plan unknown (three grey blocks), plan failed (line and retry), free, free with today's game spent, Premium (a grid of tiles), rounds failed (tiles without their level), boss done or not, first visit of the week (Demos springs in).

### 4.6 Log, `/history` (`app/history/page.tsx`, 409 lines; 1,150px)

| Block | Where | Now | New |
|---|---|---|---|
| Daily / Games | `components/log/LogSwitch.tsx`, `components/ui/Segmented.tsx:81`, `.segmented` `globals.css:5618` | sliding thumb with a shadow, 173x40 each | flat switch |
| The Ethos number and its line | `:279-287`, `components/log/LogStage.tsx:45-146` | `HeroStage`, 72px number, change pill, one line with no axes | flat colour, or the number on the ground |
| Waiting take and Delete | `:290-321` | a row and a text link | row rule |
| Recordings N | `:332-366`, `components/log/LogRow.tsx:72` | `log-row press-row grid ... py-4` with 1px rules, 350x78 to 100 | 2px rules, the row rule |
| Older recordings, Premium | `:368-388` | `press-row flex min-h-13 w-full items-center justify-between gap-3 border-t border-hairline py-3 text-left` | the row rule |
| Games side | `components/log/GamesLog.tsx:75-118` | two lists or two empty lines with a "Practice" link 53x16 | the same rows; the empty lines need a real tap |

**States:** reading (skeleton at the landed heights), failed, empty (stage says the first recording starts the line, then an ink pill), one recording (Demos), many, free window, Games empty, Games failed (`ErrorState`), a take just landed (its row arrives).

### 4.7 You, `/you` (`app/you/page.tsx`, 1,436 lines; 1,822px)

| Block | Where | Now | New |
|---|---|---|---|
| Gear | `:1177-1193` | 24px icon in 44px, scales | icon key |
| Say it better | `components/say/SayCard.tsx:59-122` | `card elev-2 relative mt-5 overflow-hidden p-5`: N of M, a bar, the test as an ink pill, "See all" row | flat card, one key; the clip on its corners would cut a lip |
| Who you are | `:636-800` | `card mt-3 p-5`: photo 64, name, level, square 8px XP bar, three stats | flat, a round bar 12 to 16px, three stat boxes |
| Name edit | `:642-680` | field, a grey pill without an edge, Cancel text | field and two keys |
| Save your progress (guest) | `:805-822` | `card mt-3 p-5`, ink pill, text link | flat card, two keys |
| The road | `:836`, `:1275-1327` | `card press mt-7 flex min-h-11 items-center gap-3 p-4 text-left`, 350x93 | rename or fold in: a second thing called the road beside a path |
| Trait levels | `:848-946` | five rows that scale (`press -mx-2 flex min-h-11 w-[calc(100%+16px)] ...`), a level and a 40x6 bar, "4 more traits" | the row rule, one set of rows |
| Earned | `:959-1051` | seven badge rows 350x63 on the ground, a fold | badges as pictures; all seven open one of four old-road pieces (`lib/achievements.ts:113-177`) |
| Plan | `:1061-1133` | six variants: checkout return, failed, skeleton, plan card, code, free door (`DOOR_CLASS` `:109`, a grey 12px-corner row) | one flat row or card |
| Trait sheet | `:1350-1436` | `elev-3 w-full max-w-[430px] rounded-t-sheet bg-raised px-6 ... pt-2` | flat sheet, 2px top edge |

**States:** reading (every line held at its height), failed (header and one line), guest, free, Premium (nine traits), code, XP read failed on its own, name save failed, checkout return, price drop.

### 4.8 Shop, `/shop` (`app/shop/page.tsx`, 406 lines; 846px)

Balance beside the title (`:196-232`), "One coin for each day you speak." (`:237`), a note card after a purchase (`:243-249`), four cards `card p-4` with 56px art (`:284-402`). A card ends in one of four ways: Buy (sage pill `:371`), Wear it / worn (sage outline pill `:351`), how far off the price (`:385-397`), or nothing (freezes full).
**New:** flat cards, the price ON the key, bought and worn as a pressed-in key.
**States:** reading, failed (`ErrorState` `:252`), affordable, short, owned, worn, full, buying.
**Doors:** the picture chooser (`components/picture/PictureChoices.tsx:57`) and Cmd-K (`lib/commands.ts:66`). Nothing on You.

### 4.9 Settings (15 pages, 2,815 lines, and `components/settings/*`)

- **Thirteen pages are rows from `Rows.tsx`** (242 lines) and `AnswerPicker.tsx`, with a few extras inside them (Appearance's three-way switch, Notifications' time, Help's unfolding questions, Profile's name field): `Section` `:26`, `Toggle` `:57`, `InfoRow` `:89`, `LinkRow` `:118`, `ActionRow` `:165`, `PickerMark` `:205`, `CheckMark` `:225`. One file moves nearly all of it.
- **The look:** `.group-head` capitals 11/700 (`globals.css:5475`), `.inset-group` (`:5491`: surface fill, radius 16, **overflow hidden**, no edge), `.group-row` 48px (`:5504`), 1px rules.
- **Email and password** use `card elev-2 mt-5 p-5` forms (`app/settings/account/email/page.tsx`, `password/page.tsx`).
- **Five confirms open inside the page** with two equal grey pills, one with red words: `app/settings/account/page.tsx:220-249`, `app/settings/data/page.tsx:506-524` and `:554-613` (type DELETE), `components/settings/GuestSignOut.tsx:83-107`, `app/tester/page.tsx:517-541`.
- **Account deleted:** `app/settings/data/page.tsx:365-387`, centred text and two links.
- **Guest:** `components/settings/SaveProgress.tsx:12`, `card elev-2 mt-5 p-5`.

**New:** white groups with a 2px edge and 2px rules, rows that light, one flat switch, and one confirm popup with a danger key for all five.

| Page | Rows it draws | States |
|---|---|---|
| `/settings` (215) | the profile row with your picture; Account, Notifications, Plan; Practice, Appearance, Accessibility; Privacy and data, Help; a tester's door; sign out; About, Terms, Privacy (`:122-215`) | guest, signed in, values still being read |
| `profile` (144), `profile/goal` (24) | name with a Save (`:121`, terracotta words), picture, goal picker | reading, saving, name or profile failed |
| `account` (278), `email` (103), `password` (140) | email, password; Apple and Google linked or not; sign out of all devices | reading, guest, linked, confirm open |
| `notifications` (511) | daily reminder switch, its time, quiet hours. Two pages in one file: the web's and the app's | off, on, failed to turn on, not allowed |
| `plan` (297) | the plan, See Premium, manage | free, paid, from a code, updating, reading, failed |
| `practice` (84), `practice/focus` (25) | focus; start with video, think time; calibrate the camera score | |
| `appearance` (78), `accessibility` (132) | theme (three-way switch), lite graphics; larger text, contrast, reduced motion, sound, haptics | |
| `data` (640), `data/stored` (40) | what Ethos keeps, privacy policy; the AI services' yes; the download; delete recordings; delete account | busy, failed, confirm open, account gone |
| `help` (104) | email us, report a problem; five questions that unfold (`:78`, `summary`); what's new; what Ethos is | plan read failed |

### 4.10 Sign in and its links

`components/AuthForm.tsx` (865 lines) draws `/signin` and `/signup`.

| Block | Where | Now | New |
|---|---|---|---|
| Shell: back, title, line | `:736-764` | large title on the ground | keep |
| Card round the form | `:479` | `card elev-2 ... p-5`, 350x380 | drop the card: fields and keys on the ground |
| Apple | `:483`, `components/AppleButton.tsx:147` | Apple's own rules for title size, logo and edge | same height and corner; its rules hold |
| Google | `:492-514`, `GOOGLE_BUTTON` `:698` | white, 1px #747775 edge, 48px pill | 2px edge and a lip in the allowed colours |
| "or" | `:524` | a rule and a word | 2px rule |
| Fields | `LABEL_CLASS` `:790`, `FIELD_CLASS` `:800` | 48px, 1px edge, surface fill | 2px edge |
| Password outline | `components/NewPassword.tsx:71, 112-139` | an SVG that closes as you type, `RADIUS = 12` in code | redraw to the new corner |
| Note, error | `FormNote` `:810`, `FormError` `:830` | `mt-4 rounded-control border border-edge bg-surface px-4 py-3 text-caption leading-relaxed text-rust` | the one inline error |
| Submit | `:634` | ink pill | key |

**States:** no server set up `:321`, too young `:338`, link sent `:349`, account exists, wrong password, offline, busy.
`/auth/forgot` (121 lines, `card elev-2 mt-6 p-5` `:89`), `/auth/reset` (209, form `:171`, expired `:128-162`), `/auth/callback` (406: signing in, done with Demos 140, Google did not link, Google taken, half an account, expired; six of its seven endings carry an ink pill 320px wide, `:225-301`).

### 4.11 Tester, active, marketing, errors

- **`/tester`** (545 lines): code, consent, joined (`intro-stage tone-mint` `:433`, Demos 280), leave (`:517-541`). Its code boxes already have a lip (`:285`). Its Leave button is written by hand (`:525`).
- **`/active`** (586): the owner's own page, 404 for everyone else. Plain cards; it only needs the new tokens.
- **`/about`** (222; 2,606px): reuses the Log's stage and the pause bar as samples, so it changes with them. `/terms` (149; 2,342px), `/privacy` (483; 7,509px): plain text, one lifted card on Privacy (`:159`), `TermsBilling`'s table card.
- **`app/not-found.tsx`** (Demos asleep, 140), **`app/error.tsx`** (words, ink pill, two text links). There is no `loading.tsx` and no `global-error.tsx`.

---

## 5. The parts every page shares

| Part | Where | Now | New |
|---|---|---|---|
| Tab bar | `components/Nav.tsx:377-447`, `.nav-glass` `globals.css:4901`, `--nav-h: 64px` `:1187` | a floating blurred capsule 350x64, a well that follows the finger, five marks with words 11/600 | flat bar, 2px top line, the current tab in a tinted box. The slide along the bar goes or is rebuilt |
| Places that hold its height | `--nav-clear` in 22 class strings, Today's card `:6579`, `.home-foot` `:7213`, `.toast-dock` `:7784` | | set the token once |
| Swipe between tabs | `components/TabSwipe.tsx` (579), `lib/tab-swipe.ts`, `lib/tab-stand-in.ts` | pulls in a picture of the next tab; moves `.nav-well` (`:498`, skipped when it is missing) | keep |
| Page push | `components/PageTransition.tsx` (191) | 24px slide; `overflow-x-clip` so sticky things stick (`:162-185`) | keep |
| Header | `components/ui/ScreenHeader.tsx` (268), `.screen-bar` `:5087`, `.large-title` `:5234` | 44px bar, frosted, the title shrinks into it | solid bar, 2px line when scrolled |
| Stage | `components/ui/HeroStage.tsx:132` | `intro-stage tone-sky practice-stage hero-stage elev-2 flex min-h-[160px] flex-col p-5`: radial light, floor band, shadow | flat colour. Also on `/boss` and About |
| Inline error | `components/ui/ErrorState.tsx:71` `ErrorLine` | 13px grey words and a link; 23 uses, 20 of them on these pages | one flat row with a key |
| Block error | `ErrorState.tsx:22` | `card p-4`, a grey pill; 5 uses, 3 of them here (`GamesLog.tsx:68`, `shop:252`, `active:104`) | the same thing, bigger |
| Empty | `components/ui/EmptyState.tsx` | nothing imports it | delete or use it |
| Waiting | `.skeleton` `:2379` | grey blocks with a sweep | keep, new corners |
| Chevron | `components/ui/Disclosure.tsx` | 28 uses, 14 of them here | keep |

**What floats at rest** (elements with a shadow): Today 4, Lessons 3, one lesson 0, Practice 8, Log 5, You 7, Shop 9, Settings 3, sign-in 1. Blur sits behind the header and the tab bar on all five tabs.
**Grain:** a noise layer covers the whole app at 3.5% in light, 2% in dark (`globals.css:1110-1123`, z 60). It will sit on every flat colour.
**Corners:** Chromium draws the five radius tokens 1.35 times larger, as superellipses; a browser without `corner-shape` does not (`globals.css:8056-8108`, `lib/corners.test.ts`). A 16 measures 21.6 in our screenshots.

### Trait colours

`globals.css:3401-3511`. White on the light solids: Pausing 5.48, Fillers 4.70, Sentence restarts 4.10, Pace 4.71, Variety 5.59. `--tone-ink` works as a lip in light (1.7 to 2.0 against the solid). **In dark it is lighter than the solid** (#72a3d6 to #c6daee), so a lip needs its own token. Dark tones were muted on purpose after a tester said the colours were "too bright" (`docs/refs/feedback/2026-10-25-dark-tabs.md:20`). White on the prototype's own colours: violet 4.58, go 4.72, pink 3.93, red 3.72, leaf 3.09, teal 3.02, amber 2.52, fire 2.36, gold 1.73. The current tests ask for 4.5.

---

## 6. What the owner has already said about these screens

From `DECISIONS.md`. The brief beats all of it, but these are his words about these exact things:

- Lines 168, 195, 196 (August): the winding path was his ask ("duolingo's long winding path on the first screen makes people want to reach the end"), then "home page is do the next lesson plus a mini path", then gates ("lock it behind a giant door, a gated vibe"). September's #257 (line 369) took the order and the gates out.
- Line 489, #317: Lessons lose their descriptions; coins and the Shop's link come off You; the tab bar floats.
- Line 907, #486: "Total stars is a useless feature remove it". `lib/total-stars.test.ts` bans a sum of stars on any screen. A lesson's own 0 to 3 is allowed. Line 947, #506: rows of stored 1-star takes were the thing he found discouraging. So the ring counts practices done, not stars.
- Line 935, #500: "I don't fuck with all the cards on the homepage". Today's two games lost their boxes for it. Edges and lips on them bring boxes back.
- Line 1053, #559 (10 December): "that circle around the large icon kinda sucks. Also the lesson icons still look like shit." The glyphs were redrawn after it, in one colour. A path puts each of them in a circle.
- Line 905, #485: You is "all one nice card", with no Demos on it.

---

## 7. What tests and scripts hold in place

128 of 348 test files read source text, and 44 name `app/globals.css`. These fail on day one for these pages:

| File | Pins |
|---|---|
| `lib/tap.test.ts:56-234` | pills (`rounded-tap`), ink, 48px, `transition-colors duration-200 ease-out`, no colour in the class; `.home-start` twice; the arrow in exactly three files |
| `lib/hero-stage.test.ts:32-157` | one `HeroStage` each on Lessons, Practice and Log; You's card class; the stage's class; no fill, edge or shadow under Today's card; no trait wash or ink in nine tab files; the 8px dot; `LessonArt size={44}` |
| `lib/lesson-up-next.test.ts:105-134, 221-237` | one `<UpNextCard`, one arrow tap, "Your focus" markup |
| `lib/today-colour.test.ts` | contrast of each family, and that a tone is only used in its listed forms (`:349-440`) |
| `lib/tabs.test.ts:23`, `lib/tab-swipe.test.ts:32`, `lib/commands.test.ts:153` | the bar matches the one list, and the list has five |
| `lib/corners.test.ts` | every class with a radius token is in the corner block |
| `lib/css-readers.test.ts:41-50` | no class in `globals.css` without a user |
| `lib/type-scale.test.ts`, `lib/type-floor.test.ts`, `lib/motion.test.ts:190-205` | no new bracketed sizes, nothing under 11px, no `duration-N` in a class |
| `lib/way-out.test.ts` | which screens hide the bar and how each is left |

Scripts: `check-lessons.mjs` (fifteen `main a[data-lesson]`, one tap, Start 16px off the foot), `check-today.mjs` (the games end at 734), `check-swipe.mjs` and `check-nav.mjs` (`.nav-well`, `.nav-glass`), `check-apple.mjs` (at most three lines of capitals a screen, `:131-178`), `check-taps`, `check-targets` (44px), `check-colour`, `check-corners`, `check-gaps`.

---

## 8. What will break or bite

1. **Less movement means no press.** See section 2. The new press has to stay under `data-motion="reduce"`: down at once, up at once.
2. **Leaving a page early turns on lite graphics for good** (`lib/graphics.ts:152-171`, `components/Theme.tsx:75`). It also makes fast screenshot runs lie.
3. **Two systems of practice** (1.6). A path on the front page that Start does not move is a broken promise.
4. **Links are the main taps.** Start, Carry on and most Starts are `<Link>`: they move on release, and `TapTick` cannot sit in them.
5. **A 4px lip makes 48 into 52.** Today's card is cut to 376 (`globals.css:6575-6582`), its foot to 734 (`:7209-7234`), and `check-lessons` wants 16px under Start.
6. **`.inset-group` clips** (`:5491`), and so does the Say card (`SayCard.tsx:59`): a lip inside either is cut off.
7. **Today and the recorder share four moving parts** (4.1).
8. **The stage reaches past the tabs.** `HeroStage` draws Lessons, Practice, the Log and its skeleton, `/boss` and About. Its `.intro-stage` ground also draws the tester's joined screen and the introduction.
9. **Unknown is not zero and not locked.** While the log is read, a path must not draw grey nodes that look shut (`app/lessons/page.tsx:116-117`).
10. **Capitals.** Duolingo's buttons and banners are capitals. Here only three small label classes are (`.label-data` `:715`, `.label-micro` `:725`, `.group-head` `:5475`), and `check-apple` allows three such lines a screen (`scripts/check-apple.mjs:131-178`).
11. **`lessonProgress` counts, it does not say which** (1.3).
12. **Addresses that must keep working:** `/lessons`, `/lessons/<id>`, `/path`, `/lesson/filler`, `/practice/<trait>`, and `?from=lessons` (`lib/back-from.ts:19`).
13. **Brand buttons:** Apple's and Google's rules (`components/AppleButton.tsx:20-45`, `AuthForm.tsx:690-697`).
14. **`CLAUDE.md`:** "Demos appears at moments, never as furniture". Him standing beside every unit, as Duolingo's cast does, breaks a product rule, not a style one.
15. **Old road leftovers:** You's seven badges all open one of four old pieces, `/rep?lesson=` f4, h1, p1 or h4 (`lib/achievements.ts:113-177`), which Lessons does not list. You's "The road" card opens the introduction's plan (`app/you/page.tsx:1306`).
16. **Unused:** `components/ui/EmptyState.tsx`, `components/home/HomeCards.tsx` and `components/TraitCard.tsx` (workbench only), `lib/schedule.ts` (its own tests only), and the `TopicRoulette` import (`app/page.tsx:24`).

---

## 9. Measured boxes, 390x844, light, free account

`x,y w x h` in CSS px. `lifted` counts elements with a shadow at rest. From `/settings/plan` to `/privacy` the camera had already tipped the app into lite graphics (section 2), so blur and motion were off there; boxes are unaffected. `/auth/callback` timed out and is missing.


**`/`** page 1058px, lifted 4, tab title "Ethos: practice being worth listening to"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| You | 20,6 44x44 | pill | 16px/400 | `home-avatar press ml-3` |
| Start | 40,450 310x48 | pill | 15px/700 | `home-start press` |
| Another topic | 40,502 310x44 | pill | 15px/600 | `home-another press` |
| Hostile Q&A. Today's claim: Social media doe | 20,582 350x81 | 20px | 16px/400 | `home-mode tone-coral` |
| Weekly boss. This week's topic: El Niño. Rea | 20,675 350x81 | 20px | 16px/400 | `home-mode tone-sky` |

**`/lessons`** page 1911px, lifted 3, tab title "Ethos: practice being worth listening to"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Carry on The closed mouth, practice 3 of 3 | 20,302 350x48 | pill | 15px/700 | `press font-display flex min-h-12 w-full items-center justify-between g` |
| Finish, then go quietDone | 0,437 390x68.2 | 0px | 16px/400 | `press-row relative -mx-5 flex items-center gap-3.5 px-5 py-3 focus-vis` |
| Pause between sentences | 0,505 390x68.2 | 0px | 16px/400 | `press-row relative -mx-5 flex items-center gap-3.5 px-5 py-3 focus-vis` |
| The two-second pause | 0,573 390x68.2 | 0px | 16px/400 | `press-row relative -mx-5 flex items-center gap-3.5 px-5 py-3 focus-vis` |
| Your first sentence | 0,728 390x68.2 | 0px | 16px/400 | `press-row relative -mx-5 flex items-center gap-3.5 px-5 py-3 focus-vis` |
| The closed mouthCarry on | 0,796 390x68.2 | 0px | 16px/400 | `press-row relative -mx-5 flex items-center gap-3.5 px-5 py-3 focus-vis` |
| The word you overuse | 0,864 390x68.2 | 0px | 16px/400 | `press-row relative -mx-5 flex items-center gap-3.5 px-5 py-3 focus-vis` |
| Finish it anyway | 0,1019 390x68.2 | 0px | 16px/400 | `press-row relative -mx-5 flex items-center gap-3.5 px-5 py-3 focus-vis` |
| Know how it ends | 0,1087 390x68.2 | 0px | 16px/400 | `press-row relative -mx-5 flex items-center gap-3.5 px-5 py-3 focus-vis` |
| Fix it after | 0,1155 390x68.2 | 0px | 16px/400 | `press-row relative -mx-5 flex items-center gap-3.5 px-5 py-3 focus-vis` |
| Let it sink in | 0,1310 390x68.2 | 0px | 16px/400 | `press-row relative -mx-5 flex items-center gap-3.5 px-5 py-3 focus-vis` |
| Slow your main point | 0,1378 390x68.2 | 0px | 16px/400 | `press-row relative -mx-5 flex items-center gap-3.5 px-5 py-3 focus-vis` |
| Change speed once | 0,1446 390x68.2 | 0px | 16px/400 | `press-row relative -mx-5 flex items-center gap-3.5 px-5 py-3 focus-vis` |
| Name it once | 0,1601 390x68.2 | 0px | 16px/400 | `press-row relative -mx-5 flex items-center gap-3.5 px-5 py-3 focus-vis` |
| The actual thing | 0,1669 390x68.2 | 0px | 16px/400 | `press-row relative -mx-5 flex items-center gap-3.5 px-5 py-3 focus-vis` |
| Same idea, new words | 0,1737 390x68.2 | 0px | 16px/400 | `press-row relative -mx-5 flex items-center gap-3.5 px-5 py-3 focus-vis` |

**`/lessons/closed-mouth`** page 844px, lifted 0, tab title "Ethos: practice being worth listening to"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Lessons | 8,0 93.4x44 | pill | 16px/600 | `screen-bar-back press -ml-3 inline-flex min-h-11 items-center relative` |
| Practice 3 of 3 | 20,780 350x48 | pill | 15px/700 | `press font-display block min-h-12 w-full rounded-tap px-6 py-3.5 text-` |

**`/games`** page 1130px, lifted 8, tab title "Practice · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Start: Weekly boss, El Niño | 20,304 350x48 | pill | 15px/700 | `press font-display block min-h-12 w-full rounded-tap px-6 py-3.5 text-` |
| Your game scores | 125,356 140x44 | pill | 13px/600 | `press inline-flex min-h-11 items-center rounded-tap px-3 text-link tex` |
| Q&ALevel 10 of 2 counted | 20,452 169x127 | 21.6px | 16px/400 | `press game-card card flex min-h-[124px] flex-col p-3 text-left` |
| Hostile Q&A0 of 3 rounds used | 201,452 169x127 | 21.6px | 16px/400 | `press game-card card flex min-h-[124px] flex-col p-3 text-left` |
| Upload a recording | 20,591 350x56 | 21.6px | 16px/400 | `press game-card card col-span-2 flex min-h-14 items-center gap-3 px-3 ` |
| Speed rushFree todayLevel 10 of 2 counted | 20,711 350x147.9 | 21.6px | 16px/400 | `press game-card card flex min-h-[124px] flex-col p-3 text-left col-spa` |
| Unlock | 37,963 316x44 | pill | 15px/700 | `press premium-wall pill-on-raised font-display mt-3 flex min-h-11 w-fu` |

**`/history`** page 1150px, lifted 5, tab title "Log · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Daily | 22,96 173x40 | 0px | 13px/700 | `segmented-option aria-disabled:cursor-default aria-disabled:!text-ston` |
| Games | 195,96 173x40 | 0px | 13px/700 | `segmented-option aria-disabled:cursor-default aria-disabled:!text-ston` |
| Argue that one everyday habit is underrated, | 20,460 350x98.8 | 0px | 16px/400 | `log-row press-row grid w-full grid-cols-[minmax(0,1fr)_auto_8px] items` |
| Explain a hobby of yours to someone who find | 20,559 350x99.8 | 0px | 16px/400 | `log-row press-row grid w-full grid-cols-[minmax(0,1fr)_auto_8px] items` |
| A rule you live by, Sun 20 Dec, Ethos 690, y | 20,659 350x77.8 | 0px | 16px/400 | `log-row press-row grid w-full grid-cols-[minmax(0,1fr)_auto_8px] items` |
| The best thing you own under $50, Sat 19 Dec | 20,737 350x77.8 | 0px | 16px/400 | `log-row press-row grid w-full grid-cols-[minmax(0,1fr)_auto_8px] items` |
| Pitch what you're building in 45 seconds, Fr | 20,814 350x99.8 | 0px | 16px/400 | `log-row press-row grid w-full grid-cols-[minmax(0,1fr)_auto_8px] items` |
| A decision you nearly didn't make, Thu 17 De | 20,914 350x77.8 | 0px | 16px/400 | `log-row press-row grid w-full grid-cols-[minmax(0,1fr)_auto_8px] items` |
| 16 older recordings, back to 27 NovPremium | 20,992 350x52 | 0px | 16px/400 | `press-row flex min-h-13 w-full items-center justify-between gap-3 bord` |

**`/history?view=games`** page 844px, lifted 3, tab title "Log · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Daily | 22,96 173x40 | 0px | 13px/700 | `segmented-option aria-disabled:cursor-default aria-disabled:!text-ston` |
| Games | 195,96 173x40 | 0px | 13px/700 | `segmented-option aria-disabled:cursor-default aria-disabled:!text-ston` |
| Practice | 178,200 53.2x16 | 0px | 13px/600 | `text-link text-terracotta-700` |
| Practice | 123,315 53.2x16 | 0px | 13px/600 | `text-link text-terracotta-700` |

**`/you`** page 1822px, lifted 7, tab title "You · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Settings | 336,44 44x44 | 16.2px | 16px/400 | `press -mr-2.5 flex size-11 items-center justify-center rounded-control` |
| Test 3 | 41,255 308x48 | pill | 15px/700 | `press font-display block min-h-12 w-full rounded-tap px-6 py-3.5 text-` |
| See all 5 | 21,319 348x48 | 0px | 14px/700 | `press-row -mx-5 -mb-5 mt-4 flex min-h-12 items-center justify-between ` |
| Change your picture | 41,401 64x64 | pill | 16px/400 | `press relative shrink-0 rounded-full` |
| Edit your name | 186,396 44x44 | 16.2px | 16px/400 | `press -my-[15px] -ml-1.5 -mr-[15px] shrink-0 rounded-control p-[15px] ` |
| The roadYour first monthFillers | 20,653 350x93 | 21.6px | 16px/400 | `card press mt-7 flex min-h-11 items-center gap-3 p-4 text-left` |
| Pace, Level 6, 80% of the way to level 7 | 12,810 366x44 | 16.2px | 16px/400 | `press -mx-2 flex min-h-11 w-[calc(100%+16px)] items-center gap-3 round` |
| Pausing, Level 6, 19% of the way to level 7 | 12,854 366x44 | 16.2px | 16px/400 | `press -mx-2 flex min-h-11 w-[calc(100%+16px)] items-center gap-3 round` |
| Sentence restarts, Level 5, 95% of the way t | 12,898 366x44 | 16.2px | 16px/400 | `press -mx-2 flex min-h-11 w-[calc(100%+16px)] items-center gap-3 round` |
| Filler control, Level 5, 69% of the way to l | 12,942 366x44 | 16.2px | 16px/400 | `press -mx-2 flex min-h-11 w-[calc(100%+16px)] items-center gap-3 round` |
| Variety, Level 5, 53% of the way to level 6 | 12,986 366x44 | 16.2px | 16px/400 | `press -mx-2 flex min-h-11 w-[calc(100%+16px)] items-center gap-3 round` |
| 4 more traitsPremium | 12,1030 366x44 | 16.2px | 14px/600 | `press -mx-2 flex min-h-11 w-[calc(100%+16px)] items-center justify-bet` |
| First wordsRecord once. Earned. | 20,1128 350x63 | 0px | 16px/400 | `press-row flex min-h-14 items-center gap-3.5 py-3` |
| Full minuteRecord for 60 seconds. Earned. | 20,1191 350x63 | 0px | 16px/400 | `press-row flex min-h-14 items-center gap-3.5 py-3` |
| Full stopPause between two sentences. Earned | 20,1254 350x63 | 0px | 16px/400 | `press-row flex min-h-14 items-center gap-3.5 py-3` |
| Clean runSay “um” or “like” under 3 times a  | 20,1317 350x63 | 0px | 16px/400 | `press-row flex min-h-14 items-center gap-3.5 py-3` |
| In the zone5 recordings at 130 to 160 words  | 20,1380 350x63 | 0px | 16px/400 | `press-row flex min-h-14 items-center gap-3.5 py-3` |
| No “like”A recording without “like”. Not ear | 20,1443 350x63 | 0px | 16px/400 | `press-row flex min-h-14 items-center gap-3.5 py-3` |
| Under 3 slipsSay “um” or start over under 3  | 20,1506 350x81.9 | 0px | 16px/400 | `press-row flex min-h-14 items-center gap-3.5 py-3` |
| 7 more to earn | 20,1588 350x56 | 0px | 16px/400 | `press-row flex min-h-14 w-full items-center gap-3.5 py-3 text-left` |
| Premium | 20,1672 350x44 | 16.2px | 14px/700 | `press font-display flex min-h-11 w-full items-center justify-between g` |

**`/shop`** page 846px, lifted 9, tab title "Shop · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| You | 8,0 60.8x44 | pill | 16px/600 | `screen-bar-back press` |
| Your picture | 37,376 316x44 | pill | 14px/700 | `press font-display mt-3 flex min-h-11 w-full items-center justify-cent` |
| Buy | 37,534 316x44 | pill | 14px/700 | `press font-display mt-3 min-h-11 w-full rounded-tap border border-tran` |

**`/settings`** page 900px, lifted 3, tab title "Settings · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| You | 8,0 60.8x44 | pill | 16px/600 | `screen-bar-back press` |
| Timothytim@example.com | 20,106 350x80 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3.5 text-left` |
| Account | 20,214 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| NotificationsOff | 20,262 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| PlanFree | 20,310 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| Practice | 20,386 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| AppearanceLight | 20,434 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| Accessibility | 20,482 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| Privacy and data | 20,558 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| Help | 20,606 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| Sign out | 20,682 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 disabled:opacity-60` |
| Terms | 103,750 63.4x44 | 0px | 13px/600 | `press inline-flex min-h-11 items-center px-3 text-caption font-semibol` |
| Privacy policy | 170,750 117.5x44 | 0px | 13px/600 | `press inline-flex min-h-11 items-center px-3 text-caption font-semibol` |

**`/settings/profile`** page 844px, lifted 5, tab title "Settings · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Settings | 8,0 96.2x44 | pill | 16px/600 | `screen-bar-back press` |
| Your name | 36,142 318x48 | 0px | 16px/700 | `font-display min-h-12 min-w-0 flex-1 bg-transparent text-read font-bol` |
| TYour initial | 20,279 350x64 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3.5 py-2 text-left` |
| Hello | 20,343 350x64 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3.5 py-2 text-left` |
| Talking | 20,407 350x64 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3.5 py-2 text-left` |
| More poses in the Shop | 20,471 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| Add a photo | 20,519 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 disabled:opacity-60` |
| GoalNot set | 20,618 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |

**`/settings/profile/goal`** page 844px, lifted 2, tab title "Settings · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Profile | 8,0 82.9x44 | pill | 16px/600 | `screen-bar-back press` |
| Sharper at work or class | 20,130 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| Hold a room when I present | 20,178 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| Think on my feet when asked | 20,226 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| Talk to anyone off the cuff | 20,274 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |

**`/settings/account`** page 844px, lifted 2, tab title "Settings · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Settings | 8,0 96.2x44 | pill | 16px/600 | `screen-bar-back press` |
| Emailtim@example.com | 20,106 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| Change password | 20,154 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| Link Google | 20,302 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 disabled:opacity-60` |
| Sign out of all devicesEvery device, this on | 20,401 350x63 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 disabled:opacity-60` |
| Delete account | 20,492 350x48 | 0px | 14px/700 | `group-row press-row font-display flex w-full items-center justify-cent` |

**`/settings/account/email`** page 844px, lifted 4, tab title "Settings · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Account | 8,0 95.6x44 | pill | 16px/600 | `screen-bar-back press` |
| input | 41,188 308x48 | 16.2px | 16px/600 | `mt-2 h-12 min-h-11 w-full min-w-0 rounded-control border px-4 font-sem` |
| Send the link | 41,256 308x48 | pill | 15px/700 | `press font-display block min-h-12 w-full rounded-tap px-6 py-3.5 text-` |

**`/settings/account/password`** page 844px, lifted 4, tab title "Settings · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Account | 8,0 95.6x44 | pill | 16px/600 | `screen-bar-back press` |
| Forgot? | 299,129 50.3x17.5 | 0px | 13px/600 | `text-link` |
| input | 41,155 308x48 | 16.2px | 16px/600 | `h-12 min-h-11 w-full min-w-0 rounded-control border px-4 font-semibold` |
| Show password | 282,155 67x48 | 0px | 13px/600 | `press absolute inset-y-0 right-0 z-[1] flex min-w-11 items-center just` |
| input | 41,249 308x48 | 16.2px | 16px/600 | `h-12 min-h-11 w-full min-w-0 rounded-control border px-4 font-semibold` |
| Show password | 282,249 67x48 | 0px | 13px/600 | `press absolute inset-y-0 right-0 z-[1] flex min-w-11 items-center just` |
| Change password | 41,367 308x48 | pill | 15px/700 | `press font-display block min-h-12 w-full rounded-tap px-6 py-3.5 text-` |

**`/settings/notifications`** page 844px, lifted 3, tab title "Settings · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Settings | 8,0 96.2x44 | pill | 16px/600 | `screen-bar-back press` |
| Daily reminder | 20,130 350x53 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |

**`/settings/plan`** page 844px, lifted 2, tab title "Settings · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Settings | 8,0 96.2x44 | pill | 16px/600 | `screen-bar-back press` |
| See Premium | 20,178 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |

**`/settings/practice`** page 844px, lifted 3, tab title "Settings · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Settings | 8,0 96.2x44 | pill | 16px/600 | `screen-bar-back press` |
| Focus | 20,130 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| Think time30 seconds to plan before the cloc | 20,229 350x81.9 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |

**`/settings/practice/focus`** page 844px, lifted 2, tab title "Settings · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Practice | 8,0 96.5x44 | pill | 16px/600 | `screen-bar-back press` |
| Um, like, you know | 20,130 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| I rush | 20,178 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| I trail off | 20,226 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| I freeze on the spot | 20,274 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| I sound flat | 20,322 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| I ramble | 20,370 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |

**`/settings/appearance`** page 844px, lifted 4, tab title "Settings · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Settings | 8,0 96.2x44 | pill | 16px/600 | `screen-bar-back press` |
| System | 38,144 104.7x40 | 0px | 13px/700 | `segmented-option aria-disabled:cursor-default aria-disabled:!text-ston` |
| Light | 143,144 104.7x40 | 0px | 13px/700 | `segmented-option aria-disabled:cursor-default aria-disabled:!text-ston` |
| Dark | 247,144 104.7x40 | 0px | 13px/700 | `segmented-option aria-disabled:cursor-default aria-disabled:!text-ston` |
| Lite graphicsDemos stands still and nothing  | 20,275 350x81.9 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |

**`/settings/accessibility`** page 844px, lifted 4, tab title "Settings · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Settings | 8,0 96.2x44 | pill | 16px/600 | `screen-bar-back press` |
| Reduced motionEvery animation becomes a plai | 20,307 350x81.9 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| SoundFor what you earn: stars, coins, levels | 20,440 350x81.9 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |

**`/settings/data`** page 844px, lifted 2, tab title "Settings · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Settings | 8,0 96.2x44 | pill | 16px/600 | `screen-bar-back press` |
| What Ethos keeps | 20,130 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| Privacy policy | 20,178 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| Download your data | 20,402 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 disabled:opacity-60` |
| Delete my recordings | 20,547 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 disabled:opacity-60` |
| Delete my account | 20,660 350x48 | 0px | 14px/700 | `group-row press-row font-display w-full text-center text-row text-dest` |

**`/settings/data/stored`** page 1840px, lifted 2, tab title "Settings · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Privacy and data | 8,0 169.2x44 | pill | 16px/600 | `screen-bar-back press` |
| Read the privacy policy | 105,1690 180.5x44 | 0px | 13px/600 | `press inline-flex min-h-11 items-center px-3 text-caption font-semibol` |

**`/settings/help`** page 1164px, lifted 2, tab title "Settings · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Settings | 8,0 96.2x44 | pill | 16px/600 | `screen-bar-back press` |
| Email ushello@speakethos.com | 20,130 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| Report a problem | 20,178 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |
| How is my score worked out? | 20,277 350x48 | 0px | 16px/400 | `press-row flex min-h-12 cursor-pointer list-none items-center gap-3 px` |
| Why didn't my reminder come? | 20,325 350x48 | 0px | 16px/400 | `press-row flex min-h-12 cursor-pointer list-none items-center gap-3 px` |
| What does a streak freeze do? | 20,373 350x48 | 0px | 16px/400 | `press-row flex min-h-12 cursor-pointer list-none items-center gap-3 px` |
| How do I cancel Premium? | 20,421 350x48 | 0px | 16px/400 | `press-row flex min-h-12 cursor-pointer list-none items-center gap-3 px` |
| Who hears my recordings? | 20,469 350x48 | 0px | 16px/400 | `press-row flex min-h-12 cursor-pointer list-none items-center gap-3 px` |
| What Ethos is | 20,1010 350x48 | 0px | 16px/400 | `group-row press-row flex w-full items-center gap-3 text-left` |

**`/tester?from=settings`** page 844px, lifted 1, tab title "Testing Ethos · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Settings | 8,0 96.2x44 | pill | 16px/600 | `screen-bar-back press` |
| Continue | 20,250 350x48 | pill | 15px/700 | `press font-display block min-h-12 w-full rounded-tap px-6 py-3.5 text-` |

**`/about`** page 2606px, lifted 4, tab title "Ethos: practice being worth listening to"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Sign in | 310,0 67.9x44 | pill | 15px/600 | `screen-bar-link press -mr-2` |
| Take the floor | 20,394 350x48 | pill | 15px/700 | `press font-display block min-h-12 w-full rounded-tap px-6 py-3.5 text-` |
| Take the floor | 20,2355 350x48 | pill | 15px/700 | `press font-display block min-h-12 w-full rounded-tap px-6 py-3.5 text-` |
| Privacy | 39,2522 73.6x44 | 0px | 13px/600 | `press inline-flex min-h-11 items-center px-3 font-semibold text-stone-` |
| Terms | 113,2522 63.4x44 | 0px | 13px/600 | `press inline-flex min-h-11 items-center px-3 font-semibold text-stone-` |
| hello@speakethos.com | 176,2522 174.7x44 | 0px | 13px/600 | `press inline-flex min-h-11 items-center px-3 font-semibold text-stone-` |

**`/terms`** page 2342px, lifted 0, tab title "Terms · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Ethos | 8,0 75.4x44 | pill | 16px/600 | `screen-bar-back press` |
| privacy policy | 49,755 112.5x20 | 0px | 16px/600 | `font-semibold text-terracotta-700 underline decoration-[color-mix(in_s` |
| hello@speakethos.com | 104,2163 181.9x20 | 0px | 16px/600 | `font-semibold text-terracotta-700 underline decoration-[color-mix(in_s` |
| Privacy | 71,2258 73.6x44 | 0px | 13px/600 | `press inline-flex min-h-11 items-center px-3 font-semibold text-stone-` |
| hello@speakethos.com | 144,2258 174.7x44 | 0px | 13px/600 | `press inline-flex min-h-11 items-center px-3 font-semibold text-stone-` |

**`/privacy`** page 7509px, lifted 1, tab title "Privacy · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Ethos | 8,0 75.4x44 | pill | 16px/600 | `screen-bar-back press` |
| hello@speakethos.com | 119,7029 181.9x20 | 0px | 16px/600 | `font-semibold text-terracotta-700 underline decoration-[color-mix(in_s` |
| Terms | 76,7425 63.4x44 | 0px | 13px/600 | `press inline-flex min-h-11 items-center px-3 font-semibold text-stone-` |
| hello@speakethos.com | 139,7425 174.7x44 | 0px | 13px/600 | `press inline-flex min-h-11 items-center px-3 font-semibold text-stone-` |

**`/signin`** page 844px, lifted 1, tab title "Sign in · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Back | 8,0 44x44 | pill | 16px/600 | `screen-bar-back press` |
| Continue with Google | 41,131 308x48 | pill | 15px/700 | `press font-display flex min-h-12 w-full items-center justify-center ga` |
| input | 41,260 308x48 | 16.2px | 16px/600 | `mt-2 h-12 min-h-11 w-full min-w-0 rounded-control border px-4 font-sem` |
| Forgot? | 299,313 50.3x44 | 0px | 13px/600 | `text-link press -my-3 inline-flex min-h-11 items-center` |
| input | 41,353 308x48 | 16.2px | 16px/600 | `h-12 min-h-11 w-full min-w-0 rounded-control border px-4 font-semibold` |
| Show password | 282,353 67x48 | 0px | 13px/600 | `press absolute inset-y-0 right-0 z-[1] flex min-w-11 items-center just` |
| Sign in | 41,421 308x48 | pill | 15px/700 | `press font-display block min-h-12 w-full rounded-tap px-6 py-3.5 text-` |
| Create an account | 131,510 127.8x44 | 0px | 13px/600 | `text-link press inline-flex min-h-11 items-center px-1 text-terracotta` |

**`/signup`** page 844px, lifted 1, tab title "Create your account · Ethos"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Back | 8,0 44x44 | pill | 16px/600 | `screen-bar-back press` |
| Continue with Google | 41,171 308x48 | pill | 15px/700 | `press font-display flex min-h-12 w-full items-center justify-center ga` |
| input | 41,300 308x48 | 16.2px | 16px/600 | `mt-2 h-12 min-h-11 w-full min-w-0 rounded-control border px-4 font-sem` |
| input | 41,390 308x48 | 16.2px | 16px/600 | `h-12 min-h-11 w-full min-w-0 rounded-control border px-4 font-semibold` |
| Show password | 282,390 67x48 | 0px | 13px/600 | `press absolute inset-y-0 right-0 z-[1] flex min-w-11 items-center just` |
| Create my account | 41,508 308x48 | pill | 15px/700 | `press font-display block min-h-12 w-full rounded-tap px-6 py-3.5 text-` |
| Sign in | 230,597 53x44 | 0px | 13px/600 | `text-link press inline-flex min-h-11 items-center px-1 text-terracotta` |
| Terms | 132,656 39.4x42.8 | 0px | 13px/600 | `-my-3 inline-block py-3 font-semibold text-ink underline decoration-st` |
| Privacy Policy | 203,656 93.4x42.8 | 0px | 13px/600 | `-my-3 inline-block py-3 font-semibold text-ink underline decoration-st` |

**`/auth/forgot`** page 844px, lifted 1, tab title "Ethos: practice being worth listening to"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Sign in | 8,0 86.3x44 | pill | 16px/600 | `screen-bar-back press` |
| input | 41,197 308x48 | 16.2px | 16px/600 | `mt-2 h-12 min-h-11 w-full min-w-0 rounded-control border px-4 font-sem` |
| Email me a reset link | 41,265 308x48 | pill | 15px/700 | `press font-display block min-h-12 w-full rounded-tap px-6 py-3.5 text-` |

**`/auth/reset`** page 844px, lifted 0, tab title "Ethos: practice being worth listening to"

| Tap | Box | Corner | Type | Class |
|---|---|---|---|---|
| Today | 8,0 79.9x44 | pill | 16px/600 | `screen-bar-back press` |
| Get a new link | 20,756 350x48 | pill | 15px/700 | `press font-display block min-h-12 w-full rounded-tap px-6 py-3.5 text-` |

The tab bar: a 350x64 capsule 14px off the foot, five tabs 67.6x52 each.

---

## 10. Every pressable thing

`:line <tag>` label, href, class string as written.

**`app/page.tsx`** (2)
- :777 `<button>`   — `screen-bar-back press arrive -mb-3 -ml-2.5 mt-1`
- :890 `<Link>`  href="/signup" — `text-link text-terracotta-700`

**`components/home/HomeHero.tsx`** (7)
- :288 `<Link>`  href={href} — `home-start press`
- :292 `<button>` label="Spin a new topic"  — `home-glyph press`
- :304 `<button>` label={modsOpen ? "Hide difficulty" : "Turn up the difficulty"}  — `home-glyph press`
- :322 `<button>`   — `home-another press`
- :392 `<button>`   — `home-start press`
- :396 `<button>` label="Spin again"  — `home-glyph press disabled:opacity-60`
- :409 `<button>`   — `home-another press gap-1`

**`components/home/ModeRows.tsx`** (3)
- :81 `<button>` label={t.label}  — ``home-mode ${tone} w-full text-left ${onDelete ? "pr-16" : ""}``
- :91 `<button>` label={`${WAITING_DELETE}  — `text-link absolute top-1/2 right-1 -translate-y-1/2`
- :105 `<Link>` label={t.label} href={t.href} — ``home-mode ${tone}``

**`components/home/AvatarCoin.tsx`** (1)
- :19 `<Link>` label="You" href="/you" — `home-avatar press ml-3`

**`components/ModPicker.tsx`** (1)
- :78 `<button>`   — `press-row group-row flex w-full items-center gap-3 text-left`

**`components/lessons/LessonCard.tsx`** (2)
- :194 `<Link>`  href={`/lessons/${lesson.id} — `press-row relative -mx-5 flex items-center gap-3.5 px-5 py-3 focus-visible:-outline-offset-3!`
- :269 `<Link>` label={`${verb} href={repHref({ lesson: lesson.id, q: String(next), back: `/lessons/${lesson.id} — ``${ACTION_ARROW_CLASS} mt-3``

**`app/lessons/[id]/page.tsx`** (4)
- :164 `<BackLink>` label="Lessons" href="/lessons" — `relative z-[1] self-start`
- :308 `<Link>`  href={repHref({ lesson: lesson.id, q: String(next), back: `/lessons/${lesson.id} — `ACTION_CLASS`
- :329 `<button>`   — ``${ACTION_CLASS} ${DISABLED_CLASS}``
- :352 `<BackLink>` label={parent.label} href={parent.href} — `relative z-[1] self-start`

**`app/games/page.tsx`** (6)
- :360 `<Link>` label={`${startLabel} href="/boss" — ``${ACTION_CLASS} relative mt-3``
- :375 `<Link>`  href={GAMES_LOG_HREF} — `press inline-flex min-h-11 items-center rounded-tap px-3 text-link text-stone-500`
- :519 `<button>`   — `press premium-wall pill-on-raised font-display mt-3 flex min-h-11 w-full items-center justify-center rounded-tap border border-edge bg-surface px-6 text-body font-bold text-ink`
- :597 `<Link>`  href={href} — ``press ${cls}``
- :601 `<button>`   — ``press ${cls}``
- :672 `<Link>`  href={href} — `press game-card card col-span-2 flex min-h-14 items-center gap-3 px-3 py-2`

**`app/history/page.tsx`** (3)
- :310 `<button>` label={`${WAITING_DELETE}  — `text-link absolute top-1/2 right-0 -translate-y-1/2`
- :328 `<Link>`  href="/" — ``${ACTION_CLASS} arrive mt-3``
- :369 `<button>`   — `press-row flex min-h-13 w-full items-center justify-between gap-3 border-t border-hairline py-3 text-left`

**`components/log/LogRow.tsx`** (2)
- :113 `<button>` label={label}  — `className`
- :120 `<Link>` label={label} href={href} — `className`

**`components/log/GamesLog.tsx`** (1)
- :123 `<Link>`  href="/games" — `text-link text-terracotta-700`

**`components/ui/Segmented.tsx`** (1)
- :81 `<button>`   — `segmented-option aria-disabled:cursor-default aria-disabled:!text-stone-300`

**`app/you/page.tsx`** (17)
- :648 `<input>` label="Display name"  — ``${INPUT_CLASS} w-full min-w-0``
- :665 `<button>`   — `press font-display min-h-11 shrink-0 rounded-tap bg-surface px-4 text-row`
- :671 `<button>`   — `text-link shrink-0 px-1`
- :691 `<button>` label="Edit your name"  — `press -my-[15px] -ml-1.5 -mr-[15px] shrink-0 rounded-control p-[15px] text-stone-500`
- :701 `<button>`   — `press -my-3 -ml-2 flex min-h-11 shrink-0 items-center gap-1.5 rounded-control px-2 text-stone-500`
- :814 `<Link>`  href="/signup" — ``${ACTION_CLASS} mt-3``
- :818 `<Link>`  href="/signin" — `text-link text-terracotta-700`
- :882 `<button>` label={`${name}  — ``press -mx-2 flex min-h-11 w-[calc(100%+16px)] items-center gap-3 rounded-control px-2 py-2 text-left ${toned ? "you-trait" : ""}``
- :925 `<button>`   — `press -mx-2 flex min-h-11 w-[calc(100%+16px)] items-center justify-between gap-3 rounded-control px-2 py-2 text-left text-row font-semibold text-stone-500`
- :978 `<Link>`  href={a.href} — `press-row flex min-h-14 items-center gap-3.5 py-3`
- :1037 `<button>`   — `press-row flex min-h-14 w-full items-center gap-3.5 py-3 text-left`
- :1107 `<button>`   — `press font-display -mr-2 flex min-h-11 shrink-0 items-center gap-1 rounded-control px-2 text-row text-plum-700`
- :1122 `<button>`   — `DOOR_CLASS`
- :1179 `<Link>` label="Settings" href="/settings" — `press -mr-2.5 flex size-11 items-center justify-center rounded-control text-ink`
- :1292 `<Link>`  href={`/welcome?step=${ROAD_INVITE_STEP} — `ROAD_CARD`
- :1306 `<Link>`  href="/welcome?step=plan" — `ROAD_CARD`
- :1429 `<Link>`  href={practise} — ``${ACTION_CLASS} mt-6``

**`components/say/SayCard.tsx`** (3)
- :83 `<Link>`  href={todayHref(heldReps() ?? [], new Date(), poolHere())} — ``${tap} mt-5``
- :96 `<Link>`  href="/say/test" — ``${tap} mt-5``
- :111 `<Link>`  href="/say" — `press-row -mx-5 -mb-5 mt-4 flex min-h-12 items-center justify-between gap-3 border-t border-hairline px-5 py-3 text-row`

**`components/you/Avatar.tsx`** (1)
- :38 `<button>` label={PICTURE_COPY.change}  — `press relative shrink-0 rounded-full`

**`components/picture/PictureChoices.tsx`** (5)
- :36 `<button>`   — `group-row press-row flex w-full items-center gap-3.5 py-2 text-left`
- :57 `<LinkRow>` label={PICTURE_COPY.shop} href="/shop" — `(none)`
- :58 `<ActionRow>` label={photo ? AVATAR_COPY.choose : AVATAR_COPY.add}  — `(none)`
- :66 `<ActionRow>` label={AVATAR_COPY.remove}  — `(none)`
- :91 `<button>`   — `relative font-semibold text-stone-600 underline underline-offset-2 after:absolute after:-inset-x-2 after:-inset-y-[13px] after:content-['']`

**`app/shop/page.tsx`** (2)
- :351 `<button>`   — ``press font-display mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-tap border border-sage-300 px-5 py-2.5 text-row text-sage-700 transition-colors ${ justBought ? "arrive " : "" }${pose === item.id ? "bg-sage-100" : "bg-surface"}``
- :371 `<button>`   — ``press font-display mt-3 min-h-11 w-full rounded-tap border border-transparent bg-sage-700 px-5 py-2.5 text-row text-sage-ink transition-colors ${ justBought ? "arrive " : "" }${DISABLED_CLASS}``

**`app/settings/page.tsx`** (13)
- :127 `<Link>`  href="/settings/profile" — `group-row press-row flex w-full items-center gap-3.5 text-left`
- :163 `<LinkRow>` label="Account" href="/settings/account" — `(none)`
- :170 `<LinkRow>` label="Notifications" href="/settings/notifications" — `(none)`
- :172 `<LinkRow>` label="Plan" href="/settings/plan" — `(none)`
- :176 `<LinkRow>` label="Practice" href="/settings/practice" — `(none)`
- :177 `<LinkRow>` label="Appearance" href="/settings/appearance" — `(none)`
- :178 `<LinkRow>` label="Accessibility" href="/settings/accessibility" — `(none)`
- :182 `<LinkRow>` label="Privacy and data" href="/settings/data" — `(none)`
- :183 `<LinkRow>` label="Help" href="/settings/help" — `(none)`
- :187 `<LinkRow>` label={door.label} href="/tester?from=settings" — `(none)`
- :200 `<ActionRow>` label={leaving ? "Signing out…" : "Sign out"}  — `(none)`
- :206 `<Link>`  href="/terms?from=settings" — `press inline-flex min-h-11 items-center px-3 text-caption font-semibold text-stone-500`
- :209 `<Link>`  href="/privacy?from=settings" — `press inline-flex min-h-11 items-center px-3 text-caption font-semibold text-stone-500`

**`components/settings/Rows.tsx`** (4)
- :69 `<button>`   — `group-row press-row flex w-full items-center gap-3 text-left`
- :150 `<a>`  href={href} — `className`
- :154 `<Link>`  href={href} — `className`
- :187 `<button>`   — ``group-row press-row flex w-full items-center gap-3 disabled:opacity-60 ${center ? "justify-center text-center" : "text-left"}``

**`components/settings/AnswerPicker.tsx`** (1)
- :64 `<button>`   — `group-row press-row flex w-full items-center gap-3 text-left`

**`components/settings/GuestSignOut.tsx`** (4)
- :66 `<ActionRow>` label={APPLE_BILLING.manage}  — `(none)`
- :68 `<ActionRow>` label={leaving ? "Signing out…" : "Sign out"}  — `(none)`
- :89 `<button>`   — `press font-display min-h-11 flex-1 rounded-tap border border-edge bg-ground px-4 py-2.5 text-row disabled:opacity-60`
- :98 `<button>`   — `press font-display min-h-11 flex-1 rounded-tap border border-edge bg-ground px-4 py-2.5 text-row text-destructive disabled:opacity-60`

**`components/settings/SaveProgress.tsx`** (2)
- :17 `<Link>`  href={`/signup?next=${encodeURIComponent(next)} — ``${ACTION_CLASS} mt-4``
- :21 `<Link>`  href={`/signin?next=${encodeURIComponent(next)} — `text-link text-terracotta-700`

**`app/settings/accessibility/page.tsx`** (4)
- :66 `<Toggle>` label="Larger text"  — `(none)`
- :86 `<Toggle>` label="Reduced motion"  — `(none)`
- :98 `<Toggle>` label="Sound"  — `(none)`
- :113 `<Toggle>` label="Haptics"  — `(none)`

**`app/settings/account/email/page.tsx`** (3)
- :65 `<Link>`  href="/settings/account" — ``${ACTION_CLASS} mt-6``
- :77 `<input>`   — `FIELD_CLASS`
- :95 `<button>`   — ``${ACTION_CLASS} ${DISABLED_CLASS} mt-5``

**`app/settings/account/page.tsx`** (8)
- :171 `<LinkRow>` label="Email" href="/settings/account/email" — `(none)`
- :172 `<LinkRow>` label={account.password ? "Change password" : "Set a password"} href="/settings/account/password" — `(none)`
- :186 `<ActionRow>` label="Link Apple"  — `(none)`
- :199 `<ActionRow>` label={linking ? "Opening Google…" : "Link Google"}  — `(none)`
- :213 `<ActionRow>` label="Sign out of all devices"  — `(none)`
- :231 `<button>`   — `press font-display min-h-11 flex-1 rounded-tap border border-edge bg-ground px-4 py-2.5 text-row disabled:opacity-60`
- :240 `<button>`   — `press font-display min-h-11 flex-1 rounded-tap border border-edge bg-ground px-4 py-2.5 text-row disabled:opacity-60`
- :270 `<Link>`  href="/settings/data?delete=1" — `group-row press-row font-display flex w-full items-center justify-center text-center text-row text-destructive`

**`app/settings/account/password/page.tsx`** (5)
- :74 `<Link>`  href="/settings/account" — ``${ACTION_CLASS} mt-6``
- :81 `<input>`   — `(none)`
- :88 `<Link>`  href={withEmail("/auth/forgot", account.email)} — `text-link`
- :93 `<input>`   — ``${FIELD_BARE_CLASS} pr-18``
- :127 `<button>`   — ``${ACTION_CLASS} ${DISABLED_CLASS} mt-5``

**`app/settings/appearance/page.tsx`** (1)
- :56 `<Toggle>` label="Lite graphics"  — `(none)`

**`app/settings/data/page.tsx`** (15)
- :376 `<button>`   — `text-link mt-5 text-terracotta-700`
- :382 `<Link>`  href="/about" — ``text-link text-terracotta-700 ${bills ? "mt-7" : "mt-6"}``
- :397 `<LinkRow>` label="What Ethos keeps" href="/settings/data/stored" — `(none)`
- :398 `<LinkRow>` label="Privacy policy" href="/privacy?from=settings-data" — `(none)`
- :455 `<ActionRow>` label={withdrawing || !consent ? DATA_COPY.ai.withdrawing : DATA_COPY.ai.withdraw}  — `(none)`
- :475 `<ActionRow>` label={DATA_COPY.file.save}  — `(none)`
- :482 `<ActionRow>` label={exporting ? "Building your file…" : "Download your data"}  — `(none)`
- :504 `<ActionRow>` label="Delete my recordings"  — `(none)`
- :516 `<button>`   — ``${CONFIRM_BUTTON} bg-ground``
- :519 `<button>`   — ``${CONFIRM_BUTTON} bg-ground text-destructive``
- :542 `<button>`   — `group-row press-row font-display w-full text-center text-row text-destructive`
- :564 `<button>`   — `text-link mt-1 text-terracotta-700`
- :576 `<input>`   — ``${INPUT_CLASS} mt-1.5``
- :601 `<button>`   — ``${CONFIRM_BUTTON} bg-surface``
- :604 `<button>`   — ``${CONFIRM_BUTTON} bg-surface text-destructive``

**`app/settings/data/stored/page.tsx`** (1)
- :34 `<Link>`  href="/privacy?from=settings-stored" — `press inline-flex min-h-11 items-center px-3 text-caption font-semibold text-stone-500`

**`app/settings/help/page.tsx`** (4)
- :55 `<LinkRow>` label="Email us" href={`mailto:${SUPPORT_EMAIL} — `(none)`
- :56 `<LinkRow>` label="Report a problem" href={problemMailto("Settings, Help")} — `(none)`
- :78 `<summary>`   — `press-row flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden`
- :100 `<LinkRow>` label="What Ethos is" href="/about?from=settings-help" — `(none)`

**`app/settings/notifications/page.tsx`** (7)
- :176 `<Toggle>` label="Daily reminder"  — `(none)`
- :195 `<button>`   — `ACTION_CLASS`
- :220 `<button>`   — `group-row press-row flex w-full items-center gap-3 text-left`
- :375 `<Toggle>` label="Daily reminder"  — `(none)`
- :417 `<button>`   — `ACTION_CLASS`
- :439 `<button>`   — `group-row press-row flex w-full items-center gap-3 text-left`
- :496 `<select>` label="Reminder time"  — `absolute inset-0 h-full w-full cursor-pointer appearance-none text-read opacity-0`

**`app/settings/plan/page.tsx`** (4)
- :177 `<LinkRow>` label="See Premium" href="/you?paywall=1" — `(none)`
- :181 `<ActionRow>` label={restoring ? STORE_COPY.restoring : "Restore purchases"}  — `(none)`
- :266 `<button>`   — `font-display -my-2 -mr-1 min-h-11 shrink-0 px-1 text-link text-stone-500`
- :281 `<button>`   — `group-row press-row flex w-full items-center gap-3 text-left`

**`app/settings/practice/page.tsx`** (4)
- :50 `<LinkRow>` label="Focus" href="/settings/practice/focus" — `(none)`
- :55 `<Toggle>` label="Start with video"  — `(none)`
- :65 `<Toggle>` label="Think time"  — `(none)`
- :79 `<LinkRow>` label="Calibrate the camera score" href="/calibrate" — `(none)`

**`app/settings/profile/page.tsx`** (3)
- :102 `<input>` label={failed ? "Your name, didn't load" : "Your name"}  — `font-display min-h-12 min-w-0 flex-1 bg-transparent text-read font-bold text-ink outline-none placeholder:font-normal placeholder:text-stone-400`
- :121 `<button>`   — `press font-display min-h-11 shrink-0 rounded-tap px-3 text-row text-terracotta-700 disabled:opacity-60`
- :140 `<LinkRow>` label="Goal" href="/settings/profile/goal" — `(none)`

**`app/signin/page.tsx`** (2)
- :20 `<Link>`  href="/auth/forgot" — `text-link press -my-3 inline-flex min-h-11 items-center`
- :30 `<Link>`  href={authHref("signup", next)} — `text-link press inline-flex min-h-11 items-center px-1 text-terracotta-700`

**`app/signup/page.tsx`** (1)
- :35 `<Link>`  href={authHref("signin", next)} — `text-link press inline-flex min-h-11 items-center px-1 text-terracotta-700`

**`components/AuthForm.tsx`** (11)
- :342 `<Link>`  href="/about" — `text-link mt-4 inline-flex min-h-11 items-center self-start`
- :393 `<Link>`  href={withEmail(authHref("signin", next), email)} — `text-link mt-3 inline-flex min-h-11 items-center self-start`
- :406 `<Link>`  href={withEmail(authHref("signin", next), email)} — `ACTION_CLASS`
- :410 `<Link>`  href="/" — `ACTION_CLASS`
- :460 `<Link>`  href={authHref("signup", next)} — `text-link whitespace-nowrap text-terracotta-700`
- :492 `<button>`   — ``${GOOGLE_BUTTON} transition-colors dur-base ease-out ${DISABLED_ONLY} ${apple.here ? "mt-3" : ""}``
- :536 `<input>`   — `FIELD_CLASS`
- :564 `<Link>`  href={withEmail("/auth/forgot", email)} — `text-link press -my-3 inline-flex min-h-11 items-center`
- :590 `<input>`   — ``${FIELD_BARE_CLASS} pr-18``
- :631 `<button>`   — ``${ACTION_CLASS} ${DISABLED_CLASS} mt-5``
- :859 `<a>`  href={problemMailto("sign in")} — `text-link text-rust underline underline-offset-2`

**`components/NewPassword.tsx`** (2)
- :86 `<input>` label={label}  — ``${inputClassName} pr-18``
- :173 `<button>` label={shown ? "Hide password" : "Show password"}  — `press absolute inset-y-0 right-0 z-[1] flex min-w-11 items-center justify-center px-4 text-link font-semibold text-stone-500`

**`components/AppleButton.tsx`** (1)
- :138 `<button>`   — ``${APPLE_BUTTON} disabled:cursor-not-allowed ${className}``

**`app/auth/callback/page.tsx`** (9)
- :225 `<Link>`  href={onward.href} — ``${ACTION_CLASS} mt-7 max-w-[320px]``
- :238 `<Link>`  href={SETTINGS_ACCOUNT} — ``${ACTION_CLASS} mt-7 max-w-[320px]``
- :252 `<Link>`  href={attempt?.from ?? "/signup"} — ``${ACTION_CLASS} mt-7 max-w-[320px]``
- :258 `<Link>`  href="/" — `text-link press mt-2 inline-flex min-h-11 items-center px-3`
- :276 `<Link>`  href={SETTINGS_ACCOUNT} — ``${ACTION_CLASS} mt-7 max-w-[320px]``
- :289 `<Link>`  href={SETTINGS_ACCOUNT} — ``${ACTION_CLASS} mt-7 max-w-[320px]``
- :301 `<Link>`  href="/signin" — ``${ACTION_CLASS} mt-7 max-w-[320px]``
- :342 `<button>`   — ``${GOOGLE_BUTTON} mt-7 max-w-[320px]``
- :364 `<Link>`  href={authHref("signup", next)} — `text-link press mt-2 inline-flex min-h-11 items-center px-3`

**`app/auth/forgot/page.tsx`** (3)
- :82 `<Link>`  href="/signin" — `ACTION_CLASS`
- :93 `<input>`   — `FIELD_CLASS`
- :110 `<button>`   — ``${ACTION_CLASS} ${DISABLED_CLASS} mt-5``

**`app/auth/reset/page.tsx`** (4)
- :140 `<Link>`  href={onward.href} — `ACTION_CLASS`
- :153 `<Link>`  href={first ? authHref("signup", asked.href === "/" ? null : asked.href) : "/auth/forgot"} — `ACTION_CLASS`
- :174 `<input>`   — `(none)`
- :197 `<button>`   — ``${ACTION_CLASS} ${DISABLED_CLASS} mt-5``

**`app/tester/page.tsx`** (9)
- :185 `<button>`   — ``${ACTION_CLASS} ${DISABLED_CLASS}``
- :196 `<Link>`  href={backHref} — `text-link inline-flex min-h-11 items-center px-3`
- :242 `<button>`   — ``${ACTION_CLASS} ${DISABLED_CLASS} mt-4``
- :299 `<input>` label={CODE_COPY.label}  — `absolute inset-0 h-full w-full cursor-text rounded-control text-transparent caret-transparent opacity-0 focus-visible:outline-none!`
- :366 `<a>`  href={link.href} — `font-semibold text-ink underline decoration-[color-mix(in_srgb,currentColor_40%,transparent)] underline-offset-2`
- :448 `<Link>`  href={onward.href} — `ACTION_CLASS`
- :509 `<button>`   — `press mt-3 inline-flex min-h-11 items-center text-link text-stone-600 underline underline-offset-4`
- :525 `<button>`   — ``press inline-flex min-h-11 items-center rounded-tap bg-ink px-4 text-body font-semibold text-ground ${state === "busy" ? DISABLED_CLASS : ""}``
- :533 `<button>`   — `press inline-flex min-h-11 items-center rounded-tap px-4 text-body font-semibold text-stone-600`

**`app/(marketing)/about/page.tsx`** (6)
- :75 `<Link>`  href="/signin" — `screen-bar-link press -mr-2`
- :102 `<Link>`  href="/welcome" — ``${ACTION_CLASS} mt-6``
- :198 `<Link>`  href="/welcome" — ``${ACTION_CLASS} mt-10``
- :209 `<MarketingLink>`  href="/privacy" — `FOOT_LINK`
- :212 `<MarketingLink>`  href="/terms" — `FOOT_LINK`
- :215 `<a>`  href="mailto:hello@speakethos.com" — `FOOT_LINK`

**`app/(marketing)/terms/page.tsx`** (4)
- :73 `<MarketingLink>`  href="/privacy" — `INLINE_LINK`
- :131 `<a>`  href="mailto:hello@speakethos.com" — `INLINE_LINK`
- :139 `<MarketingLink>`  href="/privacy" — `FOOT_LINK`
- :142 `<a>`  href="mailto:hello@speakethos.com" — `FOOT_LINK`

**`app/(marketing)/privacy/page.tsx`** (3)
- :455 `<a>`  href="mailto:hello@speakethos.com" — `INLINE_LINK`
- :473 `<MarketingLink>`  href="/terms" — `FOOT_LINK`
- :476 `<a>`  href="mailto:hello@speakethos.com" — `FOOT_LINK`

**`components/MarketingBack.tsx`** (3)
- :71 `<BackLink>` label={SETTINGS_ORIGINS[from].label} href={SETTINGS_ORIGINS[from].href} — `(none)`
- :134 `<Link>`  href={href} — `className`
- :157 `<Link>`  href={fromSettings ? `${href} — `className`

**`components/TermsLine.tsx`** (2)
- :20 `<Link>`  href={termsHref} — `LINK`
- :24 `<Link>`  href={privacyHref} — `LINK`

**`components/TermsBilling.tsx`** (1)
- :246 `<a>`  href={APPLE_EULA_URL} — `LINK`

**`components/Nav.tsx`** (1)
- :414 `<Link>`  href={t.href} — ``nav-tab relative z-[1] flex min-w-0 flex-1 flex-col items-center justify-center rounded-full ${ active ? "text-ink" : "text-stone-500" }``

**`components/ui/ScreenHeader.tsx`** (2)
- :192 `<Link>`  href={back.href} — `screen-bar-back press`
- :259 `<Link>`  href={href} — ``screen-bar-back press -ml-3 inline-flex min-h-11 items-center ${className}``

**`components/ui/ErrorState.tsx`** (3)
- :43 `<button>`   — `press font-display mt-3 min-h-11 w-full rounded-tap border border-edge bg-surface px-4 py-2.5 text-row`
- :88 `<button>`   — `link`
- :94 `<a>`  href={problemMailto(help)} — ``${link} ml-3``

**`components/ui/SheetHead.tsx`** (1)
- :47 `<button>`   — ``press font-display min-h-11 min-w-11 shrink-0 rounded-control px-3 text-detail font-semibold ${ plum ? "text-white" : "text-ink" }``

**`components/ui/Toast.tsx`** (1)
- :105 `<button>`   — `toast-action press`

**`app/not-found.tsx`** (1)
- :20 `<Link>`  href="/" — ``${BACK_TO_TODAY} mt-7 max-w-[300px]``

**`app/error.tsx`** (3)
- :39 `<a>`  href={problemMailto(`the error screen, reference ${error.digest} — `text-link press mt-3 inline-flex min-h-11 items-center`
- :47 `<button>`   — ``${ACTION_CLASS} mt-7 max-w-[300px]``
- :50 `<Link>`  href="/" — `text-link press mt-3 inline-flex min-h-11 items-center`

TOTAL 217
