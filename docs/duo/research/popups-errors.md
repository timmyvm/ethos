# Popups, errors and every other interruption

Study of the Duolingo iOS app, for building the same quality of system in a speaking-practice app with its own mascot, colours, art and words. Copy the geometry, layout, pacing and behaviour below. Do not copy drawings, characters, logo or sentences.

## 0. How to read this

- Sizes are in pt, measured from full-size files (3.0 px = 1 pt). On a phone, 1 pt = 1 CSS px.
- Screen sizes in the shots: 393 x 852 for almost all, 402 x 874 for the newest ten.
- Precision is about 0.3 pt on edges and 1 pt on radii. Type sizes come from capital-letter height divided by 0.712, so read them as plus or minus 1 pt.
- Colours are from flat areas. Shots 1180 px wide are video frames with a faint tint (white reads #FFFDFE); where possible I used the 1179 px stills.
- Four versions of the app appear: July 2024, December 2024, December 2025, and a newer one (402 pt wide, "May" content, a slightly changed typeface). The geometry barely moved between them. Where they disagree I say so and pick the newer.
- **Seen** means it is in a screenshot. **Inferred** means I worked it out from two or more shots. **Our proposal** means Duolingo was not seen doing it.
- Files: `(session scratch, not kept) mobbin/popups-errors/NAME.webp`. Every NAME below links to its Mobbin page. Six shots come from sibling research folders; the index in section 21 has every path.

## 1. The grammar in one page

1. **One question, one picture, two answers.** Nearly every interruption is: picture, bold line, optional grey line, one physical button, one quiet text button.
2. **The main button barely ever moves.** On an 852 pt screen its top edge is at y 698 when there is a second option and y 754 when there is not, on sheets, full screens and answer footers alike. Counted by script across 901 different 393 pt screenshots (every research folder, at the time of counting), 399 have a full-width main button and 319 of those (80%) sit in one of these two places. The thumb never hunts.
3. **Only things you press have a lip.** Sheets, dialogs, popovers, panels, bubbles and info cards are flat with no shadow. Buttons and pressable cards have a 4 pt lip. The one exception is the toast, which borrows the lip without being pressable.
4. **Pressable means raised, unavailable means already pressed in.** A disabled button loses its 4 pt lip and its face sits 4 pt lower. Its bottom edge does not move: in the same count, 56 flat buttons and 263 raised ones share the same two bottom lines.
5. **Keep the cause lit.** When the screen dims, whatever triggered the interruption stays bright: the heart counter, the tapped word, the stat you opened, the tab you pressed.
6. **Colour carries the verdict.** Red = wrong or destructive, green = right, amber = a neutral notice, blue = the way forward, grey = not yet.
7. **The safe choice gets the big button when the app is asking you to stay. The dangerous choice gets it (in red) only when you asked for it.**
8. **Success is quiet.** Most finished actions are shown by the button itself changing (Invite becomes Invited). A toast is used only when there is no button left to change.
9. **Waiting is a scene.** Long waits show the mascot doing something plus a line to read. Short waits happen inside the button. No skeletons, no bare spinner.
10. **Locked is never a dead end.** It is drained to grey, says exactly what unlocks it, and often still offers a way in.

## 2. Shared tokens

### Geometry

| Token | Value | Where measured |
|---|---|---|
| Side margin | 16 | all sheets and full screens |
| Main button | 48 tall in total: 44 face + 4 lip; 361 wide (screen minus 32) | [full-fail-didnt-unlock-unit](https://mobbin.com/screens/0ee296cd-79ad-4c5c-b188-667df8c0b605), [sheet-end-friend-streak](https://mobbin.com/screens/b38c5435-a95f-4f29-880d-ae63a459c258) |
| Main button radius | 10.0 to 11.4 by circle fit across nine buttons; use 11 | same |
| Text button | same 48 footprint, no fill, no lip; label sits in the 44 pt face area | [sheet-delete-account](https://mobbin.com/screens/b77a60d5-091e-4233-93e7-2000b689ab55) |
| Gap between the two buttons | 8 | same |
| Disabled or loading-flat button | 44 tall, no lip, top edge 4 pt lower, same bottom edge | [sheet-resend-countdown](https://mobbin.com/screens/37bfd824-ee33-4347-97b1-f519939b52ee), [sheet-share-feedback](https://mobbin.com/screens/f6732d72-7715-44a5-9a4b-630f4acfff42) |
| Small button | 31 tall, border 2, lip about 3 to 4 | [streakB-9](https://mobbin.com/screens/aac2fb6e-139c-4826-8ac7-c9a802821cd3), [row-invite-state](https://mobbin.com/screens/e6729e71-e323-45c5-9de0-038b150818f3) |
| Hairline / border | 2 | everywhere |
| Sheet top corners | 16 | [sheet-voice-consent](https://mobbin.com/screens/98e37fa6-093e-4a36-bc59-d1d562be3003) (circle fit 16.0) |
| Sheet handle | 36 x 5, 6 below the top edge, #AFAFAF | all handled sheets |
| Popover | radius 16, 341 wide (26 each side), pointer 16 x 8 | [popover-review-legendary](https://mobbin.com/screens/fac0e197-2364-48f1-bc26-be8ddf392179) |
| Tooltip | 44 tall outside, radius 10, border 2, pointer 20 x 9 | [path-start-tooltip-2024](https://mobbin.com/screens/04c95b5c-ff05-4d9b-80c8-2b663c85ebd5) |
| Coach mark bubble | radius 10, no border, pointer 16 x 11 | [coachmark-tap-word](https://mobbin.com/screens/3d1e792b-518f-4038-bc2c-30e1a9017893) |
| Speech bubble | radius 12, border 2, padding about 16 | [interstitial-one-more-mistake](https://mobbin.com/screens/3c700cfa-f55b-4011-8b03-119f925788d5) |
| Info or list card | radius 13 to 14, border 2, no lip | [empty-following-inline](https://mobbin.com/screens/84003d1d-7eb4-4a73-aa8d-9bacbeb98af7), [sheet-share-feedback](https://mobbin.com/screens/f6732d72-7715-44a5-9a4b-630f4acfff42) |
| Toast | radius 17, border 2, lip 4, inset 9 to 14 each side | [toast-issue-reported](https://mobbin.com/screens/a1d54661-39f7-4ae3-a1d5-ec01bf9f5ccb), [toast-image-saved](https://mobbin.com/screens/38c349b9-f5b0-4484-9745-c4ef35fa4d2c) |
| Bottom safe area | 34 (home bar) + 16 under the last control | all |

### Type

| Role | Size / line | Weight | Colour |
|---|---|---|---|
| Sheet or state title | 23 / 32 in sheets; 23 / 28 on 2025 full screens; 23 / 32 on the newest full screens | bold | #4B4B4B |
| Body | 19 / 28 | regular, key words bold | #777777 |
| Popover title | 19 | bold | white, or #AFAFAF when locked |
| Popover sub-line, tooltip, coach mark | 15 to 16 / 23 | regular, first words bold in coach marks | white / #4B4B4B |
| Button label | 15 to 16, capitals, letter-spaced | bold | white on colour |
| Loading label | 19, capitals, widely letter-spaced | bold | #AFAFAF |
| Toast | 17 | bold | #4B4B4B |
| Inline error | 15 to 16 | regular | red |

### Colour (role first; use our own hues)

| Role | Face | Lip |
|---|---|---|
| Forward (sheets, account, shop) | #1CB0F7 | #1899D6 |
| Forward (lessons, onboarding) | #58CC02 (reads #59CC01) | #58A700 |
| Destructive in a sheet | #FF4B4B | #C93A37 |
| "Got it" in the wrong-answer footer | #FF4B4B | #EA2B2B (brighter than the sheet's) |
| Neutral notice | #FFC800 | #E8A600 |
| Purchase, purple | #9069CD | #6F4FA0 |
| Subscription, indigo | #3C4DFF | #4023EA |
| Disabled | #E5E5E5, label #AFAFAF | none |
| Lines | #E5E5E5 | |
| Quiet fill (inputs, locked, hint bubbles) | #F7F7F7 | |
| Selected | fill #DDF4FF, border #84D8FF, text #1899D6 | |

### Dimming

| Overlay | Strength | White turns into |
|---|---|---|
| Under sheets and coach marks | 40% black, over everything including the status bar | #999999 |
| Under top panels | 50% black, only below the panel | #7F7F7F |
| Under system alerts (Apple's own) | 20% black | #CCCCCC |
| Under share sheets and the QR card | dark slate tint, not neutral | about #4B5765 |

No blur, no gradient, no shadow under a sheet.

## 3. The bottom sheet

This is the workhorse: 41 captures, and all but seven (menus, share, rewards, comments) share one skeleton.

### Anatomy, top to bottom

```
sheet top (radius 16, handle 36x5 at +6)
48   top padding
     [picture 80 to 168 tall, usually 110 to 145]
16   (about 24 to the letters themselves)
32   per title line   (23 bold, centred, side margin 16 to 20)
16
28   per body line    (19 regular grey, centred, side margin 32)
32
48   main button
8
48   text button
16
34   home bar
```

- Height is only ever the sum of its parts. The foot is always 154 with two buttons and 98 with one. The sum predicts the real sheets almost exactly:

| Sheet | Sum of parts | Measured |
|---|---|---|
| [sheet-check-email](https://mobbin.com/screens/0adbb1f1-7031-4d62-9e78-f39d10badf73) (title, 4 body lines, one button) | 338 | 339 |
| [sheet-delete-account](https://mobbin.com/screens/b77a60d5-091e-4233-93e7-2000b689ab55) (title, 1 body line, two buttons) | 310 | 311 |
| [sheet-cancel-super-new](https://mobbin.com/screens/656742c0-7f62-4a7f-a5a9-05e54747e036) (picture 145, 2 title lines) | 459 | 459 |
| [sheet-remove-course](https://mobbin.com/screens/aa9e7d63-86cd-4360-abb8-0d2a86341b07) (title, 3 body lines, picture 110) | 492 | 492 |
| [sheet-streak-freeze-used](https://mobbin.com/screens/3b18d128-382c-4604-9f98-214c7d239779) (counter, 2 title lines, picture 137) | 477 | 478 |

- A price sheet adds a balance counter at the top right (icon 26 tall plus number, 26 from the right edge, 33 below the top) and the title starts at 74 instead of 48: [sheet-streak-freeze-used](https://mobbin.com/screens/3b18d128-382c-4604-9f98-214c7d239779), [sheet-timer-boosts-default](https://mobbin.com/screens/895c291b-196a-43a7-a8ed-88f8682ad21f).
- The sheet is white and edge to edge. It has no border and no shadow; the dim does the separating.
- The tallest one still leaves 121 pt of the page showing. No sheet was ever seen on top of another sheet.

### Every sheet measured

| Sheet | Top style | Height | Picture | Main button | Quiet button |
|---|---|---|---|---|---|
| Leave the lesson: [sheet-quit-lesson](https://mobbin.com/screens/6f324e23-5ccb-41bc-a222-2a754730c123) (July 2024) | square, no handle | 409 | 118, 23 from the top | blue, stay | **red text**, leave |
| Cancel subscription: [sheet-cancel-super-new](https://mobbin.com/screens/656742c0-7f62-4a7f-a5a9-05e54747e036) | rounded, no handle | 459 | 145 | blue, keep | **red text**, cancel |
| Delete account: [sheet-delete-account](https://mobbin.com/screens/b77a60d5-091e-4233-93e7-2000b689ab55) | rounded + handle | 311 | none | **red** | blue text, cancel |
| Remove a course: [sheet-remove-course](https://mobbin.com/screens/aa9e7d63-86cd-4360-abb8-0d2a86341b07) | rounded + handle | 492 | 110, placed *under* the body | **red** | blue text, cancel |
| End a shared streak: [sheet-end-friend-streak](https://mobbin.com/screens/b38c5435-a95f-4f29-880d-ae63a459c258) | rounded + handle | 399 | avatar 80 | blue (an exception, see 17) | blue text |
| Voice data consent: [sheet-voice-consent](https://mobbin.com/screens/98e37fa6-093e-4a36-bc59-d1d562be3003) | rounded + handle | 532 | 132 | blue, allow | blue text, don't allow |
| Password updated: [sheet-success-password](https://mobbin.com/screens/7c64d89c-88ee-4e36-a74b-11377e013e0d) | rounded + handle | 422 | 155 | blue | none |
| Check your email: [sheet-check-email](https://mobbin.com/screens/0adbb1f1-7031-4d62-9e78-f39d10badf73) | rounded + handle | 339 | none | blue | none |
| Streak was protected: [sheet-streak-freeze-used](https://mobbin.com/screens/3b18d128-382c-4604-9f98-214c7d239779) | rounded + handle | 478 | 137 | blue with price | blue text |
| Out of hearts: [sheet-out-of-hearts](https://mobbin.com/screens/6522b28a-d171-4fc9-82d0-c64516465147) | square, no handle | 548 | two option cards | blue | blue text |
| Friend won: [sheet-friend-congrats](https://mobbin.com/screens/5933bbc6-72c6-45b3-8be7-ecb6ea680f41) | rounded + handle | 538 | 168 | blue | blue text |
| Create an avatar: [sheet-create-avatar](https://mobbin.com/screens/4b502521-d764-44e2-b76a-f905d1507bcd) | rounded + handle | 444 | 150, under the title | blue | blue text |
| Timer packs: [sheet-timer-boosts-default](https://mobbin.com/screens/895c291b-196a-43a7-a8ed-88f8682ad21f) | rounded + handle | 628 | three option cards | purple | purple text |
| Mid-game rescue: [sheet-only-14-left](https://mobbin.com/screens/ac646f75-c88f-4fa6-91f4-3447ba07def5) | rounded, no handle | 327 | none | blue with icon | blue text |
| Explain a problem: [sheet-share-feedback](https://mobbin.com/screens/f6732d72-7715-44a5-9a4b-630f4acfff42) | rounded + handle | 731 | list | disabled until a choice | blue text |
| Resend a code: [sheet-resend-countdown](https://mobbin.com/screens/37bfd824-ee33-4347-97b1-f519939b52ee) | rounded + handle | 227 | none | disabled, counts down | blue text |

### Handle or no handle

- Rounded corners with a handle is the current look and the one to copy.
- The square, handle-less top is the older style (July 2024), though [sheet-add-to-plan](https://mobbin.com/screens/7cac42aa-93df-4fe2-ae2e-fd8928924a5e) still has it.
- Two rounded sheets have no handle: cancelling a subscription and the mid-game rescue. My reading: **if it can be casually swiped away it has a handle; if you must choose, it does not.**

### Contents beyond the basic pattern

- **List to choose from** ([sheet-share-feedback](https://mobbin.com/screens/f6732d72-7715-44a5-9a4b-630f4acfff42), [sheet-share-feedback-selected](https://mobbin.com/screens/238851d6-235c-47c5-b02d-aaa6da706664)): header 20 bold centred, full-width hairline, card inset 16 with rows 60 tall and 2 pt dividers, second hairline, then the button. Selected row fills #DDF4FF with a #84D8FF edge and #1899D6 text. Submit is flat grey until something is chosen.
- **Picker** ([sheet-nudge-default](https://mobbin.com/screens/066ed511-5e9f-4580-92ab-4e51cf36d193)): a preview of the message as a bubble beside the friend's avatar, then four 78 pt tiles, 16 apart, selected one in light blue. Changing the tile changes the preview.
- **Comments** ([sheet-comments-empty](https://mobbin.com/screens/a1693910-f108-4d55-9c4f-7bdfb9b3ae33)): header 66 tall, hairline, empty line in #AFAFAF, hairline, input 48 tall with a send icon.
- **Settings in a sheet** ([lesson-settings-04-sheet](https://mobbin.com/screens/993eb18b-fe53-45ec-9a6c-5564ee3c3eea)): small controls inside a bordered card, one Done button, and leaving the lesson as red text underneath. Same foot as every other sheet.
- **Blocked until later** ([home-sheet-no-hearts-blocking](https://mobbin.com/screens/163037d7-1bc3-41eb-8909-aef55bccd135)): the title says what you need, the next line says exactly how long until it frees up (the time in red), and the free way forward is the one preselected.
- **Option cards** ([sheet-out-of-hearts](https://mobbin.com/screens/6522b28a-d171-4fc9-82d0-c64516465147), [sheet-timer-boosts-single](https://mobbin.com/screens/e15f728b-fb14-424f-9f4d-f1d83997079e)): selected card gets a 4 pt coloured border and a round check badge hanging off its top right corner; the rest keep 2 pt #E5E5E5. An option you cannot afford is drawn in grey, not hidden.
- **Button with a price**: label, currency icon, number on one line ([sheet-timer-boost-buy](https://mobbin.com/screens/b0bc2582-2c99-44a8-ab09-ad5e01b18215)).

### What happens next (seen, unless marked)

| Start | Sheet | After |
|---|---|---|
| X in a lesson [quit-1-lesson](https://mobbin.com/screens/e4a291a1-5dc9-456b-9cb4-4c29bcbd030b) | [sheet-quit-lesson](https://mobbin.com/screens/6f324e23-5ccb-41bc-a222-2a754730c123) | stay: back to the question (inferred). Leave: back to the path [quit-3-path-after](https://mobbin.com/screens/90c24595-acc9-4feb-b5c1-79fc72ba59bc), no further message |
| Red minus on a course [remove-course-2](https://mobbin.com/screens/bccadfdc-0ca5-4788-aabd-87a9a87c1113) | [sheet-remove-course-2024](https://mobbin.com/screens/2fd69d3f-3c0f-4f47-8002-b441c8e634bf) | the row itself fades out [remove-course-row-fading](https://mobbin.com/screens/04c43415-89a9-49b5-81ce-61de7b049655), then the list closes up [remove-course-5](https://mobbin.com/screens/6f25419c-23a1-4287-8a9a-cd004277177e). No toast |
| Delete account link | [sheet-delete-account](https://mobbin.com/screens/b77a60d5-091e-4233-93e7-2000b689ab55) | a full page with the sad mascot saying a confirming email is coming [full-delete-check-email](https://mobbin.com/screens/d11f999b-fe53-43bf-ab06-334852364c27) |
| Forgot password | [sheet-check-email-2025](https://mobbin.com/screens/5c0af98c-fd59-41a8-ae7d-57046f1c5aba) | later, a success sheet over home [sheet-success-password](https://mobbin.com/screens/7c64d89c-88ee-4e36-a74b-11377e013e0d) |
| Thumbs-down | [sheet-share-feedback](https://mobbin.com/screens/f6732d72-7715-44a5-9a4b-630f4acfff42) | sheet drops, the thumb is now filled [feedback-4-after](https://mobbin.com/screens/4557361a-579e-4ace-9c83-ec4d5c1591fa). No toast |
| Buy | [sheet-timer-boost-buy](https://mobbin.com/screens/b0bc2582-2c99-44a8-ab09-ad5e01b18215) | celebration first with no button [sheet-reward-timer-1](https://mobbin.com/screens/d91bf478-4673-4586-9e50-fb5895eed864), then the button appears [sheet-reward-timer-2](https://mobbin.com/screens/7421ef54-8d66-4018-90ee-38e3caf226f2) |

## 4. Full-screen interruptions

Used when the moment deserves the whole screen: results, failure, limits, offers. Same slots as a sheet, no dim.

- Picture 140 to 150 tall, starting around y 265 to 280 (about a third of the way down). Title 2 lines. Optional grey body. Main button at y 754, or at 698 with the text button's label centred on y 776.
- **Soft failure** [full-fail-didnt-unlock-unit](https://mobbin.com/screens/0ee296cd-79ad-4c5c-b188-667df8c0b605): mascot lying down and unimpressed (150 tall), two-line bold title that says what did not happen and that you can try later, blue button. No red anywhere.
- **Confirming something serious** [full-delete-check-email](https://mobbin.com/screens/d11f999b-fe53-43bf-ab06-334852364c27): header bar with X, picture 140, title, four lines of body, one button.
- **Limits** [full-gained-heart-ad](https://mobbin.com/screens/a4a6669e-3311-417e-9927-73840da704a2): icon 142 tall, counter in the top right, blue button plus text button.
- **Mascot peeking in** [interstitial-one-more-mistake](https://mobbin.com/screens/3c700cfa-f55b-4011-8b03-119f925788d5), [interstitial-legendary-peek](https://mobbin.com/screens/715b59c9-ab09-4792-9d28-04f9b5858258): the mascot leans in from the left or right edge, cropped by the screen, with a bubble 191 wide facing it. Vertically centred. The lesson header stays, so you know you are still in the lesson. The important words take the state colour (orange for the last heart).
- **Colour floods** [interstitial-xp-boost](https://mobbin.com/screens/d70f7467-e78c-4eaf-b67e-1ff8a0c225c6), [loading-connecting-opponent](https://mobbin.com/screens/290600cc-433b-4dcc-b136-466186f76521): whole screen in one hue. The button is white with its label in that hue, or a darker outline while it is still waiting.

## 5. The answer footer

The most common interruption in the app, and it never dims or covers the question. [footer-incorrect-new](https://mobbin.com/screens/81b520ac-e864-4e64-bc18-f16caca3b124), [footer-skip-listening](https://mobbin.com/screens/77bc0da5-f18f-45bb-a451-540cd9a1bc90), [footer-accent-note](https://mobbin.com/screens/dd4176cc-8b60-49d2-bfa6-7f5f659dd262), [speak-06](https://mobbin.com/screens/d2fe855e-0869-4849-b25a-3bb0cfc89b6f).

| | Wrong | Right | Notice |
|---|---|---|---|
| Fill | #FFE1E2 (nominal #FFDFE0) | #D8FFB9 | #FFF7D7 |
| Text | #EA2B2B | #58A700 | #CD7900 |
| Button | #FF4B4B, lip #EA2B2B | #58CC02, lip #58A700 | #FFC800, lip #E8A600 |
| Icon | 24 round, cross | 24 round, tick | none |

- Full width, square corners, no line on top, runs to the bottom edge. Button top at y 754, exactly where the Check button was.
- Left-aligned at 16: icon plus 23 bold verdict, then a 19 bold label, then 19 regular text.
- Height grows upward with content: 158 (verdict only), 186 (two-line notice), 221 (verdict, label, answer), 340 (with explanation and an extra button).
- **Amber is the useful idea for a speaking app**: it is how the app says "we will skip this for now" with no blame.

## 6. Popovers on the path

[popover-review-legendary](https://mobbin.com/screens/fac0e197-2364-48f1-bc26-be8ddf392179), [popover-start-legendary](https://mobbin.com/screens/87b5d93d-0dd5-49f0-962f-27e1d59da827), [popover-speak-do-later](https://mobbin.com/screens/408e40ab-c737-4c5f-9433-84c1243299b5), [popover-locked-level](https://mobbin.com/screens/37df75b0-4c6d-46fa-8b5e-04791d8a1232), [popover-radio-review](https://mobbin.com/screens/edb09afd-5b2a-4262-aca1-01d5d6b7e41f).

- 341 wide, radius 16, 26 from each side, always centred on the screen; only the pointer moves to sit under the tapped node. Pointer 16 wide, 8 tall, tip 9 to 10 below the node.
- Filled with the unit's colour. No border, no shadow, no dim, no close button.
- Padding 16. Title 19 bold white, optional 15 pt line, then buttons 48 tall, 8 apart.
- Main button is white with coloured text and a pale tint lip. A second button is either gold (harder version) or an outline in the darker shade ("later").
- Heights: 117 (title + button), 140 (two-line title), 200 (title, line, two buttons).
- **Locked version**: fill #F7F7F7, 2 pt #E5E5E5 border, all text #AFAFAF, one line saying what to finish first, and a flat grey 44 pt button reading as locked. Same size and place as the live one, just drained.
- Motion (inferred from [path-new-popover-animating](https://mobbin.com/screens/44edf03e-ef3e-4a84-a306-038cb036ec18)): the start button gives off a soft pulse ring and a few small diamonds.

## 7. Tooltips, hints and coach marks

| Kind | Shape | Behaviour |
|---|---|---|
| Path label [path-start-tooltip-2024](https://mobbin.com/screens/04c95b5c-ff05-4d9b-80c8-2b663c85ebd5), [tooltip-jump-here](https://mobbin.com/screens/a13f2a69-17ab-48d1-b6bd-9b64b5cd426e) | white, border 2, outer 81 to 146 x 44, radius 10, pointer 20 x 9 down, label 15 bold capitals in the unit colour | sits on the node and its pointer overlaps the top of the disc |
| Word hint (local file `f9-first-lesson/18.webp`) | fill #F7F7F7, border 2, 71 x 47, radius 10 to 12, pointer up | appears under the tapped word, covers nothing important |
| Info tip [tooltip-streak-calendar](https://mobbin.com/screens/b7578a37-b5f0-4921-a9c2-3b42bad94eb9) | same, 136 x 79, 19 pt centred text | on tapping a marked day |
| Error pointer [popover-error-username-taken](https://mobbin.com/screens/17b4d29c-af8e-447c-acf9-55a7080008d8) | solid #FF4B4B, 205 x 50, radius about 10, pointer 15 x 7 down, white 15 to 16 bold | points at the round "!" inside the field |

**Coach mark** [coachmark-tap-word](https://mobbin.com/screens/3d1e792b-518f-4038-bc2c-30e1a9017893): screen dims 40%; a 64 pt circle is cut out over the word (54 in the older version, sized to fit); 10 below it, a borderless bubble 179 x 74 with an 11 pt pointer. Two short lines, first words bold. No "next", no "skip", no step count: the only way on that is shown is **to do the thing it is pointing at**, and the next capture is the hint bubble that doing it opens. One idea per lesson.

**Pointing at a tab** [letters-2024-coachmark](https://mobbin.com/screens/bd5fba67-57b4-440b-91a2-b56a8f8cd252): same recipe upside down. A 73 pt circle lights the tab and its icon, and a 266 x 56 bubble sits above it with one bold line. The 40% dim covers the rest, path included.

## 8. Top panels and lit causes

- Tapping a stat at the top drops a panel from under the header: [topsheet-energy](https://mobbin.com/screens/755e4280-a36a-4b17-899b-0e8f5a644074), [topsheet-courses](https://mobbin.com/screens/aca28147-dff2-40c7-97e4-bb12eb0d3bc6), [topsheet-courses-score](https://mobbin.com/screens/96eb27fc-8ee5-44e1-91a0-d39d70415767).
- The header stays lit. Its 2 pt grey line grows a small notch (12 wide, 5 tall) that points up at the stat you pressed. That notch is the whole connection.
- Panel is flat white with square corners, 136 to 307 tall. Below it, 50% black, including the tab bar.
- **More menu** [sheet-more-tab-menu](https://mobbin.com/screens/1bc580d6-33fc-4576-bfaf-9ca8e6d790e2): rises from the tab bar, which stays lit with its tab selected. Rows 72 plus a 2 pt line, icon at 20, label 19 bold at 68. No handle, no title, square corners.
- **Out of hearts** [sheet-out-of-hearts](https://mobbin.com/screens/6522b28a-d171-4fc9-82d0-c64516465147): a white pill 48 tall is cut out around the empty heart and 0 while everything else dims, so you see the cause and the offer together.

## 9. Centred dialogs and share

- Duolingo has almost no centred dialogs of its own. The one custom one is the QR card [dialog-qr-code](https://mobbin.com/screens/f80bf62c-373b-435b-9761-aabac237435a): 312 x 530, radius 15 to 16, X at its top left, two raised 66 x 64 icon buttons with labels underneath, slate overlay with a soft shadow.
- Share [sheet-share-suit](https://mobbin.com/screens/207ec34a-5e16-4268-b006-ca2a6e7368f1), [sheet-share-year-review](https://mobbin.com/screens/ad1dd30e-896f-4060-9179-6ab3d9f4a6fd): preview card floats above; a square-topped white sheet with an X at the left, a small grey capitals title, and round 50 pt targets.
- Do not add centred dialogs. Use the sheet.

## 10. Toasts, changed buttons and inline cards

**Toast** [toast-issue-reported](https://mobbin.com/screens/a1d54661-39f7-4ae3-a1d5-ec01bf9f5ccb), [toast-image-saved](https://mobbin.com/screens/38c349b9-f5b0-4484-9745-c4ef35fa4d2c)

- The same outlined card as everything else: 15 from each side, 70 tall including the lip, border 2 #E5E5E5, radius 17, white. The 4 pt lip is narrower than the card, so it looks like it is floating a little.
- 17 bold, left-aligned, 18 from the edge. One short line, no icon, no button, no colour for success.
- Sits at the bottom: 18 above the answer footer, or 35 from the bottom of the screen. No dim.
- **It used to be different** [old-toast-issue-reported](https://mobbin.com/screens/10b098b9-43f2-4ec7-ab50-ecfcb1d91fd2): in July 2024 this same message was a dark charcoal pill (243 x 57, #4C494D, white text) floating mid-screen over the answers. They rebuilt it as the app's own card and moved it out of the way. Sheets went from square to rounded in the same period. The direction of travel is always towards one grammar.

**The button that changes** replaces most toasts

| Before | After | Change |
|---|---|---|
| [row-invite-state](https://mobbin.com/screens/e6729e71-e323-45c5-9de0-038b150818f3) blue, raised | [row-invited-state](https://mobbin.com/screens/f57d523d-a924-4ae8-b4a9-7a3d998f35ca) white, green text, still raised | done, positive |
| [streakB-9](https://mobbin.com/screens/aac2fb6e-139c-4826-8ac7-c9a802821cd3) white, blue text, raised | [nudged-state](https://mobbin.com/screens/877b3a7f-e07a-453a-9a7a-82682b42be47) grey text, flat, dropped | done, cannot repeat |
| Gift [sheet-send-gift-2024dec](https://mobbin.com/screens/df43cd2f-cf29-4372-a9c3-9faeea73c197) | [gift-sent-state](https://mobbin.com/screens/d527b5dc-74e0-4a25-b255-66e308db2c90) grey icon, flat, dropped | done |
| Add friend | [report-new-3](https://mobbin.com/screens/4b289ec2-870f-445d-9a25-2e878cf4db25) grey fill | blocked |
| Claim (blue) | [shop-claimed-row](https://mobbin.com/screens/8c7ac148-e4a9-428c-a261-0dcc8a344983) "claimed" in grey, chest drawn open | done |

**Inline cards** (the nearest thing to a banner; no banner across the top of the screen was found)

- Dismissible [empty-following-inline](https://mobbin.com/screens/84003d1d-7eb4-4a73-aa8d-9bacbeb98af7): 363 x 114, border 2, radius 13, art at the left with text from x 133, 19 bold two-line title, blue capitals link, grey X 18 pt in the corner. Flat, because only the link is pressable.
- Warning [streakB-2](https://mobbin.com/screens/7aee41f9-595c-4793-91b5-e68c4612495e): a white borderless card on a pale version of the streak colour, with a red timer icon and the hours left. The header stays pale until today's lesson is done, then turns fully orange ([streakB-3](https://mobbin.com/screens/3b5301d7-d93e-4c96-8bcd-5787a22d93b6)).
- Ending soon [banner-super-trial-ending](https://mobbin.com/screens/a3e467db-f7e3-4d4e-9eea-11c639c2e32a): the page's own header becomes the message, with the number of days in an accent colour and one button.

## 11. Asking for permission

**Priming screen** [priming-notifications](https://mobbin.com/screens/817844ed-f7df-4645-b18b-a9803879821f), [priming-contacts](https://mobbin.com/screens/3538dd86-541b-4ab7-ae9b-7a19eacf8487) (pair with local files `f3-onboarding-alt/21.webp` and `22.webp`)

- Mascot and bubble at the top say what you get. In the middle is a **pale drawing of the real system alert**: 267 x 178, radius 11, 1 pt border, fill #F7F7F7, all text #AFAFAF except the Allow side in blue.
- It is drawn **where the real alert will land**: left edges 63.3 and 61.6, top edges 349.5 and 349.0. When the real one opens it covers the drawing almost exactly.
- A light blue arrow (22 x 32, #77D0F9) sits under Allow and stays visible through the 20% dim. Its height differs by up to 16 pt between captures, so it bobs (inferred).
- The main button states the benefit, not "Allow". Contacts also has a text way out; notifications in this version does not.

**Asked in the moment** [legend-07](https://mobbin.com/screens/01f13a02-3702-4696-99e5-a483d614e9af), then [ios-alert-microphone](https://mobbin.com/screens/c6a4545b-9c03-41a5-be44-16bb993f5dc2), then [ios-alert-speech-recognition](https://mobbin.com/screens/e087799d-7772-4169-a790-9a6b81ba53b2), then [legend-10](https://mobbin.com/screens/7ecdc620-2724-48fa-a93e-5d08a47cb498): tapping the mic opens Apple's alerts straight away, with a one-line reason. Two alerts in a row is clumsy; one prepared question would be better.

**Consent is separate** [sheet-voice-consent](https://mobbin.com/screens/98e37fa6-093e-4a36-bc59-d1d562be3003): sharing recordings to improve lessons is asked in the app's own sheet, over the first speaking exercise, with equal and honest choices.

## 12. Errors

| Where | Treatment |
|---|---|
| Username taken [popover-error-username-taken](https://mobbin.com/screens/17b4d29c-af8e-447c-acf9-55a7080008d8) | red pointer popover on the field's "!" icon, field border #FFB2B2, **and a list of free names underneath** |
| Wrong class code [inline-error-classroom-code](https://mobbin.com/screens/6dd1bde5-24b3-428a-9dec-7015fdbd1d13) | every box gets a #FFB2B2 border, one red line below; button stays live |
| Bad email [inline-error-email](https://mobbin.com/screens/0e6db177-e997-4bea-9b36-5fb4e3618fca) | "!" in the field, red line 19 below it, then a suggested correction you can tap |
| Bad phone [inline-error-phone](https://mobbin.com/screens/7a54863f-3775-40e5-b674-1dad3ea3702c) | "!" in the field, red line above the grey help text; button stays live |
| Unknown failure [ios-alert-unknown-error](https://mobbin.com/screens/78989cb1-7a62-4d8e-ab0c-9d2bb3dd406c) | plain system alert, no mascot, no way forward. The weakest error of the five |

- Field: 57 tall, border 2, radius 10, fill #F7F7F7. In error only the border and icon change; the fill stays grey and the text stays dark.
- The best ones do not stop at "wrong". They offer the fix in the same place.
- There are three different error reds and two "!" icons across the four field errors. Pick one of each.

## 13. Loading

| Wait | Treatment |
|---|---|
| Short, from a button [button-loading-dots](https://mobbin.com/screens/28e69d45-0e71-483c-8852-96c3472e261a) | the button keeps its colour, lip and size; the label becomes three white dots, 7, 9, 7 pt, 16 apart. The middle one is larger and brighter in the still, so they pulse in turn (inferred) |
| Longer, from a button [button-loading-super-trial](https://mobbin.com/screens/57eb525a-65ed-4fed-bfa2-7cf01edef3c2) | the button goes flat (no lip), label turns grey and says what is happening, a 26 pt ring turns at the right. If it drags on, the words change (local files `f8-super/07.webp`, `10.webp`) |
| Whole screen [loading-signing-in](https://mobbin.com/screens/64022801-da79-408d-8ece-b304ea866aa7), [loading-course-building](https://mobbin.com/screens/995a96a7-b9e7-4d1e-bea9-cbd7a5293790) | mascot busy with something, 147 tall, centred about 43% down; 37 below it a grey spaced capitals label; 25 below that up to three lines worth reading |
| Themed [loading-max-dark](https://mobbin.com/screens/859fdde2-79bd-4d4a-afed-c9a0a874a57e), [loading-connecting-opponent](https://mobbin.com/screens/290600cc-433b-4dcc-b136-466186f76521) | same layout in the feature's own world |

- No skeletons were found anywhere, and no app-made bare spinner. The one plain spinner is behind Apple's purchase sheet [ios-appstore-sheet-spinner](https://mobbin.com/screens/b17e8ba7-ad5c-4c63-a5c9-91311507883a).
- The reading line is either a number that motivates or a tip. It makes the wait feel shorter.

## 14. Empty states

| | Seen |
|---|---|
| Full [empty-friend-streaks](https://mobbin.com/screens/d1ba4abc-768c-4722-9c11-c2336900bba7), [empty-badges](https://mobbin.com/screens/09095a73-75d2-4bc2-964a-8f685ad7073e) | picture, bold line that invites (not "nothing here"), main button |
| Inside a card [empty-following-inline](https://mobbin.com/screens/84003d1d-7eb4-4a73-aa8d-9bacbeb98af7) | small group picture, two grey lines, blue text link |
| Before typing [empty-search-friends](https://mobbin.com/screens/6a5cecb2-24e1-4178-af97-d7b784b5398b) | just the mascot, 145 tall, in character for the task. No words |
| Quietest [sheet-comments-empty](https://mobbin.com/screens/a1693910-f108-4d55-9c4f-7bdfb9b3ae33) | one grey line, input ready |
| Weakest [empty-friends-a](https://mobbin.com/screens/0f7a3251-b2bb-4684-9046-1035f741eed6) | a bare bold sentence in a card, no way forward |

Open slots are often shown as slots: dashed circles with a plus and grey text ([streakB-9](https://mobbin.com/screens/aac2fb6e-139c-4826-8ac7-c9a802821cd3)), so empty reads as "room for more".

## 15. Locked, disabled and not yet

| Kind | Treatment |
|---|---|
| Path level [popover-locked-level](https://mobbin.com/screens/37df75b0-4c6d-46fa-8b5e-04791d8a1232) | grey popover with the condition |
| Next section [homeB-8](https://mobbin.com/screens/d831d230-39bf-41e0-8d2c-5b4ff2ea13fa) | grey band, small tag, padlock and title in #AFAFAF, and a **live white button to try to jump ahead** |
| Section card [locked-section-daily-refresh](https://mobbin.com/screens/a9ae901c-0f55-4e44-8685-2abb506fb08c) | solid #E5E5E5, mascot in greys, padlock top right, condition in one line |
| Tab [locked-leaderboards](https://mobbin.com/screens/baeadfed-3790-43a8-b6f7-0afd4e4368a1) | the tab opens; a small drawing of the feature, and the exact number left in colour. Tab bar stays |
| Achievement [locked-achievement](https://mobbin.com/screens/cf300909-93e0-42c1-9612-5ef9e96d0dea) | grey silhouette, progress bar with real numbers, condition |
| Collectible [locked-epic-suit](https://mobbin.com/screens/164b4807-1059-4bdf-bf9c-65226708833f) (newest) | full-colour art, flat grey "locked" button |
| Set of items [locked-quest-suits](https://mobbin.com/screens/e5c1fac7-5244-474c-90a5-2f54234da188) | next one in blue with progress, later ones grey with padlock and number |
| Coming soon [quests-2024dec-upcoming-locked](https://mobbin.com/screens/d7683652-e5de-49f4-b96a-2dba0c2040c1) | grey rows in the normal list: a "?" tile, one line saying **how many days until it is revealed**, an empty bar and a grey chest. A date, never the words "coming soon" |
| Content not made yet [locked-score-range](https://mobbin.com/screens/fc78690f-180e-41d1-a03d-8f6a6ae50795) | grey strip 357 x 87, padlock, one honest sentence, then useful detail below |
| Options you do not need [full-energy-disabled-options](https://mobbin.com/screens/d6a2c6fe-f807-4485-b505-7778c7b59847) | rows in grey with a flat outline; the one live option keeps its colour and lip |
| Shop row [shop-claimed-row](https://mobbin.com/screens/8c7ac148-e4a9-428c-a261-0dcc8a344983) | the blue action word turns grey |

- Always: remove colour, remove the lip, say the condition with a number.
- Do not copy the contrast. #AFAFAF on #F7F7F7 is 2.1 to 1 and on #E5E5E5 is 1.7 to 1, too faint to read the condition comfortably.

## 16. Speaking screens: the exit that is always there

[speak-exit-idle-grey](https://mobbin.com/screens/68634e56-78f8-484d-aedb-a2cb6117d216), [speak-exit-idle-blue](https://mobbin.com/screens/83221909-b1cb-45fb-8082-cc191e7d766c), [speak-exit-recording](https://mobbin.com/screens/c9f6fa01-ee81-42fa-aa7f-fc8125197b14), [speak-exit-options-recording](https://mobbin.com/screens/4cd5f06b-b79a-4e99-b6b0-8944b92ebd18)

- Every speaking exercise keeps a text way out for people who cannot talk right now: 15 to 16 bold capitals, centred, 34 below the mic button, at y 772 to 783. Mostly grey #AFAFAF, blue in one shot.
- It stays while recording. What it leads to was not captured. The listening version gives the amber footer with a time limit on the skip ([footer-skip-listening](https://mobbin.com/screens/77bc0da5-f18f-45bb-a451-540cd9a1bc90)).
- Mic button: 80 x 80 blue tile with a lip; while recording it widens to 177 x 80 and shows the live wave, in the same place.
- Settings follow the same calm rule: toggles apply at once with no "are you sure", and a "restore default" link appears only after you change something ([reminders-all-on](https://mobbin.com/screens/7f2c45ff-a370-471c-be58-b87c6cd7b93d), [reminders-restore-default](https://mobbin.com/screens/ec850b9f-5407-470f-8d3c-548f4ac5c2df)).

## 17. Where Duolingo breaks its own grammar (do better here)

1. **System alerts for things it owns**: unknown error, block a user ([ios-alert-block-user](https://mobbin.com/screens/f690e18e-64af-4384-b345-7ea3c76039da)), report ([ios-actionsheet-report-old](https://mobbin.com/screens/4ffc9ba0-c05f-4333-8e72-f1eb42ec325a), [ios-actionsheet-report-issue](https://mobbin.com/screens/c69cb672-d814-435e-814e-cb4502471425)). Different font, blue, blur. They look like another app. Only Apple's own alerts are unavoidable: permission, app icon change, and purchase ([max24-10-all-set-alert](https://mobbin.com/screens/35862b14-5252-4a24-8a89-569b44c1553a)).
2. **Two sheet tops** (square and rounded) living side by side.
3. **Margins**: a few sheets use 24 instead of 16 ([sheet-item-explainer-xpboost](https://mobbin.com/screens/4e5b65f1-27c8-4bcd-8251-716cc0aa599a), [sheet-timer-boost-buy](https://mobbin.com/screens/b0bc2582-2c99-44a8-ab09-ad5e01b18215)), so their buttons are narrower.
4. **Destructive colour**: ending a shared streak uses the friendly blue button for the destructive act, while removing a course uses red.
5. **Picture order**: remove-a-course puts the picture under the text; nearly everything else puts it on top.
6. **Error reds**: #ED0705, #EC5453 and #EA2B2B for the same idea.
7. **Share sheets and the QR card** use their own overlay, corners and headers.
8. **Low contrast**: white on the blue button is 2.4 to 1, white on green 2.1 to 1. Our colours should clear 3 to 1 at least for these bold labels.

## 18. How the words behave

- Titles are one plain sentence that could stand alone. Body text is optional and rarely over three lines.
- Buttons say what happens, in one to three words. Never "OK" and "Cancel" as a pair, except on the red confirm sheets, which keep "Cancel".
- Leaving is described by what you lose, not by a rule. Failure is described by what you can do next.
- One phrase may take a colour: the number, the name or the thing being unlocked.

## 19. Not found on Mobbin

No capture exists for: offline or no connection, retry after failed loading, maintenance, forced update, rating prompt, failed purchase, not enough gems, microphone denied in Settings, tracking permission, or skeletons. Everything in section 20 on these is **our proposal**, built from the grammar above.

## 20. Our proposal: components and what to use when

### Eight components cover everything

`Sheet`, `FullState`, `AnswerFooter` (good, bad, notice), `Popover` (live, locked), `Tip` (label, hint, coach mark, error), `Toast`, `TopPanel`, `Button` (raised, pressed, disabled, dots, ring, done).

### Geometry as tokens

```css
--edge: 16px;            /* side margin */
--btn-face: 44px;        --btn-lip: 4px;        --btn-radius: 11px;
--btn-gap: 8px;          --line: 2px;
--sheet-radius: 16px;    --sheet-top: 48px;     --sheet-title: 23px/32px;
--sheet-body: 19px/28px; --sheet-gap: 32px;     --sheet-small-gap: 16px;
--handle: 36px 5px;
--popover-radius: 16px;  --popover-side: 26px;  --pointer: 16px 8px;
--tip-radius: 10px;      --card-radius: 14px;   --toast-radius: 17px;
--dim: rgb(0 0 0 / .4);  --dim-panel: rgb(0 0 0 / .5);
--foot: calc(16px + env(safe-area-inset-bottom));
```

Pressed: move the face down 4 and hide the lip. Keep the outer 48 box fixed so nothing around it shifts. Disabled is that same pressed position, drained to grey.

### Moment to component

| Moment | Use | Notes |
|---|---|---|
| Leaving mid-recording | Sheet, no handle | main button stays, red text leaves; name what is lost |
| Delete account, delete a recording | Sheet, red main button | then the row fades, or a FullState for the account |
| No connection when opening | FullState with mascot | main button retries and shows dots; anything saved stays usable |
| Connection drops mid-lesson | AnswerFooter, notice | "saved, will score later"; never lose a recording |
| Scoring or upload failed | Sheet | main button retries, text button keeps it for later. Never a browser alert |
| Too quiet, nothing heard | AnswerFooter, notice (amber) | not red: it is not a wrong answer |
| Can't speak now | text button under the mic | always there, no penalty |
| Mic permission | priming FullState with the alert drawing | see the caution below |
| Mic blocked | FullState with two or three drawn steps | the app cannot open Settings from the web |
| Notifications | same priming, after a win | |
| Payment failed | Sheet; silent if the person cancelled it themselves | |
| Update ready, maintenance | Sheet; FullState | |
| Streak protected or lost | Sheet on next open; keep the counter lit | |
| Locked content | Popover or card, locked | exact condition with a number, readable grey |
| Coming soon | the normal row, drained | a date or a count of days; if there is no date, leave it out |
| Saved, copied, reported | change the button; Toast only if there is none | |
| Rating | Sheet after a strong score, never after a failure | |

**Caution on the alert drawing.** Lining it up works because the iOS alert is always centred. In a browser the prompt may appear elsewhere, often at the top. Check on real phones, and where it is not centred point the arrow to where it does appear instead of drawing a fake.

### Quick check for any interruption we build

1. Is the main button at the standard height from the bottom?
2. Does only the pressable thing have a lip?
3. Is the cause still visible or lit?
4. Is it one of the eight components?
5. Could the title stand alone?
6. Does an error or a lock say what to do next?
7. Is there anything drawn by the browser or system that did not have to be?
8. Can the grey text be read (4.5 to 1 for sentences)?

## 21. Source index

All paths are under `(session scratch, not kept) mobbin/`. Useful flows: [leaving a lesson](https://mobbin.com/flows/66e23089-6f1a-4df1-9498-f8294cdd2c2a), [cancelling a subscription](https://mobbin.com/flows/54fb8d30-8b9e-4f78-b767-bbd572cc4dd8), [removing a course](https://mobbin.com/flows/61a520f5-1b8c-4917-a891-94f92d40e6a2), [speaking lesson with consent sheet](https://mobbin.com/flows/eeed3ac8-ec59-44f8-9758-a08ada0a1063), [legendary level with mic alerts](https://mobbin.com/flows/3ba53653-dc2e-4111-9517-767d4a0f6fc9), [resetting a password](https://mobbin.com/flows/0d3b882d-a1fc-4dc7-b862-e554ae7fe73f), [giving feedback](https://mobbin.com/flows/696128e4-41db-407f-9810-6b765256a7de), [turning off notifications](https://mobbin.com/flows/dc559078-8954-45ca-997d-3bd08e65ecc2), [onboarding](https://mobbin.com/flows/b0b4f93f-5637-46ec-9d77-49ecda6b991d).

See many at once: all 41 bottom sheets on one page in `(session scratch, not kept) work-popups/sheet-G.jpg`; popovers, tooltips, panels, locked and empty states in `(session scratch, not kept) work-popups/sheet-F.jpg` (a few labels there predate a rename).

| File | Mobbin |
|---|---|
| `home-path/home-sheet-no-hearts-blocking.webp` | https://mobbin.com/screens/163037d7-1bc3-41eb-8909-aef55bccd135 |
| `lesson-player/old-toast-issue-reported.webp` | https://mobbin.com/screens/10b098b9-43f2-4ec7-ab50-ecfcb1d91fd2 |
| `money/max24-10-all-set-alert.webp` | https://mobbin.com/screens/35862b14-5252-4a24-8a89-569b44c1553a |
| `popups-errors/banner-super-trial-ending.webp` | https://mobbin.com/screens/a3e467db-f7e3-4d4e-9eea-11c639c2e32a |
| `popups-errors/button-loading-dots.webp` | https://mobbin.com/screens/28e69d45-0e71-483c-8852-96c3472e261a |
| `popups-errors/button-loading-super-trial.webp` | https://mobbin.com/screens/57eb525a-65ed-4fed-bfa2-7cf01edef3c2 |
| `popups-errors/coachmark-tap-word.webp` | https://mobbin.com/screens/3d1e792b-518f-4038-bc2c-30e1a9017893 |
| `popups-errors/dialog-qr-code.webp` | https://mobbin.com/screens/f80bf62c-373b-435b-9761-aabac237435a |
| `popups-errors/empty-badges.webp` | https://mobbin.com/screens/09095a73-75d2-4bc2-964a-8f685ad7073e |
| `popups-errors/empty-following-inline.webp` | https://mobbin.com/screens/84003d1d-7eb4-4a73-aa8d-9bacbeb98af7 |
| `popups-errors/empty-friend-streaks.webp` | https://mobbin.com/screens/d1ba4abc-768c-4722-9c11-c2336900bba7 |
| `popups-errors/empty-friends-a.webp` | https://mobbin.com/screens/0f7a3251-b2bb-4684-9046-1035f741eed6 |
| `popups-errors/empty-search-friends.webp` | https://mobbin.com/screens/6a5cecb2-24e1-4178-af97-d7b784b5398b |
| `popups-errors/feedback-4-after.webp` | https://mobbin.com/screens/4557361a-579e-4ace-9c83-ec4d5c1591fa |
| `popups-errors/footer-accent-note.webp` | https://mobbin.com/screens/dd4176cc-8b60-49d2-bfa6-7f5f659dd262 |
| `popups-errors/footer-incorrect-new.webp` | https://mobbin.com/screens/81b520ac-e864-4e64-bc18-f16caca3b124 |
| `popups-errors/footer-skip-listening.webp` | https://mobbin.com/screens/77bc0da5-f18f-45bb-a451-540cd9a1bc90 |
| `popups-errors/full-delete-check-email.webp` | https://mobbin.com/screens/d11f999b-fe53-43bf-ab06-334852364c27 |
| `popups-errors/full-energy-disabled-options.webp` | https://mobbin.com/screens/d6a2c6fe-f807-4485-b505-7778c7b59847 |
| `popups-errors/full-fail-didnt-unlock-unit.webp` | https://mobbin.com/screens/0ee296cd-79ad-4c5c-b188-667df8c0b605 |
| `popups-errors/full-gained-heart-ad.webp` | https://mobbin.com/screens/a4a6669e-3311-417e-9927-73840da704a2 |
| `popups-errors/gift-sent-state.webp` | https://mobbin.com/screens/d527b5dc-74e0-4a25-b255-66e308db2c90 |
| `popups-errors/homeB-8.webp` | https://mobbin.com/screens/d831d230-39bf-41e0-8d2c-5b4ff2ea13fa |
| `popups-errors/inline-error-classroom-code.webp` | https://mobbin.com/screens/6dd1bde5-24b3-428a-9dec-7015fdbd1d13 |
| `popups-errors/inline-error-email.webp` | https://mobbin.com/screens/0e6db177-e997-4bea-9b36-5fb4e3618fca |
| `popups-errors/inline-error-phone.webp` | https://mobbin.com/screens/7a54863f-3775-40e5-b674-1dad3ea3702c |
| `popups-errors/interstitial-legendary-peek.webp` | https://mobbin.com/screens/715b59c9-ab09-4792-9d28-04f9b5858258 |
| `popups-errors/interstitial-one-more-mistake.webp` | https://mobbin.com/screens/3c700cfa-f55b-4011-8b03-119f925788d5 |
| `popups-errors/interstitial-xp-boost.webp` | https://mobbin.com/screens/d70f7467-e78c-4eaf-b67e-1ff8a0c225c6 |
| `popups-errors/ios-actionsheet-report-issue.webp` | https://mobbin.com/screens/c69cb672-d814-435e-814e-cb4502471425 |
| `popups-errors/ios-actionsheet-report-old.webp` | https://mobbin.com/screens/4ffc9ba0-c05f-4333-8e72-f1eb42ec325a |
| `popups-errors/ios-alert-block-user.webp` | https://mobbin.com/screens/f690e18e-64af-4384-b345-7ea3c76039da |
| `popups-errors/ios-alert-microphone.webp` | https://mobbin.com/screens/c6a4545b-9c03-41a5-be44-16bb993f5dc2 |
| `popups-errors/ios-alert-speech-recognition.webp` | https://mobbin.com/screens/e087799d-7772-4169-a790-9a6b81ba53b2 |
| `popups-errors/ios-alert-unknown-error.webp` | https://mobbin.com/screens/78989cb1-7a62-4d8e-ab0c-9d2bb3dd406c |
| `popups-errors/ios-appstore-sheet-spinner.webp` | https://mobbin.com/screens/b17e8ba7-ad5c-4c63-a5c9-91311507883a |
| `popups-errors/legend-07.webp` | https://mobbin.com/screens/01f13a02-3702-4696-99e5-a483d614e9af |
| `popups-errors/legend-10.webp` | https://mobbin.com/screens/7ecdc620-2724-48fa-a93e-5d08a47cb498 |
| `popups-errors/loading-connecting-opponent.webp` | https://mobbin.com/screens/290600cc-433b-4dcc-b136-466186f76521 |
| `popups-errors/loading-course-building.webp` | https://mobbin.com/screens/995a96a7-b9e7-4d1e-bea9-cbd7a5293790 |
| `popups-errors/loading-max-dark.webp` | https://mobbin.com/screens/859fdde2-79bd-4d4a-afed-c9a0a874a57e |
| `popups-errors/loading-signing-in.webp` | https://mobbin.com/screens/64022801-da79-408d-8ece-b304ea866aa7 |
| `popups-errors/locked-achievement.webp` | https://mobbin.com/screens/cf300909-93e0-42c1-9612-5ef9e96d0dea |
| `popups-errors/locked-epic-suit.webp` | https://mobbin.com/screens/164b4807-1059-4bdf-bf9c-65226708833f |
| `popups-errors/locked-leaderboards.webp` | https://mobbin.com/screens/baeadfed-3790-43a8-b6f7-0afd4e4368a1 |
| `popups-errors/locked-quest-suits.webp` | https://mobbin.com/screens/e5c1fac7-5244-474c-90a5-2f54234da188 |
| `popups-errors/locked-score-range.webp` | https://mobbin.com/screens/fc78690f-180e-41d1-a03d-8f6a6ae50795 |
| `popups-errors/locked-section-daily-refresh.webp` | https://mobbin.com/screens/a9ae901c-0f55-4e44-8685-2abb506fb08c |
| `popups-errors/nudged-state.webp` | https://mobbin.com/screens/877b3a7f-e07a-453a-9a7a-82682b42be47 |
| `popups-errors/path-new-popover-animating.webp` | https://mobbin.com/screens/44edf03e-ef3e-4a84-a306-038cb036ec18 |
| `popups-errors/path-start-tooltip-2024.webp` | https://mobbin.com/screens/04c95b5c-ff05-4d9b-80c8-2b663c85ebd5 |
| `popups-errors/popover-error-username-taken.webp` | https://mobbin.com/screens/17b4d29c-af8e-447c-acf9-55a7080008d8 |
| `popups-errors/popover-locked-level.webp` | https://mobbin.com/screens/37df75b0-4c6d-46fa-8b5e-04791d8a1232 |
| `popups-errors/popover-radio-review.webp` | https://mobbin.com/screens/edb09afd-5b2a-4262-aca1-01d5d6b7e41f |
| `popups-errors/popover-review-legendary.webp` | https://mobbin.com/screens/fac0e197-2364-48f1-bc26-be8ddf392179 |
| `popups-errors/popover-speak-do-later.webp` | https://mobbin.com/screens/408e40ab-c737-4c5f-9433-84c1243299b5 |
| `popups-errors/popover-start-legendary.webp` | https://mobbin.com/screens/87b5d93d-0dd5-49f0-962f-27e1d59da827 |
| `popups-errors/priming-contacts.webp` | https://mobbin.com/screens/3538dd86-541b-4ab7-ae9b-7a19eacf8487 |
| `popups-errors/priming-notifications.webp` | https://mobbin.com/screens/817844ed-f7df-4645-b18b-a9803879821f |
| `popups-errors/quit-1-lesson.webp` | https://mobbin.com/screens/e4a291a1-5dc9-456b-9cb4-4c29bcbd030b |
| `popups-errors/quit-3-path-after.webp` | https://mobbin.com/screens/90c24595-acc9-4feb-b5c1-79fc72ba59bc |
| `popups-errors/reminders-all-on.webp` | https://mobbin.com/screens/7f2c45ff-a370-471c-be58-b87c6cd7b93d |
| `popups-errors/reminders-restore-default.webp` | https://mobbin.com/screens/ec850b9f-5407-470f-8d3c-548f4ac5c2df |
| `popups-errors/remove-course-2.webp` | https://mobbin.com/screens/bccadfdc-0ca5-4788-aabd-87a9a87c1113 |
| `popups-errors/remove-course-5.webp` | https://mobbin.com/screens/6f25419c-23a1-4287-8a9a-cd004277177e |
| `popups-errors/remove-course-row-fading.webp` | https://mobbin.com/screens/04c43415-89a9-49b5-81ce-61de7b049655 |
| `popups-errors/report-new-3.webp` | https://mobbin.com/screens/4b289ec2-870f-445d-9a25-2e878cf4db25 |
| `popups-errors/row-invite-state.webp` | https://mobbin.com/screens/e6729e71-e323-45c5-9de0-038b150818f3 |
| `popups-errors/row-invited-state.webp` | https://mobbin.com/screens/f57d523d-a924-4ae8-b4a9-7a3d998f35ca |
| `popups-errors/sheet-add-to-plan.webp` | https://mobbin.com/screens/7cac42aa-93df-4fe2-ae2e-fd8928924a5e |
| `popups-errors/sheet-cancel-super-new.webp` | https://mobbin.com/screens/656742c0-7f62-4a7f-a5a9-05e54747e036 |
| `popups-errors/sheet-check-email.webp` | https://mobbin.com/screens/0adbb1f1-7031-4d62-9e78-f39d10badf73 |
| `popups-errors/sheet-check-email-2025.webp` | https://mobbin.com/screens/5c0af98c-fd59-41a8-ae7d-57046f1c5aba |
| `popups-errors/sheet-comments-empty.webp` | https://mobbin.com/screens/a1693910-f108-4d55-9c4f-7bdfb9b3ae33 |
| `popups-errors/sheet-create-avatar.webp` | https://mobbin.com/screens/4b502521-d764-44e2-b76a-f905d1507bcd |
| `popups-errors/sheet-delete-account.webp` | https://mobbin.com/screens/b77a60d5-091e-4233-93e7-2000b689ab55 |
| `popups-errors/sheet-end-friend-streak.webp` | https://mobbin.com/screens/b38c5435-a95f-4f29-880d-ae63a459c258 |
| `popups-errors/sheet-friend-congrats.webp` | https://mobbin.com/screens/5933bbc6-72c6-45b3-8be7-ecb6ea680f41 |
| `popups-errors/sheet-item-explainer-xpboost.webp` | https://mobbin.com/screens/4e5b65f1-27c8-4bcd-8251-716cc0aa599a |
| `popups-errors/sheet-more-tab-menu.webp` | https://mobbin.com/screens/1bc580d6-33fc-4576-bfaf-9ca8e6d790e2 |
| `popups-errors/sheet-nudge-default.webp` | https://mobbin.com/screens/066ed511-5e9f-4580-92ab-4e51cf36d193 |
| `popups-errors/sheet-only-14-left.webp` | https://mobbin.com/screens/ac646f75-c88f-4fa6-91f4-3447ba07def5 |
| `popups-errors/sheet-out-of-hearts.webp` | https://mobbin.com/screens/6522b28a-d171-4fc9-82d0-c64516465147 |
| `popups-errors/sheet-quit-lesson.webp` | https://mobbin.com/screens/6f324e23-5ccb-41bc-a222-2a754730c123 |
| `popups-errors/sheet-remove-course.webp` | https://mobbin.com/screens/aa9e7d63-86cd-4360-abb8-0d2a86341b07 |
| `popups-errors/sheet-remove-course-2024.webp` | https://mobbin.com/screens/2fd69d3f-3c0f-4f47-8002-b441c8e634bf |
| `popups-errors/sheet-resend-countdown.webp` | https://mobbin.com/screens/37bfd824-ee33-4347-97b1-f519939b52ee |
| `popups-errors/sheet-reward-timer-1.webp` | https://mobbin.com/screens/d91bf478-4673-4586-9e50-fb5895eed864 |
| `popups-errors/sheet-reward-timer-2.webp` | https://mobbin.com/screens/7421ef54-8d66-4018-90ee-38e3caf226f2 |
| `popups-errors/sheet-send-gift-2024dec.webp` | https://mobbin.com/screens/df43cd2f-cf29-4372-a9c3-9faeea73c197 |
| `popups-errors/sheet-share-feedback.webp` | https://mobbin.com/screens/f6732d72-7715-44a5-9a4b-630f4acfff42 |
| `popups-errors/sheet-share-feedback-selected.webp` | https://mobbin.com/screens/238851d6-235c-47c5-b02d-aaa6da706664 |
| `popups-errors/sheet-share-suit.webp` | https://mobbin.com/screens/207ec34a-5e16-4268-b006-ca2a6e7368f1 |
| `popups-errors/sheet-share-year-review.webp` | https://mobbin.com/screens/ad1dd30e-896f-4060-9179-6ab3d9f4a6fd |
| `popups-errors/sheet-streak-freeze-used.webp` | https://mobbin.com/screens/3b18d128-382c-4604-9f98-214c7d239779 |
| `popups-errors/sheet-success-password.webp` | https://mobbin.com/screens/7c64d89c-88ee-4e36-a74b-11377e013e0d |
| `popups-errors/sheet-timer-boost-buy.webp` | https://mobbin.com/screens/b0bc2582-2c99-44a8-ab09-ad5e01b18215 |
| `popups-errors/sheet-timer-boosts-default.webp` | https://mobbin.com/screens/895c291b-196a-43a7-a8ed-88f8682ad21f |
| `popups-errors/sheet-timer-boosts-single.webp` | https://mobbin.com/screens/e15f728b-fb14-424f-9f4d-f1d83997079e |
| `popups-errors/sheet-voice-consent.webp` | https://mobbin.com/screens/98e37fa6-093e-4a36-bc59-d1d562be3003 |
| `popups-errors/shop-claimed-row.webp` | https://mobbin.com/screens/8c7ac148-e4a9-428c-a261-0dcc8a344983 |
| `popups-errors/speak-06.webp` | https://mobbin.com/screens/d2fe855e-0869-4849-b25a-3bb0cfc89b6f |
| `popups-errors/speak-exit-idle-blue.webp` | https://mobbin.com/screens/83221909-b1cb-45fb-8082-cc191e7d766c |
| `popups-errors/speak-exit-idle-grey.webp` | https://mobbin.com/screens/68634e56-78f8-484d-aedb-a2cb6117d216 |
| `popups-errors/speak-exit-options-recording.webp` | https://mobbin.com/screens/4cd5f06b-b79a-4e99-b6b0-8944b92ebd18 |
| `popups-errors/speak-exit-recording.webp` | https://mobbin.com/screens/c9f6fa01-ee81-42fa-aa7f-fc8125197b14 |
| `popups-errors/streakB-2.webp` | https://mobbin.com/screens/7aee41f9-595c-4793-91b5-e68c4612495e |
| `popups-errors/streakB-3.webp` | https://mobbin.com/screens/3b5301d7-d93e-4c96-8bcd-5787a22d93b6 |
| `popups-errors/streakB-9.webp` | https://mobbin.com/screens/aac2fb6e-139c-4826-8ac7-c9a802821cd3 |
| `popups-errors/toast-image-saved.webp` | https://mobbin.com/screens/38c349b9-f5b0-4484-9745-c4ef35fa4d2c |
| `popups-errors/toast-issue-reported.webp` | https://mobbin.com/screens/a1d54661-39f7-4ae3-a1d5-ec01bf9f5ccb |
| `popups-errors/tooltip-jump-here.webp` | https://mobbin.com/screens/a13f2a69-17ab-48d1-b6bd-9b64b5cd426e |
| `popups-errors/tooltip-streak-calendar.webp` | https://mobbin.com/screens/b7578a37-b5f0-4921-a9c2-3b42bad94eb9 |
| `popups-errors/topsheet-courses.webp` | https://mobbin.com/screens/aca28147-dff2-40c7-97e4-bb12eb0d3bc6 |
| `popups-errors/topsheet-courses-score.webp` | https://mobbin.com/screens/96eb27fc-8ee5-44e1-91a0-d39d70415767 |
| `popups-errors/topsheet-energy.webp` | https://mobbin.com/screens/755e4280-a36a-4b17-899b-0e8f5a644074 |
| `settings-forms/lesson-settings-04-sheet.webp` | https://mobbin.com/screens/993eb18b-fe53-45ec-9a6c-5564ee3c3eea |
| `tabs/letters-2024-coachmark.webp` | https://mobbin.com/screens/bd5fba67-57b4-440b-91a2-b56a8f8cd252 |
| `tabs/quests-2024dec-upcoming-locked.webp` | https://mobbin.com/screens/d7683652-e5de-49f4-b96a-2dba0c2040c1 |
