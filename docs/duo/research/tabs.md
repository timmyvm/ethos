# Duolingo iOS: the other tabs and hubs, measured

Area `tabs`: practice hub, quests, leaderboards, shop, profile, achievements, friends feed, streak page, avatar builder, stories, letters, notifications, the More menu and the extra tabs.

We copy the system and the feel: geometry, layout, pacing, states. Not the drawings, characters, logo or sentences.

**Where the pictures are.** 202 full-resolution shots in `(session scratch, not kept) mobbin/tabs/NAME.webp`. Every `NAME` below links to its Mobbin page, and the file on disk has the same name. Five boards to look at first, in `(session scratch, not kept) research/`:

| Board | Shows |
|---|---|
| `tabs-board-1-current.jpg` | the newest look of 12 tabs and hubs side by side |
| `tabs-board-2-boxes-removed.jpg` | 2024 against Dec 2025: static content lost its boxes |
| `tabs-board-3-lip-or-flat.jpg` | every pressable part against every flat part, cropped at the same scale |
| `tabs-board-4-details.png` | corner, chip, badge and progress-bar details, enlarged |
| `tabs-board-5-css-proof.png` | real button, row and bar beside the CSS in section 7 |

**How it was measured.** Read from pixels, not by eye. Shots 1179 px wide are exactly 3 px per pt (393 pt phone). Shots 1180 px wide are 3.0025. The 2026 shots are 1206 px, 3 px per pt on a 402 pt phone. All y positions are from the top of an 852 pt screen; the status bar ends at y 59 and the home inset is the last 34. The corner-radius tool was checked on drawn shapes and is good to 0.2 pt. Font sizes come from cap height (cap = 0.705 of the size, which lands on whole sizes every time) and weights from stem width.

**Colour note.** Some Mobbin captures are colour-shifted: their blue reads `#53ADF0` and their greys `#E7E4E7`. The hex values here are the true tokens, taken from the clean captures.

**Versions.** Four builds are mixed in Mobbin: July 2024, Dec 2024, Dec 2025, May 2026. The date is in each file name. Where they disagree I give the newest and say so.

---

## 1. The system in twelve lines

1. **A lip means press me.** Nothing with a lip is decoration, on any screen in this area. The other way round there are four quiet exceptions that press without a lip: blue caps text actions, rows that open a page (a chevron, or a person), collection art, and the options in the buying sheet.
2. **White keys**: 2 pt `#E5E5E5` border on the top and sides, 4 pt on the bottom. Same colour all round; the bottom is just thicker. **Solid keys**: no border, a 44 pt face on a 4 pt darker lip, 48 in total.
3. **Selected** recolours the same key. Border and lip go `#84D8FF`, fill goes `#DDF4FF`, a text label goes blue. Size does not change.
4. **Disabled is a key that is already pushed in.** The 44 pt face sits 4 pt lower, where it would be if held down, with no lip, `#E5E5E5` fill and `#AFAFAF` label. The bottom edge never moves.
5. **Done** keeps the footprint and loses the lip: an even 2 pt outline, grey label, grey icon.
6. **On root tabs, values, goals and lists have no box.** The Dec 2025 redesign took the borders off stats, quests and settings. See section 6.
7. **One colour owns a screen**: the month colour on quests, the avatar colour on profile, the streak state on streak. Everything else is `#4B4B4B` on white.
8. **Blue is the action colour**, even on a pink page. Text actions, prices and main buttons are all `#1CB0F6`. The exceptions are about money: the buying sheet is purple and paid features use their plan's colour.
9. **One header height.** In the Dec 2025 build quests, profile, leaderboards and subscription all end their header at y 257.
10. **Two margins.** 24 pt on root tabs, 16 pt inside hubs and anything opened with an X or a back arrow.
11. **Header lines are earned.** Leaderboards and profile have none at rest; a 2 pt line appears once content scrolls under the header. The feed and titled modal pages (shop, settings, avatar, friends) show it from the start. A coloured header never has one.
12. **Locked is the same layout in grey**, never a hidden or blurred one.

## 2. Tokens

### Colour

| Token | Hex | Used for |
|---|---|---|
| Ink | `#4B4B4B` | titles, names, values, secondary button labels |
| Ink 2 | `#777777` | body copy inside cards, descriptions |
| Label | `#9D9D9D` | caps section labels, counts under values, other people's scores, timers (root tabs, 2025 on) |
| Hint | `#AFAFAF` | disabled labels, locked labels, chevrons, handles, inactive nav icons |
| Line | `#E5E5E5` | borders, lips of white keys, progress tracks, disabled fill, full-width lines |
| Soft line | `#F2F2F2` | divider between sections on a root tab (`#F7F7F7` between rows inside a bordered card) |
| Panel | `#F7F7F7` | input fields, tooltips, sentence bubbles, empty slots |
| Blue / lip | `#1CB0F6` / `#1899D6` | actions |
| Blue selected | `#DDF4FF` fill, `#84D8FF` border | selected keys, selected tab, prompt cards (fill only) |
| Green / lip | `#58CC02` / `#58A700` | promotion zone text uses the dark one; own row in the zone is filled `#D7FFB8` |
| Red | `#FF4B4B` (`#EA2B2B` for the demotion zone) | new, unread, zero left, danger |
| Orange | `#FF9600` | streak, time running, praise chips |
| Yellow | `#FFC800`, label on it `#CD7900` | achievement progress, medals |
| Purple / lip | `#9069CD` / `#6F4FA2` | the buying sheet; idle border `#D1C4E9` |

Lips on solid colours are the same hue about 15 to 25% darker. A white button on a coloured page has a lip of white at 50 to 80% over that page: `#BBE7FC` on blue, `#D390B7` on magenta, `#CEF7EE` on green.

### Type

DIN Next Rounded up to Dec 2025. May 2026 swaps in a narrower rounded face, but every size, weight and position stays the same, so the system does not depend on the typeface.

| Role | Size / line | Weight | Colour |
|---|---|---|---|
| Celebration title | 31 / 38 | Bold | the screen's accent |
| Root tab title | 25 | Bold, sentence case, left | ink, or white on a coloured header |
| Section, sheet and empty-state title | 23 to 24 / 32 (28 when tight) | Bold | ink; one phrase may take an accent |
| Nav title, settings row, hub row, person in a search | 19 | Bold | ink |
| Quest name, league name and score, stat value | 19 / 28 | Medium | ink |
| Body in a card | 19 / 28 | Regular | ink 2 |
| Shop row, shop tile, price | 16 to 17 | Bold | ink, blue for price |
| Button, tab, section label, timer, text action | 15 | Bold, CAPS | varies |
| Under-label, score, time stamp | 15 | Medium | label |
| Description, handle, note | 15 / 24 | Regular | ink 2 or hint |
| Chip, small tile label, stat caption | 13 | Bold (caption Regular) | varies |

Measured stem widths: Bold 0.151 em, Medium 0.120 em, Regular 0.090 em. Lists on root tabs are Medium; rows you press are Bold.

### Spacing

| Gap | pt |
|---|---|
| Side margin, root tab / hub or modal | 24 / 16 |
| Section to section, no divider (profile) | 42 to 45, baseline to next label |
| Section to section, with soft divider (quests, feed) | 31 above the line, 35 below |
| Section to section (shop / practice hub) | 64 / 32 |
| Section title to first card | 18 to 22 |
| Between stacked cards | shop 12, options 12, sheet options 10, hub rows 8 |
| Between tiles | reactions 16, avatar 12, shop 10, letters 10, reward tiles 8 |
| Main button to screen bottom | 50 (y 754 to 802). Above a tab bar: 16 |
| Main button to the text button under it | 24 to the text |

### Radius

| pt | On |
|---|---|
| 16 to 17 | art banners, goal card, avatar tiles, sheets (top), reward tiles, prompt cards |
| 15 | list containers, calendar, streak tiles |
| 13 | main and secondary buttons |
| 12 | hub rows, option cards, panels, message card |
| 10 to 11 | shop rows, tab-bar selected box, reaction tiles |
| 8 | small row buttons, shop item tiles |
| 7 | praise and NEW chips |
| 19 | story tiles |

Corners are iOS continuous curves. A plain CSS radius of the same number is within 0.3 pt.

## 3. Shared parts

### 3.1 Tab bar

[`quests-2025-daily-list`](https://mobbin.com/screens/0b1b367c-1d8c-493f-8d77-d1d895ae613d) · [`feed-2025-posts`](https://mobbin.com/screens/962f68e8-5bd0-45ae-a682-9eb870c3eeab) · [`league-2025-result-9`](https://mobbin.com/screens/99e7f2d1-6876-4848-b5cf-dbd596d2e0ce) · [`home-2026`](https://mobbin.com/screens/36ece572-4780-4cec-adac-195753fc86cd)

| Part | Value |
|---|---|
| Height | 95 from the bottom: 2 pt `#E5E5E5` line at y 757, 59 of bar, 34 of home inset. White |
| Tabs | 6, equal width (65.5), no labels |
| Icon | full colour in every state, 26 to 32 wide, about 27 tall, centred at y 794.7. Never greyed when inactive |
| Selected | a 44 x 44 box behind the icon, 2 pt `#84D8FF` border, `#DDF4FF` fill, radius 10. **No lip**: it marks a place, it is not a button |
| Unread | 8 pt red dot at the icon's lower right, with a 2 pt gap cut out of the icon around it |
| News on a tab | a small symbol can take the dot's place: the league cup shows a red arrow with the same cut-out while a weekly result is waiting |

The league tab's cup takes the colour of your current league, so the bar itself shows progress.

### 3.2 Headers

| Type | On | Geometry |
|---|---|---|
| Root, flat | feed, profile once scrolled | Title 25 bold at x 24, cap top 72, baseline 90. Bar ends y 103. Line 2 pt `#E5E5E5` below. Right icon 23 x 24 ending at x 369 |
| Root, hero | quests, profile, subscription | Solid colour from the very top to **y 257**, title in the same place in white (ink on the pale avatar colours). Hard edge, no line, no curve, no shadow |
| League | leaderboards | Same 257 height on white: title, timer, trophies. The line shows only after scrolling |
| Modal | shop, streak, settings, avatar, friends, achievements | 48 tall: title 19 bold (18 in the shop) centred at y 84, X or back arrow 22.7 at x 17, right action. Line at y 107 to 109 |
| Detail | stories, words, mistakes | Back arrow only, then a 23 / 32 bold title left with 64 to 76 pt art right, a full-width button, a full-width 2 pt line, then the list. **When scrolled** it folds to a 19 bold centred title and the button stays pinned under it ([`stories-2024dec-scrolled`](https://mobbin.com/screens/9834839b-ffb1-4579-a32f-58e78b3b423f), [`practice-2025-words-scrolled`](https://mobbin.com/screens/a47d0400-435b-4be7-b1ba-16cc97ad36a9), [`letters-2024-scrolled`](https://mobbin.com/screens/216f08c3-5078-424a-8d81-c5486e00cc28)) |

X and back are `#AFAFAF` on calm screens and ink or white on important ones. The nav title goes grey `#AFAFAF` on pages about collections ([`achievements-2025-grid`](https://mobbin.com/screens/27423508-e523-49a9-a2bd-2c8eabe9e661), [`friends-2025-following`](https://mobbin.com/screens/b7ffce18-3bb0-4b2f-8d3d-2ee3babc0625)).

**Two-way tabs under a header** ([`streak-2025-frozen`](https://mobbin.com/screens/1755644a-3b98-4a8e-906f-0ef606e166eb), [`avatar-2026-suits-buy`](https://mobbin.com/screens/9e7ec368-926a-4aca-b6a7-5a9f301b9135)): labels 15 bold caps, cap top y 130. The active one is blue with a **4 pt** rounded bar across its whole half (y 155 to 159), sitting on a **2 pt** `#E5E5E5` line. The inactive label is ink (grey `#9D9D9D` in 2026). On a coloured header both labels and the bar are white. The same tabs also live inside a list container on the friends page, with a 4 pt bar.

### 3.3 Section titles

Two styles, one rule: **root tabs use quiet labels, pages you open use real headings.**

- Root (2025 on): 15 bold caps `#9D9D9D` at x 24. On the right: a clock 13.5 pt + `2D` in 15 medium, or a blue caps action, or an 8 x 14 grey chevron.
- Hub and modal: 23 to 24 bold ink, sentence case, at x 16. An optional 15 regular `#777777` line under it.

### 3.4 The pressable family (all have the lip)

Outer size includes the bottom edge.

| Part | W x H | Border | Bottom | Radius | Notes |
|---|---|---|---|---|---|
| Main button | 361 x 48 (345 on 24 margins) | none | 4 lip | 13 | label 15 bold caps white, centred on the 44 face |
| White button on colour | 361 x 48 | none | 4 lip | 13 | label takes the page colour ([`chess-2025-tab`](https://mobbin.com/screens/b4ef9516-8b0c-4c0e-b067-89f0dc563d5e), two stacked 8 apart) |
| Secondary | any x 49 | 2 | 4 | 13 | ink label, 18 to 28 pt icon, 9 gap ([`profile-2025-top-max`](https://mobbin.com/screens/e6a9e431-16cc-4e83-b42b-03aceaaf9fe1)) |
| Row button, solid | 41 x 32 icon, 61 to 69 x 32 text | none | 4 lip | 8 | 28 face, 13 to 14 bold caps ([`friends-2025-followers`](https://mobbin.com/screens/24c07324-0581-4865-a8ef-dc9a3a8e68f8)) |
| Row button, white | 65 x 33 | 2 | 4 | 8 | blue label ([`streak-2024dec-friends-nudge`](https://mobbin.com/screens/aac2fb6e-139c-4826-8ac7-c9a802821cd3)) |
| Hub row | 361 x 69 | 2 | 4 | 12 | [`practice-2025-hub-scrolled`](https://mobbin.com/screens/4c26a464-b592-403a-b3f5-849f10a766cc) |
| Shop row | 361 x 110 | 2 | 4 | 10.5 | [`shop-2025-offers-claim`](https://mobbin.com/screens/f3cdc366-655c-4833-85e3-67e8fc26d0e2) |
| Shop tile | 149 x 176 | 2 | 4 | 8 | [`shop-2025-items`](https://mobbin.com/screens/7d598de9-a3d4-412b-871b-7dcc86238489) |
| Record tile | 144 x 195 | 2 | 4 | 11 | [`achievements-2025-grid`](https://mobbin.com/screens/27423508-e523-49a9-a2bd-2c8eabe9e661) |
| Game tile | 157 x 157 | 2 | 6 | 12 | label outside, 19 bold, 17 below ([`math-2025-games`](https://mobbin.com/screens/a01507b1-1677-4f3e-9a23-50cdf6807b44)) |
| Option card | 361 x 62 | 2 | 4 | 12 | [`streak-2025-goal-picker`](https://mobbin.com/screens/e2891a87-9018-41a0-a755-cb0ed32913b7) |
| Avatar tile | 112 x 125 | 2 | 4 | 16 | [`avatar-2025-skin-selected`](https://mobbin.com/screens/50ba3e32-7cca-4c97-b757-cccdec716e76) |
| Colour swatch | 58 x 59 | 2 | 4 | 14 | colour is a 36 x 36 square, radius 10 |
| Letter tile | 83 x 76 | 2 | 4 | 13.5 | [`letters-2024-progress`](https://mobbin.com/screens/46ce4ee8-d700-46e4-a3ba-e22024b3cc9f) |
| Reaction tile | 78 x 77 | 2 | 4 | 11 | [`subscription-2025-nudge-sheet`](https://mobbin.com/screens/fc7db71d-d814-476e-9997-bd704c81c773) |
| Icon button in the feed | 48 to 52 x 48 | 2 | 4 | 11.5 | grows to 67 with a count ([`feed-2025-sentences-liked`](https://mobbin.com/screens/1c076459-8fc2-4c39-aae9-c9f7aa4dfccd)) |
| Share circle | 60 x 62 | 2 | 4 | round | [`friends-2025-invite-members`](https://mobbin.com/screens/57b1413c-ae55-4545-ac14-48e6639489e4) |
| Small on/off chip | 31 x 32 | 2 | 4 | 9 | [`reminders-2025-on`](https://mobbin.com/screens/7f2c45ff-a370-471c-be58-b87c6cd7b93d) |
| Story tile | 113 x 117 | none | 5 | 19 | lip is a darker shade of the tile's own colour ([`stories-2025-library`](https://mobbin.com/screens/e2e48fe1-3128-4f46-bfc0-fedb163d7987)) |

**How far they travel.** No still shows a finger down, but the parts fix it: a solid key can drop 4 (that is exactly where the disabled face sits), a white key 2 (its 4 pt edge shrinks to the normal 2 pt border), a game tile 4.

### 3.5 The flat family (no lip, ever)

| Part | Size | Border | Radius | Fill |
|---|---|---|---|---|
| Stat tile (streak only) | 174 x 64, 12 apart | 2 even | 15 | white |
| Calendar | 361 x 313 | 2 even | 15 | white |
| Goal and society cards | 361 x 80, 161, 172 | 2 even | 15 | white |
| List container | 361 x n, 2 pt lines between rows | 2 even | 15 | white |
| Message card on a coloured header | 353 x 132 (20 margins) | none | 12 | white |
| Goal card on a coloured header | 345 x 92 | none | 16 | white |
| Art banner | 345 x 120 to 143 | none | 16.5 | illustration; one element breaks out of the top edge by 5 to 13 |
| Prompt card | 345 x 144 to 154 | none | 16 | `#DDF4FF`, holds a 313 x 48 button |
| Panel | 361 x 88 | none | 12 | `#F7F7F7` |
| Sentence bubble | 234 wide | none | 10 | `#F7F7F7`, 14 pt tail |
| Tooltip | 136 x 80 | 2 even | 10 | `#F7F7F7`, 10 pt tail, 19 regular centred |
| Reward tile | 113 x 134, 8 apart | 2 even | 16 | white with a 28 pt footer band |

### 3.6 Progress bars

[`quests-2025-daily-list`](https://mobbin.com/screens/0b1b367c-1d8c-493f-8d77-d1d895ae613d) · [`quests-2025-friends-inprogress`](https://mobbin.com/screens/db515e34-0a3a-4369-93ba-d2224676d4cf) · [`quests-2025-plus1-point`](https://mobbin.com/screens/60b2c7e0-b3c5-4ebe-ae99-976f7cb8ece6) · [`achievements-2025-detail-locked`](https://mobbin.com/screens/cf300909-93e0-42c1-9612-5ef9e96d0dea) · [`streak-2025-calendar-goal`](https://mobbin.com/screens/736a41b0-0984-4010-b7da-33a2c922d0b9)

| Part | Value |
|---|---|
| Height | 20 on a tab, 24 on a celebration card, 28 on an achievement page, 18 in the streak goal, 8 inside a letter tile |
| Track | `#E5E5E5`, fully round |
| Fill | one flat colour, round end, never narrower than it is tall |
| Shine | a 4 pt line of white at 20%, 3 below the top, inset 8 from both ends of the fill, round ends |
| Label | `11 / 30`, 15 to 16 bold, centred on the whole bar, not on the fill. `#9D9D9D` on the track, white once the fill reaches it |
| Label clean-up | the white label carries an outline of about 2 pt in the fill colour, so the shine breaks around the digits |
| Shared goal | two tones in one fill: yours, then your friend's in a darker shade |
| Reward at the end | on cards the chest overlaps the bar's end with a 3 pt white cut-out. On the tab it stands 20 to the right |

### 3.7 Chips, tags, badges

| Part | Geometry | Use |
|---|---|---|
| Praise chip | 52 to 76 x 27, orange, radius 7, 13 bold caps white, 2 pt white ring | hangs half over the top edge of a stat tile and 8 past its right side ([`streak-2025-frozen`](https://mobbin.com/screens/1755644a-3b98-4a8e-906f-0ef606e166eb), [`streak-2025-calendar-goal`](https://mobbin.com/screens/736a41b0-0984-4010-b7da-33a2c922d0b9)) |
| NEW chip | 41 x 21 (45 x 25 in the grid), red, radius 7, 2 pt white ring | top right of new art ([`profile-2025-scrolled-full`](https://mobbin.com/screens/e3cbb3e4-4f12-4e88-b0c8-a5f6cacd455e)) |
| Corner tag | 97 x 25, blue or red, 15 bold caps | **inside** a shop row's top left corner; follows the card's corner, only its bottom right is rounded ([`shop-2025-offers-claim`](https://mobbin.com/screens/f3cdc366-655c-4833-85e3-67e8fc26d0e2), [`shop-2024dec-items-new`](https://mobbin.com/screens/bcf3dc5e-d9db-4a17-ba2d-b4763a5d9ce2)) |
| Rarity tag | 41 x 18, purple with a light diagonal | centred on the tile's top border ([`avatar-2026-suits-buy`](https://mobbin.com/screens/9e7ec368-926a-4aca-b6a7-5a9f301b9135)) |
| Count badge | 22.7 circle, 38 wide for `30+`, red, 13 bold white, no ring | centred on a hub row's top right corner, 5 past both edges ([`practice-2025-hub-top`](https://mobbin.com/screens/7bb8916e-d373-43c3-9614-70afaf9abfed)) |
| Unread dot | 7 to 8, red | list rows, tab bar |

Rings are the colour of whatever is behind them. On the grey own row the avatar's rings are grey.

### 3.8 People

| Size | Where |
|---|---|
| 52 | friend streaks on profile |
| 48 | leaderboard |
| 44 | feed, comments |
| 42 | friends lists, search |
| 40 | add-friends prompt |
| 26 | liked-by stack, overlapping, 2 pt ring |

No photo: a solid bright circle with a white bold initial. Empty place: a dashed 2 pt `#AFAFAF` circle with an 18 pt plus. Online: an 11 pt green dot, lower right. Mood sticker: 24 pt, upper right.

### 3.9 Sheets

[`shop-2025-sheet-popular`](https://mobbin.com/screens/ed94a1ed-6551-4479-ad21-565a5b0c7917) · [`profile-2025-create-avatar-sheet`](https://mobbin.com/screens/4b502521-d764-44e2-b76a-f905d1507bcd) · [`streak-freeze-refill-sheet`](https://mobbin.com/screens/3b18d128-382c-4604-9f98-214c7d239779) · [`feed-2025-comments-sheet-typing`](https://mobbin.com/screens/a1693910-f108-4d55-9c4f-7bdfb9b3ae33) · [`subscription-2025-nudge-sheet`](https://mobbin.com/screens/fc7db71d-d814-476e-9997-bd704c81c773)

- Page behind is black at 40%. Sheet is white, top radius 16, no shadow.
- Grabber 36 x 5 `#AFAFAF`, 6 from the top.
- Title 23 to 24 / 32 bold, centred, often with one blue phrase.
- Main button always at the same place: y 698 to 746 when a text button follows it, y 754 to 802 when it is alone. The text button is 15 bold caps in the same colour, cap top y 770.
- If the sheet spends currency, the balance sits top right (gem 21 x 25, number 16 bold blue).
- The plain notice sheet has square top corners and one button ([`shop-2024dec-sheet-earn-boost`](https://mobbin.com/screens/4e5b65f1-27c8-4bcd-8251-716cc0aa599a)).

## 4. Tab by tab

Each tab: the map (y in pt), what you can press and how it shows, the states, what happens next.

### 4.1 Practice hub

Newest: [`practice-2025-hub-top`](https://mobbin.com/screens/7bb8916e-d373-43c3-9614-70afaf9abfed), [`practice-2025-hub-scrolled`](https://mobbin.com/screens/4c26a464-b592-403a-b3f5-849f10a766cc). Older: [`practice-2024dec-hub-top`](https://mobbin.com/screens/c12e5387-77f2-40fc-8545-e75ab6311578), [`practice-2024dec-hub`](https://mobbin.com/screens/c5f3d5ca-e76f-4552-aa58-b262cd741a4f). Inside it: [`practice-2025-mistakes`](https://mobbin.com/screens/8cde9130-c7ea-42f9-ae63-ea16351abc45), [`practice-2025-words`](https://mobbin.com/screens/946faf6e-343e-4454-906e-c624272e8902), [`practice-2025-words-scrolled`](https://mobbin.com/screens/a47d0400-435b-4be7-b1ba-16cc97ad36a9). Flows: [Practice 2025](https://mobbin.com/flows/b71fd80e-4317-4c42-9d38-e402183d77e2), [Practice hub 2024](https://mobbin.com/flows/873089fa-1636-48be-85be-5fdf97ec405d).

**Map.** One hero, then three short lists of keys. Nothing else.

| y | Part |
|---|---|
| 0 to 381 | hero block in one dark colour, full width |
| 97 | hero title 23 bold white, x 16 |
| 136 to 365 | today's card, 361 x 229, radius 16, soft vertical gradient. Title 19 bold, two lines of 15 / 24, a 141 x 48 button bottom left (inset 24), art bottom right cut by the card's corner |
| 413 | section title 23 bold, 32 below the hero |
| 449 on | rows 361 x 69, gap 8, pitch 77 |
| 32 | gap from the last row to the next title |

**A hub row** is a name and a picture. Label 19 bold at x 42. Art about 60 wide, 20 in from the right, starting 10 below the top and **cut off by the row's bottom edge**, so it looks like it is standing in the key. No subtitle, no chevron, no price. Each category owns one bright colour, and that colour appears only in its art.

**Pressable:** every row and the hero button, all with the lip.

**States:** a red count badge on the top right corner when something is waiting (`3`, `30+`). In 2024 a red NEW chip used the same corner. Plan chips sat to the right of the section title, never on the row.

**Next:** a row opens a detail page. Back arrow, 23 / 32 title in two lines with 64 pt art, one full-width button with the reward in its label, a full-width 2 pt line, a count heading (19 bold) with a blue sort action, then a list container. One-line rows are 54 + 2, two-line rows 78 + 2 (19 bold word, 15 regular grey meaning, 23 pt speaker icon). A 7 pt red dot at the right marks items that need work. The last row loads more, with a down chevron.

### 4.2 Quests

Newest: [`quests-2026-suit-top`](https://mobbin.com/screens/e5c1fac7-5244-474c-90a5-2f54234da188), [`quests-2026-weekend-daily`](https://mobbin.com/screens/f35dbc35-4569-483e-9d66-cc3a7832b8f2), [`quests-2025-weekend-top`](https://mobbin.com/screens/9f9ad31c-ec4e-4a7c-98a0-764d40835315), [`quests-2025-daily-list`](https://mobbin.com/screens/0b1b367c-1d8c-493f-8d77-d1d895ae613d), [`quests-2025-friends-inprogress`](https://mobbin.com/screens/db515e34-0a3a-4369-93ba-d2224676d4cf), [`quests-2025-friends-complete-highfive`](https://mobbin.com/screens/30e202bf-259b-4d41-83de-4adebaaa892a). After a lesson: [`quests-2025-plus1-point`](https://mobbin.com/screens/60b2c7e0-b3c5-4ebe-ae99-976f7cb8ece6), [`quests-2026-all-complete`](https://mobbin.com/screens/d530dada-6595-4901-8541-1895451c7863), [`quests-2026-claim-suit`](https://mobbin.com/screens/2e232372-827c-46f4-828e-9ce42af9d4ad). Moments: [`quests-2025-monthly-intro`](https://mobbin.com/screens/88c72596-6ce9-4bc1-901c-8fd76bed3452), [`quests-2025-friends-gift-boost`](https://mobbin.com/screens/8ae78daf-2be0-4ffa-9dca-1cb6f50b76e2). Older: [`quests-2024-daily-first`](https://mobbin.com/screens/48f5d484-e905-4e64-ae22-626b53a86b07), [`quests-2024-friends-scrolled`](https://mobbin.com/screens/6bd5dd34-9227-4dc7-92c0-9ef67fa96aa9), [`quests-2024dec-daily-list`](https://mobbin.com/screens/0e84d23b-8cbe-4abd-b83b-0e912d8f9afa), [`quests-2024dec-upcoming-locked`](https://mobbin.com/screens/d7683652-e5de-49f4-b96a-2dba0c2040c1). Flows: [2026](https://mobbin.com/flows/b5789f2d-9c83-4828-8738-d872014ddc43), [2025](https://mobbin.com/flows/37b1de2a-07dd-4652-b07a-d74aa84f16c3), [Dec 2024](https://mobbin.com/flows/abbb6adc-ef11-41e7-88a9-b814a8d7a7c6), [2024](https://mobbin.com/flows/a59ce43f-59b7-4862-a6cc-1521ae1a1a7a).

**Header (0 to 257), pinned while the list scrolls under it.**

| y | Part |
|---|---|
| all | the month's colour, flat: `#A81E6F` for December, `#FA5BB7` for May |
| 72 | title 25 bold white, x 24 |
| 106 to 120 | clock + days left, 15 bold caps, white at about 75% |
| 137 to 229 | white goal card 345 x 92, radius 16, no border. Line of 19 medium, then a 313 x 20 bar |
| behind the card | the month's character, 94 x 85, **standing behind the card's top edge**, right side |

In 2026 the page can also open with an X, which adds a 51 pt row above the title.

**Body.** Sections split by a 2 pt `#F2F2F2` line. Each section: caps label + time left, an art banner (one element breaks out of the top), a quest line in 19 medium, a 20 pt bar.

| Part | Geometry |
|---|---|
| Daily quest row | pitch 88. Name 19 medium, then a 273 x 20 bar 15 below its baseline. Chest at the right edge: closed 53 x 41, open 52 x 53 |
| Chest order | wood, silver, gold. The third quest always looks like the best one |
| Friends quest | two-tone bar, then a legend: 14 pt dot, name at x 50, count right in label grey, pitch 34 |
| Friends actions | two secondary keys side by side, 167 x 49, 14 apart, 28 pt picture + caps label |
| Reward steps (2026) | three 113 x 134 tiles. Current: blue border, blue silhouette, footer `#ECF9FF` with a blue count. Later ones: grey silhouette, `#F7F7F7` footer, lock + number |

**Pressable:** only the two friend actions. Quests and chests are flat. You finish them by practising, so there is nothing to press.

**States**

| State | Look |
|---|---|
| Not started | empty track, grey `0 / 2` |
| Under way | fill in the month colour, count still centred on the whole bar |
| Finished | full bar, white count, chest lid open |
| Monthly goal met | same card, the line of text changes |
| Friend action used | the two keys become one even-bordered bar with grey icon and grey text |
| Not revealed yet (2024) | grey `?` tile 42 x 42, `#AFAFAF` line, empty bar, grey chest |

**Next, after a lesson:** a celebration page with a 31 bold title in the month colour, one 361 wide bordered card with three quest rows (bars 24 tall, pitch 102, more when a name wraps), the chest overlapping the end of each bar. When a bar fills, the chest opens and a gem pops out of it. Then one blue button at y 754. In 2026 a second row shows which longer goal just moved: the active one is tinted `#FFE5F7` with a `#F3C4E2` border.

**Colour:** month colour for the header, every fill and every celebration title. Main buttons stay blue.

### 4.3 Leaderboards

Newest: [`league-2025-top`](https://mobbin.com/screens/aea875c3-ba2c-4a72-928c-1cef67817142), [`league-2025-promo-ownrow`](https://mobbin.com/screens/7015949b-ed19-42f7-9f94-c08794c95c8a), [`league-2025-promo-ownrow-b`](https://mobbin.com/screens/3ca570fe-9e97-4e65-85eb-3e544a7eacab). Results: [`league-2025-willyoumakeit`](https://mobbin.com/screens/5966689f-bae2-476e-8afd-57402080775b), [`league-2025-result-9`](https://mobbin.com/screens/99e7f2d1-6876-4848-b5cf-dbd596d2e0ce), [`league-2025-movedup-silver`](https://mobbin.com/screens/790f98ad-76bd-4145-91ba-9c8173dc99d4). Locked: [`league-2025-locked`](https://mobbin.com/screens/baeadfed-3790-43a8-b6f7-0afd4e4368a1). Older: [`league-2024dec-silver-list-top`](https://mobbin.com/screens/f01496dd-50ec-4b12-8adb-b583b5997fdd), [`league-2024dec-promotion-zone`](https://mobbin.com/screens/e9cbe9ba-7b92-4346-a84c-39546ab0b9b9), [`league-2024dec-demotion-zone`](https://mobbin.com/screens/fdb6a083-2e80-49f5-a8b9-a3747c67f9c0), [`league-2024dec-diamond`](https://mobbin.com/screens/60daaee1-0e95-4d9a-909b-373ebe7f5d1a), [`league-2024dec-result-first`](https://mobbin.com/screens/e3d25b74-62f5-4022-adfb-5b64dc31cb15), [`league-2024dec-reward-gems`](https://mobbin.com/screens/bfc13ab8-863b-455b-9602-011f9c9aee1f), [`league-2024dec-welcome`](https://mobbin.com/screens/fe8955e0-9de1-4c7e-8305-d1555f63ef2f), [`league-2024-shields-top`](https://mobbin.com/screens/94bc31ac-fc43-4ca1-9fa3-825fb53acd29), [`league-2024-diamond`](https://mobbin.com/screens/ea5e366b-3b45-453e-895a-0206915a0040). Flows: [2025](https://mobbin.com/flows/0d7954e7-44a9-4fc2-a090-705e07aa0077), [Dec 2024](https://mobbin.com/flows/65833d62-a2fd-40f7-a094-df3d006bce2c), [2024](https://mobbin.com/flows/990acbb1-ab1e-4e4d-bd99-828224e7dd41).

**Header.** League name 25 bold. Time left 15 bold caps grey. A row of cups: yours 78 x 99 in the middle, the ones either side 57 x 74 and 107 away, the next ones cut by the screen edge. Leagues you have not reached are grey with a keyhole. The header stays; a 2 pt line appears at y 257 once the list moves.

**A row** is 72 tall. No dividers, no boxes.

| x | Part |
|---|---|
| 22 (centre) | rank, 15 bold. Places 1 to 3 get a 24 x 29 ribbon instead |
| 42 to 90 | avatar 48 |
| 103 | name 19 medium; under it a 17 x 13 flag + score 15 medium grey. With no second line the name centres |
| ends 377 | points, 19 medium, grey |

**Your own row** is a full-width band, edge to edge, no radius, 72 tall. Text turns ink so it is the darkest row on the page.

| Where you are | Band | Text |
|---|---|---|
| Middle | `#E5E5E5` | ink |
| Promotion zone | `#D7FFB8` | `#58A700` |
| First | `#FFF4B3` | `#E5A500` |
| First in the top league (2024) | pale pink to pale blue | purple |

**Zones.** A 56 pt gap in the list with a caps label, 19 bold, between two 17 x 16 arrows. Green `#58A700` pointing up for promotion, red `#EA2B2B` pointing down for demotion. Rank numbers take the zone colour: green above the line, grey in the middle, red below.

**Pressable:** people rows open profiles and show no affordance. The one real button is a floating 76 x 64 event badge, 18 from the right and 20 above the tab bar, with a 3 pt white outline so it reads over the list.

**Locked:** a 287 x 189 bordered sample in the middle of an empty page. Three rows with ribbons, characters and grey 13 pt pills for names, the second row shaded like your own row would be. Below, 23 / 28 bold with the number of lessons left in orange. You see what you will get, not a padlock.

**Next, at the end of the week:** cup + the next cup locked and smaller beside it, your place in 23 / 32 bold, the list again inside a 361 x 339 bordered window scrolled to your row, one blue button. Then the new cup at 160 wide with sparks and its neighbours cut off at the edges. For the top three, a chest page with the gem count in 31 bold blue.

### 4.4 Shop

Newest: [`shop-2025-items`](https://mobbin.com/screens/7d598de9-a3d4-412b-871b-7dcc86238489), [`shop-2025-items-boostactive`](https://mobbin.com/screens/20648f0c-b648-4ed6-a165-0708eacf58eb), [`shop-2025-items-x0`](https://mobbin.com/screens/dcaefc90-3198-4685-843b-7c40a43e1384), [`shop-2025-offers-claim`](https://mobbin.com/screens/f3cdc366-655c-4833-85e3-67e8fc26d0e2), [`shop-2025-offers-claimed`](https://mobbin.com/screens/a9f8d384-c6e5-440c-8f5a-20c1804207d7), [`shop-2025-locked-chests`](https://mobbin.com/screens/102ada31-f18d-4fc0-a66c-73f41d7c3993). Buying: [`shop-2025-sheet-popular`](https://mobbin.com/screens/ed94a1ed-6551-4479-ad21-565a5b0c7917), [`shop-2025-sheet-single`](https://mobbin.com/screens/6023a11b-1bd8-4cd3-9e5d-01793e54ee84), [`shop-2025-purchase-success`](https://mobbin.com/screens/a971f389-6765-4fee-83ff-90cbaf991ed9), [`shop-2024dec-buy-sheet`](https://mobbin.com/screens/b0bc2582-2c99-44a8-ab09-ad5e01b18215), [`shop-2024dec-buy-sheet-burst`](https://mobbin.com/screens/d91bf478-4673-4586-9e50-fb5895eed864), [`shop-2024dec-buy-sheet-success`](https://mobbin.com/screens/7421ef54-8d66-4018-90ee-38e3caf226f2). Claiming: [`shop-2024dec-free-chest-claim`](https://mobbin.com/screens/632752f0-4489-4c7f-a2c8-1e245074213f), [`shop-2024dec-chest-gems`](https://mobbin.com/screens/a7f22450-0c7c-4beb-9468-446875dbd31d), [`shop-2024dec-free-chest-claimed`](https://mobbin.com/screens/8c7ac148-e4a9-428c-a261-0dcc8a344983). More: [`shop-2024dec-gems`](https://mobbin.com/screens/46d7cd6d-e313-4565-b04a-a3329b022111), [`shop-2024dec-merch`](https://mobbin.com/screens/3f083e11-785e-43c1-b836-8912c2bc9ade), [`shop-2024dec-items-new`](https://mobbin.com/screens/bcf3dc5e-d9db-4a17-ba2d-b4763a5d9ce2), [`shop-2024dec-offers-new-start`](https://mobbin.com/screens/1333854c-3c84-4863-b405-f062ea5b4b16), [`shop-2024dec-sheet-earn-boost`](https://mobbin.com/screens/4e5b65f1-27c8-4bcd-8251-716cc0aa599a), [`hearts-2024-sheet-disabled`](https://mobbin.com/screens/163037d7-1bc3-41eb-8909-aef55bccd135). 2026 event: [`shop-2026-suit-event`](https://mobbin.com/screens/9f5376b7-6952-41dd-9de4-eebb79c72a6a). Flows: [Shop](https://mobbin.com/flows/64ebb110-5ba2-436b-91c1-59a0bda45829), [Buying](https://mobbin.com/flows/2327f104-ca6e-41a1-81ad-36a4c2558d21), [Claiming](https://mobbin.com/flows/4ec9d498-6bc4-429d-a274-e3d86061fd0c).

**Map**

| y | Part |
|---|---|
| 59 to 107 | modal header: X, title, and your balance at the right (gem 20 x 25, number 17 bold blue) |
| 121 to 314 | plan banner 369 x 193 (12 margins), radius 12, one button inside |
| then | sections: title 24 bold, optional 15 regular line, 22 gap, rows, 64 gap |

**A shop row**, 361 x 110, is the whole button. Art about 56 wide at x 30 to 87 with its own grey ground shadow. Name 16 bold at x 103. At the right, ending x 357, **only a word or a price in blue caps**. There is no button inside the row.

**What you own** is a side-scrolling line of 149 x 176 tiles that runs off the right edge. Art, name 16 bold, count 16 bold.

**States, all carried by that one word**

| State | Right side or count | Art | Lip |
|---|---|---|---|
| Can buy | gem 12 x 15 + number, or a cash price, blue | colour | yes |
| Can claim, start, visit | caps verb, blue | colour | yes |
| Claimed | caps, `#AFAFAF` | chest drawn open | yes |
| Locked | caps, `#AFAFAF` | grey | yes |
| Own some | `x2`, blue | colour | yes |
| Own none | `x0`, red | colour | yes |
| Running now | clock + time left, orange | colour | yes |
| Cannot afford (in a sheet) | label and price `#E5E5E5` | grey | no |

Locked rows stay pressable because pressing one can explain how to earn it: a small sheet with the item, one sentence and one button.

**The buying sheet.** Balance top right. Title 24 / 32. Three options 361 x 86, 10 apart, radius 12, **no lip**, because you are choosing, not acting. Idle: 2 pt pale purple border. Selected: 4 pt solid purple border, 1 pt of it outside the old edge, plus a 24 pt pale circle with a tick centred on the top right corner. A popular tag sits in the corner of the middle one, pale when not selected and solid when it is. Old price struck through in grey. The popular option is already selected when the sheet opens (going by the order of the flow), so the button is never disabled. Button in the same purple.

**Next:** the screen floods blue with the item large in the middle (143 pt across with its white outline, pale light rays behind), name 37 bold white, count under it. **The button arrives a moment later**: one capture has no button yet, the next has it. The balance at the top right now shows the item count, not gems.

**Chest page:** art 197 x 190, 23 bold line, 19 regular line, the wait time in blue bold, one button.

### 4.5 Profile

Newest: [`profile-2026-suit`](https://mobbin.com/screens/c85d1118-8d07-4346-ae1f-04a35a6405dc), [`profile-2025-top-max`](https://mobbin.com/screens/e6a9e431-16cc-4e83-b42b-03aceaaf9fe1), [`profile-2025-scrolled-full`](https://mobbin.com/screens/e3cbb3e4-4f12-4e88-b0c8-a5f6cacd455e), [`profile-2025-top-super-promo`](https://mobbin.com/screens/b0fe0b3e-1619-46da-bc4e-8147f2da3b61). New user: [`profile-2025-top-noavatar`](https://mobbin.com/screens/64ee7bc1-2fbd-4f2d-a5e1-8c27805ba882), [`profile-2025-scrolled-new`](https://mobbin.com/screens/6fc3542d-206a-486f-999f-aa1fb9ca8a97). Someone else: [`profile-2025-other-follow`](https://mobbin.com/screens/00604675-8c71-49e9-b454-4924ace45e4d), [`profile-2025-other-scrolled`](https://mobbin.com/screens/342771f7-1af2-43ae-a30b-1efc00ff2ffc), [`profile-2025-other-blocked`](https://mobbin.com/screens/2d53a67b-b0e7-4cef-938d-ac43b858d8d9). Older: [`profile-2024dec-overview`](https://mobbin.com/screens/5a3ed875-45b5-4df5-8f61-686c195d6e89), [`profile-2024dec-top`](https://mobbin.com/screens/2a9302af-51a5-4190-a1ed-29b75ba01b73), [`profile-2024-top`](https://mobbin.com/screens/a745d49f-ca11-41e1-8196-68762344bd00). Flows: [2025](https://mobbin.com/flows/1a2830c9-fbe5-4185-8ecb-46a0eabb6054), [2026](https://mobbin.com/flows/9398d121-86c8-4cbe-b90d-b13ff0018270), [Dec 2024](https://mobbin.com/flows/88fe2cbb-5ec2-482d-a25f-90b836055e73).

| y | Part |
|---|---|
| 0 to 257 | the colour you picked for your avatar, avatar bust about 126 x 137 standing on the bottom edge |
| 72 | name 25 bold; gear 23 x 24 at the right |
| 284 | handle and year joined, 15 bold caps grey |
| 320 / 345 | three counts at x 24, 148, 271: 19 medium value over 15 medium label. No dividers in 2025 |
| 375 to 424 | secondary key 283 x 49 + square key 50 x 49, 14 apart |
| 464 | OVERVIEW label |
| 498 / 538 | 2 x 2 of icon + value: 18 x 20 icon at x 25 and 198, value 19 medium at x 53 and 227, pitch 40 |
| 599 | FRIEND STREAKS: five 52 circles, pitch 72, count under each |
| then | plan panel, monthly badges (4 across, about 72 x 78, pitch 90), achievements (4 across, about 70 x 82) |

**Pressable:** the two keys have lips. Circles, badges and section chevrons have none. The section's chevron opens the full page.

**States**

| State | Look |
|---|---|
| Value not earned | icon and text both grey, same size, same place |
| Friend active today | count in orange bold; otherwise grey medium |
| Free place | dashed circle + plus |
| Badge not earned | grey coin with a padlock |
| Achievement not earned | its silhouette in `#EFEFEF` with the target number still readable |
| New | red chip with a white ring |
| Not following | the wide key turns solid blue |
| Blocked | the wide key becomes the disabled grey |

**Prompt card** ([`profile-2025-top-super-promo`](https://mobbin.com/screens/b0fe0b3e-1619-46da-bc4e-8147f2da3b61)): 345 x 154, `#DDF4FF`, radius 16, two lines of 19 medium, 97 x 77 art right, 10 pt X, a 313 x 48 button inside. It sits between the keys and the overview, one at a time.

**Weekly chart** ([`profile-2025-other-follow`](https://mobbin.com/screens/00604675-8c71-49e9-b454-4924ace45e4d)): four 2 pt `#E5E5E5` lines 35 apart, y labels 15 regular grey ending at x 71, a 4 pt line in `#8ED6F9` with 10 pt solid blue dots, yours in grey under it. Weekday initials. Then two legend rows, 34 apart, dot + name + total. No axis titles, no fill, no gradient.

### 4.6 Achievements and badges

[`achievements-2025-grid`](https://mobbin.com/screens/27423508-e523-49a9-a2bd-2c8eabe9e661), [`achievements-2025-grid-empty`](https://mobbin.com/screens/3daecc35-91bc-45d7-975b-7d9d24024cfc), [`achievements-2025-grid-bottom`](https://mobbin.com/screens/9692c41e-5466-4f6c-b3fd-829690fd0da2), [`achievements-2025-detail-locked`](https://mobbin.com/screens/cf300909-93e0-42c1-9612-5ef9e96d0dea), [`achievements-2025-detail-earned`](https://mobbin.com/screens/6e64c8e4-fabb-471b-b515-a3c87be4ba99), [`badges-2025-monthly`](https://mobbin.com/screens/021cfe8b-04e2-456b-821e-fe8a8ffb72ea), [`badges-2025-monthly-2024`](https://mobbin.com/screens/c305d492-71c0-433b-99e7-71309ec14278), [`quests-2024dec-badges-list`](https://mobbin.com/screens/f451098a-aaf7-439d-8b73-fbda57428e75), [`quests-2024-badges-empty`](https://mobbin.com/screens/09095a73-75d2-4bc2-964a-8f685ad7073e).

| Part | Geometry |
|---|---|
| Personal records | side-scrolling keys 144 x 195, 10 apart. Art about 80 x 105, name 13 bold, date 13 bold grey |
| Awards grid | 3 columns, centres x 68, 193, 324, row pitch 205. Art about 90 x 112, no tile. Name 15 bold (may take two lines), progress such as `8 of 9` 15 bold grey |
| Monthly badges | 3 columns, centres x 76, 197, 314, row pitch 130. Art about 84 x 88. Year as a 23 bold heading |
| Award drawing | a shape with a thick lower edge, one character breaking out of it, the number at the bottom with a heavy outline in the tier colour |

**States:** earned = colour and ink name. Not earned = pale silhouette or greyscale and `#AFAFAF` name. Everything keeps its place, so an empty page already shows the whole collection.

**Detail, not earned:** X, art 197 x 260 in grey, a 329 x 28 bar with a yellow fill, then what to do in 23 / 32 bold `#AFAFAF`.

**Detail, earned:** X and share, art 234 x 258 in colour, date in a 108 x 32 cream chip (`#FFF5D4`, text `#CD7900` 15 bold), 23 / 32 bold ink line, blue button to claim if a reward is waiting.

### 4.7 Friends feed

[`feed-2025-posts`](https://mobbin.com/screens/962f68e8-5bd0-45ae-a682-9eb870c3eeab), [`feed-2025-posts-comment`](https://mobbin.com/screens/7eeb55eb-6731-47ec-a4b2-5e0df29092e6), [`feed-2025-sentences`](https://mobbin.com/screens/d94e1252-644a-4576-8896-0704cc78dc3f), [`feed-2025-sentences-liked`](https://mobbin.com/screens/1c076459-8fc2-4c39-aae9-c9f7aa4dfccd), [`feed-2025-comments-sheet-typing`](https://mobbin.com/screens/a1693910-f108-4d55-9c4f-7bdfb9b3ae33), [`feed-2025-comments-sheet-posted`](https://mobbin.com/screens/7ba39140-b5aa-4706-b142-0e5554e2c7cf), [`feed-2025-reactions-list`](https://mobbin.com/screens/c75877f2-1b93-4899-a347-e842e5098b94). Empty: [`feed-2025-empty-addfriends`](https://mobbin.com/screens/371836a0-f865-444a-bef7-248cf4426f9b). Older: [`feed-2024-top-cards`](https://mobbin.com/screens/739a0c14-f952-444f-af03-524fa4d705dd), [`feed-2024-news-cards`](https://mobbin.com/screens/36cff226-f487-4db5-b50a-03aa8e646f75). Flow: [Feed 2024](https://mobbin.com/flows/d187da7a-7159-4bd4-83a1-a5d3b5608139).

**A post has no card.** Posts sit on the page, 24 margins, split by the soft 2 pt line.

| Part | Geometry |
|---|---|
| Who | avatar 44, name 15 bold and action 15 regular at x 81, time 15 medium grey under it |
| What | 19 regular line, or a 234 wide `#F7F7F7` bubble with a tail pointing at a character on the right |
| Picture | 110 x 100 loose art at the right, or a 345 x 126 banner |
| Actions | 48 tall icon keys, 8 apart: like, comment, share. Icon 13 to 23 |
| Result | two 26 circles + one line of 15 with names in bold |

**Pressing like:** the key goes blue, the heart fills green, the count goes up beside it and the key widens, and the line under it names who liked it. All at the place you touched.

**Comment sheet:** title, 2 pt line, list or a centred grey line when empty, 2 pt line, a 321 x 49 field in `#F7F7F7` with a 2 pt border and a bare send arrow, grey until there is text and then blue.

**App posts:** same layout, with a secondary key as the action.

**Empty:** three avatars with stickers, a 23 / 28 line with its first words in blue, two suggested people already ticked (32 x 32 ticks, radius 10), a find-more row with a chevron, and a button that counts what is ticked.

### 4.8 Friends, search, invites

[`friends-2025-following`](https://mobbin.com/screens/b7ffce18-3bb0-4b2f-8d3d-2ee3babc0625), [`friends-2025-followers`](https://mobbin.com/screens/24c07324-0581-4865-a8ef-dc9a3a8e68f8), [`friends-2025-followers-empty`](https://mobbin.com/screens/0f7a3251-b2bb-4684-9046-1035f741eed6), [`friends-2025-search`](https://mobbin.com/screens/d093d329-9c20-4b9b-bc6c-e45f56f0f5ca), [`friends-2025-invite-members`](https://mobbin.com/screens/57b1413c-ae55-4545-ac14-48e6639489e4), [`friends-2025-invite-members-added`](https://mobbin.com/screens/8afd44c1-a800-4b64-a597-0de766e87a66), [`friends-2025-streak-invite`](https://mobbin.com/screens/e6729e71-e323-45c5-9de0-038b150818f3), [`family-2025-manage`](https://mobbin.com/screens/c7ad1e3d-b6cb-403d-a0f8-707799365e2d).

| Part | Geometry |
|---|---|
| Two-tab list | one container, 361 wide, 2 even, radius 15. The tabs are its first 48 pt, then rows of 73 |
| Person row | avatar 42 at x 32, name 19 bold at x 91, flag + score or handle under it. Right: a grey 10 x 17 chevron (opens) or a 41 x 32 blue key (acts) |
| Search field | 361 x 50, `#F7F7F7`, 2 pt border, no lip, radius 13. 20 pt lens, 19 regular text, 20 pt clear button |
| Search results | no container, pitch 76, same row |
| Way-out row | after the sixth result, a 367 x 77 `#F2FAFF` band, radius 10, no border, with a chevron |
| Share row | three 60 pt round keys, 10 apart |

**States of a row's action**

| State | Look |
|---|---|
| Can add | solid blue key |
| Added | the key is replaced by the word in green caps, same place |
| Not possible | disabled grey face, and the line under the name says why |
| Incoming invite | blue key + a bare grey X |
| Nobody yet | one centred 19 bold line inside the same container |

### 4.9 Streak

Newest: [`streak-2025-day1`](https://mobbin.com/screens/739be3b0-b1a3-4d8b-a2aa-e387c07be210), [`streak-2025-frozen`](https://mobbin.com/screens/1755644a-3b98-4a8e-906f-0ef606e166eb), [`streak-2025-perfect-top`](https://mobbin.com/screens/801382ea-9bcc-4fd6-b461-a14b36161486), [`streak-2025-calendar-goal`](https://mobbin.com/screens/736a41b0-0984-4010-b7da-33a2c922d0b9), [`streak-2025-calendar-tooltip`](https://mobbin.com/screens/b7578a37-b5f0-4921-a9c2-3b42bad94eb9), [`streak-2025-goal-society-locked`](https://mobbin.com/screens/fbef2d10-7767-41e4-8a9f-825e022ead13), [`streak-2025-protection-society`](https://mobbin.com/screens/64e6436a-7982-437f-862b-62748636aa0e), [`streak-2025-icon-sheet`](https://mobbin.com/screens/4d8b862f-103a-4f0c-a23d-4fa68d2211d0). Friends: [`streak-2025-friends-empty`](https://mobbin.com/screens/d1ba4abc-768c-4722-9c11-c2336900bba7), [`streak-2025-friends-list`](https://mobbin.com/screens/e570e5bb-54f0-4621-adac-5cd9171c9e58), [`streak-2025-friends-slots`](https://mobbin.com/screens/0fbcf81a-0701-4cc1-950d-5202751760ca), [`streak-2025-friends-invite-pending`](https://mobbin.com/screens/2b900644-c76a-4c94-b4cb-91a31c6a36ae). Older: [`streak-2024dec-society-gold`](https://mobbin.com/screens/fd4d0638-ee3e-4e68-b004-fb8542c104e2), [`streak-2024dec-society-588-b`](https://mobbin.com/screens/ac998c58-b8e8-4637-a33e-e896af579b4f), [`streak-2024dec-society-rewards`](https://mobbin.com/screens/9e8dd1c5-8ee0-4748-a3f5-4b5f7ffb4fc4), [`streak-2024-top-notextended`](https://mobbin.com/screens/245ffe62-887c-4c22-a9e4-0cd9aa68a8c3), [`streak-2024dec-top-lessthan2h`](https://mobbin.com/screens/7aee41f9-595c-4793-91b5-e68c4612495e). Moments: [`streak-freeze-refill-sheet`](https://mobbin.com/screens/3b18d128-382c-4604-9f98-214c7d239779), [`streak-2025-goal-picker`](https://mobbin.com/screens/e2891a87-9018-41a0-a755-cb0ed32913b7), [`streak-2025-friendstreak-moment`](https://mobbin.com/screens/eebf51b7-7358-477b-ba2b-e2ed8aedbef2). Flows: [Personal streak](https://mobbin.com/flows/971a833b-d067-4302-86b1-34df80ae62ac), [Streak 2025](https://mobbin.com/flows/381d56b5-b9a6-426e-8d13-2f5b06d9d420), [Dec 2024](https://mobbin.com/flows/d1739059-58c7-4b20-8630-8833869d34bb).

**The header colour is the state.** Same layout every time, different paint. You know where you stand before reading a word.

| State | Header | Number |
|---|---|---|
| Done today | orange `#FF9600` | white, orange-tinted outline |
| Not done yet (2024 builds) | cream `#FFF5D4` | pale, tinted outline |
| Saved by a freeze | ice `#DDF4FF` | white with an 8 pt `#84D8FF` outline |
| Milestone or society (2024 builds) | gold `#FFC700` with light diagonals | white, with a small tag above |
| Perfect streak | white | `#FF7544`, no outline |

**Map** (freeze state)

| y | Part |
|---|---|
| 59 to 107 | X, title, share |
| 107 to 159 | two tabs |
| 194 to 260 | the number, about 50 tall inside its outline, x 25 |
| 278 | "day streak!" 21 bold in the tint |
| 179 to 299 | flame or ice art, 82 x 120, right |
| 319 to 451 | message card 353 x 132, white: 33 pt icon, 19 / 28 regular `#777777`, blue caps action |
| 471 | header ends |
| 493 | month 23 bold; grey chevrons 8 x 13 at x 305 and 357 |
| 532 to 596 | two stat tiles, 174 x 64: 20 pt icon, value 19 bold, caption 13 regular grey, praise chip on the first |
| 612 | calendar card |

**Calendar.** Columns 46 apart, rows 48 apart. Weekday 15 bold grey. Day 15 bold `#AFAFAF`.

| Day | Look |
|---|---|
| Practised run | 32 tall cream `#FFF9E7` strip joining the days, orange numbers |
| Start or today, done | 32 circle, orange, white number |
| Today, not done | 32 circle, `#E5E5E5`, `#777777` number |
| Frozen | 36 x 38 ice drop, white number |
| Milestone | pale orange flag behind the number |
| Perfect week | the strip becomes a red to amber gradient (`#FF5046` to `#FFAC04`, top to bottom) with a 5 pt pale yellow halo `#FFF09B` and a drifting sparkle |

Pressing a milestone day shows a 136 x 80 tooltip whose tail points at that day.

**Below:** goal card 361 x 80 with an 18 pt bar between two 30 pt calendar icons; protection card; society cards 361 x 161 to 172 with 54 pt art, 19 bold title, 19 / 28 grey text and either a blue caps action or the word for locked in `#AFAFAF`. All flat; the action is the text.

**Friends tab:** orange header with art to y 314, title, then one container with five rows of 72 + 2. Empty rows show the dashed circle and a grey invitation, so the page always has five places.

### 4.10 Avatar builder

[`avatar-2025-skin-disabled`](https://mobbin.com/screens/45ffdda1-0bda-455b-bcbe-42c0f747ccc7), [`avatar-2025-skin-selected`](https://mobbin.com/screens/50ba3e32-7cca-4c97-b757-cccdec716e76), [`avatar-2025-expression`](https://mobbin.com/screens/8ff1c3a4-5294-4303-9b95-c65ba27062a5), [`avatar-2025-hair`](https://mobbin.com/screens/bdd87252-a1b6-42fe-b045-2729c61e77ab), [`avatar-2025-haircolor`](https://mobbin.com/screens/54a16d30-3558-4c8a-84fb-1acee2ce9748), [`avatar-2025-glasses`](https://mobbin.com/screens/daa716b6-85d4-4273-8d38-e8b19034d281), [`avatar-2025-background`](https://mobbin.com/screens/6ac0d664-d880-4cac-9cd5-e4b32bffe08c). Way in: [`profile-2025-create-avatar-sheet`](https://mobbin.com/screens/4b502521-d764-44e2-b76a-f905d1507bcd). 2026: [`avatar-2026-suits-buy`](https://mobbin.com/screens/9e7ec368-926a-4aca-b6a7-5a9f301b9135), [`avatar-2026-suits-locked`](https://mobbin.com/screens/c9204869-0655-4b78-a8ee-16b7f8966350), [`avatar-2026-suit-detail-locked`](https://mobbin.com/screens/164b4807-1059-4bdf-bf9c-65226708833f), [`avatar-2026-suit-unlocked`](https://mobbin.com/screens/2df438b2-5c11-49f3-af79-1e4de036b85d).

| y | Part |
|---|---|
| 59 to 107 | X, title, DONE as blue caps text |
| 107 to 406 | live preview, 299 tall, on your background colour |
| 406 to 461 | icon tabs, about 79 wide, side-scrolling. Outline icons, grey; the active one is blue with a 2 pt line under it |
| 481 | group title 19 bold |
| 508 to 567 | swatches 58 x 59, pitch 70, side-scrolling |
| 619 on | tiles 112 x 125, three across, row pitch 137 |

**States:** selected = blue border, lip and fill. DONE is `#E5E5E5` until something changes. Backgrounds use the same swatches in a 5-column grid.

**2026 tiles** have a 27 pt footer band that carries the condition: a padlock on `#F7F7F7`, a price in blue on `#ECF9FF` (`#C6ECFF` when selected), purple for rare. The name sits under the tile, 15 bold, grey, blue when selected. The one large button over the preview changes with the choice: buy, or a grey line saying how to unlock.

### 4.11 Stories

[`stories-2025-library`](https://mobbin.com/screens/e2e48fe1-3128-4f46-bfc0-fedb163d7987), [`stories-2024dec-library`](https://mobbin.com/screens/96dfe450-93b9-4f8e-b220-770764a0f8d1), [`stories-2024dec-scrolled`](https://mobbin.com/screens/9834839b-ffb1-4579-a32f-58e78b3b423f), also [`practice-2025-videocall-topics`](https://mobbin.com/screens/f8f38286-b1c6-476d-bb7d-07451d397d64). Flow: [Stories](https://mobbin.com/flows/416a1e46-c474-4168-bda4-8846cdffcaa1).

- Top: the suggested story. 23 bold title, 19 / 28 line, 76 x 80 art, full-width button.
- Below a full-width line: "library" 19 bold, then two columns at x 49 and 231, pitch 181 x 178.
- **Tiles are coloured keys**: 113 x 113 face + 5 pt lip in a darker shade of the same colour (`#4270C0` over `#2E5CAA`, `#9069CD` over `#6C43AF`, `#FF7978` over `#D94545`), radius 19, no border. The drawing spills over the edges by up to 15 pt. Title 15 bold centred, 15 below.
- The button stays pinned when you scroll.

### 4.12 Letters

[`letters-2024-top`](https://mobbin.com/screens/b98a0905-fda1-41a1-9f1f-e3d60c4ba059), [`letters-2024-progress`](https://mobbin.com/screens/46ce4ee8-d700-46e4-a3ba-e22024b3cc9f), [`letters-2024-scrolled`](https://mobbin.com/screens/216f08c3-5078-424a-8d81-c5486e00cc28), [`letters-2024-coachmark`](https://mobbin.com/screens/bd5fba67-57b4-440b-91a2-b56a8f8cd252), [`letters-2024-home-tabbar`](https://mobbin.com/screens/01013624-3110-44f4-a06c-45818f6f20c6). Flow: [Letters](https://mobbin.com/flows/95ecf8aa-113c-473f-bb7c-8bbe6e703f58). Only the July 2024 build is in Mobbin.

- Centred 23 bold title, two lines of 19 / 28 grey, a full-width button. On scroll the button pins at y 75 with a full-width line at 137.
- Grid 4 across: tiles 83 x 76, 10 apart, 11 between rows. Glyph 17 tall, sound 13 grey, an 8 pt bar 63 wide with a yellow fill.
- Rows are always full: missing places are filled with a flat `#F7F7F7` tile of the same size and radius.
- Groups are split by a centred 19 bold title with a 2 pt line on each side.
- **First visit:** the page dims, the tab icon shows through a 75 pt white circle, and a white bubble (274 x 66, 19 bold) points at it. No button; you press the tab itself.

### 4.13 Notifications

Settings: [`notifications-2025-settings`](https://mobbin.com/screens/c8bef260-406c-4e6f-a958-bcb5402099fb), [`reminders-2025-on`](https://mobbin.com/screens/7f2c45ff-a370-471c-be58-b87c6cd7b93d), [`reminders-2025-off`](https://mobbin.com/screens/ec850b9f-5407-470f-8d3c-548f4ac5c2df), [`settings-2025`](https://mobbin.com/screens/5c8c0436-be5e-42ab-b02b-2d1b3bf7316a). Older: [`notifications-2024-settings`](https://mobbin.com/screens/5f46ad38-1625-4826-bc75-61c36c815f2a), [`reminders-2024-loading`](https://mobbin.com/screens/154645a4-a1d0-4cd9-85be-a3b486dbc584), [`reminders-2024-off`](https://mobbin.com/screens/5ead93ce-0f67-4362-b42b-5901081dfb16), [`reminders-2024-timepicker`](https://mobbin.com/screens/46b966c9-7d3d-48ba-b018-d797895e2fb5), [`settings-2024`](https://mobbin.com/screens/f83379bd-76d5-4985-92a5-f28fa9a0b7e7). Flows: [2025](https://mobbin.com/flows/dc559078-8954-45ca-997d-3bd08e65ecc2), [2024](https://mobbin.com/flows/ccba2c23-2780-4327-b6e2-613607f91d29).

There is no inbox list in any iOS capture. In July 2024 the yellow bell (then a row in the More menu, a tab by Dec 2024) led to the feed; since 2025 the feed has its own heart tab and the bell is gone.

| Part | Geometry |
|---|---|
| Settings row | no box. 19 bold at x 17, 10 x 17 chevron ending x 374, pitch 56 |
| With a description | 15 / 24 regular `#777777` under it; pitch 68 for one line, 92 for two |
| Group label | 15 bold caps `#AFAFAF`, sections split by a 2 pt line inside the 16 margins |
| Toggle | **a key on a rail**: track 56 x 23, round; knob 28 x 32, white, 2 pt border, 4 pt lip, radius 8, taller than the track. Off: everything `#E5E5E5`. On: track and knob border blue, knob at the right |
| Channel chips | two 31 x 32 keys, phone and mail. On: blue selected style. Off: white with `#E5E5E5` icon |
| Value row | the value itself is the control, 19 regular blue |

**States:** while saving, the toggle is replaced by three 8 pt blue dots. When a switch makes another row pointless, that whole row goes `#AFAFAF` but stays.

### 4.14 The More menu and extra tabs

[`more-2025-menu`](https://mobbin.com/screens/8a97217b-46a3-4928-95f0-871368f61258), [`more-2026-menu`](https://mobbin.com/screens/1bc580d6-33fc-4576-bfaf-9ca8e6d790e2): the last tab opens a drawer that sits **on top of the tab bar**, which stays bright while the page dims 40%. Rows 72 + 2 pt line, 24 pt icon at x 23, 19 bold at x 69. Square corners.

| Tab | Worth taking |
|---|---|
| Games [`math-2025-games`](https://mobbin.com/screens/a01507b1-1677-4f3e-9a23-50cdf6807b44) | blue hero to y 222 with one line of help, then 2 x 2 keys of 157 with a 6 pt bottom edge, 32 apart, 85 pt line icons, names under the tiles |
| Start page [`math-2025-game-start`](https://mobbin.com/screens/dd8b6b31-0668-4f27-9cb4-830914b79ea3) | art, 23 / 28 bold rule, one 287 x 70 flat box split in two (caps label over a blue value), button |
| Chess [`chess-2025-tab`](https://mobbin.com/screens/b4ef9516-8b0c-4c0e-b067-89f0dc563d5e) | the whole tab in one colour, stat tiles with a darker cap (100 x 84, 21 pt cap), two white keys |
| Songs [`music-2025-songs`](https://mobbin.com/screens/1e355853-bc73-4fe0-8b5b-96c7824216b4), [`music-2025-search`](https://mobbin.com/screens/3dc9ead7-cbb6-430a-9b0d-3c84b23ff256) | filter pills 33 tall, fully round, no lip; locked rows in greyscale with padlock + unit; the match in blue while searching |
| Subscription [`subscription-2025-tab`](https://mobbin.com/screens/fd3e8e2e-0b82-4e2f-8223-b410a3e325f9) | black hero to 257, people rows, feature rows whose action is a caps text in the plan colour |

## 5. States, one table

| State | What changes | What never changes |
|---|---|---|
| Idle | grey border + thick bottom | |
| Selected | border, lip `#84D8FF`; fill `#DDF4FF`; text label blue; the icon takes its own bright colour (green heart, blue phone) | size, place |
| Selected, buying | border 2 to 4 pt, tick on the corner | no lip in either state |
| Pressed (from the parts, not seen in a still) | face down 4 (solid) or 2 (white), lip covered | bottom edge |
| Disabled | grey face at the lower position, no lip | bottom edge, width, label text |
| Busy | three dots in place of the label or toggle | width and height |
| Done | even 2 pt outline, grey icon and words, past tense | footprint |
| Added | key swapped for a green caps word | position |
| Claimed | grey word, open chest | row and lip |
| Locked | art and word grey | row, lip, size, place in the list |
| Not revealed | grey `?`, grey line, empty bar | row layout |
| Empty list | the container or the places are drawn anyway: dashed circles, sample rows, silhouettes | layout |
| Running | orange clock + time left | |
| New | red chip with white ring | |
| Waiting | red dot or count | |
| Milestone | the whole header changes colour | layout |

## 6. What changed from 2024 to 2026

| Screen | 2024 | Dec 2025 on |
|---|---|---|
| Quests | rows in a bordered card, own icon, chest on the bar's end, orange timer, yellow bars | no card, no icon, chest to the right, grey timer, month-colour bars |
| Profile overview | four bordered tiles, 174 x 71 | icon + value on the page |
| Profile sections | 23 bold headings, bordered groups, VIEW ALL | 15 caps grey labels, no groups, chevron |
| Leaderboard | bordered time/places box, 69 pt rows, 45 avatars, ink scores | time under the title, 72 pt rows, 48 avatars, grey scores, a second line with course and level |
| Settings | grouped bordered lists | plain rows |
| Feed | bordered cards | posts on the page |
| Tab bar | drawn, shaded icons | flatter two-tone icons, same size and place |

What lost its border was information and plain navigation rows. What kept a border with a lip is something you press to act. The app got calmer, and the keys stand out more.

Still boxed in 2025: the streak page's calendar, stat tiles and cards. They use the even border, so the rule holds.

## 7. As CSS

Rendered at 3x in Chromium and measured against the real crops: outer sizes, edge thickness and colours match, and the bottom edge does not move when a key is pressed or disabled (`tabs-board-5-css-proof.png`). Sizes are Duolingo's; the pressed travel follows from the parts.

```css
/* white key: rows, tiles, secondary buttons. Outer height = height + 2 */
.key        { background:#fff; border:2px solid #E5E5E5; border-radius:12px;
              box-shadow:0 2px 0 #E5E5E5; margin-bottom:2px; }
.key.on     { background:#DDF4FF; border-color:#84D8FF; box-shadow:0 2px 0 #84D8FF; color:#1CB0F6; }
.key:active { transform:translateY(2px); box-shadow:none; }

/* solid key: 44 face + 4 lip = 48 */
.cta          { height:44px; margin-bottom:4px; border:0; border-radius:13px;
                background:#1CB0F6; box-shadow:0 4px 0 #1899D6; color:#fff; font:700 15px/1 var(--font); }
.cta:active,
.cta:disabled { transform:translateY(4px); box-shadow:none; }      /* disabled IS the pressed position */
.cta:disabled { background:#E5E5E5; color:#AFAFAF; }

/* flat container: same line on all four sides, never a shadow */
.box         { border:2px solid #E5E5E5; border-radius:15px; }
.box > * + * { border-top:2px solid #E5E5E5; }

/* progress bar */
.bar   { position:relative; height:20px; border-radius:10px; background:#E5E5E5; }
.bar i { display:block; position:relative; height:100%; min-width:20px; border-radius:10px; background:var(--fill); }
.bar i::before { content:""; position:absolute; inset:3px 8px auto; height:4px; border-radius:2px;
                 background:rgb(255 255 255 / .2); }
.bar b { position:absolute; inset:0; text-align:center; font:700 15px/20px var(--font); color:#fff;
         -webkit-text-stroke:4px var(--fill); paint-order:stroke fill; }   /* 2 pt shows outside the digits */
```

Two traps. The lip is outside the box, so its 2 or 4 px must be kept free: use `gap` in a flex or grid parent, because in plain block flow the bottom margin collapses. And do not build the lip from `border-bottom` plus a height change: with a fixed height the bottom edge slips 2 px on press.

## 8. Not found or not certain

- **No still shows a finger down.** Travel is worked out from the parts and from where the disabled face sits.
- **Timing and easing** cannot be read from stills: bar fills, chest opening, the late button on the bought screen, scroll collapse.
- **Offline, error and loading versions** of these tabs: two searches returned nothing.
- **Notifications inbox** does not exist as a screen in the iOS captures.
- **Letters** is only there in the July 2024 build; **demotion zone** and **first place** only in 2024 builds.
- **"Equipped" and "out of stock"** wording does not appear. The nearest are a count, a running timer, claimed, locked and cannot afford.
- **Locked or finished story tiles** were not captured.
- **Dark mode** was not captured.
- **Inferred, not seen:** that leaderboard rows open a profile, and that the sticker on your own avatar opens a picker.
- **Letter spacing** on caps labels was not measured (no copy of the font to compare with). It is visibly open.
- Mobbin sent a usage notice, not an error, on the last two searches: "Your Mobbin AI usage is high this month. Usage is unlimited during beta. If your usage stays at this level, you may need to purchase more credits once limits take effect."

## 9. Every shot on disk

Local file: `(session scratch, not kept) mobbin/tabs/NAME.webp`

**Practice hub.** [`practice-2024dec-hub`](https://mobbin.com/screens/c5f3d5ca-e76f-4552-aa58-b262cd741a4f), [`practice-2024dec-hub-top`](https://mobbin.com/screens/c12e5387-77f2-40fc-8545-e75ab6311578), [`practice-2024dec-videocall-upsell`](https://mobbin.com/screens/da2690b0-ca94-4567-8e45-86c097f5aa04), [`practice-2025-hub-scrolled`](https://mobbin.com/screens/4c26a464-b592-403a-b3f5-849f10a766cc), [`practice-2025-hub-top`](https://mobbin.com/screens/7bb8916e-d373-43c3-9614-70afaf9abfed), [`practice-2025-mistakes`](https://mobbin.com/screens/8cde9130-c7ea-42f9-ae63-ea16351abc45), [`practice-2025-videocall-topics`](https://mobbin.com/screens/f8f38286-b1c6-476d-bb7d-07451d397d64), [`practice-2025-words`](https://mobbin.com/screens/946faf6e-343e-4454-906e-c624272e8902), [`practice-2025-words-scrolled`](https://mobbin.com/screens/a47d0400-435b-4be7-b1ba-16cc97ad36a9)

**Quests.** [`quests-2024-badges-empty`](https://mobbin.com/screens/09095a73-75d2-4bc2-964a-8f685ad7073e), [`quests-2024-daily-first`](https://mobbin.com/screens/48f5d484-e905-4e64-ae22-626b53a86b07), [`quests-2024-daily-scrolled`](https://mobbin.com/screens/d3dbc1f4-94b8-46cc-ae04-11933ce750cd), [`quests-2024-friends-scrolled`](https://mobbin.com/screens/6bd5dd34-9227-4dc7-92c0-9ef67fa96aa9), [`quests-2024-july-challenge-top`](https://mobbin.com/screens/a7ff1887-f1bd-4ed7-b683-cd7df580ead9), [`quests-2024dec-badges-empty`](https://mobbin.com/screens/41ae3e8e-1b1c-427f-99c2-1e7d7c7d17b0), [`quests-2024dec-badges-list`](https://mobbin.com/screens/f451098a-aaf7-439d-8b73-fbda57428e75), [`quests-2024dec-challenge-completed-clash`](https://mobbin.com/screens/5ca32684-6068-4d54-9b9e-7c9ad6efd10d), [`quests-2024dec-daily-list`](https://mobbin.com/screens/0e84d23b-8cbe-4abd-b83b-0e912d8f9afa), [`quests-2024dec-friends-scrolled`](https://mobbin.com/screens/487744f0-3ab6-4b38-b861-4d5b6a69cbaf), [`quests-2024dec-upcoming-locked`](https://mobbin.com/screens/d7683652-e5de-49f4-b96a-2dba0c2040c1), [`quests-2024dec-welcome-friends`](https://mobbin.com/screens/eaeb88b5-6e69-4903-b71f-a0b9a62736f2), [`quests-2025-daily-list`](https://mobbin.com/screens/0b1b367c-1d8c-493f-8d77-d1d895ae613d), [`quests-2025-friends-complete-highfive`](https://mobbin.com/screens/30e202bf-259b-4d41-83de-4adebaaa892a), [`quests-2025-friends-gift-boost`](https://mobbin.com/screens/8ae78daf-2be0-4ffa-9dca-1cb6f50b76e2), [`quests-2025-friends-inprogress`](https://mobbin.com/screens/db515e34-0a3a-4369-93ba-d2224676d4cf), [`quests-2025-monthly-intro`](https://mobbin.com/screens/88c72596-6ce9-4bc1-901c-8fd76bed3452), [`quests-2025-plus1-point`](https://mobbin.com/screens/60b2c7e0-b3c5-4ebe-ae99-976f7cb8ece6), [`quests-2025-weekend-top`](https://mobbin.com/screens/9f9ad31c-ec4e-4a7c-98a0-764d40835315), [`quests-2026-all-complete`](https://mobbin.com/screens/d530dada-6595-4901-8541-1895451c7863), [`quests-2026-claim-suit`](https://mobbin.com/screens/2e232372-827c-46f4-828e-9ce42af9d4ad), [`quests-2026-suit-top`](https://mobbin.com/screens/e5c1fac7-5244-474c-90a5-2f54234da188), [`quests-2026-weekend-daily`](https://mobbin.com/screens/f35dbc35-4569-483e-9d66-cc3a7832b8f2)

**Leaderboards.** [`league-2024-diamond`](https://mobbin.com/screens/ea5e366b-3b45-453e-895a-0206915a0040), [`league-2024-shields-demotion-rows`](https://mobbin.com/screens/5fa52e03-3579-4b5d-9fb8-ecaff5864aa6), [`league-2024-shields-scrolled`](https://mobbin.com/screens/aa67e059-2e26-4bde-8a6f-3725bed61151), [`league-2024-shields-top`](https://mobbin.com/screens/94bc31ac-fc43-4ca1-9fa3-825fb53acd29), [`league-2024-welcome`](https://mobbin.com/screens/8e7417e8-4014-420b-a009-688272455a47), [`league-2024dec-demotion-zone`](https://mobbin.com/screens/fdb6a083-2e80-49f5-a8b9-a3747c67f9c0), [`league-2024dec-diamond`](https://mobbin.com/screens/60daaee1-0e95-4d9a-909b-373ebe7f5d1a), [`league-2024dec-locked`](https://mobbin.com/screens/b28c8395-f990-43e6-95ab-f445d7f112ea), [`league-2024dec-promoted-silver`](https://mobbin.com/screens/cf8cea43-1ea1-41af-a012-3dbbb6c6228d), [`league-2024dec-promotion-zone`](https://mobbin.com/screens/e9cbe9ba-7b92-4346-a84c-39546ab0b9b9), [`league-2024dec-result-first`](https://mobbin.com/screens/e3d25b74-62f5-4022-adfb-5b64dc31cb15), [`league-2024dec-reward-gems`](https://mobbin.com/screens/bfc13ab8-863b-455b-9602-011f9c9aee1f), [`league-2024dec-silver-list-mid`](https://mobbin.com/screens/13faec06-ef64-47c4-b128-39947bed7280), [`league-2024dec-silver-list-top`](https://mobbin.com/screens/f01496dd-50ec-4b12-8adb-b583b5997fdd), [`league-2024dec-welcome`](https://mobbin.com/screens/fe8955e0-9de1-4c7e-8305-d1555f63ef2f), [`league-2025-locked`](https://mobbin.com/screens/baeadfed-3790-43a8-b6f7-0afd4e4368a1), [`league-2025-movedup-silver`](https://mobbin.com/screens/790f98ad-76bd-4145-91ba-9c8173dc99d4), [`league-2025-promo-ownrow`](https://mobbin.com/screens/7015949b-ed19-42f7-9f94-c08794c95c8a), [`league-2025-promo-ownrow-b`](https://mobbin.com/screens/3ca570fe-9e97-4e65-85eb-3e544a7eacab), [`league-2025-result-9`](https://mobbin.com/screens/99e7f2d1-6876-4848-b5cf-dbd596d2e0ce), [`league-2025-top`](https://mobbin.com/screens/aea875c3-ba2c-4a72-928c-1cef67817142), [`league-2025-willyoumakeit`](https://mobbin.com/screens/5966689f-bae2-476e-8afd-57402080775b)

**Shop.** [`shop-2024dec-buy-sheet`](https://mobbin.com/screens/b0bc2582-2c99-44a8-ab09-ad5e01b18215), [`shop-2024dec-buy-sheet-burst`](https://mobbin.com/screens/d91bf478-4673-4586-9e50-fb5895eed864), [`shop-2024dec-buy-sheet-success`](https://mobbin.com/screens/7421ef54-8d66-4018-90ee-38e3caf226f2), [`shop-2024dec-chest-gems`](https://mobbin.com/screens/a7f22450-0c7c-4beb-9468-446875dbd31d), [`shop-2024dec-free-chest-claim`](https://mobbin.com/screens/632752f0-4489-4c7f-a2c8-1e245074213f), [`shop-2024dec-free-chest-claimed`](https://mobbin.com/screens/8c7ac148-e4a9-428c-a261-0dcc8a344983), [`shop-2024dec-gems`](https://mobbin.com/screens/46d7cd6d-e313-4565-b04a-a3329b022111), [`shop-2024dec-items-new`](https://mobbin.com/screens/bcf3dc5e-d9db-4a17-ba2d-b4763a5d9ce2), [`shop-2024dec-merch`](https://mobbin.com/screens/3f083e11-785e-43c1-b836-8912c2bc9ade), [`shop-2024dec-offers-new-start`](https://mobbin.com/screens/1333854c-3c84-4863-b405-f062ea5b4b16), [`shop-2024dec-packs-popular`](https://mobbin.com/screens/895c291b-196a-43a7-a8ed-88f8682ad21f), [`shop-2024dec-packs-single`](https://mobbin.com/screens/e15f728b-fb14-424f-9f4d-f1d83997079e), [`shop-2024dec-sheet-earn-boost`](https://mobbin.com/screens/4e5b65f1-27c8-4bcd-8251-716cc0aa599a), [`shop-2024dec-super-banner`](https://mobbin.com/screens/1761398a-128b-4a86-937b-e8776bdffdd4), [`shop-2024dec-timerboost`](https://mobbin.com/screens/f9d162b6-ca6c-430f-a18a-9ca695becb84), [`shop-2024dec-timerboost-b`](https://mobbin.com/screens/5c64abcc-49a4-4169-aa10-cc297e1cee9b), [`shop-2025-items`](https://mobbin.com/screens/7d598de9-a3d4-412b-871b-7dcc86238489), [`shop-2025-items-boostactive`](https://mobbin.com/screens/20648f0c-b648-4ed6-a165-0708eacf58eb), [`shop-2025-items-x0`](https://mobbin.com/screens/dcaefc90-3198-4685-843b-7c40a43e1384), [`shop-2025-locked-chests`](https://mobbin.com/screens/102ada31-f18d-4fc0-a66c-73f41d7c3993), [`shop-2025-offers-claim`](https://mobbin.com/screens/f3cdc366-655c-4833-85e3-67e8fc26d0e2), [`shop-2025-offers-claimed`](https://mobbin.com/screens/a9f8d384-c6e5-440c-8f5a-20c1804207d7), [`shop-2025-purchase-success`](https://mobbin.com/screens/a971f389-6765-4fee-83ff-90cbaf991ed9), [`shop-2025-sheet-popular`](https://mobbin.com/screens/ed94a1ed-6551-4479-ad21-565a5b0c7917), [`shop-2025-sheet-single`](https://mobbin.com/screens/6023a11b-1bd8-4cd3-9e5d-01793e54ee84), [`shop-2026-suit-event`](https://mobbin.com/screens/9f5376b7-6952-41dd-9de4-eebb79c72a6a), [`shop-2026-suit-event-scrolled`](https://mobbin.com/screens/aec95114-c3c8-4ce6-82c1-2bcf5577e0ce)

**Shop: cannot afford.** [`hearts-2024-sheet-disabled`](https://mobbin.com/screens/163037d7-1bc3-41eb-8909-aef55bccd135)

**Profile.** [`profile-2024-create-avatar-sheet`](https://mobbin.com/screens/cb3eed4b-e507-429a-abc8-ee5582c8d34e), [`profile-2024-overview`](https://mobbin.com/screens/d910ec90-a8ec-4a47-a876-f8aad659b6cf), [`profile-2024-top`](https://mobbin.com/screens/a745d49f-ca11-41e1-8196-68762344bd00), [`profile-2024dec-create-avatar-sheet`](https://mobbin.com/screens/d61787cc-a69c-4d06-8b57-a674ffd55d1d), [`profile-2024dec-overview`](https://mobbin.com/screens/5a3ed875-45b5-4df5-8f61-686c195d6e89), [`profile-2024dec-overview-b`](https://mobbin.com/screens/0e664173-d214-4df8-a13c-72dfd2331b80), [`profile-2024dec-overview-super`](https://mobbin.com/screens/d78cfcef-559c-4499-8043-e8666a9d5ddd), [`profile-2024dec-top`](https://mobbin.com/screens/2a9302af-51a5-4190-a1ed-29b75ba01b73), [`profile-2025-create-avatar-sheet`](https://mobbin.com/screens/4b502521-d764-44e2-b76a-f905d1507bcd), [`profile-2025-other-blocked`](https://mobbin.com/screens/2d53a67b-b0e7-4cef-938d-ac43b858d8d9), [`profile-2025-other-follow`](https://mobbin.com/screens/00604675-8c71-49e9-b454-4924ace45e4d), [`profile-2025-other-scrolled`](https://mobbin.com/screens/342771f7-1af2-43ae-a30b-1efc00ff2ffc), [`profile-2025-scrolled-emptyfamily`](https://mobbin.com/screens/7dc56e7a-5099-44aa-88c1-5a8cb629eab6), [`profile-2025-scrolled-full`](https://mobbin.com/screens/e3cbb3e4-4f12-4e88-b0c8-a5f6cacd455e), [`profile-2025-scrolled-new`](https://mobbin.com/screens/6fc3542d-206a-486f-999f-aa1fb9ca8a97), [`profile-2025-top-max`](https://mobbin.com/screens/e6a9e431-16cc-4e83-b42b-03aceaaf9fe1), [`profile-2025-top-noavatar`](https://mobbin.com/screens/64ee7bc1-2fbd-4f2d-a5e1-8c27805ba882), [`profile-2025-top-super-promo`](https://mobbin.com/screens/b0fe0b3e-1619-46da-bc4e-8147f2da3b61), [`profile-2026-suit`](https://mobbin.com/screens/c85d1118-8d07-4346-ae1f-04a35a6405dc)

**Achievements.** [`achievements-2025-detail-earned`](https://mobbin.com/screens/6e64c8e4-fabb-471b-b515-a3c87be4ba99), [`achievements-2025-detail-locked`](https://mobbin.com/screens/cf300909-93e0-42c1-9612-5ef9e96d0dea), [`achievements-2025-grid`](https://mobbin.com/screens/27423508-e523-49a9-a2bd-2c8eabe9e661), [`achievements-2025-grid-bottom`](https://mobbin.com/screens/9692c41e-5466-4f6c-b3fd-829690fd0da2), [`achievements-2025-grid-empty`](https://mobbin.com/screens/3daecc35-91bc-45d7-975b-7d9d24024cfc)

**Monthly badges.** [`badges-2025-monthly`](https://mobbin.com/screens/021cfe8b-04e2-456b-821e-fe8a8ffb72ea), [`badges-2025-monthly-2024`](https://mobbin.com/screens/c305d492-71c0-433b-99e7-71309ec14278)

**Feed.** [`feed-2024-article`](https://mobbin.com/screens/53889242-d6f5-4cf8-a01b-bbbefb213582), [`feed-2024-news-cards`](https://mobbin.com/screens/36cff226-f487-4db5-b50a-03aa8e646f75), [`feed-2024-news-cards-b`](https://mobbin.com/screens/8deeeb91-48c2-4b38-a633-1d66da6b25d6), [`feed-2024-top-cards`](https://mobbin.com/screens/739a0c14-f952-444f-af03-524fa4d705dd), [`feed-2025-comments-sheet-posted`](https://mobbin.com/screens/7ba39140-b5aa-4706-b142-0e5554e2c7cf), [`feed-2025-comments-sheet-typing`](https://mobbin.com/screens/a1693910-f108-4d55-9c4f-7bdfb9b3ae33), [`feed-2025-empty-addfriends`](https://mobbin.com/screens/371836a0-f865-444a-bef7-248cf4426f9b), [`feed-2025-posts`](https://mobbin.com/screens/962f68e8-5bd0-45ae-a682-9eb870c3eeab), [`feed-2025-posts-comment`](https://mobbin.com/screens/7eeb55eb-6731-47ec-a4b2-5e0df29092e6), [`feed-2025-reactions-list`](https://mobbin.com/screens/c75877f2-1b93-4899-a347-e842e5098b94), [`feed-2025-sentences`](https://mobbin.com/screens/d94e1252-644a-4576-8896-0704cc78dc3f), [`feed-2025-sentences-liked`](https://mobbin.com/screens/1c076459-8fc2-4c39-aae9-c9f7aa4dfccd)

**Friends.** [`friends-2025-followers`](https://mobbin.com/screens/24c07324-0581-4865-a8ef-dc9a3a8e68f8), [`friends-2025-followers-empty`](https://mobbin.com/screens/0f7a3251-b2bb-4684-9046-1035f741eed6), [`friends-2025-following`](https://mobbin.com/screens/b7ffce18-3bb0-4b2f-8d3d-2ee3babc0625), [`friends-2025-invite-members`](https://mobbin.com/screens/57b1413c-ae55-4545-ac14-48e6639489e4), [`friends-2025-invite-members-added`](https://mobbin.com/screens/8afd44c1-a800-4b64-a597-0de766e87a66), [`friends-2025-search`](https://mobbin.com/screens/d093d329-9c20-4b9b-bc6c-e45f56f0f5ca), [`friends-2025-streak-invite`](https://mobbin.com/screens/e6729e71-e323-45c5-9de0-038b150818f3)

**Family.** [`family-2025-manage`](https://mobbin.com/screens/c7ad1e3d-b6cb-403d-a0f8-707799365e2d)

**Streak.** [`streak-2024-calendar`](https://mobbin.com/screens/b31243b2-d5d5-4b56-a4fd-8c99e338f162), [`streak-2024-calendar-society-locked`](https://mobbin.com/screens/20103753-e753-47ce-831a-38ab3d67585e), [`streak-2024-friends-empty`](https://mobbin.com/screens/75d39a94-895d-4143-a9f2-5782905a160c), [`streak-2024-friends-one`](https://mobbin.com/screens/6675062e-d7a5-4343-88e6-1ac4ccb9115f), [`streak-2024-top-extended`](https://mobbin.com/screens/8f8ed0e1-d2c4-4091-946d-c3bf57ff83c2), [`streak-2024-top-notextended`](https://mobbin.com/screens/245ffe62-887c-4c22-a9e4-0cd9aa68a8c3), [`streak-2024dec-friends-empty`](https://mobbin.com/screens/5070167b-000a-4d9a-a755-f6c0e5b91b86), [`streak-2024dec-friends-nudge`](https://mobbin.com/screens/aac2fb6e-139c-4826-8ac7-c9a802821cd3), [`streak-2024dec-society-588`](https://mobbin.com/screens/3059cca4-cded-4115-9fd6-96a3fba51df2), [`streak-2024dec-society-588-b`](https://mobbin.com/screens/ac998c58-b8e8-4637-a33e-e896af579b4f), [`streak-2024dec-society-gold`](https://mobbin.com/screens/fd4d0638-ee3e-4e68-b004-fb8542c104e2), [`streak-2024dec-society-rewards`](https://mobbin.com/screens/9e8dd1c5-8ee0-4748-a3f5-4b5f7ffb4fc4), [`streak-2024dec-top-extended5`](https://mobbin.com/screens/3b5301d7-d93e-4c96-8bcd-5787a22d93b6), [`streak-2024dec-top-lessthan2h`](https://mobbin.com/screens/7aee41f9-595c-4793-91b5-e68c4612495e), [`streak-2025-calendar-goal`](https://mobbin.com/screens/736a41b0-0984-4010-b7da-33a2c922d0b9), [`streak-2025-calendar-tooltip`](https://mobbin.com/screens/b7578a37-b5f0-4921-a9c2-3b42bad94eb9), [`streak-2025-day1`](https://mobbin.com/screens/739be3b0-b1a3-4d8b-a2aa-e387c07be210), [`streak-2025-friends-empty`](https://mobbin.com/screens/d1ba4abc-768c-4722-9c11-c2336900bba7), [`streak-2025-friends-invite-pending`](https://mobbin.com/screens/2b900644-c76a-4c94-b4cb-91a31c6a36ae), [`streak-2025-friends-list`](https://mobbin.com/screens/e570e5bb-54f0-4621-adac-5cd9171c9e58), [`streak-2025-friends-one`](https://mobbin.com/screens/f82d5526-e18b-4117-87ba-b4300f6ca500), [`streak-2025-friends-slots`](https://mobbin.com/screens/0fbcf81a-0701-4cc1-950d-5202751760ca), [`streak-2025-friendstreak-moment`](https://mobbin.com/screens/eebf51b7-7358-477b-ba2b-e2ed8aedbef2), [`streak-2025-frozen`](https://mobbin.com/screens/1755644a-3b98-4a8e-906f-0ef606e166eb), [`streak-2025-goal-picker`](https://mobbin.com/screens/e2891a87-9018-41a0-a755-cb0ed32913b7), [`streak-2025-goal-society-locked`](https://mobbin.com/screens/fbef2d10-7767-41e4-8a9f-825e022ead13), [`streak-2025-icon-sheet`](https://mobbin.com/screens/4d8b862f-103a-4f0c-a23d-4fa68d2211d0), [`streak-2025-perfect-top`](https://mobbin.com/screens/801382ea-9bcc-4fd6-b461-a14b36161486), [`streak-2025-protection-society`](https://mobbin.com/screens/64e6436a-7982-437f-862b-62748636aa0e), [`streak-freeze-refill-sheet`](https://mobbin.com/screens/3b18d128-382c-4604-9f98-214c7d239779)

**Avatar builder.** [`avatar-2025-background`](https://mobbin.com/screens/6ac0d664-d880-4cac-9cd5-e4b32bffe08c), [`avatar-2025-expression`](https://mobbin.com/screens/8ff1c3a4-5294-4303-9b95-c65ba27062a5), [`avatar-2025-glasses`](https://mobbin.com/screens/daa716b6-85d4-4273-8d38-e8b19034d281), [`avatar-2025-hair`](https://mobbin.com/screens/bdd87252-a1b6-42fe-b045-2729c61e77ab), [`avatar-2025-haircolor`](https://mobbin.com/screens/54a16d30-3558-4c8a-84fb-1acee2ce9748), [`avatar-2025-skin-disabled`](https://mobbin.com/screens/45ffdda1-0bda-455b-bcbe-42c0f747ccc7), [`avatar-2025-skin-selected`](https://mobbin.com/screens/50ba3e32-7cca-4c97-b757-cccdec716e76), [`avatar-2026-suit-detail-locked`](https://mobbin.com/screens/164b4807-1059-4bdf-bf9c-65226708833f), [`avatar-2026-suit-unlocked`](https://mobbin.com/screens/2df438b2-5c11-49f3-af79-1e4de036b85d), [`avatar-2026-suits-buy`](https://mobbin.com/screens/9e7ec368-926a-4aca-b6a7-5a9f301b9135), [`avatar-2026-suits-locked`](https://mobbin.com/screens/c9204869-0655-4b78-a8ee-16b7f8966350)

**Stories.** [`stories-2024dec-library`](https://mobbin.com/screens/96dfe450-93b9-4f8e-b220-770764a0f8d1), [`stories-2024dec-scrolled`](https://mobbin.com/screens/9834839b-ffb1-4579-a32f-58e78b3b423f), [`stories-2025-library`](https://mobbin.com/screens/e2e48fe1-3128-4f46-bfc0-fedb163d7987)

**Letters.** [`letters-2024-coachmark`](https://mobbin.com/screens/bd5fba67-57b4-440b-91a2-b56a8f8cd252), [`letters-2024-home-tabbar`](https://mobbin.com/screens/01013624-3110-44f4-a06c-45818f6f20c6), [`letters-2024-progress`](https://mobbin.com/screens/46ce4ee8-d700-46e4-a3ba-e22024b3cc9f), [`letters-2024-scrolled`](https://mobbin.com/screens/216f08c3-5078-424a-8d81-c5486e00cc28), [`letters-2024-top`](https://mobbin.com/screens/b98a0905-fda1-41a1-9f1f-e3d60c4ba059)

**Notifications.** [`notifications-2024-settings`](https://mobbin.com/screens/5f46ad38-1625-4826-bc75-61c36c815f2a), [`notifications-2025-settings`](https://mobbin.com/screens/c8bef260-406c-4e6f-a958-bcb5402099fb)

**Reminders.** [`reminders-2024`](https://mobbin.com/screens/ec9b55c5-de95-4324-8f9d-36c715b26a36), [`reminders-2024-loading`](https://mobbin.com/screens/154645a4-a1d0-4cd9-85be-a3b486dbc584), [`reminders-2024-off`](https://mobbin.com/screens/5ead93ce-0f67-4362-b42b-5901081dfb16), [`reminders-2024-timepicker`](https://mobbin.com/screens/46b966c9-7d3d-48ba-b018-d797895e2fb5), [`reminders-2025-off`](https://mobbin.com/screens/ec850b9f-5407-470f-8d3c-548f4ac5c2df), [`reminders-2025-off-b`](https://mobbin.com/screens/497b87e2-0424-4b26-ae0a-7ec9ee55b9af), [`reminders-2025-on`](https://mobbin.com/screens/7f2c45ff-a370-471c-be58-b87c6cd7b93d)

**Settings.** [`settings-2024`](https://mobbin.com/screens/f83379bd-76d5-4985-92a5-f28fa9a0b7e7), [`settings-2025`](https://mobbin.com/screens/5c8c0436-be5e-42ab-b02b-2d1b3bf7316a)

**More menu.** [`more-2025-menu`](https://mobbin.com/screens/8a97217b-46a3-4928-95f0-871368f61258), [`more-2026-menu`](https://mobbin.com/screens/1bc580d6-33fc-4576-bfaf-9ca8e6d790e2)

**Games tab.** [`math-2025-game-start`](https://mobbin.com/screens/dd8b6b31-0668-4f27-9cb4-830914b79ea3), [`math-2025-games`](https://mobbin.com/screens/a01507b1-1677-4f3e-9a23-50cdf6807b44)

**Chess tab.** [`chess-2025-tab`](https://mobbin.com/screens/b4ef9516-8b0c-4c0e-b067-89f0dc563d5e)

**Songs tab.** [`music-2025-search`](https://mobbin.com/screens/3dc9ead7-cbb6-430a-9b0d-3c84b23ff256), [`music-2025-songs`](https://mobbin.com/screens/1e355853-bc73-4fe0-8b5b-96c7824216b4)

**Subscription tab.** [`subscription-2025-nudge-sheet`](https://mobbin.com/screens/fc7db71d-d814-476e-9997-bd704c81c773), [`subscription-2025-tab`](https://mobbin.com/screens/fd3e8e2e-0b82-4e2f-8223-b410a3e325f9)

**Home, for the tab bar.** [`home-2024-score-dropdown`](https://mobbin.com/screens/8e7482bd-86f6-4cf0-8d58-b2fcee71d0a8), [`home-2024dec`](https://mobbin.com/screens/c8b59f19-238b-4a16-aa26-50ef2e19c87b), [`home-2025-streakdim`](https://mobbin.com/screens/a7e8c760-e436-4ac3-a933-ff20b392e038), [`home-2026`](https://mobbin.com/screens/36ece572-4780-4cec-adac-195753fc86cd)

**Video call prompt.** [`practicecall-2024dec-upsell`](https://mobbin.com/screens/f348476a-a180-4970-8c06-05197717cccf)
