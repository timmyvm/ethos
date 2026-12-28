# Dark mode and the web app: Duolingo, measured

Area: dark-web. Two halves: (1) iOS and web dark mode, plus what the recording says about motion; (2) how the same system sits in a desktop window.

We copy the system (geometry, states, timing). We do not copy its colours, drawings, logo, characters or sentences. Every hex below is there so our own ramp can be built with the same relationships.

**How to read the evidence tags**

| Tag | Meaning |
|---|---|
| M | measured by pixel scan on a full-res Mobbin still (iOS 3.0 px = 1 pt; web 1920 px shot of a 1512 px window, so 1.2698 px = 1 css px; the 2023 web shots are a 1440 px window, 1.3333) |
| R | measured on our own recording: `13-question-list-dark.png` is a lossless iOS capture (402 pt wide, 3 px = 1 pt), the 800 px frames are the web app in a 1440 px window at 0.889 px per css px. Video shifts colour, so those were corrected against pairs known exactly from frame 13 |
| P | read, as numbers only, from the public web app's own stylesheet and onboarding script, to confirm what stills cannot show (press, hover, easing). Nothing was kept |
| I | inferred, not directly seen |

Mobbin files carry about 2 levels of codec noise per channel. Where a value was seen in the lossless frame or the published table, that value is given.

Look first: `(session scratch, not kept) mobbin/dark-web/_sheet-ios-dark.jpg`, `_sheet-web-dark.jpg`, `_sheet-web-onboarding.jpg`.

---

## 0. The eight rules that carry the craft

1. **Disabled is the pressed position.** A disabled button is not a faded button. It is the same button pushed down by its own lip, in grey. When it becomes available it pops up. One object, two heights.
2. **The box never changes size.** Face moves down, lip disappears, bottom edge stays put. Nothing around it shifts.
3. **A lip means you can press it. No lip means you cannot.** Info cards are flat 2 px outlines. There are no drop shadows: I scanned the pixels outside the edge of the menu, both popovers, the dialog, info cards in both modes, the start flag and the dark sheet, and every one steps straight from border to ground.
4. **Dark mode has one raised neutral.** Selected blue, correct green, wrong red, warning yellow and hover grey are five tints in light. In dark all of them become the same `#202F36`. The border and the text carry the meaning.
5. **Labels on bright buttons flip to the ground colour in dark.** White on green becomes near-black on lighter green.
6. **Controls lighten in dark, art does not.** Buttons, links and bars get lighter. Path discs, banners, icons and characters keep their light-mode colours.
7. **The mascot is the only thing that never leaves.** Between steps everything else empties; he stays, and the next line grows out of him.
8. **The button is locked while he is speaking.** It pops up when he finishes (a statement) or when you answer (a question).

---

## 1. Dark tokens

### 1.1 Light to dark, role by role

Derived from the same page captured in both modes, pixel for pixel (Preferences: web-dark flow A, screens 1 and 2), then checked against frame 13 and the published table. All agree.

| Role | Light | Dark | Seen on |
|---|---|---|---|
| Ground (page, card interior, tab bar, footer, dialog) | `#FFFFFF` | `#131F24` | everywhere (R exact, M reads `#141E24`) |
| Raised fill (see 1.2) | `#F7F7F7` | `#202F36` | hover, selected, inputs, feedback sheet, your league row, promo cards |
| Border, lip, divider, progress track, toggle off, disabled fill, empty day, locked star | `#E5E5E5` | `#37464F` | R exact |
| Muted text, disabled label, placeholder, X and back glyphs, eyebrows | `#AFAFAF` | `#52656D` | R exact |
| Body text | `#777777` | `#DCE6EC` | streak card body |
| Heading and label text | `#4B4B4B` | `#F1F7FB` | R exact |
| Inner divider, one step quieter than the card border | `#F7F7F7` | `#202F36` | streak card (M `#222E34`), benefit list (R) |
| iOS nav and tab hairline, between ground and border | n/a | `#2A373B` | M. About 60% of the way to the border |
| Primary green, face / lip | `#58CC02` / `#58A700` | `#93D333` / `#79B933` | R, M |
| Primary blue, face / lip | `#1CB0F6` / `#1899D6` | `#49C0F8` / `#1899D6` | M. The lip does not change |
| Red, face / lip | `#FF4B4B` / `#EA2B2B` | `#EE5555` / `#D84848` | M, P |
| Orange (streak, time left) | `#FF9600` | `#FFAB33` | M |
| Purple (new word, quest bar) | `#CE82FF` | `#CE82FF` | M, same |
| Selected: fill / border + lip / label | `#DDF4FF` / `#84D8FF` / `#1899D6` | `#202F36` / `#3F85A7` / `#1899D6` | R, M |
| Selected tab or nav item: fill / border / label | `#DDF4FF` / `#84D8FF` / `#1CB0F6` | `#202F36` / `#3F85A7` / `#49C0F8` | M |
| Correct: fill / border + lip / label | `#D7FFB8` / `#A5ED6E` / `#58A700` | `#202F36` / `#5F8428` / `#79B933` | M |
| Wrong sheet: fill / text / button | `#FFDFE0` / `#EA2B2B` / `#FF4B4B` | `#202F36` / `#EE5555` / `#EE5555` | R |
| Locked path disc: face / lip / glyph | `#E5E5E5` / `#B7B7B7` / `#AFAFAF` | `#37464F` / `#2C383F` / `#52656D` | M |
| Locked league shield: face / rim | n/a | `#42535D` / `#788991` | M |
| Ground shadow under a character | `#E5E5E5` | `#424A4E` | R, M |
| Scrim | black 40% (`#999999` over white) | black 40% (ground reads `#0B1416`) | M, R. The 2023 build used 65% |

### 1.2 What the one raised neutral does

`#202F36` is used for: a hovered option, a selected option, a selected tab, a text field, the feedback sheet (right or wrong), the leaderboard row that is you, the coloured header area of a course card, a promo card with no border. Contrast against the ground is only 1.22:1, so it never works alone: a selected thing also has a border and coloured text, a sheet also has a coloured heading and button.

### 1.3 The ramp as steps, so it can move to another hue

| Step | OKLCH lightness | chroma | their value |
|---|---|---|---|
| ground | 0.23 | .019 | `#131F24` |
| raised | 0.295 | .024 | `#202F36` |
| border and lip | 0.385 | .025 | `#37464F` |
| muted | 0.49 | .026 | `#52656D` |
| body | 0.92 | .014 | `#DCE6EC` |
| heading | 0.97 | .008 | `#F1F7FB` |

All six sit on one hue (225 to 237). Rebuilding at hue 228 lands within 2 levels of their hexes, so the recipe holds. The same steps at a warm hue (50), as an example only: ground `#241A15`, raised `#372922`, border `#4F4038`, muted `#6E5E55`, body `#ECE2DC`, heading `#FBF5F1`.

Accents: dark face = light face with OKLCH lightness up about .04 to .05 and chroma down 9 to 15% (green .748 to .795, blue .718 to .764, orange .767 to .805; red only loses chroma). Lip = face minus .08 to .12 lightness in both modes.

### 1.4 Contrast, including the part not to copy

| Pair | Ratio |
|---|---|
| heading on ground | 15.6 |
| body on ground | 13.3 |
| ground-coloured label on dark green / dark blue button | 9.3 / 8.2 |
| white label on light green / light blue button | 2.1 / 2.4 |
| **muted `#52656D` on ground** | **2.75, fails** |
| disabled label on disabled fill | 1.6 (deliberately recedes) |

They use the muted step for real text (section names, "Joined", XP). It is too dim to read comfortably. Keep that step for disabled and decoration; for text that must be read use lightness 0.62 (`#778A93` at their hue, 4.7:1).

---

## 2. iOS dark, screen by screen

Flow: https://mobbin.com/flows/cd52b4ce-5ba2-4c14-9c42-e1f6eba8e268 (six real dark screens, 393 pt wide). An older app version than the recording: button labels and body are in the DIN-like face; the recorded frame 13 has the new face for body and options but the same colours and the same geometry.

### 2.1 Question list (newest, R)
`/home/user/ethos/docs/refs/duolingo-onboarding/13-question-list-dark.png`

| Part | Geometry (pt) | Colour |
|---|---|---|
| Side margin | 16 | |
| Progress track | x16, y82, 370 x 16, full pill. No back arrow on this first question, so the bar takes the whole width | `#37464F` |
| Fill | 38.7 wide (10.5%) at the very first question | `#93D333` |
| Highlight in the fill | 8 inset from each end, 3.7 from the top, 4.7 high, pill | white 20%, reads `#A8DC5C` |
| Mascot | 82 wide, 100 tall including ground shadow | shadow `#414A4D` |
| Bubble | x136, 177 x 83 for two lines, border 2, radius 12, text inset 17 from the outer edge, 27.3 line pitch | border `#37464F`, no fill, text `#F1F7FB` regular |
| Tail | sticks out 13.3, 13.7 tall at the root, flat bottom edge, sloped top, tip rounded about 2.7, sits just under the bubble's middle | same 2 pt stroke, bubble edge open where it joins |
| Option | full width (370) x 56, border 2 on three sides, 4 at the bottom, radius 12, gap 12, label starts 18.7 in, 19 pt bold | border and lip both `#37464F`, no fill |
| Footer rule | 2, full bleed, list scrolls under it | `#37464F` |
| Continue, disabled | 370 x 44, 18 below the rule, 50 above the screen bottom, radius 12, **no lip**, 15 pt bold caps | fill `#37464F`, label `#52656D` |

Corners are Apple's continuous curve (the edge starts bending 11.5 pt in, against 10 for a plain arc). A 12 px radius is the match in CSS; `corner-shape: squircle` is an optional refinement where the browser has it.

### 2.2 Lesson with a right answer (M)
https://mobbin.com/screens/3178b87a-eefb-4ea7-8516-d132709513d3 , `mobbin/dark-web/ios-dark-03.webp`

| Part | Geometry (pt) | Colour |
|---|---|---|
| X | 22.7 glyph at x16.7, 3 pt stroke, round ends | `#52656D` |
| Progress | 263 x 16 between X and the counter | track `#37464F` |
| Prompt | 23 pt bold | `#F1F7FB` |
| Eyebrow ("new word") | 24 pt disc + 15 pt bold caps, 9 gap | `#CE82FF`, glyph in ground |
| Audio button | 40 x 40 (36 face + 4 lip), radius 12 | `#49C0F8` / `#1899D6`, glyph in ground |
| Picture card | 171 x 221, gaps 20 and 21, border 2, bottom 4, radius 12 to 13, label 19 pt regular | border `#37464F`, label `#F1F7FB` |
| Correct card | identical geometry | fill `#202F36`, border and lip `#5F8428`, label `#79B933`, three small four-point sparkles pinned to corners |
| Feedback sheet | full bleed, 158 tall, square corners, no border, no shadow | `#202F36` |
| Sheet heading | 24 disc with tick + 23 pt bold, icons at the right 20 to 23 | `#79B933` |
| Continue | 361 x 48 = 44 face + 4 lip, 18 under the heading, 50 above the screen bottom, radius 12 | `#93D333` / `#79B933`, label `#131F24` 15 pt bold caps |

The sheet covers the cards. It does not push them.

### 2.3 Home (M)
https://mobbin.com/screens/857ccccc-0d01-40ba-b9c0-fb4c5629ac62 , `ios-dark-01.webp`

- Unit banner 361 x 79 (75 + 4 lip), radius 12, `#58CC02` with diagonal `#5DD602` stripes, lip `#46A302`: **light-mode greens, unchanged**. Eyebrow 15 pt caps in white at about 72%, title 19 pt bold white.
- Path disc 70 x 65: a 57 pt tall ellipse face plus an 8 pt lip. Colours unchanged from light. Locked discs use the dark neutrals.
- Section divider: 2 pt rule in `#37464F` with a 19 pt bold name in `#52656D`.
- Floating jump button: 56 x 56, radius 12, ground fill, 2 pt border, 4 bottom, blue glyph `#49C0F8`.
- Tab bar: 95 tall (61 + 34 safe area), hairline 2 pt `#2A373B`. Six tabs at 65.5 pitch, icons about 32, no labels. Selected: 44 x 44 box, radius 10, border 2 `#3F85A7`, fill `#202F36`. Badge dot 8, `#EE5555`, with a ground-coloured ring cut out of the icon.

### 2.4 Streak (M)
https://mobbin.com/screens/f6b3bf94-c80f-44ae-a3d1-1723c4e6aec7 , `ios-dark-04.webp`

- Numeral cap height 88 pt (about 124 pt type) in `#F1F7FB`; the flame behind is cut away around it by a ring of ground colour. No other effect. The words under it are about 31 pt bold in `#FFAB33`.
- Week card: 361 x 166, radius **16**, 2 pt border, **no lip** (you cannot press it). Inner rule `#202F36`. Day discs 28 at 44 pitch; done `#FFAB33`, empty `#37464F`, ticks in ground colour. Today is the one with a different outline.
- Footer: a 54 x 48 outlined icon button beside a 301 x 48 blue primary, 7 gap.

### 2.5 Quests (M)
https://mobbin.com/screens/b0512cc0-dd85-4b30-a1a4-5597a4cf1cc0 , `ios-dark-05.webp`

- Coloured header runs full bleed under the status bar, `#9069CD`, same in both modes. Tabs are 15 pt caps with a 4 pt white bar.
- Card radius 16, 2 pt border, no lip. Horizontal rule in border colour, vertical rule one step quieter.
- Progress bar 21 tall, prize icon sits on the end of the bar, count underneath in `#52656D`.
- Two outlined buttons inside: 158 x 48, icon + 15 pt caps in heading colour, 2 pt border with 4 bottom.

### 2.6 League (M)
https://mobbin.com/screens/131718b4-cd8e-42d6-abf3-ca54041e87cd , `ios-dark-06.webp`

- Stat box 361 x 68, radius 12, split by a 2 pt line; label 15 pt caps `#52656D`, value 19 pt bold in its own colour.
- Row pitch 69, avatar 45. Your row is a full-bleed `#202F36` band with rank, name and XP in `#79B933`. No border, no medal, nothing else.
- Letter avatars: bright disc, letter in ground colour.

### 2.7 Course list (M)
https://mobbin.com/screens/818e59f1-af00-4561-87c9-9fabb0f87519 , `ios-dark-02.webp`

- Pressable card with a scene on top: border and lip are `#202F36`, the same as the scene, so the top half reads as one solid block and the lower half opens to the ground.
- A bubble inside the raised area is ground-coloured with no outline.
- Bars 20 tall with the count inside: `16 / 16` in ground colour on green, `13 / 40` in grey on track.

### 2.8 Rooms that are dark in both modes (M)
Legendary, Max, role-play and paywall screens are full-bleed colour or black and use "always light" tokens, so the mode does not touch them. https://mobbin.com/screens/e52bc77d-9401-408c-bb79-f6cde9508597 , https://mobbin.com/screens/ff820a71-8379-461d-bd3e-ee50e8662067

- Role-play chat: ground `#1E123D`, border `#5F5980`, their bubble filled `#38315C`, **your** bubble unfilled, tip panel `#36295C` glued under your bubble inside the same outline. Primary is white with a lavender lip and a ground-coloured label.
- Same geometry as everywhere else: 2 pt outline, 44 + 4 button, same tail.

---

## 3. The press model

| State | Face | Lip | Colour | Evidence |
|---|---|---|---|---|
| Rest, filled | 0 | 4, solid, same radius as the face, offset straight down with no blur | role face and lip | M, P |
| Rest, outlined or white | 0 | 2 px border + 2 more at the bottom | border colour | M, P |
| Hover (mouse only) | 0 | unchanged | filled `brightness(1.1)`, outlined or white `brightness(0.9)`, on a coloured room `opacity(.8)`; 0.2 s | R: `#93D333` to `#A3E738`. P |
| Pressed | down 4 (filled) or 2 (outlined) | gone | same colour, no darkening | P. Mobbin caught one: a white button at 46 tall with no lip; its `#E5E5E5` is the hover tint, white x 0.9 (`web-super-remind-selected.webp`) |
| Disabled | **down 4, identical to pressed** | gone | fill border-grey, label muted | R, M on iOS and web; P: pressed and disabled are literally one rule |
| Loading | up, full colour, lip on | 4 | label swapped for three dots, 1.2 s loop, one dot full while the others are .25 and .5 and at 80% size | M, P |
| Selected (options, tiles, toggles) | 0 | unchanged | only border, lip, fill and label recolour. It does not stay down | R, M |
| Used up (matched pair) | 0 | unchanged | label and number drop to border grey, border stays, three green sparkles once | M |

Proof in numbers, iOS light flow already on disk: enabled Continue is y 2262 to 2405 px (132 face + 12 lip), disabled is y 2274 to 2405 (132, no lip). Same bottom edge, top 12 px (4 pt) lower. Web: enabled 847 to 897 css, disabled 851 to 897. The label drops with the face.

Timing: the lip has its own transition variable, but nothing in the stylesheets or scripts I read sets it, so on those pages the press is an instant snap both ways. Lazy-loaded lesson pages may set it; I did not check them. The native app's press cannot be timed from stills. The safest match to the feel: down with no delay, up fast.

**The consequence worth copying.** Press Continue and it goes down and turns grey in the same instant, and stays down while the next step arrives. It rises again when it is ready for you. The user reads one physical event, not "tap, then a disabled state".

Sizes (web, P + M): default 50 tall (46 + 4), 16 side padding, radius 16 on controls, label 700 15px, 0.8px tracking, line height 1.2, capitals, no wrapping. Small 32 tall radius 8. Icon-only 48 square radius 12. iOS: 48 tall (44 + 4), radius 12.

---

## 4. Motion: what the strips and the recording say

### 4.1 Frame interval
Strip frames are **250 ms apart**. The files do not say so; it comes from lining the strips up with the 1-per-second contact sheet (t=21 falls between strip-12 frames 2 and 3, t=24 just after frame 14: 11.7 frames in 3 s).

### 4.2 Strip 11, the greeting (`_strip11-numbered.png`)

| Frame | ms | What is on screen |
|---|---|---|
| 1 | 0 | Mascot idle. A speck of bubble at the tail tip: the bubble grows **from the tail**, not from its centre |
| 2 | 250 | Bubble full size and **empty**. Mascot already mid-blink with his wing up: he starts moving with the bubble, not after the text |
| 3 | 500 | Text complete, mouth open |
| 3 to 8 | 500 to 1750 | Holds. The wing keeps waving, about 31 css px of travel, roughly 1 to 1.25 s per wave. He never freezes while a line is up |
| 9 | 2000 | Continue pressed: bubble and text fade together as one object, about 35% left. Mascot is back in neutral, mouth shut |
| 10 | 2250 | Already in the next gesture (jump, confetti) |

### 4.3 Strip 12, question to question (`_strip12-frames1-7.png`, `_strip12-frames8-14.png`)

| Frame | ms | What is on screen | Measured |
|---|---|---|---|
| 1 | 0 | new bubble arriving, empty | 0.91 of full height |
| 2 | 250 | 24 of 27 characters in; bubble was already its final width | |
| 3 | 500 | the content block sliding in from the right, all rows together, no stagger | +73 css px, 58% opacity |
| 4 | 750 | settled | 0, 100% |
| 10 | 2250 | last still frame before Continue | |
| 11 | 2500 | leaving to the left; the bubble is nearly gone while the content is still half there | -99 css px, 41%; bubble 6% |
| 12 | 2750 | empty stage: bar, mascot and footer only | |
| 13 | 3000 | next bubble full size, 2 characters | |
| 14 | 3250 | line complete, next options just entering | about 10% opacity, +180 to 190 px |

Frame `08-between-screens.png` catches the bubble at 0.565 scale with its left edge pinned (uniform scale, origin at the tail side), border at reduced opacity, and the progress bar at 64.2%, part way from 61.3% to 74.2%. So the bar advances during the empty beat, not on the press.

### 4.4 The numbers behind it (P, matching the above)

| Move | Value |
|---|---|
| Bubble in | scale 0 to 1, 300 ms, origin left (side tail) or bottom (tail underneath) |
| Text | starts 300 ms after the bubble, 2 characters every 10 ms. 30 characters take 0.15 s, 100 take 0.5 s |
| No reflow | an invisible full copy of the line sits in the bubble from the start, so it is final size before the first letter |
| Line changes while he is on screen (his reply) | swaps at once, not typed |
| Bubble out | opacity 1 to 0, 300 ms |
| Content in / out | 200 px and opacity, 400 ms ease-in-out. In from the right, out to the left; back reverses both |
| Mascot from centre stage to the corner | 700 ms ease-in-out, one continuous move, 160 px tall in the centre, 105 px in the corner |
| Panel up from the bottom | from 100% below, 200 ms, `cubic-bezier(.35,1.8,.35,.83)`: it overshoots, then sits. The rule is published but its owner is not named in what I read; the feedback band is the likely user (I) |
| Fades and small rises | 300 ms; rise 20 px |
| Reduced motion | slides and bubble pop are switched off, content still changes |

Press to next question fully in place: about 1.3 s, and something moves in every quarter second of it.

### 4.5 Order of play, to rebuild

1. Press. Button down and grey (0 ms).
2. Bubble fades (0 to 300), content slides out left (0 to 400), slightly behind it.
3. Mascot does a small action with the pencil. Bar fills.
4. New bubble pops out of him (300), text writes (about 150).
5. If it is a statement, the button pops up green now. It does not wait for step 6.
6. Content slides in from the right (400).
7. If it is a question, the button waits. Pick an option: he answers in the same bubble, button pops up.

### 4.6 Pace of the whole run (1 fps sheet)

Hello t=4, press at about 5.7; second line press at 7.7; mascot fetches clipboard, **2 s, no press needed**, t=8 to 9; first question t=10 to 13; why t=14 to 16; how much t=17 to 20; what you can achieve t=21 to 23; daily goal t=23 to 28; reminder t=29 to 33; where to start t=34 to 36; two mascot lines back in the centre t=37 to 40; loader with a tip t=41 to 44; first exercise t=45. **41 seconds from hello to doing the thing**: seven screens with a bar, and five mascot-only beats around them (three before, two after).

### 4.7 The progress bar tells a kind lie

Fill after each step, measured on web light (M) and in the recording (R): 9.8, 22.7, 35.5, 48.4, 61.3, 74.2, 87.1%. The first screen already shows 10% done, and the other 90% is cut into **seven equal steps of 12.86%**, one per screen. The last screen sits at 87%; you never see it full.

---

## 5. The web app

### 5.1 Shell (M, 1512 px window)

| Region | Geometry (css px) |
|---|---|
| Sidebar | 256 wide, fixed, 2 px right border, logo at x32, y46 |
| Nav item | 222 x 52, x16, pitch 60, radius 12, 32 px icon, label 15 bold caps at x84 with tracking. Rest `#777777`, dark `#DCE6EC` |
| Nav selected | 2 px border, tinted fill, blue label. **No lip**: it is a place, not a button |
| Nav hover or open | fill `#F7F7F7`, no border (dark `#202F36`, inferred from option hover) |
| Centre column | 592 wide |
| Right column | 368 wide, 48 gap. Whole block (592 + 48 + 368) is centred in what is left of the sidebar |
| Right column top | four counters in one row, then cards 16 apart |
| Card | radius 16, 2 px border, content about 20 in from the outer edge, title 19 bold left, action link 15 bold caps right, row title 17 bold |
| Unit banner | 592 x 90, radius about 13, sits 48 from the top |
| Disc | 70 x 65, same as the phone. Active ring 98 outer, 8 thick, track in border colour, arc in unit colour |
| Start flag | 80 x 45, ground fill, 2 px border, radius about 12, caret down, label in the unit colour (newest). The 2023 build filled it solid |

The phone's bottom tabs become the sidebar; the phone's sheets and stat pages become the right column. The path itself is the same size on both.

### 5.2 Lesson on a desktop (M)
https://mobbin.com/screens/d063716e-502e-45cc-9df9-1f8bd384b919 , https://mobbin.com/screens/57d8a623-53e8-4b60-96c5-4d87a6271a64

- Sidebar gone. Top line 1000 wide, centred: X at its left end, bar 16 tall, counter at its right end, bar centre 66 from the top.
- Content **600 wide**, centred. Prompt 32 bold, left aligned to that column.
- Footer 140 tall, 2 px rule, contents 920 wide: Skip 150 x 50 at the left, Check 150 x 50 at the right. A quiet text option can sit between them.
- Answer rows 600 x 60, gap 8. Picture or character cards 144 x 220, gap 8. Word tiles 50 tall, 8 gap, radius 12. Answer lines are 2 px rules 60 apart.
- Feedback recolours the whole footer band, at the same height and in the same place (stills cannot show whether the colour slides up). Nothing else shifts: an 80 px white disc with a tick lands where Skip was, 24 bold heading beside it, Continue lands within 2 px of where Check was. The pointer never travels.
- Combo: the bar changes colour with "7 in a row" in 15 bold caps above it, plus one expanding ring at the tip of the fill.

### 5.3 Number badges (M)

30 x 30, radius 8, 2 px border, 15 bold digit. In a row it sits 18 from the left edge, vertically centred on the face, and the label is centred in the row. On a card it sits bottom right, about 24 in. It takes the option's state colours (rest border grey and muted digit, selected `#84D8FF` and `#1899D6`, correct green, used up pale). Pairs run 1 to 5 down the left and 6 to 0 down the right. None of the phone shots show badges.

### 5.4 Onboarding on a desktop (M)
https://mobbin.com/flows/849942d8-918e-4bb8-8a73-591eb2859d5f , `webonb-01..13.webp`

| Part | Geometry (css px) |
|---|---|
| Bar | 1000 x 16, top 42, back arrow 16 to its left in muted grey |
| Mascot | 84 x 103 (corner), 124 to 151 wide, about 160 tall (centre stage) |
| Bubble | 2 px border, radius 12, 52 tall for one line, 12 x 16 padding; newest build sets 20/24 type |
| Options, two columns | 364 x 78 each, gap 16 (744 total), glyph 40, label 17 bold |
| Options, one column | 484 x 62, gap 16 |
| Big choice cards | 484 x 134, gap 16, 48 to 60 px picture, title + line |
| Benefit list | rows about 130 apart, about 430 wide, quiet 2 px rules, no boxes: not pressable, so no outline |
| Footer | 148 tall, 2 px rule, Continue 163 x 50 at the right |
| Greeting | bubble above the mascot, tail underneath, both exactly centred, nothing else but the footer |

Below 700 px it becomes the phone layout: button full width, 16 padding (P for the breakpoint and padding, I for the rest; no narrow web shot exists on Mobbin).

### 5.5 Forms and errors (M)

- Column 375 wide, centred both ways. X top left at 30, 30. One outlined "log in" button top right.
- Field 375 x 48, radius 12, 2 px border, fill `#F7F7F7` (dark `#202F36`), **no lip**, 12 gap, placeholder in the field and no label above. Focus: border turns blue, nothing else.
- Error at form level: one line, 17 regular, in `#EA2B2B`, left aligned under the fields, about 30 above the button. The column re-centres, so fields rise and the button drops a little. The fields keep their value and the button stays live. https://mobbin.com/screens/3a1b7180-a771-4a62-b34e-2230f9b30a06
- Error on one field: 3 px red border, red text inside, same line under it, main button goes disabled. https://mobbin.com/screens/9b9dd368-1cd3-40ae-8918-8401f8ea94a9
- Submitting: fields lose their border and dim, button shows the three dots. https://mobbin.com/flows/65ea5f1c-ba09-44ae-9a88-1b4f9a5778e4
- **A wrong answer never paints your choice red.** On phone and web, light and dark, the chosen card stays in its selected blue; only the footer or sheet says it was wrong and gives the answer.

### 5.6 Controls (M)

| Control | Geometry (css px) | Dark |
|---|---|---|
| Toggle | track 56 x 24 pill; thumb 30 x 32 rounded square, radius 8, 2 px border, 4 at the bottom, hanging 4 outside the track top and bottom | thumb is ground-coloured with a `#49C0F8` outline when on, `#37464F` when off |
| Select | full width x 50, 2 px border, 4 bottom, radius 12, 15 bold caps, chevron | same, border `#37464F` |
| Side menu row | 50 tall, radius about 12, current row is a solid border-grey pill | `#37464F` |
| Selected small button ("high fived") | same outlined button, border, lip and label in selected colours | `#3F85A7`, `#1899D6` |

The toggle is the best small example of the system: even a switch has a lip, because you can press it.

### 5.7 Layers (M)

- Dialog 480 wide, radius 16, ground fill, no border, no shadow, title 23 bold, scrim black 40%. Close is a 35 px round button straddling the top right corner. Order: picture, title, field, one full-width button. https://mobbin.com/screens/7f2d5fec-9f4d-4180-b55c-271cfeee9658
- In dark the dialog is the **ground colour**, not the raised one. The scrim makes the page darker than the dialog, and that is the whole elevation. (R, t=51)
- First-time tip, two forms. Light: scrim over the page but not the sidebar, a round hole of clean page around the counter being explained, a callout hanging off it with a bold line and a plain line, no button (https://mobbin.com/screens/bd51f8aa-9e78-4438-96c2-3708e230e13e). Heavier: the same hole plus a centred dialog with one blue button (R, t=50 to 51).
- Menu or popover: ground fill, 2 px border, radius 12 to 16, small caret. No shadow. https://mobbin.com/screens/d4f588de-20fe-4238-a33f-de2ed2857488
- Lesson popover on a disc: solid unit colour, title, "Lesson 1 of 6", white button with a lip.
- Bottom band for one-off news: full width, square, white, picture left, two buttons right. https://mobbin.com/screens/eab8ed82-5d8c-4eb0-8ef0-dbafe61e0d0c

---

## 6. Type, in three sizes

| Size | iOS (pt) | Web (px) | Used for |
|---|---|---|---|
| Large, bold | 23 | 24 (prompt and page title 32) | prompts, section titles, the feedback word |
| Middle | 19, bold for things you pick, regular for things you read | 20 (onboarding options 17) | options, bubble, card titles, body |
| Small, bold, capitals, tracked | 15 | 15 | buttons, eyebrows, tabs, counters' labels, links |

Plus one numeral size when a number is the whole screen (about 124 pt). That is nearly the entire app. Sizes are from cap heights, so allow half a point.

---

## 7. Corrections to our own notes (`docs/refs/duolingo-onboarding/NOTES.md`)

- "The text fills over roughly 300 ms, then his wing lifts over the next 700 ms": the bubble pop takes the 300 ms, the text only about 150 ms, and he starts moving **with** the bubble.
- "No back": there is a back arrow at the left of the bar on every web question. It is muted grey and our crops cut it off. The recorded iOS frame has none on question one and the bar spans the full width.
- "The bubble empties and the content swaps": the content also travels 200 px, and the direction carries meaning (left is onward).
- "Ours is a flat fill on a tinted shadow" is the old look. The lip is the mechanism that makes the rest work.

## 8. What not to copy

- The muted text step for anything that has to be read (2.75:1).
- White on bright green and blue in light mode (2.1:1, 2.4:1). Pick our accent so its label passes, or use the dark-mode trick in both modes.
- Hearts, ads and the "every mistake costs" dialog.

## 9. Not found

- No iOS dark shot on Mobbin of: settings, a text field, a wrong-answer sheet, a bottom sheet with a grabber, a dialog, a selected (not yet checked) option. The web dark shots and the recording cover settings, fields, wrong answer, dialog and selected; the tokens are shared, so those are safe to carry over. A dark grabber sheet is not covered anywhere.
- No frame of the native app mid-press, and no native press timing. The web rule is exact; the native feel (and its haptic) is not measurable from stills.
- Focus rings for keyboard users did not appear in any shot.
- Tablet widths (700 to 1080) are not on Mobbin.
- No Mobbin access, limit or credit errors came up. 15 searches were made (10 screen, 5 flow), 142 stills kept.

## 10. Source index

| What | Mobbin | Local (`mobbin/dark-web/`) |
|---|---|---|
| iOS dark, six screens | flows/cd52b4ce-5ba2-4c14-9c42-e1f6eba8e268 | `ios-dark-01..06.webp` |
| Web dark, newest: settings light and dark, home, lesson, league, profile | flows/70e26806-cd0a-42ac-b09a-9554686d6eeb | `webdark-a1..a6.webp` |
| Web dark, 2023: launch band, home, practice | flows/19854017-82f1-4013-9b0b-aa0cb0d3f53d | `webdark-b1..b4.webp` |
| Web dark, 2023: account settings, fields, toggles | flows/3a498469-4cbe-4f88-830a-614329a1529c | `webdark-c1..c5.webp` |
| Web onboarding, newest | flows/849942d8-918e-4bb8-8a73-591eb2859d5f | `webonb-01..13.webp` |
| Web lesson start to finish | flows/32a7ef04-1040-4203-9b85-723679d0894f | `weblesson-01..19.webp` |
| Web first lesson, 2023 | flows/3a5e8505-eadc-40a8-87d3-0590af6a1c54 | `webfirst-02..26.webp` |
| Web sign-up, all field states | flows/65ea5f1c-ba09-44ae-9a88-1b4f9a5778e4 | `webprof-02..07.webp` |
| Disabled then enabled then loading, same dialog | screens/8335d0d0-f4a5-4577-aefb-8353ec0037c1 and screens/7f2d5fec-9f4d-4180-b55c-271cfeee9658 | `web-invite-modal-loading.webp`, `-ready.webp` |
| Recording | n/a | `/home/user/ethos/docs/refs/duolingo-onboarding/` |

Links are `https://mobbin.com/` plus the path shown.
