# art-motion: pictures, motion, sound, haptics

Read-only audit of /home/user/ethos at d678a49 (23 Dec). Every line number was read in the file. "Measured" means I ran it (Chromium, headless; there is no WebKit on this machine). "Repo says" means a comment or doc claims it and I could not check it on a phone.

While I worked, the main session added untracked prototypes: `components/demos/` (a new vector rig), `components/press/` (a press engine), `app/workbench/feel/`. I read them at 04:22 to 04:32 and tested copies in my scratch folder (`audit/lab/`). They are called "the prototype" below.

Not read: `marketing/` sources, `components/premium/Stair.tsx` in full, `components/Reel.tsx` in full, `components/ui/Overlay.tsx` past the pointer code, `lib/sound-recipes.ts` past line 260 (I ran it instead), the AHAP files, `native/ios/.../CapacitorView.swift` past a grep, STATE.md outside my subjects, most of `docs/look`.

---

## 0. The ten things that matter

1. **Demos is drawn in 39 places in 22 files, plus 5 coin places, the splash, the offline page, the icons, the link card and the notification icon.** None of them share one component: 27 go through `DemosArt`/`IntroDemos`, 3 through `DemosFigure`, 1 is `DemosHears`, 7 are bare `<Image>`, 1 is the unit mark.
2. **The ears do not react to the mic today.** `DemosHears` leans, lifts and swells the whole picture (`components/rep/DemosHears.tsx:82`). The comment at `app/rep/page.tsx:3261` that says "ears up with volume" is out of date. Moving ears is new work, and a win.
3. **The committed rig is not the one in the "round 2: one mass" sheet.** `docs/brand/demos-room/rig/rig.js` draws `sheets/poses.jpg`. The source of `three-builds.jpg`, `round2-poses.jpg` and `round2-before-after.jpg` is in no git object here. It lived in another session's scratchpad (`duo/craft-audit.md:7`).
4. **`.press` never goes down.** It shrinks toward its own centre: a 48px button loses 0.72px at the top and 0.72px at the bottom. Measured, frame by frame, in section 7.
5. **Record, the biggest button in the app, does not move at all when pressed.** Its breathing animation overrides the press (`app/globals.css:2061` beats `:1219`). Measured.
6. **A tap shorter than about 20ms shows no press at all.** Measured.
7. **Every tap's haptic comes on release, not on the way down,** in all three environments. In an iPhone's Safari it can only ever come on release.
8. **No button makes a sound.** Only the introduction's answers do (`playPick`).
9. **41 of the 86 uses of the main tap's class sit on links.** A link can never tick in an iPhone's Safari, and in the app only 5 links and the tab bar ask for a haptic.
10. **The launch screen, the app icon and the offline page are inside the binary.** A deploy cannot change them. Ship them first, or the 3D Demos opens into the flat one.

---

## 1. Every place Demos is drawn

`fit` = as big as the room up to the size. `halo` = the disc behind him. "clip" = the idle video plays (size 120 or more, a pose that has one, `idle` not off: `DemosArt.tsx:170`).

### Through DemosArt (`components/DemosArt.tsx`) and IntroDemos (never a clip, and he talks)

| file:line | pose | size (px) | ground | flags | clip today |
|---|---|---|---|---|---|
| app/(marketing)/about/page.tsx:90 | wave | 120 | page | -ml-2 mt-6 | yes |
| app/auth/callback/page.tsx:199 | celebrate | 140 | page | | yes |
| app/auth/callback/page.tsx:209 | celebrate | 140 | page | | yes |
| app/say/page.tsx:175 | speaking | 300 fit | violet say-stage | grounded | yes |
| app/say/test/page.tsx:316 | celebrate or speaking | 300 fit | page | grounded | yes |
| app/boss/page.tsx:288 | clock | 132 (`BOSS_ART`, :37) | sky stage | grounded, halo sky/stage | yes |
| app/boss/page.tsx:485 | clock | 184 fit | sky stage | grounded, halo sky/stage | yes |
| app/tester/page.tsx:439 | celebrate | 280 fit | mint stage | | yes |
| app/games/page.tsx:336 | clock | 132 | sky stage | pop on arrival, grounded, halo sky/stage | yes |
| app/welcome/page.tsx:580 | by question (:201) | 140 fit, in clamp(96px,16vh,140px) | coin | pop, `nodKey` | never |
| app/welcome/page.tsx:702 | clipboard | 120 | coin, sun | pop | never |
| app/welcome/page.tsx:770 | wave | 208 fit, clamp(132px,24vh,208px) | coin, sky | pop | never |
| app/welcome/page.tsx:835 | hello | 240 fit | sky stage | pop, grounded | never |
| app/welcome/page.tsx:1090 | clipboard | 208 fit, clamp(132px,24vh,208px) | coin, mint | pop | never |
| components/room/Room.tsx:997 | wave | 88 fit, coin is clamp(64px,10vh,84px) | coin, sky | pop, talks | never |
| components/room/Room.tsx:1089 | speaking | 128 fit, clamp(96px,14vh,128px) | coin, sky | pop, talks | never |
| components/log/LogStage.tsx:90 | hello (0 recordings) or celebrate (1) | 132 to 208 (`DEMOS_MAX` :42) | sky stage | fit, grounded | yes |
| components/rep/ReminderAsk.tsx:463 | clock | 120 | coin, sky, on a sheet | pop | yes |
| components/premium/AppSheetV2.tsx:611 | hello | 112, 88 under 360 wide | **plum sheet** | !important sizes | no |
| components/premium/Moments.tsx:68 | celebrate | 120 | page (You) | | yes |
| components/premium/Moments.tsx:163 | hello | 112, 88 under 360 wide | **plum sheet** | !important sizes | no |
| components/RepResult.tsx:1167 | celebrate | 270 or 200 fit | page | grounded, still, nod at once | off |
| components/RepResult.tsx:1178 | speaking | 270 or 200 fit | page | grounded, nod after his words | yes |
| components/RepResult.tsx:1228 | celebrate | 112 | page | still | off |
| components/RepResult.tsx:1237 | speaking | 112 | page | still | off |
| components/RepResult.tsx:1821 | celebrate | 112 (:2120), 240 or 290 fit (:2168) | page | still, nod at once | off |
| components/RepResult.tsx:1823 | speaking | same | page | nod after his words | when fit |

The clip is off for celebrate on results because its alpha leaves a white matte round his head (`RepResult.tsx:1164`). A vector has no matte.

The walk's reachable poses (`app/welcome/page.tsx:201`, `lib/onboarding.ts:79-82`): name = hello, ageBand = fingers, pains = listening, level = mic. **telescope and headphones are never drawn**: goal, context and time left the walk in #501.

### DemosFigure (`components/DemosClip.tsx:359`), the still with his clip, placed by hand

| file:line | pose | size | note |
|---|---|---|---|
| app/hostile/page.tsx:801 | speaking | clamp(76px, 100cqh+12px, 110cqw) | up to 385 at 390 wide, drop-shadow filter (`.topic-demos`, globals.css:3098) |
| app/hostile/page.tsx:1079 | speaking | clamp(116px, 100cqh+12px, 110cqw) | hidden when its room is under 104 tall |
| components/rep/TakePanel.tsx:129 | listening | 150 wide | still; `.scoring-demos` leans him, 1.6s loop (globals.css:3231) |

### DemosHears, the recording screen: app/rep/page.tsx:3278

In a column clamp(120px, 18vh, 160px) wide, 96 to 160 under 360 wide, hidden under 600 tall. Two pictures stacked: listening, and speaking for when he cuts in.
Level comes as a `MutableRefObject<number>`, 0 to 1, written every audio frame (`app/rep/page.tsx:1974`, already square-rooted and auto-gained). His own loop smooths it (0.35 up, 0.08 down), leans -2.5deg, lifts 3px, scales to 1.06 (`DemosHears.tsx:76-82`). Cutting in: 120ms cross-fade, an 8px hop, a bubble over his head.

### Bare pictures

| file:line | file | size | what it is |
|---|---|---|---|
| app/hostile/page.tsx:964 | demos-listening.webp | 72 | a bust, `alt="Demos is listening"` |
| app/hostile/page.tsx:994 | demos-practice.webp | 140 | full body with a stopwatch, "thinking" |
| app/hostile/page.tsx:1134 | demos-speaking.webp | 62 | a bust, `alt="Demos"` |
| app/not-found.tsx:10 | demos-asleep.webp | 140 | |
| app/settings/data/page.tsx:368 | demos-asleep.webp | 160 | account deleted |
| components/PermissionHelp.tsx:54 | demos-listening.webp | 56 | a bust |
| components/rep/CutInPill.tsx:48 | demos-speaking.webp | 36 | a bust, the smallest Demos in the app |
| app/lesson/[unit]/page.tsx:144 | /unit/<id>.webp | clamp(128px, 100cqh-112px, 180px) | 7 unit marks: pause, filler, pace, compression, structure, fire, boss (lib/path.ts:72-141). 256px files, soft at the top size |

`app/error.tsx` and `ErrorState` draw no Demos. There is no `app/global-error.tsx`.

### Coins (his bust as your picture)

`components/picture/PictureCoin.tsx:66`, files `public/demos-bust/{hello,speaking,clock,celebrate}.webp`, 256px, on sky.
Today 44 (`components/home/AvatarCoin.tsx:20`), You 64 (`components/you/Avatar.tsx:47`), Settings 56 (`app/settings/page.tsx:132`), the choices 40 (`components/picture/PictureChoices.tsx:46`), the Shop 56 (`components/shop/ItemArt.tsx:35`).
**Three of the four are sold for coins** (`lib/shop.ts:70,86,93`: talking 8, on the clock 8, celebrating 12). A replacement must keep those three poses recognisable at 40px, or people lose what they bought.

### Shells and files outside React

| where | file | note |
|---|---|---|
| Splash | public/splash-demos.webp, 384px at 128 | a CSS background (`globals.css:2574`), preloaded by the head script (`components/Splash.tsx:65`), pre-cached (`public/sw.js:73`) |
| Native launch screen | native/ios/.../SplashFace.imageset, 128/256/384 | same face at the same place so the hand-over does not move. **In the binary** |
| Offline page | native/www/demos.webp (byte-identical to the splash) and native/www/index.html | its own button with its own scale(0.97) press, `index.html:113`. **In the binary** |
| App icon | native/ios/.../AppIcon-512@2x.png 1024 | **In the binary** |
| Web icons | app/icon.png 256, app/favicon.ico, public/icon-192, icon-512, icon-maskable-512, apple-touch-icon 180 | `app/manifest.ts:17-31` |
| Link card | public/og.png | `lib/og.ts:18`: bump `?v=` when redrawn, chat apps cache by address |
| Notifications | /icon-192.png | `lib/reminders.ts:616`, `public/sw.js:170` |
| The Paw | components/premium/Paw.tsx | his paw print on the price ladder, one colour |

### What retires together

51 stills (2.54 MB) and 14 clips (2.41 MB) in `public/`. Already dead: `/demos.webp` and `/demos-celebrate.webp` are pre-cached by `public/sw.js:67,70` and drawn nowhere.
A typical screen today loads a 35 to 63 KB still, then a 104 to 261 KB clip. The prototype rig is 6.7 KB gzipped once, for every pose.
Re-cutting a picture at the same path needs a new `CACHE` name (`public/sw.js:34`, now `ethos-v28`).

---

## 2. What a drop-in `<Demos>` has to do

| Need | Who needs it | Prototype has it? |
|---|---|---|
| Poses: hello, wave, speaking, celebrate, clock, fingers, listening, mic, clipboard, asleep, thinking | section 1 | has hello, celebrate, listen, mic, clipboard, asleep, think, and neutral, focused, proud, flame, build. **Missing: speaking (an open paw: 9 places, 2 busts and a sold pose), clock (4 places and a sold pose), fingers (1, the age question).** wave can be hello |
| Unit marks: 7 props | the unit intro | missing |
| `crop="full" \| "bust" \| "head"` | coins 40 to 64, busts 36 to 72, splash 128, icons | missing. **Tested: the same rig with viewBox `22 0 356 356` makes good coins at 40, 44, 56 and 64, and every pose reads apart** (`audit/lab/proto/coins.png`). `art.tsx` has a separate hand-copied `Face`, neutral only |
| `size` px or CSS length, and `fit` (min of width and height of the room) | 15 places use fit | width only. His box is 420 x 450, not square, so `min(300px,100cqh,100cqw)` as a width can overflow a short room by 7% |
| `level` as a ref read every frame, with the smoothing inside | the recorder | a `level(v)` handle, raw, no smoothing. The caller would have to own the loop |
| Ears lift with the level | the recorder | yes, 11deg, only in the `listen` pose, where he wears headphones with his eyes shut. Today he looks at you |
| Swap pose in place without a flash (listening to speaking and back) | the cut-in | re-renders the whole SVG string. Fine, but no cross-fade |
| `talking` | welcome, room, results, Hostile | yes, mouth frames at 92ms |
| Nod on an answer, and nod after his line | `nodKey`, `greetAfterMs` | `beat("nod")` by hand |
| Arrive | `pop` | `arrive` |
| Ground shadow on or off, halo or none | grounded in 11 places | the shadow is always drawn, coins and busts must hide it |
| Dark grounds | dark theme, **plum sheet in both themes**, sky stage in dark | `--demos-dark` exists. Limb contrast on plum #3c2043 is 1.31:1, on dark sky #123f60 1.02:1, on #121212 1.73:1, so each ground must set it |
| Rest when off screen, tab hidden, under a sheet, lite graphics, Save-Data | `DemosClip.tsx:99, 279-310` | only reduced motion. See the cost below |
| Decorative by default, a label when he is the message | two alts today | yes |
| Found by the one-Demos rule | `[data-demos], .demos, [data-clip]`, globals.css:6348 | matches `.demos` |

**Name clash.** The prototype's `demos.css` styles `.demos`, the class every old picture wears. Measured with both loaded: the 150x150 listening picture becomes 152x163, the 404's 140x140 becomes 140x150, and DemosHears's speaking layer goes from `absolute` to `relative`, so he would stand under himself while you record. Rename the class, or replace all 39 in the same commit.

### Tests and gates pinned to the raster

Tests: `welcome-idle` (15 lines), `image-sizes` (7), `log-stage` (4), `paywall-v2` (4), `picture` (2), `sw-shell` (2), `copy`, `first-draw`, `hero-stage`, `idle-clips`, `rep-result-all` (1 each).
Gates: `scripts/check-onboarding.mjs:268,513,634` (looks for `main img.demos`), `scripts/check-app-money.mjs:1593-1609,1959`, `scripts/look-proof.mjs:442`.
Makers to replace: `place-3d-demos.py`, `cut-busts.mjs`, `cut-pose*.mjs`, `cut-demos-alpha.mjs`, `cut-unit-marks.mjs`, `make-idle-clips.py`, `make-icons.py`, `make-ios-assets.py`, `og-card.mjs:24`.

---

## 3. The rigs

### docs/brand/demos-room/rig/rig.js (committed, "rig v2")

- 738 lines, 46,987 bytes, 15.4 KB gzipped. No imports, no DOM: one `window` at the end (:737). `demos(pose, opts)` returns `{ svg, head }` as strings. It would run on the server or in React as is.
- 8 poses: neutral, speaking, listening, celebrating, practising, wave, asleep, icon. Mouths: closed, smile, open, wide, o, e, mbp, fv. Eyes: open, happy, sleep, plus `lid`.
- 45 part names, as `data-name`: demos, body, head, tail, tail_tip, legs, leg_l/r, arm_l/r, paw_l/r, paws, ear_l/r, face_mask, tear_l/r, cheek_l/r, brow_l/r, muzzle, eye_l/r, pupil_l/r, catch_l/r, lid_l/r, nose, mouth, prop_mic, sparkles, rim, ground_shadow and seven occ_* shadows.
- **Too heavy to animate.** Each figure is 54 to 65 KB of markup (dark: 85 to 102 KB), about 400 elements and 7 masks, because the whole figure is drawn again for its rim light. Swaying one group ran at 18 frames a second here, 833ms of CPU a second.
- The drawing is a draft: the waving paw is hidden behind his head, and the listening arm is a straight pole.
- Which sheet it draws: I rendered it and compared. Mean difference from `sheets/poses.jpg` 1.5 to 2.0 out of 255 (JPEG noise); from `round2-poses.jpg` 87 to 106.

### The round 2 "one mass" sheet: picture only

Searched every ref, every git blob from 1.5 to 900 KB (8,103 of them) and this machine. Only the three JPEGs and the rules (`duo/demos-mascot-rules.md`) exist. The clone is shallow (119 commits, back to 14 Dec) but the sheet was committed on 21 Dec, inside it. The commit says "Exploration only".

`docs/demos-rive.md:3` describes a vector ear rig (`lib/rig-warp.ts`, `public/demos-rig/`). Neither exists: it went with the elephant (#555).

### The prototype, components/demos/rig.ts

- 19,177 bytes, 6.7 KB gzipped. 12 poses, 28 to 30 KB of markup each (4.5 to 5.2 KB gzipped), 157 to 188 elements, 10 masks. Builds in under 1ms. Groups: d-all, d-tail, d-up, d-body, d-arm-l/r, d-head, d-ear-l/r, d-brows, d-eye, d-pupil, d-mouth, d-ground, d-pencil, d-flame, d-zzz.

### What idling costs (measured: 260px at 3x, software drawing, a busy machine, so read the ratios)

| on screen | CPU per second | fps |
|---|---|---|
| nothing | 26ms | 61 |
| today's picture with its breath loop | 78ms | 60 |
| prototype, still | 25ms | 61 |
| prototype, still inside, the whole figure breathing | 70ms | 60 |
| **prototype, its idle loops on** | **308ms** | 60 |
| committed rig, one group swaying | 833ms | 18 |

Five endless loops inside one SVG cost 4 times today's picture, because every frame redraws the masks. Fix: play a short burst and rest, as `restMs` does now (`lib/idle-clips.ts:67`: 2.6 to 5.2s, then 15 to 30s after the third play), and stop when he is off screen or under a sheet. Or stack tail, body and head as separate SVGs so each is its own layer.

---

## 4. Icons: colour art or thin line

| set | where | what it is today |
|---|---|---|
| Stat marks, 7 drawings for 8 kinds | `components/icons/flat/stat-drawings.ts`, via `StatIcon` | **Flat colour art already.** base, shade, light on a 96 grid: streak flame, XP bolt, best/trophy cup, freeze, hostile bubble, boss mountain, kept mic. Unlit greys for all. 17 uses, 16 to 380px |
| Coin files | `public/coin/*.svg`, via `Coin` | flat, 4 tones. 2 uses at 18px |
| IconCoin | `components/Icon.tsx:779` | **a radial gradient**, a second coin that does not match the first. Shop header 18 and prices 12 (`app/shop/page.tsx:203,320`) |
| Lesson glyphs, 15 | `public/lessons/*.svg`, via `LessonGlyph` | flat, but **one colour** in 3 strengths, painted as a CSS mask. List tile 44 (LessonCard.tsx:199), stored take 40, Up next 132 less 10%, Today 56 to 120 (`--art-d`, globals.css:6566), recorder 96 to 240, lesson page 120 to 176, welcome 64 |
| Unit marks, 7 | `public/unit/*.webp` | 3D Demos with a prop |
| `Icon.tsx`, 52 icons | 24 grid, 2.75 line | **thin line, one colour.** 8 are used nowhere: Spark, Torch, Beacon, Restart, Variety, Trail, Flat, Xp |
| Tab marks, 5 | `Icon.tsx:83-207`, `Nav.tsx:440` at 22px | **2px line**; the tab you are on is the same shape filled in ink. No colour |
| Tactic glyphs, 8 | inline in `components/rep/TipStrip.tsx` | thin line |
| Badges | `AchievementMark`, `Icon.tsx:556` | thin line, 6 marks |
| Welcome answers | `app/welcome/page.tsx:220-238` | thin line in a tone, 24px. 17 mapped, 9 shown (6 for what you notice, 3 for how much you've practised); the other 8 belong to questions that left the walk |
| Stars | `Stars` over `IconStar` | solid gold, outline when empty |
| Voice/Video, play/pause, disclosure, back | inline and `Icon.tsx` | line or solid, one colour |
| The room | `components/room/art/` (40 KB) | flat colour art, in React, with breathe, blink and talk loops: the in-house proof that this works |

**Bug, live today:** Say it better's art is `<img src="/lessons/second-pass.svg">` (`components/say/parts.tsx:19`), so it paints raw black. In dark it is black on near-black. Seen in `before/you-before-dark.png`. Four places: `SayCard.tsx:64`, `app/say/page.tsx:181`, `app/say/test/page.tsx:375,427`. `lib/lesson-glyphs.test.ts:59` says glyphs are "never an <img>" and misses it.

---

## 5. Motion

- Tokens: `lib/motion.ts` DURATION fast 120, base 200, max 300, celebrate 600; EASE_OUT (.25,1,.5,1), EASE_IN_OUT (.65,0,.35,1), EASE_SPRING (.34,1.56,.64,1), used by the nod, the ring closing, the walk's bar and the game tiles (globals.css:2178, 1538, 2987, 3637). TURN 900, SPIN 2200. Mirrored in globals.css:305-316 and :1126-1133, held by `lib/motion.test.ts`.
- Springs: `lib/spring.ts:39` base (1, .35), snappy (1, .24), sheet (1, .42), thrown (.82, .36), as CSS `linear()` curves at globals.css:329-343. **Snappy, the press's release, is critically damped: no overshoot.** `lib/spring.test.ts:58` holds that. A pop needs a new spring and a changed test.
- 84 @keyframes in globals.css, 22 endless loops there and 8 in the room.
- Endless loops on ordinary screens: rec-wait on Record, Demos's five loops, arcs, sparkles, his ground shadow, the skeleton sweep, the scoring wave.
- Entrances: `.arrive` (6px up), `.arrive-lift`, `.arrive-x`, `.reveal`, `.stagger` (40ms steps, capped at 8), `.push-right/left` (24px), `.sheet-panel`, `.star-land` with the glance's star-stamp, `.fill`.
- `animateSpring` hands speed from one motion to the next. Used by sheets, the tab swipe, the walk, the nav well, the reel, the stair, DemosHears.
- Reduced motion is one attribute, `data-motion="reduce"` on `<html>`. Lite graphics (#412: small iPhones, or after a crash) sets it too, and `data-graphics="lite"` (`lib/graphics.ts:93-97`).

---

## 6. How a tap is built today

131 class strings carry `press` in 64 files, 32 carry `press-row`. 198 `<button>`, 106 `<Link>`, 23 `<a>`. The filled tap comes from three strings in `lib/ui.ts`: ACTION_CLASS used 66 times, ACTION_TONAL_CLASS 13, ACTION_ARROW_CLASS 3. There is no Button component.

Main taps by element: 40 on `<button>`, 41 on links (39 `<Link>`, 2 `<a>`).

The only lips in the app: the walk's answer rows (`app/welcome/page.tsx:1446`, border-2 border-b-4), the crafting rows (:1072), the tester code (`app/tester/page.tsx:285`) and FeltCheck (`components/tester/FeltCheck.tsx:45`). The answer row is the only one that travels, 2px, and it is not right yet: the lip snaps with no easing and the bottom edge drops 1.6px instead of staying put.

---

## 7. `.press`, frame by frame

globals.css:1219-1280. Measured on ACTION_CLASS at 350 x 48, held 220ms.

| ms after the press | scale | height | what you see |
|---|---|---|---|
| 0 | 1 | 48 | |
| 16 | 1 | 48 | the veil appears at once (16% white on ink) |
| 33 | .978 | 46.95 | shrinking to its centre |
| 50 | .971 | 46.62 | |
| 66 on | .970 | 46.56 | top edge down 0.72, **bottom edge up 0.72** |
| released, 16 | .972 | 46.66 | the veil is already gone |
| 50 | .981 | 47.10 | |
| 80 | .989 | 47.48 | |
| 120 | .994 | 47.72 | |
| 240 | 1.000 | 47.98 | no overshoot |

- Cards (.elev-*, .card, .rounded-card) scale to .985 and lose one shadow level. Rows light 8% ink at once and fade over 420ms. Nav marks scale to .86 and the well swells. A segmented option goes to 60% opacity. A text link without `press` does nothing.
- **Short taps:** contact of 8 or 19ms: scale never leaves 1. 30ms: .978. 58ms: .970.
- **Record:** `rec-wait` animates `transform`, and a running animation beats `:active`. Held 300ms its scale is 1.0008. Only the shadow and veil change. (`app/rep/page.tsx:3393`, gate `check-motion-layer.mjs` step 4 requires the loop.)
- **Disabled buttons and aria-disabled links still press** (scale .97, measured): `.press:active` has no exception.
- `:active` on an iPhone needs a touchstart listener on the page. The app adds none on purpose. React adds two, on `document`, after hydration (checked on /signin with an iPhone user agent). Before that, nothing.
- **Headless Chromium never sets `:active` for a touch**, even held for a second. No existing gate can see a finger's press. State written from pointer events can be tested.

---

## 8. Sound

One kit, `lib/sound.ts`. 23 sounds, all for something earned, in `lib/sound-recipes.ts`:

| sound | length s | LUFS-M | when |
|---|---|---|---|
| star-1, 2, 3 | .56 .61 .81 | -16.6 -15.6 -14.1 | each star on the results (RepResult.tsx:700) |
| line | .71 | -19.1 | the count passes your line |
| three | .54 | -13.6 | three stars |
| round | 1.01 | -11.4 | a round won; Hostile's claim held (hostile/page.tsx:659) |
| record | .81 | -11.9 | a trait's or a game's record |
| best | 1.47 | -9.6 | a new best number |
| lesson | 1.46 | -9.6 | a lesson finished |
| level | 1.35 | -9.6 | a level (also you/page.tsx:510) |
| boss, mastered | 1.88, 1.36 | -9.0 | boss beaten, game or unit mastered |
| coin, comeback | .27, .51 | -15.1, -12.4 | a credited coin, three after a missed day |
| ding | .91 | -13.1 | a badge (you:557), a trait's rise (practice/[trait]:588), a better line said (say/test:172) |
| close | .77 | -14.6 | a ring closing (Ring.tsx:193) |
| pact | 1.01 | -14.1 | the promise (ShakePact.tsx:183) |
| streak, -best, -milestone, -century, -year | .99 to 1.69 | -10.9 to -9.0 | the streak's moment (StreakMoment.tsx:133) |
| tick | | -23.6 | XP climbing on You |

Outside the kit's 23: his talk blip per word and the two-note `pick` on an answer (`lib/intro-sound.ts:58-64`, welcome only), the room's pops, the pact's rising note (`ShakePact.tsx:101`). **There is no tap sound, no wrong sound and no sound on a loss** (a rule: "a sound means something was earned").

What a tap sound has to get past:
- Unlock: a context is made on pointerdown, but repo says an iPhone only lets it sound from the same tap's touchend (`lib/sound.ts:128-131`). So the first press of a visit is silent on the way down.
- Sleep: the kit suspends the context after 10s with nothing playing (`IDLE_S`, :743). A click after that waits for the wake.
- The chain: any `playSound` waits out the limiter's first 0.5s (`SETTLE_S`, :281). `playBlips` (:947) goes straight to the speaker and does not. Use that path.
- Silence rules: nothing while a take plays back or a mic is open. **Stop is pressed with the mic open**: a click on the way down is recorded at the end of the take.
- A route change calls `silenceAll` (SoundUnlock.tsx:120). Blips are not in its list, so they survive it.
- Settings says the switch is "For what you earn: stars, coins, levels and your streak." (`settings/accessibility/page.tsx:29`, held by `lib/copy.test.ts:657`). A tap sound breaks that sentence, so rewrite it.

---

## 9. Haptics

42 named moments in `lib/haptics.ts:297-510`, documented in `docs/haptics.md`, held together by `lib/haptics.test.ts`. Rank 0 is a tap's echo.

| environment | how | when a tap is felt |
|---|---|---|
| iPhone app | `@capacitor/haptics` impacts; wins by the EthosHaptics plugin where the binary has it | **on `click`, so on release** (`TapTick.tsx:55`) |
| Android | `navigator.vibrate` | on `click`, release |
| iPhone Safari, iOS 18+ | a transparent label over the button toggles a hidden native switch (`TapTick.tsx:61-69`) | on `click`, release. Repo says WebKit plays it only for a person's own tap, never from script (`lib/tap-tick.ts:10-18`) |
| elsewhere | none | |

- 43 `<TapTick>` for 198 buttons: primary 21, tap 9, spin 5, toggle 2, select 2, by phase 2, null 2. The sign-in page has 3 buttons and none.
- A link cannot hold one (a label inside a link kills the link). Five links ask by hand in `onClick`: HomeHero.tsx:145, LessonScreen.tsx:595, LessonCard.tsx:278, say/test/page.tsx:358, welcome/page.tsx:899. So do the tab bar (Nav.tsx:425), the segmented control (Segmented.tsx:92), the Shop's wear (shop/page.tsx:136) and the Haptics switch (settings/accessibility/page.tsx:123).
- Felt while the finger is still down today: the room's hold filling (Room.tsx:432), the nav well's and the stair's detents. Nothing else.
- Strength is settled by TestFlight feedback (14 Dec, "haptics are very subtle"): no light impact, no selection tick; a tap is medium, a main tap heavy.
- The guard drops a second rank 0 pulse inside 60ms. A pulse on the way down and the control's own moment on release, 80 to 200ms later, are both felt. **Moving the haptic to the press means taking it off the click, in TapTick and in those 9 hand-written places, or those taps buzz twice.**
- Stop's haptic is played after the take is claimed (`app/rep/page.tsx:1662`), and the shell mutes haptics while recording (CapacitorView.swift:67). Stop keeps its haptic on release.

---

## 10. A button that goes down, clicks and pops up: what is missing

| | today | iPhone Safari | iPhone app | keyboard |
|---|---|---|---|---|
| goes down on pointerdown | CSS `:active` | after hydration only; a quick tap paints nothing | same web view | Space, while held 30ms or more. **Enter: never** (button or link) |
| stays down long enough to see | no minimum | needed | needed | needed |
| felt on the way down | no | **impossible: release only** | possible | silent on purpose, keep it |
| click sound | none | from the second tap on | same | your call |
| pops up past its rest | no | needs a new spring | same | same |
| slides off, slides back | the veil follows `:active` | | | |
| scroll starts on it | `:active` ends at pointercancel | | | |

### The prototype engine, tested (`audit/lab/proto/engine-test.mjs`)

Works: an 8ms tap goes down the full 4px and stays about 70ms; it pops 0.55px past rest; Enter and Space press it; a scroll releases it; 2px from the top edge and on the lip still click.

Does not yet:
1. **A sideways swipe that starts on a key leaves it down for the whole swipe** (515ms in my test) and pops it on lift with no click. `TabSwipe.tsx:548`, `LessonScreen.tsx:1529`, `Overlay.tsx:698`, `Nav.tsx:308` and `Stair.tsx:391` all capture the pointer. The old trick (`[data-swiping] > [data-page] { pointer-events: none }`, globals.css:1402) only ends `:active`. Listen for `lostpointercapture` on the key, or `gotpointercapture` anywhere else.
2. **The Safari tick misses the edges.** The key's `::after` covers its lip, but the label (`.tap-tick`, inset 0) covers only the face. Pressed 2px from the top or on the lip: the click lands, the switch does not toggle, so no tick. The label needs the same moving inset. On a real iPhone such a tap may be dropped altogether: check it.
3. A press that stops a gliding sheet (`Overlay.tsx:568`) is swallowed by the sheet, but the engine hears it first and will press the key.
4. No fallback before hydration. The offline page and a slow first load have only `:active`.
5. `transform` and `box-shadow` move together. On an iPhone they may run on different threads, and the pop happens exactly when React is busy with the click. If the lip lags the face, draw the lip as a still layer and move only the face.
6. It plays nothing. `onDown` is there for the haptic: medium or heavy in the app and on Android, never in Safari, never on Stop.

### Why the face should move and not the button

Measured with a plain moving button and a shadow lip: a press 1 or 3px from the top edge **loses the click**, and a press on the lip misses the button. With a still button and a moving face, every press clicks. The prototype solves the same thing with its `::after`. Keep one of the two. Never ship the plain version.

### Tests and gates that hold the old press

Tests: tap, tap-tick, motion, spring, haptics, icon-polish, corners, hero-stage, today-colour, toast-edge, trait-sheet, log-view, lesson-up-next, paywall-v2, picture.
Gates: check-taps, check-motion-layer (steps 3 and 4), check-motion:199, check-haptics, check-onboarding, check-corners, check-app-money (paywall v1 is held byte for byte, `scripts/golden`), look-taps.

---

## 11. Re-running my checks

`audit/lab/press.mjs` (frames), `press2.mjs` (touch, keys), `rec.mjs` (Record), `edge.mjs` (lost clicks), `live.mjs` (listeners on the running app), `proto/engine-test.mjs` (the engine; serve the folder on 4877), `proto/clash.mjs` (the class clash), `proto/cost.mjs` (idle cost), `proto/coins.mjs` (crops), `../_rig_measure.mjs` (the committed rig). `_rig-committed-poses.png` is the committed rig, rendered.
