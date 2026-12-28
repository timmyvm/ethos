# Audit: onboarding, the first run

Repo read at commit d678a49 (22 Dec 2026). Nothing in the repo was changed. Every line number below was opened, not guessed. Photographs are of the running dev server on :3123 with a mocked backend.

Words used here: "step" is one screen of the walk at `/welcome`; "row" is an answer; "beat" is a screen with no question.

---

## 0. The short version

1. The first run is **8 numbered steps** (`app/welcome/page.tsx:133-160`): the room, name, age, what you notice, level, crafting, plan, account. A ninth screen, the shake pact, stands over the plan. The first recording comes **after** the account (#410).
2. A lot of Duolingo's question grammar is already here: Demos asks from a tailed bubble that types in, he replies in the same bubble, rows have a 2px edge and a 4px lip and drop when pressed, there is one bar with a highlight stripe, and Next is grey until you answer.
3. What is not here: a landing with two buttons, a **fixed stage** (today the whole page slides and Demos is remounted on every step), and the routine, daily goal, projection, start choice and final beats.
4. Only **one** of the walk's 14 kinds of pressable is physical (the answer row). Next, Apple, Google and email are flat pills that scale to 0.97.
5. The lesson-before-account order is almost built. A guest session, guest scoring, the save wall after the streak, and linking Apple, Google or email to the guest all exist, and I walked it with a guest. One rule stops it: `needsAccount` (`lib/account-gate.ts:43-49`).
6. The walk's own gate, `scripts/check-onboarding.mjs`, has been stopping at a question that was removed on 4 Dec, so it protects nothing past the level question today.

---

## 1. The steps today

`STEPS` is `app/welcome/page.tsx:133-160`. `LAST` = 7 (161), `FIRST_QUESTION` = 1 (163), `PLAN` = 6 (166), `BAR_STEPS` = 7 (173). The bar's fill is `n / (of + 1)` = n/8 (1003), so it is never full on the walk.

| i | Step | Layout | Demos pose, disc | Asks for | Button | Skip | Back | Code |
|---|---|---|---|---|---|---|---|---|
| 0 | room (door, scene, ending) | its own `<main class="room">` | wave 88 on sky (door), speaking 128 on sky (ending) | a hold, then the mic, two spoken turns | Hold to step in; Done; Next | Not now (door), Skip (scene) | none | 528-531, `components/room/Room.tsx` |
| 1 | name | beside | hello, sun | text, max 24 | Next | yes | to the room if it was shown | 533-624, field 1178-1236 |
| 2 | ageBand | beside | fingers, sky | one of 5 | Next | **yes** | yes | 1276-1324 |
| 3 | pains | beside | listening, mint | up to 3 of 6 | Next | yes | yes | 1240-1269 |
| 4 | level | beside | mic, sun | one of 3 | Next | yes | yes | 1276-1324 |
| 5 | crafting | above, centred | clipboard 208, mint | nothing, 3 ticks at 900 ms then on after 650 ms | Next, grey until done | no | yes | 1022-1096 |
| 6 | plan | beside, `grow` | clipboard 120, sun | nothing | Next, Start or Done | no | `go(i - 2)`, past crafting | 643-724 |
| over 6 | pact | full screen, z 80 | none | about 7 shakes, or a 1.6 s hold | Next | **none since #552** | none | 669, `components/ShakePact.tsx` |
| 7 | account | stage, centred | hello 240 on a sky stage | an account | Continue with Apple / Google / email | no | yes | 778-924 |
| stop | under 16 | above, centred | wave 208, sky | nothing | About Ethos | no | no | 759-776 |

Tones: `QUESTION_TONES` 185-193. Poses: `QUESTION_POSES` 201-209. Row glyphs: `GLYPH` 219-237, `PAIN_TRAIT` 246-253, `ROW_TONES` 200.

`QuestionId` still has seven ids (`lib/onboarding.ts:29-36`). `goal`, `context` and `time` are not asked. Their code is still in the page: `Hours` (1332-1371) is dead, and so are the goal, context and time rows, tones, poses and glyphs.

### Taps and screens to the first word spoken (web, account by Google, no think time)

- Screens of ours before the first word: door, name, age, pains, level, crafting, plan, pact, account, "You're in", unit intro, recorder = **12**, plus Google's own. The room adds 2 more (the scene, the ending) if you hold.
- Taps at the fastest honest pass: Not now 1, name 1 + typing, age 2, pains 2, level 2, plan 1, pact 1 hold + 1, Google 1, callback 1, unit Start 1, Record 1 = **15 taps**, plus typing a name and Google's own. "Never practised" adds a 30 second think screen and "I'm ready".

---

## 2. Every string, step by step

Sources: `lib/room-script.ts`, `lib/onboarding.ts`, `content/portfolio.ts`, `lib/age-gate.ts`, `components/TermsLine.tsx`, `content/tester.ts`, and literals in the page.

### Step 0, the door (`lib/room-script.ts:105-129`, markup `Room.tsx:959-1023`)

| String | Where shown |
|---|---|
| An interview | `<h1 class="sr-only">` |
| ethos | wordmark, web only (`.room-wordmark`, hidden in the app by `data-ua-shell`, `globals.css:8319-8322`) |
| Sign in | top right, to `/signin`, only with no account signed in |
| Tester code | beside it, to `/tester?from=welcome`, only until the test ends (`testOver()`). Over now: my photographs do not show it |
| I booked you a practice interview. Answer him out loud. | Demos's bubble |
| Hold to step in | the hold, 800 ms |
| Not now | under it |

### Step 0, the scene (`INTERVIEW`, `lib/room-script.ts:76-100`). His lines are Timothy's, word for word, and a test holds them

| Beat | Line |
|---|---|
| open | Sell me this pen. |
| pitch | your turn |
| push | What are you even saying? |
| why | Why would I need this pen? |
| answer | your turn |
| verdict | I'm sorry, but you're not who we're looking for. |
| Demos, by mic level only | That was alright. / That was horrible. |
| Demos, then | What if that was real? / Let's get you ready for it. |
| Demos, no mic | I couldn't hear you, so let's get you set up. |
| around it | Skip; Your turn; Talk out loud, then tap Done.; Done; Next |

A turn ends after 2.5 s of quiet once speech starts, 25 s in all, or 10 s with no voice (`TURN`, line 37). Nothing is recorded, nothing is sent, and the rejection comes whatever you said.

### Step 1, name (`lib/onboarding.ts:79,104-107`)

| | |
|---|---|
| Title | What do I call you? |
| Line | I'm Demos. A few quick questions, then you speak. |
| Field | label "Your name", placeholder "First name" |
| Reply | Good to meet you, {name}. |

### Step 2, age (`lib/onboarding.ts:80`, `content/portfolio.ts:38-46`, `lib/age-gate.ts:21`)

| Row | Reply |
|---|---|
| Under 16 | none |
| 16 or 17 | I'll pick topics from school and life. |
| 18 to 24 | I'll pick topics from work, study and life. |
| 25 to 34 | same |
| 35 and up | same |

Title: How old are you?

### Step 3, what you notice (`lib/onboarding.ts:81`, `content/portfolio.ts:65-72`)

Title: What do you notice when you talk? Line: **Pick up to three, or Skip if you're not sure.** (names Skip, so it changes if Skip goes)

| Row | Reply | Unit on the road |
|---|---|---|
| Um, like, you know | I'll count every filler. Nothing personal. | filler |
| I rush | I'll clock your words a minute. | pace |
| I trail off | I'll check whether you end on your point. | structure |
| I freeze on the spot | I'll mark where every pause falls. | fire |
| I sound flat | I'll count the words you repeat. | pace |
| I ramble | I'll hold you to one claim, one example and an ending. | compression |

The reply answers the **last** row tapped (946). The plan's focus takes the **first** (`lib/portfolio.ts:68`).

### Step 4, level (`lib/onboarding.ts:82`, `content/portfolio.ts:81-85`)

Title: How much have you practised?

| Row | Reply |
|---|---|
| Never practised | You get 30 seconds to think, and units teach first. |
| A bit, a class or a few talks | Every unit still teaches before it tests. |
| Often, I present most weeks | Units skip the teaching. You start on the floor. |

### Step 5, crafting (`lib/onboarding.ts:96-101`)

Hand-crafting your lessons / Reading your answers / Choosing what to measure first / Setting your first month / Next

### Step 6, plan (`lib/onboarding.ts:115-129`, `content/portfolio.ts:119-172`)

| Slot | Words |
|---|---|
| Title | "{name}, you said {said}. Now it's a number." or "You said {said}. Now it's a number." or "{name}, the numbers start today." or "The numbers start today." With a goal set in Settings, the goal's headline instead |
| Line | "Save it, then you speak for 60 seconds." or, with an account, "Tap Start, then speak for 60 seconds." |
| h2 | Your first month |
| 1 | Day 1 / Your first 60 seconds set the baseline. |
| 2 | First number / the pain's `line` (fillers: "Your fillers a minute, counted with timestamps."), default "Your Ethos Index, out of 1000." |
| 3 | Then {unit} / "The unit for {said}. It opens on day one." or "Unit {n} of {of}, the one for {said}." or, with no pain, Then the road / "Each unit opens with the stars you earn." |
| Card | Your first recording / Day one starts today. |
| Button | Next; Start with an account; Done when editing from You |
| Fine print | "Your boss, when you're ready: {name}." only with a goal set |

### The pact (`lib/onboarding.ts:132-141`)

Shake to promise / Five minutes of speaking, every day. / Not for me, for you. / Shake your phone, or press and hold. / You promised / Next. (`skip: "Not now"` is unused in the walk: `ShakePact` gets no `onSkip`, page.tsx:669.)

### Step 7, account (page.tsx:813-921, `ACCOUNT_LINE` `lib/onboarding.ts:150`)

Keep this, {name} (or Keep this) / Save your plan, then you speak for 60 seconds. / Continue with Apple (app only) / Continue with Google, "Opening Google…" while it leaves / Use an email instead, or "Continue with email" as the main tap inside another app's browser / What Ethos is / By creating an account, you agree to the Terms and Privacy Policy.

### The stop (`lib/age-gate.ts:24-29`)

Ethos is for 16 and up / Come back when you're 16. I'll save your seat. / About Ethos

---

## 3. Every pressable, and what a press does today

| # | What | Where | Class | Press today | In the new system |
|---|---|---|---|---|---|
| 1 | Hold to step in | `HoldToStep` Room.tsx:361-530 | `.room-hold` (`globals.css:8404-8440`): pill, 56 tall, white glass, `backdrop-filter`, 3 shadows | fills over 800 ms; scale .97, then 1.02 when full | if the room stays, a lipped slab that sinks as it fills |
| 2 | Sign in, Tester code, Not now, Skip (room) | Room.tsx:974-1020, 1030 | `.room-link` 44 tall, 13/600 white 82% | colour only | quiet text; no lip |
| 3 | Done (turn) | Room.tsx:1058 | `room-tap press` white pill 48 | scale .97 + veil | lipped |
| 4 | Next, Start, Done, About Ethos | `ACTION_CLASS` `lib/ui.ts:34-37` | `press font-display block min-h-12 w-full rounded-tap px-6 py-3.5 text-center text-body leading-5 font-bold transition-colors duration-200 ease-out tap` | scale .97 + veil | the main lipped button |
| 5 | Answer row | page.tsx:1446-1448 | `press relative font-display flex min-h-14 w-full items-center gap-3 rounded-control border-2 border-b-4 px-4 py-2 text-left text-detail font-bold transition-colors active:translate-y-0.5 active:border-b-2 active:[transform:scale(0.985)]! …` + `border-edge bg-surface` or `border-ink bg-raised text-ink` | **drops 2px, lip 4 to 2** and scale .985 | **the model for the rest**; drop the scale and the veil, let it sink the full lip |
| 6 | Back chevron | LessonScreen.tsx:675-683 | `screen-bar-back press -ml-3 shrink-0`, 44x44 | scale .97 | flat, no lip |
| 7 | Skip (walk) | page.tsx:1103 | `text-link relative flex min-h-11 shrink-0 items-center` | none | goes, or stays as text |
| 8 | Pact's full-screen press | ShakePact.tsx:226-240 | `absolute inset-0 cursor-pointer touch-none select-none` | the orange oval grows | keep |
| 9 | Pact's Next | ShakePact.tsx:264-273 | `ACTION_TONAL_CLASS relative` white on orange | scale .97 | lipped, white face |
| 10 | Continue with Apple | AppleButton.tsx:36-37 | `press relative @container font-display flex min-h-12 w-full items-center justify-center rounded-tap bg-black text-lead font-semibold text-white dark:bg-white dark:text-black` | scale .97 | see section 9 |
| 11 | Continue with Google | AuthForm.tsx:698-699 | `press font-display flex min-h-12 w-full items-center justify-center gap-3 rounded-tap border border-[#747775] bg-white px-4 text-body font-bold text-[#1f1f1f] dark:…` | scale .97 | see section 9 |
| 12 | Use an email instead | page.tsx:901 | `press font-display mt-3 flex min-h-12 w-full items-center justify-center rounded-tap border border-edge bg-transparent px-6 py-3.5 text-body font-bold` (**no `leading-5`**, so it is taller than the two above it: about 51 against 48 in the app photograph) | scale .97 | one height for all three |
| 13 | What Ethos is | page.tsx:910 | `text-link -mx-1 inline-flex min-h-11 items-center px-1` | none | text |
| 14 | Terms, Privacy Policy | TermsLine.tsx:14 | `-my-3 inline-block py-3 font-semibold text-ink underline …` | none | text |

Count: 14 kinds. Five different responses to a press (fill, colour, scale and veil, drop, oval), three kinds with no response at all (7, 13, 14), and **1** with a lip.

`.press` is **unlayered** CSS (`globals.css:1219-1280`): `transform: scale(0.97)` plus a `background-image` veil. Any utility that sets `transform` or `background` on press needs `!` to win, as the row does. Reduced motion sets `transform: none`, so a press that is only a transform vanishes there.

`TapTick` must be the last child of a button; its hidden label covers the padding box. A lip drawn as a border sits **outside** that box, so on an iPhone's Safari a finger on the lip gets the press and not the tick.

### Things that wear a lip and are NOT pressable

- The three crafting rows, page.tsx:1072: `flex min-h-14 items-center gap-3 rounded-control border-2 border-b-4 border-edge px-4`. They look exactly like answers. In the new system they must be flat.

### Fields

- Name, page.tsx:1229-1233: `INPUT_ANSWER_CLASS font-display` + (`border-ink bg-raised text-ink shadow-[inset_0_0_0_1px_var(--color-ink)]` or `border-edge bg-surface`). `INPUT_ANSWER_CLASS` (`lib/ui.ts:96-107`) = `min-h-14 w-full min-w-0 rounded-control border px-4 font-semibold placeholder:text-stone-400 focus:border-terracotta-500 focus:shadow-[inset_0_0_0_1px_var(--color-terracotta-500)] focus-visible:outline-none! text-detail`. The 2px look is a 1px border plus a 1px inset shadow; it should become a real 2px border.

---

## 4. Shadows, gradients and glass to flatten

| What | Where | Today |
|---|---|---|
| Demos's bubble | `components/SpeechBubble.tsx:58-87` | `.card` with a 1px edge and `--shadow-1`, tail `absolute h-3.5 w-3.5 rotate-45 … -left-[7px] top-[22px] border-b border-l`. **The tail's offsets assume a 1px border**; at 2px they need moving by 1 |
| Disc behind him on a question | `.demos-halo[data-solid]` `globals.css:2799` | a flat coin already, in light. Dark sun has an inset 2px gold rim (2806) |
| Disc on a stage | `.demos-halo` 2785-2795 | radial gradient |
| His contact shadow | `.demos-ground > span` 2829-2838 | radial gradient, breathes |
| The account's stage | `.intro-stage` 2738-2764 | radial highlight + tone, plus a floor gradient; radius 20 |
| Day one card | page.tsx:1544 | `family-fill mt-6 flex min-h-40 max-h-[240px] flex-1 flex-col justify-between rounded-[var(--radius-tile)]! p-5`, a gradient with a glow |
| The bar's fill | `.intro-progress > div` 2982-2988 | 12px tall, `linear-gradient(90deg, amber, terracotta-500)`, 3px white stripe at 35%, 8px inset |
| Plan step marks | `.plan-step-mark` 3018-3032 | 28px disc with a 1px inset hairline shadow, on a 1px rail |
| Room: hold, turn bar, bubble, sheet | 8404-8440, 8482-8495, 8568-8587, 8638-8649 | 3, 2, 2 and 1 shadows; `backdrop-filter` twice; the door's scene is `blur(9px)` |
| Room: foot shade, words shine | 8280-8287, 8449-8464 | gradients |
| Pact oval | ShakePact.tsx:211-223 | radial gradient, `--color-pact` #f5600a, feathered from 72% |
| Paper grain over everything | `body::after` 1110-1123 | noise layer |
| Footer shelf | `components/ui/FooterShelf.tsx:38-40` | `sticky bottom-0 z-10 -mx-5 mt-auto bg-ground px-5 pt-4 pb-[max(16px,env(safe-area-inset-bottom))]` + `border-t border-hairline`. Already flat; 1px rule becomes 2px |

---

## 5. Pace and motion, against Duolingo

| | Ethos today | Duolingo (recording notes in `docs/refs/duolingo-onboarding/NOTES.md`, and the Mobbin screens) |
|---|---|---|
| Between steps | the **whole page** slides 30% of its width with a fade (`.step-in-next/back` 2945-2971, sheet spring). The keyed wrapper at LessonScreen.tsx:696-703 remounts Demos, his bubble and the rows every time | the mascot and bubble **stay**. The bubble empties, the content under it swaps |
| Demos arriving | `demos-pop` 640 ms from 22px down at .72, every step (2881-2929) | arrives once, then changes pose |
| Bubble | pops from its tail, 380 ms after 90 ms (2262-2264) | appears empty |
| Words | one at a time, 50 to 85 ms each, at most about 900 ms a line, 140 ms between lines, a blip under each (`lib/talk.ts:25-33`) | the text fills over about 300 ms |
| Last word lands (from the code's own plan, 200 ms lead) | name 1.36 s, pains 1.62 s, plan 1.53 s, age 0.46 s, level 0.54 s | about 0.3 s |
| A reply | new line, blips, bubble bumps to 1.04 over 280 ms, he nods (LessonScreen.tsx:994-1005) | the question is replaced in the bubble, rows stay |
| Next lights up | 200 ms crossfade grey to ink | grey to green |
| Getting past a question | a swipe also works, and it rubber-bands with no answer (`useSwipe` LessonScreen.tsx:1312-1545) | no swipe |
| Tapping a row | selects, then you tap Next | same |

The blip per word is Timothy's own ask (#501: "it needs more pop in the text sound"). Keep the sound. Shorten the plan so nobody waits 1.5 s for a sentence.

One more of his notes to remember when Demos gets a new rig: in the introduction he had the idle clip taken out because a picture that pops in and then swaps to a moving one "looks weird" (`lib/welcome-idle.test.ts:9-15`). A Demos that moves must move from his first frame.

In one dark photograph (busy dev server) the age step's disc stood empty more than a second after the page arrived, with no Demos in it. The next pose is preloaded one step ahead (page.tsx:416-430), but the image is still a new element each time. A stage that stays mounted removes that flash.

---

## 6. Geometry, measured

Duolingo from the Mobbin screens at 393 wide. Ethos from the running app at 390x844, light.

| | Duolingo | Ethos |
|---|---|---|
| Main button | 361 wide (16 gutters), face about 43.6 + lip about 4 = 47.3, radius about 12.4 | 350 wide (20 gutters), 48 tall, full pill, no lip, 15/20 700 |
| Disabled button | flat #e7e4e7, 44 tall, **sitting 4 lower**: the pressed position | same place, grey fill, no edge |
| Row | 56 tall: 2px edge, face, 4px lip; radius about 12.2; gap 12 | **the same**: 56 tall, 2/4, `rounded-control` 12, gap 12, fill #f4f4f4, 17/700 |
| Selected row | light blue edge about #92d6f1, fill about #dff7ff | ink edge, white fill, ink check at the right |
| Bar | 16 tall, from x 60 to 377 | 12 tall, from x 68 to 325.5, then Skip |
| Bubble | flat, 2px edge about #e9e7e8 | 1px edge and a shadow, radius 16, Lexend 20/26 400 |
| Mascot on a question | small, left, no disc | 135 disc at (20, 68) |
| Mascot on a beat | large, centred, bubble above | the same shape exists on crafting and the stop (208) |

Corners in Ethos are continuous (squircle): a computed radius is about 1.35 times its token (12 reads 16.2). Match by eye, not by token.

Things on a question screen: Ethos has 8 (back, bar, Skip, disc, Demos, bubble with two lines, rows, Next on a ruled shelf). Duolingo has 6 (back, bar, mascot, bubble, rows, button).

---

## 7. What each answer does afterwards

| Answer | Stored | Read by |
|---|---|---|
| name | `ethos.onboarding.answers.name`; `profiles.display_name` (`lib/answers-sync.ts:112-113`) | Today's greeting `app/page.tsx:455,486,497`; plan opening `lib/portfolio.ts:100-108`; account title page.tsx:822; Settings `app/settings/page.tsx:70,85,90`, `app/settings/profile/page.tsx:40,45,64` |
| ageBand | `onboarding.age_band`, checked set (migration 0009) | the topic pool, `lib/pool.ts:29-48`, used by Today, the recorder, lessons, results, the Log, Say it better, the command menu and the reminder (`app/api/push/cron/route.ts:427-435`). **Its only effect is dropping 3 of 365 prompts.** Not given counts as school age |
| Under 16 | `ethos.under16` on the device only, never the server | the walk (399, 490) and the sign-up form (`components/AuthForm.tsx:125,338-347`) |
| pains (first one) | `onboarding.pains`, at most 3 by check | the plan `lib/portfolio.ts:66-139`; Lessons' "Your focus" `app/lessons/page.tsx:114`; the first result's line `app/rep/page.tsx:3832`; the save wall's first number 5112; Since day one 5224; You's road card `app/you/page.tsx:1289-1322`; Settings, Practice, Focus `app/settings/practice/page.tsx:41-50`; `lib/glance.ts:484` |
| pains 2 and 3 | same | the replies only. `dayOneNote` (`lib/portfolio.ts:175`) would say them all but nothing calls it outside tests |
| level | `onboarding.level`; prefs | `prefs.frameStep` (30 s to think, `app/rep/page.tsx:2247-2260`) and `prefs.skipIntros` (unit teaching pages, `app/page.tsx:283,485,602`, page.tsx:261-266), both written on reaching the plan (437-445) |
| goal, context, time | columns still there | goal is set in Settings, Profile, Goal and names the plan's headline and boss; nothing asks context or time |
| the pact | `ethos.pact` on the device | `promised()`, so the walk never asks twice; the confirmation link carries it (`lib/walk-carry.ts:112-120`). No screen shows it afterwards |

Nothing in the app reads a **daily goal** or a **streak goal**: no such name exists in `lib`, `app`, `components` or `supabase`. If the walk asks for one, something must show it (COPY-RULES.md:132: a setting does what it says, or it is not shown).

A new stored answer needs a column with a closed-set check (the house pattern, migrations 0009 and 0010; the next number is 0044), or a device preference in `lib/prefs.ts:26-79`. `onboarding.portfolio` is an unchecked `jsonb`, so a value could travel there without a migration.

---

## 8. Storage, step numbers, and moving old walks

Keys the first run touches. localStorage: `ethos.welcomed` (`lib/onboarding.ts:18`), `ethos.onboarding` = `{answers, step, done, synced, syncedTo, walk}` (`lib/answers.ts:153`), `ethos.pact`, `ethos.under16`, `ethos.prefs`, `ethos.gate.rep1`, `ethos.gate.streak` (`lib/onboarding.ts:166-169`), `ethos.email-asked`, `ethos.first-touch`, `ethos.aiConsent`, `ethos.reminder.asked|notnow|install|denied|off|unanswered` (`lib/reminder-ask.ts:42-53`), `ethos.streak.moment`, `ethos.alive`, `ethos.lite`, `sb-<ref>-auth-token`. sessionStorage: `ethos.splash`, `ethos.oauth` (`lib/auth.ts:895-898`, 30 minutes), `ethos.google-taken`, `ethos.google-switched`, `ethos.auth-note`, `ethos.aiConsent.kept`, `ethos.native.oauth`. On the window: `__roomPress`, `__roomAwake`.

`stepFromStore` (`lib/answers.ts:165-191`):

- `WALK_LAYOUT` = 3, stored as `walk`.
- Layout 2 to 3: `[0, 1, 2, 3, 3, 4, 5, 5, 5, 6, 7]`.
- No mark (the old pitch): step 0 to 2 is 0, else step - 2, then the layout 2 table.
- Past the end stays past the end, on purpose: a walk that resumes **on** the last step is read as a Google attempt left there (page.tsx:368-372).
- #552 swapped the hour for crafting at index 5 without raising the number. That was safe only because the count did not change. A new order is not: it needs layout 4 and a `FROM_LAYOUT_3` table.

Step numbers written down somewhere else, all of which break if the order moves:

| Where | What |
|---|---|
| `lib/walk-carry.ts:37-38` | `ACCOUNT_STEP = 7`, written into a browser that opens the confirmation link |
| `lib/walk-boot.ts:96` | the head script: step 0 (or none) means draw the first screen |
| `lib/onboarding.ts:227-238` | `roomDue`: step 0 |
| `lib/onboarding.ts:158-159` | "Three questions, then a first month." counted from the age, held by `lib/onboarding.test.ts:26-31` |
| page.tsx:163, 678, 680 | `FIRST_QUESTION`, and the plan's back of two |
| tests | `lib/answers.test.ts:148-181`, `lib/auth.test.ts:490`, `lib/apple-auth.test.ts:304`, `lib/auth-landing.test.ts:129,156,294` |
| scripts | seeds in check-room, check-corners, check-google-return (step 99), check-social-signup, check-signup-existing, check-apple-signin, look-pact and about ten more |

`done` is set on reaching the plan (440), not at the end. `markWelcomed` runs on mount (353), so opening `/welcome` once makes the device "not fresh" for good.

Doors into the walk: `lib/walk-boot.ts:82` and `app/page.tsx:472` (a fresh device), `components/AccountGate.tsx:28`, `app/auth/callback/page.tsx:184-185` and `lib/auth-landing.ts:41` (an account that has not finished it), `app/(marketing)/about/page.tsx:102,198`, `app/you/page.tsx:1292` (`?step=ageBand`) and `1306` (`?step=plan`, edit mode with Done back to You), `components/AuthForm.tsx:42`, `components/MarketingBack.tsx:109`, `lib/command-keys.ts:30`. **You's two doors need the plan and the questions to stay openable by name.**

---

## 9. What must stay

| Obligation | Where it lives | What it means for the new walk |
|---|---|---|
| Under 16 is a neutral row, ends the walk, is remembered on the device, and locks sign-up | `lib/age-gate.ts`, page.tsx:326-335, 399, 490, 539-548, 759-776; `AuthForm.tsx:338-347`; Terms:61-66 and Privacy:430-434 say 16; `lib/age-gate.test.ts` ties them | Must come **before any recording**. Today **Skip passes the age with no answer** (541-548), and only the walk and the sign-up form read `ethos.under16`: the recorder does not. If a guest may record, the gate that lets them in must check it |
| No name or anything else about a child is kept | nothing under 16 reaches the server | asking the age **before** the name is the safer order |
| AI consent before OpenAI or Anthropic hears anything | `lib/ai-consent.ts:84-103` (Agree, Not now, never "Allow"), server 428 in `lib/ai-consent-server.ts:50-72` | stays after Stop, before scoring. With a guest session only the **account's** record counts (line 51); the device's yes counts only with no session (52). Asking earlier than the session exists would ask twice |
| The app's mic ask: nothing of ours with a way out right before iOS's prompt (5.1.1(iv)) | the room: Room.tsx:810-830, 897-912; `scripts/check-room-mic.mjs` | if the room leaves the front, the first ask is the Record tap. No "we need your mic" card with a Not now before it |
| Notification ask | app: `lib/native-reminders.ts` `askPermission` (366), today called from Settings only | the same rule: a priming screen in the app has **one** button, and it opens the real prompt |
| Sign in with Apple above Google, no smaller, title unchanged, Apple's own logo (4.8 and Apple's HIG) | `components/AppleButton.tsx:9-35`, page.tsx:867-877; photographed in the app shell | the logo is drawn at "the button's full height" (48). With a lip, draw it at the **face's** height. The rules quoted in that comment say nothing about a lip, so read Apple's page before adding one; keep the colour, title and logo exact |
| Google's own look (white, #747775 edge, #1f1f1f words, the unmodified G) | `AuthForm.tsx:690-699` | the lip should be the same grey as the edge, nothing recoloured |
| A name Apple gave is never asked again | `lib/apple-auth.ts:376-407`, page.tsx:316-321, 378-387, 493-498 | with the name at the end, hide the field after Apple |
| "By creating an account, you agree to the Terms and Privacy Policy." under every account ask | `components/TermsLine.tsx`, page.tsx:915, `app/signup/page.tsx:44` | the save wall (`app/rep/page.tsx:5080-5169`) has **no Terms line** today, because its button leads to `/signup`, which has it. If the wall itself holds Apple and Google, it needs the line |
| Privacy says what the code does, in the same commit | COPY-RULES.md:133-134 | Privacy:351-360 says "Ethos asks for the account before your first recording" and that guest sessions are from before 4 November. Both become false |
| Dark patterns | COPY-RULES.md:112-117, 127-138 | no guilt, no streak threat, no fake numbers, no outcome promise |

App Review notes that would be false: `docs/native/app-review.md:27` (Sign in is at the top of the first screen), `:37` (an account comes before the first recording). The app is live (STATE.md:84) and loads the live site, so **a push to main changes the App Store app the same minute**.

---

## 10. From the walk's end to the first score

Photographed on the running app, except Google's own pages, which do not exist in the mock.

| # | Screen | Words | Taps |
|---|---|---|---|
| 1 | Google leaves the page and returns to `/auth/callback` | "You're in", "Account created for {email}." | 1 |
| 1b | or email: `/signup`, then "Check your inbox", then the link, then `/auth/callback`. From the app the link opens Safari, then sign in again in the app | | several |
| 1c | or Apple, in the app: signs in in place, straight to 2 | | 0 |
| 2 | `/lesson/filler?from=today` | "No fillers", "Pause where the um was.", "How to do this" and 3 tips (`lib/path.ts:84-92`), Start | 1 |
| 3 | `/rep?lesson=f1` | "Introduce yourself and what you're building. Sixty seconds, no notes." (`lib/drills.ts:36`), 3 tips, Voice or Video (not on an iPhone), Record at 96px, "Mic is only on while you're recording." | 1 + the browser's mic prompt |
| 4 | Think screen, only after "Never practised" | 30 s, notes, "I'm ready" | 1 |
| 5 | Recording | Stop, Start over | 1 |
| 6 | AI consent sheet, over the scoring screen | "Before Ethos scores this" ... Agree / Not now | 1 |
| 7 | Scoring | | 0 |
| 8 | **First score** | three stars, the number out of 1000, "Day 0. Everything after this has a number to beat.", Demos's line, "Every number" | |
| 9 | 2.4 s later, a sheet: "Same time tomorrow?" "One a day, only on days you haven't practised yet." Remind me / Not now | web only. **Never in the iPhone app** (`lib/reminder-ask.ts:92`). On an iPhone's Safari tab it is the Home Screen steps instead | 1 |
| 10 | On "Done for today": the streak, "1 day running", "A flame has to start somewhere." | | 1 |
| 11 | Guests only: the save wall, "Before you go", "Day 1 is on the board", Save my progress / Not now | | 1 |
| 12 | Today | | |

Two traps on the first take:

- When one or two slips keep you from the next star, the main tap is "Run it back" (`app/rep/page.tsx:4313-4320`) and the way on is the quiet link. Tapping it postpones the first streak and the wall. That is what happened in my first run.
- The streak plays only on an exit that leaves (`exitBeat`, `lib/rep-screen.ts:262-281`): streak, then the wall, then a taste, then Since day one, at most one after another.

---

## 11. The lesson before the account

### Already built

- `ensureSession` mints an anonymous session (`lib/supabase-browser.ts:64-76`); the recorder calls it when a take has no owner (`app/rep/page.tsx:1792-1801`). `docs/email.md:28` records anonymous sign-ins as on.
- `/api/analyze` scores a guest.
- The wall: `gateMoment` (`lib/onboarding.ts:284-294`), `SaveGate` (`app/rep/page.tsx:5080-5169`), after the streak.
- Every way in keeps the guest's recording, same user id: Apple `linkIdentity` (`lib/apple-auth.ts:419-428`), Google `linkIdentity` (`lib/auth.ts:844-854`, and in the app on the PKCE client that shares the session, `lib/native-oauth.ts:168-181`), email `updateUser` (`lib/auth.ts:601-645`).
- `docs/native/app-review.md:259-268` already designs a version of it, costed at about a day.

I walked it with a guest: recorder, consent, score, streak, wall. It works.

### What stops it

1. `needsAccount` (`lib/account-gate.ts:43-49`) sends any guest from `/lesson` and `/rep` to `/signup`. The new rule should be narrow: **the walk is finished, an age of 16 or over was given, the device is not marked under 16, and no take has been scored yet**.
2. All guests share **60 scored calls an hour and 300 a day** (`lib/rate-limit.ts:61`), **30 an hour per address** (37), and **240 Whisper minutes a day** (`lib/guest-minutes.ts:25`), where a take over a minute is charged two. So about 120 to 240 first takes a day for the whole world. Today almost nobody is a guest; with this order **every** new person is. A good day on TikTok would show strangers a cap on their first score. Raise them with a spend limit in mind ($0.006 a minute).
3. A guest's email sign-up has no password field: it confirms by link, then sets one (`components/AuthForm.tsx:257-263`, `lib/auth.ts:601-612`). Duolingo asks for both on two screens. Keep ours, or hide it behind "Use an email".
4. Someone who already has an account and signs in at the end with Google: the guest take cannot merge. `lib/google-taken.ts` warns first. "I already have an account" on the landing makes this rare.
5. The wall says the recording lives "only in this browser" (`lib/since-day-one.ts:220-228`). Guests never reach it in the app today; with this order they would, and the app's pages are kept clear of "your browser" (`scripts/check-app-scrub.mjs`, its browser leg, checks Privacy and Settings, Account).
6. **A guest who signs up by email would be walked through the introduction twice.** `syncOnboarding` is called only by Today (`app/page.tsx:503`), You (`app/you/page.tsx:364,371`), Settings' answer picker and the sign-in landing. A guest who goes from the score straight to the save wall has been to none of them, so no onboarding row exists. Their link goes to `/auth/reset?first=1` with **no walk in it** (`lib/auth.ts:621-624`; only the no-session sign-up carries it, 667). Opened in another browser, from TikTok's or from the app, that page finds no finished walk and sends them to `/welcome` (`app/auth/reset/page.tsx:67-68,109`). Send the answers up as soon as the guest session exists, or put the walk in this link too. Read, not run.
7. Visitors from TikTok or Instagram would make their first recording **inside that app's browser**. It can record, but `lib/in-app.ts:1-15,46-48` notes a tester's second take there was cut off at 4.5 seconds, and the recorder tells people their own browser is steadier. Today the account's email link moves them to Safari before they speak.
8. Reopening the app after the take: `/` sends a guest to `/signup`, which is right. Their take is kept.

### Words that become false

| Words | Where |
|---|---|
| "Save your plan, then you speak for 60 seconds." | `lib/onboarding.ts:150` |
| "Save it, then you speak for 60 seconds." | `lib/onboarding.ts:126` |
| "One quick account, then you're speaking." | `app/(marketing)/about/page.tsx:106` |
| "Ethos asks for the account before your first recording." and the guest paragraph | `app/(marketing)/privacy/page.tsx:351-360` |
| "... units teach first." if the walk goes straight to the recorder | `content/portfolio.ts:82` |
| the App Review notes | `docs/native/app-review.md:27, 37` |

---

## 12. Duolingo's flow, step by step

Screens: `mobbin/f0-onboarding` (20), `f9-first-lesson` (34), `f7-learning-goal` (16), `f2-profile` (16), all looked at, plus `f3-onboarding-alt` (24) and the owner's own recording. "Have" = exists and is re-drawn. "Re-lay" = exists in another shape. "New" = to build. "Can't" = do not copy.

| Duolingo | Ethos today | Verdict | What to do |
|---|---|---|---|
| **Splash** f0-01: full green, face, wordmark | `components/Splash.tsx`: Demos's face and "ethos" on the ground, 600 ms floor (`lib/splash-timing.ts:11`), once a tab | Have | A colour field is possible on the web. In the app the native launch screen hands over "without him moving" (`docs/native/ios.md:80`), so a colour change there flashes until a new build ships with it |
| **Landing** f0-02: mascot, "Learn for free. Forever.", GET STARTED, I ALREADY HAVE AN ACCOUNT | none. The first screen is the room's door, with Sign in at 13px in a corner | **New** | Demos, "ethos", "Practice being worth listening to" (our line, held by `lib/copy.test.ts:246-252`), Get started, I already have an account (to `/signin`; hidden when an account is signed in and has not finished, as the door hides Sign in). Takes over the server-drawn first frame: section 13 |
| **"Hi there! I'm Duo!"** f0-03 | said in the name question's second line | **New** beat | the "above" layout exists. "Hi, I'm Demos. I listen for a living." |
| **"Just 7 quick questions before we start your first lesson!"** f0-04 | "A few quick questions, then you speak." | **New** beat | "Four quick questions, then you speak." The number must come from `QUESTIONS.length`, tested the way `ROAD_INVITE` is |
| **Pick a course** f0-05, 06 | one course | **Can't** | there is nothing to pick. What you notice is the pick that shapes the plan |
| **"COURSE BUILDING..."** f0-07, "Get ready to join the 7 million people..." | crafting, step 5 | Have | no button, as theirs has none: it moves on by itself. Flatten the rows. **No user count**: we do not have the number |
| **Level** f0-08: 5 rows with signal bars | level, 3 rows with `IconBars` lit 1 to 3 | Have | re-draw. The reply stays: it says what the answer changed |
| **Why** f0-09, 10: checkbox rows, a reply per tap | pains, 6 rows, up to 3, a reply per tap | Have | square checkboxes at the right instead of a bare check, and a last row "Not sure yet" in place of Skip |
| (age, asked in f2) | step 2 | Have | **must move to the front, before any recording**. No Skip |
| **"Let's set up a learning routine!"** f0-11 | none | **New** beat | "Let's make this a daily thing." |
| **Daily goal** f0-12: 5, 10, 15, 20 min, Casual to Intense, I'M COMMITTED | the pact: "Five minutes of speaking, every day." | **New**, with the pact inside it | Rows that are true for us: 1, 2 or 3 recordings a day. Three is the free plan's scored allowance (`DAILY_GRANT`, `lib/metering.ts:32`), so nothing here sells. One recording always keeps the streak, whatever the goal: say so. The button is "I'm committed", and it opens the shake (#552: "you have to finish onboarding with a promise"). Timothy took the shake from Bump's onboarding (#528); Duolingo has nothing like it, so it is where ours can beat theirs. **Needs a reader on Today** |
| **"That's 50 words in your first week!"** f0-13 | none | **New** beat | arithmetic on the pick: 60 seconds times the goal times 7. 1 a day is "7 minutes of speaking in your first week." No promise about how you will sound |
| **"I'll remind you to practice..."** f0-14, with a drawn iOS alert, REMIND ME TO PRACTICE | asked after the first score (#552, #554), web only | Re-lay | Only where a reminder can ring: the app (local notifications), Android, desktop, an iPhone's Home Screen app. **Never in an iPhone's Safari tab or inside TikTok's browser.** One button. Do not draw a copy of Apple's alert with "Allow" in it. Timothy moved this ask to after the lesson on 4 Dec: his call |
| **Widget** f0-15 and f7-12 to 15 | none | **Can't** | needs a native widget extension; the shell has none. The Home Screen steps on the web are the nearest thing and already exist in the reminder ask |
| **"Here's what you can achieve in 3 months!"** f0-16, three icon rows | the plan: numbered rail and a gradient card | Re-lay | three flat rows from `buildPortfolio().stepParts`: your baseline, your first number, your unit. "What you'll know after a month", never "what you'll be" |
| **Super or free** f0-17, 18 | the paywall's one unasked placement is after the day-3 card (`ProgressMoment`, `app/rep/page.tsx:5184-5250`) | **Can't** | asking for money before a first score is the opposite of Ethos's order (#11), and it is a review risk |
| **"Where would you like to start?"** f0-19: Start from scratch / Find my level, RECOMMENDED | none | **New** | the best home for the room: "Straight to my 60 seconds" / "Practice interview first". Two rows and a tag. The room keeps every word Timothy wrote, and the app opens like Duolingo |
| **Final beat** f0-20: "Since you know a few words, let's start at Score 10!" | none | **New** beat | "Sixty seconds. That sets your first number." Button: Start |
| **LOADING and "designed to be fun like a game!"** f9-03 to 05 | none | skip | our recorder opens at once |
| **First lesson before an account** f9 | account first | **Re-order** | section 11. One screen from the final beat to Record: fold the unit intro's one line into the beat |
| Lesson chrome: X and bar, feedback shelf | recorder has a back link; the result is its own page | Re-lay | X at the left, the bar carried over from the walk so it fills to the end at the first score |
| **"Learning legend!"** f9-34: TOTAL XP, AMAZING 100%, SPEEDY 1:54, CLAIM XP | the glance: 3 stars, number, day line | Re-lay | three flat stat tiles with true numbers (Ethos score, fillers, words a minute), one lipped button |
| **"Now let's help you build a habit..."** f7-01, streak 1 with a week card, "What's a streak?" | `StreakMoment` exists; no explainer | Have + **New** explainer | "Miss a day, and it resets to 0." is a threat COPY-RULES:112 bans, and it is not true here: a freeze covers a day (one per 7-day week of your best run, 3 at most, `lib/streak.ts:16,324`), and two recordings the day after a miss keep a run of 2 to 6 days (`lib/streak.ts:154-156`). Say that instead |
| **Commit to a streak** f7-09 to 11: 7, 14, 30, 50, "You'll be 2x more likely..." | none | **New**, optional | 3, 7, 14, 30 are all in `STREAK_MILESTONES` (`lib/progress.ts:33`), and 7, 14, 30 have their own sound (`lib/sound-recipes.ts:769`). **No "2x more likely"**: we have no such number. Needs a reader too. If only one goal is built, build the daily one |
| **"Create a profile to save your progress!"** f7-16: CREATE PROFILE, LATER | `SaveGate`, no Demos, "Save my progress" / "Not now" | Re-lay | Demos and his bubble, then name, then Apple, Google, email. Decide whether Not now stays: #410 made the account compulsory; today's gate would send them to `/signup` on the next open anyway |
| **Profile** f2: age, name, email, password, one field a screen; errors inline in red | `/signup`, one card | Re-lay | one field a screen, each with the bar. The inbox step has no Duolingo twin and cannot go: it proves the address |
| **Contacts, find friends** f2 | no friends in Ethos | **Can't** | no social graph |
| **"Welcome, Sam Lee! Your profile has been successfully created."** f2-15 | `/auth/callback` "You're in" | Have | re-draw in the same stage |

---

## 13. A walk to build, layout 4

A proposal, not a decision. Draft words, each under the 15-word budget, no dashes.

| i | Kind | Demos says | Rows | Button | From layout 3 |
|---|---|---|---|---|---|
| 0 | landing | (wordmark and line) | | Get started / I already have an account | room (0) |
| 1 | beat | Hi, I'm Demos. I listen for a living. | | Next | |
| 2 | beat | Four quick questions, then you speak. | | Next | |
| 3 | question | How old are you? | 5 | Next | name (1), age (2) |
| 4 | question | How much have you practised? | 3, bars | Next | pains (3), level (4) |
| 5 | question | What do you notice when you talk? | 6 + Not sure yet, checkboxes | Next | |
| 6 | beat | Hand-crafting your lessons | 3 flat ticks | none | crafting (5) |
| 7 | beat | Let's make this a daily thing. | | Next | |
| 8 | question | How much a day? | 1, 2, 3 recordings | I'm committed, then the shake | |
| 9 | beat | That's 7 minutes of speaking in your first week. | | Next | |
| 10 | beat, only where it can ring | I'll remind you on days you haven't practised yet. | | Remind me | |
| 11 | beat | After a month you'll have this. | 3 flat rows from the plan | Next | plan (6) |
| 12 | question | Where do you want to start? | my 60 seconds / the interview first | Next | |
| 13 | beat | Sixty seconds. That sets your first number. | | Start | account (7), and anything past it |
| then | recorder, score, streak, explainer | | | | |
| then | profile | Save it, and tell me your name. | name, Apple, Google, email | | |

Four questions stand after "Four quick questions" (3, 4, 5, 8); the start choice is the way in, not one of them, or the line says five.

Notes on it:

- **Order of age and level.** An old walk left on the pains (3) is sent to the level (4), so nothing is skipped; its stored pains are still ticked when it gets to 5.
- **The name moves to the profile.** Duolingo does the same. The cost: Demos cannot say it during the walk, and `docs/onboarding-plan.md` argues for first. The gain: no typing before you speak, and an under-16's name is never typed. The plan's opening already has a no-name form (`OPENING.noName`).
- **`done` moves to step 13**, and `?step=plan` keeps opening 11 in edit mode for You.
- **Step 10 is not on every phone.** `go()` must step past it both ways, as it does for Apple's name today (page.tsx:493-498), and a walk stored on it must resume on 11.
- **The shake must open inside the tap** on "I'm committed": iOS gives motion only there (page.tsx:654-658).
- **Someone who signed in first** and has not finished the walk (a new Apple or Google account from "I already have an account") still walks it, without the second button on the landing and without the profile at the end. Today that is `signedIn` (313-314, 530) and `needsAccount === false` (306, 652, 715).
- **No Skip.** Every question has a row for "I don't know" or an obvious answer, and the age becomes a real gate.
- **The stage does not move.** Beats are Demos large in the middle with the bubble above him; questions are Demos small at the left with the bubble beside him. Between two questions only the words and the rows change. That means taking Demos and the bubble out of LessonScreen's keyed wrapper (696), or giving the walk its own shell. I would do the second: `LessonScreen` is also the unit intro and all six states of `app/practice/[trait]`, and its API is under test (`lib/copy.test.ts:429-444`: no `children`, no `description`, no `localStorage`).
- **The first frame.** The server draws step 0, and the head script (`lib/walk-boot.ts:86-131`) decides before paint whether this device should see it. Its own comment and `lib/walk-boot.test.ts:226-231` put the door on screen about 2 s before its code runs on a phone (1.1 s against 3.1 s). A lipped "Get started" would go down and up in that gap and do nothing, which is worse than a door that waits. Keep the early-press capture and hand it to the new button, or make Get started a real link.

---

## 14. Decisions only Timothy can make

1. **The room.** It is his idea, his words, and about 3,070 lines of code plus 520 of CSS. A Duolingo-like opening means it cannot be the first screen. I suggest the start choice (step 12). The alternatives: keep it first and lose the 1:1, or drop it.
2. **The account after the first lesson.** Reverses his #410 (4 Nov). Duolingo does it, `docs/onboarding-research.md:21` cites their +20% daily users for it, and it is nearly built.
3. **When the reminder is asked.** Duolingo asks before the lesson. He moved it to after on 4 Dec (#552, #554).
4. **The name** first, or at the profile.
5. **Skip** gone from every question.
6. **The shake** as how you commit to the daily goal.
7. **Not now at the end.** Whether a person may keep going without an account after the first score.

---

## 15. What pins the walk

### Unit tests

| Test | What it holds |
|---|---|
| `lib/onboarding.test.ts:21-60` and `gateMoment` below | the guide lines end "speak for 60 seconds.", ROAD_INVITE's count, `roomDue`, the wall |
| `lib/answers.test.ts:148-181` | the step table, layout number |
| `lib/walk-boot.test.ts:233-318` | the head scripts, and **source regexes** on page.tsx, Room.tsx and globals.css (289-307) |
| `lib/walk-carry.test.ts` | the link's walk, the pact key |
| `lib/welcome-idle.test.ts` | every Demos on `/welcome` goes through `IntroDemos`; exactly 2 in the room |
| `lib/copy.test.ts:246-272, 313-350, 429-444` | the acquisition line, `<Room` in page.tsx, "Hold to step in", 15 words, LessonScreen's API |
| `lib/room-script.test.ts`, `lib/room-*.test.ts` | his lines, the turn rules, the verdict, the tilt |
| `lib/talk.test.ts`, `lib/talk-render.test.ts`, `lib/intro-sound.test.ts` | the pace, the words, the blips |
| `lib/age-gate.test.ts` | 16 on the row, the stop, Terms and Privacy |
| `lib/portfolio.test.ts`, `lib/tip-labels.test.ts:184,354` | the plan's lines |
| `lib/title.test.ts:80-101`, `lib/today-colour.test.ts:406`, `lib/lesson-glyphs.test.ts:64`, `lib/tap.test.ts:56-104,209`, `lib/social-signup.test.ts:15,28`, `lib/settings-index.test.ts:300-303`, `lib/back-from.test.ts:36`, `lib/way-out.test.ts`, `lib/icon-polish.test.ts:88-102`, `lib/allowance-copy.test.ts:101`, `lib/og.test.ts:108`, `lib/type-scale.test.ts` | one line each about these files |

CI runs `npm test` and `npm run build` on every push (`.github/workflows/ci.yml`). It does **not** run the browser gates.

### Browser gates and cameras

| Script | State |
|---|---|
| `scripts/check-onboarding.mjs` | **stale.** Waits for "When do you want your minute?" at 446, 459, 475, 627, 647, a question removed on 4 Dec (#552). `docs/compliance/lawsuit-prevention.md:81` and STATE.md both record it as stopping there ("55 then a stop") |
| `scripts/check-room.mjs:724` | one check waits for the same removed question (STATE: 121 of 122) |
| `scripts/check-gaps.mjs:831` | answers "Evening" on a question that is gone, so by reading, its walk stops there and the plan and the account are never measured |
| `scripts/look-welcome.mjs:141` | waits for the text "Your first month", which crafting's "Setting your first month" also matches, so its plan photograph is the crafting screen again |
| `scripts/check-auth-onboard.mjs` (47), `check-room-mic.mjs`, `check-apple-signin.mjs`, `check-google-return.mjs`, `check-social-signup.mjs`, `check-signup-existing.mjs`, `check-ai-consent.mjs`, `check-motion.mjs:145-190`, `check-corners.mjs:138-152`, `check-fields.mjs:312`, `check-command.mjs:246` | each walks part of it |
| `scripts/look-intro-pop.mjs` | walks by what is on the screen, not by a list, so it survives a new order. Use it as the model |

---

## 16. Faults found on the way

1. Skip passes the age question with no answer (page.tsx:541-561). An under-16 who taps Skip gets in.
2. Three gates and one camera still look for the hour question or its place (section 15).
3. The crafting rows look pressable and are not (page.tsx:1072).
4. The email button is taller than Apple's and Google's beside it (no `leading-5`, page.tsx:901).
5. Dead code: `Hours`, the goal, context and time rows, `PACT_COPY.skip`, `dayOneNote`.
6. Stale comments that say the opposite of the code: page.tsx:152-158 and 730-752 ("Nothing here is gated: Not now goes straight to the floor"), 168-172 and 535 ("the questions are 1 to 5").
7. Several scripts seed `ageBand: "19-22"`, `goal: "work"`, `pains: ["blank"]`, ids that no longer exist; `cleanAnswers` drops them, so those cameras photograph someone who answered less than they think. Eleven scripts also seed `ethos.gates.*`, where the app reads `ethos.gate.*`.
8. The reminder is never offered inside the iPhone app unless the person finds Settings.

---

## 17. Photographs

In `(session scratch, not kept) audit/tmp-onboarding/`:

- `cam/01-door` to `cam/22-signup-under16`, `-390x844-light`: the walk, the room included.
- `-390x844-app-light`: the same in the app's shell (stub), with Apple above Google at `17-account`.
- `-390x844-dark`: the same walk without the scene, the age stop included. Sheet: `cam-dark.jpg`.
- `cam/30-unit-intro` to `40-next-screen`, `-light` (account) and `-guest-light` (guest; 40 is the save wall).
- Sheets `cam-a.jpg` to `cam-d.jpg`, and Duolingo's `f2.jpg`, `f3.jpg`.
- Scripts: `first-run.mjs`, `first-run-slow.mjs`, `after-walk.mjs`, `measure-ours.mjs`, `talkpace.py`.

Not photographed: 320x568, real phones, Google's and Apple's own sheets, the room's scene in dark.

## 18. Not read

Read whole: `app/welcome/page.tsx`, `Room.tsx`, `RoomArt.tsx`, `lib/room-*.ts` (not the tests), `Talk.tsx`, `lib/talk.ts`, `IntroDemos.tsx`, `ShakePact.tsx`, `Says.tsx`, `SpeechBubble.tsx`, `LessonScreen.tsx`, `lib/age-gate.ts`, `lib/walk-boot.ts`, `lib/walk-carry.ts`, `lib/intro-sound.ts`, `lib/onboarding.ts`, `lib/answers.ts`, `lib/answers-sync.ts`, `lib/portfolio.ts`, `content/portfolio.ts`, `lib/apple-auth.ts`, `lib/native-oauth.ts`, `docs/onboarding-plan.md`, `docs/onboarding-research.md`.

Read in part: `components/room/art/*` (structure and layers, not every path of the drawing), `AuthForm.tsx` (the account paths), `app/rep/page.tsx` (the first-take path), `lib/auth.ts` (sign-up and Google), `lib/native-reminders.ts` (the header, the plan function, the permission calls), `scripts/check-onboarding.mjs`, `look-welcome.mjs`, `check-room-mic.mjs`.

By their list of checks only: `check-room.mjs`, `check-auth-onboard.mjs`, `check-social-signup.mjs`.

Not read: `components/ui/Overlay.tsx`, `components/RepResult.tsx` beyond grep hits, `lib/portfolio.test.ts` beyond grep hits, the room's tilt, media and verdict tests, `docs/brand.md`, `docs/voice.md`, most of DECISIONS.md. No unit test and no gate was run by me: their states above come from reading them and from STATE.md.

While I worked, another session added untracked folders to the repo (`app/workbench/feel`, `components/press`, `components/demos`). I did not touch or audit them.
