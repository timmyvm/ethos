# Pressables: every kind of thing a person can press

Repo at `d678a49` (branch `claude/adoring-faraday-s6l31x`), read on 23 December 2026. Nothing in the repo was changed. Line numbers are that commit's.

How it was counted: a script walked the syntax tree of all 216 `.tsx` files under `app/` and `components/` (tests and `app/workbench` left out) and listed every `<button>`, `<Link>`, `<a>`, `<summary>`, `<select>`, range input, pressable `<label>` and pressable `role`. Each one was then sorted into a family by hand after reading it. The pressed state was measured on 43 live screens at 390 wide in light, by holding a mouse on each control and reading what changed. Part of that run fell into the app's own lite graphics (section 2), so anything said here about the scale comes from the screens that still had motion, and from separate runs for Record, Today's circles and the introduction.

## 1. The numbers

| | |
|---|---|
| Pressable elements written in JSX | 340, in 102 files |
| Controls (a picker's `<select>` and its `<label>` are one; the price stair's slider role comes from a spread, `components/premium/Stair.tsx:354`) | 338 |
| Dead ones, never drawn in the app | 4: `components/TopicRoulette.tsx:62,71` (imported at `app/page.tsx:24`, never rendered), `components/TraitCard.tsx:80`, `components/home/HomeCards.tsx:74` (both only in the workbench) |
| Places on screens once shared pieces are multiplied by their uses (loops counted once) | 543 |
| Button-like controls (primary, tonal, arrow, secondary, brand, and four destructive buttons) | 128, in 50 files |
| Filled taps (primary + tonal + arrow) | 95: 73 + 13 + 3 wear a class from `lib/ui.ts`; 6 are written another way |
| Controls that show nothing at all when pressed | 62 |
| Controls with a haptic | 51 of 340. Of the 95 filled taps, 26 |
| Spellings of the secondary pill (margins ignored, here and below) | 21 for 26 buttons |
| Spellings of the quiet text link | 38 for 69 links |
| Spellings of a dismiss (Done, Not now, Not yet, Skip, Close, Cancel) | 19 for 22 |
| Spellings of a list row | 26 for 34 |
| Looks of "disabled" | 8 |
| Things already drawn with a lip | 6: three you can press, three you cannot (section 5) |

Pressed feedback in the code, all 337 non-select elements: `.press` 229, nothing 62, `.press-row` 34, a colour change 4, a rule of their own 4 (moment chip x2, proof token, tab), a wash 2 (Today's two mode rows), opacity 1 (segment), a fill 1 (transcript word).

## 2. How a press works today

| Rule | Line in `app/globals.css` | What it does |
|---|---|---|
| `.press:active` | 1219 | `transform: scale(0.97)` and a veil (`--press-veil`, ink at 5%, set at 1213 and 1216) laid on as a background-image |
| cards and tiles | 1225 | `scale(0.985)` instead |
| elevation | 1053 to 1064 | a pressed `.card` or `.elev-*` drops one shadow level |
| down | 1265 | 60ms on ease-out |
| up | 1247 | transform and shadow on the snappy spring, 354ms; colours 120ms, or 200ms on the filled taps |
| reduced motion | 1270 to 1280 | the scale is removed, the veil stays, 0ms |
| `.press-row:active` | 5568 | ink at 8% on at once, off over 420ms; never moves |
| `.tap` / `.tap-tonal` veil | 778, 783, 786 | white 16% on ink, dark 10% in dark, ink 7% on tonal |
| arrow tap | 820 | the arrow leans 2px right |
| `.nav-tab:active > svg` | 5011 | the mark dips to 0.86; the glass well swells (`data-pressed`, 5022) |
| `.segmented-option:active` | 5680 | opacity 0.6 |
| `.home-mode:active::before` | 7077 | a wash in the row's tone fades in |
| `.moment-chip:active > .moment-pill` | 4228 | the pill inside scales 0.97 |
| `.proof-token:has(> .proof-door:active)` | 4282 | the whole token scales 0.98 |
| `.tw:active` | 7653 | the word takes the surface fill |
| `.stair-col[data-pressed] .stair-block` | 5905 | **a real lip press**: in 2px, lip 4 to 2, driven by pointer events, not `:active` |
| `.room-hold[data-pressing]` | 8431 | scale 0.97 while it fills; full, 1.02 and a ring |
| the introduction's answer row | `app/welcome/page.tsx:1446` | **a real lip press in utilities**: down 2px, `border-b` 4 to 2, scale 0.985 |

Hover: only three things answer a pointer. `.text-link` turns ink (893), the desktop hint turns ink (8030), and six link constants on the legal pages carry `hover:` utilities. Buttons have none on purpose (`lib/ui.ts:24`).

Focus: one global ring, 2px terracotta at 2px (1133). It is redrawn in eleven other ways: inside grouped rows at -3px (5546 to 5563), on the moment pill (4199), on the proof token (4288), the stair (5826), mode rows at 6px (7081), words at 1px (7661), the toast in the ground's colour (7847), the room in white at 3px (8345), lesson rows by utility (`components/lessons/LessonCard.tsx:197`), the scrubber's track (`components/AudioScrubber.tsx:172`), the upload labels (`app/upload/page.tsx:49`). Three pickers and the name form use an **ink** ring (`app/settings/notifications/page.tsx:489`, `components/rep/ReminderAsk.tsx:286,472`, `app/settings/profile/page.tsx:93`). Fields switch the ring off and use a terracotta edge (`lib/ui.ts:97`).

Loading: no spinner anywhere. A busy button keeps its shape and changes its words ("Saving…", "One moment…", about 20 strings), so its width can change. Two taps show a skeleton bar while the page reads (`app/lessons/[id]/page.tsx:329`, `app/say/page.tsx:204`).

Haptics: `components/ui/TapTick.tsx` plays on `click` (line 55), which is the finger coming up, not going down. 43 are placed by hand. A link cannot hold one, and 46 of the 95 filled taps are not buttons (43 `Link`, 2 `a`, 1 `label`); 5 of those ask for it by hand.

### Measured, not read

- **Record never goes down.** Its idle "breathing" is a CSS animation on `transform` (`.rec-wait`, 2061), and an animation beats `.press:active`. Held for 260ms the button went from 1.016 to 1.009, which is only the breath. The veil and the shadow change; the button does not move. Same class at `app/rep/page.tsx:3390` and `app/say/test/page.tsx:578`. Shot: `record-pressed.png`, beside this file.
- **Today's two glass circles and the three tip tiles jump** instead of moving: `.home-glyph` (6978) and `.tip-tile` (3144) set their own `transition` later in the file, without `transform`, so the scale is there in the first frame and gone in the first frame after.
- **Disabled buttons still press.** A `disabled` filled tap and a waiting tap both scale to 0.97 with the veil (measured in Chromium). Nothing in `.press:active` excludes them.
- **The lip in the introduction moves the page.** At 320 wide a two-line answer goes from 66 to 64px when pressed and the row under it jumps up 2px (402.2 to 400.2). One-line rows are held by their 56px minimum. Shot: `row-pressed-320.png`.
- **After "lite graphics" turns on, nothing moves.** Lite sets `data-motion="reduce"` (`lib/graphics.ts:96`), which removes every press scale. It turns itself on for an iPhone SE, XR, 11 or older, for a browser that reports 3GB or less, after a lost graphics context, and after one crash.
- Two targets are under 44: Terms and Privacy Policy under sign-up are 42.8 tall (`components/TermsLine.tsx:14`). A video marker is 6 by 14 (`components/PresenceCard.tsx:207`).

## 3. The families

"JSX" is elements written; "placed" is how many places on screens once shared pieces are multiplied.

| Family | JSX | Look today | Height, radius | Pressed | Disabled / loading | Who should own it |
|---|---|---|---|---|---|---|
| Primary tap (ink) | 75 | `ACTION_CLASS` (73 of 75) | 48, pill | scale .97 + white veil | grey (`DISABLED_CLASS`) on 18, opacity .6 on 2, no look while busy on 2 | `Button variant="primary"` |
| Tonal tap | 17 | `ACTION_TONAL_CLASS` 13, `.home-start` 2, `.room-tap` 1, by hand 1 | 48, pill, soft drop shadow | scale .97 + veil | busy is `aria-disabled` with no look | `Button variant="tonal"`, colours from the card |
| Arrow tap | 3 | `ACTION_ARROW_CLASS` + `TapArrow` | 48 with a 36px disc | same, arrow leans 2px | none | `Button arrow` |
| Secondary pill | 26 | written by hand, 21 ways | 44 (18) or 48 (8); 20 pills, 5 at radius 12, 1 half of a split pill; 1px edge on most | scale .97 + 5% veil | 4 different looks | `Button variant="secondary"`, sizes 48 and 44 |
| Brand sign-in | 3 | `GOOGLE_BUTTON` (`components/AuthForm.tsx:698`), `APPLE_BUTTON` (`components/AppleButton.tsx:36`) | 48, pill | same | Google: words only | `Button variant="brand"` |
| Text link | 69 | `.text-link` role or hand-written, 38 ways | 44 target | 36 press, 2 colour, 31 nothing | cream at 40% on the plum sheet | `TextButton` |
| Inline link in a sentence | 16 | underlined, 12 ways | by `::after` | 14 nothing | none | `InlineLink` |
| Dismiss | 22 | 19 ways; Done, Not now, Not yet, Skip, Close, Cancel | 44 | 11 press, 2 colour, 9 nothing | none | `TextButton`, and `SheetHead` for Done |
| Destructive | 11 | 3 rows and 3 pills with red words, 4 quiet grey words, 1 ink filled | 44 to 48 | rows light, pills scale, 3 of the grey words nothing | mixed | `Button variant="danger"`; `Row tone="destructive"` |
| Back | 7 | `.screen-bar-back` x6, `.home-another` x1 | 44, pill veil | scale + veil | none | `BackButton` (one component, 56 places) |
| Icon button | 9 | 8 ways: bare 44, bordered 44, glass 48, pencil 14 in 44, coins 44 and 64 | 44 to 64 | scale | opacity .6 on 1 | `IconButton`, bare and raised |
| Card door | 11 | `.card press`, one surface block, the proof token | content, radius 16 | scale .985, shadow drops | none | `PressCard` |
| List row | 34 | 26 ways: `.group-row press-row` 10, `.press-row` on its own 17, `.press` 4, mode rows 2, a bare summary 1 | 44 to 100, no radius | light 8%, does not move | opacity .6 or nothing | `Row` (`LinkRow`, `ActionRow` grown to cover all) |
| Tile | 5 | `.game-card.card`, `.tip-tile`, the drop zone | 56, 124, 133; the drop zone 220 and up; radius 16 | scale .985 | none | `PressCard size="tile"` |
| Chip | 6 | 4 ways: 44 pill, 22 pill in a 44 target, 35 topic chip | 22 to 44, pill | scale | none | `Chip` |
| Toast action | 2 | `.toast-action` | 36 seen, 44 reach | scale | none | `Button size="sm"` on ink |
| Segmented control | 1 | `ui/Segmented`, 5 uses | 40 in 44, or 44 large | opacity .6 | label at 30% ink | keep, redraw |
| Switch | 1 | `Toggle`, 9 uses, knob has two shadows | 48 by 29 in a row | knob stretches | none | keep, redraw |
| Answer row | 5 | introduction row (lipped), plan row, two settings lists, felt tile (lipped) | 48, 56, 124 | lip, scale, or light | words go grey | `Choice` |
| Stepper | 0 | there is none in the app | | | | none needed |
| Slider | 3 with the stair | `Stair`, scrubber's hidden range, 6px video marks | stair 120, track 32 | stair has a lip press; the range shows nothing | none | keep both, give the range a thumb |
| Record | 2 | the same class written twice | 96 circle, `elev-3` | **does not move** | `DISABLED_CLASS` on one | `RecordButton` |
| Tab bar | 1, five tabs | glass capsule 64 tall, sliding well | 52 by 67.6 at 390 | mark dips, well swells | none | `Nav` |
| Hold and pact | 2 | `.room-hold` 56 pill; full-screen pact | 56 | scale .97 while filling | none | their own |
| Transcript word | 1 | `.tw` | 44 by padding | surface fill | none | keep |
| Native picker | 3 | label over a hidden `<select>`: a row, a 56 field, half a split pill | 44 to 56 | press or light | opacity .6 | `SelectField` and `Row` |
| Command menu | 3 | desktop only | 44 | scale, or a lit row | none | keep, redraw `.keycap` |

## 4. One-offs that build their own look

1. `app/tester/page.tsx:525` "Yes, stop": an ink pill by hand (`bg-ink`, 44, 600 weight).
2. `app/shop/page.tsx:371` Buy: sage-700 fill, 44. `app/shop/page.tsx:351` Wear it: sage outline that fills when worn.
3. `app/you/page.tsx:665` Save: a surface pill with no edge. `app/you/page.tsx:1122` Premium door: a filled block (`DOOR_CLASS`, line 109).
4. `components/premium/ManageSheet.tsx:394` Keep my plan: 2px edge, no fill, the only one.
5. `components/WordSheet.tsx:365` Try again and `:383` Save: radius 12, not pills.
6. `components/tester/SendNumber.tsx:13` `keyClass`: radius 12 keys, 3 uses ("no pills pls", #412).
7. `components/rep/TakePanel.tsx:200` Play: `.take-play`, a pill cut from the warm panel.
8. `components/rep/ReminderAsk.tsx:315` a split pill (tap and picker in one clipped edge) and `:472` a 56 field that is a picker.
9. `app/welcome/page.tsx:895` Use an email instead: transparent with an edge.
10. `components/Paywall.tsx:895` the code's Unlock: tonal by hand with its own disabled fill.
11. Today: `.home-start`, `.home-glyph`, `.home-another` (`app/globals.css:6926` to 6998).
12. The room: `.room-hold`, `.room-tap`, `.room-link` (8331 to 8545).
13. `app/games/page.tsx:519` Unlock: the secondary pill plus `.pill-on-raised` because the surface fill sinks in dark.
14. `app/settings/profile/page.tsx:121` Save: terracotta words in a pill with no fill.
15. `app/settings/plan/page.tsx:266` Remove: hand-written, no press at all.
16. `app/boss/page.tsx:409` topic chips: the picked one gets a shadow.
17. `components/PresenceCard.tsx:207` video marks, 6 by 14, no press, no reach.
18. `components/ShakePact.tsx:276` Skip: hand-written, turns white with the fill.
19. Two copies of the sheet's Done outside `SheetHead`: `components/WordSheet.tsx:267`, `components/rep/WholeRecording.tsx:80`.
20. Copied constants: `STORE_LINK` twice (`components/Paywall.tsx:1058`, `components/premium/AppSheetV2.tsx:1312`), `FOOT_LINK` three times and `INLINE_LINK` three times across the legal pages, `NotYet` and `SheetDone` twice each.

Outside React, and easy to miss:

- `native/www/index.html:97` the iPhone app's offline page has its own button and its own press. It is inside the app binary, so its look only changes with an App Store build.
- `supabase/auth-email-templates/*.html` three emails, each with a coral button at radius 14 (`confirm-signup.html:34`).

## 5. Things that already wear a lip

| What | file:line | Pressable? |
|---|---|---|
| The introduction's answer rows | `app/welcome/page.tsx:1446` | yes |
| "How did that feel?" tiles | `components/tester/FeltCheck.tsx:45` | yes, but the lip does not go down |
| The price stair on the paywall | `app/globals.css:5861` | yes |
| The same stair on You's plan card, the manage sheet and the price drop | `components/premium/PlanCard.tsx:164`, `ManageSheet.tsx:363`, `Moments.tsx:77,175` | **no**, a picture |
| "Hand-crafting your lessons" rows | `app/welcome/page.tsx:1072` | **no**, a progress list |
| The tester code's four cells | `app/tester/page.tsx:285` | **no**, a field |

`.keycap` (7991) has a 2px foot too, on desktop only. If a lip means "press me", the three "no" rows have to lose it.

The other half of the same problem: a `.card` looks the same whether or not it can be pressed. Ten live ones can (`app/games/page.tsx:597,601,672`, `app/you/page.tsx:1292,1306`, `app/practice/[trait]/page.tsx:449`, `components/PresenceCard.tsx:42,102`, `components/premium/PlanCard.tsx:137,194`) and 52 elements that wear `.card` cannot.

## 6. "Disabled" has eight looks

1. `DISABLED_CLASS` (`lib/ui.ts:66`): grey fill, stone-400 words. The house look, 24 places in code, two of them the waiting tap and one Google's half of it.
2. Faded to 60%: `disabled:opacity-60` at `app/settings/account/page.tsx:236,244`, `components/settings/GuestSignOut.tsx:94,102`, `app/settings/profile/page.tsx:121`, `components/home/HomeHero.tsx:401`, `components/settings/Rows.tsx:193`; by hand at `components/AiConsentGate.tsx:221`, `components/rep/ReminderAsk.tsx:318,352,474,520`.
3. Gone (opacity 0): `app/say/test/page.tsx:590`.
4. Cream words at 40%: the plum sheets' link row.
5. Cream fill at 10%: `components/Paywall.tsx:898`.
6. Same button, grey words: `components/premium/ManageSheet.tsx:292,402`, `components/ModPicker.tsx:82`, the introduction's fourth pain.
7. Words at 30% ink: a segmented option (`components/ui/Segmented.tsx:96`).
8. No look at all while busy: `components/Paywall.tsx:834,972`, `components/premium/AppSheetV2.tsx:713,1250`, `components/premium/ManageSheet.tsx:406,434,447,524`, `app/settings/notifications/page.tsx:220,439`, `app/settings/plan/page.tsx:281`.

Inside sheets busy is `aria-disabled`, never `disabled`, on purpose: a disabled button drops the keyboard's focus to the page behind (`components/Paywall.tsx:832`, `components/premium/ManageSheet.tsx:505`). The shared Button needs both.

## 7. What one Button has to carry

128 call sites need, between them: `button` 79, `Link` 46, `a` 2, `label` for the file picker 1; `type="submit"` 8; a `ref` 8 (`app/settings/account/email/page.tsx:95`, `app/settings/account/page.tsx:231`, `app/settings/account/password/page.tsx:127`, `app/settings/data/page.tsx:516`, `components/ShakePact.tsx:264`, `components/room/Room.tsx:1058,1125`, `components/settings/GuestSignOut.tsx:89`); `disabled` 33; `aria-disabled` 12; `aria-busy` 16; `data-*` hooks 20; `aria-label` 6; a leading mark (Google, Apple, check, play, plus); a trailing arrow; a skeleton in place of words 2; the haptic moment; `onClickCapture` 1; `aria-pressed` 1; `style` for the two tint colours 1. What call sites add in `className` on top of the shared classes is a margin (55 of the 128), a width or flex rule (27), `relative` for the haptic, an arrival class, and a fade written by hand (2).

A small set that covers all 338:

| Piece | Owns | Controls |
|---|---|---|
| `Button` | primary, tonal, arrow, secondary, brand, the four destructive buttons, the toast's action | 130 |
| `TextButton` and `InlineLink` | text links, inline links, dismisses, the four quiet deletes | 111 |
| `IconButton`, `BackButton` | icon buttons, backs | 16 |
| `PressCard` and `Chip` | card doors, tiles, chips | 22 |
| `Row` | doors, actions, expanders, the switch, the time row, the three red rows | 39 |
| `SelectField` | the reminder's two pickers | 2 |
| `Choice` | the introduction's rows, the plan rows, two settings lists, the felt tiles | 5 |
| `RecordButton` | Record, twice | 2 |
| kept and redrawn | `Segmented`, `Stair`, the scrubber and its marks, `Nav`, the hold, the pact, a transcript word, the command menu's three | 11 |

They should share one press: one class or hook that moves the face, so the depth, the timing and the reduced-motion answer are set once.

## 8. What will bite

1. **Reduced motion and lite graphics kill the press.** `:root[data-motion="reduce"] .press:active { transform: none }` (1270) also runs on every older iPhone through lite. The drop is feedback, not decoration: it has to survive, landing at once.
2. **Record's breath beats the press.** Put the breath on a wrapper or stop it on press (2061, `app/rep/page.tsx:3390`).
3. **A lip in the flow moves the page.** Changing `border-bottom-width` shrinks anything taller than its minimum height. Draw it as a shadow or a layer and move the face with `transform`.
4. **Clipped parents cut a lip drawn outside the box.** `.inset-group` (5491) clips; `Morph` clips with 4px of room (`components/premium/ManageSheet.tsx:610`), so 4 fits and 5 does not; the reminder's split pill clips (`components/rep/ReminderAsk.tsx:317`); so do the sheets' scrollers.
5. **A pressed state kept in JavaScript can stick.** A sheet takes the pointer after 10px of drag (`components/ui/Overlay.tsx:698`), a tab swipe turns pointer events off on the page (`app/globals.css:1402`), and the press that stops a gliding sheet is swallowed (`Overlay.tsx:568`). Listen for cancel and lost capture on the window.
6. **The page can leave before the button comes back up.** Today's Start opens a view transition on the click (`components/home/HomeHero.tsx:153`), which photographs the button as it is, mid-press. 43 filled taps are links and go straight to the next page; the spring up is 354ms.
7. **`TapTick` must stay a direct child of the `<button>`.** It listens on its parent (`components/ui/TapTick.tsx:48`) and in Safari lays a label over it (`.tap-tick`, 633). Put it inside a moving face and the haptic goes to a `<span>`. It may never sit in a link (`lib/tap-tick.test.ts` checks the source).
8. **The haptic is on the way up.** For a button that goes down, the tick belongs at contact. It is `click` today so that no `await` can come first.
9. **Our cameras cannot see `:active` under a finger.** In this Chromium, touch emulation never sets it, even on a blank page. A press strip shot with touch will look dead; use a mouse hold, or drive the look from pointer events.
10. **Four pixels everywhere.** Taps are exactly 48 so a sticky shelf is a whole pixel (`lib/ui.ts:31`), and Today, the recorder and the introduction are fitted to the pixel at 320x568. A lip adds height to every shelf (15 `FooterShelf`).
11. **Continuous corners exist only in Chromium.** Radius 12 is drawn as 16.2 with a superellipse there and as a plain 12 in every other browser (8041 to 8090), the phone's included. Judge the lip's corners on the phone's version too.
12. **Tests pin the old look.** `lib/tap.test.ts` (21 tests: ink fill, pill, no `bg-`, the 36px disc, which three files wear the arrow, exactly 5 tonal taps in the paywall), `lib/today-colour.test.ts:204-253,494-512`, `lib/hero-stage.test.ts:60,108-111`, `lib/lesson-up-next.test.ts:128-133`, `lib/log-view.test.ts:80-105,155-170`, `lib/icon-polish.test.ts:54-76`, `lib/paywall-v2.test.ts:47-72,136-140`, `lib/toast-edge.test.ts:40`, `lib/destructive.test.ts` (red is "a word's colour, never a fill", and the six files that may use it), `lib/social-signup.test.ts:56`, `lib/corners.test.ts` (any new radius class joins the block), `lib/css-readers.test.ts` (no unused class may stay).
13. **The App Store sheet is held byte for byte.** 24 files in `scripts/golden/paywall-app-v1/` are the v1 paywall's HTML with its classes. Changing `ACTION_TONAL_CLASS`, `STORE_LINK` or the sheet's markup breaks them (`scripts/check-app-money.mjs`, `GOLDEN_WRITE=1` rewrites).
14. **Camera and check scripts find things by class**: `.home-start`, `.home-another`, `.tap`, `.tap-tonal`, `.premium-wall`, `.screen-bar-back`, `.toast-action`, `.nav-glass`, `.tw`, `.stair-col`. Keep the names or the `data-` hooks.
15. **`lib/ui.ts` is a plain module on purpose** (its first comment): a class string exported from a `"use client"` file reached server pages as nothing. `not-found`, About, Privacy and Terms are server pages.
16. **The final "Cancel plan" is the ink primary** (`components/premium/ManageSheet.tsx:406`) beside a hollow Keep. In a language where the filled button is the good answer, that one points the wrong way.
17. **The veil is a background-image** (1219) and wipes any gradient or lip painted as one; the dark card has a special case for it (1230).

## 9. The prototype that arrived during this count

`components/press/` and `app/workbench/feel/` appeared in the working tree, untracked, while this was being written. They are not in any number above. Read once, near 04:50, against the call sites:

- **It already answers four of the traps.** `engine.ts` writes `data-down` from pointer events, holds a quick tap down for 95ms, lets go on cancel and on a slide off, skips `disabled` and `aria-disabled`, and `press.css` keeps the drop under reduced motion.
- **Margins do not work on `.key`.** `press.css` is unlayered and sets `margin`, `width` and `padding`, and unlayered rules beat every Tailwind utility. Measured: `key mt-7` has a top margin of 0, where `mt-7` alone has 28; `w-auto` and `px-4` are ignored too. 55 call sites pass a margin. Put `.key` in `@layer components`, or give it no margin of its own above.
- **`Key` is only a `<button>`.** 49 call sites are a `Link`, an `a` or a `label`. The class and the listener work on any element; the component does not yet.
- **`Key busy` loses its name.** The words are replaced by a spinner hidden from readers, and it is neither `disabled` nor `aria-disabled`, so it still goes down and still fires.
- **No haptic yet.** `attachPress` takes an `onDown`, which is the right moment, but `TapTick` also plays on click: keep one or the app ticks twice. Safari on an iPhone can only tick through `TapTick`'s label.
- **`Choices` has no arrow keys and is not one tab stop.** Today's radio sets are, through `useRovingRadio` (six calls: `app/welcome/page.tsx:1296,1342`, `components/ui/Segmented.tsx:60`, `components/settings/AnswerPicker.tsx:57`, `components/premium/AppSheetV2.tsx:1127`, `components/picture/PictureChoices.tsx:31`).
- **A press that only stops a gliding sheet will still dent the key under it**, because the listener hears it before the sheet swallows it (`components/ui/Overlay.tsx:568,976`).
- **Rows, links, chips, segments, the switch and transcript words** are not in `PRESSABLE`; they need `data-press` or a class.

## 10. Not read, not seen

- `app/workbench` (left out as asked), `DECISIONS.md` and `docs/` beyond a search, `STATE.md` beyond a search.
- Not drawn on screen here, read in code only: the iPhone app's v2 paywall, the manage sheet, the price drop, the roulette, the difficulty list, the boss library, Hostile Q&A past its first screen, Say it better's test, the reminder ask, the undo toast, the consent sheet, Apple's button, the command menu.
- Nothing was tested on an iPhone. `:active` under a real finger was not measured.
- Dark was read in the tokens and photographs, not measured control by control.

## 11. Shared pieces, and how often a screen places them

| Piece | pressables it defines | placed |
|---|---|---|
| Toggle (settings/Rows.tsx:69) | 1 | 9 |
| LinkRow (settings/Rows.tsx:150,154) | 2 | 21 |
| ActionRow (settings/Rows.tsx:187) | 1 | 13 |
| ScreenHeader back (ui/ScreenHeader.tsx:192) | 1 | 32 |
| BackLink (ui/ScreenHeader.tsx:259) | 1 | 10 |
| ErrorState retry (ui/ErrorState.tsx:43) | 1 | 5 |
| ErrorLine retry (ui/ErrorState.tsx:88) | 1 | 23 |
| ErrorLine Email us (ui/ErrorState.tsx:94) | 1 | 3 |
| Segmented (ui/Segmented.tsx:81), as controls | 1 | 5 |
| SheetHead Done (ui/SheetHead.tsx:47) | 1 | 7 |
| UndoToast Undo (ui/Toast.tsx:105) | 1 | 4 |
| ShowPassword (NewPassword.tsx:173) | 1 | 3 |
| AppleButton (AppleButton.tsx:138) | 1 | 3 |
| AiReport (AiReport.tsx:40) | 1 | 5 |
| MomentChip (rep/MomentChip.tsx:35) | 1 | 3 |
| SayChip (say/useMoments.tsx:157) | 1 | 3 |
| GameTile (games/page.tsx:597,601) | 2 | 4 |
| LogRow (log/LogRow.tsx:113,120) | 2 | 3 |
| PracticeLink (log/GamesLog.tsx:123) | 1 | 2 |
| TipStrip tile (rep/TipStrip.tsx:75) | 1 | 3 |
| TipLine (rep/TipStrip.tsx:273) | 1 | 4 |
| AudioScrubber (4 pressables) | 4 | 12 |
| Introduction Row (welcome/page.tsx:1433) | 1 | 3 |
| ManageSheet Row (premium/ManageSheet.tsx:524) | 1 | 3 |
| NotYet (Paywall.tsx:1027, AppSheetV2.tsx:1206) | 2 | 10 |
| SheetDone (Paywall.tsx:1041, AppSheetV2.tsx:1216) | 2 | 3 |
| EmailUs (AppSheetV2.tsx:1267) | 1 | 3 |
| PermissionHelp Check again (PermissionHelp.tsx:93) | 1 | 2 |
| MarketingLink (MarketingBack.tsx:134,157) | 2 | 5 |
| SaveProgress (2 pressables) | 2 | 6 |
| GuestSignOut confirm (2 pressables) | 2 | 4 |
| DeleteRow (settings/account/page.tsx:270) | 1 | 2 |
| TimeRow (settings/notifications/page.tsx:489) | 1 | 2 |
| AnswerPicker row | 1 | 2 |
| PictureChoices row | 1 | 2 |
| PictureProblem retry | 1 | 2 |
| SendNumber | 1 | 2 |
| PresenceScore door | 1 | 2 |
| PresenceDetail door | 1 | 2 |
| SupportSheet (3 pressables) | 3 | 6 |
| TesterPaused | 1 | 2 |
| SettingsButton (gear) | 1 | 2 |
| MatchCheck Save note | 1 | 2 |
| LessonScreen tap (LessonScreen.tsx:600,605,610) | 3 | 12 |
| LessonScreen and StageScreen back (675, 904) | 2 | 11 |
| TermsLine (2 links) | 2 | 4 |
| results primary() (rep/page.tsx:4745) | 1 | 2 |
| all | 64 | 273 |

338 controls less 4 dead, less 64 defined here, plus 273 placed, is 543.

## 12. Every call site

### Primary tap (ink): 75 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| app/(marketing)/about/page.tsx:102 | Link | Take the floor | `${ACTION_CLASS} mt-6` | press | - | - |
| app/(marketing)/about/page.tsx:198 | Link | Take the floor | `${ACTION_CLASS} mt-10` | press | - | - |
| app/auth/callback/page.tsx:225 | Link | {onward.label} | `${ACTION_CLASS} mt-7 max-w-[320px]` | press | - | - |
| app/auth/callback/page.tsx:238 | Link | Back to Account | `${ACTION_CLASS} mt-7 max-w-[320px]` | press | - | - |
| app/auth/callback/page.tsx:252 | Link | Try again | `${ACTION_CLASS} mt-7 max-w-[320px]` | press | - | - |
| app/auth/callback/page.tsx:276 | Link | Back to Account | `${ACTION_CLASS} mt-7 max-w-[320px]` | press | - | - |
| app/auth/callback/page.tsx:289 | Link | Back to Account | `${ACTION_CLASS} mt-7 max-w-[320px]` | press | - | - |
| app/auth/callback/page.tsx:301 | Link | Sign in | `${ACTION_CLASS} mt-7 max-w-[320px]` | press | - | - |
| app/auth/forgot/page.tsx:82 | Link | Back to sign in | `ACTION_CLASS` | press | - | - |
| app/auth/forgot/page.tsx:110 | button | {busy ? "Sending…" : "Email me a reset link"} | `${ACTION_CLASS} ${DISABLED_CLASS} mt-5` | press | disabled, DISABLED_CLASS | - |
| app/auth/reset/page.tsx:140 | Link | {onward.label} | `ACTION_CLASS` | press | - | - |
| app/auth/reset/page.tsx:153 | Link | Get a new link | `ACTION_CLASS` | press | - | - |
| app/auth/reset/page.tsx:197 | button | {busy ? "Saving…" : "Save it"} | `${ACTION_CLASS} ${DISABLED_CLASS} mt-5` | press | disabled, DISABLED_CLASS | - |
| app/boss/page.tsx:442 | Link | See your take | `ACTION_CLASS` | press | - | - |
| app/boss/page.tsx:446 | button | Start reading | `${ACTION_CLASS} ${DISABLED_CLASS` | press | disabled, DISABLED_CLASS | - |
| app/calibrate/page.tsx:333 | button | Start the camera | `${ACTION_CLASS} ${DISABLED_CLASS` | press | disabled, DISABLED_CLASS | - |
| app/calibrate/page.tsx:364 | button | Record {TAKE_SECONDS} s | `${ACTION_CLASS} mt-4` | press | - | - |
| app/error.tsx:47 | button | Try again | `${ACTION_CLASS} mt-7 max-w-[300px]` | press | - | - |
| app/games/page.tsx:360 | Link | {startLabel} | `${ACTION_CLASS} relative mt-3` | press | - | - |
| app/history/page.tsx:328 | Link | Today's practice | `${ACTION_CLASS} arrive mt-3` | press | - | - |
| app/hostile/page.tsx:881 | button | Record my take {!capped && } | `${ACTION_CLASS} ${DISABLED_CLASS` | press | disabled, DISABLED_CLASS | TapTick primary |
| app/hostile/page.tsx:971 | button | Done | `${ACTION_CLASS} mt-7` | press | - | TapTick null |
| app/hostile/page.tsx:1093 | button | Record my answer · {ANSWER_SECONDS} s | `${ACTION_CLASS} mt-4` | press | - | TapTick primary |
| app/hostile/page.tsx:1223 | button | Another claim | `${ACTION_CLASS} mt-7` | press | - | - |
| app/hostile/page.tsx:1238 | Link | Back to {parent.label} | `${ACTION_CLASS} mt-7` | press | - | - |
| app/hostile/page.tsx:1310 | button | {failure.waiting ?? failure.tap} {!failure.waiting && } | `failure.waiting ? WAITING_TAP_CLASS : ACTION_CLASS` | press | aria-disabled | TapTick primary |
| app/lessons/[id]/page.tsx:308 | Link | {complete ? "Run it again" : done === 0 ? "Start" : `Pract | `ACTION_CLASS` | press | - | - |
| app/lessons/[id]/page.tsx:329 | button | Loading your progress | `${ACTION_CLASS} ${DISABLED_CLASS` | press | disabled, aria-busy, DISABLED_CLASS | - |
| app/not-found.tsx:20 | Link | Back to today | `${BACK_TO_TODAY} mt-7 max-w-[300px]` | press | - | - |
| app/rep/page.tsx:2766 | button | {t.label} | `WAITING_TAP_CLASS` | press | aria-disabled | - |
| app/rep/page.tsx:2773 | Link | {t.label} | `PRIMARY` | press | - | - |
| app/rep/page.tsx:2787 | button | {t.label} | `PRIMARY` | press | - | TapTick primary |
| app/rep/page.tsx:3471 | button | I'm ready | `PRIMARY` | press | - | - |
| app/rep/page.tsx:5158 | Link | Save my progress | `PRIMARY` | press | - | - |
| app/rep/page.tsx:5228 | button | See Premium | `PRIMARY` | press | - | - |
| app/say/page.tsx:204 | button | Loading | `${ACTION_CLASS} ${DISABLED_CLASS} mt-5` | press | disabled, aria-busy, DISABLED_CLASS | - |
| app/say/page.tsx:222 | Link | Today's practice | `${ACTION_CLASS} mt-5` | press | - | - |
| app/say/page.tsx:240 | Link | {testLabel(lists.due.length)} | `${ACTION_CLASS} mt-5` | press | - | - |
| app/say/page.tsx:253 | Link | Today's practice | `${ACTION_CLASS} mt-3` | press | - | - |
| app/say/test/page.tsx:353 | Link | Today's practice | `ACTION_CLASS` | press | - | haptic(primary) |
| app/say/test/page.tsx:382 | Link | {failedRead ? "Try again" : "Today's practice"} | `ACTION_CLASS` | press | - | - |
| app/say/test/page.tsx:535 | button | {i + 1 >= total ? "See how you did" : "Next"} | `${ACTION_CLASS} relative w-full` | press | - | TapTick primary |
| app/settings/account/email/page.tsx:65 | Link | Back to Account | `${ACTION_CLASS} mt-6` | press | - | - |
| app/settings/account/email/page.tsx:95 | button | {busy ? "Sending…" : "Send the link"} | `${ACTION_CLASS} ${DISABLED_CLASS} mt-5` | press | disabled, DISABLED_CLASS | - |
| app/settings/account/password/page.tsx:74 | Link | Back to Account | `${ACTION_CLASS} mt-6` | press | - | - |
| app/settings/account/password/page.tsx:127 | button | {busy ? "Saving…" : first ? "Set password" : "Change passw | `${ACTION_CLASS} ${DISABLED_CLASS} mt-5` | press | disabled, DISABLED_CLASS | - |
| app/settings/notifications/page.tsx:195 | button | Allow notifications | `ACTION_CLASS` | press | - | - |
| app/settings/notifications/page.tsx:417 | button | Allow notifications | `ACTION_CLASS` | press | - | - |
| app/shop/page.tsx:371 | button | {busy === item.id ? "Buying…" : "Buy"} {busy === null && } | `press font-display mt-3 min-h-11 w-full rounded-tap border border-transparent bg-sage-700 px-5 py-2.5 text-row text-sage-ink transition-colors ${ justBought ? "arrive " :` | press | disabled, DISABLED_CLASS | TapTick primary |
| app/tester/page.tsx:185 | button | {busy ? "Saving…" : CONSENT.agree} | `${ACTION_CLASS} ${DISABLED_CLASS` | press | aria-disabled, DISABLED_CLASS | - |
| app/tester/page.tsx:242 | button | {busy ? CODE_COPY.busy : CODE_COPY.action} | `${ACTION_CLASS} ${DISABLED_CLASS} mt-4` | press | disabled, aria-busy, DISABLED_CLASS | - |
| app/tester/page.tsx:448 | Link | {onward.label} | `ACTION_CLASS` | press | - | - |
| app/tester/page.tsx:525 | button | {JOINED_COPY.stopYes} | `press inline-flex min-h-11 items-center rounded-tap bg-ink px-4 text-body font-semibold text-ground ${state === "busy" ? DISABLED_CLASS : ` | press | disabled, DISABLED_CLASS | - |
| app/upload/page.tsx:236 | label | Choose a file | `${ACTION_CLASS} mt-6 cursor-pointer ${PEER_FOCUS` | press | - | - |
| app/upload/page.tsx:293 | Link | See the Log | `${ACTION_CLASS} flex-1` | press | - | - |
| app/you/page.tsx:814 | Link | Create my account | `${ACTION_CLASS} mt-3` | press | - | - |
| app/you/page.tsx:1429 | Link | {practiseLabel(trait.key)} | `${ACTION_CLASS} mt-6` | press | - | - |
| components/AiConsentGate.tsx:215 | button | {status === "failed" ? AI_CONSENT_COPY.retry : AI_CONSENT_ | `${ACTION_CLASS} relative ${saving ? "opacity-60" : ` | press | disabled, aria-busy, opacity-60 | TapTick primary |
| components/AuthForm.tsx:406 | Link | Sign in | `ACTION_CLASS` | press | - | - |
| components/AuthForm.tsx:410 | Link | Back to the floor | `ACTION_CLASS` | press | - | - |
| components/AuthForm.tsx:631 | button | {busy ? signingIn \|\| mode === "signin" ? "Signing in…" : | `${ACTION_CLASS} ${DISABLED_CLASS} mt-5` | press | disabled, DISABLED_CLASS | - |
| components/LessonScreen.tsx:605 | Link | {action.label} | `ACTION_CLASS` | press | - | haptic(primary) |
| components/LessonScreen.tsx:610 | button | {action.brand?.mark} {action.label} {/* The walk's Next an | `action.brand ? action.brand.className : `${ACTION_CLASS} ${DISABLED_CLASS` | press | disabled, DISABLED_CLASS | TapTick primary |
| components/PermissionHelp.tsx:93 | button | Check again | `${ACTION_CLASS} mt-5` | press | - | - |
| components/StreakMoment.tsx:446 | button | Continue | `${ACTION_CLASS} relative` | press | - | TapTick primary |
| components/SupportSheet.tsx:41 | a | {line.action.label} | `${ACTION_CLASS} mt-6` | press | - | - |
| components/TopicRoulette.tsx:71 (dead) | button | Take this one | `${ACTION_CLASS} ${DISABLED_CLASS} flex-1` | press | disabled, DISABLED_CLASS | - |
| components/premium/ManageSheet.tsx:434 | button | {busy === "resume" ? MANAGE_COPY.busy : MANAGE_COPY.keep} | `ACTION_CLASS` | press | aria-disabled, aria-busy | - |
| components/premium/ManageSheet.tsx:447 | button | {busy === "portal-tap" ? MANAGE_COPY.busy : MANAGE_COPY.up | `ACTION_CLASS` | press | aria-disabled, aria-busy | - |
| components/rep/ReminderAsk.tsx:509 | button | {ASK_COPY.done} | `${ACTION_CLASS} relative` | press | - | TapTick primary |
| components/rep/ReminderAsk.tsx:514 | button | {status === "failed" ? ASK_COPY.retry : ASK_COPY.remind} { | `${ACTION_CLASS} relative ${saving ? "opacity-60" : ` | press | disabled, aria-busy, opacity-60 | TapTick primary |
| components/room/Room.tsx:1125 | button | {ROOM_COPY.next} {ready && } | `${ACTION_CLASS} relative ${ready ? "arrive" : "invisible` | press | disabled | TapTick primary |
| components/say/SayCard.tsx:83 | Link | Today's practice | `${tap} mt-5` | press | - | - |
| components/say/SayCard.tsx:96 | Link | {testLabel(lists.due.length)} | `${tap} mt-5` | press | - | - |
| components/settings/SaveProgress.tsx:17 | Link | Create my account | `${ACTION_CLASS} mt-4` | press | - | - |

### Tonal tap (cut from a coloured card): 17 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| components/Paywall.tsx:780 | Link | {STORE_COPY.signInToIt} | `${ACTION_TONAL_CLASS} mt-3` | press | - | - |
| components/Paywall.tsx:834 | button | {store === "busy" ? STORE_COPY.busy : store === "noProduct | `${ACTION_TONAL_CLASS} relative` | press | aria-disabled, aria-busy | TapTick primary |
| components/Paywall.tsx:895 | button | {redeeming ? PAYWALL_COPY.unlockBusy : PAYWALL_COPY.unlock | `press font-display tap-tonal min-h-12 shrink-0 rounded-tap px-6 text-body font-bold transition-colors disabled:bg-cream/10 disabled:text-cream/60 disabled:shadow-none` | press | disabled | - |
| components/Paywall.tsx:931 | Link | {PAYWALL_COPY.createAccount} | `${ACTION_TONAL_CLASS} mt-3` | press | - | - |
| components/Paywall.tsx:972 | button | {phase === "busy" ? PAYWALL_COPY.busy : held ? held.kind = | `ACTION_TONAL_CLASS` | press | aria-disabled, aria-busy | - |
| components/Paywall.tsx:1041 | button | {APP_PAYWALL_COPY.done} | `${ACTION_TONAL_CLASS} ${className` | press | - | - |
| components/ShakePact.tsx:264 | button | {PACT_COPY.next} | `${ACTION_TONAL_CLASS} relative` | press | - | TapTick primary |
| components/home/HomeHero.tsx:288 | Link | Start | `home-start press` | press | - | haptic(primary) in start() |
| components/home/HomeHero.tsx:392 | button | Take this one | `home-start press` | press | - | TapTick primary |
| components/premium/AppSheetV2.tsx:641 | button | {APP_PAYWALL_COPY.done} | `${ACTION_TONAL_CLASS} relative mt-3` | press | - | TapTick primary |
| components/premium/AppSheetV2.tsx:675 | Link | {PAYWALL_COPY.createAccount} | `${ACTION_TONAL_CLASS} mt-3` | press | - | - |
| components/premium/AppSheetV2.tsx:693 | Link | {STORE_COPY.signInToIt} | `${ACTION_TONAL_CLASS} mt-3` | press | - | - |
| components/premium/AppSheetV2.tsx:713 | button | {store === "checking" ? MONEY_COPY.checking : MONEY_COPY.c | `${ACTION_TONAL_CLASS} relative mt-3` | press | aria-disabled, aria-busy | TapTick primary |
| components/premium/AppSheetV2.tsx:744 | a | {MONEY_COPY.emailUs} | `${ACTION_TONAL_CLASS} relative mt-3` | press | - | - |
| components/premium/AppSheetV2.tsx:1216 | button | {APP_PAYWALL_COPY.done} | `className` | press | - | - |
| components/premium/AppSheetV2.tsx:1250 | button | {done ? MONEY_COPY.done : children} {(done \|\| tick) && } | `className` | press | aria-disabled, aria-busy | TapTick primary |
| components/room/Room.tsx:1058 | button | {ROOM_COPY.done} | `room-tap press` | press | - | TapTick primary |

### Arrow tap: 3 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| app/rep/page.tsx:4745 | button | {primaryLabel} {/* The way on is | `ACTION_ARROW_CLASS` | press | - | TapTick primary |
| components/LessonScreen.tsx:600 | Link | {action.label} | `ACTION_ARROW_CLASS` | press | - | haptic(primary) |
| components/lessons/LessonCard.tsx:269 | Link | {verb} | `${ACTION_ARROW_CLASS} mt-3` | press | - | haptic(primary) |

### Secondary pill: 26 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| app/boss/page.tsx:321 | button | Spin {!(reel.rolling \|\| !topic) && } | `press font-display min-h-11 shrink-0 rounded-tap border border-edge bg-surface px-5 text-row ${DISABLED_CLASS` | press | disabled, DISABLED_CLASS | TapTick spin |
| app/boss/page.tsx:508 | button | I'm ready early | `press font-display mt-5 min-h-12 w-full rounded-tap border border-edge bg-surface text-row` | press | - | - |
| app/calibrate/page.tsx:322 | button | Try again | `press font-display min-h-12 w-full rounded-tap border border-edge bg-surface px-4 text-row` | press | - | - |
| app/calibrate/page.tsx:460 | button | {copied ? "Copied" : "Copy for lib/presence.ts"} | `press font-display min-h-12 flex-1 rounded-tap border border-edge bg-surface px-4 text-row` | press | - | - |
| app/calibrate/page.tsx:471 | button | Download takes | `press font-display min-h-12 flex-1 rounded-tap border border-edge bg-surface px-4 text-row` | press | - | - |
| app/games/page.tsx:519 | button | Unlock | `press premium-wall pill-on-raised font-display mt-3 flex min-h-11 w-full items-center justify-center rounded-tap border border-edge bg-surface px-6 text-body font-bold te` | press | - | - |
| app/settings/account/page.tsx:231 | button | Keep me signed in | `press font-display min-h-11 flex-1 rounded-tap border border-edge bg-ground px-4 py-2.5 text-row disabled:opacity-60` | press | disabled, opacity-60 | - |
| app/settings/account/page.tsx:240 | button | {leaving ? "Signing out…" : "Sign out everywhere"} | `press font-display min-h-11 flex-1 rounded-tap border border-edge bg-ground px-4 py-2.5 text-row disabled:opacity-60` | press | disabled, opacity-60 | - |
| app/settings/data/page.tsx:516 | button | Keep them | `${CONFIRM_BUTTON} bg-ground` | press | disabled | - |
| app/settings/data/page.tsx:601 | button | Keep it | `${CONFIRM_BUTTON} bg-surface` | press | disabled | - |
| app/shop/page.tsx:351 | button | {pose === item.id && } {pose === item.id ? SHOP_PICTURE.wo | `press font-display mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-tap border border-sage-300 px-5 py-2.5 text-row text-sage-700 transition-colors $` | press | - | TapTick toggle |
| app/upload/page.tsx:280 | button | Another file | `press font-display min-h-12 flex-1 rounded-tap border border-edge bg-surface px-4 text-row` | press | - | - |
| app/welcome/page.tsx:895 | Link | Use an email instead | `press font-display mt-3 flex min-h-12 w-full items-center justify-center rounded-tap border border-edge bg-transparent px-6 py-3.5 text-body font-bold` | press | - | haptic(tap) |
| app/you/page.tsx:665 | button | Save | `press font-display min-h-11 shrink-0 rounded-tap bg-surface px-4 text-row` | press | - | - |
| components/TopicRoulette.tsx:62 (dead) | button | Spin {!reel.rolling && } | `press font-display min-h-12 shrink-0 rounded-tap border border-edge bg-surface px-5 text-row ${DISABLED_CLASS` | press | disabled, DISABLED_CLASS | TapTick spin |
| components/WordSheet.tsx:365 | button | Try again | `press font-display mt-3 inline-flex min-h-11 items-center rounded-control border border-edge bg-surface px-4 text-row` | press | - | - |
| components/WordSheet.tsx:383 | button | } to={ } /> {s ? "Saved" : "Save"} | `press relative inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-control border px-3.5 text-link ${ s ? "border-transparent bg-surface text-ink" : "border-edge b` | press | pressed | TapTick primary |
| components/premium/ManageSheet.tsx:394 | button | {MANAGE_COPY.keep} | `press font-display flex min-h-12 items-center justify-center rounded-tap border-2 border-edge px-4 text-body font-bold text-ink aria-disabled:text-stone-400` | press | aria-disabled | - |
| components/rep/ReminderAsk.tsx:321 | button | {ASK_COPY.button(label)} | `press min-h-11 whitespace-nowrap pl-4 pr-2 text-row` | press | disabled, aria-busy | - |
| components/rep/TakePanel.tsx:200 | button | } to={ } /> {playing ? "Pause" : play} | `take-play press arrive mt-3 inline-flex min-h-11 items-center gap-2 self-start rounded-tap px-4 text-link` | press | - | - |
| components/settings/GuestSignOut.tsx:89 | button | Keep signed in | `press font-display min-h-11 flex-1 rounded-tap border border-edge bg-ground px-4 py-2.5 text-row disabled:opacity-60` | press | disabled, opacity-60 | - |
| components/tester/MatchCheck.tsx:224 | button | {MATCH_COPY.saveNote} | `press font-display min-h-11 shrink-0 rounded-tap border border-edge bg-surface px-4 text-row ${DISABLED_CLASS` | press | disabled, DISABLED_CLASS | - |
| components/tester/SendNumber.tsx:81 | button | <span className="inline-flex items | `keyClass(surface)` | press | - | - |
| components/tester/TestTile.tsx:295 | Link | {PAUSED_COPY.action} | `keyClass("tile")` | press | - | - |
| components/tester/TestTile.tsx:315 | Link | {TEST_COPY.ask.answer} | `keyClass("tile")` | press | - | - |
| components/ui/ErrorState.tsx:43 | button | {retryLabel} | `press font-display mt-3 min-h-11 w-full rounded-tap border border-edge bg-surface px-4 py-2.5 text-row` | press | - | - |

### Brand sign-in button: 3 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| app/auth/callback/page.tsx:342 | button | {google.pending ? "Opening Google…" : "Continue with Googl | `${GOOGLE_BUTTON} mt-7 max-w-[320px]` | press | aria-busy | - |
| components/AppleButton.tsx:138 | button | Continue with Apple {!pending && !disabled && <TapT | `${APPLE_BUTTON} disabled:cursor-not-allowed ${className` | press | disabled, aria-busy | TapTick tap |
| components/AuthForm.tsx:492 | button | {google.pending ? "Opening Google…" : "Continue with Googl | `${GOOGLE_BUTTON} transition-colors dur-base ease-out ${DISABLED_ONLY} ${apple.here ? "mt-3" : ` | press | disabled, aria-disabled, aria-busy | - |

### Text link: 69 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| app/(marketing)/about/page.tsx:75 | Link | Sign in | `screen-bar-link press -mr-2` | press | - | - |
| app/(marketing)/about/page.tsx:215 | a | hello@speakethos.com | `FOOT_LINK` | press | - | - |
| app/(marketing)/privacy/page.tsx:476 | a | hello@speakethos.com | `FOOT_LINK` | press | - | - |
| app/(marketing)/terms/page.tsx:142 | a | hello@speakethos.com | `FOOT_LINK` | press | - | - |
| app/auth/callback/page.tsx:364 | Link | {held > 0 ? "Keep them with an email" : "Use an email inst | `text-link press mt-2 inline-flex min-h-11 items-center px-3` | press | - | - |
| app/calibrate/page.tsx:431 | button | Redo | `text-link press min-h-11 px-1` | press | - | - |
| app/error.tsx:39 | a | Email us this reference | `text-link press mt-3 inline-flex min-h-11 items-center` | press | - | - |
| app/error.tsx:50 | Link | Back to today | `text-link press mt-3 inline-flex min-h-11 items-center` | press | - | - |
| app/games/page.tsx:375 | Link | {GAMES_LOG_LABEL} | `press inline-flex min-h-11 items-center rounded-tap px-3 text-link text-stone-500` | press | - | - |
| app/hostile/page.tsx:906 | button | {SEE_PREMIUM} | `text-link mt-1.5 text-plum-700` | none | - | - |
| app/hostile/page.tsx:1200 | Link | Full debrief in the Log | `text-link press mt-1 inline-flex min-h-11 items-center gap-1.5` | press | - | - |
| app/hostile/page.tsx:1230 | Link | Back to {parent.label} | `text-link press mx-auto mt-1 inline-flex min-h-11 items-center` | press | - | - |
| app/hostile/page.tsx:1323 | button | {failure.again} | `text-link press inline-flex min-h-11 items-center` | press | - | - |
| app/hostile/page.tsx:1328 | a | Email us | `text-link press inline-flex min-h-11 items-center` | press | - | - |
| app/page.tsx:890 | Link | Keep {lifetime.length === 1 ? "it" : "them"} | `text-link text-terracotta-700` | none | - | - |
| app/rep/page.tsx:3172 | button | {l.label} | `text-link` | none | - | - |
| app/rep/page.tsx:3180 | a | {l.label} | `text-link` | none | - | - |
| app/rep/page.tsx:3184 | Link | {l.label} | `text-link` | none | - | - |
| app/rep/page.tsx:3409 | button | Start over | `press min-h-11 whitespace-nowrap px-3 text-link text-stone-500` | press | - | - |
| app/rep/page.tsx:4602 | button | {SEE_PREMIUM} | `text-link mt-1.5 text-plum-700` | none | - | - |
| app/rep/page.tsx:4682 | button | {GAMES_LOG_LABEL} | `press -ml-3 mt-1 -mb-3 flex min-h-11 w-fit items-center rounded-tap px-3 text-link text-stone-500` | press | - | - |
| app/rep/page.tsx:4968 | button | {quietLabel} | `press min-h-11 rounded-tap px-3 text-link text-stone-500` | press | - | - |
| app/say/test/page.tsx:477 | button | Hear it back | `press relative mt-1 min-h-11 rounded-tap px-3 text-link text-stone-500` | press | - | TapTick tap |
| app/say/test/page.tsx:540 | button | Show it instead | `press relative min-h-11 rounded-tap px-4 text-link text-stone-500` | press | - | TapTick tap |
| app/say/test/page.tsx:586 | button | Show it instead {!(phase === "recording" \|\| phase === "c | `press relative mt-2 min-h-11 rounded-tap px-4 text-link text-stone-500 disabled:opacity-0` | press | disabled | TapTick tap |
| app/settings/account/password/page.tsx:88 | Link | Forgot? | `text-link` | none | - | - |
| app/settings/data/page.tsx:376 | button | {DATA_COPY.apple.manage} | `text-link mt-5 text-terracotta-700` | none | - | - |
| app/settings/data/page.tsx:382 | Link | The door stays open | `text-link text-terracotta-700 ${bills ? "mt-7" : "mt-6` | none | - | - |
| app/settings/data/page.tsx:564 | button | {DATA_COPY.apple.manage} | `text-link mt-1 text-terracotta-700` | none | - | - |
| app/settings/data/stored/page.tsx:34 | Link | Read the privacy policy | `press inline-flex min-h-11 items-center px-3 text-caption font-semibold text-stone-500` | press | - | - |
| app/settings/page.tsx:206 | Link | Terms | `press inline-flex min-h-11 items-center px-3 text-caption font-semibold text-stone-500` | press | - | - |
| app/settings/page.tsx:209 | Link | Privacy policy | `press inline-flex min-h-11 items-center px-3 text-caption font-semibold text-stone-500` | press | - | - |
| app/settings/plan/page.tsx:266 | button | {SHEET_V2_COPY.remove} | `font-display -my-2 -mr-1 min-h-11 shrink-0 px-1 text-link text-stone-500` | none | - | - |
| app/settings/profile/page.tsx:121 | button | {nameSave === "saving" ? "Saving…" : "Save"} | `press font-display min-h-11 shrink-0 rounded-tap px-3 text-row text-terracotta-700 disabled:opacity-60` | press | disabled, opacity-60 | - |
| app/signin/page.tsx:20 | Link | Forgot? | `text-link press -my-3 inline-flex min-h-11 items-center` | press | - | - |
| app/signin/page.tsx:30 | Link | Create an account | `text-link press inline-flex min-h-11 items-center px-1 text-terracotta-700` | press | - | - |
| app/signup/page.tsx:35 | Link | Sign in | `text-link press inline-flex min-h-11 items-center px-1 text-terracotta-700` | press | - | - |
| app/tester/page.tsx:509 | button | {JOINED_COPY.stop} | `press mt-3 inline-flex min-h-11 items-center text-link text-stone-600 underline underline-offset-4` | press | - | - |
| app/welcome/page.tsx:910 | Link | What Ethos is | `text-link -mx-1 inline-flex min-h-11 items-center px-1` | none | - | - |
| app/you/page.tsx:701 | button | Add your name | `press -my-3 -ml-2 flex min-h-11 shrink-0 items-center gap-1.5 rounded-control px-2 text-stone-500` | press | - | - |
| app/you/page.tsx:818 | Link | I already have one | `text-link text-terracotta-700` | none | - | - |
| app/you/page.tsx:1107 | button | {CODE_EXPLORE} | `press font-display -mr-2 flex min-h-11 shrink-0 items-center gap-1 rounded-control px-2 text-row text-plum-700` | press | dialog | - |
| components/AuthForm.tsx:342 | Link | {AGE_STOP.action} | `text-link mt-4 inline-flex min-h-11 items-center self-start` | none | - | - |
| components/AuthForm.tsx:393 | Link | Or sign in here | `text-link mt-3 inline-flex min-h-11 items-center self-start` | none | - | - |
| components/AuthForm.tsx:460 | Link | Keep them instead | `text-link whitespace-nowrap text-terracotta-700` | none | - | - |
| components/AuthForm.tsx:564 | Link | Forgot? | `text-link press -my-3 inline-flex min-h-11 items-center` | press | - | - |
| components/MarketingBack.tsx:134 | Link | {children} | `className` | press | - | - |
| components/MarketingBack.tsx:157 | Link | {children} | `className` | press | - | - |
| components/NewPassword.tsx:173 | button | {shown ? "Hide" : "Show"} | `press absolute inset-y-0 right-0 z-[1] flex min-w-11 items-center justify-center px-4 text-link font-semibold text-stone-500` | press | pressed | - |
| components/Paywall.tsx:850 | button | {store === "restoring" ? STORE_COPY.restoring : STORE_COPY | `STORE_LINK` | none | aria-disabled, aria-busy | - |
| components/Paywall.tsx:859 | a | {STORE_COPY.termsOfUse} | `STORE_LINK` | none | - | - |
| components/Paywall.tsx:862 | a | {STORE_COPY.privacy} | `STORE_LINK` | none | - | - |
| components/Paywall.tsx:913 | button | {PAYWALL_COPY.start} | `font-display min-h-11 text-link text-cream` | none | - | - |
| components/Paywall.tsx:934 | Link | {PAYWALL_COPY.haveAccount} | `font-display mt-1 flex min-h-11 w-full items-center justify-center text-link text-cream` | none | - | - |
| components/Paywall.tsx:992 | button | {PAYWALL_COPY.haveCode} | `font-display min-h-11 text-link text-cream` | none | - | - |
| components/SupportSheet.tsx:44 | a | {line.site.label} | `text-link mt-2 flex min-h-11 items-center justify-center` | none | - | - |
| components/home/HomeHero.tsx:322 | button | Another topic | `home-another press` | press | - | TapTick spin |
| components/log/GamesLog.tsx:123 | Link | Practice | `text-link text-terracotta-700` | none | - | - |
| components/premium/AppSheetV2.tsx:678 | Link | {PAYWALL_COPY.haveAccount} | `font-display mt-1 flex min-h-11 w-full items-center justify-center text-link text-cream` | none | - | - |
| components/premium/AppSheetV2.tsx:814 | button | {store === "restoring" ? STORE_COPY.restoring : STORE_COPY | `STORE_LINK` | none | aria-disabled, aria-busy | - |
| components/premium/AppSheetV2.tsx:823 | a | {STORE_COPY.termsOfUse} | `STORE_LINK` | none | - | - |
| components/premium/AppSheetV2.tsx:826 | a | {STORE_COPY.privacy} | `STORE_LINK` | none | - | - |
| components/rep/RoundCard.tsx:582 | button | {playing ? : } Hear it | `press -my-2.5 -mr-2 inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-tap px-2 text-link text-stone-600` | press | pressed | - |
| components/rep/ScoringStage.tsx:270 | button | Send now | `text-link text-terracotta-700` | none | - | - |
| components/rep/ScoringStage.tsx:276 | Link | Back to {leave.label} | `text-link ${transit.kind === "failed" ? "" : "text-terracotta-700` | none | - | - |
| components/room/Room.tsx:974 | Link | {ROOM_COPY.signIn} | `room-link` | colour (.room-link) | - | - |
| components/room/Room.tsx:981 | Link | {DOOR_COPY.welcome} | `room-link` | colour (.room-link) | - | - |
| components/settings/SaveProgress.tsx:21 | Link | I already have one | `text-link text-terracotta-700` | none | - | - |
| components/tester/TesterPaused.tsx:20 | Link | {PAUSED_COPY.action} | `text-link press inline-flex min-h-11 shrink-0 items-center` | press | - | - |

### Inline link inside a sentence: 16 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| app/(marketing)/privacy/page.tsx:455 | a | hello@speakethos.com | `INLINE_LINK` | none | - | - |
| app/(marketing)/terms/page.tsx:131 | a | hello@speakethos.com | `INLINE_LINK` | none | - | - |
| app/rep/page.tsx:3464 | Link | Privacy | `font-semibold text-stone-500` | none | - | - |
| app/tester/page.tsx:366 | a | {link.word} | `font-semibold text-ink underline decoration-[color-mix(in_srgb,currentColor_40%,transparent)] underline-offset-2` | none | - | - |
| components/AiConsentGate.tsx:199 | a | {AI_CONSENT_COPY.privacy} | `press -my-3 inline-flex min-h-11 items-center font-semibold text-terracotta-700 underline decoration-[color-mix(in_srgb,currentColor_40%,transparent)] underline-offset-2` | press | - | - |
| components/AiReport.tsx:40 | a | {AI_REPORT_COPY.label} | `press -my-2.5 inline-flex min-h-11 items-center text-caption font-semibold text-stone-500 underline decoration-[color-mix(in_srgb,currentColor_35%,transparent)] underline` | press | - | - |
| components/AuthForm.tsx:859 | a | email us | `text-link text-rust underline underline-offset-2` | none | - | - |
| components/TermsBilling.tsx:246 | a | standard licence agreement | `LINK` | none | - | - |
| components/TermsLine.tsx:20 | Link | Terms | `LINK` | none | - | - |
| components/TermsLine.tsx:24 | Link | Privacy Policy | `LINK` | none | - | - |
| components/picture/PictureChoices.tsx:91 | button | {state.retry.label} | `relative font-semibold text-stone-600 underline underline-offset-2 after:absolute after:-inset-x-2 after:-inset-y-[13px] after:content-['']` | none | - | - |
| components/premium/AppSheetV2.tsx:1267 | a | {children} | `className` | none | - | - |
| components/rep/ReminderAsk.tsx:354 | button | {ASK_COPY.button(label)} | `relative font-semibold text-stone-600 underline underline-offset-2 after:absolute after:-inset-x-1 after:-inset-y-[10px] after:content-['']` | none | disabled, aria-busy | - |
| components/rep/ReminderAsk.tsx:392 | button | {ASK_COPY.retry} | `relative font-semibold text-stone-600 underline underline-offset-2 after:absolute after:-inset-x-2 after:-inset-y-[10px] after:content-['']` | none | - | - |
| components/ui/ErrorState.tsx:88 | button | Try again | `link` | none | - | - |
| components/ui/ErrorState.tsx:94 | a | Email us | `${link} ml-3` | none | - | - |

### Dismiss (Done, Not now, Not yet, Skip, Close, Cancel): 22 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| app/auth/callback/page.tsx:258 | Link | Not now | `text-link press mt-2 inline-flex min-h-11 items-center px-3` | press | - | - |
| app/rep/page.tsx:4953 | button | {FELT_COPY.skip} | `text-link press inline-flex min-h-11 items-center px-4` | press | - | - |
| app/rep/page.tsx:5161 | button | Not now | `press mt-3 block min-h-11 w-full py-2 text-center text-link text-stone-500` | press | - | - |
| app/rep/page.tsx:5231 | button | Not now | `press mt-3 block min-h-11 w-full py-2 text-center text-link text-stone-500` | press | - | - |
| app/tester/page.tsx:196 | Link | {CONSENT.decline} | `text-link inline-flex min-h-11 items-center px-3` | none | - | - |
| app/tester/page.tsx:533 | button | {JOINED_COPY.stopNo} | `press inline-flex min-h-11 items-center rounded-tap px-4 text-body font-semibold text-stone-600` | press | - | - |
| app/welcome/page.tsx:1103 | button | Skip | `text-link relative flex min-h-11 shrink-0 items-center` | none | - | TapTick tap |
| app/you/page.tsx:671 | button | Cancel | `text-link shrink-0 px-1` | none | - | - |
| components/AiConsentGate.tsx:226 | button | {AI_CONSENT_COPY.notNow} | `press mt-1 min-h-11 w-full text-link font-semibold text-stone-500` | press | disabled | - |
| components/Paywall.tsx:1027 | button | {label} | `className` | none | - | - |
| components/ShakePact.tsx:276 | button | {PACT_COPY.skip} | `absolute right-2 top-[max(8px,env(safe-area-inset-top))] min-h-11 px-3 text-link font-semibold ${lit ? "text-white" : "text-stone-500` | none | - | - |
| components/SupportSheet.tsx:65 | button | {label} | `text-link mt-4 flex min-h-11 w-full items-center justify-center` | none | - | - |
| components/WordSheet.tsx:267 | button | Done | `press font-display -mr-3 min-h-11 min-w-11 shrink-0 rounded-control px-3 text-detail font-semibold text-ink` | press | - | - |
| components/premium/AppSheetV2.tsx:1206 | button | {label} | `className` | none | - | - |
| components/rep/CueWarmup.tsx:51 | button | Skip | `text-link -my-3 shrink-0 py-3` | none | - | - |
| components/rep/ReminderAsk.tsx:338 | button | {ASK_COPY.notNow} | `press min-h-11 whitespace-nowrap rounded-tap px-2 text-link text-stone-500` | press | disabled | - |
| components/rep/ReminderAsk.tsx:366 | button | {ASK_COPY.notNow} | `relative whitespace-nowrap font-normal text-stone-500 after:absolute after:-inset-x-2 after:-inset-y-[10px] after:content-['']` | none | disabled | - |
| components/rep/ReminderAsk.tsx:527 | button | {ASK_COPY.notNow} | `press mt-1 min-h-11 w-full text-link font-semibold text-stone-500 ${ status === "saved" \|\| denied ? "invisible" : "" ` | press | disabled | - |
| components/rep/WholeRecording.tsx:80 | button | Done | `press font-display -mr-3 min-h-11 min-w-11 shrink-0 rounded-control px-3 text-detail font-semibold text-ink` | press | - | - |
| components/room/Room.tsx:1016 | button | {ROOM_COPY.notNow} | `room-link room-not-now relative` | colour (.room-link) | - | TapTick tap |
| components/room/Room.tsx:1030 | button | {ROOM_COPY.skip} {beat !== lastBeat && } | `room-link relative` | colour (.room-link) | - | TapTick tap |
| components/ui/SheetHead.tsx:47 | button | {label} | `press font-display min-h-11 min-w-11 shrink-0 rounded-control px-3 text-detail font-semibold ${ plum ? "text-white" : "text-ink" ` | press | - | - |

### Destructive: 11 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| app/history/page.tsx:310 | button | {WAITING_DELETE} | `text-link absolute top-1/2 right-0 -translate-y-1/2` | none | - | - |
| app/rep/page.tsx:3176 | button | {l.label} | `text-link` | none | - | - |
| app/settings/account/page.tsx:270 | Link | Delete account | `group-row press-row font-display flex w-full items-center justify-center text-center text-row text-destructive` | press-row | - | - |
| app/settings/data/page.tsx:519 | button | {wiping === "busy" ? "Deleting…" : "Delete recordings"} | `${CONFIRM_BUTTON} bg-ground text-destructive` | press | disabled | - |
| app/settings/data/page.tsx:542 | button | Delete my account | `group-row press-row font-display w-full text-center text-row text-destructive` | press-row | - | - |
| app/settings/data/page.tsx:604 | button | {deleting ? "Deleting…" : "Delete everything"} | `${CONFIRM_BUTTON} bg-surface text-destructive` | press | disabled | - |
| components/home/ModeRows.tsx:91 | button | {WAITING_DELETE} | `text-link absolute top-1/2 right-1 -translate-y-1/2` | none | - | - |
| components/premium/ManageSheet.tsx:282 | button | {MANAGE_COPY.cancel} | `group-row press-row font-display flex w-full items-center justify-center text-center text-detail font-semibold text-destructive aria-disabled:text-stone-400` | press-row | aria-disabled, expanded | - |
| components/premium/ManageSheet.tsx:406 | button | {busy === "cancel" ? MANAGE_COPY.busy : MANAGE_COPY.cancel | `${ACTION_CLASS} px-4!` | press | aria-disabled, aria-busy | - |
| components/say/SwapSheet.tsx:149 | button | Remove | `press min-h-11 rounded-tap px-4 text-link text-stone-500` | press | - | - |
| components/settings/GuestSignOut.tsx:98 | button | {leaving ? "Signing out…" : "Delete and sign out"} | `press font-display min-h-11 flex-1 rounded-tap border border-edge bg-ground px-4 py-2.5 text-row text-destructive disabled:opacity-60` | press | disabled, opacity-60 | - |

### Back control: 7 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| app/page.tsx:777 | button | Today's practice | `screen-bar-back press arrive -mb-3 -ml-2.5 mt-1` | press | - | - |
| app/rep/page.tsx:4843 | button | {practised} | `screen-bar-back press -ml-3 inline-flex min-h-11 min-w-0 items-center` | press | - | - |
| components/LessonScreen.tsx:675 | button | {backLabel} | `screen-bar-back press -ml-3 shrink-0` | press | - | - |
| components/LessonScreen.tsx:904 | button | {backLabel} | `screen-bar-back press -ml-3 shrink-0` | press | - | - |
| components/home/HomeHero.tsx:409 | button | {back.label} | `home-another press gap-1` | press | - | - |
| components/ui/ScreenHeader.tsx:192 | Link |  | `screen-bar-back press` | press | - | - |
| components/ui/ScreenHeader.tsx:259 | Link |  | `screen-bar-back press -ml-3 inline-flex min-h-11 items-center ${className` | press | - | - |

### Icon button: 9 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| app/hostile/page.tsx:820 | button | "Another claim" | `press -my-3 -mr-3 grid size-11 shrink-0 place-items-center rounded-control text-stone-500` | press | - | - |
| app/you/page.tsx:691 | button | "Edit your name" | `press -my-[15px] -ml-1.5 -mr-[15px] shrink-0 rounded-control p-[15px] text-stone-500` | press | - | - |
| app/you/page.tsx:1179 | Link | "Settings" | `press -mr-2.5 flex size-11 items-center justify-center rounded-control text-ink` | press | - | - |
| components/AudioScrubber.tsx:161 | button | } to={ } /> | `press flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-edge bg-surface text-terracotta-500` | press | - | - |
| components/home/AvatarCoin.tsx:19 | Link | "You" | `home-avatar press ml-3` | press | - | - |
| components/home/HomeHero.tsx:292 | button | "Spin a new topic" | `home-glyph press` | press | - | TapTick spin |
| components/home/HomeHero.tsx:304 | button | {mods.length > 0 && ( {mods.length} )} | `home-glyph press` | press | expanded | - |
| components/home/HomeHero.tsx:396 | button | {!reel.rolling && } | `home-glyph press disabled:opacity-60` | press | disabled, opacity-60 | TapTick spin |
| components/you/Avatar.tsx:38 | button | {PICTURE_COPY.change} | `press relative shrink-0 rounded-full` | press | aria-busy, dialog | - |

### Card door: 11 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| app/practice/[trait]/page.tsx:449 | Link | {nxt.next.percentile} <span className="min-w-0 flex-1 | `card press flex items-center gap-3 p-4` | press | - | - |
| app/you/page.tsx:1122 | button | Premium | `DOOR_CLASS` | press | - | - |
| app/you/page.tsx:1292 | Link | The road {ROAD_INVITE} | `ROAD_CARD` | press | - | - |
| app/you/page.tsx:1306 | Link | The road <span | `ROAD_CARD` | press | - | - |
| components/PresenceCard.tsx:42 | button | Your Presence {/* The ellipsis stays a placeholder rather  | `press card flex w-full flex-col p-4 text-left` | press | - | - |
| components/PresenceCard.tsx:102 | button | Delivery Your camera m | `press card mt-7 block w-full p-4 text-left` | press | - | - |
| components/RepResult.tsx:2047 | button | <path d="m3 7.4 2.6 2.6L11 4.4" | `proof-door` | custom (proof-door) | dialog | TapTick tap |
| components/TraitCard.tsx:80 (dead) | Link | {body} | `press ${shell` | press | - | - |
| components/home/HomeCards.tsx:74 (dead) | Link | {inner} | `card press block p-4` | press | - | - |
| components/premium/PlanCard.tsx:137 | button | <span className | `card press block w-full overflow-hidden p-4 text-left` | press | dialog | - |
| components/premium/PlanCard.tsx:194 | button | {appPlanPeriod(view) && {appPlanPeriod(view)} } <span clas | `card press block w-full overflow-hidden p-4 text-left` | press | dialog | - |

### List row: 34 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| app/boss/page.tsx:354 | button | {library ? "Hide the topics" : " | `press-row flex min-h-14 w-full items-center gap-3 py-2 text-left` | press-row | expanded, dialog | - |
| app/history/page.tsx:369 | button | {hidden} older recording{hidden === 1 ? "" : "s"},{" "} ba | `press-row flex min-h-13 w-full items-center justify-between gap-3 border-t border-hairline py-3 text-left` | press-row | - | - |
| app/rep/[id]/page.tsx:345 | Link | <s | `press-row -mx-2 mt-3 flex min-h-11 items-center gap-3.5 rounded-control px-2 py-1.5` | press-row | - | - |
| app/rep/[id]/page.tsx:388 | Link | Saved to Say it better | `press-row -mx-2 mt-2 flex min-h-11 items-center justify-between gap-3 rounded-control px-2 text-link text-ink` | press-row | - | - |
| app/rep/page.tsx:4935 | button | {SHEET_NAME} | `press-row -mx-5 mt-3 flex min-h-[52px] shrink-0 items-center justify-between gap-3 border-t border-hairline px-5 text-left` | press-row | dialog | - |
| app/rep/page.tsx:5019 | button | Saved to Say it better | `press-row -mx-2 mt-2 flex min-h-11 w-[calc(100%+16px)] items-center justify-between gap-3 rounded-control px-2 text-link text-ink` | press-row | - | - |
| app/say/page.tsx:297 | button | {count} } className="flex-1" /> | `press-row ${ROW` | press-row | dialog | - |
| app/say/page.tsx:330 | button | {when} } className="flex-1" /> | `press-row ${ROW` | press-row | dialog | - |
| app/settings/help/page.tsx:78 | summary | {f.q} | `press-row flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden` | press-row | - | - |
| app/settings/notifications/page.tsx:220 | button | Send a test {test === "sending" ? "Sending" : t | `group-row press-row flex w-full items-center gap-3 text-left` | press-row | disabled | - |
| app/settings/notifications/page.tsx:439 | button | Send a test {test === "sending" ? "Sending" : t | `group-row press-row flex w-full items-center gap-3 text-left` | press-row | disabled | - |
| app/settings/page.tsx:127 | Link | {name === undefined ? ( ) : name === null && !nameKnown && | `group-row press-row flex w-full items-center gap-3.5 text-left` | press-row | - | - |
| app/settings/plan/page.tsx:281 | button | {remindLabel(day)} | `group-row press-row flex w-full items-center gap-3 text-left` | press-row | aria-busy | - |
| app/you/page.tsx:882 | button | {/* 600, not 700: ni | `press -mx-2 flex min-h-11 w-[calc(100%+16px)] items-center gap-3 rounded-control px-2 py-2 text-left ${toned ? "you-trait" : ` | press | dialog | - |
| app/you/page.tsx:925 | button | {folded} more trait{folded === 1 ? "" : "s"} | `press -mx-2 flex min-h-11 w-[calc(100%+16px)] items-center justify-between gap-3 rounded-control px-2 py-2 text-left text-row font-semibold text-stone-500` | press | - | - |
| app/you/page.tsx:978 | Link | <span ref={a.id === freshBadge ? freshMark : undefined} ar | `press-row flex min-h-14 items-center gap-3.5 py-3` | press-row | - | - |
| app/you/page.tsx:1037 | button | {foldedBadges} more to earn <Disclosure | `press-row flex min-h-14 w-full items-center gap-3.5 py-3 text-left` | press-row | - | - |
| components/DimensionList.tsx:331 | summary | {/* An 8px slot on every row, the trait's swatch on the fi | `relative block cursor-pointer select-none list-none after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] [&::-webkit-details-marker]:hidden` | none | - | - |
| components/LessonScreen.tsx:1273 | button | Why this works | `press flex min-h-11 w-full items-center justify-between py-2 text-left` | press | expanded | - |
| components/ModPicker.tsx:78 | button | {mod.name} {locked && } <span className="mt-0.5 block text | `press-row group-row flex w-full items-center gap-3 text-left` | press-row | disabled, pressed, dialog | - |
| components/WordSheet.tsx:416 | Link | {door === "saved" ? "Saved to Say it better" : "Say it bet | `press-row -mx-2 mt-2 flex min-h-11 items-center justify-between gap-3 rounded-control px-2 text-link text-ink` | press-row | - | - |
| components/home/ModeRows.tsx:81 | button | {words} | `home-mode ${tone} w-full text-left ${onDelete ? "pr-16" : ` | wash (home-mode) | - | - |
| components/home/ModeRows.tsx:105 | Link | {words} | `home-mode ${tone` | wash (home-mode) | - | - |
| components/lessons/LessonCard.tsx:194 | Link | {lesson.title} {(known \|\| pending) && ( <span data-progr | `press-row relative -mx-5 flex items-center gap-3.5 px-5 py-3 focus-visible:-outline-offset-3!` | press-row | - | - |
| components/log/LogRow.tsx:113 | button | {words} | `className` | press-row | - | - |
| components/log/LogRow.tsx:120 | Link | {words} | `className` | press-row | - | - |
| components/premium/AppSheetV2.tsx:968 | button | {row.q} | `press-row flex min-h-11 w-full items-center gap-3 py-2.5 text-left` | press-row | expanded | - |
| components/premium/ManageSheet.tsx:524 | button | {label} {note && {note} } {busy ? <span className="shrink- | `group-row press-row flex w-full items-center gap-3 text-left` | press-row | aria-disabled, aria-busy | - |
| components/premium/PlanCard.tsx:335 | button | {MANAGE_COPY.manage} <span className={`mt-0.5 flex items-s | `group-row press-row flex w-full items-center gap-3 text-left ${arrive === "row" ? "arrive" : ` | press-row | dialog | - |
| components/rep/TipStrip.tsx:273 | button | {compact ? ( /* On the stage the cue follows the last word | `press -mx-1 flex min-h-11 w-[calc(100%+0.5rem)] items-center rounded-control px-1 text-left ${ compact ? "gap-2" : "gap-3" ` | press | expanded | - |
| components/say/SayCard.tsx:111 | Link | See all{lists ? {lists.m} : null} | `press-row -mx-5 -mb-5 mt-4 flex min-h-12 items-center justify-between gap-3 border-t border-hairline px-5 py-3 text-row` | press-row | - | - |
| components/settings/Rows.tsx:150 | a | {inner} | `className` | press-row | - | - |
| components/settings/Rows.tsx:154 | Link | {inner} | `className` | press-row | - | - |
| components/settings/Rows.tsx:187 | button | {label} {note && <span className="mt-0.5 block text-captio | `group-row press-row flex w-full items-center gap-3 disabled:opacity-60 ${center ? "justify-center text-center" : "text-left` | press-row | disabled, aria-busy, opacity-60 | - |

### Tile: 5 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| app/games/page.tsx:597 | Link | {inner} | `press ${cls` | press | - | - |
| app/games/page.tsx:601 | button | {inner} | `press ${cls` | press | dialog | - |
| app/games/page.tsx:672 | Link | {glyph} {name} | `press game-card card col-span-2 flex min-h-14 items-center gap-3 px-3 py-2` | press | - | - |
| app/upload/page.tsx:198 | label | Audio or video | `press mt-7 flex min-h-[220px] flex-1 cursor-pointer flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-[var(--color-sand-dashed)] bg-su` | press | - | - |
| components/rep/TipStrip.tsx:75 | button | <span aria-hidden data-open={on} className="disclosure-mar | `tip-tile press flex flex-col items-start rounded-card border text-left ${tight ? "px-2.5 py-4 max-[359px]:py-3 [@media(max-height:600px)]:py-2" : "p-4` | press | expanded | - |

### Chip: 6 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| app/boss/page.tsx:409 | button | {t.title} | `press relative rounded-full px-3.5 py-2 text-caption font-semibold before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-[''] ${ t.id === topic?.id ? "elev-` | press | - | - |
| components/AudioScrubber.tsx:249 | button | {m.label} {Math.floor(m.t / 60)}: {String(Math.floor(m.t % | `press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-edge bg-surface py-1 pl-2.5 pr-3 text-link text-ink` | press | - | - |
| components/AudioScrubber.tsx:268 | button | {f.word} {Math | `press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-edge bg-surface py-1 pl-2.5 pr-3 text-link text-ink` | press | - | - |
| components/WordSheet.tsx:297 | button | Said at {clockOf(unit.start)} | `press mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-edge bg-surface py-1 pl-3 pr-4 text-link text-ink` | press | - | - |
| components/rep/MomentChip.tsx:35 | button | {playing ? ( <path d="M1.5 1h2.5v8H1.5zM6 1h2.5v8H6z" | `moment-chip align-baseline` | custom (moment-chip) | pressed | - |
| components/say/useMoments.tsx:157 | button | {on ? <path d="M1.5 1h2.5v8H1.5zM6 1h2.5v8H6z" fill="curre | `moment-chip align-baseline` | custom (moment-chip) | pressed | - |

### Toast action: 2 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| components/AiConsentKept.tsx:53 | button | {AI_CONSENT_COPY.agree} | `toast-action press` | press | - | - |
| components/ui/Toast.tsx:105 | button | Undo {apple !== null && ( {shortcutLabel("Z", apple)} )} | `toast-action press` | press | - | - |

### Segmented option: 1 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| components/ui/Segmented.tsx:81 | button | {o.label} | `segmented-option aria-disabled:cursor-default aria-disabled:!text-stone-300` | opacity .6 | aria-disabled | haptic(select) |

### Switch row: 1 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| components/settings/Rows.tsx:69 | button | {label} {note && {note} } <span aria-hidden className="s | `group-row press-row flex w-full items-center gap-3 text-left` | press-row | - | TapTick toggle |

### Answer (radio or checkbox) row: 5 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| app/welcome/page.tsx:1433 | button | {glyph !== undefined && ( {glyph} )} {/* Ba | `press relative font-display flex min-h-14 w-full items-center gap-3 rounded-control border-2 border-b-4 px-4 py-2 text-left text-detail font-bold transition-colors active` | press | disabled | TapTick select |
| components/picture/PictureChoices.tsx:36 | button | <span className="font-display min-w- | `group-row press-row flex w-full items-center gap-3.5 py-2 text-left` | press-row | - | TapTick select |
| components/premium/AppSheetV2.tsx:1147 | button | {on ? ( <span aria-hidden className="grid size-[22px] shri | `${on ? "plan-row-on" : "plan-row"} press relative flex min-h-12 w-full items-center gap-3 rounded-control px-3.5 py-2 text-left [@media(max-height:699px)]:min-h-11 [@medi` | press | - | - |
| components/settings/AnswerPicker.tsx:64 | button | {o.label} {chosen === o.id && } | `group-row press-row flex w-full items-center gap-3 text-left` | press-row | - | - |
| components/tester/FeltCheck.tsx:36 | button | {o.label} | `press font-display flex min-h-[124px] flex-col items-center justify-center gap-3.5 rounded-control border-2 border-b-4 bg-surface px-2 text-detail text-ink transition-col` | press | disabled, pressed | - |

### Slider: 2 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| components/AudioScrubber.tsx:227 | input | "Playback position" | `absolute inset-0 h-8 w-full cursor-pointer opacity-0` | none | - | - |
| components/PresenceCard.tsx:207 | button | {m.note} | `absolute top-1/2 h-3.5 w-1.5 -translate-y-1/2 bg-sage-500` | none | - | - |

### Record button: 2 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| app/rep/page.tsx:3371 | button | {phase === "recording" ? "Stop" : "Record"} | `press font-display elev-3 relative h-24 w-24 rounded-full text-body font-bold transition-colors dur-base ${ phase === "recording" ? "bg-terracotta-600 text-cream" : "rec-` | press | dialog | TapTick phase === recording ? null : primary |
| app/say/test/page.tsx:561 | button | {phase === "recording" ? "Stop" : phase === "checking" ? " | `press font-display elev-3 relative h-24 w-24 rounded-full text-body font-bold transition-colors dur-base ${ phase === "recording" ? "bg-terracotta-600 text-cream" : phase` | press | disabled, DISABLED_CLASS | TapTick phase === recording ? recordStop : primary |

### Tab bar item: 1 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| components/Nav.tsx:414 | Link | {t.label} | `nav-tab relative z-[1] flex min-w-0 flex-1 flex-col items-center justify-center rounded-full ${ active ? "text-ink" : "text-stone-500" ` | custom (nav-tab) | - | haptic(select) |

### Hold and pact gestures: 2 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| components/ShakePact.tsx:226 | button | {PACT_COPY.how} | `absolute inset-0 cursor-pointer touch-none select-none` | none | - | TapTick null |
| components/room/Room.tsx:492 | button | {label} {label} | `room-hold press` | press | - | TapTick tap |

### Transcript word: 1 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| components/InteractiveTranscript.tsx:102 | span | {p.text} {p.mark && {SPOKEN[p.mark]} } | `tw` | fill (.tw) | expanded, dialog | - |

### Native picker behind a label: 6 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| app/settings/notifications/page.tsx:489 | label | Time {label(value)} {/* The reading step, 16px | `group-row press-row flex w-full items-center gap-3 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-ink` | press-row | - | - |
| app/settings/notifications/page.tsx:496 | select | {options.map((h) => ( {label(h)} ))} | `absolute inset-0 h-full w-full cursor-pointer appearance-none text-read opacity-0` | none | - | - |
| components/rep/ReminderAsk.tsx:286 | label | {ASK_COPY.picker} setHour(Number(e.target.value))} classNa | `press relative flex items-center justify-center text-stone-500 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-ink ${className` | press | - | - |
| components/rep/ReminderAsk.tsx:289 | select | {setup.hours.map((h) => ( {hourLabel(h)} ))} | `absolute ${reach} cursor-pointer appearance-none opacity-0` | none | disabled | - |
| components/rep/ReminderAsk.tsx:472 | label | {ASK_COPY.picker} {label} <select data-reminder-hour value | `press relative mt-5 flex min-h-14 items-center justify-center gap-1.5 rounded-control border border-edge bg-surface font-display text-detail font-bold focus-within:outlin` | press | opacity-60 | - |
| components/rep/ReminderAsk.tsx:482 | select | {hours.map((h) => ( {hourLabel(h)} ))} | `absolute inset-0 cursor-pointer appearance-none opacity-0` | none | disabled | - |

### Command menu (desktop only): 3 elements

| file:line | tag | words | class as written | pressed today | state props | haptic |
|---|---|---|---|---|---|---|
| components/CommandMenu.tsx:81 | button | Search {shortcutLabel("K", apple)} | `command-hint press` | press | - | - |
| components/CommandSheet.tsx:134 | button | esc | `command-esc press` | press | - | - |
| components/CommandSheet.tsx:152 | div | {c.trait && } {c.title} {c.key && ( {c.key} )} | `command-row` | none (aria-selected) | - | - |
