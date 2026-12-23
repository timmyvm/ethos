# Surfaces: everything that is a container

Audit of `/home/user/ethos` at commit `d678a49`, 23 Dec 2026. Read only. While this was being written the repository moved to `3b7dcef` (the feel prototype: ten new files in `components/press/`, `components/demos/` and `app/workbench/feel/`). That commit changes no existing file: 874 tracked source files were compared byte for byte with the audited copy and none differs, so every line number below holds at `3b7dcef` too. The prototype is not part of the counts; section 25 says what it covers.

## 0. How it was made, and what was not read

- `app/globals.css` (9,586 lines) was read start to finish, then parsed with postcss: 3,704 declarations, 445 classes.
- Every `.tsx` under `app/` and `components/` was parsed with the TypeScript compiler: 5,758 JSX elements, class strings resolved through their constants. A call site that builds a class from a value the parser cannot follow would be missed; I found none for the surface classes below (the only dynamic ones are `tone-${tone}`).
- Every surface, tab and flow component named below was opened and read. Not read in full: `app/rep/page.tsx` (5,250 lines: the render paths, not the recording logic), `components/ui/Overlay.tsx` (the props and the markup, not the drag physics), `components/WordSheet.tsx`, `components/CommandSheet.tsx`, `components/AuthForm.tsx`, `components/premium/Stair.tsx`, `components/tester/*`, `app/active/page.tsx` and the settings pages (their boxes come from the parse, not from reading the prose).
- Not read: `docs/`, `design/`, `DECISIONS.md` (grepped only), `marketing/`, `prototype/`, the drawings under `components/icons/` and `components/room/art/` (searched for gradients and filters only), the four workbench stylesheets.
- Drawn values were measured in Chromium against the running server, 25 states in each theme (section 21).
- The cost to the unit tests was measured, not guessed: the source was copied to the scratchpad, one surface flattened at a time, and the tests run (section 20).
- The browser gates in `scripts/check-*.mjs` were read for what they hold about surfaces. None was run.

## 1. What to know first

1. **Depth has three tokens but the look does not hang on them.** `--shadow-1/2/3` set to `none` would flatten 11 of the 29 soft shadows. The other 18 are typed out by hand (the tab bar, Today's card, Start, the toast's rim, the room, the switch, the segmented thumb, the Paw).
2. **74 `box-shadow` declarations: 29 cast a soft shadow, 26 are an inset 1px ring used as a border, 6 are knock-out rings, 5 are `none`, 3 are rules, 2 are dashes, 2 are pure lips, 1 is a highlight.** Borders are drawn three ways today: `border`, `inset box-shadow`, and a scaled `::before` line.
3. **38 gradients: 32 painted, 6 used as masks** (each mask also has a `-webkit-` twin, so a search finds 44). 25 of the 32 are decoration; 4 are the press veil (a flat tint), 2 are flat drawings, 1 is the skeleton's sweep.
4. **6 live backdrop blurs**, and the file already contains the flat version of each: "reduced transparency" (5315-5346) and "lite graphics" (5348-5402) turn all of them solid. Every iPhone that draws at 2x (the SE, 8, XR and 11; `lib/graphics.ts:49-52`) already gets it.
5. **In light a card is white on white** (`--color-raised` = `--color-ground` = `#ffffff`). Its 9% edge is 1.19:1, so without its shadow it nearly disappears. `--color-edge` is already the right weight for a flat 2px border: `#e0dfdf` on white, 1.33:1 (Duolingo's `#e5e5e5` is 1.26:1). In dark the card is a step of fill (1.31:1), so the two themes tell a card apart in different ways.
6. **58 live `.card` call sites in 30 files; 10 of them are themselves the tap.** They look the same as the 48 that only hold things.
7. **The lip already exists, in seven places, drawn three ways.** A thicker bottom border: the introduction's answer rows, its crafting rows, the tester's code cells, the felt check (all `border-2 border-b-4`) and the key cap (1px with a 2px foot). A painted band: the price Stair. A hard shadow: the Paw coin. Only the answer rows and the Stair move when pressed, and the crafting rows, code cells and key cap wear a lip without being pressable. The introduction's Next, on the same screens, is a flat pill.
8. **There is no Sheet component.** 15 sheet panels are written out by hand in 5 materials, with the grabber hand-drawn 8 times. Toasts have 4 renderers. A failure is told in 6 shapes, plus whole screens (section 6).
9. **Chromium draws corners an iPhone does not.** The `corner-shape` block (8036-8111) enlarges radii to 21.6 / 27 / 37.8 under a superellipse in Chromium only. The phone draws 16 / 20 / 28 round. Today's photographs are not what the phone shows.
10. **The whole app sits under a layer of noise**: `body::after` at 3.5% (light) and 2% (dark), z-index 60, over every sheet. The "white" ground measures 251 to 255, the dark one 17 to 21. A flat look starts by deleting it.

## 2. The container families

| Family | Where | CSS lines | Pressable itself? | Today | Suggested |
|---|---|---|---|---|---|
| `.card` | 58 call sites, section 3 | 907-933, 1053-1055, 1225-1234, 8066-8082 | 10 of 58 | raised fill, 1px `card-edge`, radius 16, `--shadow-1`, dark sheen | Two recipes: a flat holder (2px edge, no shadow, no sheen) and a pressable one (same, plus the lip) |
| `.elev-1` | `app/auth/callback/page.tsx:378`, `app/boss/page.tsx:409`, `app/calibrate/page.tsx:456`, `app/upload/page.tsx:252`, `app/upload/page.tsx:253`, `components/ComparisonCard.tsx:280` | 1027-1029, 1062-1064, 1225-1227 | 1 (`app/boss/page.tsx:409`, the picked topic chip) | `--shadow-1` | Delete with the scale |
| `.elev-2` | `app/(marketing)/about/page.tsx:110`, `app/(marketing)/privacy/page.tsx:159`, `app/auth/forgot/page.tsx:89`, `app/auth/reset/page.tsx:171`, `app/calibrate/page.tsx:348`, `app/settings/account/email/page.tsx:70`, `app/settings/account/password/page.tsx:79`, `components/AuthForm.tsx:479`, `components/say/SayCard.tsx:59`, `components/settings/SaveProgress.tsx:12`, `components/ui/HeroStage.tsx:126` | 1030-1032, 1059-1061, 1225-1227 | 0 | the screen's one lifted thing; also forced on `.home-hero` by its own shadow | Delete with the scale |
| `.elev-3` | `app/rep/page.tsx:3371`, `app/say/test/page.tsx:561`, `app/you/page.tsx:1370`, `components/AiConsentGate.tsx:179`, `components/CommandSheet.tsx:105`, `components/SupportSheet.tsx:32`, `components/WordSheet.tsx:244`, `components/picture/PictureChoices.tsx:108`, `components/premium/ManageSheet.tsx:300`, `components/premium/PremiumHave.tsx:30`, `components/rep/ReminderAsk.tsx:457`, `components/rep/WholeRecording.tsx:91`, `components/say/SwapSheet.tsx:62` | 1033-1035, 1056-1058, 1225-1227 | 2 (Record, `app/rep/page.tsx:3371`, `app/say/test/page.tsx:561`) | 11 sheets and the 2 Record buttons | Delete; Record becomes a lipped circle |
| `.card-stage` | `components/ComparisonCard.tsx:280` (with `.since-stage elev-1 rounded-sheet`) | 1090-1102 | 0 | near-black panel in light, the surface step with an edge in dark | Decide: the only black panel in the app. Flat, or join the coloured cards |
| `.card-premium` | `components/Paywall.tsx:657`, `components/premium/AppSheetV2.tsx:860`, `components/premium/Moments.tsx:149` | 947-956, 6320-6339 | 0 (holds the sheet) | `#3c2043` plum, `--shadow-3`, 1px edge in dark; `.paywall-glow` adds a radial light on the app's sheet | Flat plum. Keep the class names: App Store goldens hold v1's markup |
| Stage: `.intro-stage` + `.practice-stage` + `.hero-stage` (HeroStage) | `app/boss/page.tsx:273`, `app/boss/page.tsx:466`, `app/games/page.tsx:307`, `components/lessons/LessonCard.tsx:246`, `components/log/LogStage.tsx:77`, `components/ui/Skeleton.tsx:70` | 2738-2781, 3526-3535, 3689-3698, 3708-3710, 3714-3716, 3722-3729, 3772-3775, 8066-8089 | 0 (its tap stands under it) | sky, light from above, floor band, radius 20, `elev-2` | One flat colour, no floor, no shadow |
| `.intro-stage` by itself | `app/tester/page.tsx:433` (mint), `app/welcome/page.tsx:832` (sky) | 2738-2781, 8086-8089 | 0 | as above, no shadow | Flat |
| `.home-hero` | `components/home/HomeHero.tsx:189` | 6547-6729, 6769-6771, 6832-6834, 6856-6880, 6894-6921, 6941-6943, 6999-7002, 7016-7019, 8066-8082, 8094-8104 | 0 (holds Start, spin, difficulty, Another topic) | five trait families, a two-stop gradient plus a glow, a 44px coloured shadow, radius 28 | One flat family colour. The card is the holder; Start inside it takes the lip |
| `.family-fill` | `app/welcome/page.tsx:1542`, `components/rep/TopicCard.tsx:377` | 3324-3343, 6608-6720, 8066-8082, 8094-8104 | 0 | shares `.home-hero::before` | Same flat colour, so the move from Today to the recorder stays seamless |
| `.topic-card` + `.scoring-panel` | `app/hostile/page.tsx:1277`, `components/rep/TakePanel.tsx:103`, `components/tester/FeltCheck.tsx:99` | 3089-3095, 3165-3167, 3199-3205, 3365-3367 | 0 | amber gradient, amber hairline, `--shadow-1`, radius 20 | Flat amber wash with a 2px edge |
| `.tip-tile` | `components/rep/TipStrip.tsx:75` | 3144-3153, 3172-3174 | yes, every one (a button that opens its sentence) | raised, 1px edge, `--shadow-1`, amber when open | Lip; open = pressed down |
| `.tip-detail` | `components/rep/TipStrip.tsx:106` | 3175-3178 | 0 | amber wash, radius 16, no edge | Flat |
| `.inset-group` | `app/settings/data/page.tsx:541`, `app/settings/page.tsx:126`, `components/ModPicker.tsx:72`, `components/picture/PictureChoices.tsx:125`, `components/premium/ManageSheet.tsx:281`, `components/premium/ManageSheet.tsx:379`, `components/premium/ManageSheet.tsx:418`, `components/premium/ManageSheet.tsx:443`, `components/premium/ManageSheet.tsx:456`, `components/premium/ManageSheet.tsx:467`, `components/premium/ManageSheet.tsx:470`, `components/settings/Rows.tsx:45`; `Section` (36 groups across Settings) renders `components/settings/Rows.tsx:45` | 5491-5495, 5525-5561, 8066-8082 | the rows inside are | grey `surface` fill, no edge, no shadow, radius 16 | Joins the card: white, 2px edge, hairline rows. Rows press by fill, not by lip |
| `.proof-token` | `components/RepResult.tsx:2046` | 4252-4308, 4369-4378, 4397-4407, 8066-8082, 8094-8104 | partly: `.proof-door` (a button) and a moment chip side by side | pale sage, inset 1px sage ring, scales 0.98 when the door is pressed | Earned object: flat sage with a 2px edge; the door gets the lip or stays flat with a pressed fill |
| `.best-plaque` | `components/rep/BestPlaque.tsx:24` | 3935-4051, 4095-4126, 8066-8082 | 0 | sage-200, dark-only ring | Flat |
| Earned `Moment` card | `components/Moment.tsx:27` | the `.card` rules + utilities | 0 | `.card` recoloured `border-sage-300 bg-sage-100 dark:bg-none` | A tone of the flat card, not a patch |
| `SpeechBubble` | 20 places, section 8 | the `.card` rules; `components/SpeechBubble.tsx:59-85` | 0 | `.card` plus a 14px rotated square for a tail, its colour mixed by hand to match the dark sheen | 2px edge on bubble and tail; the dark tail mixes go |
| Tab bar: `.nav-dock` / `.nav-glass` / `.nav-well` | `components/Nav.tsx:378`, `:384`, `:402` | 1260-1262, 4875-5049, 5330-5335, 5342-5345, 5368-5372, 5383-5386, 5443-5456 | its five links are | a floating capsule 64 tall, 350 wide at most, 24px blur, 4 to 5 shadow layers, a sliding lit well | Full-width flat bar, 2px top edge, the tab you are on a flat tile |
| Header bar: `.screen-bar` | `components/ui/ScreenHeader.tsx:183` (41 screens) | 674-678, 5087-5133, 5159-5165, 5321-5329, 5359-5367, 5436-5442, 6501-6503, 6531-6533 | its back is | clear at rest; scrolled, 74% ground, 20px blur, a 14px fade; opaque over Today's card | Opaque ground, 2px rule once scrolled |
| `FooterShelf` | 15 places, section 7 | `components/ui/FooterShelf.tsx:34` | 0 (holds the tap) | sticky, ground fill, `border-t border-hairline` where asked | 2px rule; room for a 4px lip under the tap is already there (16px) |
| `.toast` | `components/AiConsentKept.tsx:41`, `components/AuthNote.tsx:41`, `components/OutboxRetry.tsx:126`, `components/ui/Toast.tsx:95` | 674-678, 7780-7909 | its one action is | ink capsule, `--shadow-3`, rim in the other theme's edge | Flat |
| `.room-*` | `components/room/Room.tsx` (hold 492, bubble 333, turn 1045, done 1058, sheet 1082) | 8248-8250, 8255-8721 | hold and Done are | frosted glass on a blurred picture | Goes with the new onboarding, or goes solid |
| Sheets | 15 panels, section 5 | 1556-1622, 2312-2326, 5336-5340, 5373-5377 | 0 | raised or ground fill, `elev-3`, radius 20 at the top | One Sheet component, flat |
| Answer row (introduction) | `app/welcome/page.tsx:1433`, `:1072` (crafting rows, not pressable) | utilities only | yes | **`border-2 border-b-4`, sinks 2px and loses 2px of lip on press** | This is the grammar to generalise |
| Upload's drop zone | `app/upload/page.tsx:198` | utilities only | yes (a label) | `border-2 border-dashed` on surface, radius 16 | Dashed 2px edge stays; add the lip or a pressed fill |
| Note box | `app/calibrate/page.tsx:316`, `app/calibrate/page.tsx:359`, `app/calibrate/page.tsx:450`, `app/hostile/page.tsx:1369`, `app/upload/page.tsx:222`, `components/AuthForm.tsx:812`, `components/AuthForm.tsx:838` | utilities only | 0 | 1px `edge` on surface, radius 12, rust or stone words | One Notice component |
| Grey panel | `app/tester/page.tsx:517`, `components/AuthForm.tsx:433` | utilities only | 0 | surface fill, no edge | Flat card |
| Trait panels | `app/practice/[trait]/page.tsx:300` (`bg-(--tone-stage)`), `:617` (surface with edge, or sage with edge) | utilities only | 0 | three different panels on one flow | Flat card with a tone |
| Full-bleed trait stage | `app/lessons/[id]/page.tsx:156`, `components/LessonScreen.tsx:895`, `app/say/page.tsx:166` (`.say-stage`), and rounded at `app/say/test/page.tsx:420` | `--tone-stage` at 3488, 3491, 3498, 3501, 3504, 3507, 3510; `.say-stage` 4636-4638 | 0 | flat already: one tone to the top edge with an arc of ground at its foot | Already flat; keep |

### The exact CSS of the shared recipes

```css
/* app/globals.css:898-935 */
  .card {
    background-color: var(--color-raised);
    border: 1px solid var(--color-card-edge);
    border-radius: var(--radius-card);
    box-shadow: var(--shadow-1);
  }
  :root[data-theme="dark"] .card {
    background-image: linear-gradient(
      180deg,
      color-mix(in srgb, var(--color-raised), #fff 3%) 0,
      var(--color-raised) 88px
    );
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) .card {
      background-image: linear-gradient(
        180deg,
        color-mix(in srgb, var(--color-raised), #fff 3%) 0,
        var(--color-raised) 88px
      );
    }
  }
}
```

```css
/* app/globals.css:937-956 */
.card-premium {
  background: #3c2043;
  border: 1px solid transparent;
  box-shadow: var(--shadow-3);
  --tap-tint: #ece2ee;
  --tap-tint-ink: #3c2043;
}
:root[data-theme="dark"] .card-premium {
  border-color: #6a3f6f;
}
```

```css
/* app/globals.css:1000-1064 */
:root {
  --shadow-1: 0 1px 2px rgba(0, 0, 0, 0.06);
  --shadow-2: 0 2px 4px rgba(0, 0, 0, 0.06), 0 14px 32px rgba(0, 0, 0, 0.12);
  --shadow-3: 0 4px 8px rgba(0, 0, 0, 0.08), 0 24px 48px rgba(0, 0, 0, 0.16);
}
:root[data-theme="dark"] {
  --shadow-1: 0 1px 2px rgba(0, 0, 0, 0.35), 0 6px 16px rgba(0, 0, 0, 0.3);
  --shadow-2: 0 2px 6px rgba(0, 0, 0, 0.4), 0 14px 32px rgba(0, 0, 0, 0.45);
  --shadow-3: 0 4px 10px rgba(0, 0, 0, 0.45), 0 24px 48px rgba(0, 0, 0, 0.55);
}
.elev-0 {
  box-shadow: none;
}
.elev-1 {
  box-shadow: var(--shadow-1);
}
.elev-2 {
  box-shadow: var(--shadow-2);
}
.elev-3 {
  box-shadow: var(--shadow-3);
}
.press.card:active {
  box-shadow: none;
}
.press.elev-3:active {
  box-shadow: var(--shadow-2);
}
.press.elev-2:active {
  box-shadow: var(--shadow-1);
}
.press.elev-1:active {
  box-shadow: none;
}
```

```css
/* app/globals.css:1083-1102 */
.card-stage {
  background: var(--color-stage);
  border: 1px solid transparent;
}
:root[data-theme="dark"] .card-stage {
  background: var(--color-surface);
  border-color: var(--color-card-edge);
}
```

```css
/* app/globals.css:1104-1123 */
body::after {
  content: "";
  position: fixed;
  inset: 0;
  z-index: 60;
  pointer-events: none;
  opacity: 0.035;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)'/%3E%3C/svg%3E");
}
:root[data-theme="dark"] body::after {
  opacity: 0.02;
}
```

```css
/* app/globals.css:1212-1280 */
:root {
  --press-veil: rgba(32, 30, 29, 0.05);
}
:root[data-theme="dark"] {
  --press-veil: rgba(242, 242, 242, 0.06);
}
.press:active {
  transform: scale(0.97);
  background-image: linear-gradient(var(--press-veil), var(--press-veil));
}
.press:is(.elev-1, .elev-2, .elev-3, .rounded-card, .rounded-sheet, .card):active {
  transform: scale(0.985);
}
:root[data-theme="dark"] .press.card:not(.bg-none):active {
  background-image:
    linear-gradient(var(--press-veil), var(--press-veil)),
    linear-gradient(180deg, color-mix(in srgb, var(--color-raised), #fff 3%) 0, var(--color-raised) 88px);
}
.press {
  transition:
    transform var(--spring-snappy-duration) var(--spring-snappy),
    box-shadow var(--spring-snappy-duration) var(--spring-snappy),
    color var(--tw-duration, var(--duration-fast)) var(--tw-ease, var(--ease-out)),
    background-color var(--tw-duration, var(--duration-fast)) var(--tw-ease, var(--ease-out)),
    border-color var(--tw-duration, var(--duration-fast)) var(--tw-ease, var(--ease-out));
}
:is(.press, .press-row, .group-row, .nav-tab, .segmented-option, .switch) {
  -webkit-tap-highlight-color: transparent;
}
.press:active {
  transition-duration: 60ms;
  transition-timing-function: var(--ease-out);
}
:root[data-motion="reduce"] .press,
:root[data-motion="reduce"] .press:active {
  transform: none;
}
:root[data-motion="reduce"] .press {
  transition-property: background-color, border-color, box-shadow;
  transition-duration: 0s;
}
```

## 3. Every `.card` call site

58 live, 6 more in files nobody renders (section 19). `elev-2` on 10.

| Where | Tag | Is the tap | What | Class string |
|---|---|---|---|---|
| `app/(marketing)/about/page.tsx:110` | section | no | the claim and its numbers | `card elev-2 mt-12 p-5` |
| `app/(marketing)/privacy/page.tsx:159` | div | no | the short version | `card elev-2 mt-7 p-5` |
| `app/active/page.tsx:137` | section | no | today's totals | `card mt-5 p-4` |
| `app/active/page.tsx:170` | ul | no | testers | `card mt-3 px-4` |
| `app/active/page.tsx:202` | div | no | group of rows | `card mt-3 px-4` |
| `app/active/page.tsx:255` | div | no | group of rows | `card mt-3 px-4` |
| `app/active/page.tsx:321` | div | no | group of rows | `card mt-3 px-4` |
| `app/active/page.tsx:374` | div | no | reminder clock | `card mt-3 px-4` |
| `app/active/page.tsx:560` | div | no | skeleton | `card mt-5 h-[254px] p-4` |
| `app/active/page.tsx:567` | div | no | skeleton | `card mt-3 flex h-[66px] items-center justify-between px-4` |
| `app/active/page.tsx:574` | div | no | skeleton | `card mt-3 px-4` |
| `app/auth/forgot/page.tsx:89` | form | no | form | `card elev-2 mt-6 p-5` |
| `app/auth/reset/page.tsx:171` | form | no | form | `card elev-2 mt-6 p-5` |
| `app/boss/page.tsx:353` | div | no | the Pick a topic row (one `.press-row` inside) | `card mt-3 px-4` |
| `app/boss/page.tsx:495` | div | no | the reading's points | `card arrive mt-5 p-4` |
| `app/calibrate/page.tsx:257` | div | no | how to stand | `card mt-7 p-4` |
| `app/calibrate/page.tsx:348` | div | no | save the result | `card elev-2 mt-3 p-4` |
| `app/games/page.tsx:491` | div | no | the other Premium games and Unlock | `card mt-3 px-4 pb-4` |
| `app/games/page.tsx:597` | Link | **yes** | **a game tile, a link** | `press game-card card flex min-h-[124px] flex-col p-3 text-left col-span-2` |
| `app/games/page.tsx:601` | button | **yes** | **a game tile, a button** | `press game-card card flex min-h-[124px] flex-col p-3 text-left col-span-2` |
| `app/games/page.tsx:672` | Link | **yes** | **Upload, the wide tile** | `press game-card card col-span-2 flex min-h-14 items-center gap-3 px-3 py-2` |
| `app/hostile/page.tsx:817` | section | no | the claim (radius 20) | `card relative rounded-sheet p-5` |
| `app/hostile/page.tsx:1089` | section | no | the claim, under the question (radius 20) | `card relative rounded-sheet px-5 py-4` |
| `app/hostile/page.tsx:1115` | div | no | the verdict's three rows | `card mt-2 px-4 py-1` |
| `app/hostile/page.tsx:1159` | div | no | your take, measured | `card mt-7 p-4` |
| `app/practice/[trait]/page.tsx:449` | Link | **yes** | **Next trait, a link** | `card press flex items-center gap-3 p-4` |
| `app/settings/account/email/page.tsx:70` | form | no | form | `card elev-2 mt-5 p-5` |
| `app/settings/account/password/page.tsx:79` | form | no | form | `card elev-2 mt-5 p-5` |
| `app/settings/data/page.tsx:554` | div | no | confirm deleting the account | `card scroll-mb-[var(--nav-clear)] scroll-mt-16 p-4` |
| `app/shop/page.tsx:245` | p | no | what you just bought | `arrive card mt-7 p-4 font-display text-row` |
| `app/shop/page.tsx:267` | div | no | skeleton | `card p-4` |
| `app/shop/page.tsx:306` | div | no | one item and its Buy | `card p-4` |
| `app/you/page.tsx:636` | section | no | who you are: picture, level, XP, three numbers | `card mt-3 p-5` |
| `app/you/page.tsx:805` | section | no | save your progress | `card mt-3 p-5` |
| `app/you/page.tsx:830` | div | no | the road's skeleton | `card mt-7 p-4 text-left` |
| `app/you/page.tsx:1292` | Link | **yes** | **the road, a link** | `card press mt-7 flex min-h-11 items-center gap-3 p-4 text-left` |
| `app/you/page.tsx:1306` | Link | **yes** | **the road, a link** | `card press mt-7 flex min-h-11 items-center gap-3 p-4 text-left` |
| `components/AccuracyCard.tsx:47` | div | no | boss accuracy | `card p-4` |
| `components/AudioScrubber.tsx:116` | div | no | Hear it back | `card p-4` |
| `components/AuthForm.tsx:479` | div | no | sign in and sign up | `card elev-2 mt-3 mt-6 p-5` |
| `components/DimensionList.tsx:247` | div | no | Your scores, nine rows that open | `card px-4 py-1` |
| `components/Moment.tsx:27` | div | no | a record broken (sage) | `card p-4 border-sage-300 bg-sage-100 dark:bg-none` |
| `components/PauseBar.tsx:92` | div | no | the pause map (About only) | `card px-4 pb-3.5 pt-4` |
| `components/PermissionHelp.tsx:47` | div | no | the mic is blocked | `card w-full p-4` |
| `components/PresenceCard.tsx:42` | button | **yes** | **Presence, locked: opens the paywall** | `press card flex w-full flex-col p-4 text-left` |
| `components/PresenceCard.tsx:102` | button | **yes** | **Delivery, locked: opens the paywall** | `press card mt-7 block w-full p-4 text-left` |
| `components/PresenceCard.tsx:146` | div | no | three delivery numbers | `card mt-3 grid grid-cols-3 divide-x divide-hairline` |
| `components/PresenceCard.tsx:195` | div | no | playback | `card mt-7 p-4` |
| `components/SpeechBubble.tsx:59` | div | no | Demos's bubble (20 places) | `relative px-4 py-3.5 font-body font-normal rounded-card border border-cream/16 bg-[#4f3655] text-cream card text-ink text-lead leading-[26px] text-det` |
| `components/TermsBilling.tsx:263` | div | no | the price table | `card mt-4 px-4 pb-1 pt-2` |
| `components/premium/PlanCard.tsx:137` | button | **yes** | **your plan, a button** | `card press block w-full overflow-hidden p-4 text-left` |
| `components/premium/PlanCard.tsx:194` | button | **yes** | **your plan in the app, a button** | `card press block w-full overflow-hidden p-4 text-left` |
| `components/premium/PlanCard.tsx:227` | div | no | skeleton | `card overflow-hidden p-4` |
| `components/premium/PlanCard.tsx:246` | div | no | skeleton | `card overflow-hidden p-4` |
| `components/rep/RoundCard.tsx:188` | section | no | a game's round | `card w-full p-4 text-left` |
| `components/say/SayCard.tsx:59` | section | no | Say it better, with a See all row in its foot | `card elev-2 relative mt-5 overflow-hidden p-5` |
| `components/settings/SaveProgress.tsx:12` | section | no | guest: save your progress | `card elev-2 mt-5 p-5` |
| `components/ui/ErrorState.tsx:36` | div | no | a read that failed (5 screens) | `card p-4` |

## 4. Containers that are pressed

The ones that should gain the lip (or, for full-width rows, a pressed fill). All of them scale down today: `.press` 0.97, cards 0.985; `.press-row` lights at 8% ink and does not move.

| Where | What | How it is drawn |
|---|---|---|
| `app/games/page.tsx:597` | a game tile, a link | `.card.press` |
| `app/games/page.tsx:601` | a game tile, a button | `.card.press` |
| `app/games/page.tsx:672` | Upload, the wide tile | `.card.press` |
| `app/practice/[trait]/page.tsx:449` | Next trait, a link | `.card.press` |
| `app/you/page.tsx:1292` | the road, a link | `.card.press` |
| `app/you/page.tsx:1306` | the road, a link | `.card.press` |
| `components/PresenceCard.tsx:42` | Presence, locked: opens the paywall | `.card.press` |
| `components/PresenceCard.tsx:102` | Delivery, locked: opens the paywall | `.card.press` |
| `components/premium/PlanCard.tsx:137` | your plan, a button | `.card.press` |
| `components/premium/PlanCard.tsx:194` | your plan in the app, a button | `.card.press` |
| `components/rep/TipStrip.tsx:75` | a tip tile; opens its sentence | `.tip-tile.press` |
| `app/upload/page.tsx:198` | the drop zone | dashed label, `.press` |
| `app/welcome/page.tsx:1433` | an answer | `border-2 border-b-4`, **already lipped** |
| `components/tester/FeltCheck.tsx:36` | Rough / Okay / Strong | `border-2 border-b-4`, lip drawn but does not move on press |
| `components/premium/AppSheetV2.tsx:1147` | a plan on the app's paywall | `.plan-row.press`, 1px edge, picked = 2px ring and a drop |
| `components/rep/ReminderAsk.tsx:472` | the reminder's time | bordered label, `.press` |
| `app/you/page.tsx:1122` | the Premium door | surface fill, no edge, `.press` |
| `app/boss/page.tsx:409` | a topic chip | pill; picked = `elev-1` |
| `components/premium/Stair.tsx:505` | a price step (a slider) | edge and lip, **already presses 2px in** |
| `components/ui/Segmented.tsx:73` | the thumb | soft shadow, slides |
| `components/RepResult.tsx:2047` | the proof token's door | veils and scales the whole token |
| `components/home/ModeRows.tsx:81`, `:105` | Today's game rows | no box; a tone wash 6px outside the row while pressed |

Full-width rows (`.press-row`, 35 elements): `app/boss/page.tsx:354`, `app/history/page.tsx:369`, `app/rep/[id]/page.tsx:345`, `app/rep/[id]/page.tsx:388`, `app/rep/page.tsx:4935`, `app/rep/page.tsx:5019`, `app/say/page.tsx:297`, `app/say/page.tsx:330`, `app/settings/account/page.tsx:270`, `app/settings/data/page.tsx:542`, `app/settings/help/page.tsx:78`, `app/settings/notifications/page.tsx:220`, `app/settings/notifications/page.tsx:439`, `app/settings/notifications/page.tsx:489`, `app/settings/page.tsx:127`, `app/settings/plan/page.tsx:281`, `app/you/page.tsx:978`, `app/you/page.tsx:1037`, `components/ModPicker.tsx:78`, `components/WordSheet.tsx:416`, `components/lessons/LessonCard.tsx:194`, `components/log/LogRow.tsx:113`, `components/log/LogRow.tsx:120`, `components/picture/PictureChoices.tsx:36`, `components/premium/AppSheetV2.tsx:968`, `components/premium/ManageSheet.tsx:282`, `components/premium/ManageSheet.tsx:524`, `components/premium/PlanCard.tsx:335`, `components/say/SayCard.tsx:111`, `components/settings/AnswerPicker.tsx:64`, `components/settings/Rows.tsx:39`, `components/settings/Rows.tsx:69`, `components/settings/Rows.tsx:150`, `components/settings/Rows.tsx:154`, `components/settings/Rows.tsx:187`.

`.press` is on 218 live elements in all.

## 5. Sheets, popups and toasts

| Panel | Sheet | Material | Padding |
|---|---|---|---|
| `app/you/page.tsx:1370` | a trait | raised | px-6 pt-2 |
| `components/AiConsentGate.tsx:179` | AI consent | raised | px-6 pt-2 |
| `components/CommandSheet.tsx:105` | command menu (keyboard only) | raised | inside |
| `components/Paywall.tsx:657` | web paywall and the app's v1 | plum | inside |
| `components/SupportSheet.tsx:32` | support line | raised | px-6 pt-2 |
| `components/WordSheet.tsx:244` | a word | raised | px-6 pt-3 |
| `components/picture/PictureChoices.tsx:108` | your picture | raised | px-5 pt-2 |
| `components/premium/AppSheetV2.tsx:860` | the app's paywall | plum | inside |
| `components/premium/ManageSheet.tsx:300` | manage plan | raised + dark gradient | px-6 pt-2 |
| `components/premium/Moments.tsx:149` | price drop | plum | px-6 pt-2 |
| `components/premium/PremiumHave.tsx:30` | what Premium gives you | raised | px-6 pt-2 |
| `components/rep/ReminderAsk.tsx:457` | reminder | raised | px-6 pt-2 |
| `components/rep/WholeRecording.tsx:91` | every number | ground, surface in dark | inside |
| `components/room/Room.tsx:1082` | the room's ending (not an Overlay) | ground | inside |
| `components/say/SwapSheet.tsx:62` | one swap | raised | px-6 pt-2 |

The grabber (`h-1 w-10 rounded-full`) is drawn 8 times: `components/AiConsentGate.tsx:183`, `components/CommandSheet.tsx:106`, `components/Paywall.tsx:664`, `components/WordSheet.tsx:248`, `components/premium/AppSheetV2.tsx:865`, `components/rep/ReminderAsk.tsx:461`, `components/rep/WholeRecording.tsx:101`, `components/ui/SheetHead.tsx:40`. Seven sheets close with `SheetHead` (`components/ui/SheetHead.tsx`); the others write their own head. `Overlay` has a second variant, `full`, that no caller uses (`components/ui/Overlay.tsx:234`).

Toasts: `components/ui/Toast.tsx:95` (Undo), `components/AiConsentKept.tsx:41`, `components/OutboxRetry.tsx:126`, `components/AuthNote.tsx:41`. The middle two restate the padding inline.

Full screens over the app: `components/GoogleTakenSwitch.tsx:76` (z 200), `components/ShakePact.tsx:209` (z 80, its orange oval is a radial gradient at :220), `components/Splash.tsx:29` (z 100). `components/StreakMoment.tsx:291` replaces the page.

```css
/* app/globals.css:1591-1622 */
.sheet-scrim::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  background: color-mix(in srgb, var(--color-stage) 42%, transparent);
  -webkit-backdrop-filter: blur(2px) saturate(110%);
  backdrop-filter: blur(2px) saturate(110%);
  animation: fade-in var(--duration-max) var(--ease-out) backwards;
}
.sheet-scrim[data-closing="true"]::before {
  animation: fade-out 260ms var(--ease-out) forwards;
}
.sheet-panel {
  animation: sheet-in var(--spring-sheet-in-duration) var(--spring-sheet-in) backwards;
}
.sheet-panel[data-closing="true"] {
  animation: none;
}
.sheet-panel[data-held] {
  animation: none;
}
:root[data-motion="reduce"] .sheet-panel[data-closing="true"] {
  animation: fade-out var(--duration-base) var(--ease-out) forwards;
}
```

## 6. How a failure looks

| Shape | Where |
|---|---|
| A card with a button (`ErrorState`) | `app/active/page.tsx:104`, `app/rep/[id]/page.tsx:162`, `app/say/page.tsx:196`, `app/shop/page.tsx:252`, `components/log/GamesLog.tsx:68` |
| One line of text with Try again (`ErrorLine`, 23) | `app/games/page.tsx:431`, `app/history/page.tsx:213`, `app/lessons/[id]/page.tsx:323`, `app/lessons/page.tsx:145`, `app/page.tsx:722`, `app/practice/[trait]/page.tsx:156`, `app/say/page.tsx:260`, `app/settings/data/page.tsx:467`, `app/settings/data/page.tsx:491`, `app/settings/data/page.tsx:496`, `app/settings/help/page.tsx:67`, `app/settings/notifications/page.tsx:202`, `app/settings/notifications/page.tsx:408`, `app/settings/plan/page.tsx:155`, `app/settings/profile/page.tsx:84`, `app/settings/profile/page.tsx:86`, `app/you/page.tsx:604`, `app/you/page.tsx:755`, `app/you/page.tsx:796`, `app/you/page.tsx:1091`, `components/say/SayCard.tsx:70`, `components/settings/AnswerPicker.tsx:86`, `components/tester/MatchCheck.tsx:206` |
| A bordered grey box, rust words (`components/AuthForm.tsx:812` is the same box as a status, in stone) | `app/calibrate/page.tsx:316`, `app/calibrate/page.tsx:359`, `app/calibrate/page.tsx:450`, `app/hostile/page.tsx:1369`, `app/upload/page.tsx:222`, `components/AuthForm.tsx:812`, `components/AuthForm.tsx:838` |
| Bare rust text | `app/auth/callback/page.tsx:357`, `app/settings/account/page.tsx:225`, `app/settings/data/page.tsx:511`, `app/settings/data/page.tsx:596`, `app/tester/page.tsx:181`, `app/tester/page.tsx:231`, `app/tester/page.tsx:520`, `app/welcome/page.tsx:871`, `components/premium/ManageSheet.tsx:477` |
| On plum: peach text, or a `bg-cream/10` box | peach text `components/Paywall.tsx:817` (only when the store line is an alert), `:904`, `:956`; the box `components/premium/AppSheetV2.tsx:738`. The same box also carries waits and good news: `components/Paywall.tsx:766`, `:777`, `:924`, `:946`, `components/premium/AppSheetV2.tsx:650`, `:658`, `:668`, `:690`, `:707`, so on plum a failure looks like everything else |
| A whole screen | `app/error.tsx`, `app/not-found.tsx`, `native/www/index.html` (the app offline), the recorder's `TakeAtRest` and Hostile's failure panel (amber) |

## 7. Bars and the shelf

### Tab bar

```css
/* app/globals.css:4869-4968 */
.nav-dock {
  padding-bottom: max(14px, env(safe-area-inset-bottom));
  pointer-events: none;
}
.nav-dock::before {
  content: "";
  position: fixed;
  inset-inline: 0;
  bottom: 0;
  height: 96px;
  background: linear-gradient(
    to bottom,
    transparent,
    color-mix(in srgb, var(--color-ground) 70%, transparent)
  );
  pointer-events: none;
}
.nav-glass {
  --nav-pad: 6px;
  pointer-events: auto;
  margin-inline: auto;
  max-width: 350px;
  border-radius: 999px;
  padding: var(--nav-pad);
  background: linear-gradient(
    to bottom,
    color-mix(in srgb, var(--color-raised) 66%, transparent),
    color-mix(in srgb, var(--color-raised) 52%, transparent)
  );
  -webkit-backdrop-filter: blur(24px) saturate(190%);
  backdrop-filter: blur(24px) saturate(190%);
  box-shadow:
    inset 0 0 0 0.5px color-mix(in srgb, var(--color-ink) 12%, transparent),
    inset 0 1.5px 0 rgb(255 255 255 / 0.28),
    inset 0 -1px 0 rgb(0 0 0 / 0.06),
    0 16px 36px -12px rgb(0 0 0 / 0.45),
    0 3px 10px rgb(0 0 0 / 0.14);
}
:root:not([data-theme="dark"]) .nav-glass {
  background: linear-gradient(
    to bottom,
    rgb(255 255 255 / 0.78),
    rgb(255 255 255 / 0.64)
  );
  box-shadow:
    inset 0 0 0 0.5px rgb(0 0 0 / 0.08),
    inset 0 1px 0 rgb(255 255 255 / 0.9),
    0 16px 36px -14px rgb(0 0 0 / 0.22),
    0 2px 8px rgb(0 0 0 / 0.06);
}
.nav-well {
  position: absolute;
  top: var(--nav-pad);
  bottom: var(--nav-pad);
  left: var(--nav-pad);
  width: calc((100% - 2 * var(--nav-pad)) / 5);
  border-radius: 999px;
  background: linear-gradient(
    to bottom,
    color-mix(in srgb, var(--color-ink) 14%, transparent),
    color-mix(in srgb, var(--color-ink) 9%, transparent)
  );
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.12),
    inset 0 0 0 0.5px color-mix(in srgb, var(--color-ink) 8%, transparent);
  transition: transform var(--spring-base-duration) var(--spring-base);
}
:root:not([data-theme="dark"]) .nav-well {
  background: rgb(255 255 255 / 0.95);
  box-shadow:
    0 2px 8px -2px rgb(0 0 0 / 0.14),
    inset 0 0 0 0.5px rgb(0 0 0 / 0.06);
}
.nav-tab {
  transition: color var(--duration-fast) var(--ease-out);
```

`--nav-h` (64) and `--nav-clear` (`app/globals.css:1186-1189`) are read by every tab screen's bottom padding, Today's card height (6576-6582), Today's foot (7209-7236, with `--rows-end: 734px` and `730px` typed in), the toast (7784) and `lib/home.test.ts:304`. The well is moved by script in two places: `components/Nav.tsx` (tap, drag) and `components/TabSwipe.tsx:498` (finds `.nav-well` by class and reads its width). The bar is hidden on 16 routes and everything under them (`components/Nav.tsx:99-131`, `BARE`) and under `/lessons/` and `/say/` (`:133`, `DETAIL`); a stored recording keeps it (`:170`).

### Header bar

```css
/* app/globals.css:5087-5133 */
.screen-bar {
  --bar-h: 44px;
  position: sticky;
  top: 0;
  z-index: 30;
  margin: -1.75rem -1.25rem 0;
  height: calc(var(--bar-h) + env(safe-area-inset-top));
  padding: env(safe-area-inset-top) 0.5rem 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, auto) minmax(0, 1fr);
  align-items: center;
  gap: 8px;
}
.screen-bar::before {
  content: "";
  position: absolute;
  inset: 0 0 -14px;
  z-index: -1;
  background: color-mix(in srgb, var(--color-ground) 74%, transparent);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
  backdrop-filter: blur(20px) saturate(180%);
  -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 14px), transparent);
  mask-image: linear-gradient(to bottom, #000 calc(100% - 14px), transparent);
  opacity: 0;
  transition:
    opacity 180ms var(--ease-out),
    background-color 180ms var(--ease-out);
  pointer-events: none;
}
.screen-bar[data-edge]::before {
  opacity: 1;
}
.screen-bar[data-solid]::before {
  background: var(--color-ground);
}
```

### Shelf

| Where | Hairline |
|---|---|
| `app/boss/page.tsx:440` | no |
| `app/calibrate/page.tsx:313` | no |
| `app/hostile/page.tsx:880` | no |
| `app/hostile/page.tsx:1307` | no |
| `app/lessons/[id]/page.tsx:306` | no |
| `app/rep/page.tsx:3166` | no |
| `app/rep/page.tsx:4948` | yes |
| `app/say/test/page.tsx:350` | no |
| `app/say/test/page.tsx:381` | no |
| `app/say/test/page.tsx:533` | no |
| `app/tester/page.tsx:179` | yes |
| `app/tester/page.tsx:447` | no |
| `components/LessonScreen.tsx:744` | only over answers |
| `components/LessonScreen.tsx:941` | no |
| `components/StreakMoment.tsx:445` | no |

`components/rep/WholeRecording.tsx:111`, `components/Paywall.tsx:743` and `components/premium/AppSheetV2.tsx:893` each write their own shelf.

## 8. Stages, bubbles, and what stands behind Demos

HeroStage: `app/boss/page.tsx:273`, `app/boss/page.tsx:466`, `app/games/page.tsx:307`, `components/lessons/LessonCard.tsx:246`, `components/log/LogStage.tsx:77`, `components/ui/Skeleton.tsx:70`. About shows the Log's stage through `LogStage`. Props nobody passes: `corner`, `artBleed`, `artFluid`, `minHeight` (`components/ui/HeroStage.tsx:33-79`).

```css
/* app/globals.css:2732-2764 */
.intro-stage {
  position: relative;
  isolation: isolate;
  border-radius: 20px;
  background:
    radial-gradient(120% 70% at 50% 0%, rgba(255, 255, 255, 0.28), transparent 60%),
    var(--tone);
  overflow: hidden;
}
:root[data-theme="dark"] .intro-stage {
  background:
    radial-gradient(120% 70% at 50% 0%, rgba(255, 255, 255, 0.07), transparent 60%),
    var(--tone);
}
.intro-stage::after {
  content: "";
  position: absolute;
  inset: auto 0 0 0;
  height: 22%;
  background: linear-gradient(to bottom, transparent, rgba(0, 0, 0, 0.06));
  z-index: -1;
  pointer-events: none;
}
:root[data-theme="dark"] .intro-stage::after {
  background: linear-gradient(to bottom, transparent, rgba(0, 0, 0, 0.18));
}
```

```css
/* app/globals.css:2783-2838 */
.demos-halo {
  position: absolute;
  left: 50%;
  bottom: 4%;
  width: 92%;
  aspect-ratio: 1;
  transform: translateX(-50%);
  border-radius: 9999px;
  background: radial-gradient(circle, var(--tone-disc) 0%, var(--tone-disc) 58%, transparent 71%);
  z-index: 0;
}
.demos-halo[data-solid] {
  background: var(--tone);
}
:root[data-theme="dark"] .tone-sun > .demos-halo[data-solid] {
  background: var(--pop-sun-wash);
  box-shadow: inset 0 0 0 2px var(--pop-sun);
}
.demos-ground {
  position: absolute;
  left: 50%;
  bottom: -1.5%;
  width: 58%;
  height: 9%;
  transform: translateX(-50%);
  z-index: 0;
  pointer-events: none;
}
.demos-ground > span {
  display: block;
  height: 100%;
  width: 100%;
  border-radius: 50%;
  background: radial-gradient(closest-side, rgba(0, 0, 0, 0.3), rgba(0, 0, 0, 0.12) 60%, transparent);
}
:root[data-theme="dark"] .demos-ground > span {
  background: radial-gradient(closest-side, rgba(0, 0, 0, 0.6), rgba(0, 0, 0, 0.25) 60%, transparent);
}
```

SpeechBubble, 20 render sites: `app/hostile/page.tsx:1141`, `app/say/test/page.tsx:311`, `app/tester/page.tsx:434`, `components/LessonScreen.tsx:1081`, `components/LessonScreen.tsx:1096`, `components/LessonScreen.tsx:1223`, `components/LessonScreen.tsx:1236`, `components/LessonScreen.tsx:1250`, `components/RepResult.tsx:754`, `components/RepResult.tsx:1266`, `components/RepResult.tsx:2124`, `components/RepResult.tsx:2141`, `components/premium/AppSheetV2.tsx:614`, `components/premium/Moments.tsx:71`, `components/premium/Moments.tsx:164`, `components/rep/CutInPill.tsx:54`, `components/rep/DemosHears.tsx:179`, `components/room/Room.tsx:1005`, `components/room/Room.tsx:1096`, `components/room/Room.tsx:1109`. Plum material at `components/premium/AppSheetV2.tsx:614` and `components/premium/Moments.tsx:164`.

| Demos | Halo | Contact shadow |
|---|---|---|
| `app/boss/page.tsx:288` | {{ tone: "sky", kind: "stage" }} | yes |
| `app/boss/page.tsx:485` | {{ tone: "sky", kind: "stage" }} | yes |
| `app/games/page.tsx:336` | {{ tone: "sky", kind: "stage" }} | yes |
| `app/say/page.tsx:175` | none | yes |
| `app/say/test/page.tsx:316` | none | yes |
| `app/welcome/page.tsx:580` | {{ tone: QUESTION_TONES[step.id], kind: "coin" }} | no |
| `app/welcome/page.tsx:702` | {{ tone: "sun", kind: "coin" }} | no |
| `app/welcome/page.tsx:770` | {{ tone: "sky", kind: "coin" }} | no |
| `app/welcome/page.tsx:835` | {{ tone: "sky", kind: "stage" }} | yes |
| `app/welcome/page.tsx:1090` | {{ tone: "mint", kind: "coin" }} | no |
| `components/RepResult.tsx:1167` | none | yes |
| `components/RepResult.tsx:1178` | none | yes |
| `components/RepResult.tsx:1821` | none | yes |
| `components/RepResult.tsx:1823` | none | yes |
| `components/log/LogStage.tsx:90` | {{ tone: "sky", kind: "stage" }} | yes |
| `components/rep/ReminderAsk.tsx:463` | {{ tone: "sky", kind: "coin" }} | no |
| `components/room/Room.tsx:997` | {{ tone: "sky", kind: "coin" }} | no |
| `components/room/Room.tsx:1089` | {{ tone: "sky", kind: "coin" }} | no |

Also: `.rep-ground` under him at `app/hostile/page.tsx:800`, `app/hostile/page.tsx:1078`, `components/rep/TakePanel.tsx:128`; `.topic-demos` (a drop-shadow filter) at `app/hostile/page.tsx:799`, `app/hostile/page.tsx:1077`; `.scoring-spot` at `components/rep/TakePanel.tsx:127`; a hand-placed `.demos-ground` at `app/lesson/[unit]/page.tsx:140`, `components/DemosArt.tsx:221`.

## 9. Small surfaces: chips, coins, wells, tiles

| What | Where | CSS | Pressable | Today |
|---|---|---|---|---|
| Streak chip, header | `components/ui/HeaderCount.tsx:61` | 3858-3875, 3895-3913 | no | sage-100 pill 36 tall; ring only in dark; grey when unlit |
| Trait chip on a stage | `components/home/HomeHero.tsx:377`, `components/ui/HeroStage.tsx:199` | 3740-3751, 6877-6880 | no | white veil pill 22 tall |
| Trait chip | `components/TraitChip.tsx`; rendered at `app/lessons/[id]/page.tsx:185`, `app/rep/[id]/page.tsx:321` | 3466-3468, 5291-5293 | no | solid tone |
| Tester chip | `components/tester/TesterChip.tsx:13` | 7460-7474 | no | mint pill |
| Premium mark | `components/PremiumMark.tsx:49`, 14 places | `.label-micro` | no | 1px plum edge, plum-50 |
| Sky freeze chip | `components/StreakMoment.tsx:433` | inline style | no | sky wash |
| Moment chip | `components/rep/MomentChip.tsx:45`, `components/say/useMoments.tsx:165` | 4192-4237 | yes | 1px edge pill, 0.97 on press |
| Play on a take | `components/rep/TakePanel.tsx:200` | 9578-9582 | yes | translucent pill, inset amber ring |
| Filler and word chips | `components/AudioScrubber.tsx:249`, `:268`, `components/WordSheet.tsx:297` | utilities | yes | 1px edge, surface |
| Grey labels | `app/rep/page.tsx:3002`, `:3014`, `components/rep/LevelControl.tsx:48`, `app/rep/[id]/page.tsx:323`, `components/RepResult.tsx:835`, `:1346`, `components/AccuracyCard.tsx:82` | utilities | no | pills that look like buttons but are not |
| Picture coin | `components/picture/PictureCoin.tsx:68`; used at `app/settings/page.tsx:132`, `components/home/AvatarCoin.tsx:20`, `components/picture/PictureChoices.tsx:46`, `components/shop/ItemArt.tsx:35`, `components/you/Avatar.tsx:47` | 4780-4827 | the coin's link or button is | inset ring |
| Camera badge | `components/you/Avatar.tsx:48` | 4850-4866 | part of the coin's button | ring, hairline, small drop |
| Lesson tile | `app/rep/[id]/page.tsx:349`, `components/lessons/LessonCard.tsx:82` | 3798-3801 | no | trait wash |
| Upload glyph tile | `app/upload/page.tsx:208` | 3624-3644, 3659-3667 | part of the label | sheen, inset ring |
| Practice number square | `app/lessons/[id]/page.tsx:250` | utilities | no | 32px, radius 8 |
| Plan step number | `app/welcome/page.tsx:1504` | 3018-3032 | no | 28px disc, inset ring |
| Glass circles on Today's card | `components/home/HomeHero.tsx:292`, `components/home/HomeHero.tsx:304`, `components/home/HomeHero.tsx:396` | 5387-5391, 6978-7002 | yes | 16% white, 8px blur |
| Week and test days | `components/StreakMoment.tsx:406`, `components/tester/TestTile.tsx:203` | 8901-8929, 7489-7507, 7516-7528, 8094-8104 | no | flat already |
| Segmented control | `components/ui/Segmented.tsx:65`; used at `app/settings/appearance/page.tsx:40`, `components/ModeToggle.tsx:42`, `components/log/LogSwitch.tsx:79`, `components/rep/LevelControl.tsx:38`, `components/tester/MatchCheck.tsx:158` | 1260-1262, 5618-5698, 8066-8082, 8090-8093 | yes | trough and a floating thumb |
| Switch | `components/settings/Rows.tsx:80` | 1260-1262, 5574-5615, 5683-5685 | yes | iOS switch, knob shadow |
| Key cap | `components/CommandMenu.tsx:83`, `components/CommandSheet.tsx:135`, `components/CommandSheet.tsx:166` | 7991-8009 | no | 1px edge with a 2px foot: a small lip that is not pressable |
| Skeleton | `components/ui/Skeleton.tsx:35`; 87 elements | 2379-2392, 2417-2420, 3727-3729, 6873-6875 | no | sand with a moving sweep |

## 10. Hairlines and dividers

`--color-hairline` (8% ink, 1.17:1 on white): 41 live elements in 24 files.

| Where | Tag | Drawn as |
|---|---|---|
| `app/(marketing)/about/page.tsx:203` | footer | `border-t border-hairline` |
| `app/(marketing)/privacy/page.tsx:471` | footer | `border-t border-hairline` |
| `app/(marketing)/terms/page.tsx:137` | footer | `border-t border-hairline` |
| `app/active/page.tsx:207` | div | `border-b border-hairline last:border-b-0` |
| `app/active/page.tsx:260` | div | `border-b border-hairline last:border-b-0` |
| `app/active/page.tsx:323` | div | `border-b border-hairline last:border-b-0` |
| `app/active/page.tsx:380` | p | `border-b border-hairline last:border-b-0` |
| `app/active/page.tsx:386` | div | `border-b border-hairline last:border-b-0` |
| `app/active/page.tsx:503` | li | `border-b border-hairline last:border-b-0` |
| `app/active/page.tsx:576` | div | `border-b border-hairline last:border-b-0` |
| `app/boss/page.tsx:504` | p | `border-t border-hairline` |
| `app/calibrate/page.tsx:288` | div | `ring-2 ring-hairline` |
| `app/calibrate/page.tsx:405` | tr | `border-t border-hairline` |
| `app/games/page.tsx:494` | li | `border-t border-hairline first:border-t-0` |
| `app/history/page.tsx:369` | button | `border-t border-hairline` |
| `app/hostile/page.tsx:1430` | div | `border-b border-hairline last:border-b-0` |
| `app/rep/[id]/page.tsx:406` | SkeletonRegion | `border-t border-hairline` |
| `app/rep/[id]/page.tsx:415` | div | `border-t border-hairline` |
| `app/rep/[id]/page.tsx:447` | MatchCheck | `border-t border-hairline` |
| `app/rep/[id]/page.tsx:458` | TesterPaused | `border-t border-hairline` |
| `app/rep/page.tsx:3222` | div | `ring-2 ring-hairline ring-4 ring-stone-400` |
| `app/rep/page.tsx:4935` | button | `border-t border-hairline` |
| `app/tester/page.tsx:330` | dl | `divide-y divide-hairline border-y border-hairline` |
| `components/AccuracyCard.tsx:79` | ul | `border-t border-hairline` |
| `components/AccuracyCard.tsx:103` | div | `border-t border-hairline` |
| `components/DimensionList.tsx:326` | details | `border-b border-hairline last-of-type:border-b-0` |
| `components/LessonScreen.tsx:1272` | div | `border-y border-hairline` |
| `components/PresenceCard.tsx:120` | span | `border-t border-hairline` |
| `components/PresenceCard.tsx:146` | div | `divide-x divide-hairline` |
| `components/RepResult.tsx:1272` | p | `border-t border-hairline` |
| `components/TermsBilling.tsx:281` | tr | `border-t border-hairline` |
| `components/WordSheet.tsx:352` | li | `border-b border-hairline last:border-b-0` |
| `components/WordSheet.tsx:381` | li | `border-b border-hairline last:border-b-0` |
| `components/log/GamesLog.tsx:131` | p | `border-t border-hairline` |
| `components/log/LogRow.tsx:113` | button | `border-t border-hairline` |
| `components/log/LogRow.tsx:120` | Link | `border-t border-hairline` |
| `components/log/LogRow.tsx:130` | div | `border-t border-hairline` |
| `components/rep/WholeRecording.tsx:95` | div | `border-b border-hairline border-transparent` |
| `components/rep/WholeRecording.tsx:111` | div | `border-t border-hairline` |
| `components/say/SayCard.tsx:111` | Link | `border-t border-hairline` |
| `components/ui/FooterShelf.tsx:34` | div | `border-t border-hairline` |

Drawn in CSS instead: between grouped rows, a 1px `::before` scaled to 0.5 (`app/globals.css:5513-5541`); `.command-field` (7936); the since ledger's rules (9307, 9331, cream at 10%); the header bar's rule in the solid modes (5328, 5366, 5441); `.closing-note-mark` (4142, `edge`).

`--color-edge` (14%, 1.33:1) as a line, not a control's border: `app/welcome/page.tsx:1497` (the plan's rail), `components/AuthForm.tsx:526`, `:528` ("or"), `components/TermsBilling.tsx:301` (the total's row).

On plum (`border-cream/15`): `components/Paywall.tsx:697`, `:743`, `components/premium/AppSheetV2.tsx:893`, `:953`, `:967`, `:1136`.

So there are four divider weights (0.5px, 1px at 8%, 1px at 14%, cream at 10 to 16%) where the flat look wants one 2px line.

## 11. Radii and the corner block

Utilities in live JSX: `rounded-tap` 126, `rounded-control` 56, `rounded-full` 47, `rounded-t-sheet` 15, `rounded-card` 13, `rounded-sheet` 9, `rounded-[4px]` 4, `rounded-[50%_50%_0_0/100%_100%_0_0]` 3, `rounded-[8px]` 2, `rounded-[2px]` 2, `rounded-[var(--radius-tile)]` 1, `rounded-[6px]` 1.

Tokens: control 12, card 16, sheet 20, tap 999 (`app/globals.css:228-236`), hero 28, tile 22 (6494-6495). Written out in the stylesheet as well: `9999px` x25, `999px` x19, `1px` x3, `20px` x3, `50%` x3, `2px` x3, `8px` x3, `6px` x2, `3px` x2, `12px` x1, `10px` x1, `14px` x1, `4px` x1, `22px` x1, `1.5px` x1.

Hard-coded in script, so they will not follow a token: `components/rep/TopicCard.tsx:315`, `:317` (28, the flight from Today's card), `components/NewPassword.tsx:139` (12, the outline that draws itself), `app/globals.css:8670` (20, the room's cover).

```css
/* app/globals.css:8036-8111 */
@supports (corner-shape: superellipse(1.5)) {
  :root {
    --corner: superellipse(1.5);
    --corner-k: 1.35;
    --radius-control: calc(12px * var(--corner-k));
    --radius-card: calc(16px * var(--corner-k));
    --radius-sheet: calc(20px * var(--corner-k));
    --radius-hero: calc(28px * var(--corner-k));
    --radius-tile: calc(22px * var(--corner-k));
  }
  .card,
  .best-plaque,
  .inset-group,
  .segmented,
  .practice-stage,
  .family-fill,
  .home-hero,
  .home-mode,
  .command-row,
  .command-esc,
  .proof-token,
  .rounded-control,
  .rounded-card,
  .rounded-sheet,
  .rounded-t-sheet {
    corner-shape: var(--corner);
  }
  .intro-stage {
    border-radius: var(--radius-sheet);
    corner-shape: var(--corner);
  }
  .segmented-thumb {
    border-radius: calc(var(--radius-control) - 2px);
    corner-shape: var(--corner);
  }
  .family-fill::before,
  .home-hero::before,
  .home-mode::before,
  .test-day-fill,
  .test-day[data-today]::after,
  .tap-tick,
  .proof-door,
  .proof-token::before,
  .turn-fill {
    corner-shape: inherit;
  }
  .rounded-tap,
  .rounded-full,
  .rounded-none {
    corner-shape: round;
  }
}
```

`corner-shape` draws in Chromium only. It wins nothing on an iPhone, and it makes every photograph and every browser check see different corners from the phone.

## 12. Dark-only surfaces

| What | Where | Note |
|---|---|---|
| The card's sheen | 919-935, again at 1230-1234 while pressed | 3% white over the top 88px |
| The sheen matched by hand | `components/SpeechBubble.tsx:77`, `:82` (tails at 3% and 2%), `components/premium/ManageSheet.tsx:300` (the panel's gradient) | go with the sheen |
| `dark:bg-none` | `components/Moment.tsx:29` | only there to switch the sheen off |
| A group lifted off a raised sheet | `components/premium/ManageSheet.tsx:77` (raised + 5.5% white), `app/globals.css:4846-4848` (`.picture-sheet-group`, ink 7%) | two answers to one problem |
| A pill lifted off a raised card | 5066-5077 (`.pill-on-raised`, raised + 6% white), `app/games/page.tsx:522` | a third answer |
| Edges that exist only in dark | 3874 (streak chip), 3967 (best plaque), 2808 (sun coin), 953-956 (plum sheet) | light has nothing there, so the two themes are different objects |
| `.card-stage` on the surface step | 1099-1102, 8971-8973 |  |
| Dark sun swapped for mint on a stage | 2776-2781 | no stage is sun any more: dead |
| Media-query copies for a page with no script | 926-935, 3830-3834, 4276-4281, 4739-4745, 5073-5077 | the dark tokens themselves have no such copy, so these paint dark parts on a light page |

## 13. Every `box-shadow` in `app/globals.css`

| Line | Selector | Value | Kind | For | Suggested |
|---|---|---|---|---|---|
| 789 | `.tap-tonal` | `inset 0 1px 0 rgb(255 255 255 / 0.9), 0 10px 22px -10px rgb(0 0 0 / 0.5)` | highlight + soft | the tonal tap's top highlight and float | goes; the lip replaces it |
| 911 | `.card` | `var(--shadow-1)` | soft | the card's contact shadow (one 2px layer in light, two in dark) | goes; the 2px edge replaces it |
| 950 | `.card-premium` | `var(--shadow-3)` | soft | the plum sheet's float | goes; the scrim already separates it |
| 1025 | `.elev-0` | `none` | none | level 0, dead class | delete |
| 1028 | `.elev-1` | `var(--shadow-1)` | soft | level 1 utility | goes with the scale |
| 1031 | `.elev-2` | `var(--shadow-2)` | soft | level 2 utility, 'the one lifted thing' | goes with the scale |
| 1034 | `.elev-3` | `var(--shadow-3)` | soft | level 3 utility, sheets and Record | goes with the scale; Record gets the lip |
| 1054 | `.press.card:active` | `none` | none | a pressed card drops to the paper | replaced by the lip collapsing |
| 1057 | `.press.elev-3:active` | `var(--shadow-2)` | soft | a pressed level 3 drops to 2 | replaced by the lip collapsing |
| 1060 | `.press.elev-2:active` | `var(--shadow-1)` | soft | a pressed level 2 drops to 1 | replaced by the lip collapsing |
| 1063 | `.press.elev-1:active` | `none` | none | a pressed level 1 drops to 0 | replaced by the lip collapsing |
| 1690 | `.turn-notch` | `0 0 0 1.5px var(--color-ground)` | outer ring | knocks the notch out of the fill in the ground's colour | stays (a drawing, not depth) |
| 1833 | `.notch-dot` | `0 0 0 2px var(--color-ground)` | outer ring | knocks the sage dot out of the fill | stays (a drawing) |
| 1923 | `@keyframes segment-flash 40%` | `0 0 0 2px color-mix(in srgb, var(--color-sage-lit) 45%, transparent)` | outer ring | a one-shot sage ring as a lesson's last segment fills | stays (a celebration) or becomes a fill flash |
| 2808 | `:root[data-theme="dark"] .tone-sun > .demos-halo[data-solid]` | `inset 0 0 0 2px var(--pop-sun)` | inset ring | dark only: gold rim on the sun coin | stays if the coin stays |
| 3027 | `.plan-step-mark` | `inset 0 0 0 1px var(--color-hairline)` | inset ring | 1px edge drawn inside the numbered disc | becomes the 2px edge |
| 3091 | `.topic-card` | `inset 0 0 0 1px var(--rec-topic-edge), var(--shadow-1)` | inset ring + soft | amber hairline plus the card's shadow | edge becomes 2px; shadow goes |
| 3147 | `.tip-tile` | `var(--shadow-1)` | soft | the tip tile's shadow | goes; the tile is pressable, so it gets the lip |
| 3259 | `.scoring-dot` | `inset 0 0 0 1.5px currentColor` | inset ring | an unreached stage drawn as a ring | stays (shape, not depth) |
| 3263 | `.scoring-step[data-state="now"] .scoring-dot` | `none` | none | the stage under way is a filled dot | stays |
| 3366 | `.topic-card.topic-card-lift` | `inset 0 0 0 1px var(--rec-topic-edge), var(--shadow-2)` | inset ring + soft | dead class | delete |
| 3636 | `.game-tile` | `inset 0 0 0 1px rgba(0, 0, 0, 0.04)` | inset ring | 4% inner edge on the upload tile | goes with the tile's sheen |
| 3643 | `:root[data-theme="dark"] .game-tile` | `inset 0 0 0 1px rgba(255, 255, 255, 0.06)` | inset ring | dark twin of 3636 | goes |
| 3874 | `:root[data-theme="dark"] .today-earned` | `inset 0 0 0 1px var(--color-card-edge)` | inset ring | dark only: the header chip's hairline | becomes the 2px edge or a flat fill |
| 3967 | `:root[data-theme="dark"] .best-plaque` | `inset 0 0 0 1px var(--color-card-edge)` | inset ring | dark only: the best plaque's hairline | becomes the 2px edge in both themes |
| 3979 | `.best-plaque-mark, .best-moment-mark` | `inset 0 0 0 1px color-mix(in oklab, var(--earned-rim) 30%, transparent)` | inset ring | gold rim on the cup's well | stays or goes with the well |
| 4270 | `.proof-token::before` | `inset 0 0 0 1px var(--color-sage-200)` | inset ring | the proof token's sage hairline | becomes the 2px edge |
| 4274 | `:root[data-theme="dark"] .proof-token::before` | `inset 0 0 0 1px color-mix(in srgb, var(--color-sage-600) 34%, transparent)` | inset ring | its dark twin | becomes the 2px edge |
| 4279 | `@media (prefers-color-scheme: dark) :root:not([data-theme="light"]) .proof-token::before` | `inset 0 0 0 1px color-mix(in srgb, var(--color-sage-600) 34%, transparent)` | inset ring | its no-script OS-dark twin | goes (tokens carry it) |
| 4399 | `@media screen and (prefers-contrast: more) .proof-token::before, :root[data-theme="dark"] .proof-token::before` | `inset 0 0 0 1px var(--color-sage-600)` | inset ring | its Increase Contrast twin | stays as a rule on the edge token |
| 4504 | `.log-dot` | `0 0 0 2.5px var(--tone), 0 0 0 9px color-mix(in srgb, currentColor 16%, transparent)` | outer ring | knocks the dot out of the line and adds a 9px halo | knock-out stays; the halo is a soft ring to weigh |
| 4796 | `.picture-coin` | `inset 0 0 0 1px rgb(0 0 0 / 0.06)` | inset ring | 6% inner edge on a picture | stays (keeps a white photo's edge) |
| 4800 | `:root[data-theme="dark"] .picture-coin` | `inset 0 0 0 1px rgb(255 255 255 / 0.1)` | inset ring | dark twin | stays |
| 4822 | `.picture-coin:is([data-picture="photo"], [data-picture="pose"])::after` | `inset 0 0 0 1px rgb(0 0 0 / 0.08)` | inset ring | the picture's hairline over the photo | stays |
| 4826 | `:root[data-theme="dark"] .picture-coin:is([data-picture="photo"], [data-picture="pose"])::after` | `inset 0 0 0 1px rgb(255 255 255 / 0.12)` | inset ring | dark twin | stays |
| 4862 | `.you-avatar-badge` | `0 0 0 2px var(--color-raised), inset 0 0 0 1px var(--color-card-edge), 0 1px 2px rgb(0 0 0 / 0.12)` | outer ring + inset ring + soft | knock-out ring, hairline and a small drop shadow on the camera badge | drop goes; ring becomes the 2px edge |
| 4918 | `.nav-glass` | `inset 0 0 0 0.5px color-mix(in srgb, var(--color-ink) 12%, transparent), inset 0 1.5px 0 rgb(255 255 255 / 0.28), inset 0 -1px 0 rgb(0 0 0 / 0.06), 0 16px 36px -12px rgb(0 0 0 / 0.45), 0 3px 10px rgb(0 0 0 / 0.14)` | inset ring + highlight + soft | the dark tab bar's rim light, inner shade and two drops | all go; one 2px top edge |
| 4933 | `:root:not([data-theme="dark"]) .nav-glass` | `inset 0 0 0 0.5px rgb(0 0 0 / 0.08), inset 0 1px 0 rgb(255 255 255 / 0.9), 0 16px 36px -14px rgb(0 0 0 / 0.22), 0 2px 8px rgb(0 0 0 / 0.06)` | inset ring + highlight + soft | the light tab bar's rim and two drops | all go; one 2px top edge |
| 4954 | `.nav-well` | `inset 0 1px 0 rgb(255 255 255 / 0.12), inset 0 0 0 0.5px color-mix(in srgb, var(--color-ink) 8%, transparent)` | highlight + inset ring | the dark well's highlight and rim | goes; the selected tab becomes a flat tile |
| 4961 | `:root:not([data-theme="dark"]) .nav-well` | `0 2px 8px -2px rgb(0 0 0 / 0.14), inset 0 0 0 0.5px rgb(0 0 0 / 0.06)` | soft + inset ring | the light well's drop and rim | goes; the selected tab becomes a flat tile |
| 5328 | `@media (prefers-reduced-transparency: reduce) .screen-bar::before` | `0 1px 0 var(--color-hairline, rgb(0 0 0 / 0.08))` | rule | reduced transparency: a solid bar needs a rule | becomes the bar's normal rule |
| 5366 | `:root[data-graphics="lite"] .screen-bar::before` | `0 1px 0 var(--color-hairline, rgb(0 0 0 / 0.08))` | rule | lite graphics: the same rule | becomes the bar's normal rule |
| 5441 | `@media (prefers-contrast: more) .screen-bar[data-edge]::before` | `0 1px 0 var(--color-ink)` | rule | Increase Contrast: an ink rule | stays on the edge token |
| 5446 | `@media (prefers-contrast: more) .nav-glass, :root:not([data-theme="dark"]) .nav-glass` | `inset 0 0 0 1.5px var(--color-ink)` | inset ring | Increase Contrast: the capsule's ink edge | re-aim at the flat bar |
| 5451 | `@media (prefers-contrast: more) .nav-well, :root:not([data-theme="dark"]) .nav-well` | `inset 0 0 0 1px var(--color-ink)` | inset ring | Increase Contrast: the well's ink edge | re-aim at the selected tile |
| 5462 | `@media (prefers-contrast: more) .level-track, .ladder-dot:not([data-counted])` | `inset 0 0 0 1px var(--color-edge)` | inset ring | Increase Contrast: edges on level tracks and ladder dots | stays |
| 5595 | `.switch-knob` | `0 3px 8px rgb(0 0 0 / 0.15), 0 1px 1px rgb(0 0 0 / 0.16), 0 0 0 0.5px rgb(0 0 0 / 0.04)` | soft + outer ring | iOS's switch knob shadow | goes; the knob gets a 2px edge |
| 5638 | `.segmented-thumb` | `0 3px 8px rgb(0 0 0 / 0.12), 0 3px 1px rgb(0 0 0 / 0.04), 0 0 0 0.5px rgb(0 0 0 / 0.04)` | soft + outer ring | the raised thumb of a segmented control | goes; thumb gets the 2px edge and is pressable |
| 5649 | `:root[data-theme="dark"] .segmented-thumb` | `0 0 0 0.5px rgb(255 255 255 / 0.08)` | outer ring | dark thumb's half-pixel rim | goes into the edge |
| 6133 | `.stair[data-tone="plum"] .stair-token-body` | `0 2px 0 color-mix(in srgb, #f7f7f7, #3c2043 34%), 0 6px 14px rgb(0 0 0 / 0.3)` | lip + soft | the Paw's lip on plum, plus a drop | lip stays, drop goes |
| 6142 | `.stair[data-tone="neutral"] .stair-token-body` | `inset 0 0 0 1.5px var(--color-edge), 0 2px 0 var(--color-edge), 0 3px 8px rgb(0 0 0 / 0.14)` | inset ring + lip + soft | the Paw's edge and lip, plus a drop | lip stays, drop goes |
| 6149 | `:root[data-theme="dark"] .stair[data-tone="neutral"] .stair-token-body` | `inset 0 0 0 1px rgb(255 255 255 / 0.1), 0 2px 0 rgb(0 0 0 / 0.5), 0 4px 10px rgb(0 0 0 / 0.45)` | inset ring + lip + soft | the Paw in dark: rim, lip, drop | lip stays, drop goes |
| 6155 | `.stair[data-size="sm"] .stair-token-body` | `inset 0 0 0 1px var(--color-edge), 0 1.5px 0 var(--color-edge)` | inset ring + lip | the small Paw: edge and lip only | stays (already the new grammar) |
| 6160 | `.stair[data-size="sm"][data-tone="plum"] .stair-token-body` | `0 1.5px 0 color-mix(in srgb, #f7f7f7, #3c2043 34%)` | lip | the small Paw on plum: lip only | stays (already the new grammar) |
| 6336 | `.card-premium .plan-row-on` | `inset 0 0 0 1px var(--color-cream), 0 10px 24px -14px rgb(0 0 0 / 0.7)` | inset ring + soft | the picked plan's second pixel of cream plus a drop | ring becomes a 2px border, drop goes, lip added |
| 6622 | `.family-fill::before, .home-hero::before` | `inset 0 1px 0 rgb(255 255 255 / 0.28), inset 0 0 0 1px rgb(255 255 255 / 0.06), 0 28px 44px -22px var(--home-glow), 0 8px 18px -10px rgb(0 0 0 / 0.3)` | highlight + inset ring + soft | Today's card and the recorder's: rim light, inner ring, a 44px glow in the family's colour, a drop | all go |
| 6971 | `.home-start` | `inset 0 1px 0 rgb(255 255 255 / 0.9), 0 10px 22px -10px rgb(0 0 0 / 0.5)` | highlight + soft | Today's Start: rim light and a drop | goes; the lip replaces it |
| 6988 | `.home-glyph` | `inset 0 0 0 1px rgb(255 255 255 / 0.16)` | inset ring | the glass circles' edge on Today's card | becomes a solid fill with a lip |
| 7001 | `.home-hero[data-family="none"] .home-glyph` | `inset 0 0 0 1px var(--color-card-edge)` | inset ring | the same while the card has no colour | becomes the edge |
| 7500 | `.test-day[data-state="ahead"]` | `inset 0 0 0 1.5px var(--color-edge)` | inset ring | a day to come, drawn as an outline | stays (shape) |
| 7521 | `.test-day[data-today]::after` | `inset 0 0 0 2px var(--color-ink)` | inset ring | today's ring over any fill | stays (shape) |
| 7549 | `.active-day[data-mark="opened"]` | `inset 0 0 0 1.5px var(--color-stone-400)` | inset ring | opened without recording, an outline | stays (shape) |
| 7803 | `.toast` | `inset 0 0 0 1px var(--color-ink-edge), var(--shadow-3)` | inset ring + soft | the toast's rim and float | float goes; edge or nothing |
| 8423 | `.room-hold` | `inset 0 0 0 1px rgb(255 255 255 / 0.34), 0 0 0 0 rgb(255 255 255 / 0), 0 16px 32px -14px rgb(6 6 20 / 0.6)` | inset ring + outer ring + soft | the hold button's rim and drop on the picture | drop goes; lip |
| 8436 | `.room-hold[data-full]` | `inset 0 0 0 1px rgb(255 255 255 / 0.3), 0 0 0 7px rgb(255 255 255 / 0.16), 0 16px 32px -14px rgb(6 6 20 / 0.6)` | inset ring + outer ring + soft | full: a 7px soft ring and the drop | ring may stay as the charged state; drop goes |
| 8491 | `.room-turn` | `inset 0 0 0 1px rgb(255 255 255 / 0.12), 0 16px 32px -16px rgb(0 0 0 / 0.6)` | inset ring + soft | the frosted turn bar's rim and drop | goes solid |
| 8582 | `.room-bubble` | `0 14px 30px -14px rgb(8 8 24 / 0.6), 0 2px 6px rgb(8 8 24 / 0.16)` | soft | the interviewer's bubble: two drops on the picture | goes; flat white bubble, 2px edge |
| 8647 | `.room-sheet` | `0 -18px 40px -20px rgb(0 0 0 / 0.5)` | soft | the shadow the ending sheet throws up the picture | goes |
| 8677 | `.room-sheet[data-leaving]` | `none` | none | the same sheet leaving | delete with it |
| 9159 | `.since-dot` | `0 0 0 3px var(--since-ground), 0 0 0 10px color-mix(in srgb, currentColor 18%, transparent)` | outer ring | knock-out ring and a soft halo at the line's end | knock-out stays; weigh the halo |
| 9268 | `.since-worse::after` | `11px 0 0 currentColor, 22px 0 0 currentColor` | dash | three dashes drawn as shadows of one | stays (a drawing) |
| 9281 | `.since-ledger .since-worse::after` | `9px 0 0 currentColor` | dash | two dashes for the ledger | stays (a drawing) |
| 9571 | `@media (prefers-contrast: more) .allowance-dot:not([data-used])` | `inset 0 0 0 1px var(--color-edge)` | inset ring | Increase Contrast: free allowance dots get an edge | stays |
| 9580 | `.take-play` | `inset 0 0 0 1px var(--rec-topic-edge)` | inset ring | Play's hairline on the amber panel | becomes the secondary button's 2px edge and lip |

By the strongest layer: soft 29, inset ring 26, outer ring 6, none 5, rule 3, lip 2, dash 2, highlight 1.

## 14. Every gradient in `app/globals.css`

| Line | Selector | Property | Value | For | Suggested |
|---|---|---|---|---|---|
| 920 | `:root[data-theme="dark"] .card` | background-image | `linear-gradient( 180deg, color-mix(in srgb, var(--color-raised), #fff 3%) 0, var(--color-raised) 88px )` | the dark card's sheen: 3% white at the top over 88px | goes |
| 928 | `:root:not([data-theme="light"]) .card` | background-image | `linear-gradient( 180deg, color-mix(in srgb, var(--color-raised), #fff 3%) 0, var(--color-raised) 88px )` | the same for a page with no script on a dark OS | goes |
| 1221 | `.press:active` | background-image | `linear-gradient(var(--press-veil), var(--press-veil))` | the press veil, a flat tint drawn as a gradient so it stacks on any fill | goes; the lip collapsing is the press |
| 1231 | `:root[data-theme="dark"] .press.card:not(.bg-none):active` | background-image | `linear-gradient(var(--press-veil), var(--press-veil)), linear-gradient(180deg, color-mix(in srgb, var(--color-raised), #fff 3%) 0, var(--color-raised) 88px)` | veil over sheen on a pressed dark card | goes |
| 2381 | `.skeleton` | background-image | `linear-gradient( 90deg, transparent 0%, color-mix(in srgb, var(--color-raised) 70%, transparent) 50%, transparent 100% )` | the skeleton's sweep | stays or becomes a flat pulse |
| 2742 | `.intro-stage` | background | `radial-gradient(120% 70% at 50% 0%, rgba(255, 255, 255, 0.28), transparent 60%), var(--tone)` | the sky stage's light from above | goes |
| 2748 | `:root[data-theme="dark"] .intro-stage` | background | `radial-gradient(120% 70% at 50% 0%, rgba(255, 255, 255, 0.07), transparent 60%), var(--tone)` | its dark twin | goes |
| 2758 | `.intro-stage::after` | background | `linear-gradient(to bottom, transparent, rgba(0, 0, 0, 0.06))` | the stage's floor band, 6% black | goes |
| 2763 | `:root[data-theme="dark"] .intro-stage::after` | background | `linear-gradient(to bottom, transparent, rgba(0, 0, 0, 0.18))` | its dark twin, 18% black | goes |
| 2793 | `.demos-halo` | background | `radial-gradient(circle, var(--tone-disc) 0%, var(--tone-disc) 58%, transparent 71%)` | Demos's soft studio light on a stage | becomes a solid disc or goes |
| 2834 | `.demos-ground > span` | background | `radial-gradient(closest-side, rgba(0, 0, 0, 0.3), rgba(0, 0, 0, 0.12) 60%, transparent)` | his contact shadow | goes, or a solid ellipse |
| 2837 | `:root[data-theme="dark"] .demos-ground > span` | background | `radial-gradient(closest-side, rgba(0, 0, 0, 0.6), rgba(0, 0, 0, 0.25) 60%, transparent)` | its dark twin | goes, or a solid ellipse |
| 2986 | `.intro-progress > div` | background | `linear-gradient(90deg, var(--color-amber), var(--color-terracotta-500))` | the walk's bar, amber into terracotta | becomes one flat colour (its highlight at 3001-3010 is already a flat stripe) |
| 3090 | `.topic-card` | background | `linear-gradient(135deg, var(--rec-topic-from) 0%, var(--rec-topic-to) 100%)` | the recorded take's amber panel | becomes one flat amber wash |
| 3138 | `.rep-ground` | background | `radial-gradient(closest-side, rgba(90, 40, 10, 0.32), rgba(90, 40, 10, 0.1) 60%, transparent)` | the recorder's contact shadow, brown | goes |
| 3142 | `:root[data-theme="dark"] .rep-ground` | background | `radial-gradient(closest-side, rgba(0, 0, 0, 0.6), rgba(0, 0, 0, 0.25) 60%, transparent)` | its dark twin | goes |
| 3221 | `.scoring-spot` | background | `radial-gradient(closest-side, var(--rec-spot), transparent)` | a spot of light behind the listening Demos | goes |
| 3283 | `.wait-words-in` | -webkit-mask-image | `linear-gradient(to bottom, #000 calc(100% - 2.25em), transparent)` | mask, -webkit- twin of 3284 | stays with it |
| 3284 | `.wait-words-in` | mask-image | `linear-gradient(to bottom, #000 calc(100% - 2.25em), transparent)` | mask: the wait's words fade at their foot | stays (says there is more) |
| 3632 | `.game-tile` | background | `linear-gradient(to bottom, rgba(255, 255, 255, 0.35), rgba(255, 255, 255, 0) 60%), var(--tone)` | the upload tile's sheen | goes |
| 4230 | `.moment-chip:active > .moment-pill` | background-image | `linear-gradient(var(--press-veil), var(--press-veil))` | press veil on a moment chip | goes with the veil |
| 4286 | `.proof-token:has(> .proof-door:active)::before` | background-image | `linear-gradient(var(--press-veil), var(--press-veil))` | press veil on the proof token | goes with the veil |
| 4890 | `.nav-dock::before` | background | `linear-gradient( to bottom, transparent, color-mix(in srgb, var(--color-ground) 70%, transparent) )` | the scroll fade under the floating bar | goes with the capsule |
| 4911 | `.nav-glass` | background | `linear-gradient( to bottom, color-mix(in srgb, var(--color-raised) 66%, transparent), color-mix(in srgb, var(--color-raised) 52%, transparent) )` | the dark tab bar's glass | goes |
| 4928 | `:root:not([data-theme="dark"]) .nav-glass` | background | `linear-gradient( to bottom, rgb(255 255 255 / 0.78), rgb(255 255 255 / 0.64) )` | the light tab bar's glass | goes |
| 4949 | `.nav-well` | background | `linear-gradient( to bottom, color-mix(in srgb, var(--color-ink) 14%, transparent), color-mix(in srgb, var(--color-ink) 9%, transparent) )` | the dark well | goes |
| 5116 | `.screen-bar::before` | -webkit-mask-image | `linear-gradient(to bottom, #000 calc(100% - 14px), transparent)` | mask, -webkit- twin of 5117 | goes with it |
| 5117 | `.screen-bar::before` | mask-image | `linear-gradient(to bottom, #000 calc(100% - 14px), transparent)` | mask: the header bar's soft lower edge | goes; a 2px rule |
| 5857 | `.stair[data-bleed] .stair-col[data-floor]` | -webkit-mask-image | `linear-gradient(to right, #000 calc(100% - 24px), transparent)` | mask, -webkit- twin of 5858 | stays with it |
| 5858 | `.stair[data-bleed] .stair-col[data-floor]` | mask-image | `linear-gradient(to right, #000 calc(100% - 24px), transparent)` | mask: the price floor fades out ('forever') | stays, or a square cut |
| 5876 | `.stair-block` | background-image | `linear-gradient(var(--stair-lip-color), var(--stair-lip-color))` | the lit step's lip, a flat band painted as a gradient | stays (the new grammar) |
| 6246 | `.stair-block::after` | background | `linear-gradient( 105deg, transparent 22%, var(--stair-sheen-flank) 38%, var(--stair-sheen) 50%, var(--stair-sheen-flank) 62%, transparent 78% )` | a sheen across the step the Paw lands on, once | goes or stays as a one-shot celebration |
| 6294 | `.paywall-scroll[data-more]` | -webkit-mask-image | `linear-gradient(to bottom, #000 calc(100% - 32px), transparent)` | mask, -webkit- twin of 6295 | stays with it |
| 6295 | `.paywall-scroll[data-more]` | mask-image | `linear-gradient(to bottom, #000 calc(100% - 32px), transparent)` | mask: the paywall's body fades into its shelf | becomes a 2px rule on the shelf |
| 6300 | `.paywall-scroll[data-under]` | -webkit-mask-image | `linear-gradient(to bottom, transparent, #000 16px)` | mask, -webkit- twin of 6301 | stays with it |
| 6301 | `.paywall-scroll[data-under]` | mask-image | `linear-gradient(to bottom, transparent, #000 16px)` | mask: the body fades under the head | becomes a rule |
| 6304 | `.paywall-scroll[data-under][data-more]` | -webkit-mask-image | `linear-gradient(to bottom, transparent, #000 16px, #000 calc(100% - 32px), transparent)` | mask, -webkit- twin of 6305 | stays with it |
| 6305 | `.paywall-scroll[data-under][data-more]` | mask-image | `linear-gradient(to bottom, transparent, #000 16px, #000 calc(100% - 32px), transparent)` | mask: both edges | becomes rules |
| 6321 | `.card-premium.paywall-glow` | background | `radial-gradient(120% 42% at 50% 0%, rgb(138 74 149 / 0.5), rgb(138 74 149 / 0) 72%), #3c2043` | the app paywall's plum glow over its head | goes |
| 6619 | `.family-fill::before, .home-hero::before` | background | `radial-gradient(70% 50% at 0% 100%, var(--home-low) 0%, transparent 72%), linear-gradient(172deg, var(--home-a) 0%, var(--home-b) 76%)` | Today's card and the recorder's: the family falling to its foot plus a low glow | becomes the family's one flat colour |
| 6918 | `.home-hero[data-spin="link"]::before` | background | `radial-gradient(70% 50% at 0% 100%, var(--home-low) 0%, transparent 72%), linear-gradient(172deg, var(--home-a) 0%, var(--home-b) 64%)` | the same on a day not yet spoken, landing at 64% | goes |
| 7682 | `.tw-key[data-word-mark="repeat"]` | background | `radial-gradient(circle, var(--tone) 1.5px, transparent 1.6px) 0 50% / 4px 3px repeat-x` | the key for a repeated word: a row of dots | stays (a drawing) |
| 8285 | `.room-shade` | background | `linear-gradient(to top, rgb(10 10 28 / 0.62), rgb(10 10 28 / 0))` | a dark foot under the door's words | stays only if the picture stays behind them |
| 8450 | `.room-hold-shine` | background | `linear-gradient(100deg, rgb(255 255 255 / 0.74) 40%, #ffffff 50%, rgb(255 255 255 / 0.74) 60%) 100% 0 / 300% 100%` | a light passing over 'Hold to step in' | goes, or stays as the room's one flourish |

## 15. Every blur, filter and text shadow

| Line | Selector | Value | For | Suggested |
|---|---|---|---|---|
| 1600 | `.sheet-scrim::before` | `blur(2px) saturate(110%)` | the scrim: 42% dim plus a 2px blur | blur goes, dim stays |
| 3099 | `.topic-demos` | `drop-shadow(0 4px 6px rgba(0, 0, 0, 0.1))` | drop-shadow under Demos on Hostile (2 places) | goes |
| 4917 | `.nav-glass` | `blur(24px) saturate(190%)` | the tab bar, 24px | goes |
| 5115 | `.screen-bar::before` | `blur(20px) saturate(180%)` | the header bar, 20px | goes |
| 6990 | `.home-glyph` | `blur(8px)` | spin and difficulty on Today's card, 8px | goes |
| 8186 | `.icon-swap > [data-off]` | `blur(3px)` | 3px blur on the icon that is leaving a swap | a flat pop would match better |
| 8263 | `.room[data-stage="door"] .room-art` | `blur(9px) saturate(0.85) brightness(0.82)` | 9px blur on the room's picture behind the door | the picture's own; weigh with the onboarding |
| 8317 | `.room-wordmark` | `0 1px 2px rgb(0 0 0 / 0.35)` | the wordmark over the picture | goes if the picture goes |
| 8339 | `.room-link` | `0 1px 2px rgb(0 0 0 / 0.35)` | links over the picture | goes if the picture goes |
| 8416 | `.room-hold` | `blur(18px) saturate(1.4)` | the hold button, 18px | goes solid |
| 8490 | `.room-turn` | `blur(16px) saturate(1.3)` | the turn bar, 16px | goes solid |

The solid versions: reduced transparency 5324, 5334, 5339; lite graphics 5362, 5371, 5376, 5381 (dead class), 5389, 5400 (everything), 5395 (dead class), 8199.

The grain: `body::after`, 1110-1123, an SVG noise tile at z-index 60.

## 16. Outside `globals.css`

| Where | What | Suggested |
|---|---|---|
| `components/premium/ManageSheet.tsx:300` | `dark:bg-[linear-gradient(...)]` on the panel | goes |
| `components/ShakePact.tsx:220` | the pact's oval: `radial-gradient(closest-side, var(--color-pact) 72%, ... transparent)` | a solid oval |
| `components/Icon.tsx:783` | the coin's fill, an SVG radialGradient | flat coin (the stat icons are flat already) |
| `components/room/art/Scene.tsx:20`, `:129`, `:134`, `components/room/art/City.tsx:92`, `:133` | sky, desk and haze: 5 SVG linear gradients | part of the picture |
| `components/room/art/room.module.css:48` | a radial vignette over the room | goes with the room |
| `app/rep/page.tsx:3222` | `ring-2 ring-hairline` / `ring-4 ring-stone-400` round the camera, `transition-shadow` | a border that changes width |
| `app/calibrate/page.tsx:288` | `ring-2 ring-hairline` round the camera | 2px edge |
| `lib/ui.ts:96` (`INPUT_SHAPE`), `components/Paywall.tsx:876` | focus: `shadow-[inset_0_0_0_1px_var(--color-terracotta-500)]` doubles the 1px border | a 2px border needs no second pixel |
| `app/welcome/page.tsx:1231` | the filled name field: the same trick in ink | 2px border |
| `lib/ui.ts:66` (`DISABLED_CLASS`) | `disabled:shadow-none aria-disabled:shadow-none` | must also take the lip away |
| `components/premium/AppSheetV2.tsx:1155` | `transition-[background-color,border-color,box-shadow]` | follows the plan row |
| `components/say/parts.tsx:15` | `SayArt` draws a mask file with `<img>`: black on every ground | use `LessonGlyph` (a bug today) |

No Tailwind `shadow-*`, `drop-shadow-*`, `backdrop-*`, `blur-*` or `bg-gradient-*` utility is used anywhere in product code; everything above is arbitrary values or the stylesheet. `components/icons/flat/flat-icons.css` holds no shadow, blur or gradient (its own header rule, line 9).

## 17. Colour tokens, light and dark

| Token | Light | Dark | Lines |
|---|---|---|---|
| `--color-terracotta-50` (unused) | `#fbeee1` | `#33200f` | 27 / 554 |
| `--color-terracotta-100` (unused) | `#f6ddc9` | `#3f2716` | 28 / 555 |
| `--color-terracotta-200` (unused) | `#eec7a8` | `#4d2f1a` | 29 / 556 |
| `--color-terracotta-300` | `#e6b48c` | same | 30 |
| `--color-terracotta-400` (unused) | `#d69056` | same | 31 |
| `--color-terracotta-500` | `#c67139` | same | 32 |
| `--color-terracotta-600` | `#b2432c` | same | 33 |
| `--color-terracotta-700` | `#8f4d24` | `#e6b48c` | 34 / 557 |
| `--color-terracotta-800` (unused) | `#7c4220` | `#e6b48c` | 35 / 558 |
| `--color-terracotta-900` (unused) | `#5f331a` | same | 36 |
| `--color-sage-50` | `#f4f5ea` | `#2c331e` | 45 / 561 |
| `--color-sage-100` | `#eef0e2` | `#343c27` | 46 / 562 |
| `--color-sage-200` | `#dde3cb` | `#343c27` | 47 / 563 |
| `--color-sage-300` | `#c3cda6` | `#4a5536` | 48 / 564 |
| `--color-sage-400` | `#9dab7d` | `#6c7a52` | 49 / 565 |
| `--color-sage-500` | `#7a8a5e` | `#8a9b6b` | 50 / 566 |
| `--color-sage-600` | `#6b7a51` | `#98aa77` | 51 / 567 |
| `--color-sage-700` | `#4c573a` | `#aab88a` | 52 / 568 |
| `--color-sage-800` | `#3d4630` | `#c3cda6` | 53 / 569 |
| `--color-sage-900` (unused) | `#2f3624` | `#313a24` | 54 / 570 |
| `--color-sage-ink` | `#fdf6e7` | `#211a13` | 55 / 571 |
| `--color-sage-mist` | `#b6c19c` | same | 59 |
| `--color-sage-lit` | `#a9c37f` | same | 62 |
| `--color-plum-50` | `#f7edf6` | `#2d1930` | 86 / 576 |
| `--color-plum-100` (unused) | `#f0dfee` | `#382038` | 87 / 577 |
| `--color-plum-200` (unused) | `#e3c9e1` | `#46284a` | 88 / 578 |
| `--color-plum-300` | `#caa4c9` | `#6a3f6f` | 89 / 579 |
| `--color-plum-400` (unused) | `#a670ab` | `#8f5f96` | 90 / 580 |
| `--color-plum-500` (unused) | `#8a4a95` | `#b273bd` | 91 / 581 |
| `--color-plum-600` (unused) | `#743d80` | `#c48cce` | 92 / 582 |
| `--color-plum-700` | `#62336c` | `#d4a8e8` | 93 / 583 |
| `--color-plum-800` | `#522b5b` | `#d4a8e8` | 94 / 584 |
| `--color-plum-900` (unused) | `#3c2043` | `#2a1730` | 95 / 585 |
| `--color-rust` | `#b2432c` | `#e08a6a` | 100 / 592 |
| `--color-rust-lit` | `#e6b48c` | same | 101 |
| `--color-amber` | `#e0a800` | same | 105 |
| `--color-streak` | `#ff661a` | `#ff661a` | 113 / 532 |
| `--color-cream` | `#f7f7f7` | same | 117 |
| `--color-on-accent` (unused) | `#201e1d` | same | 125 |
| `--color-sand` | `#e4e4e4` | `#333333` | 130 / 535 |
| `--color-bar-plain` | `rgba(32, 30, 29, 0.24)` | `rgba(242, 242, 242, 0.24)` | 136 / 537 |
| `--color-trough` | `rgba(32, 30, 29, 0.085)` | `var(--color-surface)` | 144 / 527 |
| `--color-destructive` | `#d70015` | `#ff6961` | 153 / 529 |
| `--color-pact` | `#f5600a` | same | 157 |
| `--color-ground` | `#ffffff` | `#121212` | 165 / 520 |
| `--color-surface` | `#f4f4f4` | `#1c1c1c` | 166 / 521 |
| `--color-raised` | `#ffffff` | `#2a2a2a` | 167 / 524 |
| `--color-ink` | `#201e1d` | `#f2f2f2` | 168 / 543 |
| `--color-hairline` | `rgba(32, 30, 29, 0.08)` | `rgba(242, 242, 242, 0.08)` | 170 / 544 |
| `--color-edge` | `rgba(32, 30, 29, 0.14)` | `rgba(242, 242, 242, 0.16)` | 179 / 548 |
| `--color-card-edge` | `rgba(32, 30, 29, 0.09)` | `rgba(242, 242, 242, 0.12)` | 180 / 549 |
| `--color-ink-edge` | `rgba(242, 242, 242, 0.12)` | `rgba(32, 30, 29, 0.09)` | 185 / 550 |
| `--color-stage` | `#1c1c1c` | `#0a0a0a` | 189 / 542 |
| `--color-stone-100` | `rgba(32, 30, 29, 0.07)` | `rgba(242, 242, 242, 0.07)` | 198 / 594 |
| `--color-stone-200` | `rgba(32, 30, 29, 0.14)` | `rgba(242, 242, 242, 0.14)` | 199 / 595 |
| `--color-stone-300` | `rgba(32, 30, 29, 0.3)` | `rgba(242, 242, 242, 0.3)` | 202 / 596 |
| `--color-stone-400` | `rgba(32, 30, 29, 0.66)` | `rgba(242, 242, 242, 0.6)` | 206 / 598 |
| `--color-stone-500` | `rgba(32, 30, 29, 0.72)` | `rgba(242, 242, 242, 0.72)` | 207 / 599 |
| `--color-stone-600` | `rgba(32, 30, 29, 0.8)` | `rgba(242, 242, 242, 0.8)` | 208 / 600 |
| `--color-stone-700` | `rgba(32, 30, 29, 0.86)` | `rgba(242, 242, 242, 0.86)` | 209 / 601 |
| `--color-stone-800` | `rgba(32, 30, 29, 0.92)` | `rgba(242, 242, 242, 0.92)` | 210 / 602 |
| `--color-stone-900` (unused) | `#201e1d` | `#f2f2f2` | 211 / 603 |
| `--color-sand-dashed` | `#cfcfcf` | `#555555` | 296 / 541 |

63 tokens, 15 read by nothing in the product. Two oranges for one streak: `--color-streak` `#ff661a` (113) and `--streak` `#ff8a00` / `#ff9f0a` (4731, 4736). `--color-rust` is the same hex as `terracotta-600` in light, so an error and Stop share a red.

### Colours that live outside the token block

| Property | Light | Dark | Lines |
|---|---|---|---|
| `--pop-sun` | `#ffd166` | `#a06c04` | 2634 / 2656 |
| `--pop-sun-disc` | `#fff0c2` | `#dca526` | 2635 / 2657 |
| `--pop-sun-ink` | `#9a6400` | `#ffd166` | 2636 / 2658 |
| `--pop-sun-wash` | `#fff1c9` | `#3d2d06` | 2637 / 2659 |
| `--pop-sky` | `#a8daf5` | `#123f60` | 2638 / 2660 |
| `--pop-sky-disc` | `#e2f4fd` | `#1f6799` | 2639 / 2661 |
| `--pop-sky-ink` | `#1d6e9e` | `#93d3f6` | 2640 / 2662 |
| `--pop-sky-wash` | `#def1fb` | `#112b3d` | 2641 / 2663 |
| `--pop-coral` | `#ffb4a1` | `#6e2a1d` | 2642 / 2664 |
| `--pop-coral-disc` | `#ffe3da` | `#a3452f` | 2643 / 2665 |
| `--pop-coral-ink` | `#c0432a` | `#ffa991` | 2644 / 2666 |
| `--pop-coral-wash` | `#ffe6de` | `#3c1c16` | 2645 / 2667 |
| `--pop-mint` | `#aee6d6` | `#11493f` | 2649 / 2668 |
| `--pop-mint-disc` | `#e2f7f0` | `#1f7d69` | 2650 / 2669 |
| `--pop-mint-ink` | `#177a62` | `#8fe3c9` | 2651 / 2670 |
| `--pop-mint-wash` | `#dbf3eb` | `#0f2e28` | 2652 / 2671 |
| `--rec-topic-from` | `#fdefc6` | `#2e2610` | 3067 / 3078 |
| `--rec-topic-to` | `#f7d9c2` | `#3b2416` | 3068 / 3079 |
| `--rec-topic-edge` | `rgba(143, 77, 36, 0.14)` | `rgba(240, 198, 74, 0.16)` | 3069 / 3080 |
| `--rec-amber-wash` | `#fcefc9` | `#332a10` | 3070 / 3081 |
| `--rec-amber-ink` | `#8a6100` | `#f0c64a` | 3071 / 3082 |
| `--rec-amber-lit` | `#e0a800` | `#f0c64a` | 3072 / 3083 |
| `--rec-bar-rest` | `rgba(138, 97, 0, 0.26)` | `rgba(240, 198, 74, 0.26)` | 3073 / 3084 |
| `--rec-bar-lit` | `#c98f00` | `#f0c64a` | 3074 / 3085 |
| `--rec-spot` | `rgba(255, 250, 235, 0.85)` | `rgba(240, 198, 74, 0.14)` | 3075 / 3086 |
| `--earned-gold` | `var(--color-amber)` | same | 3824 |
| `--earned-rim` | `#a87e00` | `var(--color-amber)` | 3825 / 3828 |
| `--xp` | `#ad22dd` | `#cf74ff` | 4730 / 4735 |
| `--streak` | `#ff8a00` | `#ff9f0a` | 4731 / 4736 |
| `--streak-rim` | `#c45c00` | `#ff9f0a` | 4732 / 4737 |
| `--press-veil` | `rgba(32, 30, 29, 0.05)` | `rgba(242, 242, 242, 0.06)` | 1213 / 1216 |

### The five traits, twice

| Trait | tone | wash | ink | tone dark | wash dark | ink dark | stage dark | card top | card foot | card top dark | card foot dark |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Pausing | `#2f5fe0` | `#e6edff` | `#1f3f99` | `#72a3d6` | `#142333` | `#c6daee` | `#283a63` | `#3d6ae6` | `#162c70` | `#3558b4` | `#14244f` |
| Fillers | `#d62f68` | `#ffe6ee` | `#9a1a47` | `#e092a4` | `#321b22` | `#f1cfd7` | `#5c2935` | `#cc3a6c` | `#6a0f30` | `#a83a60` | `#4a1226` |
| Restarts | `#b06f00` | `#fff1d1` | `#704800` | `#e8be7f` | `#342a19` | `#f2ddb2` | `#533401` | `#9e6200` | `#4f3000` | `#8f6110` | `#3d2805` |
| Pace | `#0d8457` | `#dcf7eb` | `#0a5a3b` | `#84cda8` | `#1a2e25` | `#bfe9d5` | `#09472e` | `#12845a` | `#063a26` | `#1d7a56` | `#0a3423` |
| Variety | `#7048e6` | `#efe9ff` | `#4727a3` | `#b191d2` | `#2a1c37` | `#dcceeb` | `#3a3460` | `#7652e6` | `#2e1670` | `#6146b4` | `#26164f` |

Lines 3401-3511 (tones) and 6640-6709 (card families, each with a `--home-low` and a `--home-glow` that go with the gradient). A flat card needs one of these pairs, not both: `--home-a` holds white type at 4.5:1 in both themes by test (`lib/today-colour.test.ts`), `--home-b` is the natural lip.

### Which neutral can carry a flat border

| Token | On light ground | On dark ground | On dark raised |
|---|---|---|---|
| hairline 8% | `#ededed` 1.17:1 | `#242424` 1.21:1 | `#3a3a3a` 1.26:1 |
| card-edge 9% / 12% | `#ebebeb` 1.19:1 | `#2d2d2d` 1.36:1 | `#424242` 1.43:1 |
| **edge 14% / 16%** | `#e0dfdf` **1.33:1** | `#363636` **1.55:1** | `#4a4a4a` 1.62:1 |
| stone-300 30% | `#bcbcbb` 1.90:1 | `#555555` 2.51:1 | `#666666` 2.50:1 |

A translucent border over a filled element shows the fill through it unless `background-clip: padding-box` is set (the Stair does this, 5861-5891). An opaque edge token avoids the problem and lets the lip and the edge be one colour.

## 18. How `globals.css` is organised

9,586 lines: 6,639 of code, 2,724 of comment, 224 blank. Two eras sit side by side: shared parts first (1-2609), then one block per workstream in the order they shipped (2611-9586). 278 of its 445 classes have exactly one call site.

| Lines | Count | Block | Shadows | Gradients | Blurs |
|---|---|---|---|---|---|
| 1-253 | 253 | Imports; `@theme` tokens: colours 18-211, radii 213-236, motion curves 238-252 |  |  |  |
| 255-278 | 24 | Springs as `linear()` curves |  |  |  |
| 280-304 | 25 | `--color-sand-dashed`, `color-scheme` |  |  |  |
| 306-438 | 133 | `@theme` type scale (title to num-s) |  |  |  |
| 440-470 | 31 | `dark:` variant, font tokens, `body` |  |  |  |
| 472-504 | 33 | Base layer: touch-action, text-wrap |  |  |  |
| 506-604 | 99 | Dark tokens |  |  |  |
| 606-689 | 84 | `.demos`, `.tap-tick`, touch-and-hold |  |  |  |
| 691-733 | 43 | `.label-data`, `.label-micro` |  |  |  |
| 735-935 | 201 | `@layer components`: `.tap`, `.tap-tonal`, `.tap-arrow-disc`, `.eyebrow`, `.detail-head`, `.section-head-count`, `.text-link`, `.card` + dark sheen | 2 | 2 |  |
| 937-956 | 20 | `.card-premium` (plum sheet material) | 1 |  |  |
| 958-973 | 16 | `.font-display` weight |  |  |  |
| 975-1064 | 90 | Elevation: `--shadow-1/2/3`, `.elev-0..3`, press drops a level | 5 |  |  |
| 1066-1081 | 16 | `.arrive-lift` (dead) |  |  |  |
| 1083-1102 | 20 | `.card-stage` |  |  |  |
| 1104-1123 | 20 | Paper grain, `body::after` over the whole app at z 60 |  |  |  |
| 1125-1136 | 12 | Focus ring (terracotta 2px) |  |  |  |
| 1138-1195 | 58 | Durations, `.dur-*`, `--nav-h`, `--nav-clear`, `.pb-safe` |  |  |  |
| 1197-1280 | 84 | `.press`: scale 0.97 / 0.985, veil, spring back |  | 2 |  |
| 1282-1342 | 61 | Arrivals (`.arrive*`, `.reveal`, `.fade-in`) |  |  |  |
| 1344-1379 | 36 | Page push |  |  |  |
| 1381-1435 | 55 | Tab swipe panes |  |  |  |
| 1437-1483 | 47 | `.stagger` |  |  |  |
| 1485-1547 | 63 | Ring |  |  |  |
| 1549-1622 | 74 | Sheets: drag, rise, scrim (dim + 2px blur) |  |  | 1 |
| 1624-1739 | 116 | Values landing: `.fill`, turn, crafting dot, stars | 1 |  |  |
| 1741-1986 | 246 | The glance's choreography | 2 |  |  |
| 1988-2067 | 80 | Record's ring and wait |  |  |  |
| 2069-2179 | 111 | Demos pose loops, nod |  |  |  |
| 2181-2331 | 151 | Says, Talk, arcs, sparks, reduced motion |  |  |  |
| 2333-2359 | 27 | Disclosure chevron |  |  |  |
| 2361-2443 | 83 | Skeletons, scoring cursor |  | 1 |  |
| 2445-2527 | 83 | Earned burst |  |  |  |
| 2529-2609 | 81 | Splash |  |  |  |
| 2611-3056 | 446 | Introduction: pop tones, `.intro-stage`, halo, contact shadow, arrivals, `.intro-progress`, `.plan-step-mark` | 2 | 8 |  |
| 3058-3367 | 310 | Recording flow: amber tokens, `.topic-card`, `.tip-tile`, scoring, `.family-fill` | 4 | 5 | 1 |
| 3369-3512 | 144 | Trait tones (`[data-trait]`), `.tone-*`, `--tone-stage` |  |  |  |
| 3514-3668 | 155 | Practice: `.practice-stage`, `.boss-topic`, `.ladder-dot`, `.game-tile` | 2 | 1 |  |
| 3670-3802 | 133 | Hero stage: `.hero-*`, `.stage-*`, `.trait-dot`, `.lesson-glyph`, `.lesson-tile` |  |  |  |
| 3804-4411 | 608 | Today (colour pass): earned gold, `.today-earned`, best plaque, closing note, moment chip, `.proof-token` | 7 | 2 |  |
| 4413-4560 | 148 | The Log's stage and line | 1 |  |  |
| 4562-4701 | 140 | You words, Say it better marks, level meter |  |  |  |
| 4703-4867 | 165 | `--xp`, `--streak`, picture coin, avatar badge | 5 |  |  |
| 4869-5050 | 182 | Nav (glass capsule, well) | 4 | 4 | 1 |
| 5052-5078 | 27 | Practice Premium: `.premium-card-slot` (dead), `.pill-on-raised` |  |  |  |
| 5080-5313 | 234 | Screen header: `.screen-bar`, `.large-title*`, `.section-head` |  | 1 | 1 |
| 5315-5346 | 32 | Reduced transparency | 1 |  |  |
| 5348-5402 | 55 | Lite graphics | 1 |  |  |
| 5404-5465 | 62 | Increase Contrast | 4 |  |  |
| 5467-5729 | 263 | Grouped lists: `.inset-group`, `.group-row`, `.press-row`, `.switch`, `.segmented`, code caret | 3 |  |  |
| 5731-6288 | 558 | The price ladder (Stair): already edge + lip | 5 | 3 |  |
| 6290-6473 | 184 | Paywall scroll masks, `.paywall-glow`, `.plan-row*`, step-off, RollNumber | 1 | 4 |  |
| 6475-7365 | 891 | The home: `.home-hero`, families, `.home-start`, `.home-glyph`, `.home-mode`, `.home-foot` | 4 | 2 | 1 |
| 7367-7454 | 88 | View transitions, Today's card to the recorder's |  |  |  |
| 7456-7584 | 129 | Tester chip, test road, active days | 3 |  |  |
| 7586-7768 | 183 | Transcript words, word sheet |  | 1 |  |
| 7770-7916 | 147 | Toast | 1 |  |  |
| 7919-8034 | 116 | Command menu, `.keycap` |  |  |  |
| 8036-8111 | 76 | Continuous corners (`corner-shape`) |  |  |  |
| 8113-8200 | 88 | New password line, icon swap |  |  | 1 |
| 8202-8720 | 519 | The room | 5 | 2 | 5 |
| 8722-8780 | 59 | Carried cue, pause mark |  |  |  |
| 8782-8929 | 148 | The streak's moment |  |  |  |
| 8931-9516 | 586 | Since day one and the save wall | 3 |  |  |
| 9518-9546 | 29 | Fixed figures, count slot |  |  |  |
| 9548-9586 | 39 | Allowance dots, `.take-play` | 2 |  |  |

## 19. Dead

### Classes with no reader in product or workbench (11)

| Class | Lines |
|---|---|
| `.elev-0` | 1024-1026 |
| `.arrive-lift` | 1079-1081, 2312-2326, keyframes 1072-1077 |
| `.arrive-x-back` | 1334-1336, 2312-2326, keyframes 1305-1310 |
| `.topic-card-lift` | 3365-3367 |
| `.practice-stage-ink` | 3539-3544 |
| `.stage-prompt` | 3765-3770 |
| `.you-gold` | 4571-4573 |
| `.premium-card-slot` | 5063-5065 |
| `.premium-wall-glass` | 5378-5382 |
| `.premium-wall-behind` | 5394-5396 |
| `.bg-none` | only inside `:not(.bg-none)` at 1230; the utility is worn as `dark:bg-none` |

Ten of these are listed as known dead in `lib/css-readers.test.ts:18-30`, which allows the list only to shrink: delete a rule and its name must leave the test in the same commit.

### Rules whose class is alive but which nothing can match

| Rule | Lines | Why |
|---|---|---|
| `.practice-stage[data-flush]` | 3532-3535 | nothing writes `data-flush` |
| `.practice-stage .tip-glyph`, `.practice-stage .disclosure-mark` | 3772-3775 | no tip stands on a HeroStage any more |
| `.topic-card .tip-glyph` | 3165-3167 | no tip stands on the amber panel |
| `.intro-stage.tone-sun` in dark | 2776-2781 | every stage is sky or mint |
| `.intro-stage-bubble` | 2725-2730 | its only user is the unreachable branch below |
| `:where(img[data-keeps])` | 686 | nothing writes `data-keeps` |

### Code

| What | Where | Why |
|---|---|---|
| `components/ui/EmptyState.tsx` | whole file | nobody imports it |
| `components/TopicRoulette.tsx` | whole file | imported at `app/page.tsx:24`, never rendered |
| `components/TraitCard.tsx`, `components/home/HomeCards.tsx` | whole files | workbench only |
| `DemosSpeech`'s stage branch | `components/LessonScreen.tsx:1068-1092` | no caller passes `stage` with `speech="above"` |
| `stageMax` | `components/LessonScreen.tsx:335`, `:519`, `:799`, `:887` | no caller |
| HeroStage's `corner`, `artBleed`, `artFluid`, `minHeight` | `components/ui/HeroStage.tsx:33-79` | no caller |
| `Overlay` `variant="full"` | `components/ui/Overlay.tsx:234`, `:946` | no caller |
| `PriceDropOnLoad` | `components/premium/Moments.tsx:197` | no caller |
| `data-object` on TopicCard | `components/rep/TopicCard.tsx:384` | no CSS reads it, but `lib/topic-card-ready.test.ts:64-71` pins it |

Class names worn with no CSS behind them: `game-card`, `premium-wall`, `log-row`, `you-trait`, `lesson-art` (hooks for scripts and tests), and `topic-art` (`components/rep/TopicCard.tsx:418`), which nothing reads.

### Workbench

At `d678a49`, `app/workbench/` was 9 boards with four stylesheets of its own (1,937 lines); `3b7dcef` adds a tenth, `/workbench/feel`, the prototype. It is reachable by address on the web, 404 in the iPhone app. No class in `globals.css` survives only for it. It does read shared tokens: `--shadow-2` and `--shadow-3` at `app/workbench/home-dial/home-dial.css:187`, `:195`, `app/workbench/ladder-a/ladder-a.css:109`, `app/workbench/ladder-b/ladder-b.css:501`; 24 `.press`, 19 `.card`, 2 copies of the tab bar. Deleting it before the redesign removes a third place the old look can hide.

## 20. What holds today's look in place

### Unit tests, measured

CI runs `npm test` and a build on every push (`.github/workflows/`). In a scratch copy, each surface was flattened alone and the tests that read the changed files were run (45 files for a CSS change, 46 where `lib/ui.ts` or `HeroStage.tsx` changed). Baseline: all pass.

| Flattened | Tests that fail |
|---|---|
| `--shadow-1/2/3` to none | 1: `lib/today-colour.test.ts:511` pins `--shadow-1`'s exact text |
| `.card` to a 2px edge, no shadow, no sheen | 0 |
| The stage to one colour, no floor, no `elev-2` | 1: `lib/hero-stage.test.ts:59-61` pins the class string `intro-stage tone-sky practice-stage hero-stage elev-2` |
| Today's card to one colour, no glow | 3: `lib/today-colour.test.ts` (two on where the gradient lands), `lib/topic-card-ready.test.ts:56-62` |
| The tab bar to a flat bar | 0 |
| The header bar to solid with a rule | 0 |
| The tap to a lip and radius 16 | 1: `lib/tap.test.ts:56-64` wants `rounded-tap` in the class |
| `.press` to a 4px drop | 0 |
| The corner block deleted | 5: all of `lib/corners.test.ts` |
| The toast's shadow off | 1: `lib/toast-edge.test.ts:41` |
| Switch and segmented shadows off | 0 |
| Scrim blur off | 0 |
| Grain off | 0 |
| Radii changed (14 / 18 / tap 16) | 1: `lib/corners.test.ts`, the 1.35 multiples |
| Dark neutrals moved to a flat, single-step dark | 2: `lib/today-colour.test.ts` (cards 1.3:1 off the ground by fill; the trait stages 1.5:1 off it) |
| Proof token, amber panel and tip tiles, plum glow and plan rows | 0 |

**All eighteen changes at once**, against every test that reads a source file (141 files, 5,227 tests): 14 fail, the same 14. That is: 14 different assertions in 6 files (`today-colour`, `hero-stage`, `topic-card-ready`, `tap`, `corners`, `toast-edge`). What this does not cover: 130 lines in 42 test files match `className=` or rendered `class=` text, so renaming classes in JSX costs more than changing what they mean. The ones that name a surface: `lib/hero-stage.test.ts:55` (`card mt-3 p-5`), `:129`, `lib/pause-map.test.ts:55`, `lib/rep-result-all.test.ts:223` (`card px-4 py-1`), `lib/tap.test.ts:158`, `lib/today-colour.test.ts:203`, `:226`, `:578`, `lib/you-card.test.ts:51`, `lib/tab-swipe.test.ts:262` (`nav-dock fixed bottom-0 left-1/2 z-`), `lib/hig-a11y.test.ts:32-38` (Increase Contrast must be twice today's edge strengths, in the same ink).

### Browser gates (read, not run)

| Gate | What it holds |
|---|---|
| `scripts/check-corners.mjs:126` | more than 40 boxes drawn with a continuous corner; delete the block and the gate goes with it |
| `scripts/check-motion-layer.mjs:106-135` | at least three `.press.elev-N:active` rules, on a levelled Record |
| `scripts/check-sheets.mjs:247-250` | dark: the sheet lighter than the page and its cards lighter again; light: the sheet the page's white |
| `scripts/check-today.mjs:124-160` | under Today's card nothing has a fill, a border or a cast shadow |
| `scripts/check-colour.mjs:52-53` | under Today's card, at most 0.11% of pixels carry colour; Start is a pale tint of its family |
| `scripts/check-taps.mjs:138-263` | every tap ink or tonal, Record the only circle, the arrow disc 6px from its ends at 48px |
| `scripts/check-gaps.mjs:148`, `:212` | finds the bar by `.nav-glass` and counts a shadow as an edge |
| `scripts/check-apple.mjs`, `check-nav.mjs`, `check-undo.mjs`, `check-today.mjs` | find the bar by `.nav-glass` (22 mentions counting `check-gaps.mjs`: check-apple 10, check-today 7, check-nav 3, check-undo 1, check-gaps 1): keep the class name on the new bar or change them together |
| `scripts/check-app-money.mjs:1241-1405` | the app's v1 paywall byte for byte against 24 HTML files in `scripts/golden/paywall-app-v1/`, the sheet App Review saw. Changing CSS is free; changing a class in `components/Paywall.tsx`, `components/ui/Overlay.tsx` or `components/PremiumMark.tsx` breaks all of them |

## 21. Measured in the browser

390x844, Chromium, full graphics, fixtures signed in. Counts are elements actually drawn; the paywall row also counts what is still drawn on Practice behind its scrim. "Boxes" are elements at least 120 by 36 with a fill or an edge and a radius.

| Screen | Soft shadows | Gradients | Glass | Boxes | of them pressed | Radii drawn | Edges (top/foot) | Dark: shadows / gradients / glass |
|---|---|---|---|---|---|---|---|---|
| Today | 4 | 3 | 1 | 3 | 1 | 37.8 x1, pill x2 | 0 x3 | 3 / 4 / 1 |
| Lessons | 3 | 4 | 1 | 3 | 1 | 27 x1, pill x2 | 0 x3 | 2 / 5 / 1 |
| One lesson | 0 | 0 | 0 | 1 | 1 | pill x1 | 0 x1 | 0 / 0 / 0 |
| Practice | 8 | 6 | 1 | 10 | 6 | 27 x1, pill x4, 21.6 x5 | 0 x4, 1 x6 | 7 / 12 / 1 |
| Log | 4 | 4 | 1 | 4 | 0 | 27 x1, 16.2 x1, 14.2 x1, pill x1 | 0 x4 | 2 / 5 / 1 |
| Stored recording | 4 | 3 | 1 | 3 | 0 | 21.6 x2, pill x1 | 0 x1, 1 x2 | 3 / 6 / 1 |
| You | 6 | 2 | 1 | 6 | 3 | 21.6 x3, pill x2, 16.2 x1 | 0 x3, 1 x3 | 5 / 6 / 1 |
| Say it better | 2 | 2 | 1 | 2 | 1 | pill x2 | 0 x2 | 1 / 3 / 1 |
| Shop | 6 | 2 | 1 | 7 | 2 | 21.6 x4, pill x3 | 0 x1, 1 x6 | 5 / 7 / 1 |
| Settings | 2 | 2 | 1 | 6 | 0 | 21.6 x5, pill x1 | 0 x6 | 1 / 3 / 1 |
| Settings account | 2 | 2 | 1 | 5 | 0 | 21.6 x4, pill x1 | 0 x5 | 1 / 3 / 1 |
| Recorder idle | 6 | 1 | 0 | 2 | 0 | 37.8 x1, 16.2 x1 | 0 x2 | 5 / 1 / 0 |
| Boss | 2 | 4 | 0 | 4 | 1 | 27 x1, pill x2, 21.6 x1 | 0 x3, 1 x1 | 2 / 5 / 0 |
| Hostile | 1 | 1 | 0 | 2 | 1 | 27 x1, pill x1 | 0 x1, 1 x1 | 1 / 2 / 0 |
| Trait | 0 | 0 | 0 | 2 | 1 | pill x2 | 0 x2 | 0 / 0 / 0 |
| Unit | 3 | 1 | 0 | 1 | 1 | pill x1 | 0 x1 | 3 / 1 / 0 |
| Upload | 2 | 3 | 1 | 3 | 2 | 21.6 x1, pill x2 | 0 x2, 2 x1 | 1 / 3 / 1 |
| Calibrate | 1 | 0 | 0 | 3 | 1 | 27 x1, 21.6 x1, pill x1 | 0 x2, 1 x1 | 1 / 1 / 0 |
| About | 3 | 2 | 0 | 5 | 2 | 27 x1, pill x2, 21.6 x2 | 0 x3, 1 x2 | 3 / 4 / 0 |
| Privacy | 1 | 0 | 0 | 1 | 0 | 21.6 x1 | 1 x1 | 1 / 1 / 0 |
| Terms | 1 | 0 | 0 | 1 | 0 | 21.6 x1 | 1 x1 | 1 / 1 / 0 |
| Paywall sheet | 10 | 20 | 3 | 12 | 7 | 27 x2, pill x5, 21.6 x5 | 0 x5, 1 x7 | 9 / 26 / 3 |
| Room door | 2 | 3 | 1 | 2 | 1 | 21.6 x1, pill x1 | 0 x1, 1 x1 | 2 / 4 / 1 |
| Name question | 1 | 1 | 0 | 4 | 2 | pill x2, 21.6 x1, 16.2 x1 | 0 x2, 1 x2 | 1 / 2 / 0 |
| Age question | 1 | 1 | 0 | 8 | 6 | pill x2, 21.6 x1, 16.2 x5 | 0 x2, 1 x1, 2/4 x5 | 1 / 2 / 0 |

Across these 25 states in light: 75 soft shadows and 67 gradients.

## 22. Copies of the ground outside the stylesheet

| Where | Values | Ships with |
|---|---|---|
| `app/layout.tsx:92` | `#ffffff` theme-color | web |
| `components/Theme.tsx:33` | `#121212` / `#ffffff` | web |
| `lib/theme-boot.ts:37` | `#121212` / `#ffffff` | web |
| `app/manifest.ts:13-14` | `#ffffff` twice | web |
| `native/ios/App/App/CapacitorView.swift:29-32` | 18/255 / white | **an App Store build** |
| `native/www/index.html:25-36` | ground, ink, muted, both themes, and its own ink pill | **an App Store build** |
| `native/ios/App/App/Assets.xcassets/SplashGround.colorset/Contents.json`, used by the launch screen | `0xFF` x3 / `0x12` x3 | **an App Store build** |

Changing either ground makes the web view flash the old colour behind the page on every launch until a new build is in the store. Keep white and `#121212` and no build is needed: the prototype's dark ground is `#131313` (`components/press/press.css`, `.feel` dark), one step off, and could simply be `#121212`.

Plum is typed in too, so it will not follow a token: `#4f3655` at `components/SpeechBubble.tsx:64`, `:70`; `#3c2043` at `components/premium/AppSheetV2.tsx:1014`, `:1160`; `#8a4a95` at `:1176`; `#3c2043` in `.card-premium` itself (`app/globals.css:948`).

## 23. Layers

page 0, the desktop hint 20, toast 25, header bar 30, swipe picture 35, tab bar 40 (and toasts docked at the top 40), sheets 50, grain 60, the pact 80, splash 100, account switch 200. `lib/tab-swipe.test.ts:258-270` holds header < picture < tab bar < sheet.

## 24. Found on the way (bugs today)

- **The Say it better drawing is black on every ground.** `components/say/parts.tsx:15-29` still loads `/lessons/second-pass.svg` through `<img>`; since #559 that file is a one-ink mask. In dark it measures `rgb(2,2,2)` on a `#2d2d2d` card. Four places: `components/say/SayCard.tsx:64`, `app/say/page.tsx:181`, `app/say/test/page.tsx:375`, `:427`.
- **The stage's shadow lands on the tap under it.** In dark on Lessons the top of "Carry on" measures `rgb(188)` against `rgb(242)` at its foot, because the stage is positioned and the link is not (`components/lessons/LessonCard.tsx:269`). Practice worked round it with `relative` (`app/games/page.tsx`, the Start link). Gone once shadows go.
- **The felt check draws a lip that never moves** (`components/tester/FeltCheck.tsx:36`): it has `border-b-4` and only the 0.97 scale.
- `STATE.md:9-10` gives dark raised as `#262626` and the sheen as 4.6%; the code is `#2a2a2a` (524) and 3% (922).

## 25. The prototype against this inventory (`3b7dcef`)

Read whole: `components/press/press.css`, `components/press/Walk.tsx`, `app/workbench/feel/Feel.tsx`. Read in part: `components/press/parts.tsx` (its exports), `components/press/engine.ts`, `components/demos/demos.css`. Nothing in the live app imports any of it yet.

| Surface today | Part in the prototype |
|---|---|
| `.card` that only holds | `.flat`: 2px edge, radius 16, the ground's own fill, no lip |
| The tap (`.tap`, `.tap-tonal`) | `Key` (`.key`, tones go, plain, quiet, good, bad, gold, fire, royal, card) |
| Answer rows, felt check | `Choices` (`.choice`): 2px edge, 2px lip |
| Record | `.rec`, which stays down while the mic is live |
| `SpeechBubble` | `Bubble` (`.bub`, with a drawn tail, so no colour matching) |
| Overlay panels | `Sheet` (`.sheet`, `.dim`, `.grab`): no blur, no shadow, a 2px top edge in dark |
| `FooterShelf` | `.shelf`, ruled with `data-ruled` |
| Tab bar | `.tabs`, `.tab`: full width, 2px top edge, the current tab a tinted tile. Four tabs, not five |
| `.inset-group` and its rows | `.flat` with `.rule` between; a row fills with `--well` while pressed (written inline in `Feel.tsx`, not yet a part) |
| `.switch` | `.sw`, inline in `Feel.tsx`: the knob has a 3px lip |
| Progress bars | `Meter` (`.meter`), 16px |
| A failure, a verdict | `Panel` (`.panel`, good, bad, gold): slides up from the foot with its own key |
| Lesson cards and Up next | `.banner`, `.node`, `.pop` (the road) |
| **No part yet** | `.toast`, `.segmented`, text fields, `.screen-bar` (the header with a back), HeroStage and its trend line, Today's card, the amber take panel, tip tiles, the proof token, the best plaque, skill meters and ladder dots, chips, the plum paywall with its Stair and plan rows, skeletons, the picture coin, the audio player, the mic-blocked card, test days, inline errors (`ErrorLine`), the desktop command menu. (The week strip on the streak screen and Settings' rows are drawn, but inline in `Feel.tsx`.) |

### Names that already mean something else

`press.css` and `demos.css` are plain global stylesheets, so once a live screen imports a part, their rules reach every page visited after it.

- **`.demos` collides, and it breaks live pictures.** `app/globals.css:613` and 14 live images wear it (`app/hostile/page.tsx:801`, `:963`, `:993`, `:1079`, `:1133`; `app/lesson/[unit]/page.tsx:143`; `app/not-found.tsx:9`; `app/settings/data/page.tsx:368`; `components/DemosArt.tsx:246`; `components/PermissionHelp.tsx:53`; `components/rep/CutInPill.tsx:47`; `components/rep/DemosHears.tsx:191`, `:202`; `components/rep/TakePanel.tsx:129`). `components/demos/demos.css` gives the same class `position: relative`, `flex: none` and `aspect-ratio: 420 / 450`. Tested on the 404 page by adding that file: his picture goes from 140x140 to 140x150, stretched, and an element with `demos absolute` computes `position: relative`, so the second pose in `DemosHears.tsx:202` would drop under the first instead of lying over it. Rename the new one, or scope it.
- **`.ring` and `.grow` are Tailwind utilities.** Inside the prototype today, `.ring` (the road's progress ring, `Feel.tsx:439`) also computes `box-shadow: 0 0 0 1px rgb(58, 54, 51)`, a square 1px line round a round thing. `.grow` also gets `flex-grow: 1`; one live element wears the utility (`components/RepResult.tsx:2157`).
- No other class, custom property or keyframe in the two files is defined in `app/globals.css`. The rest are one-word names (`.flat`, `.key`, `.panel`, `.sheet`, `.tab`, `.start`, `.topic`, `.box`) with no prefix.
