# iPad for 1.1: the plan

Written 16 Dec 2026 against origin/main at 0a761932 (HEAD has since moved only in DECISIONS.md, future.md and the T8 note, so every file:line holds). Sources: the screen map, the Apple rules and native report, and the design direction with its BEFORE shots and CSS mocks (paths in section 1). Timothy asked: "can we add ipad compatability". Section 2 is what he decides; sections 3 to 7 are what the build workflow executes.

## 0. Summary

1. **What 1.1 iPad is.** Ethos becomes a universal app. On an iPad it runs as an iPad app, in every orientation and any window size, and the web layout gains a regular width: a wider column, two panes in landscape, the tab bar at the top and centred sheets. Under 600pt wide it stays exactly the phone.
2. **How it stays safe.** Two switches default to off: a build input for the iPad device family, and a web flag that only shells reporting `EthosApp/1.1` or later match. 1.0.0, 1.0.1 and every iPhone see nothing change, and a phone layout golden proves it on every merge.
3. **What it costs.** 8 work packages in 4 agent waves (about 4 to 6 working days, plus 3 to 6 CI rounds on GitHub's Macs), about 4.5 hours of Timothy's time, and one App Review.
4. **What Timothy decides.** Universal in 1.1 (recommended: yes); landscape on iPad only (yes); a top tab bar, not a sidebar; iPad ships after paywall v2's 1.0.1; eight 13-inch screenshots. Plus two small calls: Today's landscape order and Mac availability.
5. **The one-way door: yes.** Once a version that runs on iPad is released on the App Store, no later version can drop iPad (Apple QA1623; still refused in Oct 2026 with error 409). TestFlight builds, and an approved 1.1 not yet released, should not close it (from QA1623's wording; untested). So 1.1 uses manual release.
6. **The risk that matters most.** App Review 4.0, "uses only a portion of the screen", if any screen stays a 430pt strip. So every page gets at least the 640pt read column, and a gate measures it.

## 1. Today vs 1.1

### What an iPad user sees today (1.0.0, the compatibility window)

- **The window.** The iPhone build runs in the iPad's compatibility window, an iPhone-shaped portrait window. Sideways stays portrait: both orientation keys are portrait (`scripts/ios-plist.mjs:120, 130`), `TARGETED_DEVICE_FAMILY = 1` (`:148-160`), DECISIONS #645.
- **The user agent.** The page believes it is on an iPhone. WebKit names a phone-mode app "iPhone" (`isClassicPhone`, https://github.com/WebKit/WebKit/blob/main/Source/WebCore/platform/ios/UserAgentIOS.mm), so the agent is `(iPhone; CPU iPhone OS …) … Mobile/15E148 EthosApp/1.0`. This is from the source, not yet seen on a device.
- **Two "True or gone" faults follow (COPY-RULES.md:127-138):**
  - **The Haptics row.** Settings, Accessibility shows Haptics, "For your taps, and everything you earn." (`app/settings/accessibility/page.tsx:30`), and nothing plays. "Some devices don't support haptic feedback, including iPad" (https://developer.apple.com/documentation/corehaptics/preparing-your-app-to-play-haptics), and the row hides only for an iPad or Macintosh agent (`lib/haptics.ts:774`).
  - **Lite graphics (likely, unverified).** It turns itself on, because its rule is an iPhone agent under 2.5x (`lib/graphics.ts:51`), and Settings then says "On for this iPhone." (`app/settings/appearance/page.tsx:76`).
- **What CI sees.** The iPad simulator job (`.github/workflows/ios.yml:259-377`) photographs this window on every native push. The pictures are run artifacts, not in the repo, and the job asserts nothing about what is drawn.

### What 1.1 would show if only the device family flipped (the BEFORE set)

- **One centred 430pt strip on every iPad size and every screen** (`app/layout.tsx:158`, `mx-auto min-h-dvh max-w-[430px]`). It fills 52% of an 820 window, 42% of 1032 and 36% of 1180. `max-w-[430px]` is restated 30 times in `app/` and `components/`, and 430 appears on 67 lines across 35 files, counting CSS and comments.
- **Coloured grounds stop at the strip's edges, on white:** the room's night, the introduction's stages, the lesson and trait stages, Say it better and the plum sheet.
- **Bare bands on the first screen** (DESIGN.md's limit is 64):

  | Screen | 820x1180 | 1032x1376 |
  |---|---|---|
  | Today | 245 | 441 |
  | Glance | 323 | 519 |
  | Settings | 326 | 522 |
  | Hostile | 275 | 471 |
  | Weekly boss | 672 | 858 |
  | Sign in | 641 | 827 |

- **Landscape at 1180x820.** Today scrolls and its foot falls under the bar, Lessons is 1941pt tall, and the 350pt tab capsule floats bottom-centre. The Premium sheet is a 430 plum strip rising from the bottom edge.
- **Narrow windows (under 600)** are the phone, pixel for pixel. Tall narrow ones bring back bands: Today 228 and the glance 323 at 375x1180.

### What an iPad user sees in 1.1

- **Full screen, portrait (744 to 1032 wide).** One centred column, 640 or 760 wide, with stages and celebration grounds painted to the window's edges. The tab bar is a glass capsule at the top. The display numbers, the topic and Demos grow, body type does not, and sheets open as centred panels.
- **Full screen, landscape (1133 to 1376 wide).** Two panes on a 12-column grid: Today's card beside its figures and doors, the glance's score beside Demos, the recorder's card beside Record. Lessons is a three-column grid with Up next as its first cell.
- **A window under 600 wide** (Slide Over, a third, half of an 11-inch) is the phone, unchanged.
- **Haptics:** none, and no Haptics row, because the agent says iPad (5.6).

### The contact sheets

All in `/tmp/claude-0/-home-user-ethos/ac48bec4-7cf9-5e1f-9ede-55af1e9b0655/scratchpad/ipad/`:
- **BEFORE**, 7 screens at 4 sizes: `before/sheet.jpg`, and per size `before/sheet-820x1180.jpg`, `before/sheet-1180x820.jpg`, `before/sheet-1032x1376.jpg`, `before/sheet-375x1180.jpg`.
- **The screen map's sheets**, 33 screens at 8 sizes: `sheet-820-a.jpg`, `sheet-820-b.jpg`, `sheet-1024.jpg`, `sheet-land.jpg`, `sheet-narrow.jpg`, `sheet-extra.jpg`.
- **MOCKS**, before beside after for Today, the glance, Lessons and Premium: `mock/sheet-1180x820.jpg`, `mock/sheet-820x1180.jpg`.
- **Keep them.** The scratchpad can be cleared, so WP0's first commit copies these sheets, the cameras (`tools/cam.mjs`, `ipad-cam.mjs`) and `tools/mock.css` into `docs/look/ipad/before/` and `docs/look/ipad/mock/`.

## 2. Decisions for Timothy

If Timothy says nothing, the recommendation stands.

### D1. Universal app in 1.1, or later

- **Options:**
  - (a) **Universal in 1.1.**
  - (b) **Later** (1.2 or beyond). 1.0's iPads keep the compatibility window, and only its two faults are fixed (WP6).
  - (c) **The wide layout on the web only** (flag at `all`). iPad Safari and desktop get it, and the app stays iPhone only: no door, but app users on iPad gain nothing.
- **Recommendation: (a).** The layout work is mostly web and reversible until release. App Review already tests iPhone apps on iPads: a 2.1 rejection was reported on an "iPad Air 11-inch (M3), iPadOS 26.2.1" (https://developer.apple.com/forums/thread/815079). Guideline 2.4.1: "iPhone apps should run on iPad whenever possible" (https://developer.apple.com/app-store/review/guidelines/).
- **Cost:** all of section 7, and the one-way door at release (section 0, item 5): every later version is tested on iPad too.

### D2. Landscape on iPad, and whether iPhone stays portrait

- **Options:**
  - (a) **iPad in all four orientations, iPhone portrait only.**
  - (b) **iPad portrait only.** This needs `UIRequiresFullScreen`, deprecated in iPadOS 26 and "ignored in a future release" (https://developer.apple.com/documentation/technotes/tn3192-migrating-your-app-from-the-deprecated-uirequiresfullscreen-key). Without it the upload may be refused with ITMS-90474 (whether Xcode 26.6 enforces that is unknown), and iPadOS 26 windows take any shape anyway.
  - (c) **Landscape on iPhone too.** No: #645's reason holds, since a landscape phone leaves the recorder, the bar and the sheets about 390pt of height.
- **Recommendation: (a).** Split #645: it stays for the iPhone (`UISupportedInterfaceOrientations`) and is lifted for the iPad (`~ipad`), logged in DECISIONS. Xcode 26 already warns "Support for all orientations will soon be required" (https://developer.apple.com/forums/thread/810952).
- **Cost:** every screen needs a landscape layout (section 4), and the gates gain landscape legs.

### D3. Tab bar or sidebar at regular width

- **Options:**
  - (a) **Today's glass capsule moves to the top at 600 and wider.**
  - (b) **A leading sidebar from about 960 wide**, the bottom capsule below that (the screen map's proposal).
  - (c) **The bottom capsule everywhere**, as today.
- **Recommendation: (a).**
  - HIG Tab bars: on iPadOS "The system displays a tab bar near the top of the screen", and "Prefer a tab bar for navigation" (https://developer.apple.com/design/human-interface-guidelines/tab-bars). HIG Sidebars: "A sidebar requires a large amount of vertical and horizontal space" and "Consider using a tab bar first" (https://developer.apple.com/design/human-interface-guidelines/sidebars).
  - Ethos has five flat tabs and no second level, so a sidebar would spend about 320pt of every landscape grid on five rows. The Layout page's "switch from a tab bar to a sidebar" (https://developer.apple.com/design/human-interface-guidelines/layout) is a "consider", not a rule, so (a) is no review risk.
- **Cost:** (a) sits inside WP1. (b) adds a second navigation component, a 320pt rail in every landscape grid, new focus and keyboard rules, and a sidebar in every look leg. (c) costs nothing but leaves a phone tell on the first thing a reviewer sees.

### D4. Ship with paywall v2, or after it

- **Options:**
  - (a) **After.** 1.0.1 carries paywall v2 (docs/paywall-v2/plan.md section 6), then 1.1 carries iPad.
  - (b) **Together, as 1.1.** One review, but a rejection of either holds both, the trial offer's live window before approval (that plan's R1) runs longer, and the notes carry two features.
  - (c) **iPad first.** This delays the trial Timothy said ships "next release" (#764).
- **Recommendation: (a).** Paywall v2's `new-shell` gate is "1.0.1 or later" (`.claude/worktrees/pv2-w0/lib/app-money.ts:105-110`), so 1.1 inherits v2 with no change. The iPad branch builds on paywall v2's wave 0, which holds `shellVersion` and `versionAtLeast` (`.claude/worktrees/pv2-w0/lib/native.ts:75-95`), and merges to main after paywall v2 does.
- **Cost:** two reviews, so iPad reaches the store about one review cycle (a week or so) later than in (b).

### D5. Which iPad screenshots

- **Apple's rules.** A 13-inch set is "Required if app runs on iPad": 2064x2752 or 2048x2732 portrait (or the landscape twins), one to ten shots (https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications). More than half must show "the app in use on that device" (https://developer.apple.com/help/app-review/guideline-reference/2-3-3-screenshots). The 11-inch and older sizes fall back to the 13-inch set.
- **Options:**
  - (a) **Eight portrait frames retelling v6's stories** (DECISIONS #762: Pushback, Says who?, Fact-checked, fillers timestamped, the score out of 1000, Say it better, the 45 lessons, the streak), each captured on the iPad layout at 1032x1376 at 2x, in v6's navy frame.
  - (b) **Five frames:** the first three stories, the glance and Lessons' grid.
  - (c) **Landscape frames.**
- **Recommendation: (a).** The page reads the same on iPhone and iPad, and every frame is a real iPad capture.
- **Cost:** about 2 agent hours in WP7, plus 20 minutes of Timothy's look.

### D6. Today in landscape (small; it reorders #500's stack)

- **Options:** (a) keep #500's order down the right pane, the two doors and then the figures; (b) **the figures at the top of the right pane**, level with the card's head, and the two doors at its foot, level with Start.
- **Recommendation: (b).** The two things you can tap share Start's line, and the figures read as the card's readout. The ground between them is held to 64 by setting the figures at `num-xl` (72). The mocks found about 250pt of ground with (a) and 150 with (b) at their first sizes. Portrait keeps #500's order.
- **Cost:** none beyond WP3.

### D7. Mac availability (small; App Store Connect only)

- **The facts.** "iPhone and iPad Apps on Apple Silicon Mac" is on by default (https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/manage-availability-of-iphone-and-ipad-apps-on-macs-with-apple-silicon/). After 1.1, Macs would run an iPad build nobody has tested there. Ethos's current setting is unknown.
- **Recommendation:** turn it off before 1.1 is submitted (reversible), and look at a Mac in a later version.
- **Cost:** two minutes in App Store Connect.

## 3. The design system for regular width

### 3.1 Size classes and breakpoints

HIG: "Determine layout based on size classes, not device type or orientation" (https://developer.apple.com/design/human-interface-guidelines/layout). The page cannot read UIKit's size class, so CSS widths stand in for it.

| Class | Rule, inside `:root[data-regular]` | Covers | Layout |
|---|---|---|---|
| Compact | width under 600 | every iPhone; Slide Over; a third, or half of an 11-inch (590); any small window | the phone, unchanged, byte for byte |
| Regular | width 600 and up, not Wide | mini portrait 744; 11-inch portrait 820 and 834; 13-inch portrait 1024 and 1032; half of a 13-inch (about 683) | one centred column |
| Wide | width 960 and up, and width over height | every iPad landscape (1133 to 1376); large Stage Manager windows | two panes |

- **Sheets** centre only when the window is also 600 or more tall. A short window keeps bottom sheets at the column's width.
- **Sizes to gate** (from third-party tables; confirm in Xcode's simulators): 744x1133 (mini), 820x1180 (iPad, Air 11"), 834x1210 (Pro 11"), 1032x1376 (Pro 13"), each in landscape too, plus 375x1180 and 320x900 for tall narrow windows.

### 3.2 The gate attribute and the variants

- **The attribute.** A head script, beside the text-size script, sets `<html data-regular>` before first paint, only when `regularHere(navigator.userAgent, mode)` is true (new `lib/regular.ts`).
- **The modes**, from `NEXT_PUBLIC_REGULAR_LAYOUT`: unset is off everywhere; `new-shell` is on only where `versionAtLeast(shellVersion(ua), "1.1")`; `all` is on everywhere, browsers included.
- **Why an attribute and not just a media query.** The 1.0.x shells, 1.0.1 and every browser must keep today's layout at any width. The web deploy is the app (`capacitor.config.ts:16`), so width alone must never switch the layout.
- **Two Tailwind v4 block variants in `app/globals.css`.** `regular:` is `:root[data-regular] &` inside `@media (min-width: 600px)`. `wide:` is the same inside `@media (min-width: 960px) and (orientation: landscape)`. Plain CSS uses the same two wrappers. No regular-width rule exists outside them, so compact cannot change.

### 3.3 Content widths and grounds

| Token | Value at regular | Who |
|---|---|---|
| `--col` | 430 at compact (today's cap); at regular, the page's choice below | the layout wrapper (`app/layout.tsx:158`) and every restated 430 |
| `--col-read` | `min(100% - 80px, 640px)`, **the default** | Settings and its pages, the auth page, Log, a stored recording, About, Privacy, Terms, the recorder, any page that names nothing |
| `--col-wide` | `min(100% - 80px, 760px)` | Today, the glance, Lessons, You, Practice, the boss, Hostile |
| `--col-split` | `min(100% - 96px, 1084px)`, 12 columns, gutter 48, gap 48 to 72 | every wide (landscape) layout |

- **Choosing a width.** A page names its width with `data-col="read" | "wide" | "split"` on its first element, and the wrapper reads it through `:root:has([data-col=…])`. The server's HTML is right at first paint, so nothing flashes.
- **Why a default.** A page that names nothing still gets the 640 read column, so no screen can stay a 430 strip (the 4.0 risk).
- **Full-bleed grounds.** A coloured ground paints the window, not the column: the page marks it with `data-ground="<token>"`, and `:root:has([data-ground])` sets `html`'s background. This covers the room's night, the introduction's stages, the lesson, trait and unit stages, the streak moment, Say it better's stage and the recorder's warm ground.
- **`vw` needs a cap.** On an iPad, `vw` is the window, not the column, so any `vw` inside the column needs one (21 uses in 5 files today).

### 3.4 Navigation

- **Compact:** today's bottom capsule, its swipe, `--nav-clear` and fade, unchanged.
- **Regular and wide: the top capsule.**
  - Same glass, sliding well and drag. 52 tall, mark and word side by side (mark 20, word 14), 560 wide from 760 up. From 600 to 759 it shows marks over words at about 392 wide (not mocked; WP1's look loop decides).
  - It sits 2 under the top safe area and shares its row with the screen's leading and trailing items: Today's picture coin and streak chip, back chevrons, the gear.
  - On a tab root the collapsed bar title steps aside, because the capsule already says where you are. The 34/800 large title starts under the row.
  - It hides where it hides today (`components/Nav.tsx:99-138, 169-171`).
- **What else changes at regular.** The bottom fade (`.nav-dock::before`) goes. `--nav-clear` becomes 40 plus the bottom safe area (`app/globals.css:1187-1188`). The toast stays bottom-centre, 24 above the safe area (`:7754-7763`). Today's `--rows-end` (734, `:7184`) and `.home-foot` re-anchor.
- **The tab swipe is compact only.** `components/TabSwipe.tsx:491` reads `window.innerWidth`, its stand-in pictures are phone-width (`lib/tab-stand-in.ts`), and iPadOS has no habit of paging between tabs.
- **Keys.** ⌘K and the digits 1 to 5 stay (`components/CommandMenu.tsx`; `lib/keys.ts:8-11` already reads an iPad keyboard).
- **No sidebar in 1.1 (D3).** Demos never stands in a rail, which retires STATE.md:211's "side rail with Demos and the streak": it would make him furniture.

### 3.5 Type and Demos

- **Text sizes do not grow with width, because iPadOS uses the same text sizes as iPhone.** Body, rows, labels and titles keep their sizes; the 11 floor and the tracking rules are unchanged. Only display sizes grow:

  | Element | Compact | Regular and wide |
  |---|---|---|
  | Today's topic | 40 (`min(40px,10.2vw)`) | 60, long 48, longer 40 |
  | Glance number (new token `num-display`) | 72 | 112 |
  | Today's foot figures | `num-s` | 56 (`num-hero`); 72 in wide (D6) |
  | Recorder topic, at rest and ready | 26 and 40 | 34 and 60 |
  | Recording clock | 72 | 112 |
  | Streak count | 72 to 160 | up to 200 |

- **DESIGN.md:25 holds.** It says sizes "are never restated for a larger text setting", and that a display hero "is sized to the screen". Growing display sizes with the window is that clause. No page zoom is used for width (log one line).
- **Demos.** Only where he already stands, one per screen, capped at 320, because the idle clip is 640px a frame (`components/DemosClip.tsx:24-27`). DemosArt is passed his real size, so it picks the 768 cut (`components/DemosArt.tsx:83-86`). Sizes: the introduction up to 260, listening up to 240, the glance and Hostile up to 320. In two panes he stands in the right pane, under his bubble.

### 3.6 Sheets

- **The form sheet** (regular, and 600 or more tall). Centred, 540 wide, radius 20 (the existing sheet radius), at most `100svh - 96px` tall, on the dimmed scrim. HIG: "Prefer using the page or form sheet presentation styles in an iPadOS app … centering its content on top of a dimmed background" (https://developer.apple.com/design/human-interface-guidelines/sheets).
- **Behaviour.** No grabber. A swipe down, the scrim and Escape close it as one exit (#445). The drag maths are measured to the panel, not the window (`components/ui/Overlay.tsx:836, 872`). It enters from 40 below centre on the sheet spring with a fade, and reduced motion fades it.
- **Every number** (`components/rep/WholeRecording.tsx:54, 93`) becomes a page sheet, 720 wide and 48 from the top, in portrait and landscape.
- **The Premium sheet** stays plum and is the only plum on screen. Subscribe and the price stay on its first screen at every size (check-app-money).
- **Anchored popovers** (the word sheet, the tactic, the hour picker) are not in 1.1; they stay form sheets.

### 3.7 Two panes (wide)

- **The split.** The left pane holds the thing (the card, the score, the stage, the list). The right pane holds the measure, or what you do with it. The one tap stands at the foot of the pane it acts for.
- **The rules still hold:** one `elev-2` per screen, one filled tap, no card in a card. Bands are measured per pane, at 64, and a rule (a door's hairline) spans its own pane.
- **FooterShelf docks only at compact.** At regular and wide the tap stands with its content (`components/ui/FooterShelf.tsx`).

### 3.8 Narrow windows

- **Under 600 wide, every rule is today's.** The 390 gates and the 375 and 320 windows run today's CSS. The shell asks iPadOS for a minimum window of 375x667 (5.3), but that is best effort, so 320 must still work, and it does.
- **Tall narrow windows** (375x1180, 320x900) reopen bands over 64. In 1.1, check-gaps reports them and does not fail them, because raising the phone's caps at those heights would also move a 440x956 Pro Max. Log one line.

### 3.9 Text size on an iPad (a real defect)

- **The fault.** `lib/text-size.ts:97, 157` take `Math.min(screen.width, screen.height)`, the screen and not the window, and never read it again. On an 820 iPad with body text at 21pt (zoom 1.235), a 375 window lays out at about 304, under `MIN_LAYOUT_WIDTH` 320 (`:43`).
- **The fix.** Read the window's width at boot, and on an iPad cap the zoom at 375 / 320 ≈ 1.17, so the smallest window the shell asks for still lays out at 320 or more. The viewport tag is still never changed on a running page (#451).

### 3.10 Where the three reports disagreed, and what this plan takes

| Question | Screen map | Design direction | This plan, and why |
|---|---|---|---|
| Navigation | sidebar from about 1024 | top capsule | Top capsule (D3): HIG prefers tab bars, and there are five flat sections |
| Two panes from | 1024 wide | 960 and landscape | 960 and landscape. Portrait 13-inch (1032) stays one column, so a column never becomes two by width alone |
| Settings | split like iPad Settings | one 600 column | One `--col-read` column in 1.1. A split needs `lib/back.ts` and check-nav to learn panes: 1.2 |
| Lessons and Log | list and detail | grid; stage and ledger | Grid, and stage beside ledger (both mocked). No list and detail in 1.1: back retracing (#442) and tab places (#443) would need a second meaning |
| Sheet radius and height | 20, 85% | 28, `100svh - 96` | 20 (the token that exists, held by `lib/corners.test.ts`) and `100svh - 96` |
| Every number | form sheet or right pane | page sheet 720 | Page sheet: the glance keeps one door (#427) |
| "Bigger type" in B | conflicts with DESIGN.md:25 | display sizes only | Display sizes only; DESIGN.md:25's own clause covers it (3.5) |
| Demos at regular | about 240 to 260 | cap 320 | Cap 320, with sizes per screen (3.5) |
| User agent | unknown | unknown | Set mobile content mode, and prove it with the probe (5.4) |
| Today landscape | card left, rows right | figures on top | D6 (b), for Timothy |

## 4. Screen by screen

**Treatments:** A stays as it is; B a wider column with display sizes up; C two panes; D bespoke. Every screen not listed is A, because it already centres in the window or fills it: the splash, auth callback, Google taken, delete goodbye, 404 and error, the offline page, Calibrate (not in the app), `/workbench`, `/active`, `/tester`.

**The first five minutes (WP3 and WP4)**

| Screen | Portrait (regular) | Landscape (wide) | Files | Risk |
|---|---|---|---|---|
| The room | D: art covers the window; the door's words and taps a 560 group, bottom-centre | D: own crop, from widened art. Fallback: art at window height on `--room-deep` | `components/room/Room.tsx`, `RoomArt.tsx`, `art/room.module.css:18-25`, `art/geometry.ts:4-10`, `app/globals.css:8186-8200, 8511` | The interviewer at x 100 to 800 of 900 is cropped at 3:4; tilt maths on a new box |
| Sign in, up, forgot, reset | B: the card 440 wide, centred in the visual viewport | same | `components/AuthForm.tsx:702` | A centred card under the keyboard: it centres in `visualViewport` |
| Introduction, steps 1 to 7 | B: 560 column, stage full-bleed, Demos up to 260 | B, the stage centred | `app/welcome/page.tsx:552, 669, 760, 806, 1045`, `components/LessonScreen.tsx:663, 1499` | The carousel swipe at a wider width; check-onboarding and look-welcome legs |
| Pact | A; the hold leads on iPad | A | `components/ShakePact.tsx:47-48, 209, 229` | Shaking a 13-inch iPad: the hold is the way |
| Today | B: card takes the free height, topic 60, object 240, doors two-up | C: card 7/12; the right 5/12 has figures over doors (D6) | `app/page.tsx:617`, `components/home/*`, `app/globals.css:6434-7210` (`:6531`, `:7184`) | `--rows-end` 734 maths; the roulette at 60 |
| Recorder, idle and ready | B: 640 column; card cap raised (about 760); glyph box up to 320; Record 24 under the tactic | C: card on the left at full height; tactic, Record and the line under it on the right | `app/rep/page.tsx:2532, 2620-2621`, `components/rep/TopicCard.tsx`, `TipStrip.tsx`, `lib/rep-screen.ts` | Record must stay on the first screen at every size |
| Recording | B: clock 112, trace across the column, Demos 240 | C: same split | `app/rep/page.tsx:293, 2763-2958`, `components/rep/DemosHears.tsx:176` | A rotation mid-take (5.3) |
| AI consent after Stop | form sheet | form sheet | `components/AiConsentGate.tsx:123-170, 239` | Its Privacy link opens the browser sheet (5.5) |
| Wait after Stop | B | B | `components/rep/ScoringStage.tsx:84-189` | low |
| Glance | B: score, Demos up to 320, door and a 420 tap as one centred group | C: score, earned line, door and tap left; Demos and his line right | `components/RepResult.tsx:1112-1128, 1895-2105`, `app/rep/page.tsx:3270, 4462`, `lib/glance.ts` | look-glance's bands and word ceiling are tuned for phones; sound and haptic times are unchanged |
| Every number | page sheet 720 | page sheet 720 | `components/rep/WholeRecording.tsx:54, 93` | low |
| Reminder ask (sheet) | form sheet | form sheet | `components/rep/ReminderAsk.tsx:245-259, 459` | low |
| Streak moment | D-lite: ground full-window, flame cap 480, count up to 200 | same; flame cap by height | `components/StreakMoment.tsx:305`, `app/globals.css:8721-8870` (`:8776`, `:8812`) | look-streak bands at iPad sizes |
| Since day one, save wall | B, 640 | B | `app/rep/page.tsx:4709-4845`, `components/ComparisonCard.tsx`, `app/globals.css:8870-9100, 9328` | The stage's tall branch |
| Premium (StoreKit, v1 and v2) | form sheet 540 | form sheet 540 | `components/Paywall.tsx:629-634`, `lib/paywall-head.ts`, `components/premium/AppSheetV2.tsx` (paywall v2) | Price and Subscribe on the first screen; v2 must use the tokens |
| Settings, Account, Plan | B: `--col-read` | B | `app/settings/page.tsx:114`, `components/settings/Rows.tsx:19` | Delete and Restore unchanged |

**The tabs and the rest (WP5)**

| Screen | Portrait (regular) | Landscape (wide) | Files | Risk |
|---|---|---|---|---|
| Lessons | B: two-column grid, Up next as cell one | C: three columns (3x2, no holes) | `app/lessons/page.tsx:123`, `components/ui/HeroStage.tsx` | "Carry on" crowds the chevron in a 340 cell (seen in the mock) |
| A lesson | B: stage capped about 520, glyph up to 240 | C: stage left; list and Start right | `app/lessons/[id]/page.tsx:133, 173-175` | FooterShelf off at regular |
| Trait page, unit intro | B | B | `app/practice/[trait]/page.tsx:492-530`, `app/lesson/[unit]/page.tsx:136` | Ring stays capped at 320 |
| Practice | B: tiles three across | B: four across | `app/games/page.tsx:296, 396-466` | The free and Premium sections |
| Weekly boss | B: stage takes the height (#368) | C: stage left; Your pick and Start right | `app/boss/page.tsx:246, 273, 440, 466` | 672 to 858 of bare ground today |
| Hostile Q&A | B: `--col` replaces `min(100vw,430px)`; Demos up to 320 | C: claim card left, Demos right | `app/hostile/page.tsx:640, 680-683, 947-950` | Demos is sized by `cqw` |
| Q&A, Speed rush, Interview | as the recorder | as the recorder | the recorder's files, `LevelControl` | as the recorder |
| Log, Daily and Games | B: stage over a 640 ledger | C: stage left, ledger right | `app/history/page.tsx:233`, `components/log/*` | low |
| A stored recording | B, 640 | B | `app/rep/[id]/page.tsx:289` | a long scroll |
| You | B: two columns (Say it better and identity, then traits and road) | C, the same | `app/you/page.tsx:613, 779, 1370-1373` | One `elev-2` rule |
| Say it better, its test | B, 640, Variety stage full-bleed | B | `app/say/page.tsx:153`, `app/say/test/page.tsx:302, 370, 398, 427` | The undo toast's place |
| Shop | B: pose grid three to four across | same | `app/shop/page.tsx:192` | low |
| Upload | B | B | `app/upload/page.tsx:168` | low |
| About, Privacy, Terms | B: 640 reading measure | same | `app/(marketing)/about/page.tsx:81`, `privacy/page.tsx:118`, `terms/page.tsx:31` | low |
| Every other sheet (word, swap, support, trait, picture, manage, PremiumHave, command) | form sheet | form sheet | `components/WordSheet.tsx:82-86`, `say/SwapSheet.tsx:61`, `SupportSheet.tsx:31, 34`, `premium/ManageSheet.tsx:100, 300`, `premium/PremiumHave.tsx:29, 32`, `picture/PictureChoices.tsx:107, 110`, `CommandSheet.tsx:35` | Each restates 430: the token |

## 5. Native and CI

### 5.1 Device family, behind a switch

- **The project.** Today `ethosProject` writes `TARGETED_DEVICE_FAMILY = 1` over Capacitor's `"1,2"` (`scripts/ios-plist.mjs:148-160`). It becomes `ethosProject(pbxproj, { universal })`: `"1,2"` when `universal`, `1` otherwise, as today. `scripts/ios-setup.mjs` sets `universal` from `ETHOS_UNIVERSAL=1`.
- **The workflow (`.github/workflows/ios.yml`).** The `release` boolean (`:26-31, 46`) becomes a `version` choice (0.6, 1.0.1, 1.1) plus a `universal` boolean that defaults to false. A first step fails when `universal` is on with a version under 1.1. A push to main never builds universal.
- **The archive's assertions** (`:139-149`): `UIDeviceFamily` is `(1)` with universal off and `(1, 2)` with it on. A forum answer says a plugin can add iPad to a project that says iPhone only, so read the built plist (https://developer.apple.com/forums/thread/852872).
- **The agent follows the build.** `appendUserAgent` (`capacitor.config.ts:26`) becomes `` `EthosApp/${process.env.APP_VERSION ?? "1.0"}` ``, so a 1.0.1 build says 1.0.1 and a 1.1 build says 1.1. Pin it in `lib/ios-plist.test.ts:233` and `lib/native.ts:27`. This replaces paywall v2's hand edit at its release step 3, if that has not landed first.
- **Version numbers.** After 1.0.0's approval, uploads at 0.6 are expected to be refused (ITMS-90062, https://developer.apple.com/forums/thread/759988), so universal builds are 1.1.

### 5.2 Info.plist and orientation keys

| Key | iPhone-only build (unchanged) | Universal 1.1 |
|---|---|---|
| `UIDeviceFamily` (from the project) | 1 | 1, 2 |
| `UISupportedInterfaceOrientations` | Portrait | Portrait (iPhone stays portrait, D2) |
| `UISupportedInterfaceOrientations~ipad` | Portrait | Portrait, PortraitUpsideDown, LandscapeLeft, LandscapeRight |
| `UIRequiresFullScreen` | absent | absent (deprecated, TN3192; do not add) |
| `UIApplicationSupportsMultipleScenes` | false (template) | false: one window, one recorder, one web view |
| `UILaunchStoryboardName` | present | present (TN3192: required with the iOS 27 SDK) |
| App icon | one 1024 universal image | unchanged: Xcode makes the iPad sizes (https://developer.apple.com/documentation/xcode/configuring-your-app-icon) |

- **Orientations.** `ORIENTATIONS` (`scripts/ios-plist.mjs:120`) splits into `PHONE_ORIENTATIONS` and `PAD_ORIENTATIONS`; the `~ipad` key takes all four only when universal. ios.yml's check (`:142-149`) inverts for universal runs (iPhone key portrait only, `~ipad` all four). `lib/ios-plist.test.ts:105-116, 152-154` test both modes.
- **The launch screen.** Its centring was measured only on phones (`native/ios/App/App/Base.lproj/LaunchScreen.storyboard:2-10, 37-38`). Look at its hand-over to the web splash on 13-inch, in both orientations and in a window.

### 5.3 iPadOS 26 windows

- **Rotation.** Capacitor's `setScreenOrientationDefaults` reads only `UISupportedInterfaceOrientations` (`node_modules/@capacitor/ios/Sources/Capacitor/CAPBridgeViewController.swift:205-227`), which stays portrait. So override `supportedInterfaceOrientations` in `EthosBridgeViewController` (`native/ios/App/App/CapacitorView.swift:28`): `.all` for the pad idiom, `.portrait` for the phone. That is two lines, and rotation no longer depends on how Capacitor reads the keys.
- **Minimum window.** Ask for 375x667 through `view.window?.windowScene?.sizeRestrictions` (https://developer.apple.com/documentation/uikit/uiscenesizerestrictions), from `EthosBridgeViewController`, not from a scene delegate (which can take URL delivery from `.onOpenURL`). Apple calls it best effort (https://developer.apple.com/forums/thread/802069).
- **Window controls.** In a window, iPadOS 26 puts its close, minimise and full-screen controls at the top leading corner (https://developer.apple.com/design/human-interface-guidelines/windows; WWDC25 208, https://developer.apple.com/videos/play/wwdc2025/208/). That is where every BackLink chevron sits (`app/globals.css:5087-5100`).
  - Whether WKWebView's `env(safe-area-inset-top)` clears them is **unknown**; the probe measures it.
  - If it does not, the controller reads `layoutGuide(for: .margins(cornerAdaptation: .horizontal))` and writes its leading inset to a CSS variable, `--window-lead`, which `.screen-bar` and the BackLink row add (https://developer.apple.com/forums/thread/790994).
- **Rotation during a take.** No orientation lock in 1.1. The device pass rotates during a recording. If the take or its trace breaks, the shell requests `prefersInterfaceOrientationLocked` from Record to Stop (https://developer.apple.com/documentation/uikit/uiviewcontroller/prefersinterfaceorientationlocked).

### 5.4 User agent and content mode

- **The default.** A universal web view defaults to "Recommended": mobile on iPad mini and iPhone, desktop on other iPads (https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/API/Cocoa/WKWebpagePreferences.h).
- **What desktop mode does.** It sends a Macintosh agent with `navigator.platform` "MacIntel". It **ignores the meta viewport**, which is how `lib/text-size.ts:15-22, 63-65` sets text size (#451). With resizable windows it stays desktop even at 375pt (`isDesktopClassBrowsingRecommended`, https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/WebPageProxyIOS.mm).
- **Set `ios.preferredContentMode: "mobile"`** in `capacitor.config.ts` (a Capacitor 9 key, `CAPInstanceDescriptor.swift:114`, `CAPBridgeViewController.swift:142-149`). The agent should then read `(iPad; CPU OS …) … Mobile/15E148 EthosApp/1.1`. That is expected, and the probe confirms it.
- **What holds in either mode.** `isNativeApp` asks the bridge (`lib/native.ts:39-45`); `inEthosShell` reads `/\bEthosApp\//` (`lib/native.ts:63`); `videoOffered` stays false (`lib/pose-client.ts:94-95` catches iPad, and Macintosh with touch); the Haptics row hides (`lib/haptics.ts:774`); Lite stays off (`lib/graphics.ts:51` needs "iPhone").
- **The probe** (Debug builds only). After load, `EthosBridgeViewController` logs `navigator.userAgent`, `devicePixelRatio`, `innerWidth`, `innerHeight`, the computed `env(safe-area-inset-top)` and `html[data-regular]`. CI reads them with `xcrun simctl spawn <udid> log show`. It runs on 1.0's iPhone build too, which settles the 1.0 faults in section 1.

### 5.5 Browser sheets on iPad

- **Today.** Every external page opens with `presentationStyle: "popover"`: `lib/native-oauth.ts:152` (Google), `lib/native-shell.ts:148`, `components/AiConsentGate.tsx:239`, `components/Paywall.tsx:1047` (Apple's EULA). On a universal iPad that is a centred popover with no arrow and no set size, whose anchor does not follow a resize (`node_modules/@capacitor/browser/ios/Sources/BrowserPlugin/BrowserPlugin.swift:40-46`).
- **The fix.** A new `browserStyle()` in `lib/native-shell.ts` answers "fullscreen" on an iPad and "popover" elsewhere, and all four call sites use it.
- **Check on iPad as well:** `navigator.share` (`app/settings/data/page.tsx:84, 263`), the StoreKit purchase sheet, Manage subscription, and Sign in with Apple, which anchors on `webView.window`, so a window is fine (`native/ethos-native/ios/Sources/EthosNativePlugin/EthosNativePlugin.swift:61`).

### 5.6 Haptics on iPad, and the copy that must change

- **What the hardware does.** Core Haptics reports `supportsHaptics` false on every iPad (`CapacitorView.swift:114, 141-152`). The page marks the plugin absent (`lib/native-haptics.ts:121-125`), and the fallback plays nothing.
- **In 1.1.** The Haptics row hides on an iPad agent (`app/settings/accessibility/page.tsx:41, 97, 112`), and the section becomes Sound. Nothing more to do there.
- **The 1.0 fix** (WP6; a web change shipped after 1.0.0's approval, outside a review). Decide the row from the plugin's `capabilities().supportsHaptics`, which the 1.0.0 binary already registers (`CapacitorView.swift:37-40`), and keep the agent rule only where the plugin is missing. Decide Lite the same way, from the device and not from "iPhone" in the agent.
- **Copy that must change, so it stays true** (COPY-RULES.md:127-138):
  - `docs/native/app-review.md:24`: "Core Haptics on results and controls" becomes "Core Haptics on iPhone", and "the iPhone's microphone" becomes "the microphone". `:65` and `:250` mark Core Haptics iPhone only. `:187` ("The iPad's frame … sideways stays portrait") becomes the iPad leg in 6.4.
  - `app/settings/appearance/page.tsx:74-76`: "this phone" and "On for this iPhone." name the device the person holds, through a new `deviceWord()` ("phone" or "iPad").
  - `lib/apple-auth.ts:226`, `components/TermsBilling.tsx:108, 268`, `content/settings-help.ts:58, 114`, `app/rep/page.tsx:2986` and `lib/permission-help.ts:65` say iPhone to an iPad user. They read "the app", or `deviceWord()`.
  - **The sweep.** About 80 string literals in `app/`, `components/`, `content/` and `lib/` mention phone or iPhone. Topics and lessons about phones in general stay; WP6 sorts the rest, and `lib/device-word.test.ts` lists each one it kept.

### 5.7 The iPad simulator job

- **Today** (`ios.yml:259-377`). It builds the iPhone-only app, prefers an iPad mini, takes three pictures, asserts nothing and loads production. It stays as it is for iPhone-only runs (#644).
- **A new `ipad-universal` job.** It runs only when `universal` is on, on its own Mac, with a 30-minute limit.
  - **Devices:** iPad Pro 13-inch (M4 or M5); iPad Air 11-inch (M3), the reported review device; iPad mini, the one iPad where Recommended is mobile. Which the macos-26 image has is **unknown**; `:296-300` prints the list.
  - **Assertions:** the probe's agent holds `iPad` and `EthosApp/1.1`; `innerWidth` equals the window's width in points; once production's flag is `new-shell`, `data-regular` is present; the archive's plist matches 5.2.
- **Rotation and screenshots** come from a small XCUITest project, `native/ipad-ui-tests/`, which launches `com.speakethos.app` by bundle ID. It sets `XCUIDevice.shared.orientation` (https://developer.apple.com/documentation/xcuiautomation/xcuidevice/orientation) to portrait, landscape left, landscape right and back, saving an `XCUIScreen` shot of each (simctl has no rotate command). It stays out of the generated `ios/` project, because a new .swift file there needs pbxproj edits (`CapacitorView.swift:12-14`).
- **What the simulator cannot show.** It only ever loads production, so it proves the native side. The layout itself is proven on the fixture server (WP7).

### 5.8 Screenshots at 2064x2752

- **Store frames (D5).** A new `scripts/look-ipad-store.mjs` drives the fixture server at 1032x1376 with `deviceScaleFactor` 2, the app agent with `EthosApp/1.1` and an iPad platform, the shell stand-in that `scripts/look-native.mjs` uses, and `NEXT_PUBLIC_REGULAR_LAYOUT=all` in the fixture build. It writes each capture at 2064x2752 into v6's navy frame. These are real renders of the iPad interface; 2.3.3 bans only images that "misrepresent the app's actual interface".
- **Evidence for the review.** The `ipad-universal` job's XCUITest shots of the same screens in TestFlight 1.1, from the iPad Pro 13-inch simulator (1032x1376 at 2x, which is 2064x2752).
- **Order.** WP7 compares the two sets side by side before the store set is uploaded.

## 6. Rollout

### 6.1 The two switches

- **Native: the `universal` input of the Run workflow button.** It defaults to off, and a push to main never sets it. So no binary that 1.0.x users or App Review receive can carry iPad until someone chooses it.
- **Web: `NEXT_PUBLIC_REGULAR_LAYOUT`.** It is inlined at build, so a change is a Vercel variable plus a deploy, as paywall v2's flags are. Unset means off, `new-shell` means only shells reporting 1.1 or later, `all` means browsers too.
- **Why the web flag alone is enough.** A 1.0.x shell never matches `new-shell`, at any width. The 1.1 binary on an iPhone does match, but it never reaches 600 wide in portrait, so it draws the phone. This follows #631: the wide layout appears only in a build whose review notes name it.

### 6.2 Who sees what

| When | Native | Web flag | Who sees what |
|---|---|---|---|
| Now, until 1.0.0 is approved | Branch only; main's ios.yml untouched | Not on main | Everyone: today. TestFlight 1.1 builds from the branch may go to internal testers for the probe; they show the 430 strip |
| 1.0.0 approved; paywall v2 merged (its step 2) | Nothing yet | iPad web merged to main, flag unset, phone golden passing | Everyone: today, the same box for box at phone sizes |
| No build in review | ios.yml inputs, plist switch, agent from `APP_VERSION`, mobile content mode merged | unset | Unchanged: content mode does nothing on an iPhone or in a phone window |
| 1.0.1 decided | Run: version 1.1, universal on (TestFlight) | `new-shell` | TestFlight 1.1 on iPad: the iPad app. Everyone else: today |
| 1.1 submitted | the same build | `new-shell` | The reviewer: the iPad app. Store users: today |
| 1.1 approved (manual release) | Nothing | `new-shell` | Unchanged until Timothy releases |
| 1.1 released | Nothing | `new-shell`; `all` is a separate call (section 10) | 1.1 iPads: the iPad app. iPhones: today's layout |

### 6.3 Release steps (each on Timothy's go; WP7 prepares them)

1. **1.0.0 is approved.** Paywall v2 merges first, by its own steps.
2. **Merge the web packages.** Rebase the iPad session branch on main and run every gate (WP7's list). Merge the web packages to main with the flag unset, and deploy.
3. **Merge WP2's native and CI changes**, on a day no build is in review.
4. **Turn it on for TestFlight.** After 1.0.1 is decided, set `new-shell` and deploy, then Run the workflow with version 1.1 and universal on.
5. **Timothy's device pass** on his iPad, with TestFlight 1.1 (about 90 minutes):
   - **Settle the open questions:** the window controls, a floating keyboard over a field, ⌘K, a trackpad's hover.
   - **Rotate everything:** every first-five-minutes screen, during a recording, and Stage Manager down to the smallest window.
   - **The core flows:** the guest login, Continue with Apple, one recording with the consent sheet, the purchase sheet and Restore, Settings, Account and Delete.
   - **Install over the top:** 1.0.0 from the App Store, then TestFlight 1.1 over it. The session and settings should carry over (expected, untested).
6. **Turn off Mac availability (D7)**, and upload the 13-inch set (D5).
7. **Submit 1.1** with the note in 6.4, with "Manually release this version" ticked.
8. **On approval, Timothy releases.** The one-way door closes here.

### 6.4 The review notes

The 1.1 note (2.3.1(a) wants new features named "with specificity"):

> New in 1.1: Ethos runs as an iPad app, in every orientation and at any window size. On iPad the tab bar is at the top, landscape shows two panes, and sheets open in the centre. iPad has no haptics, so on iPad Settings, Accessibility shows Sound only. To see it: on an iPad, sign in with the demo account, record once from Today, then rotate the iPad on the results.

Also edit `docs/native/app-review.md`: `:24`, `:65` and `:250` as in 5.6; `:38`'s test line names the iPad model; and `:186-187`'s iPad legs become rotation on Today, the recorder and the results, a window at half and at a third, and the purchase sheet.

### 6.5 App Store screenshots

- **Upload** the 13-inch set from 5.8: portrait, eight frames (D5). The 11-inch and older sizes fall back to it, and the iPhone sets (#762) are unchanged.
- **Before uploading,** check the listing's description and subtitle for "iPhone". `listing.md` is not in this checkout: unknown.

### 6.6 Rollback

- **Before 1.1 is released** (the door is open). Unset the flag and deploy, and 1.1 shells show today's column again. Or submit 1.1, or any later version, with universal off: the store still holds an iPhone-only version, so QA1623 allows it.
- **A broken screen after release.** Revert that page's `regular:` and `wide:` rules on main and deploy. The page falls back to the 640 read column, never the 430 strip. Every package keeps its CSS in its own block (WP0), so a revert is one block.
- **A broken layout everywhere.** Unset the flag and deploy. iPads then show the phone column in a full window: it works, and the next review carries the 4.0 risk.
- **A broken binary** (rotation, the probe's faults): a 1.1.1 with the fix, asking for an expedited review if it blocks recording.
- **iPad itself cannot be removed after release** (QA1623, https://developer.apple.com/library/archive/qa/qa1623/_index.html; error 409 in https://developer.apple.com/forums/thread/852260).

## 7. Work packages for the build workflow

### Shared for every package

- **Branching.** One iPad session branch, cut from paywall v2's session branch (`wt-pv2`) after its wave 0, which holds `shellVersion` and `versionAtLeast`, and rebased on main once paywall v2 merges. Each package works in its own worktree off the session branch and merges only into it. **Nothing merges to main before 1.0.0 is approved, and nothing merges while any build is in review.**
- **The phone golden** (WP0) passes on every package, with the flag unset and with `all`: every visible element's box (rounded to 0.5pt), font size and colour, on 28 screens, at 320x568, 390x844 and 430x932, light theme, reduced motion.
- **The existing gates.** Every existing look and check script still passes at phone sizes, with no count worse than the base build run the same way (STATE.md:234 lists the twelve older misses that are the base). Run them against a production build with `NEXT_DIST_DIR=.next-build` on its own port, one at a time (STATE.md:240).
- **CSS ownership.** Each package writes its regular-width CSS only in its own marked block of `app/globals.css`; WP0 places the blocks before the corner-shape `@supports` block. Each call no doc covers gets one line in DECISIONS.
- **Look loop shots.** 820x1180, 1180x820, 1032x1376, 744x1133 and 375x1180 in light and dark, plus 390x844 to show nothing moved, via `scripts/look-ipad.mjs` into `docs/look/ipad/<package>/`. A frame strip (0, 80, 160, 240, 400ms) for anything that moves.

### Waves

| Wave | Packages | Notes |
|---|---|---|
| 0 | WP0 | The switch, the tokens, the golden |
| 1 | WP1, WP2 in parallel | WP1 is web, WP2 native and CI; their files don't overlap |
| 2 | WP3, WP4, WP5, WP6 in parallel | Screens and truths; each owns its files and its CSS block |
| 3 | WP7 | Integrate, gate, the store set, release prep |

### WP0. The switch, the column token and the phone golden (wave 0)

- **Files:** `lib/regular.ts` and `lib/regular.test.ts` (new); `app/layout.tsx` (the head script; `:158` to `max-w-(--col)`); `app/globals.css` (tokens, variants, the four empty blocks, `.swipe-clip` `:1405-1415`, `.toast-dock` `:7754-7763`); the 30 `max-w-[430px]` sites; `components/Nav.tsx:380`; `app/hostile/page.tsx:680, 947`; `lib/column.test.ts` (new); `scripts/check-phone-golden.mjs` and `scripts/golden/phone-layout/*.json` (new); `scripts/look-ipad.mjs` (new, from the design camera); `docs/look/ipad/before/` and `docs/look/ipad/mock/`.
- **First commit, on the untouched base:** the golden, and the before and mock sheets.
- **Contract:** `regularMode(v: string | undefined): "off" | "new-shell" | "all"`; `regularHere(userAgent: string, mode): boolean`; `<html data-regular>` set before paint; the `regular:` and `wide:` variants (3.2); `--col`, `--col-read`, `--col-wide`, `--col-split`; `data-col` and `data-ground` read through `:has()`.
- **Tests:** off is false everywhere. `new-shell` is false for `EthosApp/1.0`, `1.0.1` and every browser, and true for `EthosApp/1.1` and `1.2`. `all` is true everywhere. `lib/column.test.ts` fails on a literal 430 outside the tokens.
- **Gates:** `tsc`, `npm test`, the golden (off and `all`), check-gaps and check-today at phone sizes.
- **Done:** with the flag off nothing moves anywhere; with `all`, every page at 600 or wider sits in the 640 read column and nothing else changes.

### WP1. The shell at regular width (wave 1)

- **Files:** `components/Nav.tsx`; `app/globals.css` (the shell block, and the nav at `:4869-5050`); `components/TabSwipe.tsx`; `components/ui/Overlay.tsx` (`:233, 836, 872, 947-957`; sheet CSS `:1553-1620`); `components/ui/FooterShelf.tsx`; `components/ui/ScreenHeader.tsx`; `lib/text-size.ts` (`:97, 157`); `lib/page-ground.ts` (new, if `:has()` needs a helper).
- **Contract:**
  - The capsule at the top at regular (3.4); `--nav-clear` there is 40 plus the bottom safe area; the tab swipe is compact only.
  - `Overlay` picks its placement: bottom at compact or under 600 tall, otherwise `form` (540) or `page` (720, the new `variant="page"`). Gesture maths are measured to the panel.
  - FooterShelf docks at compact only. The text-size zoom on an iPad is read from the window and capped at 1.17.
- **Tests:**
  - Unit tests for placement and the zoom cap.
  - New legs in `scripts/check-sheets.mjs` and `scripts/check-sheet-touch.mjs` at 820x1180 and 1180x820: centred, swipe to close, scrim, Escape, focus returned.
  - `scripts/check-nav.mjs`: the top capsule, digits 1 to 5, ⌘K, the bar's hide rules. `scripts/check-swipe.mjs`: no swipe at regular.
  - `scripts/check-text-size.mjs`: a 375 window on an 820 screen, text size up two steps, lays out at 320 or wider.
  - `scripts/look.mjs` and `scripts/check-targets.mjs` gain a height parameter (both fix 844 today, `:92` and `:126`).
- **Look:** Today, Settings and the Premium sheet at the five sizes, plus the form sheet's entrance as a strip.
- **Done:** the golden passes, and the sheets and the capsule pass at iPad sizes.

### WP2. Native and CI (wave 1)

- **Files:** `scripts/ios-plist.mjs`; `scripts/ios-setup.mjs`; `lib/ios-plist.test.ts`; `capacitor.config.ts` (`preferredContentMode`, the agent from `APP_VERSION`); `lib/native.ts:27`; `native/ios/App/App/CapacitorView.swift` (orientations by idiom, `sizeRestrictions`, the Debug probe, `--window-lead` if needed); `.github/workflows/ios.yml` (inputs, assertions, the `ipad-universal` job); `native/ipad-ui-tests/` (new); `docs/native/ios.md`.
- **Contract:** sections 5.1 to 5.4 and 5.7. A run with universal off makes the same archive as today, apart from the agent's version.
- **Tests:** `lib/ios-plist.test.ts` in both modes, and a check on the agent string.
- **Gates (CI rounds):** a branch run with universal off (`UIDeviceFamily (1)`, both keys portrait); a run with universal on at 1.1 (`(1, 2)`, the `~ipad` key with all four, the job's shots in three orientations on three iPads, the probe's lines).
- **Done:** the probe's answers for 1.0's build and for 1.1 are written into `docs/native/ios.md`, settling every unknown in 5.3 and 5.4 that a simulator can settle.

### WP3. Arrive: the room, sign in, the introduction, the pact, Today (wave 2)

- **Files:** `components/room/*` and `art/*`; `components/AuthForm.tsx`; `app/welcome/page.tsx`; `components/LessonScreen.tsx`; `components/ShakePact.tsx`; `app/page.tsx`; `components/home/*`; the "arrive" CSS block.
- **The room's art.** Extend the nine flat layers sideways, to about 1600 wide for portrait and 2400 for landscape (`components/room/art/geometry.ts:4-10`). If the extension does not pass the look loop, fall back to the art at window height on `--room-deep`, with the door in a 560 column.
- **Contract:** the table in section 4, D6's landscape order, and `--rows-end` replaced at regular by the grid's own row.
- **Tests:** new iPad legs in `scripts/check-today.mjs` (the foot clear of everything, both card taps), `scripts/check-onboarding.mjs`, `scripts/look-welcome.mjs` and `scripts/check-room.mjs` (the door's taps at five sizes). `scripts/check-gaps.mjs` at the iPad sizes fails a band over 64 and only reports 375x1180 and 320x900.
- **Look:** the room, sign in, every introduction step, and Today on an open day and on One more, in light and dark, at the five sizes.
- **Done:** no band over 64 at the full iPad sizes, and the golden passes.

### WP4. The loop: recorder, games, wait, glance, sheets' sizes, streak moment, Since day one, Premium (wave 2)

- **Files:** `app/rep/page.tsx`; `components/rep/*`; `components/RepResult.tsx`; `components/StreakMoment.tsx`; `components/ComparisonCard.tsx`; `components/Paywall.tsx` (widths only); `components/premium/AppSheetV2.tsx` (tokens only); `components/AiConsentGate.tsx` (placement only); the "loop" CSS block.
- **Contract:** the table in section 4 and the display sizes in 3.5. Demos up to 320 through DemosArt's real size. Every number on `variant="page"`. The glance's word ceiling and its sound and haptic times unchanged.
- **Tests:**
  - iPad sizes in `scripts/look-glance.mjs` (`LOOK_SIZES`), `scripts/look-streak.mjs`, `scripts/look-since-day-one.mjs` and `scripts/look-scored-used.mjs`.
  - `scripts/check-app-money.mjs`: Subscribe and the price on the form sheet's first screen at 820x1180, 1180x820 and a 1180x600 window. `scripts/check-ai-consent.mjs`: an iPad leg.
  - Record on the first screen at every iPad size and window.
- **Look:** the recorder (idle, ready, recording, a game), the glance (daily, capped, first take), Every number, the streak moment and the Premium sheet (v1 and v2), at the five sizes, plus strips of the count, the stars and the sheet.
- **Done:** bands at 64 or under at the full iPad sizes, the golden, and check-app-money at its full count.

### WP5. The tabs and the rest (wave 2)

- **Files:** `app/lessons/**`; `app/practice/[trait]/page.tsx`; `app/lesson/[unit]/page.tsx`; `app/games/page.tsx`; `app/boss/page.tsx`; `app/hostile/page.tsx`; `app/history/page.tsx`; `components/log/*`; `app/rep/[id]/page.tsx`; `app/you/page.tsx`; `app/say/**`; `app/shop/page.tsx`; `app/upload/page.tsx`; `app/settings/**`; `components/settings/Rows.tsx`; `app/(marketing)/{about,privacy,terms}/page.tsx`; the "tabs" CSS block.
- **Contract:** the table in section 4. Settings and Log name `read`, and the others `wide`.
- **Tests:** iPad legs in `scripts/check-lessons.mjs`, `scripts/look-settings.mjs`, `scripts/look-log-simple.mjs`, `scripts/look-say-it-better.mjs` and `scripts/check-privacy-data.mjs` (Delete and Download in a column). `PHONES=` at the five sizes for `scripts/look-bands.mjs`, for Hostile, the boss and the Lessons hero.
- **Look:** every tab, the lesson page, the boss lobby, a Hostile question, and Settings, Account and Plan, at the five sizes.
- **Done:** bands at 64 or under at the full iPad sizes, and the golden passes.

### WP6. iPad truths: copy, the haptics row, browser sheets, the 1.0 fixes (wave 2)

- **Files:** `lib/haptics.ts:772-775`; `lib/native-haptics.ts`; `app/settings/accessibility/page.tsx`; `lib/graphics.ts:49-52`; `app/settings/appearance/page.tsx`; `lib/device-word.ts` and its test (new); the strings in 5.6; `lib/native-shell.ts` (`browserStyle`); `lib/native-oauth.ts:152`; `components/AiConsentGate.tsx:239`; `components/Paywall.tsx:1047`; `docs/native/app-review.md`.
- **Contract:** the Haptics row only where the plugin says `supportsHaptics`, with the agent rule as the fallback; Lite decided by the device, not by "iPhone"; `deviceWord()` gives "phone" or "iPad"; `browserStyle()` gives "fullscreen" on an iPad.
- **Tests:**
  - Unit tests for each function.
  - `scripts/check-haptics.mjs`: an iPad leg (no row, nothing played), and the 1.0 leg with an iPhone agent and a plugin that says no.
  - `scripts/look-native.mjs` with an iPad agent (it fixes an iPhone agent at `:22`). `scripts/check-app-scrub.mjs`: no "iPhone" on any screen an iPad user can open.
- **Shipping.** The 1.0 haptics and Lite fix stands alone: it can go to main by itself after 1.0.0's approval, outside a review.
- **Done:** every string that names the device is true on an iPad, and the notes say "Core Haptics on iPhone".

### WP7. Integration, gates, the store set, release prep (wave 3)

- **Merge** WP1 to WP6 into the session branch with `--no-ff`, never a reset (#760).
- **A new `scripts/check-ipad.mjs`:**
  - The switch matrix: `EthosApp/1.0` with an iPhone agent at 1180x820 shows the 430 column; `EthosApp/1.1` with an iPad agent shows regular; a browser with the flag unset shows the column.
  - No sideways overflow at any of the ten sizes; the capsule's position; sheet placement.
  - The 4.0 proxy: the main content's box spans 70% or more of the window's width at every full iPad size, or the screen is a named centred one (sign in, 404).
- **Gates:** every existing gate at phone sizes with the flag unset and with `all`; the golden; every iPad leg; `tsc`, `npm test`, `next build`.
- **Look:** a contact sheet of every screen in section 4, before and after, at 820x1180 and 1180x820.
- **The store set:** `scripts/look-ipad-store.mjs` (5.8, D5).
- **Docs:** STATE.md ("The iPhone app" becomes "The app", with an iPad paragraph, and :211 retired); DESIGN.md (rule 7's sizes, and a short regular-width section from section 3); the DECISIONS lines; `docs/native/app-review.md` (6.4).
- **Release prep:** steps 6.3 written out as Timothy's checklist.
- **Done:** every gate at its base count, the 4.0 proxy holding, the store set rendered, and the branch ready to merge on Timothy's go.

## 8. Risks and App Review exposure

| # | Risk | Exposure | What holds it |
|---|---|---|---|
| R1 | The one-way door | Permanent after release | TestFlight first, manual release (6.3), D1 |
| R2 | 4.0, "uses only a portion of the screen" (https://developer.apple.com/forums/thread/800657) | High if any page stays a strip | The 640 default column (3.3); the 70% proxy in check-ipad |
| R3 | The web layout reaching 1.0.x, or the reviewer of 1.0.1 | High: a deploy is the app | The `new-shell` gate (3.2, 6.1); the phone golden on every merge; no merges during a review |
| R4 | Desktop content mode ignoring the meta viewport and sending Macintosh | Text size and layout widths wrong | `preferredContentMode: "mobile"` (5.4), checked by the probe |
| R5 | No rotation, because Capacitor reads only the iPhone key | iPad stuck in portrait | The `supportedInterfaceOrientations` override (5.3), checked by the XCUITest job |
| R6 | ITMS-90474 for a portrait-only iPad | Upload refused | All four orientations on iPad (D2) |
| R7 | Window controls over the back chevron in a window | A tap that cannot be hit | The probe, then `--window-lead` (5.3) |
| R8 | 4.2 notes claiming Core Haptics on iPad | A false claim in review | The edits in 5.6 and 6.4 |
| R9 | 2.3.3: iPad screenshots not from an iPad | Metadata rejection | Real iPad-layout renders and simulator shots (5.8) |
| R10 | Macs running an untested iPad build | Faults on Mac | D7: Mac availability off |
| R11 | Paywall v2 and iPad colliding in `components/Paywall.tsx` and `ios.yml` | Merge conflicts, a wrong version | The iPad branch cut from paywall v2's wave 0 and merged after it; the agent from `APP_VERSION` (5.1) |
| R12 | 1.0 iPad users getting a different app as an update | Surprise, or a lost session | Expected to keep the container's data; tested in step 6.3.5 |
| R13 | The text size zoom fixed at boot while windows resize | Layout under 320 | The cap in 3.9 |
| R14 | A floating keyboard over a centred card or a docked tap | A hidden tap | Centring in `visualViewport`; the device pass |
| R15 | Browser popovers with no size | An odd sheet in review | `browserStyle()` (5.5) |
| R16 | The iOS 27 SDK making iPhone scenes resizable too (TN3192) | Later, not 1.1 | Noted; 1.1 builds with the iOS 26 SDK (Xcode 26.x on macos-26) |
| R17 | The room's art, extended by an agent, reading as patched | The first frame looks cheap | WP3's fallback; Timothy's look at WP3's sheet |

## 9. Effort and calendar

**Agent time:**

| Wave | Packages | Agent time (estimate) | CI rounds |
|---|---|---|---|
| 0 | WP0 | half a day | none |
| 1 | WP1, WP2 | about a day | WP2: 3 to 6 on GitHub's Macs, 30 to 45 minutes each |
| 2 | WP3, WP4, WP5, WP6 | 1 to 2 days | none |
| 3 | WP7 | about a day | 1 to 2 |
| | **Total** | **about 4 to 6 working days** | |

**Timothy's hours (about 4.5):**

| What | Time |
|---|---|
| Read this plan and decide D1 to D7 | 45 minutes |
| Look at WP3's and WP4's sheets (the room, Today, the glance) | 2 x 20 minutes |
| The device pass on his iPad (6.3.5) | 90 minutes |
| Approve the store set | 20 minutes |
| App Store Connect: Mac availability, the 13-inch set, submit with manual release, release | 45 minutes |
| Answering anything the review asks | 30 minutes, if needed |

**Calendar (estimates; Apple's dates are unknown):**

- **16 to 18 Dec.** Timothy decides, and WP0 to WP2 run on the branch, with nothing on main. 1.0.0 goes to App Review on Fri 18 Dec.
- **While 1.0.0 is in review.** WP3 to WP6 run on the branch. Optionally, an internal TestFlight 1.1 from the branch, for the probe.
- **After 1.0.0 is approved.** Paywall v2 merges and 1.0.1 is submitted. The iPad web packages merge once no build is in review, and WP7 runs on the merged build.
- **After 1.0.1 is decided.** `new-shell`, TestFlight 1.1, the device pass and the store set. 1.1 is submitted about one to two weeks after 1.0.1's approval at the earliest: mid to late January 2027.

## 10. Open questions

1. **Window controls.** Does WKWebView's `env(safe-area-inset-top)` clear iPadOS 26's window controls? The probe answers it (5.3).
2. **Floating keyboard.** Does a floating or split keyboard shrink `visualViewport` (`lib/keyboard-up.ts:11, 36-41`)? The device pass.
3. **⌘K and hover.** Does WKWebView pass ⌘K to the page, and does a trackpad make `(hover: hover) and (pointer: fine)` match for the Search hint (`app/globals.css:7972`)? The device pass.
4. **Simulators.** Which iPad simulators the macos-26 image has. WP2's first run prints them.
5. **Mac setting.** Ethos's Mac availability setting today (D7). Look in App Store Connect.
6. **The listing.** Do the description or subtitle say "iPhone"? `listing.md` is not in this checkout.
7. **13-inch portrait.** Is one 760 column at 1032 enough, or does it want two panes? It was not mocked; WP3's look loop decides and logs it.
8. **The room's art.** An agent can extend the nine flat layers. Does Timothy want an art pass instead? WP3 shows both.
9. **The web.** Should the regular layout go on for browsers (`all`) after 1.1? That covers iPad Safari and desktop windows, and it is reversible. Recommended after 1.1's approval, as its own deploy.
10. **Later.** Settings as two panes, and anchored popovers for the word sheet and the tactic: 1.2?
11. **Apple's holidays.** Whether Apple's holiday period moves the review dates in section 9.
12. **The design shots' build.** The BEFORE shots came from the existing `.next-build`, whose commit is unknown. WP0 recaptures them on the base to be sure.
