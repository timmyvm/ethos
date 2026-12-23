# Money: Super, Max, paywalls, upsells, purchase, cancel, cosmetics shop

Reference study of the Duolingo iOS app. We take the system and the feel (geometry, layout, pacing, states). We do not take its drawings, logo, characters or sentences. Any Duolingo copy quoted here is quoted only to show length and structure.

All sizes are pt, read off the pixels of full-resolution shots (1179 or 1180 px wide = 393 pt, 1206 px wide = 402 pt). Colours are the modal value of flat areas; WebP noise is about +-3 per channel. "Cap" is the measured cap height, which is what to match if your typeface has different metrics.

Local images: `(session scratch, not kept) mobbin/money/` unless another folder is named.

## 0. Versions, and which one wins

| Build | How to spot it | Use it for |
|---|---|---|
| 2026 (about May, 402 pt phone) | New narrower rounded typeface, energy battery in the top bar | Newest. Buttons are unchanged to the point. Cosmetics shop and the ad-skip interstitial come from here |
| 2025 (Dec 2025, 393 pt) | Energy, a Subscription tab, Max in purple on black, reminder choice step | Main reference for paywall, plans, cancel |
| 2024 (Jul and Dec 2024) | Hearts, Max in teal on black, separators in the compare table, hairline over the CTA | Only for states that no newer build shows (out of hearts, tour steps 3 to 5, tooltip) |

What changed from 2024 to 2025, and it is all subtraction: row separators in the compare table are gone, the 2 pt hairline above the CTA is gone from the dark steps (it survives on the trial-started screen), "you will get a push on 24 Dec" became a choice of two dates, the loading label went from navy to grey, and the tour dropped from 5 steps to 4 for Super.

## 1. The rules that make it one system

1. **The lip means "this responds to a tap".** Anything pressable has a thicker bottom edge (4 pt in all). Anything that will not respond is flat: disabled, unaffordable, loading, "current plan". A locked item you can still open keeps its lip. This holds on white, on the Super gradient and on black. Two exceptions. Text fields are tappable but flat, a grey well with an even 2 pt border, so they read as a place to put something and not as a thing to push. That one is right. And the rows in the 2024 pack sheet are flat even though you can pick them, with only a purple border to say so. That one is a slip: do not copy it. [timer-boost-sheet](https://mobbin.com/screens/ed94a1ed-6551-4479-ad21-565a5b0c7917) [timer-boost-sheet-single](https://mobbin.com/screens/6023a11b-1bd8-4cd3-9e5d-01793e54ee84)
   Selection has two looks, and they mean different things:
   - *Answer* (onboarding rows, reminder rows, cosmetic tiles): fill and border take a tint, the lip stays. You are choosing, and can change your mind.
   - *Offer* (plans, out-of-hearts cards, packs): an even 4 pt ring, a round check badge on the corner, no lip. You are about to buy this one.
2. **The footprint never changes.** A button is always 48: 44 face + 4 lip. When it cannot be pressed, the lip goes and the face drops 4 pt into its place. Loading is literally the button held down.
3. **One CTA per screen, always in the same place.** 16 from each side, 16 above the safe area. Everything below it is text.
4. **The CTA label tells the truth about the current selection.** Change the plan and the words change ("start my free week" becomes "continue" on a plan with no trial).
5. **Two worlds, one kit.** White screens use the brand-blue button. Premium screens swap the background and turn the button white. Geometry, type and radius stay identical.
6. **One highlighted phrase per headline.** Green on Super, lilac on Max, pink when time is running out. Everything else in the headline is white.
7. **Premium colour is rationed.** The three-stop gradient appears only on: the tag, the ring around a selected plan, the header band of the premium card, the free-trial row, the mascot, and the subscriber's progress bar.
8. **Copy is short.** 12 to 40 words a screen, legal text aside. See section 8.

## 2. Tokens

### 2.1 Premium backgrounds

**Super.** Not a linear gradient. It is one circle centred off the top-left corner, three stops. This fit reproduces the shot with an RMS error of 1.5 out of 255 on a 393 x 852 frame:

```css
background: radial-gradient(circle at -117px -121px, #0D4F44 132px, #0D2C76 564px, #4F1C78 1000px);
```

The mid blue crosses the top-right corner and the left edge at about y 400, so the headline sits on blue and the CTA sits on purple. [super25-compare](https://mobbin.com/screens/61cfcfcd-0502-429d-a32b-5e3f6be2afbd) [sub24-13-welcome-static](https://mobbin.com/screens/95f40183-a5d5-4dd5-afe8-1c4f4454700a)

**Max (2025).** Near-vertical fade to black with a barely visible arc (edges run one step darker than the centre):

| y | 0 | 60 | 130 | 200 | 260 | 300 | 350 | 460+ |
|---|---|---|---|---|---|---|---|---|
| centre | #4E008E | #4D0377 | #420557 | #2E0536 | #1F0323 | #120210 | #09010B | #030003 |

[max-family-compare](https://mobbin.com/screens/d383e614-83f8-430e-907d-5e91461aa7c9)

**Max gate.** Pure #000000 with a spotlight cone behind the mascot, #350D33 to #461551. [gate-explain-answer-25](https://mobbin.com/screens/370ca136-caf1-459e-a4bd-ec243ced50c0)

**Light hero (newest).** Navy top-left #01043C, #061A4C in the middle, #17378B on the right, #3B3A97 at the lower right, cut off by white clouds. [super-skip-ads-interstitial](https://mobbin.com/screens/97e9b0dc-f653-4422-96e8-53650ff9accd)

### 2.2 Accent colours

| Token | Hex | Where |
|---|---|---|
| Super gradient, horizontal or diagonal | #25E979 > #288CFF > #F657FF | Ring, tag, icons, mascot |
| Super band, on white cards (reversed) | #A33DEF > #5384F7 > #5DC196 | "Recommended" header |
| Super button on white | #3C4DFF, lip #4021EB | Light paywall |
| Max button on white | #6221C4, lip #3E1A7C (dashboard version #5925BB, lip #351B76) | Light paywall, Max card |
| Max highlight | #E1A0FF (2025), #CC8AF0 (2024) | One phrase per headline |
| Super highlight | #29F668 | One phrase per headline |
| Ending soon | #E460F6 | Trial countdown |
| Offer text on white | #E418DE | "Free trial" in cards and rows |
| Max tag outline | #4DEAF9 > #42EEB9 | 2 pt border on black |
| Max teal button (2024, still in shop) | #38EFF8 > #31F1C0, lip #13DBE9 | Shop banner, lesson |
| Standard blue | #1CB0F6, lip #1899D6 (measured #1CB0F7, #1699D6) | Sheets inside the normal app |
| Gem purple | #9069CD, lip #6F4FA2, idle border #D1C4E8, badge #EFD6FF | Gem pack sheet |
| Destructive text | #FF4B4B (measured #FC4848) | "Cancel" text button |
| Neutrals | #4B4B4B text, #777777 second line, #9D9D9D labels, #AFAFAF idle icon, #E5E5E5 border and disabled fill, #F7F7F7 notice and field | Everywhere on white |

### 2.3 Type (DIN Next Rounded until 2025, then a custom narrower face at the same sizes)

| Role | Size / line | Weight | Cap | Notes |
|---|---|---|---|---|
| Paywall headline | 23 / 28, or 23 / 32 to 33 on plan, tour and gate screens | Bold | 16.4 | Centred, 2 lines, 3 at most |
| Max family headline | 21 / 30 | Bold | 14.9 | Only when the sentence is long |
| Plan name | 23 | Bold | 16.4 | The largest thing on the card |
| Plan sub line (term and total) | 16 | Bold | 11.7 | |
| Plan price per month | 14, tracked 0.8 | Bold | 10.3 | Right aligned, smaller than the total |
| Benefit row | 19 / 28 | Bold lead, regular tail | 13.8 | |
| Option row label | 19 | Bold | 13.8 | |
| Table row, caption, card bullets | 15 / 20 | Regular | 10.9 | |
| Button and text button | 15, uppercase, tracked 0.8 | Bold | 10.9 | |
| Tag, tab label, small button | 13, uppercase, tracked 0.8 | Bold | 9.4 | |
| Trial divider ("7 day free trial") | 13, uppercase, not tracked | Bold | 9.6 | |
| Legal | 13 / 16.3 | Regular, one bold phrase | 9.6 | |

### 2.4 Radii

Buttons 12. Cards, rows and the table column 12. Selected plan 14 on its outer edge. Premium button in a lesson, toggle card and speech bubbles 14, promo cards 15. Cosmetic tiles 16. Bottom sheets 16. App icon in the toggle card 20. These are plain circular arcs: the button and sheet corners were traced and match a 12 and a 16 pt circle to within 0.3 pt. No squircles needed.

## 3. The button on every surface

Every full-width button: 361 x 48 on a 393 pt phone (370 on 402), 44 face + 4 lip, radius 12, label 15 bold uppercase tracked 0.8, centred.

| Surface | Face | Lip | Label |
|---|---|---|---|
| Super dark | #FFFFFF | White at 50% over the gradient, reads as #A68EBF | Navy #010438 |
| Max dark | #FFFFFF | White at 80%, reads as #CFCCCF | Navy #010438 |
| Black gate | #FFFFFF | #CCCCCC | Navy #010438 |
| Card on Super gradient (shop) | #FFFFFF | White at 80%, #DBD2E0 | Navy #010438 |
| Coloured full-bleed (success, booster, cosmetics) | #FFFFFF | White at 70 to 80% over the colour | The background's own colour |
| Light paywall, Super | #3C4DFF | #4021EB | White |
| Light paywall, Max | #6221C4 | #3E1A7C | White |
| Sheet in the normal app | #1CB0F6 | #1899D6 | White |
| Inside a white plan card | White, 2 pt #E5E5E5 border | 5 pt bottom (2 border + 3) | Accent of that plan, #3C4DFF or #5925BB |
| Premium inside a lesson | White or transparent, 2 pt gradient border | 4 pt bottom, same gradient | Teal gradient |

**The lip on a coloured background is translucent white, never grey.** That is what makes the white button look lit rather than pasted on.

### 3.1 States

| State | Face y (393 x 852, CTA only) | Lip | Look |
|---|---|---|---|
| Ready | 753.3 to 797.3 | 797.3 to 801.3 | As above |
| Disabled on Super | 757.5 to 801.5 | none | Face stays white, label #B1AFB1 |
| Disabled on Max, on white, in cancel survey | 757.5 to 801.5 | none | Face #E5E5E5 (reads #E8E5E9 in some captures), label #AFAFAF |
| Loading, purchase | Dropped 4 pt | none | White face, label changes, 25 pt ring spinner, 4.3 stroke, track #E5E5E5, arc in the same navy as the label, centred 32 pt in from the right edge. The label stays centred on the whole button |
| Loading, everywhere else | 758 to 802, dropped 4 pt | none | Face keeps its full colour, the label is replaced by three white dots, 8 pt across, 16 pt centre to centre, centred on the button. Caught at 53, 60 and 87% white from left to right, so they light up in turn |
| Pressed | Not visible in stills | | Implied by loading: face moves down 4, lip hidden |

[trial-reminder-unselected](https://mobbin.com/screens/dffccfd7-c78a-4964-b31a-49d052b1e176) [trial-reminder-selected-3days](https://mobbin.com/screens/97ef7575-6542-4c87-af8a-91237d9d1bb8) [super25-08-plan-loading](https://mobbin.com/screens/57eb525a-65ed-4fed-bfa2-7cf01edef3c2) [max-trial-reminder-unselected](https://mobbin.com/screens/03c0d236-bd56-42b0-8ce1-95a1f6bc478e) [f8/07](https://mobbin.com/screens/2d170711-2ae9-490b-82e5-d7a2a16517d8)

The same rule on a plain white screen, same button in three moments: disabled, face 467 to 511, #E5E5E5, flat; ready, face 463.3 to 507, lip under it; loading, keyboard gone, face 758 to 802, flat blue with dots. [promo-code-empty](https://mobbin.com/screens/eb3f0a03-6db8-41a1-b858-628fcb145229) [promo-code-typed](https://mobbin.com/screens/7d4b58d6-6cac-4054-8446-ac465cdc12c3) [promo-code-loading](https://mobbin.com/screens/d575c1f8-95e0-44ea-8c46-690dad19b1eb) That 2024 screen prints a white label on the disabled grey, which nobody can read. Newer screens use #AFAFAF.

So there are two kinds of wait. Short: dots, no words. Long, with money involved: words that change, so you know it is still working.

### 3.2 Small button

About 60 x 32: 28 face + 4 lip, radius 8 to 10, label 13 bold. Done state is flat #E5E5E5, 28 tall, dropped into the same footprint ("nudge" becomes "nudged"). In a header the save button is 48 x 29 (26 + 3). [subtab-max-family](https://mobbin.com/screens/fd3e8e2e-0b82-4e2f-8223-b410a3e325f9) [subtab-nudged-done](https://mobbin.com/screens/2311ebbc-61ce-4650-8df1-e4404bfa5f4e) [look-5](https://mobbin.com/screens/33dcb838-973d-4e28-bb7f-3ee8579c83d2)

### 3.3 Text button

15 bold uppercase tracked 0.8, no box. It occupies a full 48 pt slot, 8 pt under the lip, so the CTA moves up by exactly one slot (face 698 to 742) and the two layouts share one grid. Colour is white on dark, the accent on light, red only for the destructive choice.

### 3.4 Premium sheen

On premium buttons inside white screens the face carries four diagonal bands, inset 3.3 pt from the face edge and clipped to a 9 pt radius. On a 337 x 44 face, measured along the top edge from the left of the face: a wedge from 3 to 43 (3 to 13 at the bottom), a band from 106 to 118, a band from 135 to 163, a wedge from 325 to 334 (295 to 334 at the bottom). Every band leans the same way, 30 pt across over 38 pt down. Fill is white at 30% on teal, 12% on purple, and #DFFCFF on a white face. [shop-max-subscriber-585](https://mobbin.com/screens/7d598de9-a3d4-412b-871b-7dcc86238489) [super-dashboard-max-upsell](https://mobbin.com/screens/6b5c5910-f5d6-4582-9b75-742e71947d21) [explain24-1-incorrect-banner](https://mobbin.com/screens/4788d081-7de7-42f6-b381-65fb77618bb9)

## 4. The purchase path

### 4.1 Order, newest build

| # | Screen | Leaves by | CTA words | Next |
|---|---|---|---|---|
| 0 | Entry: tab, row, banner, gate or ad break | | | 1 |
| 1 | Light hero with benefits | Text button only, no X | Try for $0.00 | 2 |
| 2 | Compare free against paid | X | Start my free week | 3 |
| 3 | Pick your reminder day | X | Start my free week, disabled until a row is picked | 4 |
| 4 | Plan, two cards, one preselected | X | Start my free week | 5, or "view all plans" |
| 4b | All plans, three cards in two groups | Back arrow | Start my free week, or Continue when there is no trial | 5 |
| 5 | Store sheet over the dimmed paywall | Store X | Button on the paywall reads "setting up your trial" | 6 |
| 6 | Store confirms; button reads "just a bit longer" | | | 7 |
| 7 | Welcome, mascot transforms | None, plays by itself | then "let's go" | 8 |
| 8 | Tour, 4 steps (Super) or 5 (Max) on a numbered bar | None | Next, More, Got it, Great | 9 |
| 9 | Trial started, reminder repeated | None | Next | 10 |
| 10 | Home. 2024 builds add a coachmark on the new premium icon | Tap anywhere | | |

Five taps from the hero to the store sheet, counting the reminder pick. Each screen asks one thing. Full 2025 flows: Super https://mobbin.com/flows/027521bb-14de-477a-96ac-5279c66ee6fb , Max family https://mobbin.com/flows/97609fae-3c8a-4752-9c9a-594a14590899 . Full 2024 flows: Super https://mobbin.com/flows/c71bfa5f-4aab-488b-a2af-d5276353a736 and https://mobbin.com/flows/53299ac2-ebb2-494b-afc8-b3b574457622 , Max https://mobbin.com/flows/8ec5623c-44a2-4b8e-9174-a6451a97d8f7

### 4.2 Header bar on every dark step

X: 22.7 pt square glyph at x 24.7, y 75.6, white, round caps. Tag top right, ending on the 16 pt margin, vertically centred with the X at y 86.

- Super tag: 82.5 x 21 slanted lozenge (11 pt of slant), radius about 4, gradient #26DF8B > #2A8CFF > #F45CFF, white blocky word 12 pt high.
- Max tag: 68 x 24 black box, 2 pt teal-to-green outline, radius 4, white blocky word 12 pt high.

The tag is the only branding on the screen and it never moves between steps.

### 4.3 Step 1, light hero

- Top 47% is the dark scene, bottom is white. The border between them is a cloud edge between y 361 and y 420 (Max: one smooth curve).
- Tag at the top right, headline at y 128 (Super 3 lines at 23/28, Max 2 lines at 23/32), then the mascot, 172 wide, with a 7 pt white sticker outline whose trail merges into the clouds.
- Benefit rows: icon box 40 x 40, centred on x 50; text at x 93 (Super) or 101 (Max), 19/28. Row pitch 68 for one line, 72 for two. Lead words bold, the rest regular.
- The fourth row is cut in half by the footer, on Super and on Max, and that is the only scroll hint. Below the fold: a small mascot and one bold line about cancelling.
- Footer is fixed: 2 pt #E5E5E5 hairline at y 681, CTA face 698 to 742, text button in the slot below.
- Icons are two-tone gradient glyphs; the same set returns in the dashboard at 56 pt.

[super25-02-hero](https://mobbin.com/screens/45ed6fb7-15f7-445f-9e8f-e1b3c4b8458d) [super-benefits-scrolled](https://mobbin.com/screens/bb7d6e68-6ec5-4bbf-abbc-b59e1389c10b) [max25-02-hero](https://mobbin.com/screens/70cd7aa3-f59d-43cb-a5df-4af76b6f4188) [max-benefits-scrolled-25](https://mobbin.com/screens/4340cb2e-c140-4b89-a7b3-2ff3cf0957d0) [superA-3-hero](https://mobbin.com/screens/484fd529-2974-4f8b-80f8-9601ecab6e42) [max24-02-hero](https://mobbin.com/screens/d07c304c-0f13-4a0b-a7b2-98a853c6bc5c)

### 4.4 Step 2, comparison table

- Headline block at y 192, centred, 2 lines.
- Labels at x 41, 15 regular white. "Free" column centred on x 227. Paid column is a panel 102 wide (x 259 to 361), y 260 to 532, radius 12, white at about 16%.
- Header row: "Free" 15 bold; the paid column shows the tag at 75 x 19 instead of a word.
- Rows 43 apart, 5 rows for Super and 7 for Max. No separators in 2025. In 2024 each row had a 2 pt line, white at about 20%.
- Check 13.3 x 10.3, white, 3 pt stroke. Missing feature is a 13.7 x 2.3 dash at about 20% white, not a cross and not red.
- First row is ticked in both columns, so the free plan never looks empty.
- Max version: the panel is a vertical fade from #50295C at the top to nothing by the last row, and the free tick is dimmed.
- Nothing else on the screen but the CTA.

**Light version (gift flow).** Panel 101 x 278, radius 12, #EEF0FF. Paid checks #414EE8 at 17.3 x 13.3, free check #777777, dash #DDDDDD, labels #4B4B4B. Same 43 pitch.

[super25-compare](https://mobbin.com/screens/61cfcfcd-0502-429d-a32b-5e3f6be2afbd) [max-family-compare](https://mobbin.com/screens/d383e614-83f8-430e-907d-5e91461aa7c9) [max24-04-compare](https://mobbin.com/screens/f318c578-7c40-4991-b1c0-f3fe2e82b66d) [f8/02](https://mobbin.com/screens/0c6be8c6-667b-46be-96c7-9825be25c09f) [sub24-01-compare-nothanks](https://mobbin.com/screens/26548660-83c7-42e5-9ee0-65e47fd4dcc5) [gift25-2-compare-light](https://mobbin.com/screens/63ef9f35-9648-4145-b793-3f9d9ab65be8)

### 4.5 Step 3, the trial reminder (this is their "timeline")

There is no vertical "today, day 5, day 7" timeline in any build on Mobbin. Duolingo does the same job with one promise and real dates.

- Headline asks when to remind you. After a tap the same headline becomes the answer, with the chosen day in green.
- Mascot holding a bell, 160 x 149, y 299 to 448. Unselected pose: bell low, neutral. Selected pose: bell raised, eyes closed, smiling. The character reacts to the choice.
- Two rows, 363 x 59, x 15 to 378, 15 pt apart, radius 12. Label 19 bold at 18 pt inset, real calendar date 15 regular at the right inset.
- Idle row on Super: fill white at about 10% (#313E85 to #443A86), 2 pt border #3C4690, 5 pt bottom #455090.
- Selected row: fill #3F3DAB on the left to #184FB0 on the right; border runs the other way, #25E979 > #28A3DD > #6A7BFF > #BD64FD > #F657FF. Same 2 and 5 pt thickness: an answer, so it keeps its lip.
- Max: idle #2B0E45 with #3C255A edge, selected edge about #A880F0.
- Caption 15 regular ("easy to cancel"), 22 pt above the CTA.
- CTA disabled until a row is picked.

2024 version: no choice, just a speech bubble outlined at white 25% with the exact date, 280 x 87, radius 14, tail 12.
Filled bubble version (ad break): fill #1E56AE, 2 pt border white at 25%, 231 x 88, radius 14, 19/28 text with 19 pt padding, day in green.

[trial-reminder-unselected](https://mobbin.com/screens/dffccfd7-c78a-4964-b31a-49d052b1e176) [trial-reminder-selected-3days](https://mobbin.com/screens/97ef7575-6542-4c87-af8a-91237d9d1bb8) [max-trial-reminder-unselected](https://mobbin.com/screens/03c0d236-bd56-42b0-8ce1-95a1f6bc478e) [max-trial-reminder-selected](https://mobbin.com/screens/66959fc7-7c36-4713-a034-531e04c1e510) [f8/03](https://mobbin.com/screens/a79bc5a0-78f6-4e3d-b677-e6eea78af004) [practiceheart-09-super-offer](https://mobbin.com/screens/377225db-6136-4f94-aba3-b175f33b59c7)

### 4.6 Step 4, plan picker

**Two cards (default).**

| | Idle card | Selected card |
|---|---|---|
| Outer box | x 28 to 365, 337 wide, 80 tall (107 with a tab) | x 26 to 367, 341 wide, 110.7 tall |
| Border | 2 pt, #2E5C90 on the left to #324B9C on the right, a lighter tint of the fill | 4 pt ring, one corner-to-corner gradient: #2CE18A top left, #288CFF at both other corners, #FE54FD bottom right |
| Bottom | 4 pt (2 + 2 lip) | 4 pt, no lip |
| Fill | #1D5383 top left > #16408F > #3A3A93 | #0E6AA0 > #1754AD > #3B3FAE |
| Text | White at about 88% | White |

- The selected ring grows 2 pt outward on every side, so the text and the neighbouring cards do not move.
- On Max the selected card also scales to 1.05 (357.6 wide, type scaled too). Four captures show the same size, so it is a resting state, not a frame of animation. Ring #E38CFE > #A77FF7, fill #270A3F.
- Tab: top-left corner of the card, 120 x 30 including the border, bottom-right radius 12, label 13 bold inset 11. Bright gradient when selected, #1A6797 when idle. Words are a fact ("2-6 members") or a nudge ("most popular"), never both.
- Badge: 24 pt circle, #288CFF, white check, centre 4 pt inside the top-right outer corner so it overhangs by 8.
- Name 23 bold and "12 mo, total" 16 bold on the left, monthly price 14 bold on the right, vertically centred on the name.
- Headline 23/33 with the trial length in green. Mascot 100 wide sits between the X and the tag, on a white trail that fades to nothing.
- Under the cards: caption, CTA, text button "view all plans", then five lines of legal at 13/16.3, centred, one bold phrase. Legal text appears on this step only.

**All plans.** Title "choose a plan" at y 130, back arrow instead of X. Two groups under 13 pt dividers (label with a 2 pt line either side, white at 10%). Cards 361 wide at 16 margin, 18 apart. An idle card keeps its tab, muted. Selecting the monthly plan moves the ring there and changes the CTA from "start my free week" to "continue".

**Dark sheet version.** Sheet with the same Super gradient, radius 16, grabber 36 x 5 in #ADAFB1, black 40% behind. Cards 329 wide with a full 3 pt lip under a 2 pt border. Old price struck through at white 40% before the new one. Text button "go back".

**On white.** Same ring, tab and badge around a white card, name #4B4B4B, details #777777. "Only an extra $2 / mo" replaces the price when you already pay.

[super25-07-plan](https://mobbin.com/screens/222c1c4e-37cd-4aba-bfb2-4721973fac71) [super25-get-started-plan](https://mobbin.com/screens/53e21140-a6d1-43c8-a3d4-1908646142e2) [super25-choose-plan-individual](https://mobbin.com/screens/398a23f4-2df5-40a6-bcba-54aa59dc6cd1) [super25-choose-plan-monthly](https://mobbin.com/screens/413876ac-478b-4788-a6e6-d6950029cf14) [f8/06](https://mobbin.com/screens/b06cefde-2267-4464-8d06-4374c45511c2) [max-family-plan-picker](https://mobbin.com/screens/9bbb4867-3bc1-4b86-981c-c51c038a3903) [max24-06-plan-family](https://mobbin.com/screens/ac6f6af9-c6c9-455e-817e-a3a4b18d36f7) [max24-07-plan-individual](https://mobbin.com/screens/3c9b5f17-3fd5-4bdb-bd16-d8ef32d98f88) [famup24-5-choose-sheet](https://mobbin.com/screens/ae539e39-c2c0-4c5f-830a-919755844b01) [family25-2-switch](https://mobbin.com/screens/0bedb164-b0a5-4d16-857d-6668670b0995) [fam24-2-switch](https://mobbin.com/screens/7164b844-7652-4412-8136-15f240ffb7ee)

### 4.7 Steps 5 and 6, loading and the store

- On tap the button goes down and stays down, the label becomes "setting up your trial" in grey, the ring spinner starts at the right. "View all plans" and the X stay visible.
- The system store sheet slides over a darkened paywall. When it closes the label becomes "just a bit longer" until the receipt clears. The subscription flow has no full-screen spinner; the button carries the whole wait.
- Success is the system alert, then the welcome.

[super25-08-plan-loading](https://mobbin.com/screens/57eb525a-65ed-4fed-bfa2-7cf01edef3c2) [f8/07](https://mobbin.com/screens/2d170711-2ae9-490b-82e5-d7a2a16517d8) [f8/08](https://mobbin.com/screens/bab4f308-a932-4e4f-88c8-7b18ba97521b) [f8/09](https://mobbin.com/screens/522aa463-1bd5-4087-9949-1995c12b748f) [f8/10](https://mobbin.com/screens/4196f75c-2012-4242-b501-faa4d775bd4e) [f8/11](https://mobbin.com/screens/076f35aa-37d7-4a49-8a65-1c599755c526) [max24-10-all-set-alert](https://mobbin.com/screens/35862b14-5252-4a24-8a89-569b44c1553a)

### 4.8 Step 7, welcome

One event, told in frames: headline alone at y 122 and the everyday mascot inside a wobbling white blob with a 5 pt violet outline; the blob bursts into rays and the mascot becomes a black silhouette; it lands recoloured in the premium gradient with four-point sparkles; it then flies across the screen on a wide white trail while the product name appears; only then does the CTA arrive. On tap it flies off to the right and the tour starts behind it.

[super25-09-welcome-burst](https://mobbin.com/screens/ac4b5ce2-7cd6-4526-a872-7e7d2cd22946) [sub24-11-welcome-burst-1](https://mobbin.com/screens/53410495-204c-454f-9e3f-2c21d9325b02) [sub24-12-welcome-burst-2](https://mobbin.com/screens/286267ee-cbba-4fc1-a7db-1f5ed91057e6) [sub24-13-welcome-static](https://mobbin.com/screens/95f40183-a5d5-4dd5-afe8-1c4f4454700a) [super25-10-welcome-logo](https://mobbin.com/screens/4389ead4-44d9-41c5-bb57-064150901a29) [sub24-15-welcome-exit](https://mobbin.com/screens/121f3a5e-74ca-42d0-addb-ed8f099cf55d) [max25-08-welcome](https://mobbin.com/screens/801eb784-3aea-44d7-b418-051bae1c63a7)

### 4.9 Step 8, the tour

- **Numbered bar.** x 16 to 377, y 75 to 91, 16 tall, fully round. Done part #3C4DFF with a 5 pt highlight (white at about 22%) 3 pt from the top, starting 9 pt in and running from node to node. Remaining part #1C1083. Nodes 24 pt, the current one 28.6 with a soft 40 pt halo, digits 13 bold (16 on the current node). The last node is a check, not a number, its centre 12 pt in from the end. Pitch 58 for five steps, 70 for four.
- Max: fill #A64EFF > #DA87FE, track #6221C4, black digits.
- Each step: headline 23/32 with one coloured phrase, one drawing standing on the CTA's top edge, CTA. The button word changes every step.
- **Toggle step.** White card 214 x 284.6, radius 14, centred. Icon 97, label 19 bold, then a chunky toggle: track 66 x 24 round in #3C4DFF, knob 33.6 x 36 white, 2 pt border, 4 pt bottom lip, radius 8. Even the switch has a lip. On Max the card is black with a 3.3 pt gradient outline, #D482FF > #9944F2.
- **Trial started.** Bar complete, headline repeats the promise (when it ends, when we remind you), mascot in mid leap.

[super25-11-tour-1-noads](https://mobbin.com/screens/1eb13323-c9b1-43e9-ba37-0ae0860d007f) [super25-12-tour-2-practice](https://mobbin.com/screens/f14eec44-1e4b-4916-a22a-e030689a827a) [sub24-18-tour-4](https://mobbin.com/screens/0a0bd8b9-e7e9-44e1-8957-66cfd5b55e7d) [f8/16](https://mobbin.com/screens/9202c677-3a99-4806-863f-9ea91f60628d) [max24-14-tour-5-icon](https://mobbin.com/screens/25d13af5-bd6d-4aad-8232-604fd9505486) [max25-09-tour-1-invite](https://mobbin.com/screens/9af9b46d-4962-4f0e-ba8b-eff92302a111) [super-trial-started-4step](https://mobbin.com/screens/98836c8b-4166-4dc6-878e-ee8558048d90) [max-trial-started](https://mobbin.com/screens/1a40c1b8-449c-488c-9479-a47e2d4f9d78)

### 4.10 Step 10, coachmark on home (2024 builds)

Black 40% over everything. The target icon is cut out by a white 35 pt circle. White tooltip 333.5 x 55.6, radius 12, 10 pt arrow pointing at the icon, 19 bold #4B4B4B, one sentence, no button. [superA-2-home-coachmark](https://mobbin.com/screens/610153df-5419-4e39-974a-fe51913df272) [sub24-23-home-coachmark](https://mobbin.com/screens/09e5742f-30b2-4e46-b441-0b2b596c7cf8)

## 5. Upsells around the app

### 5.1 Status dropdown on home

Tap the hearts in the top bar. A white panel opens under it, y 111 to 453, with a 13 x 6 pt notch in the 2 pt hairline pointing at the icon. Black 50% below.

- Five hearts, one line of 19 bold with the wait in red.
- Three rows, 361 wide, 56 tall, 16 apart, label 15 bold uppercase, icon at x 38:
  1. Premium: gradient face #25C3AE > #2C8CFF > #C464FF, 52 + 4, lip is the same gradient about 15% darker (#20A4B2, #3078ED, #9362E9). White label, "free trial" at the right.
  2. Pay with gems: white, 2 pt border, 4 pt bottom, price at the right.
  3. Earn it by practising: same white row.
- When hearts are full, rows 2 and 3 turn into flat #E5E5E5 blocks, 54 tall, dropped 2 pt, label #AFAFAF. The premium row never goes grey.

[hearts24b-dropdown-4left](https://mobbin.com/screens/23401196-fce8-41a9-8358-ca1801674e55) [hearts24b-dropdown-full](https://mobbin.com/screens/deaddbd6-1ee4-48d0-a7a6-6b92a6cd868e) [hearts24-dropdown-3left](https://mobbin.com/screens/5ec530c3-a0f6-45d9-aa7b-ab354c3f2704)

### 5.2 Out of hearts, in a lesson

Sheet from y 304, black 40% behind, except the empty heart counter, which stays lit in a white 52 pt pill above the scrim. The cause stays on screen while you read the offer.

- Gem balance top right, title 23 bold.
- Two cards, 174.5 wide, 12 apart, aligned at the bottom (y 680). Premium card is 260 tall: 34 pt gradient band with the tag, 4 pt gradient ring, badge 26 pt in #1CB0F6. The other is 236 tall with a flat 2 pt border and grey contents because you cannot afford it.
- The number inside the premium heart rolls like a counter up to infinity. Caught mid roll at 88 and at 76 in two different sheets. Nothing else on the sheet shows any sign of moving.
- The label under the art is 15 bold, "free trial" under it in #E418DE.
- CTA standard blue, text button below. Here you have 475 gems and the refill costs 600, so premium is preselected.

[outofhearts-2-lesson-sheet](https://mobbin.com/screens/6522b28a-d171-4fc9-82d0-c64516465147)

### 5.3 Out of hearts, on home

Three cards, 117.7 wide, 12 apart, 8 pt margins. This one screen shows all three card states side by side:

| Card | Border | Bottom |
|---|---|---|
| Premium, idle, pressable | 2 pt #E5E5E5 with the gradient band inside | 4 pt, has a lip |
| Earn one by practising, selected | 4 pt ring #1CB0F6 and badge | no lip |
| Refill with gems, unaffordable | 2 pt #E5E5E5, contents grey | no lip |

The free option is preselected here and the CTA says so. [outofhearts-3-home-sheet](https://mobbin.com/screens/163037d7-1bc3-41eb-8909-aef55bccd135) Flow: https://mobbin.com/flows/971343d0-7807-40af-841e-4b36f224f109

### 5.4 Energy screen (2025, replaces hearts)

Full page. Energy bar 24 tall in #FF86CC with a 4 pt highlight and the count centred. Then four rows, 361 wide. The premium row is 86 tall with a 26 pt reversed gradient band and a lip. 22 under it come three rows, 62 tall and 18 apart, flat, all #AFAFAF, because energy is full. [energy-full-upsell](https://mobbin.com/screens/d6a2c6fe-f807-4485-b505-7778c7b59847)

### 5.5 Ad breaks

- After a free lesson: a house ad, full screen, round progress ring top left and sound top right. The white CTA is absent while the ring runs and present once the ring is gone.
- Next, one of two single-screen offers. Dark: headline, filled bubble with the reminder promise, mascot with bell, caption, "try for $0.00", "no thanks". Newest light: dark top two thirds, a phone frame with a large gradient "no ads" ring, clouds, a bell line in grey, blue CTA, "no thanks".
- These interrupting screens never show an X. The only exit is the text button.

[practiceheart-06-house-ad-loading](https://mobbin.com/screens/ff14af27-5a84-4375-a229-06f20b7e4ae7) [practiceheart-07-house-ad-continue](https://mobbin.com/screens/83015ad3-1709-4d66-a29c-7b40de4649af) [practiceheart-08-house-ad-end](https://mobbin.com/screens/9ec35334-0cf5-41ed-bb34-c4274b232f9f) [practiceheart-09-super-offer](https://mobbin.com/screens/377225db-6136-4f94-aba3-b175f33b59c7) [super-skip-ads-interstitial](https://mobbin.com/screens/97e9b0dc-f653-4422-96e8-53650ff9accd) [practiceheart-10-heart-earned](https://mobbin.com/screens/a4a6669e-3311-417e-9927-73840da704a2)

### 5.6 Shop banners

Banner is wider than the shop's own content: x 12 to 381 against 16 to 377, radius 12, no border, no lip. It is not pressable; its button is.

- Super: 369 x 167, Super gradient, tag 90 x 23, two lines of 18/22 regular, art bleeding off the right edge on a white trail, white button 337 x 48.
- Max: 369 x 193, black, same layout, teal gradient button with the sheen, navy label.
- For subscribers the banner stays and says thank you, and the button manages features. The slot never empties.

[shop24b-3-super-banner](https://mobbin.com/screens/1761398a-128b-4a86-937b-e8776bdffdd4) [shop24-2-max-banner](https://mobbin.com/screens/bcf3dc5e-d9db-4a17-ba2d-b4763a5d9ce2) [shop-max-subscriber-585](https://mobbin.com/screens/7d598de9-a3d4-412b-871b-7dcc86238489)

Shop rows under it: 361 x 110, 2 pt border, 4 pt bottom, radius 12, 12 apart. Art about 52 x 49, name 16 bold at x 102, action 16 bold on the right. The action word is the state: price, "claim", "start" in blue; "next" in orange; "locked" and "claimed" in #AFAFAF. Tab "popular" sits inside the border, 100 x 26, #1CB0F6. [shop-special-offers](https://mobbin.com/screens/f3cdc366-655c-4833-85e3-67e8fc26d0e2) [shop-offer-claimed](https://mobbin.com/screens/a9f8d384-c6e5-440c-8f5a-20c1804207d7) [shop24b-4](https://mobbin.com/screens/d480b7ea-b320-4cb5-8d09-4188d193dad0)

### 5.7 Subscription tab and dashboards

- The tab bar has a permanent premium tab. Free users see plans, subscribers see their benefits.
- Header scene 259 tall with a lighter version of the gradient, title 25 bold left at x 24, sub label 15 bold uppercase at white 65%.
- **Plan cards are flat.** 345 wide, 2 pt #E5E5E5, radius 12, 20 apart, no lip. Recommended card has a 30 pt gradient band. Title 19, one line of 15, bullets 15 at 31 pitch with an accent check, art 87 wide top right, then the only pressable thing: a white button 307 x 49 with coloured label.
- Free dashboard: hero with CTA, then benefit cards with "unlock". Subscriber dashboard: the same cards with "turn off". Same component, different verb.
- **Trial ending.** Hero grows to 409 tall, mascot melts with wet eyes, "ends in 4 days" with the number in pink, CTA "stay on Super" (41 + 4, x 16 to 377).
- Upsell from Super to Max: tinted card #F8F1FF > #F4EDFE, 2 pt border #E9CDFB > #DBC6FD, radius 14, 361 x 193, tag, two lines of 19 bold, purple sheen button.
- Benefit list: one container 363 wide, rows 94 tall with 2 pt dividers between them, icon 56 to 63, text 19 bold at x 121.

[super25-01-subtab-compare](https://mobbin.com/screens/5d6abd2b-aea1-4ed8-9382-453817685196) [subtab25-7-upgrade](https://mobbin.com/screens/0d649b13-815d-4d40-a054-be80711249c6) [subtab-max-cards](https://mobbin.com/screens/a31bee03-1770-4f41-86f2-06959309ba66) [subtab-max-family](https://mobbin.com/screens/fd3e8e2e-0b82-4e2f-8223-b410a3e325f9) [super-dashboard-trial-ending](https://mobbin.com/screens/a3e467db-f7e3-4d4e-9eea-11c639c2e32a) [super-dashboard-max-upsell](https://mobbin.com/screens/6b5c5910-f5d6-4582-9b75-742e71947d21) [superfeat-4-dashboard-free](https://mobbin.com/screens/524f2545-185a-4b5e-ae69-ac3b4fba6367) [dash24-features-on](https://mobbin.com/screens/cacc4ddb-89c3-4f71-a27f-7c817e3125ea) [subtab-faqs](https://mobbin.com/screens/a42c0760-b59e-448f-a180-7c83fea1fecc)

### 5.8 In onboarding

After the goal steps, still in the normal white question layout with the mascot and bubble: two cards, paid first with a "recommended" tab, free second. 361 x 96, 2 + 4 border, 15 apart. Tab is 120 x 28, #1CB0F6, hanging off the top-right corner by 8 to the right and 12 up. No price, no gradient, no dark screen. Selected card is an answer: #E2F4FF fill, #87D9FF edge, lip kept. Pick free and the mascot says you can upgrade any time. In the 2024 flow the gradient paywall comes later, after the account and find-friends steps. [f0/17](https://mobbin.com/screens/3a223593-d3c7-48fc-bb96-27d9f9e79fca) [f0/18](https://mobbin.com/screens/eade4735-8f46-4659-bc9e-2e93d306019e) [sub24-01-compare-nothanks](https://mobbin.com/screens/26548660-83c7-42e5-9ee0-65e47fd4dcc5)

### 5.9 Two-card and pack sheets (gems)

- Sheet radius 16, grabber 36 x 5 #AFAFAF at 6 pt, balance top right, title 23/33.
- Two-card sheet: one-off price (175 x 185, lip) next to premium (175 x 224, band, ring, badge). CTA text follows the pick. [legendary-sheet-two-cards](https://mobbin.com/screens/88d57305-08e6-4694-8fe0-5ef6073362f4)
- Pack sheet: three rows 363 x 86, 10 apart, idle 2 pt #D1C4E8 with no lip, selected 4 pt #9069CD and 1 pt bigger on every side, tab 82 x 20, badge #EFD6FF with a purple check. Old price struck through in #AFAFAF beside the new one. [timer-boost-sheet](https://mobbin.com/screens/ed94a1ed-6551-4479-ad21-565a5b0c7917) [timer-boost-sheet-single](https://mobbin.com/screens/6023a11b-1bd8-4cd3-9e5d-01793e54ee84)
- Success: full-bleed #1CB0F6, slow rays in white 10 to 15%, item with an 8 pt white sticker outline, name 37 bold. The button is absent in the first frame and arrives after. Back in the shop the count is up by one. [timer-boost-bought](https://mobbin.com/screens/a971f389-6765-4fee-83ff-90cbaf991ed9) [buytimer24-3](https://mobbin.com/screens/d91bf478-4673-4586-9e50-fb5895eed864) [buytimer24-4](https://mobbin.com/screens/7421ef54-8d66-4018-90ee-38e3caf226f2)

### 5.10 Locked premium features

- **In the lesson.** An extra button sits above the normal CTA in the answer banner, 365 x 52, 6 pt apart, 2 pt gradient border #32D5E7 > #2DDA9D, 4 pt bottom, radius 14, teal label. No lock icon and no price. It looks like the best button on the screen. [explain25-1-correct-banner](https://mobbin.com/screens/3e3414a9-6363-4ffa-a994-64747c616c8b) [explain24-1-incorrect-banner](https://mobbin.com/screens/4788d081-7de7-42f6-b381-65fb77618bb9)
- **Tap it without a plan** and you get a 12-word gate: tag, two-line headline naming the feature, one drawing, white CTA, text button. No price on the gate. [gate-explain-answer-25](https://mobbin.com/screens/370ca136-caf1-459e-a4bd-ec243ced50c0) [explain24-2-gate](https://mobbin.com/screens/27dda9dd-e3a9-47a5-86ae-2a25381fc5c2)
- **Gate inside a tab.** Same layout, but the tab bar stays, so you are never trapped. [gate-videocall-25](https://mobbin.com/screens/01bde736-a26f-42ac-b5e3-93f866bd7255) [gate-videocall-unlimited-24](https://mobbin.com/screens/9b387305-7015-4cb2-b173-90722097584a)
- **In a hub.** Rows look normal. The section header carries the tag on the right (68 x 24 Max, 85 x 22 Super). No padlocks on the rows. [practicehub24-5-tags](https://mobbin.com/screens/c5f3d5ca-e76f-4552-aa58-b262cd741a4f)
- **Padlocks are for things you earn**, not things you buy. [songs-locked-list](https://mobbin.com/screens/1e355853-bc73-4fe0-8b5b-96c7824216b4) [suit-locked-epic](https://mobbin.com/screens/164b4807-1059-4bdf-bf9c-65226708833f)

### 5.11 What a subscriber sees every day

- Lesson progress bar becomes a gradient, #F854FF > #3B52FC > #2BD283, same 16 pt bar and 5 pt highlight, and the heart becomes a 36 x 30 gradient heart with an infinity sign.
- Home counter becomes an infinity battery. Profile gets the tag in its header. The free path has none of it.

[profile-super-tag](https://mobbin.com/screens/b0fe0b3e-1619-46da-bc4e-8147f2da3b61) [lessonsuper-12](https://mobbin.com/screens/aa683b71-97b1-4a9e-8a40-269338e235ae) [lessonsuper-14](https://mobbin.com/screens/660541e3-7238-4c6b-8d42-b906ae48aac2) [home-energy-infinite-super](https://mobbin.com/screens/fac0e197-2364-48f1-bc26-be8ddf392179) [home-energy-popover-max](https://mobbin.com/screens/755e4280-a36a-4b17-899b-0e8f5a644074)

## 6. Manage, change, cancel

**Manage subscription.** Nav bar, title 19 bold, 2 pt hairline at y 107. Section labels 15 bold uppercase #9D9D9D at x 24. Notice box 345 x 80, #F7F7F7, no border, reminder promise with the bell mascot. Current plan is a flat card with the next billing date in #777777. Upgrades use the plan cards from 5.7. "Change plan" is a white button at the very bottom. [manage-subscription-super-trial](https://mobbin.com/screens/e937c8a3-ccda-4319-a684-5107b0689fe8) [cancel25-1-manage-bottom](https://mobbin.com/screens/39723f6b-997d-43c4-a0af-55fa1fddd6b6) [manage24-current-plan](https://mobbin.com/screens/1d299644-5388-444c-8599-a6880a81b6c3)

**Settings.** One row "manage subscription" with the plan name under it, and a white "restore subscription" button. [settings-manage-restore](https://mobbin.com/screens/9c5661df-eb02-48e3-b2d8-1e23fd5f2fc1) [settings24-manage](https://mobbin.com/screens/23b9b688-79f4-4f22-9707-a69d775beb72)

**Change plan.** Dark. Current plan first, at about 45% opacity, tab "current" in #195FB5, no border, not pressable. A 2 pt divider, then the alternatives. "Starts on <date>" under the title. CTA is "switch to..." and becomes "keep my..." when you pick what you have. "Cancel subscription" is the text button. [cancel25-2-change-plan](https://mobbin.com/screens/163dcfee-ccdf-4922-9c7c-e7d7b6825f55) [cancel24-1-change-plan](https://mobbin.com/screens/890864d8-6572-460c-a32b-1105d3c224de) [change24-one-month](https://mobbin.com/screens/f1e0d567-c23a-4028-9afc-800c3e2e636b)

**Cancel, step by step** (https://mobbin.com/flows/54fb8d30-8b9e-4f78-b767-bbd572cc4dd8):

1. Reason list: white container 363 wide, rows 80 tall, 2 pt dividers, 19 bold. Pick one, row turns #E5E5E5. CTA disabled until then. [cancel25-3-reason-unselected](https://mobbin.com/screens/2706762b-5491-4425-939a-46d91f98b3f5) [cancel25-4-reason-selected](https://mobbin.com/screens/f395f96c-bce1-4424-80ea-1923015c7ec9)
2. "Going so soon?": reminder promise repeated in green, mascot at the bell, white "keep", text "proceed to cancel". [cancel25-5-going-so-soon](https://mobbin.com/screens/5e9dae45-4474-4f5c-9db0-9bfe372b290e)
3. Sheet from y 392, radius 16: teary mascot 130 x 135, one sentence naming what you lose, blue "keep", red text "cancel". [cancel25-6-keep-super-sheet](https://mobbin.com/screens/656742c0-7f62-4a7f-a5a9-05e54747e036)
4. System subscription page. [cancel24-7-ios-cancel](https://mobbin.com/screens/093eee7f-fcdf-48bd-973b-2076667ad102) [cancel24-8-ios-canceled](https://mobbin.com/screens/eb1c5db7-c553-4a8f-89a2-ddd03d2b2e64)

**Promo code.** X, title 23 bold at y 137, one line of 19 regular, then a field 363 x 57 (y 214 to 271), radius 12, #F7F7F7, even 2 pt #E5E5E5 border, no lip, 19 regular text at 23 inset, clear button at the right once there is text. The CTA rides up with the keyboard and falls back to its normal slot as it starts loading. [promo-code-empty](https://mobbin.com/screens/eb3f0a03-6db8-41a1-b858-628fcb145229) [promo-code-typed](https://mobbin.com/screens/7d4b58d6-6cac-4054-8446-ac465cdc12c3) [promo-code-loading](https://mobbin.com/screens/d575c1f8-95e0-44ea-8c46-690dad19b1eb) Flow: https://mobbin.com/flows/b44f17c6-7d1f-4533-b2ec-1fb736d898ff

**Family.** Avatars in a row, empty seats as 40 pt dashed circles with a plus, "4 spots left". [invite25-1-subtab-empty](https://mobbin.com/screens/304cb6fd-98f7-4ab6-acac-3bfa9ac25134) [family-plan-manage-members](https://mobbin.com/screens/c7ad1e3d-b6cb-403d-a0f8-707799365e2d) [fam24-1-share-trial](https://mobbin.com/screens/1815d0a5-ee9b-42fc-8631-d8d53b2457ab)

**Gift.** Light hero, light compare, then a note field: 361 x 132, #F7F7F7, 2 pt #E5E5E5, radius 14, 15 pt text at 16 inset. One-time price stated above the CTA. [gift25-2-compare-light](https://mobbin.com/screens/63ef9f35-9648-4145-b793-3f9d9ab65be8) [gift-note-empty](https://mobbin.com/screens/ee26bf38-38e2-496b-a95f-edd32a48f236) [gift-note-filled](https://mobbin.com/screens/efc1b751-d8c1-4ad1-be27-1a13b1d46025)

## 7. Selling cosmetics (newest build, closest match for an app where money buys only looks)

**Pick your look** (402 pt phone). [look-2](https://mobbin.com/screens/57b48209-101e-430d-bd0a-230442b2238c) [look-3](https://mobbin.com/screens/c9204869-0655-4b78-a8ee-16b7f8966350) [avatar-iap-buy-now](https://mobbin.com/screens/9e7ec368-926a-4aca-b6a7-5a9f301b9135) [look-5](https://mobbin.com/screens/33dcb838-973d-4e28-bb7f-3ee8579c83d2) Flow: https://mobbin.com/flows/91e09a3b-771c-4de1-a4c6-0b15a7dcebae

- Top 48% (416 pt) is a flat stage, #E0B2FD, wearing whatever tile you tapped. You see it on before you pay, locked items included.
- X at the left, title 19 bold, small save button at the right.
- Two tabs, 50 tall, 15 bold uppercase, 4 pt blue underline across half the width.
- Tiles: 3 columns, 115.3 x 141, 12 apart, radius 16, 2 + 4 border, name 15 under it in #9D9D9D. Row pitch 187.
- A 27 pt footer strip inside the tile says how you get it. Nothing means you own it.

| Item | Tile footer | Big button on the stage | Save |
|---|---|---|---|
| Wearing | none, tile selected (#E0F5FF fill, #8AD8FF edge, blue name) | none | disabled |
| Owned | none | none, the character strikes a pose | white with lip, ready |
| Earned in play | padlock on #FBF8FB (rare tier #F2E9FA with a tag on the border) | grey, flat, padlock, "unlock with..." | disabled |
| For sale | price in blue on #ECF9FF (#C6ECFF when selected) | white with lip, "buy now $3.98", blue label | disabled |

One button slot, one position (face y 353 to 397), four meanings. The locked version sits 4 pt lower and flat.

**Collection page.** [suitevent-2](https://mobbin.com/screens/9f5376b7-6952-41dd-9de4-eebb79c72a6a) [suitevent-3-shop](https://mobbin.com/screens/aec95114-c3c8-4ce6-82c1-2bcf5577e0ce) Flow: https://mobbin.com/flows/7771f073-0f9d-4863-8070-35c613d55495
Two shelves of three: earn, then buy. Each has a grey label, a "0 / 3" count and one line of 19 bold. Earn comes first. Header #4849A3, days left in #FFB3B6 with a clock.

**Limited time, said twice and calmly.** Profile card 354 x 180, radius 15, #4849A3, 19/28 headline, "20 days", white button 322 x 48 with a label in the card's own colour. Home badge 58 x 59 under the unit header with "20 days" on a dark strip. No ticking seconds. [look-1-profile-promo](https://mobbin.com/screens/c85d1118-8d07-4346-ae1f-04a35a6405dc) [suitevent-1-home-badge](https://mobbin.com/screens/a13f2a69-17ab-48d1-b6bd-9b64b5cd426e)

**Getting one.** Rarity word, character full body, one line, then a share square (54 x 49) beside "wear now", with "save in profile" as text. After the tap: "wearing now", flat grey, 4 pt lower, and the character opens its mouth. [suit-8](https://mobbin.com/screens/2df438b2-5c11-49f3-af79-1e4de036b85d) [suit-wearing-now-disabled](https://mobbin.com/screens/53295092-90a0-4bba-8acb-6481757faaa5)

## 8. How much copy each screen has

Words, counted from the shots.

| Screen | Headline | Rest | Buttons | Total |
|---|---|---|---|---|
| Light hero, Super | 11 | 14, plus 6 below the fold | 5 | 36 |
| Light hero, Max | 9 | 22, plus 6 below the fold | 5 | 42 |
| Compare, Super | 8 | 12 | 4 | 24 |
| Compare, Max family | 9 | 16 | 4 | 29 |
| Reminder choice | 9 | 17 | 4 | 30 |
| Plan, two cards | 10 | 21 | 7 | 38, plus 48 legal |
| All plans | 3 | 33 | 4 | 40 |
| Welcome | 4 | 0 | 2 | 6 |
| Tour step | 6 to 10 | 0 | 1 or 2 | 7 to 12 |
| Trial started | 14 | 0 | 1 | 15 |
| Ad break offer, dark | 8 | 16 | 5 | 29 |
| Ad break offer, light (newest) | 10 | 7 | 5 | 22 |
| Feature gate | 7 | 0 | 5 | 12 |
| Out of hearts, lesson | 5 | 5 | 7 | 17 |
| Out of hearts, home | 7 | 13 | 6 | 26 |
| Shop banner | 7 | 0 | 2 | 9 |
| Trial ending header | 9 | 0 | 3 | 12 |
| Going so soon | 3 | 10 | 5 | 18 |
| Keep or cancel sheet | 8 | 0 | 4 | 12 |
| Limited collection card | 7 | 2 | 3 | 12 |

Patterns in the wording: benefits are 2 to 5 words; the bold part alone carries the meaning; buttons name the outcome in 2 to 4 words ("try for $0.00", "keep my 12 month plan"); price anchors on zero, not on the discount; some form of "easy to cancel" is on three of the four steps before the store.

## 9. State matrix

| Component | Idle, pressable | Selected | Disabled | Locked or unaffordable | Done |
|---|---|---|---|---|---|
| Full button | 44 + 4 lip | n/a | flat, dropped 4, grey label | same as disabled, padlock optional | flat, new word |
| Plan card on dark | 2 border, 4 bottom | 4 ring, badge, maybe 1.05 | 45% opacity, no border ("current") | n/a | n/a |
| Card in a sheet | 2 border, 4 bottom | 4 ring, badge, no lip | n/a | 2 flat, grey contents | n/a |
| Answer row (reminder, onboarding) | 2 border, 4 or 5 bottom | tinted fill and border, keeps the lip | n/a | n/a | n/a |
| Menu row (dropdown) | 2 border, 4 bottom, 56 tall | n/a | solid #E5E5E5, 54 tall | same | n/a |
| Shop row | 2 border, 4 bottom | n/a | n/a | keeps its lip, action word grey | "claimed" in grey |
| Cosmetic tile | 2 border, 4 bottom | tinted fill, keeps 4 bottom | n/a | padlock footer, keeps its lip | no footer |
| Survey row | flat | #E5E5E5 fill | n/a | n/a | n/a |

## 10. Recipes

Numbers from the shots, colours as variables so ours can drop in. Checked: rendered at 3x in Chrome and laid beside the 2025 plan screen. Background within 3 of 255 at ten points, button and ring edges within 0.3 pt.

```css
/* button: 48 footprint, press and loading share one position */
.btn        { height:44px; margin-bottom:4px; border-radius:12px; background:var(--face);
              box-shadow:0 4px 0 var(--lip); font:700 15px/1 var(--font); letter-spacing:.8px; text-transform:uppercase; }
.btn:active, .btn[aria-busy=true], .btn:disabled { transform:translateY(4px); box-shadow:none; }
.btn:disabled { background:var(--off); color:var(--off-ink); }

/* white button on a coloured surface: the lip is light, not grey */
.on-colour .btn { --face:#fff; --lip:rgb(255 255 255 / .5); }   /* .8 on near-black */

/* offer selected: ring grows 2 out on every side, siblings do not move */
.plan          { position:relative; border:2px solid var(--edge); border-bottom-width:4px; border-radius:12px; }
.plan.selected { border:4px solid transparent; margin:-2px; border-radius:14px;
                 background:var(--plan-fill) padding-box, var(--premium-ring) border-box; }
/* corner to corner, so the middle colour lands on the other two corners. 135deg is wrong on a wide card */
:root          { --premium-ring:linear-gradient(to bottom right, #2CE18A, #288CFF 50%, #FE54FD); }

/* badge overhangs the ring's outer edge by 8; offsets are measured inside the 4px border, hence -12 */
.plan.selected .badge { position:absolute; width:24px; height:24px; right:-12px; top:-12px; }
```

Footer grid: 16 side margin, 16 above the safe area, 48 slots, 8 gap. CTA alone takes the bottom slot. Add a text button and the CTA moves up one slot.

## 11. Take, and leave

Take: rule 1 and rule 2 everywhere; the off-corner radial background; white button with a light lip; the reacting mascot on the reminder step; dates instead of durations; the button that carries the wait; earn shelf before buy shelf; try it on before you pay.

Leave or improve:

- **Four chances to stay before you can leave.** Change plan, survey, "going so soon", then a teary sheet. One reason screen and one confirm does the job and is easier to defend.
- **Survey rows use the same #E5E5E5 for "selected" as for "disabled".** It is the one place the system breaks. Use the tinted selected row from the rest of the app.
- **No X on interrupting offers.** The text button is a fair exit, but only because it is always there from the first frame. Never delay it.
- **Paid option preselected when you are stuck.** On home they preselect the free option instead, which reads better.
- **A real timeline would beat theirs.** They have the date rows already. Adding the charge date and amount to the same rows would say more than any competitor's vertical diagram, in the same component.

## 12. What I could not confirm

- No win-back or percentage-off offer to lapsed subscribers. Four searches (limited-time discount, New Year discount, win back, discount or win back) returned none. Nearest relatives: struck-through prices in the 2024 plan sheet and gem packs, "save up to 76%" on Max family, the trial-ending dashboard, the "keep" sheet, and the 20-day collection.
- No vertical trial timeline.
- No failed-payment, declined or restore-result screens.
- No out-of-energy sheet. Searched twice; only the full state (25 / 25) of the 2025 energy screen is indexed, so the out-of-hearts sheets are from 2024.
- The pressed state, timings and easings cannot be read from stills. Order of frames is reliable, durations are not.
- The infinity counter roll is inferred from two frames caught mid roll.
- Whether the X fades in late. It is #AFAFAF on two dark frames and white on the others; both dark frames look like transitions.

## 13. Source index

Every shot named above. Screen links open on Mobbin; paths are local.

| Shot | Mobbin | Local file |
|---|---|---|
| avatar-iap-buy-now | https://mobbin.com/screens/9e7ec368-926a-4aca-b6a7-5a9f301b9135 | `(session scratch, not kept) mobbin/money/avatar-iap-buy-now.webp` |
| buytimer24-3 | https://mobbin.com/screens/d91bf478-4673-4586-9e50-fb5895eed864 | `(session scratch, not kept) mobbin/money/buytimer24-3.webp` |
| buytimer24-4 | https://mobbin.com/screens/7421ef54-8d66-4018-90ee-38e3caf226f2 | `(session scratch, not kept) mobbin/money/buytimer24-4.webp` |
| cancel24-1-change-plan | https://mobbin.com/screens/890864d8-6572-460c-a32b-1105d3c224de | `(session scratch, not kept) mobbin/money/cancel24-1-change-plan.webp` |
| cancel24-7-ios-cancel | https://mobbin.com/screens/093eee7f-fcdf-48bd-973b-2076667ad102 | `(session scratch, not kept) mobbin/money/cancel24-7-ios-cancel.webp` |
| cancel24-8-ios-canceled | https://mobbin.com/screens/eb1c5db7-c553-4a8f-89a2-ddd03d2b2e64 | `(session scratch, not kept) mobbin/money/cancel24-8-ios-canceled.webp` |
| cancel25-1-manage-bottom | https://mobbin.com/screens/39723f6b-997d-43c4-a0af-55fa1fddd6b6 | `(session scratch, not kept) mobbin/money/cancel25-1-manage-bottom.webp` |
| cancel25-2-change-plan | https://mobbin.com/screens/163dcfee-ccdf-4922-9c7c-e7d7b6825f55 | `(session scratch, not kept) mobbin/money/cancel25-2-change-plan.webp` |
| cancel25-3-reason-unselected | https://mobbin.com/screens/2706762b-5491-4425-939a-46d91f98b3f5 | `(session scratch, not kept) mobbin/money/cancel25-3-reason-unselected.webp` |
| cancel25-4-reason-selected | https://mobbin.com/screens/f395f96c-bce1-4424-80ea-1923015c7ec9 | `(session scratch, not kept) mobbin/money/cancel25-4-reason-selected.webp` |
| cancel25-5-going-so-soon | https://mobbin.com/screens/5e9dae45-4474-4f5c-9db0-9bfe372b290e | `(session scratch, not kept) mobbin/money/cancel25-5-going-so-soon.webp` |
| cancel25-6-keep-super-sheet | https://mobbin.com/screens/656742c0-7f62-4a7f-a5a9-05e54747e036 | `(session scratch, not kept) mobbin/money/cancel25-6-keep-super-sheet.webp` |
| change24-one-month | https://mobbin.com/screens/f1e0d567-c23a-4028-9afc-800c3e2e636b | `(session scratch, not kept) mobbin/money/change24-one-month.webp` |
| dash24-features-on | https://mobbin.com/screens/cacc4ddb-89c3-4f71-a27f-7c817e3125ea | `(session scratch, not kept) mobbin/money/dash24-features-on.webp` |
| energy-full-upsell | https://mobbin.com/screens/d6a2c6fe-f807-4485-b505-7778c7b59847 | `(session scratch, not kept) mobbin/money/energy-full-upsell.webp` |
| explain24-1-incorrect-banner | https://mobbin.com/screens/4788d081-7de7-42f6-b381-65fb77618bb9 | `(session scratch, not kept) mobbin/money/explain24-1-incorrect-banner.webp` |
| explain24-2-gate | https://mobbin.com/screens/27dda9dd-e3a9-47a5-86ae-2a25381fc5c2 | `(session scratch, not kept) mobbin/money/explain24-2-gate.webp` |
| explain25-1-correct-banner | https://mobbin.com/screens/3e3414a9-6363-4ffa-a994-64747c616c8b | `(session scratch, not kept) mobbin/money/explain25-1-correct-banner.webp` |
| f0/17 | https://mobbin.com/screens/3a223593-d3c7-48fc-bb96-27d9f9e79fca | `(session scratch, not kept) mobbin/f0-onboarding/17.webp` |
| f0/18 | https://mobbin.com/screens/eade4735-8f46-4659-bc9e-2e93d306019e | `(session scratch, not kept) mobbin/f0-onboarding/18.webp` |
| f8/02 | https://mobbin.com/screens/0c6be8c6-667b-46be-96c7-9825be25c09f | `(session scratch, not kept) mobbin/f8-super/02.webp` |
| f8/03 | https://mobbin.com/screens/a79bc5a0-78f6-4e3d-b677-e6eea78af004 | `(session scratch, not kept) mobbin/f8-super/03.webp` |
| f8/06 | https://mobbin.com/screens/b06cefde-2267-4464-8d06-4374c45511c2 | `(session scratch, not kept) mobbin/f8-super/06.webp` |
| f8/07 | https://mobbin.com/screens/2d170711-2ae9-490b-82e5-d7a2a16517d8 | `(session scratch, not kept) mobbin/f8-super/07.webp` |
| f8/08 | https://mobbin.com/screens/bab4f308-a932-4e4f-88c8-7b18ba97521b | `(session scratch, not kept) mobbin/f8-super/08.webp` |
| f8/09 | https://mobbin.com/screens/522aa463-1bd5-4087-9949-1995c12b748f | `(session scratch, not kept) mobbin/f8-super/09.webp` |
| f8/10 | https://mobbin.com/screens/4196f75c-2012-4242-b501-faa4d775bd4e | `(session scratch, not kept) mobbin/f8-super/10.webp` |
| f8/11 | https://mobbin.com/screens/076f35aa-37d7-4a49-8a65-1c599755c526 | `(session scratch, not kept) mobbin/f8-super/11.webp` |
| f8/16 | https://mobbin.com/screens/9202c677-3a99-4806-863f-9ea91f60628d | `(session scratch, not kept) mobbin/f8-super/16.webp` |
| fam24-1-share-trial | https://mobbin.com/screens/1815d0a5-ee9b-42fc-8631-d8d53b2457ab | `(session scratch, not kept) mobbin/money/fam24-1-share-trial.webp` |
| fam24-2-switch | https://mobbin.com/screens/7164b844-7652-4412-8136-15f240ffb7ee | `(session scratch, not kept) mobbin/money/fam24-2-switch.webp` |
| family-plan-manage-members | https://mobbin.com/screens/c7ad1e3d-b6cb-403d-a0f8-707799365e2d | `(session scratch, not kept) mobbin/money/family-plan-manage-members.webp` |
| family25-2-switch | https://mobbin.com/screens/0bedb164-b0a5-4d16-857d-6668670b0995 | `(session scratch, not kept) mobbin/money/family25-2-switch.webp` |
| famup24-5-choose-sheet | https://mobbin.com/screens/ae539e39-c2c0-4c5f-830a-919755844b01 | `(session scratch, not kept) mobbin/money/famup24-5-choose-sheet.webp` |
| gate-explain-answer-25 | https://mobbin.com/screens/370ca136-caf1-459e-a4bd-ec243ced50c0 | `(session scratch, not kept) mobbin/money/gate-explain-answer-25.webp` |
| gate-videocall-25 | https://mobbin.com/screens/01bde736-a26f-42ac-b5e3-93f866bd7255 | `(session scratch, not kept) mobbin/money/gate-videocall-25.webp` |
| gate-videocall-unlimited-24 | https://mobbin.com/screens/9b387305-7015-4cb2-b173-90722097584a | `(session scratch, not kept) mobbin/money/gate-videocall-unlimited-24.webp` |
| gift-note-empty | https://mobbin.com/screens/ee26bf38-38e2-496b-a95f-edd32a48f236 | `(session scratch, not kept) mobbin/money/gift-note-empty.webp` |
| gift-note-filled | https://mobbin.com/screens/efc1b751-d8c1-4ad1-be27-1a13b1d46025 | `(session scratch, not kept) mobbin/money/gift-note-filled.webp` |
| gift25-2-compare-light | https://mobbin.com/screens/63ef9f35-9648-4145-b793-3f9d9ab65be8 | `(session scratch, not kept) mobbin/money/gift25-2-compare-light.webp` |
| hearts24-dropdown-3left | https://mobbin.com/screens/5ec530c3-a0f6-45d9-aa7b-ab354c3f2704 | `(session scratch, not kept) mobbin/money/hearts24-dropdown-3left.webp` |
| hearts24b-dropdown-4left | https://mobbin.com/screens/23401196-fce8-41a9-8358-ca1801674e55 | `(session scratch, not kept) mobbin/money/hearts24b-dropdown-4left.webp` |
| hearts24b-dropdown-full | https://mobbin.com/screens/deaddbd6-1ee4-48d0-a7a6-6b92a6cd868e | `(session scratch, not kept) mobbin/money/hearts24b-dropdown-full.webp` |
| home-energy-infinite-super | https://mobbin.com/screens/fac0e197-2364-48f1-bc26-be8ddf392179 | `(session scratch, not kept) mobbin/money/home-energy-infinite-super.webp` |
| home-energy-popover-max | https://mobbin.com/screens/755e4280-a36a-4b17-899b-0e8f5a644074 | `(session scratch, not kept) mobbin/money/home-energy-popover-max.webp` |
| invite25-1-subtab-empty | https://mobbin.com/screens/304cb6fd-98f7-4ab6-acac-3bfa9ac25134 | `(session scratch, not kept) mobbin/money/invite25-1-subtab-empty.webp` |
| legendary-sheet-two-cards | https://mobbin.com/screens/88d57305-08e6-4694-8fe0-5ef6073362f4 | `(session scratch, not kept) mobbin/money/legendary-sheet-two-cards.webp` |
| lessonsuper-12 | https://mobbin.com/screens/aa683b71-97b1-4a9e-8a40-269338e235ae | `(session scratch, not kept) mobbin/money/lessonsuper-12.webp` |
| lessonsuper-14 | https://mobbin.com/screens/660541e3-7238-4c6b-8d42-b906ae48aac2 | `(session scratch, not kept) mobbin/money/lessonsuper-14.webp` |
| look-1-profile-promo | https://mobbin.com/screens/c85d1118-8d07-4346-ae1f-04a35a6405dc | `(session scratch, not kept) mobbin/money/look-1-profile-promo.webp` |
| look-2 | https://mobbin.com/screens/57b48209-101e-430d-bd0a-230442b2238c | `(session scratch, not kept) mobbin/money/look-2.webp` |
| look-3 | https://mobbin.com/screens/c9204869-0655-4b78-a8ee-16b7f8966350 | `(session scratch, not kept) mobbin/money/look-3.webp` |
| look-5 | https://mobbin.com/screens/33dcb838-973d-4e28-bb7f-3ee8579c83d2 | `(session scratch, not kept) mobbin/money/look-5.webp` |
| manage-subscription-super-trial | https://mobbin.com/screens/e937c8a3-ccda-4319-a684-5107b0689fe8 | `(session scratch, not kept) mobbin/money/manage-subscription-super-trial.webp` |
| manage24-current-plan | https://mobbin.com/screens/1d299644-5388-444c-8599-a6880a81b6c3 | `(session scratch, not kept) mobbin/money/manage24-current-plan.webp` |
| max-benefits-scrolled-25 | https://mobbin.com/screens/4340cb2e-c140-4b89-a7b3-2ff3cf0957d0 | `(session scratch, not kept) mobbin/money/max-benefits-scrolled-25.webp` |
| max-family-compare | https://mobbin.com/screens/d383e614-83f8-430e-907d-5e91461aa7c9 | `(session scratch, not kept) mobbin/money/max-family-compare.webp` |
| max-family-plan-picker | https://mobbin.com/screens/9bbb4867-3bc1-4b86-981c-c51c038a3903 | `(session scratch, not kept) mobbin/money/max-family-plan-picker.webp` |
| max-trial-reminder-selected | https://mobbin.com/screens/66959fc7-7c36-4713-a034-531e04c1e510 | `(session scratch, not kept) mobbin/money/max-trial-reminder-selected.webp` |
| max-trial-reminder-unselected | https://mobbin.com/screens/03c0d236-bd56-42b0-8ce1-95a1f6bc478e | `(session scratch, not kept) mobbin/money/max-trial-reminder-unselected.webp` |
| max-trial-started | https://mobbin.com/screens/1a40c1b8-449c-488c-9479-a47e2d4f9d78 | `(session scratch, not kept) mobbin/money/max-trial-started.webp` |
| max24-02-hero | https://mobbin.com/screens/d07c304c-0f13-4a0b-a7b2-98a853c6bc5c | `(session scratch, not kept) mobbin/money/max24-02-hero.webp` |
| max24-04-compare | https://mobbin.com/screens/f318c578-7c40-4991-b1c0-f3fe2e82b66d | `(session scratch, not kept) mobbin/money/max24-04-compare.webp` |
| max24-06-plan-family | https://mobbin.com/screens/ac6f6af9-c6c9-455e-817e-a3a4b18d36f7 | `(session scratch, not kept) mobbin/money/max24-06-plan-family.webp` |
| max24-07-plan-individual | https://mobbin.com/screens/3c9b5f17-3fd5-4bdb-bd16-d8ef32d98f88 | `(session scratch, not kept) mobbin/money/max24-07-plan-individual.webp` |
| max24-10-all-set-alert | https://mobbin.com/screens/35862b14-5252-4a24-8a89-569b44c1553a | `(session scratch, not kept) mobbin/money/max24-10-all-set-alert.webp` |
| max24-14-tour-5-icon | https://mobbin.com/screens/25d13af5-bd6d-4aad-8232-604fd9505486 | `(session scratch, not kept) mobbin/money/max24-14-tour-5-icon.webp` |
| max25-02-hero | https://mobbin.com/screens/70cd7aa3-f59d-43cb-a5df-4af76b6f4188 | `(session scratch, not kept) mobbin/money/max25-02-hero.webp` |
| max25-08-welcome | https://mobbin.com/screens/801eb784-3aea-44d7-b418-051bae1c63a7 | `(session scratch, not kept) mobbin/money/max25-08-welcome.webp` |
| max25-09-tour-1-invite | https://mobbin.com/screens/9af9b46d-4962-4f0e-ba8b-eff92302a111 | `(session scratch, not kept) mobbin/money/max25-09-tour-1-invite.webp` |
| outofhearts-2-lesson-sheet | https://mobbin.com/screens/6522b28a-d171-4fc9-82d0-c64516465147 | `(session scratch, not kept) mobbin/money/outofhearts-2-lesson-sheet.webp` |
| outofhearts-3-home-sheet | https://mobbin.com/screens/163037d7-1bc3-41eb-8909-aef55bccd135 | `(session scratch, not kept) mobbin/money/outofhearts-3-home-sheet.webp` |
| practiceheart-06-house-ad-loading | https://mobbin.com/screens/ff14af27-5a84-4375-a229-06f20b7e4ae7 | `(session scratch, not kept) mobbin/money/practiceheart-06-house-ad-loading.webp` |
| practiceheart-07-house-ad-continue | https://mobbin.com/screens/83015ad3-1709-4d66-a29c-7b40de4649af | `(session scratch, not kept) mobbin/money/practiceheart-07-house-ad-continue.webp` |
| practiceheart-08-house-ad-end | https://mobbin.com/screens/9ec35334-0cf5-41ed-bb34-c4274b232f9f | `(session scratch, not kept) mobbin/money/practiceheart-08-house-ad-end.webp` |
| practiceheart-09-super-offer | https://mobbin.com/screens/377225db-6136-4f94-aba3-b175f33b59c7 | `(session scratch, not kept) mobbin/money/practiceheart-09-super-offer.webp` |
| practiceheart-10-heart-earned | https://mobbin.com/screens/a4a6669e-3311-417e-9927-73840da704a2 | `(session scratch, not kept) mobbin/money/practiceheart-10-heart-earned.webp` |
| practicehub24-5-tags | https://mobbin.com/screens/c5f3d5ca-e76f-4552-aa58-b262cd741a4f | `(session scratch, not kept) mobbin/money/practicehub24-5-tags.webp` |
| profile-super-tag | https://mobbin.com/screens/b0fe0b3e-1619-46da-bc4e-8147f2da3b61 | `(session scratch, not kept) mobbin/money/profile-super-tag.webp` |
| promo-code-empty | https://mobbin.com/screens/eb3f0a03-6db8-41a1-b858-628fcb145229 | `(session scratch, not kept) mobbin/money/promo-code-empty.webp` |
| promo-code-loading | https://mobbin.com/screens/d575c1f8-95e0-44ea-8c46-690dad19b1eb | `(session scratch, not kept) mobbin/money/promo-code-loading.webp` |
| promo-code-typed | https://mobbin.com/screens/7d4b58d6-6cac-4054-8446-ac465cdc12c3 | `(session scratch, not kept) mobbin/money/promo-code-typed.webp` |
| settings-manage-restore | https://mobbin.com/screens/9c5661df-eb02-48e3-b2d8-1e23fd5f2fc1 | `(session scratch, not kept) mobbin/money/settings-manage-restore.webp` |
| settings24-manage | https://mobbin.com/screens/23b9b688-79f4-4f22-9707-a69d775beb72 | `(session scratch, not kept) mobbin/money/settings24-manage.webp` |
| shop-max-subscriber-585 | https://mobbin.com/screens/7d598de9-a3d4-412b-871b-7dcc86238489 | `(session scratch, not kept) mobbin/money/shop-max-subscriber-585.webp` |
| shop-offer-claimed | https://mobbin.com/screens/a9f8d384-c6e5-440c-8f5a-20c1804207d7 | `(session scratch, not kept) mobbin/money/shop-offer-claimed.webp` |
| shop-special-offers | https://mobbin.com/screens/f3cdc366-655c-4833-85e3-67e8fc26d0e2 | `(session scratch, not kept) mobbin/money/shop-special-offers.webp` |
| shop24-2-max-banner | https://mobbin.com/screens/bcf3dc5e-d9db-4a17-ba2d-b4763a5d9ce2 | `(session scratch, not kept) mobbin/money/shop24-2-max-banner.webp` |
| shop24b-3-super-banner | https://mobbin.com/screens/1761398a-128b-4a86-937b-e8776bdffdd4 | `(session scratch, not kept) mobbin/money/shop24b-3-super-banner.webp` |
| shop24b-4 | https://mobbin.com/screens/d480b7ea-b320-4cb5-8d09-4188d193dad0 | `(session scratch, not kept) mobbin/money/shop24b-4.webp` |
| songs-locked-list | https://mobbin.com/screens/1e355853-bc73-4fe0-8b5b-96c7824216b4 | `(session scratch, not kept) mobbin/money/songs-locked-list.webp` |
| sub24-01-compare-nothanks | https://mobbin.com/screens/26548660-83c7-42e5-9ee0-65e47fd4dcc5 | `(session scratch, not kept) mobbin/money/sub24-01-compare-nothanks.webp` |
| sub24-11-welcome-burst-1 | https://mobbin.com/screens/53410495-204c-454f-9e3f-2c21d9325b02 | `(session scratch, not kept) mobbin/money/sub24-11-welcome-burst-1.webp` |
| sub24-12-welcome-burst-2 | https://mobbin.com/screens/286267ee-cbba-4fc1-a7db-1f5ed91057e6 | `(session scratch, not kept) mobbin/money/sub24-12-welcome-burst-2.webp` |
| sub24-13-welcome-static | https://mobbin.com/screens/95f40183-a5d5-4dd5-afe8-1c4f4454700a | `(session scratch, not kept) mobbin/money/sub24-13-welcome-static.webp` |
| sub24-15-welcome-exit | https://mobbin.com/screens/121f3a5e-74ca-42d0-addb-ed8f099cf55d | `(session scratch, not kept) mobbin/money/sub24-15-welcome-exit.webp` |
| sub24-18-tour-4 | https://mobbin.com/screens/0a0bd8b9-e7e9-44e1-8957-66cfd5b55e7d | `(session scratch, not kept) mobbin/money/sub24-18-tour-4.webp` |
| sub24-23-home-coachmark | https://mobbin.com/screens/09e5742f-30b2-4e46-b441-0b2b596c7cf8 | `(session scratch, not kept) mobbin/money/sub24-23-home-coachmark.webp` |
| subtab-faqs | https://mobbin.com/screens/a42c0760-b59e-448f-a180-7c83fea1fecc | `(session scratch, not kept) mobbin/money/subtab-faqs.webp` |
| subtab-max-cards | https://mobbin.com/screens/a31bee03-1770-4f41-86f2-06959309ba66 | `(session scratch, not kept) mobbin/money/subtab-max-cards.webp` |
| subtab-max-family | https://mobbin.com/screens/fd3e8e2e-0b82-4e2f-8223-b410a3e325f9 | `(session scratch, not kept) mobbin/money/subtab-max-family.webp` |
| subtab-nudged-done | https://mobbin.com/screens/2311ebbc-61ce-4650-8df1-e4404bfa5f4e | `(session scratch, not kept) mobbin/money/subtab-nudged-done.webp` |
| subtab25-7-upgrade | https://mobbin.com/screens/0d649b13-815d-4d40-a054-be80711249c6 | `(session scratch, not kept) mobbin/money/subtab25-7-upgrade.webp` |
| suit-8 | https://mobbin.com/screens/2df438b2-5c11-49f3-af79-1e4de036b85d | `(session scratch, not kept) mobbin/money/suit-8.webp` |
| suit-locked-epic | https://mobbin.com/screens/164b4807-1059-4bdf-bf9c-65226708833f | `(session scratch, not kept) mobbin/money/suit-locked-epic.webp` |
| suit-wearing-now-disabled | https://mobbin.com/screens/53295092-90a0-4bba-8acb-6481757faaa5 | `(session scratch, not kept) mobbin/money/suit-wearing-now-disabled.webp` |
| suitevent-1-home-badge | https://mobbin.com/screens/a13f2a69-17ab-48d1-b6bd-9b64b5cd426e | `(session scratch, not kept) mobbin/money/suitevent-1-home-badge.webp` |
| suitevent-2 | https://mobbin.com/screens/9f5376b7-6952-41dd-9de4-eebb79c72a6a | `(session scratch, not kept) mobbin/money/suitevent-2.webp` |
| suitevent-3-shop | https://mobbin.com/screens/aec95114-c3c8-4ce6-82c1-2bcf5577e0ce | `(session scratch, not kept) mobbin/money/suitevent-3-shop.webp` |
| super-benefits-scrolled | https://mobbin.com/screens/bb7d6e68-6ec5-4bbf-abbc-b59e1389c10b | `(session scratch, not kept) mobbin/money/super-benefits-scrolled.webp` |
| super-dashboard-max-upsell | https://mobbin.com/screens/6b5c5910-f5d6-4582-9b75-742e71947d21 | `(session scratch, not kept) mobbin/money/super-dashboard-max-upsell.webp` |
| super-dashboard-trial-ending | https://mobbin.com/screens/a3e467db-f7e3-4d4e-9eea-11c639c2e32a | `(session scratch, not kept) mobbin/money/super-dashboard-trial-ending.webp` |
| super-skip-ads-interstitial | https://mobbin.com/screens/97e9b0dc-f653-4422-96e8-53650ff9accd | `(session scratch, not kept) mobbin/money/super-skip-ads-interstitial.webp` |
| super-trial-started-4step | https://mobbin.com/screens/98836c8b-4166-4dc6-878e-ee8558048d90 | `(session scratch, not kept) mobbin/money/super-trial-started-4step.webp` |
| super25-01-subtab-compare | https://mobbin.com/screens/5d6abd2b-aea1-4ed8-9382-453817685196 | `(session scratch, not kept) mobbin/money/super25-01-subtab-compare.webp` |
| super25-02-hero | https://mobbin.com/screens/45ed6fb7-15f7-445f-9e8f-e1b3c4b8458d | `(session scratch, not kept) mobbin/money/super25-02-hero.webp` |
| super25-07-plan | https://mobbin.com/screens/222c1c4e-37cd-4aba-bfb2-4721973fac71 | `(session scratch, not kept) mobbin/money/super25-07-plan.webp` |
| super25-08-plan-loading | https://mobbin.com/screens/57eb525a-65ed-4fed-bfa2-7cf01edef3c2 | `(session scratch, not kept) mobbin/money/super25-08-plan-loading.webp` |
| super25-09-welcome-burst | https://mobbin.com/screens/ac4b5ce2-7cd6-4526-a872-7e7d2cd22946 | `(session scratch, not kept) mobbin/money/super25-09-welcome-burst.webp` |
| super25-10-welcome-logo | https://mobbin.com/screens/4389ead4-44d9-41c5-bb57-064150901a29 | `(session scratch, not kept) mobbin/money/super25-10-welcome-logo.webp` |
| super25-11-tour-1-noads | https://mobbin.com/screens/1eb13323-c9b1-43e9-ba37-0ae0860d007f | `(session scratch, not kept) mobbin/money/super25-11-tour-1-noads.webp` |
| super25-12-tour-2-practice | https://mobbin.com/screens/f14eec44-1e4b-4916-a22a-e030689a827a | `(session scratch, not kept) mobbin/money/super25-12-tour-2-practice.webp` |
| super25-choose-plan-individual | https://mobbin.com/screens/398a23f4-2df5-40a6-bcba-54aa59dc6cd1 | `(session scratch, not kept) mobbin/money/super25-choose-plan-individual.webp` |
| super25-choose-plan-monthly | https://mobbin.com/screens/413876ac-478b-4788-a6e6-d6950029cf14 | `(session scratch, not kept) mobbin/money/super25-choose-plan-monthly.webp` |
| super25-compare | https://mobbin.com/screens/61cfcfcd-0502-429d-a32b-5e3f6be2afbd | `(session scratch, not kept) mobbin/money/super25-compare.webp` |
| super25-get-started-plan | https://mobbin.com/screens/53e21140-a6d1-43c8-a3d4-1908646142e2 | `(session scratch, not kept) mobbin/money/super25-get-started-plan.webp` |
| superA-2-home-coachmark | https://mobbin.com/screens/610153df-5419-4e39-974a-fe51913df272 | `(session scratch, not kept) mobbin/money/superA-2-home-coachmark.webp` |
| superA-3-hero | https://mobbin.com/screens/484fd529-2974-4f8b-80f8-9601ecab6e42 | `(session scratch, not kept) mobbin/money/superA-3-hero.webp` |
| superfeat-4-dashboard-free | https://mobbin.com/screens/524f2545-185a-4b5e-ae69-ac3b4fba6367 | `(session scratch, not kept) mobbin/money/superfeat-4-dashboard-free.webp` |
| timer-boost-bought | https://mobbin.com/screens/a971f389-6765-4fee-83ff-90cbaf991ed9 | `(session scratch, not kept) mobbin/money/timer-boost-bought.webp` |
| timer-boost-sheet | https://mobbin.com/screens/ed94a1ed-6551-4479-ad21-565a5b0c7917 | `(session scratch, not kept) mobbin/money/timer-boost-sheet.webp` |
| timer-boost-sheet-single | https://mobbin.com/screens/6023a11b-1bd8-4cd3-9e5d-01793e54ee84 | `(session scratch, not kept) mobbin/money/timer-boost-sheet-single.webp` |
| trial-reminder-selected-3days | https://mobbin.com/screens/97ef7575-6542-4c87-af8a-91237d9d1bb8 | `(session scratch, not kept) mobbin/money/trial-reminder-selected-3days.webp` |
| trial-reminder-unselected | https://mobbin.com/screens/dffccfd7-c78a-4964-b31a-49d052b1e176 | `(session scratch, not kept) mobbin/money/trial-reminder-unselected.webp` |
