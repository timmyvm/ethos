# Home path: the learning path screen, measured

Area: home-path. Source: Duolingo iOS on Mobbin, 146 shots downloaded, 77 measured with PIL.
Everything below is the system (geometry, states, behaviour). Do not carry over their drawings, characters, logo or sentences.

Units are pt. 1179 and 1180 px shots are 393 pt wide, 1206 px shots are 402 pt wide, both 3 px per pt.
Colours are sampled from flat areas of lossy webp, so read them as plus or minus 3 per channel. Where a sample sits on a well known palette value I give that value.
Text sizes come from cap height (cap height divided by 0.71), so plus or minus 0.5 pt.

Checked: I rebuilt the node, ring, bubble, banner and popover from these numbers and laid them over the real shots. All edges land within about 1 px at 3x.
- Overlay proof: `(session scratch, not kept) research/home-path-proof.png` (columns: real, rebuilt, 50/50, difference)
- Paste-ready HTML and CSS with placeholder colours and press states: `(session scratch, not kept) research/home-path-recipe.html`, rendered in `(session scratch, not kept) research/home-path-recipe.png`
- Enlarged crops: `(session scratch, not kept) research/home-path-nodes.png`, `(session scratch, not kept) research/home-path-rings.png`, `(session scratch, not kept) research/home-path-popovers.png`

---

## 1. The nine rules that make it one app

1. **A lip means you can press it.** Coloured things carry a 4 pt lip (nodes 8). White things carry a 2 pt grey outline with 2 to 3 pt extra along the bottom. Nothing with a lip is ever inert. Containers never have one: popover card, score card, phrase bubbles, section-end panel are flat or have an even 2 pt outline. The few pressables without a lip are bar icons, course tiles, speakers, dotted words and blue caps text links.
2. **Disabled is the pressed position.** Face drops by exactly the lip height, lip gone, grey. The bottom edge never moves. CTA enabled: face 753.4 to 797.3, lip to 801.35. Same CTA disabled: face 757.4 to 801.3, no lip (`(session scratch, not kept) mobbin/f9-first-lesson/01.webp` and `(session scratch, not kept) mobbin/f9-first-lesson/02.webp`).
3. **The unit owns one colour.** Banner, nodes, ring, bubble text, popover card, popover button text and the next unit's jump button all take it. Lip = that colour at 80 percent brightness (multiply RGB by 0.8). Beyond that only chests, gold levels, event tiles and reached characters bring their own colours.
4. **One line weight.** 2 pt, #E5E5E5, for every divider, outline and separator. 3 pt only on the course tiles.
5. **One tilt.** Node faces are 70 by 57 ellipses (ratio 0.81). Character ground shadows and the ring use the same tilt, so everything stands on one floor.
6. **Anything that overlaps gets a white keyline.** Bubble over node, badge over icon, NEW tag over tile, progress arc end over its track: 2 to 3 pt of white around it. Nothing ever touches.
7. **One thing moves.** The current node breathes and its bubble bobs. When the popover opens, the glow leaves the node and moves to the popover's button.
8. **Flat stacking.** No shadows, no blur, no fades. The path is hard cut at the banner's bottom edge and at the tab bar line. Popover does not dim the page. Drop-down dims it 50 percent black. Sheets and the More menu dim it 40 percent.
9. **Locked is grey, not hidden.** You always see the shape, the icon and the character of what is next, in grey, and tapping it tells you why.

---

## 2. Which version to copy

| Build | How I dated it | What changed |
|---|---|---|
| May 2026, 402 pt wide (newest, 5 shots) | "May Quest" in the same capture set | New rounded typeface with the same sizes. 24 pt margins. Purple boosted ring with floating dots. Event tiles on the left. JUMP HERE? gains a small icon. |
| December 2025, 393 pt | Calendar in the streak screen | 24 pt banner margins. Segmented ring (one dash per lesson). No START bubble. Flat two-tone tab icons. Energy replaces hearts. Medal at unit end. |
| December 2024 | Trial date in the paywall flow | 16 pt banner margins. One continuous ring. START, CONTINUE, LEVEL UP and OPEN bubbles. Hearts. Glossier tab icons. Laurel cup at unit end. |
| Early to mid 2024 | Lock screen and calendar dates | Same as above, completed nodes show a tick instead of their own icon. |
| 2023 | Oldest look | Full width coloured header block, title row under the stats, padlock icons on locked nodes. Do not copy. [old2023-home-full-bleed-header](https://mobbin.com/screens/d87f7d60-f4d4-4eb7-a69f-4c1171136cc1) |

Node size, lip, zigzag, tab bar height and stat bar position are identical from 2024 to 2026. The popover is identical from 2024 to 2025 (no 2026 popover on Mobbin). Use the 2025 and 2026 numbers for layout.
**My call for us:** keep the START bubble from 2024. The 2025 build drops it, probably because the ring is enough for people who know the path. A new app needs the one word that says where to tap.

---

## 3. Screen skeleton

| Band | 393 x 852 | 402 x 874 |
|---|---|---|
| Safe area top | 0 to 59 | 0 to 62 |
| Stat bar, 52 high | 59 to 111, centre line 84 | 62 to 114, centre line 87 |
| Unit banner face, one line title | 111 to 183 | 114 to 186 |
| Unit banner face, two line title | 111 to 207 | same height, 96 |
| Banner lip | 4 below the face | 4 |
| Path window | 187 to 757 (570) | 190 to 779 (589) |
| Tab bar line | 757 to 759 | 779 to 781 |
| Tab bar content | 759 to 818, 59 high | 781 to 840 |
| Home indicator zone | 34 | 34 |

Tab bar total 95 = 2 line + 59 + 34. The stat bar and banner never scroll. The path scrolls under them.
Shots: [home-fr-s1u1-newest-energy-jump-here](https://mobbin.com/screens/a13f2a69-17ab-48d1-b6bd-9b64b5cd426e), [home-chess-s6u22-newest-current-ring](https://mobbin.com/screens/36ece572-4780-4cec-adac-195753fc86cd), [home-s2u1-first-node-energy25](https://mobbin.com/screens/1702e132-1990-45a8-b78e-c3c6633312d6)

---

## 4. Colours

### Units
| Unit colour | Face | Lip (face x 0.8) | Gloss on done nodes (face + 25 percent white) |
|---|---|---|---|
| Green | #58CC02 | #46A302 | #7CDB39 |
| Blue | #1CB0F6 | #178DC6 | #57C5FB |
| Purple | #CE82FF | #A769CC | #DCA2FE |
| Teal | #00CD9C (sampled #02CEA0) | #02A480 | #42DEB9 |
| Red | #FF4B4B | #CC3C3C | #FF7978 |
| Pink | #FF86D0 (sampled #FE87D4) | #CD6BAA | #FFADE2 |
| Berry | sampled #BD418B | #96336E | not seen |
| Gold (legendary) | #FFC800 | #E5A100, not x 0.8, so it stays warm | #FFE700, icon #CD7900 |

Full width CTAs use a brighter lip than the path: green CTA #58CC02 on #58A700, blue CTA #1CB0F6 on #1899D6. The path lip is the darker of the two.
Colour is authored per unit, not a strict cycle: S1U1 green, S1U2 purple, S1U3 teal, S1U4 green, S1U9 red, S1U10 green, S2U1 blue, S2U2 berry, S2U22 purple.

### Greys
| Use | Hex |
|---|---|
| Heading and body ink | #4B4B4B |
| Secondary ink | #777777 |
| Disabled ink, locked icons, translations | #AFAFAF |
| Next unit title on the path (2025 on) | #A0A0A0 |
| Locked node lip | #B7B7B7 |
| Lines, locked node face, disabled button face, empty stars, ground shadows | #E5E5E5 |
| Locked panel and locked popover fill | #F7F7F7 |
| Selected tint, border | #DDF4FF, #84D8FF |
| Badge red | #FF4B4B |

---

## 5. Top stat bar

Four items, equal gaps across the content width (space-between). Measured left edges on 393: 25.7, 126.7, 207.3, 305. Centre line 25 pt under the safe area.

| Item | Icon size | Number | Colours |
|---|---|---|---|
| Course flag | 29 x 23, radius about 4 | course score, #4B4B4B | flag art |
| Streak | flame 19 x 23, or 23 x 28 with the bright outline | #FF9600, or #F65E4B with the outlined flame | flame #FF9600 + drop #FFC800. Outlined: #FF4B4B inside a #FFD807 edge, white drop |
| Streak, not done today | same flame | #AFAFAF | all #AFAFAF, white drop. This is the only nudge on the bar |
| Gems | 18 x 22 | #1CB0F6 | #1CB0F6 with a light facet |
| Energy | battery 27 x 19 | #FF86D0 | fills left to right in pink, empty part #E5E5E5. Unlimited: purple battery and an infinity sign |
| Hearts (2024) | 23 x 19 | #FF4B4B | #FF4B4B with a light spot, grey at zero |

Number: 17 pt bold (cap height 12), 7.5 to 8 pt right of the icon, always the icon's own colour. No labels, no pills, no backgrounds.
Badge: 7 pt red dot, 2 pt white cut-out, on the icon's bottom right corner.
Shots: [home-s1u10-completed-trophy-10](https://mobbin.com/screens/a5b15916-fba9-4c56-9e9e-db3be35872a5), [home-s2u99-energy-streak-lapsed](https://mobbin.com/screens/a7e8c760-e436-4ac3-a933-ff20b392e038), [hearts-home-unit1-start-bubble](https://mobbin.com/screens/04c95b5c-ff05-4d9b-80c8-2b663c85ebd5)

### What each one opens
| Tap | Opens | Shape |
|---|---|---|
| Flag | Course panel | drops down from the bar, section 6 |
| Hearts (2024) | Hearts panel | drops down |
| Streak | Streak screen | full screen, orange header, PERSONAL and FRIENDS tabs, X top left. [streak-modal-personal-top](https://mobbin.com/screens/739be3b0-b1a3-4d8b-a2aa-e387c07be210) |
| Gems | Shop | full screen, white header, X left, gem count right, 2 pt line at 107. [shop-modal](https://mobbin.com/screens/f3cdc366-655c-4833-85e3-67e8fc26d0e2) |
| Energy (2025 on) | Energy screen | full screen, same header, bar on top, option rows. [energy-modal](https://mobbin.com/screens/d6a2c6fe-f807-4485-b505-7778c7b59847) |

So the newest build keeps the drop-down for one quick switch and gives anything with content a full screen.

---

## 6. Drop-down panel from the stat bar

The bar stays put and undimmed. A white panel continues straight down from it. Square corners, no shadow.

- Line under the bar at 109 to 111, 2 pt #E5E5E5, full width, with a small notch pointing up at the tapped item: 13 wide, 7 high, same 2 pt line, centred on icon plus number.
- Everything below the panel, tab bar included, sits under 50 percent black (white reads #7F7F7F).
- Tap the dimmed area or the item again to close. (Standard behaviour, not shown in stills.)

**Course panel** (437 high with score card and new courses, 273 with the score card only)
- Tiles 70 x 54, radius 10, on a 108.5 pt column pitch, scroll sideways when more than three. Label 20 pt bold, 14 pt under the tile.
- Selected: a separate ring 86 x 71, 3 pt #1CB0F6, 5 pt clear of the tile. The tile itself does not change.
- Add tile: same size, 3 pt #AFAFAF outline, plus sign, label in #AFAFAF.
- Score card: x 16 to 377, 130 high, 2 pt outline, radius 13 to 14, **no lip because it is not a button**. Bar 256 x 20, numbers either side, one sentence in #777777, then a blue text link.
- NEW tag: red, 44 x 25, radius 7, white 14 pt bold, 3 pt white keyline, overlapping the tile's top right corner.

**Hearts panel** (342 high)
- Five hearts 35 x 28 at 55 pt pitch: full #FF4B4B, refilling pale pink with an outer pink outline, empty #E5E5E5. Then one line with the time in red.
- Three rows, x 16 to 377, radius 12, 16 pt apart. Filled row 52 + 4 lip. Outlined row 56 total (2 + 50 + 4). Disabled row 54, flat #E5E5E5, top lowered by 2, same bottom edge.

Shots: [dropdown-course-score-and-new-courses](https://mobbin.com/screens/68af0dd3-0b62-4a23-b739-47bfbd7c8003), [dropdown-course-score](https://mobbin.com/screens/96eb27fc-8ee5-44e1-91a0-d39d70415767), [dropdown-courses-new-courses](https://mobbin.com/screens/aca28147-dff2-40c7-97e4-bb12eb0d3bc6), [dropdown-hearts-3-of-5-timer](https://mobbin.com/screens/5ec530c3-a0f6-45d9-aa7b-ab354c3f2704), [dropdown-hearts-full-disabled-rows](https://mobbin.com/screens/deaddbd6-1ee4-48d0-a7a6-6b92a6cd868e), [dropdown-hearts-4-of-5-enabled-rows](https://mobbin.com/screens/23401196-fce8-41a9-8358-ca1801674e55)

---

## 7. Unit banner

| Property | Value |
|---|---|
| Position | 24 from each side (16 in 2024). 345 wide on 393, 354 on 402 |
| Face | 72 high for one title line, 96 for two |
| Lip | 4, the same rounded shape shifted down |
| Radius | 14, continuous corner |
| Padding | 16 left and top, 12 bottom, 4 between eyebrow and title |
| Eyebrow | 15.5 pt bold caps, tracking about 0.8, line height 16, white at 70 percent |
| Title | 20 pt on 24, semi-bold, white, two lines at most |
| Divider | 2 pt in the lip colour, full face height, 54 pt in from the right edge |
| Guidebook icon | 22.7 x 22.3, white, centred in that 54 pt zone, vertically centred on the face |

- **Two buttons in one card.** Left part opens the section list. Right part opens the guidebook. Units with no guidebook drop the divider and icon and the title area takes the full width. Music puts a speaker there instead. Math puts a back arrow in a 56 pt zone on the left. [home-math-grade6-back-banner](https://mobbin.com/screens/0e28d33f-fd59-48cb-80c5-738ff089cc97), [home-music-turntable-play-20xp](https://mobbin.com/screens/9251dfeb-42a5-4594-99c2-55219ba8d612)
- **Sticky.** It sits still, the path slides under it and is hard cut at the bottom of the lip. No fade, no shadow. [home-chess-s6u22-newest-current-ring](https://mobbin.com/screens/36ece572-4780-4cec-adac-195753fc86cd)
- **It is the current unit's title.** The next unit's title sits on the path in grey between two lines. When it goes under the banner, the banner takes that title and colour. With the grey title still 36 pt below the banner, the banner has not changed yet. [home-unit-divider-jump-here-berry-up-arrow](https://mobbin.com/screens/4cbc4c0c-4a24-45ce-bbdd-d15b55ad3ab7), then [home-unit3-teal-jump-here-up-arrow](https://mobbin.com/screens/872fea73-541c-4784-87a1-d9250faa1ea7)
- **Finished unit** gets the same diagonal gloss as a finished node. Seen in one 2024 shot, so it may be a passing sweep. [home-ko-unit1-complete-legendary-shine-banner](https://mobbin.com/screens/f0e04c7b-2298-4a2a-8d7e-1ada5c3918db)

---

## 8. Path layout

Horizontal offsets from the centre line, repeating every 8 stops:

`0, 47, 70, 47, 0, -47, -70, -47` (that is 0, two thirds, one, two thirds of 70)

- Odd units swing left first, even units swing right first. Checked on S1U1, U2, U3, U4, U9, S2U1, U2, U99.
- **Centre to centre distance stays at 89.** Sideways step 47 gives 76 down (16 pairs, distance 89.2 to 90.2). Sideways step 23 gives 86 down (20 pairs, distance 88.3 to 89.1). That is why the curve looks smooth: beads on a string, not rows in a list.
- The offsets do not stretch on the 402 pt screen. On anything wider, keep them fixed and centre the column.
- A chest takes a stop on the same curve with 12 pt more room above it and 7 more below.
- The unit-end stop is always on the centre line. If the stop before it is also centred, the pitch is 81.
- First node: face top 24 pt under the banner lip. With a START bubble (2024) it was 64 pt, and the current node got about 12 to 14 pt of extra room.

```js
const X = [0, 47, 70, 47, 0, -47, -70, -47];
const dir = unit % 2 ? -1 : 1;                 // odd units go left first
let y = 24;                                     // from the banner lip to the first face
stops.forEach((s, i) => {
  if (i) { const step = Math.abs(X[i % 8] - X[(i - 1) % 8]); y += step > 35 ? 76 : 86; }
  s.x = dir * X[i % 8]; s.y = y;
});
```

Shots: [home-s1u9-red-completed-zigzag](https://mobbin.com/screens/a0faf7ba-d7f2-4d83-bb74-b9f90337f362), [home-s1u1-all-completed](https://mobbin.com/screens/8780abad-ff46-47f2-949b-56cc24c7eff5), [home-s2u2-first-node-locked-rest-berry](https://mobbin.com/screens/d63d4809-d823-4533-8b3e-be917495620b), [home-s1u4-after-jump-continue-bubble](https://mobbin.com/screens/1126b67a-5744-4c50-ac56-1d7a29cceaab)

---

## 9. The node

A round button seen from slightly above.

| Part | Value |
|---|---|
| Total box | 70 x 65 |
| Face | ellipse 70 x 57 |
| Lip | the same ellipse 8 pt lower, plus the straight band between them |
| Icon | about 29 x 27 for the star, up to 38 x 34. Optical centre 1.5 pt above the face centre |
| Icon style | white, with the lip colour for its second tone (book cover, ear pads, camera side). Their practice stop uses a weights icon: leave that idea behind |
| Gloss (done only) | two bands at 45 degrees, clipped to an ellipse inset 7.5 sideways and 6 top and bottom. First band: from the left edge to 10 pt before centre. Gap 9. Second band 14.5 wide. Face colour + 25 percent white |

Gloss as exact lines, u = (x - cx) + (y - cy) from the face centre: band one u < -13.8, band two -1.4 < u < 19.1.

### States
| State | Face | Lip | Icon | Around it |
|---|---|---|---|---|
| Locked | #E5E5E5 | #B7B7B7 | #AFAFAF, second tone #C2C1C4 | nothing |
| Current | unit colour, no gloss | x 0.8 | white | ring, and in 2024 a bubble |
| Done | unit colour | x 0.8 | white, own icon (2024: a tick) | gloss on the face |
| Legendary | #FFC800 | #E5A100 | #CD7900 | gloss #FFE700, small white sparkles drifting |
| Jump | next unit's colour | x 0.8 | white double arrow 31 x 20 | JUMP HERE? bubble |
| Pressed | face moves down 8, lip covered | | | the box and the layout do not move |

The current node is plain and matt. Done nodes are the glossy ones. Finished work looks polished, the next job looks clean.
Pressed is inferred from the button system and the disabled geometry. No still on Mobbin shows a finger down.

Shots: [home-s1u1-all-completed](https://mobbin.com/screens/8780abad-ff46-47f2-949b-56cc24c7eff5), [home-s1u1-legendary-gold-node-completed](https://mobbin.com/screens/bfed6f7e-2b16-4e4a-a60d-ec4c7011d5b4), [home-s2u1-first-node-energy25](https://mobbin.com/screens/1702e132-1990-45a8-b78e-c3c6633312d6), [home-ko-unit1-complete-legendary-shine-banner](https://mobbin.com/screens/f0e04c7b-2298-4a2a-8d7e-1ada5c3918db)

---

## 10. Ring on the current node

- Outer 99 x 94, stroke 8, so the centre line is an ellipse 91.2 x 86.2, centred on the whole node (lip included).
- 6.5 pt of white between ring and node on every side.
- Off colour #E9E7EA (2025), #E5E5E5 (2024).

**2025, one dash per lesson.** Round caps. 6.2 pt of clear space between caps. First dash starts just right of 12 o'clock and they fill clockwise. Lessons done = dashes lit, so "Lesson 4 of 6" shows three lit. Seen with 3, 4 and 6 dashes.
Dash maths: perimeter 278.7. Slot = 278.7 / n. Dash = slot - 14.2, gap 14.2, start offset 7.1.

**One-lesson level.** A closed ring in the unit colour.

**2024, continuous.** Grey track, coloured arc from 12 o'clock with round caps, 2 pt white keyline around the arc's end.

**It breathes.** Across stills the ring sits at 0.85 scale (tucked behind the node, 7.3 pt showing) with about 60 percent colour, at 0.9, and at 1.0 with 65 to 93 percent. So it grows out from the node's edge, brightens, then fades. In the 2026 boosted state the ring is #CE82FF whatever the unit colour, with five or six 4 to 9 pt purple dots floating around it.

Shots: [home-s2u1-first-node-energy25](https://mobbin.com/screens/1702e132-1990-45a8-b78e-c3c6633312d6) (0 of 6), [home-it-s1u1-ring-1-of-4](https://mobbin.com/screens/2656db04-1eb5-4568-9e7d-132256423855), [home-s2u1-ring-segments-3-of-6](https://mobbin.com/screens/673d73bb-bb22-4481-8f14-7cf966c9e7bd), [home-s2u99-two-line-banner-ring-segments](https://mobbin.com/screens/c9474d08-3ce5-4dad-b3b1-76bc6649c518), [home-chess-s1u2-first-solid-ring](https://mobbin.com/screens/824aab40-061e-43be-b8cd-bc4890cf370c), [home-unit1-start-bubble-ring-half-grey-streak](https://mobbin.com/screens/aabec052-0cc0-4dfb-918d-f88baedf9bf3), [home-chess-s6u22-newest-current-ring](https://mobbin.com/screens/36ece572-4780-4cec-adac-195753fc86cd)

---

## 11. Floating bubble

| Property | Value |
|---|---|
| Body | 44 high, 2 pt #E5E5E5 outline, white fill, radius 12 |
| Padding | 16 each side of the word |
| Widths seen | OPEN 77, START 81.5, LEVEL UP 105, CONTINUE 110, JUMP HERE? 129, with icon 147 |
| Tail | 9 to 9.5 high, 20 wide at the base, 45 degree sides, soft tip |
| Text | 15.5 pt bold caps, tracking about 0.8, in the unit colour (OPEN is #FFC800) |
| Keyline | about 2 pt of white outside the grey outline, so it stays clean over ring and node |
| Rest position | tail tip on or just over the top of the node |

**It bobs.** I compared bubble top to node bottom in 13 stills: 111.6 to 118.4. So it travels about 7 pt. Lowest, the tail dips 7 pt into the face. Highest, it just touches.

| Word | When |
|---|---|
| START, CONTINUE | the current level. START was seen on rings one fifth to half full, CONTINUE on empty and quarter full ones, so treat them as one slot, not two states |
| LEVEL UP | only the last lesson of the level is left (ring two thirds to four fifths full). One build turns the whole bubble unit green with gloss and confetti squares, white text, 2 pt white keyline |
| OPEN | a chest is ready |
| JUMP HERE? | first node of a later unit |

Shots: [hearts-home-unit1-start-bubble](https://mobbin.com/screens/04c95b5c-ff05-4d9b-80c8-2b663c85ebd5), [home-unit2-purple-start-bubble](https://mobbin.com/screens/5b698679-9a5f-4626-885c-2588b1c75661), [home-ko-unit4-first-node-continue-empty-ring](https://mobbin.com/screens/9ddd4323-e66c-442a-8e0e-efdaf63f6dc4), [ko-home-level-up-white-bubble](https://mobbin.com/screens/fc90a87f-950c-4f79-9f6b-a248c626afb8), [home-level-up-green-bubble-hearts](https://mobbin.com/screens/d057b2cb-1ed5-47df-a378-3c0a52ade63c), [home-chest-ready-open-bubble](https://mobbin.com/screens/173417cc-1730-4a8f-b0cf-fbd8c816a42e)

---

## 12. Node popover

Tap a node and a card opens under it, pointing at it. The page does not dim. The card covers the nodes and characters below. Tap outside to close.

| Property | Value |
|---|---|
| Card | 341 wide, 26 from each side, always full width whichever node opened it. Only the pointer moves |
| Radius | 16, true circle |
| Fill | unit colour. **No lip, no outline, no shadow.** The card is not the button |
| Pointer | 8 high, 16 wide, 45 degree sides, soft tip, centred on the node |
| Gap | 8 from node bottom to pointer tip, so card top = node bottom + 17 |
| Padding | 15 |
| Title | 20 pt on 24, bold, white, two lines at most |
| Line two | 15.5 pt on 20, regular, white. 7 below the title |
| Text to button | 16 |
| Button | 311 x 44 + 4 lip, radius 12 |
| Between buttons | 8 |

| Card heights | |
|---|---|
| Title + button | 117.6 |
| Title + line + button | 145 |
| Two line title + line + button | 167.4 |
| Title + line + two buttons | 200.7 |

### Variants
| Node tapped | Card | Line two | Buttons |
|---|---|---|---|
| Current | unit colour | Lesson n of n | white START +25 XP |
| Current, legendary offered | unit colour | Lesson n of n | white START, gold LEGENDARY |
| Done | unit colour | one line about the gold level | white REVIEW +5 XP, gold LEGENDARY +40 XP |
| Done, special lesson | unit colour. Paid lessons add an outlined plan tag, 69 x 24, top right | none | white REVIEW +15 or +20 XP |
| Locked | #F7F7F7, 2 pt #E5E5E5 outline, all text #AFAFAF | says what unlocks it | flat #E5E5E5 LOCKED, 44 high, no lip |

- White button: face #FFFFFF, text in the unit colour, lip = unit colour at 20 percent on white (green #DEF5CC, purple #F5E6FF).
- Gold button: face #FFC800 with wide 45 degree bands of #FFD900, lip #E5A600, text #8C4000.
- The reward is on the button itself. The verb changes, the shape never does.
- When the current node's card is open, a 1.5 to 2 pt translucent white halo pulses around the START button, a few 4 to 7 pt white diamonds drift through the card, and the ring on the node shrinks back against it. The eye is handed from node to button. [popover-current-lesson-4-of-6-start-25xp](https://mobbin.com/screens/3ecf07e8-cea8-4414-b5d9-05cd21033429), [popover-chess-start-20xp-pink](https://mobbin.com/screens/44edf03e-ef3e-4a84-a306-038cb036ec18)

Shots: [popover-current-lesson-1-of-6-purple](https://mobbin.com/screens/d556fc9a-1de4-496d-9716-16c9de2aa7e7), [popover-current-5-of-5-start-and-legendary](https://mobbin.com/screens/87b5d93d-0dd5-49f0-962f-27e1d59da827), [popover-completed-review-legendary](https://mobbin.com/screens/fac0e197-2364-48f1-bc26-be8ddf392179), [popover-story-review-legendary-red](https://mobbin.com/screens/2f5ca176-ee33-4e2e-af74-337b570f0d59), [popover-radio-review-15xp-red](https://mobbin.com/screens/edb09afd-5b2a-4262-aca1-01d5d6b7e41f), [popover-roleplay-max-start-40xp](https://mobbin.com/screens/fd077091-e8e9-413f-9aff-bb68984e5b04), [popover-locked-complete-all-levels-above](https://mobbin.com/screens/37df75b0-4c6d-46fa-8b5e-04791d8a1232)

---

## 13. Chests and the unit-end stop

- **Chest**: sits on the curve like a node. Closed 70 x 62, open 70 x 76, on a flat #E5E5E5 plate that shows 4 pt below. Locked is the closed chest in greys. Ready is in full colour with the OPEN bubble (2024). Claimed stays open and empty, in colour.
- Chest opening is its own full screen: chest shakes, lid opens, the reward rises, one line of text, one blue button. [chest-reward-closed-shaking](https://mobbin.com/screens/c5c2a8da-8aa9-4228-8a16-65bcd850641b), [chest-reward-open-xp-boost](https://mobbin.com/screens/51d0a057-b035-4c50-97eb-71451f15312f)
- **Unit end, locked (2024 and 2026)**: an ordinary grey node with a cup icon 38 x 33.
- **Unit end, done (2025)**: a floating eight-point medal, 76 x 76, with the learner's number in white 27 pt, over a small round base 48 wide. 112 high in all, drawn in the unit colour, a sparkle or two. Locked: grey medal with the flag, a plain shadow under it.
- **Unit end, done (2024)**: a cup with the unit number, laurels either side, 105 x 88.

Shots: [home-chest-ready-open-bubble](https://mobbin.com/screens/173417cc-1730-4a8f-b0cf-fbd8c816a42e), [home-unit1-complete-gold-chest-trophy-b](https://mobbin.com/screens/c8b59f19-238b-4a16-aa26-50ef2e19c87b), [home-s1u10-completed-trophy-10](https://mobbin.com/screens/a5b15916-fba9-4c56-9e9e-db3be35872a5), [home-s1u10-stars-2-of-3-trophy](https://mobbin.com/screens/56f6a8cb-cd70-4bec-aab7-96ccbd976fdc), [section-end-locked-section3-jump-here](https://mobbin.com/screens/0271b535-77ee-41f6-9022-66baa648245d)

---

## 14. Characters beside the path

- One per bend, so one every four stops, always in the hollow on the opposite side.
- Centre 92 to 104 pt from the centre line. Vertically centred on the outermost node of the bend (mascot centre 405.3, node centre 405.5). Tall figures hang up to 25 lower.
- Size: mascot 81 x 84. People 85 to 124 wide, 130 to 170 high. The closest comes to about 13 pt from the screen edge.
- Ground shadow: flat #E5E5E5 ellipse, about 68 x 55 for the mascot, same tilt as the nodes.
- **Locked**: the same drawing in greys (#9C9A9D, #AFADB0, #C2C0C3, #E5E5E5), eyes stay white, so the look on the face still reads.
- **Reached**: full colour with an idle loop. Different stills of one character show blink, look aside, a small jump with closed eyes when the unit is done. One 2026 shot colours the mascot a stop early.
- **Three stars** 14 to 16 pt under the shadow, 64 x 25 in all, each 20 x 20. The middle one sits 5 lower, the outer two tilt outwards. Empty #E5E5E5, earned #FFC800 with a yellow glint. The same trio can sit 1 to 3 pt under a node for lessons that are scored.

Shots: [home-s1u1-all-completed](https://mobbin.com/screens/8780abad-ff46-47f2-949b-56cc24c7eff5), [home-s2u1-first-node-energy25](https://mobbin.com/screens/1702e132-1990-45a8-b78e-c3c6633312d6), [home-s2u99-energy-streak-lapsed](https://mobbin.com/screens/a7e8c760-e436-4ac3-a933-ff20b392e038), [home-chest-ready-open-bubble](https://mobbin.com/screens/173417cc-1730-4a8f-b0cf-fbd8c816a42e)

---

## 15. Next unit header and JUMP HERE?

- Title centred, 20 pt semi-bold, #A0A0A0 (2025 on), one line. A 2 pt #E5E5E5 line either side, from the 24 pt margin to 17 pt before the text.
- About 70 pt from the last stop to the title's centre, and 117 from there to the next node's face.
- The first node of the unit is **in full colour while everything after it is grey**. It reads as a door.
- Tap it: no popover. A full screen says what the test is, hero art, blue LET'S GO at 698 to 746, blue text link NOT NOW under it. Then a test with five orange hearts, a warning screen at one heart left, and a pass or a kind fail screen with one CONTINUE. [jump-test-1-intro](https://mobbin.com/screens/5808d019-c3ee-4e49-bb80-00ceaf09161a), [jump-test-4-one-more-mistake](https://mobbin.com/screens/3c700cfa-f55b-4011-8b03-119f925788d5), [jump-test-5-failed](https://mobbin.com/screens/0ee296cd-79ad-4c5c-b188-667df8c0b605), [jump-test-6-claim-xp](https://mobbin.com/screens/b3bdc9ab-f666-4a33-b1b6-9113bfa4cebd)

Shots: [home-fr-s1u1-newest-energy-jump-here](https://mobbin.com/screens/a13f2a69-17ab-48d1-b6bd-9b64b5cd426e), [home-unit-divider-jump-here-berry-up-arrow](https://mobbin.com/screens/4cbc4c0c-4a24-45ce-bbdd-d15b55ad3ab7), [ko-home-unit4-jump-here-green](https://mobbin.com/screens/f5cb9d6a-503f-4c7d-8a91-91d5ec0fb807)

---

## 16. End of a section

A full width panel closes the path, 253 high, running down to the tab bar.

| | Unlocked | Locked |
|---|---|---|
| Panel | white, 2 pt line on top | #F7F7F7, no line |
| Tag, 70 x 24.6, radius 5 to 6, 14 pt bold | #DDF4FF with blue text | #E5E5E5 with #AFAFAF text |
| Title, 24 pt bold | #4B4B4B | #AFAFAF with a 20 x 23 padlock before it |
| Text, 19 to 20 pt on 23.3, centred | #4B4B4B | #AFAFAF |
| Button, x 16 to 377, radius 12 | blue, 44 + 4 | white, 2 pt outline, 49 in all (2 + 42 + 5), blue text |

Spacing: 24.6 from the panel top to the tag, 22 tag to title, 27 title to text, 28 text to button, 24 under the button.
Shots: [section-end-up-next-section2-continue](https://mobbin.com/screens/345a05d1-9d96-4467-9746-8e87b752f691), [section-end-locked-section3-jump-here](https://mobbin.com/screens/0271b535-77ee-41f6-9022-66baa648245d), [hearts-section-end-locked-jump-here](https://mobbin.com/screens/d831d230-39bf-41e0-8d2c-5b4ff2ea13fa)

---

## 17. Floating controls over the path

- **Scroll-back button**: 56 x 56, white, 2 pt outline, 4 pt bottom edge, radius 12, 16 from the right edge and 16 above the tab bar. Blue arrow 16.7 x 21, stroke about 3.5. Points up or down towards the current stop, and only shows when that stop is off screen. In a finished section it points up, back to the start. Popovers cover it.
- **Event tiles (2026)**: 60 wide, 58 + 4 lip, radius about 15, stacked down the left margin at 80 pt pitch, first one 16 pt under the banner. Art in the top 38 pt and poking out over the top edge by 5 to 7 pt. Label band 20 pt, white 15 pt bold, time left ("7 hr", "20 days").
- **Pull down** on the path and a week row slides out above the stat bar, 100 pt: seven letters (14 pt bold), seven 27 pt discs at 53.6 pitch, today orange with a white tick, the rest #E5E5E5, a flag on the last day, 2 pt line under. [home-pulldown-week-streak-more-menu](https://mobbin.com/screens/8a97217b-46a3-4928-95f0-871368f61258)

Shots: [home-s1u10-completed-trophy-10](https://mobbin.com/screens/a5b15916-fba9-4c56-9e9e-db3be35872a5), [home-unit1-complete-gold-chest-trophy-b](https://mobbin.com/screens/c8b59f19-238b-4a16-aa26-50ef2e19c87b), [home-chess-s6u22-newest-current-ring](https://mobbin.com/screens/36ece572-4780-4cec-adac-195753fc86cd)

---

## 18. Bottom tab bar

| Property | Value |
|---|---|
| Height | 95 with the home indicator zone: 2 line, 59 content, 34 |
| Background | white, solid, 2 pt #E5E5E5 line on top |
| Columns | 6 equal (65.5 on 393, 67 on 402). No labels |
| Icons | about 28 x 28 (26 to 31), full colour always, two flat tones since 2025 |
| Active | a 45 x 45 tile behind the icon: fill #DDF4FF, 2 pt #84D8FF outline, radius 10. The icon itself does not change. No lip |
| Badge | 8 pt #FF4B4B dot, 3 pt white cut-out, bottom right of the icon, 12 right and 12 below its centre. Never a number here |
| Order (2026) | home, quests, league, feed, subscription, more |

Inactive icons are not greyed. The tile alone says where you are.

**More menu**: tap the last tab and rows rise out of the bar itself. 72 pt rows, 2 pt line between, icon 22 to 31 wide centred at x 34, label 20 pt bold at x 69. The tab bar stays bright, the page above goes 40 percent black, and the active tile moves to More. [home-chess-more-menu-open](https://mobbin.com/screens/1bc580d6-33fc-4576-bfaf-9ca8e6d790e2), [home-more-menu-two-rows-hearts](https://mobbin.com/screens/4302d40e-53d4-4526-836d-e3a6b4b3b79f)

---

## 19. Section list

Opened from the left part of the banner. Full screen, back arrow (X in 2024).

- **Header**: 50 high under the safe area with a 2 pt line at 107 to 109. Title 20 pt bold centred. Arrow 22 wide at x 17, #4B4B4B, 2 pt stroke.
- **Cards**: x 15 to 378, 2 pt outline, bottom edge 5, radius 14, 16 apart.
- **Art area**: #DDF4FF, 173 high with a one line bubble, 243 with four. White bubble x 37 to 306, radius 11 to 12, no outline, 20 pt text, tail pointing at the mascot who leans in from the right and is cropped by the card.
- **Body**: title 24 pt bold at x 34. Right: chip #F7F7F7, 28 high, radius 8, small flag and range, 16 pt bold #777777.
- **Progress bar**: 327 x 20, full round, fill #58CC02 with a lighter #7CDB39 strip 5.8 high, 4.5 from the top, 8.5 in from each end. Track #E5E5E5. The 2024 version puts "8 / 22" inside and a small cup at the end.
- **Done section**: collapses to title, chip and full bar. No art. 103 high.
- **Not reached but open to try**: art, title, blue 14 pt bold JUMP HERE where the bar would be.
- **Locked**: whole card flat #E5E5E5, no outline, no lip, grey art, padlock 16 x 20 top right, text #AFAFAF.

Shots: [sections-list-top](https://mobbin.com/screens/82371c0c-d233-45af-9fc7-26f96c2cde8f), [sections-list-section8-daily-refresh-locked](https://mobbin.com/screens/a9ae901c-0f55-4e44-8685-2abb506fb08c), [sections-list-old-10-of-10](https://mobbin.com/screens/d3cfde20-7e51-43d2-b486-5d266b89e350)

**Section guide** (tap the chip or DETAILS): coloured header 215 high to the top of the screen, white back arrow, title 27 pt bold, mascot cropped at the right. Then plain text 20 pt on 23.5, one example bubble, and an accordion: rows 72 + 2 pt line, 20 pt bold label, chevron 17 x 10 that flips. A locked section's guide has the same layout with a #F7F7F7 header. [section-details-guide](https://mobbin.com/screens/3e06bb5c-357c-4095-a9a8-cb81b3fdaa23), [section-guide-grammar-concepts-expanded](https://mobbin.com/screens/cfa78fa0-cb96-4d02-9ab3-ab6b7dacca16), [section3-guide-locked-grey-scrolled](https://mobbin.com/screens/22ab99d8-ca7f-4110-98ba-78f19fa39d06)

---

## 20. Guidebook

Opened from the right part of the banner. Full screen, X top left (22.7, #AFAFAF, centre 30, 82).

- **Hero**: the unit's own character, 101 x 151, then the unit number (15.5 pt bold caps #777777), then the title (24 pt bold on 28, centred). 2 pt line at 414.
- **On scroll** the hero leaves and the unit number becomes the bar title in #4B4B4B, with the 2 pt line at 103.
- **Block label**: 17 pt bold caps in blue. **Block title**: 24 pt bold on 35.
- **Phrase bubbles**: 2 pt outline, radius about 12, **no lip**, tail at the left, 16 apart, as wide as their text up to 341. Blue speaker 24 x 19, phrase 20 pt #4B4B4B, translation 20 pt #AFAFAF. A reply bubble is #F7F7F7, sits right, tail right, and overlaps the one above by a few pt.
- **Dotted underline** (2 pt dots) means tap for the meaning. It opens a small bubble: #F7F7F7, 2 pt outline, 78 x 47, pointer up at the word. [guidebook-ko-u4-word-tooltip](https://mobbin.com/screens/70fb7d6c-a730-4667-82f1-184d2e3111ec)
- **Tip block**: full bleed #DDF4FF, blue TIP label, then text, a table or picture cards in white with a 2 pt #84D8FF outline, radius 14.
- White and tinted blocks alternate down the page. No cards inside cards.

Shots: [guidebook-fr-s2u1-top](https://mobbin.com/screens/6066d041-8fbf-40ac-83b0-7d6b3607d84d), [guidebook-fr-s2u1-key-phrases](https://mobbin.com/screens/6b4f1767-dff4-44bd-9618-966b33563dc8), [guidebook-fr-s2u1-tip-image](https://mobbin.com/screens/c6316357-91eb-4438-90e1-d56cc5833354), [guidebook-fr-u1-key-phrases-dialogue](https://mobbin.com/screens/32e99294-dce3-4c17-977e-f0c28fc0041c), [guidebook-fr-u1-tip-table](https://mobbin.com/screens/67f4f7e8-7fff-4ee4-919c-a18246a05353), [guidebook-fr-u2-tip-accents](https://mobbin.com/screens/f505c610-bcf3-4018-b1d9-5aa425ebb966)

---

## 21. Sheets that land on home

- Page under 40 percent black, stat bar included. White sheet, top radius 16 to 17, grabber 36 x 5 in #B1B1B1, 6 pt from the top edge.
- Balance top right, headline 24 pt bold centred with the key word in blue, art, blue CTA 44 + 4 at x 16, text link under it.
- Streak saved: [home-sheet-streak-freeze](https://mobbin.com/screens/3b18d128-382c-4604-9f98-214c7d239779). Friend news: [home-sheet-friend-congrats](https://mobbin.com/screens/5933bbc6-72c6-45b3-8be7-ecb6ea680f41). Out of hearts when you press START: [home-sheet-no-hearts-blocking](https://mobbin.com/screens/163037d7-1bc3-41eb-8909-aef55bccd135), where three option cards sit side by side, the picked one has a 3 pt blue outline and a blue tick disc on its corner, and the one you cannot afford is grey.
- Finishing a gold level uses black full screens with a gold glow and gold buttons, the only dark moment tied to the path. [legendary-intro-black-40xp](https://mobbin.com/screens/a7bd4bf7-1e07-4223-8d38-4b7b993b5479), [legendary-earned-black](https://mobbin.com/screens/5f698e13-7b77-4a3f-813f-f06e5ee279c8)

---

## 22. What happens next, in one table

| Tap | Result |
|---|---|
| Current node | popover, then START, then the lesson |
| Done node | popover with review, or the gold challenge, then a black intro screen |
| Locked node | grey popover that says what to finish first |
| Ready chest | full screen chest opening, then back to the path |
| Jump node or its bubble | full screen test intro |
| Banner, left | section list |
| Banner, right | guidebook |
| Section card | that section's path |
| Scroll-back button | path scrolls to the current node |
| Flag | course panel drops down |
| Streak, gems, energy | full screen page with an X |
| More tab | rows rise from the tab bar |
| Pull down | week row |

After a lesson the learner returns here and one of two things has changed: a new piece of ring is lit ([home-ko-unit4-first-node-continue-empty-ring](https://mobbin.com/screens/9ddd4323-e66c-442a-8e0e-efdaf63f6dc4) then [home-ko-unit4-first-node-continue-ring-quarter](https://mobbin.com/screens/422f6eb9-bf81-4687-988a-50afa75a5405)), or the node has turned glossy and the ring has moved on ([home-chess-s1u2-first-solid-ring](https://mobbin.com/screens/824aab40-061e-43be-b8cd-bc4890cf370c) then [home-chess-s1u2-second-node-current](https://mobbin.com/screens/3cc1779f-ef61-4e0a-8b00-adecbd24aa6d)).

---

## 23. Press behaviour to build

Stills cannot show it, so this combines the measured geometry with how the real thing is known to act:
- Finger down: face drops by the lip height at once, with no easing. Node 8, filled button 4, outlined card 2 to 3. The lip is covered. Outer size and neighbours never move.
- Finger up: it returns quickly. The action runs on release, not on touch.
- Slide off before release: it returns and nothing happens.
- Disabled things sit in the down position already, so they feel spent.
- Round nodes: hide the straight band of the lip while pressed, or two dark slivers show at the sides. I hit this while testing the recipe. It is handled there, and the pressed drop measures 8 on the node and 4 on the button.

---

## 24. Gaps

- No press state, timing or easing: Mobbin gives stills only. The 7 pt bob and the ring's 0.85 to 1.0 growth are read from differences between stills. Durations need a screen recording.
- No offline or error state for home exists on Mobbin. A deep search came back empty. The nearest are the loading screens: [loading-course-building](https://mobbin.com/screens/995a96a7-b9e7-4d1e-bea9-cbd7a5293790), [loading-max-black](https://mobbin.com/screens/859fdde2-79bd-4d4a-afed-c9a0a874a57e).
- No popover for a node that is already gold, none for a locked chest, and none at all from the 2026 build.
- The exact scroll point where the banner changes title and colour is not pinned. It happens when the next title is less than 36 pt below the lip.
- What the three stars under a character count is not stated on any screen.
- The three newest home shots (May 2026) show the boosted ring only, so I cannot say whether the plain 2026 ring matches 2025.
- Drop-down closing behaviour and whether a press on one half of the banner moves the whole card are assumed.

---

## 25. Flows on Mobbin

| Flow | Link |
|---|---|
| Home, December 2025 | https://mobbin.com/flows/08dc9b37-c078-458f-98ae-9c71fe8fd85f |
| Home, December 2024 | https://mobbin.com/flows/e9d5c83f-4d26-4466-bb31-d38d39770933 |
| Home, 2024 | https://mobbin.com/flows/9052e010-b0b0-4d73-b619-7e9cf081574c |
| Sections, 2025 | https://mobbin.com/flows/80ea8db0-5785-4e9a-a01d-4ff8694634ba |
| Section, 2024 | https://mobbin.com/flows/99062bc1-3257-4af0-98a4-fb02975d901f and https://mobbin.com/flows/47fe21e8-b59f-47a9-99c5-3c870f71da25 |
| Section detail | https://mobbin.com/flows/582ebb4d-c201-4386-ba8c-4d440d938cc8 |
| Unit guidebook, 2025 | https://mobbin.com/flows/9623cecf-6781-48c4-9a0a-896626c95e78 |
| Unit guidebook, 2024 | https://mobbin.com/flows/6c59be25-78b2-4bec-80a7-a2133ed4c6ae and https://mobbin.com/flows/fbd9feb3-cffe-43ea-957f-a15ced3ffc88 |
| Skipping a unit | https://mobbin.com/flows/2e28d9be-9864-4901-b45d-a26d80736504 |
| Legendary level | https://mobbin.com/flows/1968c744-b6a3-43b2-98ad-2c49a55b3c2b and https://mobbin.com/flows/3ba53653-dc2e-4111-9517-767d4a0f6fc9 |
| Leveling up and chest | https://mobbin.com/flows/56b89c8b-be6b-4cd7-99a0-467cb81a2c9c |
| Courses drop-down | https://mobbin.com/flows/a77fc4dc-2e18-4d00-9054-dc404cc00467 |
| Hearts drop-down | https://mobbin.com/flows/75f0217b-6ef7-488a-b7f3-7552a0e3cac3 and https://mobbin.com/flows/e7c315c2-231e-41d2-8508-3deb307318d8 |
| Streak | https://mobbin.com/flows/381d56b5-b9a6-426e-8d13-2f5b06d9d420 |

## 26. Every image, with its link

| Image | Mobbin | Local file |
|---|---|---|
| chest-reward-closed-shaking (cited) | https://mobbin.com/screens/c5c2a8da-8aa9-4228-8a16-65bcd850641b | (session scratch, not kept) mobbin/home-path/chest-reward-closed-shaking.webp |
| chest-reward-open-xp-boost (cited) | https://mobbin.com/screens/51d0a057-b035-4c50-97eb-71451f15312f | (session scratch, not kept) mobbin/home-path/chest-reward-open-xp-boost.webp |
| courses-list-xp | https://mobbin.com/screens/90969e20-e83f-404c-b715-4677af7a6d50 | (session scratch, not kept) mobbin/home-path/courses-list-xp.webp |
| dropdown-course-score (cited) | https://mobbin.com/screens/96eb27fc-8ee5-44e1-91a0-d39d70415767 | (session scratch, not kept) mobbin/home-path/dropdown-course-score.webp |
| dropdown-course-score-and-new-courses (cited) | https://mobbin.com/screens/68af0dd3-0b62-4a23-b739-47bfbd7c8003 | (session scratch, not kept) mobbin/home-path/dropdown-course-score-and-new-courses.webp |
| dropdown-course-score-scrolled | https://mobbin.com/screens/5b824729-17ea-49d8-a98a-aa3b98cbb438 | (session scratch, not kept) mobbin/home-path/dropdown-course-score-scrolled.webp |
| dropdown-courses-new-courses (cited) | https://mobbin.com/screens/aca28147-dff2-40c7-97e4-bb12eb0d3bc6 | (session scratch, not kept) mobbin/home-path/dropdown-courses-new-courses.webp |
| dropdown-courses-old-new-courses | https://mobbin.com/screens/28c9e284-961a-4d86-b0f1-087743c7388a | (session scratch, not kept) mobbin/home-path/dropdown-courses-old-new-courses.webp |
| dropdown-courses-three-super | https://mobbin.com/screens/ff36a52f-795d-417b-8aa2-7811444e24fd | (session scratch, not kept) mobbin/home-path/dropdown-courses-three-super.webp |
| dropdown-hearts-3-of-5-timer (cited) | https://mobbin.com/screens/5ec530c3-a0f6-45d9-aa7b-ab354c3f2704 | (session scratch, not kept) mobbin/home-path/dropdown-hearts-3-of-5-timer.webp |
| dropdown-hearts-4-of-5-enabled-rows (cited) | https://mobbin.com/screens/23401196-fce8-41a9-8358-ca1801674e55 | (session scratch, not kept) mobbin/home-path/dropdown-hearts-4-of-5-enabled-rows.webp |
| dropdown-hearts-full-disabled-rows (cited) | https://mobbin.com/screens/deaddbd6-1ee4-48d0-a7a6-6b92a6cd868e | (session scratch, not kept) mobbin/home-path/dropdown-hearts-full-disabled-rows.webp |
| energy-modal (cited) | https://mobbin.com/screens/d6a2c6fe-f807-4485-b505-7778c7b59847 | (session scratch, not kept) mobbin/home-path/energy-modal.webp |
| guidebook-fr-s2u1-key-phrases (cited) | https://mobbin.com/screens/6b4f1767-dff4-44bd-9618-966b33563dc8 | (session scratch, not kept) mobbin/home-path/guidebook-fr-s2u1-key-phrases.webp |
| guidebook-fr-s2u1-tip-image (cited) | https://mobbin.com/screens/c6316357-91eb-4438-90e1-d56cc5833354 | (session scratch, not kept) mobbin/home-path/guidebook-fr-s2u1-tip-image.webp |
| guidebook-fr-s2u1-top (cited) | https://mobbin.com/screens/6066d041-8fbf-40ac-83b0-7d6b3607d84d | (session scratch, not kept) mobbin/home-path/guidebook-fr-s2u1-top.webp |
| guidebook-fr-u1-key-phrases-dialogue (cited) | https://mobbin.com/screens/32e99294-dce3-4c17-977e-f0c28fc0041c | (session scratch, not kept) mobbin/home-path/guidebook-fr-u1-key-phrases-dialogue.webp |
| guidebook-fr-u1-tip-gender | https://mobbin.com/screens/73b380bf-b3de-4622-8299-c3e3930e841d | (session scratch, not kept) mobbin/home-path/guidebook-fr-u1-tip-gender.webp |
| guidebook-fr-u1-tip-table (cited) | https://mobbin.com/screens/67f4f7e8-7fff-4ee4-919c-a18246a05353 | (session scratch, not kept) mobbin/home-path/guidebook-fr-u1-tip-table.webp |
| guidebook-fr-u1-top | https://mobbin.com/screens/afc9e615-efbc-4302-ba75-42dc404562cc | (session scratch, not kept) mobbin/home-path/guidebook-fr-u1-top.webp |
| guidebook-fr-u2-tip-accents (cited) | https://mobbin.com/screens/f505c610-bcf3-4018-b1d9-5aa425ebb966 | (session scratch, not kept) mobbin/home-path/guidebook-fr-u2-tip-accents.webp |
| guidebook-fr-u2-top | https://mobbin.com/screens/8e3f39e1-aef4-406a-93c7-1a80d5271cfb | (session scratch, not kept) mobbin/home-path/guidebook-fr-u2-top.webp |
| guidebook-ko-u4-scrolled-sticky-title | https://mobbin.com/screens/f394f0e0-e03d-48e4-9ec0-4189ddd4cefe | (session scratch, not kept) mobbin/home-path/guidebook-ko-u4-scrolled-sticky-title.webp |
| guidebook-ko-u4-top | https://mobbin.com/screens/c1ecb0e4-3c2c-42c3-9353-c60acf20b93f | (session scratch, not kept) mobbin/home-path/guidebook-ko-u4-top.webp |
| guidebook-ko-u4-word-tooltip (cited) | https://mobbin.com/screens/70fb7d6c-a730-4667-82f1-184d2e3111ec | (session scratch, not kept) mobbin/home-path/guidebook-ko-u4-word-tooltip.webp |
| hearts-home-unit1-start-bubble (cited) | https://mobbin.com/screens/04c95b5c-ff05-4d9b-80c8-2b663c85ebd5 | (session scratch, not kept) mobbin/home-path/hearts-home-unit1-start-bubble.webp |
| hearts-section-end-locked-jump-here (cited) | https://mobbin.com/screens/d831d230-39bf-41e0-8d2c-5b4ff2ea13fa | (session scratch, not kept) mobbin/home-path/hearts-section-end-locked-jump-here.webp |
| home-chess-more-menu-open (cited) | https://mobbin.com/screens/1bc580d6-33fc-4576-bfaf-9ca8e6d790e2 | (session scratch, not kept) mobbin/home-path/home-chess-more-menu-open.webp |
| home-chess-s1u2-first-solid-ring (cited) | https://mobbin.com/screens/824aab40-061e-43be-b8cd-bc4890cf370c | (session scratch, not kept) mobbin/home-path/home-chess-s1u2-first-solid-ring.webp |
| home-chess-s1u2-second-node-current (cited) | https://mobbin.com/screens/3cc1779f-ef61-4e0a-8b00-adecbd24aa6d | (session scratch, not kept) mobbin/home-path/home-chess-s1u2-second-node-current.webp |
| home-chess-s6u22-newest-current-ring (cited) | https://mobbin.com/screens/36ece572-4780-4cec-adac-195753fc86cd | (session scratch, not kept) mobbin/home-path/home-chess-s6u22-newest-current-ring.webp |
| home-chest-ready-open-bubble (cited) | https://mobbin.com/screens/173417cc-1730-4a8f-b0cf-fbd8c816a42e | (session scratch, not kept) mobbin/home-path/home-chest-ready-open-bubble.webp |
| home-fr-s1u1-newest-energy-jump-here (cited) | https://mobbin.com/screens/a13f2a69-17ab-48d1-b6bd-9b64b5cd426e | (session scratch, not kept) mobbin/home-path/home-fr-s1u1-newest-energy-jump-here.webp |
| home-it-s1u1-ring-1-of-4 (cited) | https://mobbin.com/screens/2656db04-1eb5-4568-9e7d-132256423855 | (session scratch, not kept) mobbin/home-path/home-it-s1u1-ring-1-of-4.webp |
| home-ko-more-menu-open | https://mobbin.com/screens/ba4a424f-a898-458b-b74f-f34b70198ec8 | (session scratch, not kept) mobbin/home-path/home-ko-more-menu-open.webp |
| home-ko-unit1-complete-legendary-shine-banner (cited) | https://mobbin.com/screens/f0e04c7b-2298-4a2a-8d7e-1ada5c3918db | (session scratch, not kept) mobbin/home-path/home-ko-unit1-complete-legendary-shine-banner.webp |
| home-ko-unit4-first-node-continue-empty-ring (cited) | https://mobbin.com/screens/9ddd4323-e66c-442a-8e0e-efdaf63f6dc4 | (session scratch, not kept) mobbin/home-path/home-ko-unit4-first-node-continue-empty-ring.webp |
| home-ko-unit4-first-node-continue-ring-quarter (cited) | https://mobbin.com/screens/422f6eb9-bf81-4687-988a-50afa75a5405 | (session scratch, not kept) mobbin/home-path/home-ko-unit4-first-node-continue-ring-quarter.webp |
| home-legendary-done-continue-bubble | https://mobbin.com/screens/d7db51ae-c0e3-48c2-8ad9-b7e239cb864b | (session scratch, not kept) mobbin/home-path/home-legendary-done-continue-bubble.webp |
| home-level-up-green-bubble-hearts (cited) | https://mobbin.com/screens/d057b2cb-1ed5-47df-a378-3c0a52ade63c | (session scratch, not kept) mobbin/home-path/home-level-up-green-bubble-hearts.webp |
| home-math-grade6-back-banner (cited) | https://mobbin.com/screens/0e28d33f-fd59-48cb-80c5-738ff089cc97 | (session scratch, not kept) mobbin/home-path/home-math-grade6-back-banner.webp |
| home-more-menu-two-rows-hearts (cited) | https://mobbin.com/screens/4302d40e-53d4-4526-836d-e3a6b4b3b79f | (session scratch, not kept) mobbin/home-path/home-more-menu-two-rows-hearts.webp |
| home-music-down-arrow-character | https://mobbin.com/screens/90391d52-4bb2-4ad8-8552-1f1d472703f4 | (session scratch, not kept) mobbin/home-path/home-music-down-arrow-character.webp |
| home-music-turntable-play-20xp (cited) | https://mobbin.com/screens/9251dfeb-42a5-4594-99c2-55219ba8d612 | (session scratch, not kept) mobbin/home-path/home-music-turntable-play-20xp.webp |
| home-pulldown-week-streak-more-menu (cited) | https://mobbin.com/screens/8a97217b-46a3-4928-95f0-871368f61258 | (session scratch, not kept) mobbin/home-path/home-pulldown-week-streak-more-menu.webp |
| home-s1u1-all-completed (cited) | https://mobbin.com/screens/8780abad-ff46-47f2-949b-56cc24c7eff5 | (session scratch, not kept) mobbin/home-path/home-s1u1-all-completed.webp |
| home-s1u1-legendary-gold-node-completed (cited) | https://mobbin.com/screens/bfed6f7e-2b16-4e4a-a60d-ec4c7011d5b4 | (session scratch, not kept) mobbin/home-path/home-s1u1-legendary-gold-node-completed.webp |
| home-s1u10-completed-trophy-10 (cited) | https://mobbin.com/screens/a5b15916-fba9-4c56-9e9e-db3be35872a5 | (session scratch, not kept) mobbin/home-path/home-s1u10-completed-trophy-10.webp |
| home-s1u10-stars-2-of-3-trophy (cited) | https://mobbin.com/screens/56f6a8cb-cd70-4bec-aab7-96ccbd976fdc | (session scratch, not kept) mobbin/home-path/home-s1u10-stars-2-of-3-trophy.webp |
| home-s1u4-after-jump-continue-bubble (cited) | https://mobbin.com/screens/1126b67a-5744-4c50-ac56-1d7a29cceaab | (session scratch, not kept) mobbin/home-path/home-s1u4-after-jump-continue-bubble.webp |
| home-s1u9-red-completed-zigzag (cited) | https://mobbin.com/screens/a0faf7ba-d7f2-4d83-bb74-b9f90337f362 | (session scratch, not kept) mobbin/home-path/home-s1u9-red-completed-zigzag.webp |
| home-s2u1-first-node-energy25 (cited) | https://mobbin.com/screens/1702e132-1990-45a8-b78e-c3c6633312d6 | (session scratch, not kept) mobbin/home-path/home-s2u1-first-node-energy25.webp |
| home-s2u1-ring-segments-3-of-6 (cited) | https://mobbin.com/screens/673d73bb-bb22-4481-8f14-7cf966c9e7bd | (session scratch, not kept) mobbin/home-path/home-s2u1-ring-segments-3-of-6.webp |
| home-s2u1-wide-banner-2025 | https://mobbin.com/screens/21f4097f-290b-438c-8f84-85f616578231 | (session scratch, not kept) mobbin/home-path/home-s2u1-wide-banner-2025.webp |
| home-s2u1-wide-banner-2025-b | https://mobbin.com/screens/6d3327c2-0111-405c-a5db-9ff4f163f077 | (session scratch, not kept) mobbin/home-path/home-s2u1-wide-banner-2025-b.webp |
| home-s2u2-first-node-locked-rest-berry (cited) | https://mobbin.com/screens/d63d4809-d823-4533-8b3e-be917495620b | (session scratch, not kept) mobbin/home-path/home-s2u2-first-node-locked-rest-berry.webp |
| home-s2u99-energy-streak-lapsed (cited) | https://mobbin.com/screens/a7e8c760-e436-4ac3-a933-ff20b392e038 | (session scratch, not kept) mobbin/home-path/home-s2u99-energy-streak-lapsed.webp |
| home-s2u99-two-line-banner-ring-segments (cited) | https://mobbin.com/screens/c9474d08-3ce5-4dad-b3b1-76bc6649c518 | (session scratch, not kept) mobbin/home-path/home-s2u99-two-line-banner-ring-segments.webp |
| home-sheet-friend-congrats (cited) | https://mobbin.com/screens/5933bbc6-72c6-45b3-8be7-ecb6ea680f41 | (session scratch, not kept) mobbin/home-path/home-sheet-friend-congrats.webp |
| home-sheet-no-hearts-blocking (cited) | https://mobbin.com/screens/163037d7-1bc3-41eb-8909-aef55bccd135 | (session scratch, not kept) mobbin/home-path/home-sheet-no-hearts-blocking.webp |
| home-sheet-streak-freeze (cited) | https://mobbin.com/screens/3b18d128-382c-4604-9f98-214c7d239779 | (session scratch, not kept) mobbin/home-path/home-sheet-streak-freeze.webp |
| home-unit-divider-jump-here-berry-up-arrow (cited) | https://mobbin.com/screens/4cbc4c0c-4a24-45ce-bbdd-d15b55ad3ab7 | (session scratch, not kept) mobbin/home-path/home-unit-divider-jump-here-berry-up-arrow.webp |
| home-unit1-complete-gold-chest-trophy-a | https://mobbin.com/screens/97936261-e7e9-423f-a564-f4b2e4dd8638 | (session scratch, not kept) mobbin/home-path/home-unit1-complete-gold-chest-trophy-a.webp |
| home-unit1-complete-gold-chest-trophy-b (cited) | https://mobbin.com/screens/c8b59f19-238b-4a16-aa26-50ef2e19c87b | (session scratch, not kept) mobbin/home-path/home-unit1-complete-gold-chest-trophy-b.webp |
| home-unit1-start-bubble-ring-half-grey-streak (cited) | https://mobbin.com/screens/aabec052-0cc0-4dfb-918d-f88baedf9bf3 | (session scratch, not kept) mobbin/home-path/home-unit1-start-bubble-ring-half-grey-streak.webp |
| home-unit2-purple-start-bubble (cited) | https://mobbin.com/screens/5b698679-9a5f-4626-885c-2588b1c75661 | (session scratch, not kept) mobbin/home-path/home-unit2-purple-start-bubble.webp |
| home-unit3-teal-jump-here-up-arrow (cited) | https://mobbin.com/screens/872fea73-541c-4784-87a1-d9250faa1ea7 | (session scratch, not kept) mobbin/home-path/home-unit3-teal-jump-here-up-arrow.webp |
| jump-fr-02-exercise | https://mobbin.com/screens/f65b1878-9f49-42f5-88e8-c058221b351d | (session scratch, not kept) mobbin/home-path/jump-fr-02-exercise.webp |
| jump-fr-05-lesson-complete | https://mobbin.com/screens/b2ee8002-350b-4026-9b30-e28e3dcc74a6 | (session scratch, not kept) mobbin/home-path/jump-fr-05-lesson-complete.webp |
| jump-test-1-intro (cited) | https://mobbin.com/screens/5808d019-c3ee-4e49-bb80-00ceaf09161a | (session scratch, not kept) mobbin/home-path/jump-test-1-intro.webp |
| jump-test-1-intro-ko | https://mobbin.com/screens/cf4fa042-bb80-41d6-933c-602201717c50 | (session scratch, not kept) mobbin/home-path/jump-test-1-intro-ko.webp |
| jump-test-2-exercise-five-hearts | https://mobbin.com/screens/0d94548a-847e-44c2-88f3-0c25fa5409a5 | (session scratch, not kept) mobbin/home-path/jump-test-2-exercise-five-hearts.webp |
| jump-test-3-incorrect | https://mobbin.com/screens/999d36c0-e831-4345-94e1-896367f1d7fe | (session scratch, not kept) mobbin/home-path/jump-test-3-incorrect.webp |
| jump-test-4-one-more-mistake (cited) | https://mobbin.com/screens/3c700cfa-f55b-4011-8b03-119f925788d5 | (session scratch, not kept) mobbin/home-path/jump-test-4-one-more-mistake.webp |
| jump-test-5-failed (cited) | https://mobbin.com/screens/0ee296cd-79ad-4c5c-b188-667df8c0b605 | (session scratch, not kept) mobbin/home-path/jump-test-5-failed.webp |
| jump-test-6-claim-xp (cited) | https://mobbin.com/screens/b3bdc9ab-f666-4a33-b1b6-9113bfa4cebd | (session scratch, not kept) mobbin/home-path/jump-test-6-claim-xp.webp |
| ko-home-level-up-white-bubble (cited) | https://mobbin.com/screens/fc90a87f-950c-4f79-9f6b-a248c626afb8 | (session scratch, not kept) mobbin/home-path/ko-home-level-up-white-bubble.webp |
| ko-home-unit1-continue-bubble | https://mobbin.com/screens/fa74cbf3-60b4-40d0-80fc-1cac8348d730 | (session scratch, not kept) mobbin/home-path/ko-home-unit1-continue-bubble.webp |
| ko-home-unit2-start-bubble-purple | https://mobbin.com/screens/d9341ae6-0104-4a77-80ab-c5d3d5e2a879 | (session scratch, not kept) mobbin/home-path/ko-home-unit2-start-bubble-purple.webp |
| ko-home-unit4-continue-bubble | https://mobbin.com/screens/90437487-9cd5-40b3-922c-5223a56284c5 | (session scratch, not kept) mobbin/home-path/ko-home-unit4-continue-bubble.webp |
| ko-home-unit4-jump-here-green (cited) | https://mobbin.com/screens/f5cb9d6a-503f-4c7d-8a91-91d5ec0fb807 | (session scratch, not kept) mobbin/home-path/ko-home-unit4-jump-here-green.webp |
| ko-home-unit4-legendary-check-gold | https://mobbin.com/screens/95bfa3c2-24b3-4897-90b5-7cd3bca1400b | (session scratch, not kept) mobbin/home-path/ko-home-unit4-legendary-check-gold.webp |
| ko-legendary-02 | https://mobbin.com/screens/01cd2edb-8e12-4917-b32a-5a6787948a51 | (session scratch, not kept) mobbin/home-path/ko-legendary-02.webp |
| ko-section-end-locked-jump-here | https://mobbin.com/screens/8e7482bd-86f6-4cf0-8d58-b2fcee71d0a8 | (session scratch, not kept) mobbin/home-path/ko-section-end-locked-jump-here.webp |
| ko-section2-guide-expanded-blue | https://mobbin.com/screens/b95c4fe7-7b65-4715-bd3d-34d3bba3177c | (session scratch, not kept) mobbin/home-path/ko-section2-guide-expanded-blue.webp |
| ko-section3-guide-locked-grey | https://mobbin.com/screens/03d1b14a-a96d-40d6-9961-2292ad507cb0 | (session scratch, not kept) mobbin/home-path/ko-section3-guide-locked-grey.webp |
| legendary-a-05 | https://mobbin.com/screens/c1d0e1c6-2633-4424-ab10-d5b18f197cc5 | (session scratch, not kept) mobbin/home-path/legendary-a-05.webp |
| legendary-a-06 | https://mobbin.com/screens/9719b5f7-371c-4a98-91b8-3c94a614ca4b | (session scratch, not kept) mobbin/home-path/legendary-a-06.webp |
| legendary-b-10 | https://mobbin.com/screens/7ecdc620-2724-48fa-a93e-5d08a47cb498 | (session scratch, not kept) mobbin/home-path/legendary-b-10.webp |
| legendary-b-11 | https://mobbin.com/screens/4f76aea8-9a2a-4f0b-975a-f8a51bfda8b7 | (session scratch, not kept) mobbin/home-path/legendary-b-11.webp |
| legendary-b-12 | https://mobbin.com/screens/4e407b03-aa8d-452d-869d-44c27abd4dea | (session scratch, not kept) mobbin/home-path/legendary-b-12.webp |
| legendary-b-13 | https://mobbin.com/screens/9c666e35-bbcf-47b9-b8b6-7c8476da13a4 | (session scratch, not kept) mobbin/home-path/legendary-b-13.webp |
| legendary-earned-black (cited) | https://mobbin.com/screens/5f698e13-7b77-4a3f-813f-f06e5ee279c8 | (session scratch, not kept) mobbin/home-path/legendary-earned-black.webp |
| legendary-earned-black-b | https://mobbin.com/screens/23ec80c9-42a2-42a2-b05a-591e4736fd75 | (session scratch, not kept) mobbin/home-path/legendary-earned-black-b.webp |
| legendary-intro-black-40xp (cited) | https://mobbin.com/screens/a7bd4bf7-1e07-4223-8d38-4b7b993b5479 | (session scratch, not kept) mobbin/home-path/legendary-intro-black-40xp.webp |
| legendary-intro-black-80xp | https://mobbin.com/screens/caafb1c5-28e5-45ea-aeaf-da30a3512c7f | (session scratch, not kept) mobbin/home-path/legendary-intro-black-80xp.webp |
| legendary-intro-black-hearts | https://mobbin.com/screens/ac2377ab-c77c-459a-a546-531928200521 | (session scratch, not kept) mobbin/home-path/legendary-intro-black-hearts.webp |
| legendary-lesson-complete | https://mobbin.com/screens/b1d13f57-0e24-464c-a719-d61d34e6696c | (session scratch, not kept) mobbin/home-path/legendary-lesson-complete.webp |
| legendary-lesson-intro-gold | https://mobbin.com/screens/4277fab0-4253-4266-abd2-34601c1fe0e0 | (session scratch, not kept) mobbin/home-path/legendary-lesson-intro-gold.webp |
| legendary-lesson-midpoint-20xp | https://mobbin.com/screens/ab0bc966-e857-4d24-aa99-53e55da3c1b5 | (session scratch, not kept) mobbin/home-path/legendary-lesson-midpoint-20xp.webp |
| levelup-03-lesson | https://mobbin.com/screens/ceabea34-6615-45d7-9f49-c82497c64681 | (session scratch, not kept) mobbin/home-path/levelup-03-lesson.webp |
| levelup-04-lesson-correct | https://mobbin.com/screens/822725ee-b646-4425-a5cf-92b694434c35 | (session scratch, not kept) mobbin/home-path/levelup-04-lesson-correct.webp |
| levelup-05-perfect-lesson | https://mobbin.com/screens/8890cd2b-0375-4eea-963d-58a1fdc79f00 | (session scratch, not kept) mobbin/home-path/levelup-05-perfect-lesson.webp |
| lightning-round-offer | https://mobbin.com/screens/a576054b-09b7-4340-9913-22e4cce8c02a | (session scratch, not kept) mobbin/home-path/lightning-round-offer.webp |
| loading-course-building (cited) | https://mobbin.com/screens/995a96a7-b9e7-4d1e-bea9-cbd7a5293790 | (session scratch, not kept) mobbin/home-path/loading-course-building.webp |
| loading-max-black (cited) | https://mobbin.com/screens/859fdde2-79bd-4d4a-afed-c9a0a874a57e | (session scratch, not kept) mobbin/home-path/loading-max-black.webp |
| old2023-home-full-bleed-header (cited) | https://mobbin.com/screens/d87f7d60-f4d4-4eb7-a69f-4c1171136cc1 | (session scratch, not kept) mobbin/home-path/old2023-home-full-bleed-header.webp |
| popover-chess-start-20xp-pink (cited) | https://mobbin.com/screens/44edf03e-ef3e-4a84-a306-038cb036ec18 | (session scratch, not kept) mobbin/home-path/popover-chess-start-20xp-pink.webp |
| popover-completed-review-legendary (cited) | https://mobbin.com/screens/fac0e197-2364-48f1-bc26-be8ddf392179 | (session scratch, not kept) mobbin/home-path/popover-completed-review-legendary.webp |
| popover-current-5-of-5-start-and-legendary (cited) | https://mobbin.com/screens/87b5d93d-0dd5-49f0-962f-27e1d59da827 | (session scratch, not kept) mobbin/home-path/popover-current-5-of-5-start-and-legendary.webp |
| popover-current-lesson-1-of-6-purple (cited) | https://mobbin.com/screens/d556fc9a-1de4-496d-9716-16c9de2aa7e7 | (session scratch, not kept) mobbin/home-path/popover-current-lesson-1-of-6-purple.webp |
| popover-current-lesson-3-of-3 | https://mobbin.com/screens/c2da8ba5-1f12-4497-8afc-f29f01143f5b | (session scratch, not kept) mobbin/home-path/popover-current-lesson-3-of-3.webp |
| popover-current-lesson-4-of-6-start-25xp (cited) | https://mobbin.com/screens/3ecf07e8-cea8-4414-b5d9-05cd21033429 | (session scratch, not kept) mobbin/home-path/popover-current-lesson-4-of-6-start-25xp.webp |
| popover-locked-complete-all-levels-above (cited) | https://mobbin.com/screens/37df75b0-4c6d-46fa-8b5e-04791d8a1232 | (session scratch, not kept) mobbin/home-path/popover-locked-complete-all-levels-above.webp |
| popover-music-review-5xp-down-arrow | https://mobbin.com/screens/cbf4f44e-0904-419a-b28a-638254bb1d77 | (session scratch, not kept) mobbin/home-path/popover-music-review-5xp-down-arrow.webp |
| popover-radio-review-15xp-red (cited) | https://mobbin.com/screens/edb09afd-5b2a-4262-aca1-01d5d6b7e41f | (session scratch, not kept) mobbin/home-path/popover-radio-review-15xp-red.webp |
| popover-roleplay-max-start-40xp (cited) | https://mobbin.com/screens/fd077091-e8e9-413f-9aff-bb68984e5b04 | (session scratch, not kept) mobbin/home-path/popover-roleplay-max-start-40xp.webp |
| popover-speaking-adventure-review-15xp | https://mobbin.com/screens/f482c76d-09ea-43b4-a3b5-85538d9ff763 | (session scratch, not kept) mobbin/home-path/popover-speaking-adventure-review-15xp.webp |
| popover-story-review-legendary-red (cited) | https://mobbin.com/screens/2f5ca176-ee33-4e2e-af74-337b570f0d59 | (session scratch, not kept) mobbin/home-path/popover-story-review-legendary-red.webp |
| popover-video-call-review-20xp | https://mobbin.com/screens/f266c900-27ba-4745-8ac3-a35a6c5cef0c | (session scratch, not kept) mobbin/home-path/popover-video-call-review-20xp.webp |
| popover-video-call-review-b | https://mobbin.com/screens/02544e61-aefd-4d89-815e-ffcc83d83539 | (session scratch, not kept) mobbin/home-path/popover-video-call-review-b.webp |
| practice-hub-scrolled | https://mobbin.com/screens/4c26a464-b592-403a-b3f5-849f10a766cc | (session scratch, not kept) mobbin/home-path/practice-hub-scrolled.webp |
| practice-hub-super | https://mobbin.com/screens/31a9fbb8-f63e-4b60-9037-047e72407570 | (session scratch, not kept) mobbin/home-path/practice-hub-super.webp |
| practice-hub-top | https://mobbin.com/screens/7bb8916e-d373-43c3-9614-70afaf9abfed | (session scratch, not kept) mobbin/home-path/practice-hub-top.webp |
| quests-tab-newest-pink | https://mobbin.com/screens/f35dbc35-4569-483e-9d66-cc3a7832b8f2 | (session scratch, not kept) mobbin/home-path/quests-tab-newest-pink.webp |
| section-details-guide (cited) | https://mobbin.com/screens/3e06bb5c-357c-4095-a9a8-cb81b3fdaa23 | (session scratch, not kept) mobbin/home-path/section-details-guide.webp |
| section-details-guide-levels-expanded | https://mobbin.com/screens/1eae922c-1a7b-4e30-a849-57a012fa8673 | (session scratch, not kept) mobbin/home-path/section-details-guide-levels-expanded.webp |
| section-end-locked-section3-jump-here (cited) | https://mobbin.com/screens/0271b535-77ee-41f6-9022-66baa648245d | (session scratch, not kept) mobbin/home-path/section-end-locked-section3-jump-here.webp |
| section-end-up-next-section2-continue (cited) | https://mobbin.com/screens/345a05d1-9d96-4467-9746-8e87b752f691 | (session scratch, not kept) mobbin/home-path/section-end-up-next-section2-continue.webp |
| section-guide-grammar-concepts-expanded (cited) | https://mobbin.com/screens/cfa78fa0-cb96-4d02-9ab3-ab6b7dacca16 | (session scratch, not kept) mobbin/home-path/section-guide-grammar-concepts-expanded.webp |
| section3-guide-locked-grey-scrolled (cited) | https://mobbin.com/screens/22ab99d8-ca7f-4110-98ba-78f19fa39d06 | (session scratch, not kept) mobbin/home-path/section3-guide-locked-grey-scrolled.webp |
| sections-list-ko-details | https://mobbin.com/screens/a8cdd6dc-d55d-4f90-acfe-d8b2a5168f4a | (session scratch, not kept) mobbin/home-path/sections-list-ko-details.webp |
| sections-list-ko-details-scrolled | https://mobbin.com/screens/8e50a28c-1e0c-48e6-9d73-2147a139ba60 | (session scratch, not kept) mobbin/home-path/sections-list-ko-details-scrolled.webp |
| sections-list-old-10-of-10 (cited) | https://mobbin.com/screens/d3cfde20-7e51-43d2-b486-5d266b89e350 | (session scratch, not kept) mobbin/home-path/sections-list-old-10-of-10.webp |
| sections-list-old-section8-locked | https://mobbin.com/screens/6fd9477e-811d-42c3-ab2d-927957abef58 | (session scratch, not kept) mobbin/home-path/sections-list-old-section8-locked.webp |
| sections-list-section8-daily-refresh-locked (cited) | https://mobbin.com/screens/a9ae901c-0f55-4e44-8685-2abb506fb08c | (session scratch, not kept) mobbin/home-path/sections-list-section8-daily-refresh-locked.webp |
| sections-list-top (cited) | https://mobbin.com/screens/82371c0c-d233-45af-9fc7-26f96c2cde8f | (session scratch, not kept) mobbin/home-path/sections-list-top.webp |
| sheet-delete-course-confirm | https://mobbin.com/screens/aa9e7d63-86cd-4360-abb8-0d2a86341b07 | (session scratch, not kept) mobbin/home-path/sheet-delete-course-confirm.webp |
| shop-modal (cited) | https://mobbin.com/screens/f3cdc366-655c-4833-85e3-67e8fc26d0e2 | (session scratch, not kept) mobbin/home-path/shop-modal.webp |
| streak-challenge-offer | https://mobbin.com/screens/9b85a4b9-f403-43b0-8516-e2cbc6e45350 | (session scratch, not kept) mobbin/home-path/streak-challenge-offer.webp |
| streak-modal-friends | https://mobbin.com/screens/f82d5526-e18b-4117-87ba-b4300f6ca500 | (session scratch, not kept) mobbin/home-path/streak-modal-friends.webp |
| streak-modal-personal-calendar | https://mobbin.com/screens/736a41b0-0984-4010-b7da-33a2c922d0b9 | (session scratch, not kept) mobbin/home-path/streak-modal-personal-calendar.webp |
| streak-modal-personal-scrolled | https://mobbin.com/screens/fbef2d10-7767-41e4-8a9f-825e022ead13 | (session scratch, not kept) mobbin/home-path/streak-modal-personal-scrolled.webp |
| streak-modal-personal-top (cited) | https://mobbin.com/screens/739be3b0-b1a3-4d8b-a2aa-e387c07be210 | (session scratch, not kept) mobbin/home-path/streak-modal-personal-top.webp |
| super-promo-newest | https://mobbin.com/screens/97e9b0dc-f653-4422-96e8-53650ff9accd | (session scratch, not kept) mobbin/home-path/super-promo-newest.webp |
| video-call-tab-review | https://mobbin.com/screens/f8f38286-b1c6-476d-bb7d-07451d397d64 | (session scratch, not kept) mobbin/home-path/video-call-tab-review.webp |
| f8-super/19, home with LEVEL UP on the second node | https://mobbin.com/api/mcp/short/yG8PHOL5 (short link) | (session scratch, not kept) mobbin/f8-super/19.webp |
| f2-profile/16, home on first arrival | https://mobbin.com/screens/1702e132-1990-45a8-b78e-c3c6633312d6 | (session scratch, not kept) mobbin/f2-profile/16.webp |
| f6-math/16, math path | https://mobbin.com/screens/0e28d33f-fd59-48cb-80c5-738ff089cc97 | (session scratch, not kept) mobbin/f6-math/16.webp |
