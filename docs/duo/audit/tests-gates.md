# tests-gates: what holds the old look in place

Read on 23 Dec 2026 (UTC) from /home/user/ethos at its checked-out state. Read only: nothing in the repo was edited.
Every line number below was read or grepped in the code. What I ran, what I only read, and what I did not read is at the end.

Contents
1. Ten lines that matter
2. Today's baseline
3. Where the old look is written down (the source of truth the tests point at)
4. What really breaks: redesign-like changes tried in a scratch copy
5. Vitest: files that hold the old look (rewrite or retire)
6. Vitest: files that stay but will bite
7. Vitest: files to leave alone
8. How the tests are tied to the shape of app/globals.css
9. The 45 gates
10. The paywall and Terms goldens
11. public/sw.js
12. native/ and the launch
13. CI
14. What I did not read or run

## 1. Ten lines that matter

1. Today: 348 test files, 8,569 tests, all pass; types are clean. CI runs only those and a build.
2. The tests hold the look much less than the number suggests. Ten redesign-like changes, tried one at a time (new tap strings, lips, no shadows with 2px borders and a press that moves down, new radii, new neutrals, new type steps, a flat card, a flat stage, no arrow, a flat bar), fail 25 different tests in 11 files. Emptying every class name in the app fails 136 in 45 files. Emptying all 42 pages fails 185 in 60.
3. Nothing, test or gate, checks a press. Swapping the whole press recipe fails no test. The button test and a press gate are the first things to write.
4. lib/tap.test.ts, lib/corners.test.ts, lib/hero-stage.test.ts and check-taps, check-colour, check-today, check-corners are the old look itself. Rewrite or retire them; do not work round them.
5. Keep app/globals.css one file until the end: splitting it fails 76 tests in 24 files for nothing. And no test opens any other new stylesheet, so a second one is a blind spot.
6. The gates are run by hand, and 12 of 45 were already red. A green list has to be drawn up before the redesign starts, or nobody will know what it broke.
7. The web's paywall is PaywallV1, the same component the byte-for-byte golden freezes. Restyling the web sheet means taking the golden again, or retiring the rollback.
8. Pushing to main updates the App Store app that minute. The offline page and the launch screen are inside the binary and keep the old look, and the old Demos, until a new build.
9. public/sw.js has to go to v29 with it. No test will say so.
10. The prototype's kit passes every test today, but white on its green (3.09), red (3.72) and dark-mode blue (4.09) is under 4.5:1, its small key is 40px, and its Demos lacks `data-demos`.

## 2. Today's baseline (recorded once, 23 Dec 2026)

| check | result |
| --- | --- |
| `npx vitest run` | 348 files passed, 8,569 tests passed, 0 failed, 106 s |
| `npx tsc --noEmit` | exit 0, no output, 53 s |
| `git status --short` before and after | empty both times (tsc left the git-ignored tsconfig.tsbuildinfo, nothing else). Three untracked folders came later, made by the session building the prototype and not by me: app/workbench/feel, components/demos, components/press |
| the 45 gates | not run by me. The counts in section 9 are STATE.md:241-246's |

Shape of the suite: every test is `lib/*.test.ts` (vitest.config.ts includes nothing else; there are none in content/, components/, app/ or scripts/).
128 of the 348 read files from disk. 44 read `app/globals.css` by path. 32 render components to HTML. 42 assert class strings.
Keyword counts, in files: className 31, `rounded` 16, `--color` 12, terracotta 11, `.tap` 10, `@media` 9, font-size 7, radius 6, `min-h-` 6, shadow 4, Lexend 2.

Most-watched source files (number of test files that open them): app/globals.css 44, app/rep/page.tsx 20, app/you/page.tsx 14, app/page.tsx 11, app/hostile/page.tsx 10, components/RepResult.tsx 9, app/welcome/page.tsx 8, app/games/page.tsx 8, components/Paywall.tsx 7, app/layout.tsx 7, components/home/HomeHero.tsx 7, public/sw.js 7, app/rep/[id]/page.tsx 6, app/boss/page.tsx 6, app/history/page.tsx 6, components/home/ModeRows.tsx 6, app/lessons/[id]/page.tsx 6, components/Nav.tsx 5, components/room/Room.tsx 5, app/shop/page.tsx 5.

How far the old classes reach (class strings in app/, components/ and lib/ui.ts, 252 files; comments and the workbench left out):
`press` 135 in 66 files, `min-h-11` 134 in 52, the four tap constants 87 uses in 36, `card` 68 in 36, `rounded-control` 49 in 25, `rounded-full` 48 in 30, `rounded-tap` 41 in 27, `elev-1/2/3` 31 in 29, `min-h-12` 22 in 16.
In app/globals.css (9,586 lines, comments stripped): 74 `box-shadow` declarations, 47 gradient lines, 32 blur lines, 65 literal `border-radius: Npx`, 16 `border-radius: var(--radius-*)`, 11 `var(--shadow-*)`.

## 3. Where the old look is written down

| what | where | exact value |
| --- | --- | --- |
| the ink pill's shape | lib/ui.ts `ACTION_SHAPE` | `press font-display block min-h-12 w-full rounded-tap px-6 py-3.5 text-center text-body leading-5 font-bold transition-colors duration-200 ease-out` |
| ink tap | lib/ui.ts `ACTION_CLASS` | shape + ` tap` |
| tap cut from a card | lib/ui.ts `ACTION_TONAL_CLASS` | shape + ` tap-tonal` |
| the way on, with its arrow | lib/ui.ts `ACTION_ARROW_CLASS` | `press font-display flex min-h-12 w-full items-center justify-between gap-3 rounded-tap py-1.5 pr-1.5 pl-5.5 text-left text-body leading-5 font-bold transition-colors duration-200 ease-out tap` |
| disabled, waiting | lib/ui.ts `DISABLED_CLASS`, `WAITING_TAP_CLASS` | `disabled:!border-edge disabled:!bg-surface disabled:!text-stone-400 disabled:shadow-none` and the aria-disabled twins |
| fields | lib/ui.ts `INPUT_CLASS`, `INPUT_ANSWER_CLASS` | `min-h-11 ... rounded-control border border-edge bg-surface text-read`; `min-h-14 ... text-detail` |
| radii | app/globals.css:228-236 | control 12, card 16, sheet 20, `--radius-tap: 999px` |
| grounds | app/globals.css:165 and :520 | #ffffff, #121212 |
| surface / raised / ink | app/globals.css:166-168, :521-543 | #f4f4f4 / #ffffff / #201e1d; dark #1c1c1c / #2a2a2a / #f2f2f2 |
| hairline, edge, card-edge | app/globals.css:170, :179, :180; dark :544, :548, :549 | ink at .08 / .14 / .09; dark .08 / .16 / .12 |
| `.tap` and its veil | app/globals.css:778-785 | ink fill, ground word, veil white 16% (dark: 18 18 18 at 10%) |
| `.tap-tonal` | app/globals.css:786-793 | `--tap-tint` fill, inset white line, `0 10px 22px -10px rgb(0 0 0 / .5)` |
| `.tap-arrow-disc` | app/globals.css:799-829 | 36px disc, arrow 16 at stroke 3.6, leans 2px on a press |
| `.card` | app/globals.css:907-912, dark sheen :920-936 | 1px card-edge, radius 16, shadow-1; dark is a 88px gradient |
| `.card-premium` | app/globals.css:947-957 | #3c2043, shadow-3, `--tap-tint: #ece2ee` |
| shadows | app/globals.css:1006-1008, dark :1012-1014 | `--shadow-1: 0 1px 2px rgba(0, 0, 0, 0.06)`, 2 and 3 two layers each |
| elevation | app/globals.css:1024-1035 | `.elev-0/1/2/3` |
| press drops a level | app/globals.css:1053-1064 | `.press.card:active`, `.press.elev-1/2/3:active` |
| the press itself | app/globals.css:1219-1290 | `scale(0.97)` + veil, down 60 ms, up on the spring; cards .985 (:1225) |
| the bar | app/globals.css:4875-5030 | `.nav-dock`, `.nav-glass`, `.nav-well` (floating, glass) |
| page bar, segments, Start, toast | :5087, :5618, :6956, :7793 | `.screen-bar`, `.segmented`, `.home-start`, `.toast` |
| continuous corners | app/globals.css:8045-8145 | `@supports (corner-shape: superellipse(1.5))`, `--corner-k: 1.35`, all radii a third larger |
| Increase Contrast | app/globals.css:4396, :4748, :5404, :9569 | neutrals only, both themes |

There are already four lipped things in the app: the introduction's answer rows and ticked rows (app/welcome/page.tsx:1072, :1446, `border-2 border-b-4`), the tester code boxes (app/tester/page.tsx:285), the felt check (components/tester/FeltCheck.tsx:45) and the paywall's Stair (app/globals.css:5781, `--stair-lip: 4px`, 3px small, 2px in on a press). No vitest file and no gate pins any of those lips by name (grep for `lip`, `--lip`, `border-b-4` in lib/*.test.ts and scripts/check-*.mjs: no hits).

## 4. What really breaks: redesign-like changes tried in a scratch copy

I copied the repo to the scratch folder, made one change at a time there, and ran the 122 test files that open a screen, a component or a stylesheet (4,658 tests; route and migration tests left out). All 122 are green in the copy with no change. Nothing here touched /home/user/ethos.

| change tried | tests that fail | which |
| --- | --- | --- |
| lib/ui.ts: all four tap strings become a lipped button (new class names, radius, height, no pill) | 4 in 2 files | tap 3, icon-polish 1 |
| `.tap` and `.tap-tonal`: a coloured fill and a 4px lip, no veil | 2 in 1 | tap |
| every `--shadow-*` none, `.card` 2px border, `.press:active` moves 4px down instead of scaling | 1 in 1 | today-colour :510 (the shadow's exact value) |
| radii in `@theme` 14 / 18 / 24, tap 16 | 1 in 1 | corners :28 |
| hairline, edge and card-edge as solid hexes, a new dark ground, surface and raised | 4 in 2 | toast-edge :32, today-colour :474, :477, :599 |
| type steps: title 28, body 17, row 15, caption 14 | 4 in 3 | type-scale 2, type-tracking 1, icon-polish 1 |
| Today's card: one flat family colour, no gradient or glow | 3 in 2 | today-colour :308, :321, topic-card-ready :56 |
| components/ui/HeroStage.tsx: no lift, no sky | 1 in 1 | hero-stage :58 |
| the arrow tap gone from its three screens | 5 in 2 | tap 4, lesson-up-next :120 |
| components/Nav.tsx: a flat full-width bar in place of the glass capsule | 1 in 1 | tab-swipe :258 |
| the ten above, each test counted once | 25 in 11 files | |
| app/globals.css cut in two files at line 4,895 (one of the failures is my cut landing inside a rule) | 76 in 24 | section 8 |

And the outer limits:

| change tried | tests that fail |
| --- | --- |
| every `className` in app/ and components/ emptied (3,531 of them) | 136 in 45 files |
| app/globals.css emptied | 103 in 43 files, and two files (home, today-colour) that no longer load |
| app/welcome/page.tsx and components/room/Room.tsx emptied | 12 in 9 files: walk-boot 3, welcome-idle 2, back-from, copy, css-readers, lesson-glyphs, og, settings-index, social-signup |
| all 42 app pages emptied (marketing, API and workbench left) | 185 in 60 files |
| any of the four, each test counted once | 390 tests in 91 files, of 8,569 in 348 (home and today-colour count one each, since they stop at the top) |

What this says
- The tests are not what makes this redesign expensive. A restyle through the tokens, the shared class strings and the CSS rules costs about 25 tests. Rebuilding every screen's markup costs at most a few hundred, most of them one string each.
- The cheap order is: change what the existing classes draw first (`.tap`, `.card`, `.press`, `.toast`, `.nav-*`, the tokens), then rename and rebuild screen by screen.
- Keep app/globals.css one file until the end. Splitting it is the single most expensive thing for the suite and changes nothing anyone sees.
- The other side of it: replacing the whole press, every shadow and every card border fails ONE test. The suite would pass just as happily if the new press were broken. A new button test and a press gate have to be written, or nothing protects the thing this redesign is about.

### The prototype against today's rules (components/press, components/demos, app/workbench/feel, as they stood at 04:37 UTC)

- Added to the copy, all 4,706 look tests pass, the copy rules included. They pass partly because no test opens components/press/press.css or components/demos/demos.css (section 8).
- White words on its faces, at the key's 15px/800 (AA for text that size is 4.5:1; today's tap is 16.6:1, lib/tap.test.ts:67 asks 7:1 and scripts/check-taps.mjs:142 asks 4.5:1):

| face | light | dark | the face darkened until white is 4.5:1 |
| --- | --- | --- | --- |
| go | #2b66ff 4.72 | #3c74ff 4.09 | dark #396ef1 |
| good | #1fa85a 3.09 | #22ad5f 2.91 | light #198849, dark #1b884b |
| bad | #f2433d 3.72 | #f4524c 3.41 | light #d93c37, dark #d14641 |
| royal | #6b35d9 6.70 | #7d49e8 5.26 | passes |
| gold, fire (dark words) | 8.13, 6.37 | same | passes |

  Disabled words are 1.98:1 in light, which AA leaves out of its rule. The 2px edge (#e6e3e1) is 1.28:1 on white and #383533 is 1.53:1 on the dark ground; both need Increase Contrast values (lib/hig-a11y.test.ts:24-54 does this for today's edges).
- `.key[data-size="s"]` is 36px plus its 4px lip, 40 in all. scripts/check-targets.mjs counts the `::after`, so it reads 40 and fails 44.
- The new Demos (components/demos/Demos.tsx) has no `data-demos` on his root, only the class `demos`. The paywall's rule still hides him by class (app/globals.css, `:root[data-premium-moment]`), but scripts/check-app-money.mjs:1599 counts him by `[data-demos]` or by a picture file, so "no Demos on the sell state" would pass without seeing him. Add the attribute.
- The class `demos` is also what every current picture of him wears (app/globals.css:613). components/demos/demos.css gives `.demos` an aspect ratio of 420/450 and `display: block`, and an imported stylesheet is global, so on a page with both, the old pictures take it too. Give the new one its own name while the two live side by side.
- The press's times (45 ms down, 180 to 200 ms up, a 95 ms least hold) and its curve live in press.css and engine.ts only. lib/motion.ts and lib/motion.test.ts know nothing of them.

## 5. Vitest files that hold the old look (rewrite or retire)

Verdicts: REWRITE = same subject, new facts; RETIRE = delete with the thing it guards; TRIM = keep most of the file, change the lines named.

| test (tests in it) | what it pins, with lines | verdict |
| --- | --- | --- |
| lib/tap.test.ts (17) | :57-65 the class strings: `/\bpress\b.*\bmin-h-12\b.*\brounded-tap\b/`, contains `tap`. :67 `.tap` is ink with the ground's word, 7:1. :74 the exact veils. :81 `DISABLED_CLASS`. :86-103 no `bg-terracotta-500` in nine files; the rep page's `? "bg-terracotta-600 text-cream" : "rec-wait tap"` exactly once. :106-166 `--tap-tint` is 16% mixes, 4.5:1 and 3:1; Paywall.tsx has exactly 5 `ACTION_TONAL_CLASS}`; HomeHero has exactly 2 `className="home-start press"`. :168-234 the 36px disc, `translateX(2px)`, `<TapArrow />` in exactly app/rep/page.tsx, components/LessonScreen.tsx, components/lessons/LessonCard.tsx | REWRITE whole. This is the file that should become the test of the new button: face, lip, travel, disabled, contrast, one filled button a screen. Keep the contrast arithmetic |
| lib/corners.test.ts (5) | :22 one `@supports` block. :28 each enlarged radius equals the theme's own value. :37 every rule using `var(--radius-control, card, sheet, hero, tile)` is listed in the block. :52 `.rounded-tap`, `.rounded-full`, `.rounded-none` stay round | RETIRE with the superellipse block, or keep and move both numbers together. By its own comment (app/globals.css:8036) only Chromium draws it today, so the iPhone never shows it |
| lib/hero-stage.test.ts (23) | :39 exactly one `<HeroStage` in LessonCard, app/games/page.tsx, LogStage. :49-55 You opens on `<section aria-label="Your profile" data-look="you-card" className="card mt-3 p-5">`. :58-68 the stage string `intro-stage tone-sky practice-stage hero-stage elev-2`, `min-h-[160px]`, `p-5`. :115 the card's colour by `data-family`. :127-138 nothing under Today's card has a background, box-shadow, border or filter, and no `card` or `elev-N` in app/page.tsx, ModeRows, TodayFoot. :154 nine tab files wear no trait wash, ink or fill. :159 a trait's mark is 8px at most. :175 the lesson tile. :185 the 15 svgs have no ground | REWRITE :39-138; :185 and the spirit of :154 can stay |
| lib/today-colour.test.ts (85) | KEEP the contrast maths: :86-126, :150-187, :212, :265-292, :331, :466-493, :519-539, :556-603. REWRITE the materials: :199 rows on the ground, :225 the foot, :233 earned is sage, :242 `.home-start` min-height 48 and 48px glyphs, :304-321 where the gradient's foot falls, :494 `.segmented` is the only reader of `--color-trough`, :510 `--shadow-1` is exactly `0 1px 2px rgba(0, 0, 0, 0.06)`. :349-434 a registry: every rule or component that reads `var(--tone)` must be named in it. :450-461 reads the pin and `HEADROOM = 1.1` out of scripts/check-colour.mjs | TRIM |
| lib/home.test.ts (36) | :118-272 the glyph's zone, `zone-b` and `art-d` clamps, a 16px corner, 12 widths; :284-306 `.home-mode` min-height 81px and `--rows-end`. The rest (:1-104 objects, :308-484 words, units, the turn of the day) is logic | TRIM: REWRITE :118-306, keep the rest |
| lib/topic-card-ready.test.ts (6) | :17-43 `home-display`, `text-title`, `text-lead` steps by length. :52-62 the ready card's exact gradient, `linear-gradient(172deg, var(--home-a) 0%, var(--home-b) 76%)` | REWRITE :52-70 |
| lib/toast-edge.test.ts (3) | the toast's rim: `--color-ink-edge` equals the other theme's card-edge, `.toast` box-shadow is an inset 1px plus `--shadow-3` | REWRITE (a flat toast has a border or a lip, no float) |
| lib/destructive.test.ts (3) | :34 `--color-destructive` #d70015 is its own red. :42 only six files use it, with counts. :71 it is never a background, border, fill or stroke | REWRITE :71 if deleting gets a red key; keep :42 |
| lib/premium-mark.test.ts (246) | :47 no line mixes plum with terracotta or sage. :65, :79 the tier's one name. :96 never `bg-plum-400` to `800`. :108 the mark's colours. :120, :138 every plum step used and given a dark value. :158 plum fills only on `.card-premium` or `data-tone="plum"`. :194 the glyph is two paths | TRIM: decide the paid key's face and lip, then change :96 and :158. Keep the tier rules |
| lib/icon-polish.test.ts (10) | :34-60 icon stroke against Lexend's stem within 5% for `.screen-bar-back > svg` 22, `.tap-arrow-disc > svg` 16, `.home-fig-mark` 13/14, `.eyebrow` .8125rem/600. :85 at least six `<IconBack size={22} />` as the first child of `screen-bar-back`. :105-128 IconSwap | REWRITE :34-85 to the new sizes; keep IconSwap |
| lib/boss.test.ts (23) | :57-85, :102-116: `<HeroStage` on Practice and /boss, `eyebrow="Weekly boss"`, `boss-topic-key font-display mt-1.5`, `boss-topic font-display`, `practice-week font-display mt-3 text-link`, `<PremiumMark variant="chip" />` once | TRIM the class strings; the copy and the week logic stay |
| lib/practice-tiles.test.ts (20) | :207 the ladder's dots are 6px round `.ladder-dot`, counted `bg-sage-600`, the rest ink at 13%. :223 `<h2 className="section-head">More games</h2>` and one chip | TRIM :207-227 |
| lib/log-view.test.ts (16) | :80-126 `<Segmented`, `className="mt-2 -mb-2" data-look="log-switch"`, four states with ScreenHeader and LogSwitch, 44px. :149-173 the doors: `text-link`, `min-h-11`, `rounded-tap`, `px-3`, `-ml-3` | TRIM the strings |
| lib/lesson-up-next.test.ts (31) | :120 the list and the lesson each render one tap, by constant name. :159-214 the lesson tones clear AA, :105 no plum on lessons | TRIM :120; keep the rest |
| lib/streak-moment.test.ts (71) | :711-773 the bands: `.streak-gap` max 64, the flame's slot 112 to 380, `.streak-count` clamp 72 to 160, and :728 `FooterShelf` must contain `pt-4`. :776-860 the markup. All else is when it shows and what it says | TRIM :711-860 |
| lib/hostile-question-room.test.ts (5), lib/glance-beside-band.test.ts (2) | exact flex and clamp class strings on Hostile's question and the glance beside Demos | REWRITE with those screens |
| lib/hostile.test.ts (33) | :248-286 where the count and the verdict's parts sit | TRIM |
| lib/level-meter.test.ts (8), lib/header-count.test.ts (8), lib/log-stage.test.ts (4), lib/closing-note.test.ts (10), lib/ethos-score.test.ts (7), lib/walk-regressions.test.ts (4), lib/whole-recording-head.test.ts (2) | class strings of small parts: the meter's track, the count chip's hook, `log-stage-empty` / `log-stage-lone`, no `card` or `bg-sage` on the closing note (closing-note :133-157), `-mx-1 -mt-1 pb-4`, `mt-7`, `min-h-11 items-center justify-between` | TRIM each beside its component |
| lib/pause-map.test.ts (11), lib/pause-row.test.ts (16), lib/pause-mark.test.ts (29) | the marks' colours and least widths: `bg-sage-600`, `bg-stone-400`, `border-[1.5px]`, `min-w-[8px]`, `min-w-[4px] bg-sage-600`, `h-8 ... bg-sand`, `w-[3px] bg-ink/70`, `.moment-pill[data-playing]` ink border, the play glyph `text-terracotta-500` | KEEP the 3:1 rules and the widths; change the tokens only on purpose |
| lib/picture.test.ts (34), lib/you-card.test.ts (15), lib/stat-icons.test.ts (18) | picture :187 `.picture-swap`, :219 the freeze's 56 slot, :235 `SheetHead`, :385 the blurb. you-card :20 the gear is `size-11` with no box, :54-90 the numbers' marks, :98-140 XP's #ad22dd / #cf74ff at 3:1 and 4.5:1. stat-icons :85, :195-217 the count chip's fill, :235 marks at 72 and 56 | TRIM; keep XP's contrast and the no-photo-lost logic |
| lib/home-modes.test.ts (19), lib/trait-sheet.test.ts (9), lib/title.test.ts (8), lib/rep-result-glance.test.ts (32), lib/allowance-copy.test.ts (25), lib/social-signup.test.ts (11) | one or two class strings each: `home-mode-key` (:131), `<SheetHead` in three files (:81), `<h1 className="font-display mt-1.5 text-title">{HOSTILE_LINE}</h1>` (:109), `text-lead` and `proof-door` / `proof-play` (:86, :232-260), `className={PRIMARY}>See Premium` (:135), `text-link` (:54) | TRIM the string, keep the meaning |
| lib/dimension-open.test.ts (6), lib/tester.test.ts (40), lib/talk-render.test.ts (2) | one string each: the trait's 8px square is `size-2` (:102), the Send status is `className="sr-only"` right after the button (:72), a spoken word is `says-word talk-word` (:12-13) | TRIM the string with the component |
| lib/rep-result-all.test.ts (16) + lib/__snapshots__/rep-result-all.test.ts.snap (36,118 bytes, 2 snapshots) | :114 and :119 are the whole markup of a result, classes included (SpeechBubble's `relative px-4 py-3.5 font-body font-normal card text-ink text-detail leading-[24px]`, and so on) | Re-take with `vitest -u` once the results screen is right, after looking at the diff. Any class change in RepResult, DimensionList, SpeechBubble, DemosArt, Stars, EthosScore or the transcript breaks both |
| Onboarding: lib/walk-boot.test.ts (26), lib/welcome-idle.test.ts (7), lib/room-script.test.ts (15), lib/lesson-glyphs.test.ts:59-69, lib/og.test.ts:93-118, lib/settings-index.test.ts:295, lib/back-from.test.ts:39, lib/copy.test.ts:266-273 and :301-351, lib/onboarding.test.ts:21-36, lib/answers.test.ts:134-182, lib/room-verdict.test.ts, lib/room-tilt.test.ts, lib/room-media.test.ts, lib/talk.test.ts | see 5a. The room-* files test the room's own logic, not its look | REWRITE with the new flow; the room-* files go only if the room goes |

### 5a. What the old introduction has nailed down

- lib/copy.test.ts:266-273 "opens onboarding on the room, in Timothy's words": `ROOM_COPY.hold` is `Hold to step in`, the first beat is `Sell me this pen.`, and app/welcome/page.tsx must contain `<Room`. A Duolingo-shaped start fails this by design: it is the test that says the room comes first.
- lib/copy.test.ts:301-351: every onboarding string is 15 words or fewer (QUESTIONS, ages, goals, pains, levels, contexts, PLAN_COPY.next, ACCOUNT_LINE, the room's lines). New option lists should be added to this loop, not only dropped from it.
- With app/welcome/page.tsx and Room.tsx emptied, 12 tests in 9 files fail (section 4). That is the whole cost of replacing the introduction's screens; changing its steps, questions or lines adds onboarding, answers, walk-carry, room-script and copy.
- lib/walk-boot.test.ts:284-318: the room is the server's first frame; `room-guide-say talk-bubble-left min-w-0`; `main.room` in the CSS. :113 the boot script and `isFirstRun` agree. :327-358 a link's campaign tags survive. Keep the routing half.
- lib/onboarding.test.ts:21-36: the plan and the account ask both end on "speak for 60 seconds." and /you's invite counts the questions truthfully ("Three questions ...").
- lib/answers.test.ts:134-182 with lib/answers.ts:165 `WALK_LAYOUT = 3` and `stepFromStore`: a new set of steps needs layout 4 and a table that moves layouts 2 and 3 (and the unmarked one) to the new steps, or people part way through land on the wrong screen. app/welcome/page.tsx:130 states the rule. lib/walk-carry.ts:37 also holds the account ask's step number.
- lib/welcome-idle.test.ts: Demos in the walk never mounts his idle clip; the welcome page has at least three `<IntroDemos`, Room exactly two.
- lib/lesson-glyphs.test.ts:59-69: app/welcome/page.tsx must contain `LessonGlyph`.
- lib/og.test.ts:93-118 and lib/social-signup.test.ts: `.room-wordmark` is drawn by the room and hidden only in the shell.
- Reminders: the introduction never opens the phone's notification question (scripts/check-onboarding.mjs:479, with its reason at :58-62), and lib/reminder-ask.test.ts:53 asks after the day's first scored take, on the glance. A Duolingo-style "remind me" step before the first recording reverses both. If it opens iOS's question, its button has to be the only way on (App Review 5.1.1(iv)), and iOS only lets the app ask once.
- lib/age-gate.test.ts (5), lib/walk-carry.test.ts (24), lib/web-attribution.test.ts (6): privacy and routing, not looks. KEEP. The age question, its "Under 16" stop and `ethos.under16` have to be in the new flow.

## 6. Vitest files that stay but will bite

These are about quality, not the old look. The redesign has to satisfy them or change them on purpose.

| test (tests) | the rule | how the redesign meets it |
| --- | --- | --- |
| lib/css-readers.test.ts (1) | every class in app/globals.css is read somewhere in app/, components/, lib/ or content/. An allow-list of 11 may only shrink: arrive-lift, arrive-x-back, elev-0, practice-stage-ink, premium-card-slot, premium-wall-behind, premium-wall-glass, stage-prompt, tone-sun, topic-card-lift, you-gold | delete the old rules as each screen leaves them. `lib/type-tracking.test.ts:79` still asks for `.stage-prompt`, so drop both together |
| lib/tap-tick.test.ts (14) | :98 of `<button`, `<a ` and `<Link`, the nearest before every `<TapTick` must be `<button` (at least 20 found); :78 `.tap-tick` is inset 0 with the button's own radius; :94 a button is positioned in the base layer | a shared button component should hold the `<TapTick>` inside itself. A page that writes `<Key><TapTick/></Key>` fails unless a literal `<button` happens to be the nearest of the three before it. With a lip, inset 0 leaves the lip untickable: extend it to the lip |
| lib/motion.test.ts (251) | :30-45 lib/motion.ts and the CSS say the same durations, none over 300 ms but the celebrations (600); :198 no `duration-N` or `delay-N` utility in any .tsx under app/ or components/ (one test a file, so every new file is checked) | put the press's down and up times in lib/motion.ts and the CSS |
| lib/spring.test.ts (19), lib/turn.test.ts (6) | the house springs and the number's turn are mirrored into CSS | add a press spring to both sides |
| lib/type-scale.test.ts (4) | :79 the scale is exactly 34 / 26 / 20 / 17 / 16 / 15 / 14 / 13 / 11; :95 one arbitrary `text-[Npx]` in the whole app and never more | changing a step means changing this list in the same commit |
| lib/type-floor.test.ts (4) | nothing in app/globals.css under 11px but the stair's cents; `.label-data` and `.label-micro` are 0.6875rem | keep |
| lib/type-tracking.test.ts (6) | 700 and over is never tighter than -0.012em; `.large-title`, `.word-sheet-word`, `.home-display` sit on it | keep; it says nothing about positive tracking, so tracked capitals on a button pass |
| lib/hig-a11y.test.ts (13) | :24-54 Increase Contrast restates every neutral line and second-rank ink, stronger, and no hue; :77-82 the recorder's last ten seconds and Hostile's live dot are rust (`h-2.5 w-2.5 rounded-full bg-rust`, `label-micro !text-rust`); :100-126 the transcript's bar, wave and dots | KEEP. New border and lip tokens need their Increase Contrast values. Hexes in place of ink-at-an-alpha are fine as long as they are firmer |
| lib/touch.test.ts (6) | no callout and no text selection on a control; fields and what was said stay selectable | keep |
| lib/header-count.test.ts:84 | `--earned-gold` is `var(--color-amber)`, amber is #e0a800, and its rim is 3:1 on white, on sage-100 and on surface | a new gold needs a rim (or a lip) that still reads on white |
| lib/today-colour.test.ts:349-446 | every CSS rule and every component that reads `var(--tone)` is named in the test's list | add the new ones |
| lib/theme.test.ts (14), lib/ios-plist.test.ts (39, :237-250), lib/first-draw.test.ts (12) | the theme is resolved the same way in the boot script and `applyTheme`; the launch screen's two grounds and the 128pt face; the splash's floor and cap | see section 12 |
| lib/tab-swipe.test.ts (33), lib/tabs.test.ts (9), lib/commands.test.ts (17), lib/way-out.test.ts (33) | read components/Nav.tsx as text: the tabs' `{ href, label` order, `const BARE` and `const DETAIL`, `nav-dock fixed bottom-0 left-1/2 z-N` with z 30 < 35 < 40 < 50, the well's `translateX(${current * 100}%)`; way-out: every screen has a control that leaves it | keep the names of the lists and the z order in a rebuilt bar; rewrite the class string |
| lib/settings-index.test.ts (40) | each settings page has `title="..."` and `back={{ href: ...` where it says | keep those props on the new row and header components |
| lib/sheet-gesture.test.ts (87), lib/sheet-rise.test.ts (2) | the sheet's physics, read out of components/ui/Overlay.tsx and Stair | restyle the panel, leave the handlers |
| lib/title-handover.test.ts (4) | the bar takes the title 6px under its foot | keep if the page bar keeps its title |
| lib/stair-paw.test.ts (7) | the Paw is drawn or not by the prop, and the CSS closes its room | keep; the Stair is already the lipped object |
| lib/flat-icons.test.ts (16), lib/flat-icons-faithful.test.ts (10), lib/lesson-glyphs.test.ts (6), lib/image-sizes.test.ts (5), lib/idle-clips.test.ts (27), lib/sw-shell.test.ts (15) | the drawn icons and lesson pictures match the scripts that write them; Demos's webp cuts, idle clips and the shell's files exist | redrawn art means running the drawing scripts, not hand edits. A vector Demos in place of the webps touches image-sizes :16-33, idle-clips, sw-shell :21, log-stage :18-30, welcome-idle, picture :168-177 |
| lib/paywall-v2.test.ts (32) | :63-68 one filled tap a state, by `ACTION_TONAL_CLASS`, never the ink tap; :88-92 Demos steps off by `data-demos` on his root and the rule `:root[data-premium-moment] :is([data-demos], .demos, [data-clip])`; :237 the Save tab and chip are not filled cream; :301-328 seventeen `data-look` names | keep the money logic word for word; rename the class once, here and in lib/ui.ts. A new Demos must keep `data-demos` on his root |
| wiring read off the pages: lib/take-audio (13), take-clock (4), say (31), client-bundle (11), warm-you (8), speech-recorder (9), lessons-pool (16), rep-screen (38), upload (5), no-star-proof (10), pause-rules (18), pose-save (11), whisper-say-seam (5), sound-recipes (56), haptics (52), first-draw (12), ai-report (4), hostile-ai-label (3), web-attribution (6) | that a page still makes a call, in a certain shape of code: the take's audio is rendered once, the paywall is loaded lazily (client-bundle :116-125, six pages through components/LazyPaywall.tsx), the day's pool is handed on, the AI label stands by the AI's words | not about looks, but a page rewritten from nothing fails them until the call is back. They are a good checklist of what a rebuilt page must still do |
| lib/copy.test.ts (2,180) | "confidence", em dashes, "rep", the gym, deferred reveals, and 15 words a line, one test for every file under app/, components/, lib/ and content/ | every new file is checked by itself, prototype and workbench files included |

## 7. Vitest files to leave alone

Money strings and gates: lib/paywall-head (11), lib/paywall-hosts (9), lib/app-store-terms (17), lib/allowance-copy (25, but :135), lib/pricing, lib/trial, lib/billing, billing-client, billing-routes, billing-webhook, apple-billing, apple-trial-reads.
Privacy, age and AI labels: lib/ai-consent (18), lib/ai-consent-routes, lib/ai-report (4), lib/hostile-ai-label (3), lib/age-gate (5), lib/web-analytics (4), lib/web-attribution (6), lib/account-apple, account-gate, account-settings, guest-accounts.
Copy and names: lib/copy, lib/title (:12-107), lib/tip-labels (13), lib/trait-labels (16), lib/total-stars (4), lib/xp (21), lib/plain-read (15).
Contrast: the maths in lib/today-colour, lib/you-card:98-140, lib/pause-map:63, lib/lesson-up-next:159-214, lib/header-count:84-100, lib/tap:67 and :116.
44px: only three files pin it, as class strings (`min-h-11` in log-view:156 and :167 and whole-recording-head:26, `size-11` in you-card:23). The real 44px check is scripts/check-targets.mjs, which CI never runs.
Everything else in lib/ (engine, streaks, storage, routes, SQL migrations, push, native bridge) never opens a component or a stylesheet.

## 8. How the tests are tied to the shape of app/globals.css

- 44 test files open `app/globals.css` by that path. Three also open `components/icons/flat/flat-icons.css` (flat-icons, flat-icons-faithful, stat-icons). No test opens any other stylesheet, so rules written in a new file are held by nothing: not the 11px floor, the tracking ceiling, the "every class has a reader" rule, the Increase Contrast block, the tone registry, the 300 ms ceiling or the touch rules. Either the new system lives in app/globals.css or the tests are pointed at the new file too.
- Several slice the file by its comments. Moving or renaming these breaks them with no change on screen:

| marker | at | read by |
| --- | --- | --- |
| `the home (#393)` ... `end of the home (#393)` | :6475, :7365 | hero-stage, home, today-colour |
| `lessons (trait tones) =====` | :3369, :3512 | lesson-up-next, today-colour |
| `today (colour pass) =====` | :3804, :4411 | today-colour |
| `Touch and hold (#444` | :651 | touch |
| `end of continuous corners (#437)` | :8111 | corners |
| `tester presence (#402)` | :7455, :7584 | tester-boot, today-colour |
| the first `:root[data-theme="dark"] {` as the line between light and dark | :512 | tap, toast-edge, today-colour, you-card, pause-map, hig-a11y |
| `:root {` then `  --xp:` | :4730 | you-card |

- Many match a rule's body with a regex that expects the declarations as written today, so re-ordering or re-spacing a rule can fail them (not tried).

## 9. The 45 gates (scripts/check-*.mjs, 21,413 lines)

43 drive a real browser against a running build; 2 are SQL only (check-testers-sql, check-apple-sql). None runs in CI: they are run by hand, one at a time, on a production build with the two mocked Supabase settings (STATE.md:248). I ran none; "last count" is STATE.md:243-246.

Already red before this redesign (STATE.md:246): auth-onboard 46/47, corners 82/83, fields 36/39, gaps 148/154, google-return stops after 26, motion 30/32, onboarding stops after 55, room 121/122, sheet-touch stops after 12, signup-existing 89/91, text-size 96/97, today 64/82. future.md:175 gives the cause for three: check-onboarding still waits for "When do you want your minute?", check-room still expects the hour question, check-corners seeds the plan's old step.

No gate measures a press. check-motion-layer's section 3 ("press drops a level") only looks for CSS rules shaped `/\.press\.elev-\d:active/`; nothing presses a button and measures that it moved, by how much, for how long, or that it came back.

### Gates that hold the old look

| gate (lines, last count) | selectors and numbers it depends on | verdict |
| --- | --- | --- |
| check-taps (279, 118) | `.tap, .tap-tonal, .home-start`; :86-92 any box 24px or more filled within 2 of rgb(198,113,57) fails; :142-143 the word 4.5:1 on its fill, an ink tap 3:1 on what is behind it; :152-161 ink and tonal counts per screen (Today 0+1, Lessons, a lesson, Practice, You 1+0); :175-176 the paywall's tap is pale and cut from the plum; :202-203 Record is `.tap`, ink, a 96x96 circle; :208 Stop is terracotta-600; :244-246 the way on is 48px with a 36px disc 6px from the end and words 22px in | RETIRE, and write a button gate in its place: one filled button a screen, its word's contrast, 44px with the lip, the same lip everywhere, down on press and back up |
| check-motion-layer (230, 12) | `.press.elev-N:active` rules; `--ease-spring` is cubic-bezier(.34,1.56,.64,1); Record's `rec-wait` breath; `.stagger`; the sheet's pull | REWRITE section 3 as a measured press |
| check-colour (206, 42) | `.home-hero[data-family]`, `.home-start`: Start 3:1 on every family's pixels at each width, its fill all channels over 200, its word 4.5:1; :199 coloured pixels under the card stay within a pinned share plus 10% | REWRITE with Today |
| check-today (819, 64 of 82) | `.home-hero`, `.home-start`, `.home-another`, `.home-mode*`, `.today-foot`: nothing over 200px² filled, bordered or shadowed under the card; marks 72 and 56; rows 24 under the card; the rows end at 734 on six iPhones; Start and Another topic 4px clear of the bar for 300 or more topics at 320x568, 375x667, 320x692 | REWRITE the geometry; keep the idea that nothing on Today sits under the bar, for every topic |
| check-corners (172, 82 of 83) | computed `corner-shape`, `.intro-stage`, more than 40 superellipse boxes, pills round | RETIRE or keep with the block (section 5) |
| check-gaps (901, 148 of 154) | no empty band over 64px at 390x844, 430x932 and 320x692. :203-227 a thing counts as a card only if it is filled with something other than the ground's colour, or has a background image; a bordered or lipped box in the ground's colour counts by its top and bottom edges only | KEEP the rule, change the model: a flat 2px card on white reads as a hole, so its inside will be reported as a band. Walk text ("Not now", "Next", "Your name", "18 to 24", "I rush", "Keep this") goes with the old walk |
| check-onboarding (679, 55 then stops) | the old walk by its words, `main img.demos`, `.demos-nod`, the bar's aria-valuenow out of 7, one height for Next, the swipe | REWRITE from nothing for the new flow |
| check-room (737, 121 of 122), check-room-mic (302, 44) | `main.room`, `[data-room-hold]`, `.room-demos-bubble`, `[data-room-demos]`, the pops | REWRITE or RETIRE with the room. Keep the rule check-room-mic is there for (its header, :2-4): App Review 5.1.1(iv), no screen of ours with a way out stands right before iOS's permission question; and in the app the microphone is asked for at the moment it is used (:205-208) |
| check-lessons (403, 24) | one `:is(.tap, .tap-tonal)` a page, `a[data-up-next]` with `tap`; :133 the docked tap ends exactly 16px off the screen's foot; the loudest button is `.tap.w-full.min-h-12`; no `[class*="plum-"]` | TRIM: rename the class, and say whether 16 is to the face or to the lip |
| check-take-outcomes (858, 521), check-hostile-failures (368, 54) | count `.tap, .tap-tonal` in each state; hostile-failures :156 a waiting tap has no `tap` and has `border`; `[data-take-*]`, `[data-unknown]` | TRIM: these are the error states, so they are where "every error belongs to the same app" is checked. Keep the words, change the class |
| check-apple (365, 30) | `.nav-glass`, `.nav-tab`, `.nav-label`, `.nav-well`: five labels, the lit one in ink, the last block of a page 27px clear of the capsule (:280); `.segmented-thumb` springs with `linear()`; `.sheet-panel` follows a finger; :136 and :153 at most three tracked-capital lines a screen, counting only `.label-data` and `.label-micro` | TRIM the bar. Capitals on buttons will not be counted unless the gate is widened. It writes pictures into docs/look/apple/ |
| check-sheets (299, 28) | delete's question in a `.card` with "Keep it" beside "Delete everything"; Not yet closes in 150 to 900 ms; a dark sheet is lighter than the page and a card lighter than the sheet | TRIM: stacked full-width buttons and flat dark sheets fail it |
| check-app-money (2,551, 1,117) | see section 10; `.tap/.tap-tonal` counts, `.paywall-scroll`, `.stair`, `data-look`, `data-demos` | KEEP; its golden halves need re-taking |

### Gates to keep, with a hook to rename

| gate (lines, last count) | what it depends on |
| --- | --- |
| check-targets (162, 60) | every control 44px on 19 screens and the paywall, its `::before` and `::after` reach counted (:75-83), so a lip covered by an `::after` counts. Its second rule, "every standing number sets tabular digits", has been blind since the font changed: :109 only looks at text whose font name matches `outfit` or `display-face`, and the page's is `Lexend` (checked in the browser on /you: 15 numbers, 0 looked at) |
| check-type (282, 29) | 11px floor, no heavy line past -0.015em, no crowded heads, no title with a full stop, the Log's rows |
| check-text-size (408, 96 of 97) | larger text on 320x692: Record and the main tap stay on screen. Taller buttons use up this room first |
| check-a11y (245, 15) | `[data-record]`, `.tw`, `.tw-key`, `.group-foot`, focus and names |
| check-sheet-touch (1,146, 12 then stops) | finds parts by structure: `.card-premium .h-1.w-10`, `.card-premium .label-micro`, `ul li:nth-child(3)`, `section[aria-labelledby="paywall-ladder-head"]`, `.card-premium > div:last-child button` (:279-297) |
| check-motion (394, 30 of 32) | :148-152 token values (`--ease-out` .25,1,.5,1; 120 and 200 ms); `sheet-in`, `fade-in`, `arrive`, `reveal`, `fill`; the stars at .6 and .72 s; also walks the old introduction |
| check-swipe (496, 50) | the lit tab is the class `text-ink` (:96); needs its own build |
| check-nav (265, 24), check-tab-return (89, 9), check-held (240, 36), check-command (285, 36) | `nav[aria-label="Sections"]`, `.skeleton`, `.home-hero`, `.command-*`, `.keycap` |
| check-haptics (816, 85) | `.tap-tick` covers its button inside the border, 44px; `.home-start`, `.home-another`, `[data-continue]` |
| check-undo (248, 24), check-in-transit (568, 62) | `.toast` 8px over `.nav-glass`, inside x 20 to 370; `.home-mode-*`, a 6px dot |
| check-fields (327, 36 of 39) | `[data-footer-shelf]`, its border while the page scrolls under it, Next 16 to 56px from the field over the keyboard, `.group-row` |
| check-awake (200, 14), check-keys (126, 9), check-show-password (79, 32) | words and data attributes |
| check-apple-signin (602, 110) | :338-342 Apple's button is the same height and width as Google's, 44 or more, above it and on the first screen; :351-360 and :371 pure black or white by theme, its logo as tall as the button within 2.5px, the title a tenth of the height clear. A lip or border drawn inside the button's box changes its height against the logo |

### Gates that only read words and roles (leave alone)

check-ai-consent (407, 38), check-app-scrub (262, 56), check-auth-onboard (397, 46 of 47; expects the introduction to open on the room), check-signup-existing (694, 89 of 91), check-google-return (373, stops after 26), check-social-signup (559, 85; `.room-wordmark`), check-native-reminders (473, 63), check-privacy-data (488, 82), check-tester-collect (415, 37), check-testers-sql (873, 216 ok), check-apple-sql (325, 35 ok).

## 10. The paywall and Terms goldens

What they are
- `scripts/golden/paywall-app-v1/`: 24 files, 12 states (failed, have, kept, loading, needsAccount, noProduct, none, other, pending, ready, restoring, testOnly) at 320x568 and 390x844, 3,882 to 5,295 bytes each.
- `scripts/golden/terms-app-store-v1.html`: 1,659 bytes, Terms' App Store section.
- Both are read only by scripts/check-app-money.mjs: the sheet at :1241-1404, Terms at :683-806. Compared as normalised outerHTML, "classes and inline styles included".

What a restyle does to them
- They hold markup, not pixels. Changing what a class draws in app/globals.css passes, unless it moves the shelf's measured height (the sheet writes an inline `style="height: 223px;"`), which a lip or a bigger label does.
- Changing any class string or icon path in what the sheet is made of fails all 24: lib/ui.ts (`ACTION_TONAL_CLASS` is in them whole), components/ui/Overlay.tsx (`sheet-scrim`, `sheet-panel`), components/PremiumMark.tsx, components/Icon.tsx (stroke 2.75 and the paths), `card-premium ... rounded-t-sheet`, `paywall-scroll`.
- The Terms file holds `text-read text-stone-800 marker:text-stone-300` and the link's `font-semibold text-terracotta-700 underline ...`: any type or colour utility changed on Terms fails it.

When they are held
- The sheet's golden is checked only for shells that draw v1. The app draws v2 by default (lib/app-money.ts:103-110), so it is only on the rollback build (`NEXT_PUBLIC_APP_PAYWALL_V2=off`).
- The Terms golden is checked in the default build, wherever StoreKit reports no offer.

Two decisions for the planner
1. components/Paywall.tsx:252 `return v2 ? <AppSheetV2/> : <PaywallV1/>`. PaywallV1 is not only the app's rollback, it is the sheet every web visitor sees. It cannot stay as it is while the rest of the app changes, so the v1 golden has to be taken again. The gate's own note (:1250-1252) allows `GOLDEN_WRITE=1` only for "a change Timothy asked of v1 itself": this redesign is that ask. Take it on a rollback build, after looking at all 24.
2. Or retire the rollback and the golden with it, and let the web sheet be restyled freely. That gives up the switch back to v1 in the app.
Terms can only be written from a build with both flags unset whose section says no trial (`termsGoldenWritable`).

What stays: the money words in v2 (section 7), and the fit rules the gate holds v2 to at 320x568, 375x667, 390x844, 430x932 and 320x692 with 59/34 insets: one filled tap, 48px or more, link row 46 or less, the price 17px or more and the largest money on the sheet, no band over 64, no `sage-` class, Demos at 112 or 88 on You're in. A 4px lip comes out of that same room.

## 11. public/sw.js

- `const CACHE = "ethos-v28";` (:34). On activate every cache with another name is deleted.
- The rule, from its own header (:7-31): bump it when pages or scripts cached by an earlier build must never run again offline, or when a file in public/ changes at the path it already had. `.webp`, `.png`, `.svg`, `.woff2`, `.css`, `.js` and `/sound/*.mp3` are answered cache-first; pages are network-first. A new file at a new path needs no bump. `/_next/static/` files are hashed.
- For this redesign: bump to v29 in the release that ships it. A phone offline would otherwise open old pages with the old stylesheet, and any redrawn picture at an old path (Demos, lesson pictures, coins, busts, splash-demos.webp) would stay old for good.
- SHELL lists the four other tabs and `/`, /boss, /hostile, /upload, /settings, 15 lesson svgs, 6 Demos webps, the splash, 4 coin svgs, 4 busts. /welcome is not in it. New art the first screens need offline has to be added, and removed art taken out (lib/sw-shell.test.ts:36 fails on a file that is gone).
- Nothing enforces the bump. The two tests only hold floors: 23 (lib/sw-shell.test.ts:41) and 17 (lib/words-client.test.ts:160).

## 12. native/ and the launch

- The app loads https://speakethos.com (capacitor.config.ts:18, STATE.md:196), and 1.0.0 has been on the App Store since 19 Dec (STATE.md:84). A deploy to production IS the update for everyone who has it, that minute, with no review and no staged release.
- What is baked into the binary and does not change with a deploy:
  - `native/www/index.html`, the offline page: its own copy of the old look (ink pill, radius 999px, min-height 48px, `scale(0.97)` with a veil, focus ring #c67139, grounds #ffffff and #121212, Demos as a webp at 128). It needs the new button, and a new App Store build to reach anyone.
  - The launch screen: `LaunchScreen.storyboard` shows `SplashFace` (Demos, 128pt, centre at 0.94 of the middle less 23.5) on `SplashGround` (#ffffff, #121212). components/Splash.tsx stands the web's Demos in the same place so the hand-over does not move him. A redrawn Demos or a coloured splash will jump at that hand-over on every phone until a new build ships.
- The two grounds are written in eight files. All have to move together if dark's ground changes: app/globals.css:165 and :520, lib/theme-boot.ts:37, components/Theme.tsx:33, app/layout.tsx:92, app/manifest.ts:13-14, native/www/index.html:25 and :33, native/ios/App/App/CapacitorView.swift (`ground`, 18/255), SplashGround.colorset. lib/ios-plist.test.ts:237-250 pins FF and 12 and the storyboard's numbers.
- The status bar follows only `data-theme` (lib/native-rules.ts:13, lib/native-shell.ts `followTheme`): dark text in light, light text in dark. A full-screen coloured page (Duolingo's streak and lesson-complete screens) cannot ask for light text over it without a small change there. That part is web code, so it ships with a deploy.
- capacitor.config.ts has no backgroundColor on purpose (one colour cannot be both grounds); the splash is capped at 3,000 ms and fades in 200.
- Any push that touches capacitor.config.ts, native/** or scripts/ios-*.mjs starts .github/workflows/ios.yml on a Mac. On main it also uploads to TestFlight when the App Store key is set.

## 13. CI

`.github/workflows/ci.yml`, on every push to any branch and every pull request: Node 22, `npm ci`, `npm test`, `npm run build`. Types are only checked inside `next build`. No gate, no screenshot, no golden. So the 348 vitest files are the only automatic guard, and they read source text: a screen can be broken to look at and pass, and a good redesign fails until the strings are changed. The other workflows: audit.yml (packages), ios.yml, ipad27.yml (one branch), push-cron.yml (the hourly reminder).

## 14. What I did not read or run

Not run: any of the 45 gates, `next build`, a phone, Safari. The counts in section 9 are STATE.md's.
Run once: `npx vitest run`, `npx tsc --noEmit` in the repo. In a scratch copy: the trials of section 4 (one full control run there had 9 timeouts under load, none about looks; the 122 look files alone were green). In the browser on the running dev server: one probe of /you and /games for the font behind the numbers.

Read whole: lib/tap, corners, hero-stage, today-colour, home, topic-card-ready, toast-edge, destructive, premium-mark, icon-polish, css-readers, tap-tick, type-scale, type-floor, type-tracking, hig-a11y, touch, closing-note, walk-regressions, log-stage, header-count tests; scripts check-taps, check-targets, check-colour, check-corners, check-motion-layer; lib/ui.ts; public/sw.js; native/www/index.html; capacitor.config.ts; .github/workflows/ci.yml.
Read in part (the lines cited, plus every test's name): the other look tests in section 5 and 6, lib/copy, lib/haptics, lib/client-bundle, lib/pause-mark, lib/paywall-v2, lib/walk-boot, lib/answers, lib/onboarding, lib/theme, lib/commands.
By name and by a search for `readFileSync`, class strings and selectors only: the other roughly 220 test files (engine, routes, storage, migrations, billing, push, native bridge). None of them opens a component's markup or a stylesheet; a few open a page to check a call (audio-route, warm-you, speech-recorder, client-bundle).
Gates read by header, assertion names and selectors, not line by line: app-money (golden, Terms and the v2 fit read; the rest not), sheet-touch, swipe, haptics, room, take-outcomes, in-transit, hostile-failures, command, held, fields, auth-onboard, signup-existing, google-return, social-signup, ai-consent, app-scrub, apple-signin (its look part read), room-mic, native-reminders, privacy-data, tester-collect, testers-sql, apple-sql, keys.
Not read: the 61 look-*.mjs cameras (counted, and searched for old hooks only: 11 use `.tap`, 7 `.tap-tonal`, 4 `.home-start`, 8 the room's door, 5 the glass bar) and docs/look.

