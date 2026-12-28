# Duolingo's design system, settled

One page to build from. It replaces the token and geometry sections of the nine area specs in this folder. Where they disagreed I measured the images again, and section 15 says what won. Copy the system, never the drawings, characters, logo, colours or sentences.

- **Units:** pt on a 393 x 852 screen. On a phone, 1 pt = 1 CSS px. On the 402 pt phone, side margins stay 16 and widths grow (361 becomes 370).
- **Accuracy:** edges 0.3 pt, radii 0.4 pt, type sizes 1 pt, colours 3 per channel. Hexes are the clean values; many captures are tinted (white reads `#FFFDFE`, `#E5E5E5` reads `#E7E4E7`, `#58CC02` reads `#5ACD05`).
- **Evidence:** I ran one script over 1,934 full-size images. 719 have a full-width raised button (720 buttons). Where this page says "of 720", that is the count.
- **Builds:** Jul 2024, Dec 2024, Dec 2025, May 2026. The newest wins unless it lacks the state.
- **Proof:** `research/system-recipe.html` and `.png` render the CSS in section 14 at 3x. Buttons, rows, switch and disabled states measure the same as the real thing.

---

## 1. The system in ten rules

1. **A lip means press me, and something happens here.** Flat means read, type, or go somewhere. Section 12 tests this.
2. **There are two heights, not five states.** Up = available. Down = pressed, disabled, busy or spent. The bottom edge never moves.
3. **Colour says which kind of down it is.** Live colour = being pressed. Live colour with dots = busy. Grey = not available.
4. **Selected is still up.** It changes colour, never height.
5. **One outline: 2 pt `#E5E5E5`.** No shadows, no blur. A sheet is lifted by dimming the page behind it.
6. **One button line.** Bottom edge 50 above the screen bottom, or 106 when a text action sits under it. 593 of 720 buttons end on one of those two lines.
7. **Green moves a lesson or the onboarding forward. Blue does everything else.** Red only for a wrong answer or a deletion you chose.
8. **Every state colour is a set of three:** pale fill, mid line, deep ink.
9. **Information has no box.** Values, lists and goals sit straight on white. Boxes are for keys, and for a few read-only cards with an even line.
10. **A key moves in one frame. Only things that were not there a moment ago bounce.**

---

## 2. Colour roles

### Neutrals

| Role | Light | Dark | Use |
|---|---|---|---|
| Ground | `#FFFFFF` | `#131F24` | page, sheet, dialog, key faces, tab bar |
| Raised | `#F7F7F7` | `#202F36` | field fill, locked panel, hint bubble. In dark also selected, correct and wrong fills |
| Line | `#E5E5E5` | `#37464F` | every border, lip, divider, track, disabled face, locked shape |
| Quiet line | `#F2F2F2` | `#202F36` | divider between sections on a root tab only |
| Mute | `#AFAFAF` | `#52656D` | disabled label, placeholder, chevron, X and back, section labels in settings |
| Label | `#9D9D9D` | `#52656D` | caps section labels and counts on root tabs (Dec 2025 on) |
| Body | `#777777` | `#DCE6EC` | second lines, sheet body |
| Ink | `#4B4B4B` | `#F1F7FB` | titles, rows, typed text |
| Dim | black 40% | black 40% | sheets, coach marks, More menu |
| Dim, under a drop-down | black 50% | not seen | only below the panel; the bar stays lit |

### Action pairs (face / lip)

| Role | Light | Dark | Label |
|---|---|---|---|
| Go: check, continue in a lesson, onboarding, sign-up steps | `#58CC02` / `#58A700` | `#93D333` / `#79B933` | white; dark mode `#131F24` |
| Act: everything outside a lesson | `#1CB0F6` / `#1899D6` | `#49C0F8` / `#1899D6` | white; dark mode `#131F24` |
| Stop: wrong answer, delete | `#FF4B4B` / `#EA2B2B` | `#EE5555` / `#D84848` | white |
| Notice: skipped, no blame | `#FFC800` / `#E5A800` | not seen | white |
| Gold, hard mode | `#FFC800` / `#FFB100` | same | `#8D4300` |
| Gem packs | `#9069CD` / `#6F4FA2` | not seen | white |
| Super on white | `#3C4DFF` / `#4021EB` | n/a | white |
| White on colour | `#FFFFFF` / white at 70% (50 to 80% seen) | same | the ground's own colour |

Delete sheets in the newer component use lip `#C93A36`. One red pair is enough for us.

### State sets (fill / line and lip / ink)

| State | Light | Dark |
|---|---|---|
| Selected | `#DDF4FF` / `#84D8FF` / `#1899D6` | `#202F36` / `#3F85A7` / `#1899D6` |
| Correct | `#D7FFB8` / `#A5ED6E` / `#58A700` | `#202F36` / `#5F8428` / `#79B933` |
| Wrong | `#FFDFE0` / `#F9A4A6` / `#EA2B2B` | `#202F36` / not seen / `#EE5555` |
| Notice | `#FFF5D3` / none / `#CD7900` | not seen |

A selected **icon** is `#1CB0F6`; selected **text** is `#1899D6`.

### Topic colours

Streak `#FF9600`. Result and XP `#FFC800`. Accuracy `#58CC02`. Time, gems, freeze `#1CB0F6`. New word `#CE82FF`. Unread and new `#FF4B4B`. On the path each unit owns one colour and its lip is that colour x 0.8 (`#58CC02` gives `#46A302`), darker than the button lip.

### Contrast: do not copy

White on green 2.1:1, white on blue 2.4, mute on white 2.2, mute on the disabled face 1.7. Pick accents whose label passes 4.5:1, or use their own dark-mode fix (a ground-coloured label, 9.3:1). Keep Mute for disabled things and darken any grey text that must be read.

---

## 3. Type scale

DIN Next Rounded to 2025, Duolingo Sans from 2026. Same sizes in both. Match the cap height, not the number, in another font.

| Role | Size / line | Weight | Where |
|---|---|---|---|
| Giant numeral | about 128 (91 tall) | heavy | streak |
| Splash | 53 / 64 | bold | one frame after a lesson |
| Celebration headline | 30 / 38 | bold | result, quests, "day streak", in the topic colour |
| Tab title | 25 | bold | root tabs, left at x 24 |
| Title | 23 / 32 in sheets and centred beats, 23 / 28 on full pages | bold | exercise prompt, sheet, empty state, form question |
| Row | 19 / 24 | bold if you press it, medium if you only read it | options, settings rows, nav title |
| Body | 19 / 28 | regular | sheet text (`#777777`), mascot bubble (`#4B4B4B`) |
| Small bold | 16 to 17 | bold | shop rows, stat bar numbers, toast |
| Key label | 15, capitals, about 0.8 tracking | bold | keys, text actions, section labels, tabs |
| Note | 15 / 22 to 24 | regular | helper lines, legal, right side of an option |
| Chip | 13, capitals | bold | tags, streak label over the bar |
| Tab on a stat card | 11, capitals | bold | stat cards only |

Three sizes do nearly everything: 23, 19 and 15. One phrase per title may take a colour, never two.

---

## 4. Page geometry

| Part | Value |
|---|---|
| Side margin | 16 in lessons, onboarding, hubs, modals, sheets. 24 on root tabs and for the path banner |
| Safe area | top 59, bottom 34 |
| Lesson and onboarding header | bar centred at y 87 in onboarding, y 96 in lessons. X or back 22 wide at x 17. Bar from x 64 |
| Modal header | 48 tall (59 to 107), 2 pt line at 107, title 19 bold centred at y 84, X or back at x 17 |
| Root tab header | title 25 bold, baseline y 90. Coloured heroes end at y 257 with a hard edge |
| Stat bar on the path | 52 tall, centre line y 84 |
| Tab bar | 95 in all: 2 line + 59 + 34 |
| **Footer, one action** | key at y 754 to 802: 48 tall, 50 below it (16 + 34) |
| **Footer, two actions** | key at y 698 to 746, second action centred at y 777 in the bottom slot. Slots are 48 with 8 between |
| Footer shelf | a 2 pt full-width line 16 above the enabled key (y 738), 20 above the disabled one. Shown only when content scrolls under it |
| Keyboard up | key rides 34 above it on sign-up text steps |
| Spacing steps | 8, 12, 16, 24, 32, 48 |

Gaps between stacked keys: lesson options and hub rows 8, onboarding options and shop rows 12, big choice cards 11 to 12, drop-down rows 16.

---

## 5. The button family

### Geometry

| Key | Size | Lip | Radius | Label |
|---|---|---|---|---|
| **Primary** | 361 x 48 = 44 face + 4 lip | 4, darker solid, same shape shifted down | 12 | 15 bold caps, centred on the face |
| **Secondary** (outlined) | 363 x 49 = 2 + 43 + 4 | bottom edge 4 (some screens 2 + 42 + 5) | 12 | ink, blue, or red for delete |
| **Square beside a primary** | 50 to 55 x 48 to 49 | bottom edge 4 to 5 | 13 | icon; gap 7 to 15, the primary narrows |
| **Small, in a row** | 32 tall = 28 + 4, width to fit (41 for an icon) | 4 | 8 | 13 to 15 bold caps |
| **Icon key** (channel on or off) | 30 x 32 | bottom edge 4 | 8 | icon 14 to 18 |
| **Text** | 48 slot, no shape | none | none | 15 bold caps in the accent; red only for leaving or cancelling |
| **Mic** | 80 x 80, widens to 177 x 80 (2026: 171 x 78) | **6** | 18 | glyph, then 8 or 9 white capsules |
| **Speak dock** | 210 x 72 | 6 | 12 | icon over caps label |
| **Path node** | 70 x 65 ellipse | **8** | n/a | icon |
| **Story tile** | 113 x 118 | 5, darker shade of the tile | 19 | none |

**The lip grows with the object:** 2 on outlined rows, 4 on a 48 key, 6 on an 80 key, 8 on a node.

### States of the primary key

| State | Face y | Lip | Face | Label |
|---|---|---|---|---|
| Rest | 754 to 798 | 798 to 802 | accent | white |
| Pressed | 758 to 802 | gone | **same accent, not darker** | rides down 4 |
| Disabled | 758 to 802 | gone | `#E5E5E5` | `#AFAFAF` |
| Pressed, screen is leaving | stays 758 to 802 | gone | turns grey on release, fades out with the page | |
| Busy, short | two versions: up with lip (friends page, 2025), or down (purchase and promo code) | | accent | three white dots, 8 across, 16 apart |
| Busy, purchase | 758 to 802 | gone | light | grey words that change, 25 ring at the right |
| Done, can undo | up | yes | white, outlined | green words or tick |
| Done, cannot repeat | down | gone | white, even 2 line | grey words, past tense |
| Counting down | 758 to 802 | gone | `#E5E5E5` | seconds in the label |

For us: busy is **down**. That fits rule 2; the raised version contradicts it.

### Variants

| Variant | How it differs |
|---|---|
| Destructive | `#FF4B4B`, only when you asked to delete. If the app is asking you to stay, staying gets the big blue key and leaving is red text |
| Premium | same box. White face on dark, navy label `#010438`. On white screens, indigo or purple with a pale diagonal sheen |
| White on colour | same box. Lip is white at 70%, never grey |
| Locked | a disabled key that says so. A locked **row** you can still open keeps its lip and only loses its colour |
| Mouse hover | filled: brightness 1.1. Outlined: 0.9. No movement |

---

## 6. Option rows and tiles

| Piece | Outer size | Edge | Radius | Gap | Label |
|---|---|---|---|---|---|
| Lesson option | 361 x 52 | 2, bottom 4 | 12 | 8 | about 18 regular, centred |
| Onboarding option | 361 x 56 (flag or value), 60 (icon) | 2, bottom 4 | 12 | 12 | 19 bold, left |
| Onboarding big choice | 363 x 117 | 2, bottom 4 | 13 | 11 | 19 bold + two lines of 15; 60 pt picture |
| Goal row | 361 x 62 | 2, bottom 4 | 12 | 12 | 19 bold left, 15 regular right |
| Hub row | 361 x 69 | 2, bottom 4 | 12 | 8 | 19 bold; art cut by the bottom edge |
| Shop row | 361 x 110 | 2, bottom 4 | 10 to 11 | 12 | 16 bold; one word or price at the right carries the state |
| Pair tile | 169 x 72 | 2, bottom 4 | 12 | 16, columns 24 | about 18 regular |
| Word tile | text + 28 wide, 44 tall | 2, bottom 5 | 13 | 7 | about 18 regular |
| Picture tile | 171 x 221 | 2, bottom 4 | 13 | 20 | 17 to 19 regular |
| Avatar or cosmetic tile | 112 to 115 x 125 to 141 | 2, bottom 4 | 16 | 12 | under or inside |
| Swatch | 58 x 59 | 2, bottom 4 | 14 | 12 | none |

| State | What changes | Height |
|---|---|---|
| Rest | white, `#E5E5E5`, `#4B4B4B` | up |
| Pressed | nothing but position: down 2 | down |
| Selected | the Selected set | **up** |
| Correct | the Correct set, two or three small sparkles | up in pick-then-check, down in tap-to-answer |
| Wrong, pick then check | stays selected blue; only the panel says wrong | up |
| Wrong, where the exact part is known (pairs, word tiles, tap-to-answer) | the Wrong set | up or down |
| Spent | white, even 2 line, `#AFAFAF` text | down |
| Used word slot | solid `#E5E5E5`, same width, 3 lower, no line | down |
| Locked | grey art and words, lip stays if it opens something | up |
| Buying option | even line, no lip; selected = 4 pt coloured ring + 24 to 26 tick disc on the corner | flat |

**Dependent rows** go `#AFAFAF` and stay in place. **Multi-select** adds a 30 x 30 box, radius 8, 2 line, at the right; ticked is solid `#1CB0F6` with a white tick. The box has no lip because the row has it.

---

## 7. Bubbles and popovers

| Piece | Fill and edge | Radius | Pointer | Notes |
|---|---|---|---|---|
| Mascot bubble, beside him | white, even 2 line | 12 | 13 to 14 sideways, 17 tall, part of the outline | at x 136, 17 padding, 19 regular, line pitch 27; one line 56, two lines 83 |
| Mascot bubble, above him | same | 12 | down, about 12 | centred; text left aligned |
| START label on the path | white, even 2 line + 2 white outside | 12 | 20 x 9 | 82 x 44; caps in the unit colour; bobs about 7 |
| Path popover | unit colour, no line | 16 | 16 x 8 | 341 wide, always centred; only the pointer moves; 15 to 16 padding; no dim |
| Path popover, locked | `#F7F7F7`, even 2 line | 16 | same | grey words say what unlocks it; flat 44 key |
| Word hint | `#F7F7F7`, even 2 line | 12 | 16 | 47 tall rows |
| Coach mark | white, no line, over 40% dim | 10 to 12 | 16 x 11 | light the real thing through a hole; no Next button |
| Field error | solid `#FF4B4B`, white 15 bold | 10 | 15 x 7 | aims at the field's own alert icon |

Nothing in this table has a lip. In onboarding the bubble **resizes to the line**; its left edge and pointer stay put.

---

## 8. Progress bars

| Part | Value |
|---|---|
| Height | 16 in lessons and onboarding, 20 on tabs, 24 on celebration cards, 28 on an award page |
| Shape | full pill, track `#E5E5E5`, fill one flat colour, fill never narrower than its height |
| Highlight | white at 20%, 3 to 4 below the top, about a quarter of the bar's height. Onboarding 4.7 tall, inset 8. Newest lesson 3 tall, inset 4. Build 4 tall, 3 down, inset 8 |
| Count | 15 bold centred on the whole bar, `#9D9D9D`, white with a 2 pt outline in the fill colour once the fill reaches it |
| Milestone stops | 24 round discs set into the 16 bar |
| Speed | lesson 260 ms, results page 1000 ms, no overshoot; the ring at the tip waits for the fill to land |
| Streak label | 13 bold caps riding on the end of the fill, from 2 in a row; orange from 5 |

---

## 9. Sheets, dialogs, panels, toast

| Piece | Geometry |
|---|---|
| **Sheet** | full width, white, top radius 16, no line, no shadow. Grabber 36 x 5 `#AFAFAF`, 6 from the top. Page dimmed 40% including the status bar |
| Sheet stack | 48, picture 110 to 145 tall, 16, title 23/32, 16, body 19/28 with 32 side margin, 32, key 48, 8, text action 48, 16, home bar 34 |
| Title pitch | 32 in sheets, 28 on full pages. Measured on five sheets and one page |
| Full state | same slots, no dim. Picture 140 to 150 tall from about y 270 |
| **Answer panel** | full bleed, square corners, no line. 158 tall for a verdict, 221 with a line of text, +56 for a second key. Covers, never pushes. Slides up **behind** the key |
| **Drop-down** | square corners, a 2 line with a 13 x 7 notch at the thing you tapped; bar stays lit, 50% dim below |
| **Toast** | white card 363 x 70, even 2 line plus a 4 lip, radius 17, 17 bold left aligned; 17 above the panel, or 35 from the bottom |
| **Dialog** | almost never on iOS. On desktop 480 wide, radius 16, one full-width key |
| Native alert | only where iOS insists: permission and purchase. Their unknown-error, block and report dialogs are native and look like another app. Do not copy |

Two sheet styles exist: square with no grabber (2024) and rounded (2025). Build the rounded one.

---

## 10. Tab bar, list rows, inputs, switches

| Piece | Geometry and states |
|---|---|
| **Tab bar** | equal columns, no labels. Icons about 28, always full colour. Selected: 44 x 44 tile, radius 10, 2 line `#84D8FF`, fill `#DDF4FF`, **no lip**. Unread: 8 red dot with a 2 pt gap cut from the icon |
| **Settings row** | 56 tall, no box, no divider, no icon. 19 bold at x 16, 10 x 17 chevron `#AFAFAF` ending at x 374. Second line 15 regular, row 84 |
| **Joined list** | container with an even 2 line, radius 15 to 16, rows 60 + 2 line. Chosen row: Selected fill edge to edge, no lip |
| **People row** | 72 tall, no box. Avatar 48. Your own row is a full-width band in your state's colour |
| **Field** | 57 tall (50 in settings, 97 for a joined pair), fill `#F7F7F7`, even 2 line, radius 12, 19 regular at x 37 |
| Field focus | caret only on iOS, blue line on the web. Ours should colour the line |
| Field error | line `#FFB2B2` + alert icon + either a red 15 line under it or the red bubble. Fill and text stay as they are |
| Field accepted | small blue tick at the right |
| **Switch** | 56 x 32. Rail 56 x 24, round. Knob 30 x 32, radius 8, white, 2 line and 4 at the bottom, 4 taller than the rail at each end. Rail, line and lip share one colour: `#E5E5E5` off, `#1CB0F6` on. Travels 26. While saving: three 8 pt dots in its place |
| **Checkbox** | 30 x 30, radius 8, no lip |
| **Tabs under a header** | 15 bold caps, 4 pt blue bar under the active half on a 2 pt grey line |

---

## 11. Stat cards, containers, badges

| Piece | Geometry |
|---|---|
| **Result card** | 99 x 83, gap 18.5, radius 17, even 3 line in its own colour, 21 coloured tab with 11 bold caps, white panel radius 14, 18 bold value. No lip |
| **Small stat** | 174 x 64, radius 15, even 2 line. On the profile: no box at all, icon + 19 medium |
| **Container** | even 2 line, radius 15 to 17.5 by screen. Build 16 |
| **Card on a coloured header** | white, no line, radius 12 to 16 |
| **Plan or offer card** | even 2 line, radius 12, one key inside is the only thing with a lip |
| Tag on a corner | about 120 x 25, radius 7, 13 bold caps, hangs over the top right edge by half its height, 2 pt white ring |
| Count badge | 22.7 disc, red, 13 bold white, centred on the corner |
| Unread dot | 7 to 8, red, 2 pt gap |
| **Any overlap** | 2 to 3 pt of the background colour separates the two things |

---

## 12. What is physical and what is flat

### The rule

> **A lip goes on something that acts or answers where it stands. Everything you read, type into, or use to go to another place is flat.**

"Every pressable thing has a lip" is close but wrong. Settings rows, tabs, league rows and text actions are pressable and flat, on purpose: they are places and links. "Nothing with a lip is dead" is nearly always true, and that is the half to keep without exception.

In pixels: a physical thing is thicker at the bottom than at the top. Outlined keys 2 against 4. Solid keys 0 against 4. Containers 2 against 2.

### Tested on 20 screens

Top edge / bottom edge in pt, measured with one script. "0 / 4" is a solid key.

| Screen | Physical | Flat | Holds? |
|---|---|---|---|
| [Practice hub](https://mobbin.com/screens/7bb8916e-d373-43c3-9614-70afaf9abfed) | rows 2 / 4, START key | hero card, headings, count badges | yes |
| [Shop](https://mobbin.com/screens/f3cdc366-655c-4833-85e3-67e8fc26d0e2) | whole rows 2 / 4 | headings, balance | yes |
| [Buying sheet](https://mobbin.com/screens/ed94a1ed-6551-4479-ad21-565a5b0c7917) | buy key 0 / 4 | **three options you pick, 2 / 2; chosen 4 / 4** | exception A |
| [Profile](https://mobbin.com/screens/e6a9e431-16cc-4e83-b42b-03aceaaf9fe1) | two keys 2 / 4 | stats, avatars, headings | yes; avatars open pages |
| [Quests](https://mobbin.com/screens/0b1b367c-1d8c-493f-8d77-d1d895ae613d) | nothing | goal card, bars, chests | yes: nothing here can be pressed |
| [League](https://mobbin.com/screens/aea875c3-ba2c-4a72-928c-1cef67817142) | nothing | rows, cups, **floating event badge** | exception C |
| [Reminders](https://mobbin.com/screens/ec850b9f-5407-470f-8d3c-548f4ac5c2df) | channel keys, switch knob 2 / 4 | rows, time value | yes |
| [Result](https://mobbin.com/screens/332ade08-19cd-4e37-8885-6b6493f71fa6) | blue key | stat cards 3 / 3 | yes |
| [Goal picker](https://mobbin.com/screens/e2891a87-9018-41a0-a755-cb0ed32913b7) | rows 2 / 4 | bubble; key is down and grey | yes |
| [Matching pairs](https://mobbin.com/screens/fef04cab-1e14-4875-99cc-f56f4f24e4ee) | live tiles 2 / 4 | spent tiles 2 / 2, top 2 lower, same bottom edge | yes, the clearest proof |
| [Path popover](https://mobbin.com/screens/fac0e197-2364-48f1-bc26-be8ddf392179) | banner, nodes, both keys | popover card | yes |
| [Out of hearts](https://mobbin.com/screens/6522b28a-d171-4fc9-82d0-c64516465147) | blue key | chosen offer 4 / 4, unaffordable card 2 / 2 | exception A |
| [Answer panel with toast](https://mobbin.com/screens/a1d54661-39f7-4ae3-a1d5-ec01bf9f5ccb) | both keys, **the toast 2 / 6** | panel, icons | exception B |
| [Streak](https://mobbin.com/screens/1755644a-3b98-4a8e-906f-0ef606e166eb) | nothing | stat tiles and calendar 2 / 2, message card | yes; its action is caps text |
| [Feedback list](https://mobbin.com/screens/238851d6-235c-47c5-b02d-aaa6da706664) | submit key | joined rows, chosen row | exception A |
| [Sign in](https://mobbin.com/screens/eb96eee5-600c-4dee-ad46-df97bbb64013) | sign-in key, three social keys 2 / 4 | field pair 2 / 2 | yes |
| [Course drop-down](https://mobbin.com/screens/96eb27fc-8ee5-44e1-91a0-d39d70415767) | nothing | score card 2 / 2, **course tiles** | exception C |
| [Friends feed](https://mobbin.com/screens/1c076459-8fc2-4c39-aae9-c9f7aa4dfccd) | like, share 2 / 4, liked still 2 / 4 | posts, sentence bubble | yes |
| [Avatar builder](https://mobbin.com/screens/50ba3e32-7cca-4c97-b757-cccdec716e76) | swatches and tiles 2 / 4, chosen too | preview, icon tabs | yes |
| [Onboarding choice](https://mobbin.com/screens/8888d91a-a97b-44e7-9c1e-08a75ced8b5c) | both cards, key | bubble, tag, bar | yes |

Fourteen screens follow the rule outright. Six show an exception, and they fall into three kinds:

- **A. Picking inside a sheet or a joined list is flat.** The choice is not the act; the key below is. Reasonable for a joined list. For separate cards it is a slip: the same cards in the goal picker and avatar builder do have a lip.
- **B. The toast has a lip and cannot be pressed.** The only dead thing with a lip in the newest build. A slip.
- **C. Pictures that act as buttons have no lip:** course tiles, floating event badge, app icons, collection art, avatars.

Also seen in the area specs: rows keep their lip after a verdict although they are dead, and one 2025 build shows a busy key still raised.

### The stricter rule to build

1. Acts or answers: **lip**. This includes picture buttons and offer cards.
2. Dead for any reason (disabled, busy, spent, unaffordable, answered): **down, no lip**.
3. Read, type or go: **flat, even line or no line**. Never a lip, toast included.
4. Selected: **up**, recoloured.
5. A lip never sits inside a lip. If a card holds a key, the card is flat.

---

## 13. Motion, in one table

From 60 fps clips (`motion-sound.md`), not stills.

| Thing | Timing |
|---|---|
| Key down, key up | one frame each. No easing, no scale, no darkening |
| Main mic key coming up | one frame to a quarter of its lip above rest, 67 ms to settle |
| Row selected | up first, colour 1 to 2 frames later, main key pops up in the same frame |
| Panel, sheet, whole screen | one spring, no overshoot, 400 ms, 90% there at 170. `cubic-bezier(.23,1,.32,1)` at 440 is close |
| Dim | 240 ms, and it finishes before the sheet starts at 350 |
| Things that appear | scale .89 to 1.08 to 1 in 215 ms; the next one starts at 183 |
| Mascot bubble | pops from its tail in 300 ms, then the line writes in about 150 |
| Results | 130 to 250 ms events with 280 to 580 of stillness; the key arrives last |
| Toast | holds about 4.4 s |

---

## 14. Core CSS

```css
*, *::before, *::after { box-sizing: border-box; }   /* without ::before and ::after the switch knob comes out 38 tall */

.key   { height: 44px; margin-bottom: 4px; border: 0; border-radius: 12px;
         background: var(--face); box-shadow: 0 4px 0 var(--lip); }                /* no transition */
.key:active, .key:disabled, .key[aria-busy="true"] { transform: translateY(4px); box-shadow: none; }
.key:disabled { background: var(--line); color: var(--mute); }

.row   { min-height: 54px; margin-bottom: 2px; border: 2px solid var(--line); border-radius: 12px;
         background: var(--ground); box-shadow: 0 2px 0 var(--line); }             /* reads 2 / 4, 56 in all */
.row[aria-checked="true"] { background: var(--sel); border-color: var(--sel-line);
                            box-shadow: 0 2px 0 var(--sel-line); color: var(--sel-ink); }
.row:active, .row.spent { transform: translateY(2px); box-shadow: none; }

.box   { border: 2px solid var(--line); border-radius: 16px; background: var(--ground); }   /* never a shadow */
```

Lay keys out with `gap`; in plain block flow the 2 or 4 px margin collapses. Press on `pointerdown` and keep it down for at least 67 ms so a quick tap is seen.

---

## 15. Contradictions, settled by measuring

| Question | Specs said | Settled |
|---|---|---|
| Primary key radius | 10 to 11.4, 12, 13 | **Two components.** 615 of 720 fit 12 to 13 (one 12 pt iOS curve); 100 fit 10. Radius 10 is on 46 of 65 sheets, some reward screens and the shop rows. None of the fifteen 2026 keys use it. Build 12 |
| Key footprint | agreed | 44 + 4 on all 720; left edge x 16 on 680 |
| Red lip | `#EA2B2B`, `#C93A36` | Both real. Dark one only on the radius 10 component, on delete sheets |
| Secondary key's bottom edge | 4 or 5 | Both. 4 on welcome, social and profile; 5 on sign out and section end. Always 49 in all |
| Selected text | `#1CB0F6`, `#1899D6` | `#1899D6` for words, `#1CB0F6` for icons |
| Section label grey | `#9D9D9D`, `#A0A0A0`, `#AFAFAF` | `#9D9D9D` on root tabs, `#AFAFAF` in settings |
| Section divider | `#F2F2F2`, `#E5E5E5` | Both, by place: `#F2F2F2` between sections on root tabs (feed and quests, 2025 and 2026), `#E5E5E5` in settings |
| Tab tile | 44, 45 | 44 x 44, radius 10 |
| Switch | 56x23 + 28x32, 56x24 + 30x32, 66x24 + 34x36 | 56 x 24 + 30 x 32. The 66 one is only in the Super tour |
| START label radius | 10, 12 | 12 (measures 11.4 to 11.7) |
| Container radius | 12 to 17.5 | Quest card 17.5, joined list 15.3. Build 16 |
| Popover title | 19, 20 | 19, same cap height as an option row |
| Sheet title pitch | 28, 32 | 32 in sheets, 28 on full pages |
| Shop title | 18, 19 | 18 in the shop, 19 elsewhere. Build 19 |
| X glyph | 19, 22.7 | 22.6 everywhere except the settings root (18.7) |
| Toast bottom | 4 lip, 6 | Same thing: 2 line + 4 lip = 6 |
| Bar highlight | 3, 4, 4.7 tall | All real, by build and bar height. Section 8 |
| First onboarding fill | 10% | 10% on the web and in the user's recording. **3% on iOS** |
| Dim under a sheet | 40%, 43.5% | 40%: white reads exactly `#999999` in stills. 43.5 came from a video |
| Notice yellow | `#FFF5D3`, `#FFF7D7` | One token, `#FFF5D3`, seen through a tint |
| Mic bars | 8 or 9 | 8 in Dec 2025, 9 in Jul 2026. Both follow loudness; neither is a history |
| Wrong pick | stays blue, turns red | Both. Blue in pick-then-check, red when the exact part is known |
| Busy key | up, down | Both, on different screens. Build down |

---

## 16. What nobody had covered: onboarding on iOS

Measured here for the first time. Main flow, Dec 2025, 20 screens: https://mobbin.com/flows/b0b4f93f-5637-46ec-9d77-49ecda6b991d (`mobbin/f0-onboarding/`). Variants: https://mobbin.com/flows/7d7aacbe-213b-471e-8b1f-b5b7087bcb65 (`f3-onboarding-alt/`) and https://mobbin.com/flows/ac9d2f58-868d-4fd3-a79c-9655ce6b1522 (`system/onbB-*`).

### Order, bar and key

| # | Screen | Bar | Key |
|---|---|---|---|
| 1 | Splash: brand colour, face in the middle, name at the bottom | none | none |
| 2 | Welcome: mascot 118 x 105, name, one line | none | GET STARTED (698) over an outlined second key (753) |
| 3, 4 | Two mascot beats: hello, then "7 quick questions" | none, back arrow | up. In a variant it is down until the line has finished |
| 5, 6 | Pick a course (list scrolls) | 3% | down until picked |
| 7 | Building: mascot busy, caps line, one motivating fact | none | none, leaves by itself |
| 8 | How much do you know | 15% | down until picked |
| 9, 10 | Why are you learning (multi-select) | 26% | down until picked; he answers in the same bubble |
| 11 | Beat: "let's set up a routine" | 31% | up |
| 12 | Daily goal, four rows | 37% | I'M COMMITTED |
| 13 | Beat: what that goal earns you, number in colour | 43% | up |
| 14 | Reminder: grey drawing of the system alert, arrow under Allow | 48% | names the benefit |
| 15 | Widget | 54% | key at 698 + text NOT NOW |
| 16 | What you can do in 3 months, three flat rows | 76% | up |
| 17, 18 | Free or paid | 82% | down until picked |
| 19 | Start from scratch or find my level | 93% | down until picked |
| 20 | Last beat, centre stage | bar gone | up, then the first lesson |

The bar never reaches 100% on screen. The account comes after the first lesson, and that whole part is blue, not green.

### Geometry of a question screen

| Part | Value |
|---|---|
| Back arrow | 22 x 20 at x 18, `#AFAFAF`, centre y 87. In onboarding it never becomes an X |
| Bar | x 64 to 377, y 79 to 95 |
| Mascot | 82 x 100 at x 28, y 133 to 233, on a grey floor ellipse. Same place on every question; the whole stage sits 16 higher in the older build |
| Bubble | body from x 136, y 142 to 225 for two lines (83 tall), right edge 377 at most. Three lines: y 128 to 238, so it grows both ways from its centre |
| First option | y 251, so 26 under the bubble |
| Option icon | flag 41 x 31, picture 39 x 33, level bars 30 x 22, all starting at x 33 to 40. Label at x 91 |
| Value at the right | 15 regular `#777777`, blue when selected |
| Recommended tag | about 107 x 25 with its ring, `#1CB0F6`, overlaps the card's top right corner |
| Centre stage | bubble y 363 to 419, mascot 115 x 111 starting 18 under it |
| Alert drawing | 267 x 179 at x 63, y 349, 1 line, fill `#F7F7F7`, grey text, only Allow is blue |

### Rules worth copying

- No headings and no sublines. The question is his line.
- One question per screen, and the answer changes his line on the same screen.
- Seven answers at most in view. Longer lists scroll under a 2 pt footer line that appears only then.
- After the bar gets going, a flat beat breaks up the questions every one or two screens.
- Flat things here: bubble, benefits, alert drawing, tag, bar. Physical things: options and keys.

### Off the app: widget, lock screen, island

Not covered before. Drawn like posters, with none of the system's keys or lines.

| Surface | What is on it | Source |
|---|---|---|
| Medium widget, 345 x 163 | flame + number, one short line, five-day row in a pill, mascot cropped at the right | https://mobbin.com/screens/7d0f39fd-a349-4ef0-9a3b-d907200515fa |
| Small widget, 163 x 163 | number, line, mascot filling the bottom | https://mobbin.com/screens/c78046b1-5d17-4225-ad76-2d66a72ac8bd |
| Lock screen, lesson paused | white card 365 x 152: exercises left, points, time, streak, mascot | https://mobbin.com/screens/48b9a512-c166-4c70-a6a7-6cb88e7b8145 |
| Lock screen, streak about to end | dark red card, countdown, one line | https://mobbin.com/screens/269fa3a3-12a4-4b07-b3d3-87cfce4b95aa |
| Island, expanded | icon, line, countdown, round arrow | https://mobbin.com/screens/97acbdbc-0d3b-4070-8711-fa4797ea9e66 |

The background colour and his mood carry the urgency; the layout does not change. Local copies: `mobbin/system/`.

---

## 17. Still unknown

- No still shows a finger on a key. Press travel and timing come from clips dated Dec 2024 to Jul 2026.
- Not on Mobbin, searched here or by the others: offline, failed load, microphone refused, speech not heard, lost streak and repair, unit complete, a loading screen with a tip before a lesson.
- Dark mode on iOS: no dark sheet with a grabber, field, switch or wrong-answer panel. Dark "not seen" cells above are blank for that reason.
- May 2026 shots cover the path, quests, chests, shop and More menu only. No 2026 onboarding, settings or lesson result.
- iOS onboarding above is Dec 2025. The user's own recording is the web app from Sep 2026 and differs: the bar starts at 10%, there are seven equal steps, and he fetches his clipboard before the first question.
- Mobbin gave no error. From the third search on it added a notice, copied word for word: "**Your Mobbin AI usage is high this month** Usage is unlimited during beta. If your usage stays at this level, you may need to purchase more credits once limits take effect. [View usage and plan options](https://mobbin.com/settings/billing-and-usage?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)". I used 6 of the 10 searches.

Scripts: `tools/sys/m.py` (measuring), `tools/sys/buttons.json` (all 720 buttons).
