# iPad for 1.1: the plan

Written 16 Dec 2026 against origin/main at 0a761932 and revised the same day after review. HEAD is now 9dfb5f89. Since 0a761932 it adds this plan, a DECISIONS line, future.md and the App Store Connect ticks in `docs/native/app-review.md` section 6 (d0516866). Every file:line below was checked again at 9dfb5f89, and lines on paywall v2's branch are cited as `wt-pv2:<path>` (6f6328c2). Timothy asked: "can we add ipad compatability". Section 2 is what he decides; sections 3 to 7 are what the build workflow executes; section 11 lists the review findings this plan did not take.

## 0. Summary

1. **What 1.1 iPad is.** Ethos becomes a universal app. On an iPad it runs as an iPad app, in every orientation and any window size, and the web layout gains regular widths: a wider column, two panes on the daily loop's screens when the window is wide, the tab bar at the top and centred sheets. An iPhone looks exactly as it does today.
2. **iPadOS 27 is shipping, and 1.0 stays a phone on it.** On 27 an iPhone-only app on iPad is "fully resizable like any other iPad app" (WWDC26 session 278), but 1.0.0, built with the iOS 26 SDK, is not: dragged in, sideways or out, its window only scales at the phone's shape, and the app inside stays 375 by 667 points (5.9, simulator, 16 Dec). So 1.0.0's review sees what iPadOS 26 shows, 1.0.1 built the same way does too, and no 1.0.x fit is needed (D9).
3. **How it stays safe.** Three switches default to off: a build input for the iPad device family, a second input for uploading, and a web flag that only shells reporting `EthosApp/1.1` or later match. A phone layout golden runs in CI on every push (WP0), so iPhone layouts are checked on every merge, not only when an agent remembers.
4. **The one-way door.** Once a version that runs on iPad is on the App Store, no later version can drop iPad (Apple QA1623; still refused in Oct 2026 with error 409). QA1623 speaks of the version "currently in the App Store", so the door should close at release. That is untested, so this plan treats it as closing at the **first universal upload**. No universal build reaches App Store Connect until the iPhone-only 1.0.1 is released, and ios.yml refuses one without a ticked confirmation (5.1).
5. **What it costs.** About 8.5 to 12 agent working days in six steps for the full scope, or 7 to 9 with D8's cut, plus 4 to 8 rounds on GitHub's Macs, about 7 to 9 hours of Timothy's time, and one App Review. 1.1 is submitted in late January at the earliest; February is realistic.
6. **What Timothy decides.** Universal in 1.1 (yes); landscape on iPad only (yes); a top tab bar (yes); iPad after paywall v2's 1.0.1 (yes); eight 13-inch screenshots; Today's landscape order; Mac and Vision Pro availability (off, done 16 Dec); and the 1.1 scope (the cut). D9 asks nothing: 1.0.0 does not widen on iPadOS 27.
7. **The risk that matters most.** App Review 4.0, "uses only a portion of the screen", if any screen stays a phone-width strip with its grounds stopping at the strip's edges. So every ground paints the window, every page gets at least the read column, and check-ipad measures both (3.3, WP7).

## 1. Today vs 1.1

### What an iPad user sees today (1.0.0)

- **On iPadOS 26: the compatibility window.** An iPhone-shaped portrait window. Both orientation keys are portrait (`scripts/ios-plist.mjs:120, 129-130`), `TARGETED_DEVICE_FAMILY = 1` (`:148-160`), DECISIONS #645.
- **On iPadOS 27: a resizable window.** "When your iPhone app is running on an iPad or in iPhone Mirroring on the Mac, it will be fully resizable, but it will still run under the phone user interface idiom", and supported orientations are "a preference ... ignored when your app is running in a resizable environment" (https://developer.apple.com/videos/play/wwdc2026/278/). It does not reach 1.0.0, built with the iOS 26 SDK: on an iPadOS 27 iPad mini simulator its window keeps the phone's shape at every size the grip gives, and the app inside stays 375 by 667 points (5.9). Whether a build with the iOS 27 SDK widens is untested.
- **The user agent.** WebKit names a phone-idiom app "iPhone" (`isClassicPhone`, https://github.com/WebKit/WebKit/blob/main/Source/WebCore/platform/ios/UserAgentIOS.mm), so the page sees `(iPhone; CPU iPhone OS …) … EthosApp/1.0`. From the source, not yet seen on a device.
- **Two "True or gone" faults follow (COPY-RULES.md:127-138):**
  - **The Haptics row.** Settings, Accessibility shows Haptics, "For your taps, and everything you earn." (`app/settings/accessibility/page.tsx:30, 112-127`), and nothing plays. "Some devices don't support haptic feedback, including iPad" (https://developer.apple.com/documentation/corehaptics/preparing-your-app-to-play-haptics). The row hides only for an iPad or Macintosh agent (`lib/haptics.ts:772-775`).
  - **Lite graphics, and it sticks.** The boot script stores `ethos.lite = "device"` for an iPhone agent under 2.5x (`lib/graphics.ts:162-165`), which is likely the iPad window. Nothing ever removes it: the only writes are `:107, :160, :164`, and `removeItem` runs only for the alive and crash keys (`:124, :135`). While it is stored, Lite applies and so does `data-motion="reduce"` (`:166-168`), and Appearance says "On for this iPhone." (`app/settings/appearance/page.tsx:76`). Without a fix, an iPad that ran 1.0 keeps Lite and reduced motion after updating to 1.1 (WP6).
- **What CI sees.** The iPad simulator job (`.github/workflows/ios.yml:259-377`) photographs the window on every native push, on iPadOS 26 only, and asserts nothing about what is drawn.

### What 1.1 would show if only the device family flipped (the BEFORE set)

- **One centred 430pt strip on every iPad size and every screen** (`app/layout.tsx:158`, `mx-auto min-h-dvh max-w-[430px]`). It fills 52% of an 820 window, 42% of 1032 and 36% of 1180. `max-w-[430px]` appears 37 times in `app/` and `components/`, 30 of them outside `app/workbench`.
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
- **Narrow windows (under 600)** are the phone, pixel for pixel, with the strip and its stopped grounds from 441 up. Tall narrow ones bring back bands: Today 228 and the glance 323 at 375x1180.

### What an iPad user sees in 1.1

- **Full screen, portrait (744 to 1032 wide).** One centred column, 640 or 760 wide, with every coloured ground painted to the window's edges. The tab bar is a glass capsule at the top. Display numbers, the topic and Demos grow; body type does not. Sheets open as centred panels.
- **Full screen, landscape (1133 to 1376 wide).** Two panes on a 12-column grid for Today, the recorder, the glance and Lessons (D8). Other screens keep one column with full-window grounds.
- **A window 441 to 599 wide** (half of an 11-inch, about 590) is the phone layout in a 560 column with full-window grounds. **Under 441** (Slide Over, a third) it is the phone, unchanged.
- **Haptics:** none, and no Haptics row. Lite stays off, including on an iPad that ran 1.0 (WP6).

### The contact sheets

All in `/tmp/claude-0/-home-user-ethos/ac48bec4-7cf9-5e1f-9ede-55af1e9b0655/scratchpad/ipad/`:
- **BEFORE**, 7 screens at 4 sizes: `before/sheet.jpg`, and per size `before/sheet-820x1180.jpg`, `before/sheet-1180x820.jpg`, `before/sheet-1032x1376.jpg`, `before/sheet-375x1180.jpg`.
- **The screen map's sheets**, 33 screens at 8 sizes: `sheet-820-a.jpg`, `sheet-820-b.jpg`, `sheet-1024.jpg`, `sheet-land.jpg`, `sheet-narrow.jpg`, `sheet-extra.jpg`.
- **MOCKS**, before beside after for Today, the glance, Lessons and Premium: `mock/sheet-1180x820.jpg`, `mock/sheet-820x1180.jpg`.
- **Keep them.** The scratchpad can be cleared, so WP0's first commit copies the sheets, the cameras (`tools/cam.mjs`, `ipad-cam.mjs`) and `tools/mock.css` into `docs/look/ipad/before/` and `docs/look/ipad/mock/`. They are Chromium renders from a `.next-build` of unknown commit; WP0 recaptures on its base.

## 2. Decisions for Timothy

If Timothy says nothing, the recommendation stands. D7 is done (both off, 16 Dec, #766) and so is the check in 5.9 (16 Dec); the rest can wait for 1.0.0's approval.

### D1. Universal app in 1.1, or later

- **Options:** (a) **Universal in 1.1.** (b) **Later** (1.2 or beyond): only WP6's fixes ship, and on iPadOS 27 iPads 1.0.x, built with the iOS 26 SDK, runs as a phone window that only scales (5.9), so (b) carries the same 4.0 risk on 27 as on 26 until uploads need the iOS 27 SDK, whose iPhone-only builds WWDC26-278 calls fully resizable. (c) **The wide layout on the web only** (flag at `all`): iPad Safari and desktop gain it, app users on iPad gain nothing.
- **Recommendation: (a).** App Review already tests iPhone apps on iPads: a 2.1 rejection was reported on an "iPad Air 11-inch (M3), iPadOS 26.2.1" (https://developer.apple.com/forums/thread/815079). Guideline 2.4.1: "iPhone apps should run on iPad whenever possible" (https://developer.apple.com/app-store/review/guidelines/). Once uploads need the iOS 27 SDK, an iPhone-only build's window is resizable by WWDC26-278's account (5.9 shows a build with the iOS 26 SDK is not), so the layout work is owed to iPad users whichever option is chosen.
- **Cost:** section 7, and the one-way door (0.4): every later version is tested on iPad too.

### D2. Landscape on iPad, and whether iPhone stays portrait

- **Options:** (a) **iPad in all four orientations, iPhone portrait only.** (b) **iPad portrait only.** That needs `UIRequiresFullScreen`, deprecated in iPadOS 26 and, with the iOS 27 SDK, no longer an opt-out of resizing on either platform (https://developer.apple.com/documentation/technotes/tn3192-migrating-your-app-from-the-deprecated-uirequiresfullscreen-key, revised 2026-10-09). (c) **Landscape on iPhone too.** No: #645's reason holds on an iPhone's own screen.
- **Recommendation: (a).** Split #645: it stays for the iPhone key and is lifted for `~ipad`, logged in DECISIONS. On 27 orientation is only a preference in resizable environments (iPad windows; in iPhone Mirroring apps "will always be running in the portrait interface orientation"), so **the layout never reads orientation**: it reads the window's width and whether it is wider than tall (3.1).
- **Cost:** every screen needs a wide layout (section 4), and the gates gain landscape and resize legs.

### D3. Tab bar or sidebar at regular width

- **Options:** (a) **Today's glass capsule moves to the top at 600 and wider.** (b) **A leading sidebar from about 960 wide.** (c) **The bottom capsule everywhere.**
- **Recommendation: (a).** HIG Tab bars: on iPadOS "The system displays a tab bar near the top of the screen", and "Prefer a tab bar for navigation" (https://developer.apple.com/design/human-interface-guidelines/tab-bars). HIG Sidebars: "A sidebar requires a large amount of vertical and horizontal space" and "Consider using a tab bar first" (https://developer.apple.com/design/human-interface-guidelines/sidebars). Five flat tabs would spend about 320pt of every landscape grid on five rows.
- **Cost:** (a) sits inside WP1. (b) adds a second navigation, a rail in every wide grid and new focus rules. (c) leaves a phone tell on the first thing a reviewer sees.

### D4. Ship with paywall v2, or after it

- **Options:** (a) **After.** 1.0.1 carries paywall v2 (docs/paywall-v2/plan.md section 6), then 1.1 carries iPad. (b) **Together, as 1.1.** (c) **iPad first**, delaying the trial Timothy said ships "next release" (#764).
- **Recommendation: (a).** Paywall v2's `new-shell` gate is "1.0.1 or later" (`wt-pv2:lib/app-money.ts:105-110`), so 1.1 inherits v2 unchanged. The iPad branch is cut from `wt-pv2` at 6f6328c2, paywall v2's wave 0 merge, which holds `shellVersion` and `versionAtLeast` (`wt-pv2:lib/native.ts:75-95`). Paywall v2's waves 1 and 2 are still running and touch files iPad touches (R11); WP7 rebases on main once paywall v2 has merged. (a) also keeps the first universal upload after an iPhone-only 1.0.1 is released (0.4).
- **Cost:** two reviews, so iPad reaches the store one review cycle later than in (b).

### D5. Which iPad screenshots

- **Apple's rules.** A 13-inch set is "Required if app runs on iPad": 2064x2752 or 2048x2732 portrait, one to ten shots (https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications). More than half must show "the app in use on that device" (https://developer.apple.com/help/app-review/guideline-reference/2-3-3-screenshots). Smaller iPads fall back to the 13-inch set.
- **Options:** (a) **Eight portrait frames retelling v6's stories** (DECISIONS #762), each a render of the iPad layout at 1032x1376 at 2x in v6's navy frame. The v6 frames were composed for 1320x2868, so each is recomposed for 3:4. (b) **Five frames:** the first three stories, the glance and Lessons' grid. (c) **Landscape frames.**
- **Recommendation: (a).** They are **renders of the iPad layout, checked against simulator shots** of the same screens (5.8), never phone frames stretched.
- **Cost:** about half an agent day in WP7 (eight recompositions), plus 20 minutes of Timothy's look.

### D6. Today in landscape (small; it reorders #500's stack)

- **Options:** (a) keep #500's order down the right pane, the two doors and then the figures; (b) **the figures at the top of the right pane**, level with the card's head, and the two doors at its foot, level with Start.
- **Recommendation: (b).** The two things you can tap share Start's line, and the figures read as the card's readout. The figures take a new token, `num-pane` (72/800), added in WP0 and logged, because `num-xl` is reserved for the results' score step (`app/globals.css:380`). The mocks found about 250pt of ground with (a) and 150 with (b). Portrait keeps #500's order.
- **Cost:** none beyond WP3.

### D7. Mac and Vision Pro availability (due before Fri 18 Dec)

- **The facts.** The Mac setting "is set at the app level and will apply to all versions of your app", for "iPhone and iPad apps" (https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/manage-availability-of-iphone-and-ipad-apps-on-macs-with-apple-silicon/). So it already decides whether **1.0.0** reaches Apple silicon Macs at release, with StoreKit, haptics and the web shell untested there. Vision Pro availability for iPhone and iPad apps is a separate setting with its own page. Ethos's current values are unknown.
- **Recommendation:** check both in App Store Connect before Friday's submission and turn both off unless Timothy wants them (reversible). Add the two lines to the 1.0.0 checklist in `docs/native/app-review.md` section 6 (the agent preparing the submission writes them; this plan does not edit that file).
- **Cost:** two minutes.

### D8. The 1.1 scope

- **Options:** (a) **Full:** section 4 as drawn, about 11 screens in two panes when wide. (b) **The cut:** two panes only for Today, the recorder, the glance and Lessons in 1.1. Every other screen is B (one column, full-window grounds) in 1.1, and its two panes move to 1.2.
- **Recommendation: (b).** The daily loop and the first screen a reviewer opens get the most care, every page still passes 4.0's proxy (3.3), and it saves about two agent days, half the landscape look loop and one of Timothy's look rounds.
- **Cost:** a 1.2 with the remaining panes. Section 4 marks which rows wait.

### D9. A fit for 1.0.x in wide windows (not needed: 5.9 found 1.0.0 does not widen on iPadOS 27)

- **Options:** (a) **The fit:** every app shell, whatever its version, gets the read column and full-window grounds at 600 wide or more, and nothing else (no top bar, no panes, no display sizes). It is a layout fix, not a feature under #631, though 1.0.1's note names it in one line. It needs its own flag, `NEXT_PUBLIC_WIDE_FIT`, because `NEXT_PUBLIC_REGULAR_LAYOUT=new-shell` never matches a 1.0.x shell. (b) **Accept it:** log R2 against the 1.0.1 review and ship the full layout in 1.1.
- **Recommendation: nothing.** 5.9 found that 1.0.0 does not widen on iPadOS 27 (16 Dec), and 1.0.1 is built the same way (Xcode 26, the iOS 26 SDK). Take (a) only if a 1.0.x build ever ships with the iOS 27 SDK, where it would remove a likely 4.0 rejection. It is built from main beside WP6, with the same token names WP0 will use (`--col-read`, `data-ground`), so the iPad branch absorbs it at the rebase.
- **Cost:** about half an agent day, merged to main after 1.0.0's approval with no build in review, and checked by the golden at phone sizes.

## 3. The design system for regular width

### 3.1 Size classes and breakpoints

HIG: "Determine layout based on size classes, not device type or orientation" (https://developer.apple.com/design/human-interface-guidelines/layout). WWDC26-278 says the same of the idiom: "Stop checking the user interface idiom for any layout decisions". The page cannot read UIKit's size class, so CSS widths stand in for it, and no rule reads the device.

| Class | Rule, inside `:root[data-regular]` | Covers | Layout |
|---|---|---|---|
| Compact | under 441 wide | every iPhone (the widest is 440; a text size only narrows the layout); Slide Over; a third | the phone, unchanged, byte for byte |
| Compact wide | 441 to 599 | half of an 11-inch (590); small Stage Manager windows | the phone layout in `--col` = `min(100%, 560px)`, grounds full-window, bottom capsule kept, no tab swipe |
| Regular | 600 and up, not Wide | mini portrait 744; 11-inch portrait 820 and 834; 13-inch portrait 1024 and 1032; half of a 13-inch (about 683); an iPhone in Mirroring widened | one centred column |
| Wide | 960 and up, and wider than tall | every iPad landscape (1133 to 1376); large windows | two panes (D8) |

- **Wider than tall** is CSS `(orientation: landscape)`, which compares the viewport's width and height, never the device's orientation, so it holds in resizable windows on 27.
- **Sheets** centre only when the window is also 600 or more tall. A short window keeps bottom sheets at the column's width.
- **Sizes to gate**, all present on GitHub's macos-26 image (5.7): 744x1133 (iPad mini, A17 Pro), 820x1180 (iPad Air 11-inch, M3 and M4), 834x1210 (iPad Pro 11-inch, M5), 1032x1376 (iPad Pro 13-inch, M5), each in landscape too, plus windows at 590x820, 375x1180 and 320x900.

### 3.2 The gate attribute and the variants

- **The attribute.** A head script, beside the text-size script, sets `<html data-regular>` before first paint, only when `regularHere(navigator.userAgent, mode)` is true (new `lib/regular.ts`).
- **The modes**, from `NEXT_PUBLIC_REGULAR_LAYOUT`: unset is off everywhere; `new-shell` is on only where `versionAtLeast(shellVersion(ua), "1.1")`; `all` is on everywhere, browsers included.
- **Why an attribute and not just a media query.** The 1.0.x shells and every browser must keep today's layout at any width. The web deploy is the app (`capacitor.config.ts:17-18`), so width alone must never switch the layout.
- **The attribute names a version, never a device.** Any 1.1 shell at 600 or wider gets regular, whatever the device: an iPad, or an iPhone in iPhone Mirroring on macOS 27, where the size class "should update ... as the screen grows larger" (Apple, https://developer.apple.com/forums/thread/836088).
- **Three Tailwind v4 block variants in `app/globals.css`.** `roomy:` is `:root[data-regular] &` inside `@media (min-width: 441px)`; `regular:` the same inside `(min-width: 600px)`; `wide:` inside `(min-width: 960px) and (orientation: landscape)`. Plain CSS uses the same wrappers. No regular-width rule exists outside them, so compact cannot change.

### 3.3 Content widths, grounds and the 4.0 proxy

| Token | Value at regular | Who |
|---|---|---|
| `--col` | 430 at compact; `min(100%, 560px)` at compact wide; at regular, the page's choice below | the layout wrapper (`app/layout.tsx:158`) and every restated 430 |
| `--col-read` | `min(100% - 80px, 640px)`, **the default** | Settings and its pages, the auth page, a stored recording, About, Privacy, Terms, Upload, any page that names nothing |
| `--col-wide` | `min(100% - 80px, 760px)` | Today, the glance, Lessons, You, Log, Practice, the boss, Hostile, the recorder |
| `--col-split` | `min(100% - 96px, 1084px)`, 12 columns, gutter 48, gap 48 to 72 | every two-pane layout |

- **Choosing a width.** A page names its width with `data-col="read" | "wide" | "split"` on its first element, and the wrapper reads it through `:root:has([data-col=…])`. The server's HTML is right at first paint.
- **Full-window grounds.** A coloured ground paints the window, not the column: the page marks it `data-ground="<token>"`, and `:root:has([data-ground])` sets `html`'s background. This covers the room's night, the introduction's stages, the lesson, trait and unit stages, the streak moment, Say it better's stage and the recorder's warm ground. A stage drawn as a card inside the column (HeroStage) stays a card.
- **`vw` needs a cap.** On an iPad, `vw` is the window, not the column, so any `vw` inside the column needs one (21 lines outside `app/workbench`).
- **The 4.0 proxy** (check-ipad, WP7), two checks at every regular and wide size:
  1. **No phone-width edge.** No painted ground and no card edge stops at a phone-width column: the pixels at the window's left and right edges match the page's ground (the colour `data-ground` names, else the theme's).
  2. **The column is wide enough.** The content column is at least `min(640, window − 80)` wide, and each page's column is the one it names. `READ_COLUMN_SCREENS` in the script lists the pages allowed the read column; sign in, 404 and the splash are named centred screens.

### 3.4 Navigation

- **Compact and compact wide:** today's bottom capsule, `--nav-clear` and fade, unchanged. The tab swipe runs under 441 only: `components/TabSwipe.tsx:491` reads `window.innerWidth`, and its stand-in pictures are phone-width (`lib/tab-stand-in.ts`).
- **Regular and wide: the top capsule.** Same glass, sliding well and drag. 52 tall, mark and word side by side (mark 20, word 14), 560 wide from 760 up. From 600 to 759 it shows marks over words at about 392 wide (WP1's look loop decides). It sits 2 under the top safe area and shares its row with the screen's leading and trailing items (Today's picture coin and streak chip, back chevrons, the gear). On a tab root the collapsed bar title steps aside; the 34/800 large title starts under the row. It hides where it hides today (`components/Nav.tsx:99-138, 169-171`).
- **What else changes at regular.** The bottom fade (`.nav-dock::before`) goes. `--nav-clear` becomes 40 plus the bottom safe area (`app/globals.css:1187-1188`). The toast stays bottom-centre (`:7754-7763`). Today's `--rows-end` (734, `:7184`) and `.home-foot` re-anchor.
- **The window's controls.** `.screen-bar` and the BackLink row add `--window-lead` (0 by default, WP1) to their leading padding, so the native side only writes a value if the probe finds the controls over the chevron (5.3).
- **Keys.** ⌘K and the digits 1 to 5 stay (`components/CommandMenu.tsx`; `lib/keys.ts:8-11`).
- **No sidebar in 1.1 (D3).** Demos never stands in a rail; STATE.md's "Open, with the leaning answer" line "Desktop shell: same stage, constrained, side rail with Demos and the streak." retires.

### 3.5 Type and Demos

- **Text sizes do not grow with width.** Body, rows, labels and titles keep their sizes; the 11 floor and the tracking rules are unchanged. Only display sizes grow:

  | Element | Compact | Regular and wide |
  |---|---|---|
  | Today's topic | 40 (`min(40px,10.2vw)`) | 60, long 48, longer 40 |
  | Glance number (new token `num-display`) | 72 | 112 |
  | Today's foot figures | `num-s` | 56 (`num-hero`); 72 (`num-pane`) in wide (D6) |
  | Recorder topic, at rest and ready | 26 and 40 | 34 and 60 |
  | Recording clock | 72 | 112 |
  | Streak count | 72 to 160 | up to 200 |

- **DESIGN.md:25 holds.** A display hero "is sized to the screen"; growing it with the window is that clause. No page zoom is used for width (log one line).
- **Demos.** Only where he already stands, one per screen, capped at 320, because the idle clip is 640px a frame (`components/DemosClip.tsx:24-27`). DemosArt is passed his real size, so it picks the 768 cut (`components/DemosArt.tsx:83-86`). The introduction up to 260, listening up to 240, the glance and Hostile up to 320. In two panes he stands in the right pane, under his bubble.

### 3.6 Sheets

- **The form sheet** (regular, and 600 or more tall). Centred, 540 wide, radius 20, at most `100svh - 96px` tall, on the dimmed scrim. HIG: "Prefer using the page or form sheet presentation styles in an iPadOS app" (https://developer.apple.com/design/human-interface-guidelines/sheets).
- **Placement is CSS.** Bottom sheet or form sheet is decided by media queries on the sheet's own classes, so an open sheet re-places itself when the window crosses 600 wide or 600 tall. Nothing about placement is read once in script. Gesture maths read the panel's current box at the start of each drag (`components/ui/Overlay.tsx:836, 872`).
- **Behaviour.** No grabber at regular. A swipe down, the scrim and Escape close it as one exit (#445). It enters from 40 below centre on the sheet spring with a fade; reduced motion fades it.
- **Every number** (`components/rep/WholeRecording.tsx:54, 93`) becomes a page sheet, 720 wide and 48 from the top.
- **The Premium sheet** stays plum and the only plum on screen; Subscribe and the price stay on its first screen at every size (check-app-money).
- **Anchored popovers** (the word sheet, the tactic, the hour picker) are not in 1.1.

### 3.7 Two panes (wide)

- **The split.** The left pane holds the thing (the card, the score, the stage, the list); the right pane holds the measure or what you do with it. The one tap stands at the foot of the pane it acts for.
- **The rules still hold:** one `elev-2` per screen, one filled tap, no card in a card. Bands are measured per pane, at 64.
- **FooterShelf docks under 600 wide only.** At regular and wide the tap stands with its content (`components/ui/FooterShelf.tsx`), and a window crossing 600 docks or undocks it without losing focus.

### 3.8 Narrow windows

- **Under 441 wide every rule is today's**, and 441 to 599 changes only `--col`, the grounds and the tab swipe. The shell asks iPadOS for a minimum window of 375x667 (5.3), which is best effort, so 320 windows are best effort too: they run the phone's 320 layout, unless a text size narrows them below it (3.9).
- **Tall narrow windows** (375x1180, 320x900) reopen bands over 64. In 1.1 check-gaps reports them and does not fail them, because raising the phone's caps at those heights would also move a 440x956 iPhone. Log one line.

### 3.9 Text size on an iPad

- **The fault.** `lib/text-size.ts:97` and `:157` take `Math.min(screen.width, screen.height)`, the screen and not the window. On an 820 iPad with body text at 21pt (zoom 1.235), a 375 window lays out at about 304, under `MIN_LAYOUT_WIDTH` 320 (`:43`).
- **Why not read the window.** The boot script is what writes the viewport tag (`:85-118`, `document.write` at `:111`), so while it runs no tag exists yet and `innerWidth` reports WebKit's default layout viewport (980), not the window.
- **The fix.** On an iPad agent, clamp the zoom to 375 / 320 ≈ 1.17 using `screen` alone, so the 375 window the shell asks for still lays out at 320. Windows under 375 are best effort. If a window width is ever needed, the shell injects it as a document-start `WKUserScript`. The tag is still never changed on a running page (#451).
- **Copy.** On iPad the "Larger text" note cannot promise to follow every step (WP5, 5.6).

### 3.10 Live resizing

Stage Manager, Split View drags and rotation change the width mid-session, so every class boundary is crossed while something is open.
- **Contract.** Placement, widths, the capsule's place, FooterShelf's docking and Today's grid are CSS on media queries, never a value read once. The text zoom is fixed at boot (`lib/text-size.ts:31-34`) and is not re-read.
- **What must survive a crossing:** an open sheet (re-placed, focus kept, still closes by swipe, scrim and Escape), a take in progress (Record, Stop, the live trace, the upload), Today's card and its roulette, and a field with the keyboard up.
- **The legs (WP1, WP3, WP4):** 1180x820, then 683, 590 and 375 wide, with each sheet open, during a recording and on Today, asserting no sideways overflow, the focused element kept, and the sheet's three ways out.

### 3.11 Where the three reports disagreed, and what this plan takes

| Question | Screen map | Design direction | This plan, and why |
|---|---|---|---|
| Navigation | sidebar from about 1024 | top capsule | Top capsule (D3): HIG prefers tab bars, and there are five flat sections |
| Two panes from | 1024 wide | 960 and landscape | 960 and wider than tall. Portrait 13-inch (1032) stays one column |
| Settings | split like iPad Settings | one 600 column | One `--col-read` column. A split needs `lib/back.ts` and check-nav to learn panes: 1.2 |
| Lessons and Log | list and detail | grid; stage and ledger | Grid for Lessons; stage over ledger for Log (stage beside ledger in 1.2 under D8) |
| Sheet radius and height | 20, 85% | 28, `100svh - 96` | 20 (held by `lib/corners.test.ts`) and `100svh - 96` |
| Every number | form sheet or right pane | page sheet 720 | Page sheet: the glance keeps one door (#427) |
| "Bigger type" in B | conflicts with DESIGN.md:25 | display sizes only | Display sizes only (3.5) |
| Demos at regular | about 240 to 260 | cap 320 | Cap 320, with sizes per screen (3.5) |
| User agent | unknown | unknown | Mobile content mode, proven by the probe (5.4) |
| Today landscape | card left, rows right | figures on top | D6 (b) |

## 4. Screen by screen

**Treatments:** A stays as it is; B a wider column with display sizes up and full-window grounds; C two panes; D bespoke. Every screen not listed is A: the splash, auth callback, Google taken, delete goodbye, 404 and error, the offline page, Calibrate (not in the app), `/workbench`, `/active`, `/tester`. **Under D8 (b)**, a landscape cell marked "C, 1.2" is B in 1.1.

**The first five minutes (WP3 and WP4)**

| Screen | Portrait (regular) | Landscape (wide) | Files | Risk |
|---|---|---|---|---|
| The room | D: art covers the window; the door's words and taps a 560 group, bottom-centre | D: own crop, from widened art. Fallback: art at window height on `--room-deep` | `components/room/Room.tsx`, `RoomArt.tsx`, `art/room.module.css:18-25`, `art/geometry.ts:4-10`, `app/globals.css:8186-8200, 8511` | The interviewer at x 100 to 800 of 900 is cropped at 3:4; tilt maths on a new box; 741 lines of hand-drawn SVG (`components/room/art/*.tsx`) |
| Sign in, up, forgot, reset | B: the card 440 wide, centred in the visual viewport | same | `components/AuthForm.tsx:702`, `lib/apple-auth.ts:226` | A centred card under the keyboard |
| Introduction, steps 1 to 7 | B: 560 column, stage full-window, Demos up to 260 | B, the stage centred | `app/welcome/page.tsx:552, 669, 760, 806, 1045`, `components/LessonScreen.tsx:663, 1499` | The carousel swipe at a wider width |
| Pact | A, and on iPad the hold leads: "Hold to promise", "Press and hold.", no `askMotion` | A | `components/ShakePact.tsx:30-32, 209, 228`, `lib/onboarding.ts:131-140`, `app/welcome/page.tsx:655` | Shaking a 13-inch iPad |
| Today | B: card takes the free height, topic 60, object 240, doors two-up | C, 1.1: card 7/12; figures over doors in the right 5/12 (D6) | `app/page.tsx:617`, `components/home/*`, `app/globals.css:6434-7210` | `--rows-end` 734 maths; the roulette at 60; resize mid-spin |
| Recorder, idle and ready | B: card cap raised (about 760); glyph box up to 320; Record 24 under the tactic | C, 1.1: card left at full height; tactic, Record and its line right | `app/rep/page.tsx:2532, 2620-2621, 2986`, `components/rep/TopicCard.tsx`, `TipStrip.tsx`, `lib/rep-screen.ts`, `lib/permission-help.ts:65` | Record on the first screen at every size |
| Recording | B: clock 112, trace across the column, Demos 240 | C, 1.1: same split | `app/rep/page.tsx:293, 2763-2958`, `components/rep/DemosHears.tsx:176` | Rotation and resize mid-take (5.3, 3.10) |
| AI consent after Stop | form sheet | form sheet | `components/AiConsentGate.tsx:123-170` | Its Privacy link opens the browser sheet (5.5) |
| Wait after Stop | B | B | `components/rep/ScoringStage.tsx:84-189` | low |
| Glance | B: score, Demos up to 320, door and a 420 tap as one centred group | C, 1.1: score, earned line, door and tap left; Demos and his line right | `components/RepResult.tsx:1112-1128, 1895-2105`, `app/rep/page.tsx:3270, 4462`, `lib/glance.ts` | Bands and word ceiling tuned for phones; sound and haptic times unchanged |
| Every number | page sheet 720 | page sheet 720 | `components/rep/WholeRecording.tsx:54, 93` | low |
| Reminder ask (sheet) | form sheet | form sheet | `components/rep/ReminderAsk.tsx:245-259, 459` | low |
| Streak moment | D-lite: ground full-window, flame cap 480, count up to 200 | same; flame cap by height | `components/StreakMoment.tsx:305`, `app/globals.css:8721-8870` | look-streak bands at iPad sizes |
| Since day one, save wall | B, 640 | B | `app/rep/page.tsx:4709-4845`, `components/ComparisonCard.tsx`, `app/globals.css:8870-9100, 9328` | The stage's tall branch |
| Premium, v1 | form sheet 540 | form sheet 540 | `components/Paywall.tsx:629-634` (two `max-w-[430px]`), `lib/paywall-head.ts` | Price and Subscribe on the first screen |
| Premium, v2 | form sheet 540, after the rebase (WP7) | same | `components/premium/AppSheetV2.tsx`, made by paywall v2's WP5, not on `wt-pv2` yet | It copies v1's frame, 430s included |

**The tabs and the rest (WP5)**

| Screen | Portrait (regular) | Landscape (wide) | Files | Risk |
|---|---|---|---|---|
| Lessons | B: two-column grid, Up next as cell one | C, 1.1: three columns (3x2, no holes) | `app/lessons/page.tsx:123`, `components/ui/HeroStage.tsx` | "Carry on" crowds the chevron in a 340 cell |
| A lesson | B: stage capped about 520, glyph up to 240 | C, 1.2: stage left; list and Start right | `app/lessons/[id]/page.tsx:133, 173-175` | FooterShelf off at regular |
| Trait page, unit intro | B | B | `app/practice/[trait]/page.tsx:492-530`, `app/lesson/[unit]/page.tsx:136` | Ring capped at 320 |
| Practice | B: tiles three across | B: four across | `app/games/page.tsx:296, 396-466` | The free and Premium sections |
| Weekly boss | B: stage takes the height (#368) | C, 1.2: stage left; Your pick and Start right | `app/boss/page.tsx:246, 273, 440, 466` | 672 to 858 of bare ground today |
| Hostile Q&A | B: `--col` replaces `min(100vw,430px)`; Demos up to 320 | C, 1.2: claim card left, Demos right | `app/hostile/page.tsx:640, 680-683, 947-950` | Demos is sized by `cqw` |
| Q&A, Speed rush, Interview | as the recorder | as the recorder | the recorder's files, `LevelControl` | as the recorder |
| Log, Daily and Games | B: stage over a 760 ledger | C, 1.2: stage left, ledger right | `app/history/page.tsx:233`, `components/log/*` | low |
| A stored recording | B, 640 | B | `app/rep/[id]/page.tsx:289` | a long scroll |
| You | B: two columns (Say it better and identity, then traits and road) | same | `app/you/page.tsx:613, 779, 1370-1373` | One `elev-2` rule |
| Say it better, its test | B, Variety stage full-window | B | `app/say/page.tsx:153`, `app/say/test/page.tsx:302, 370, 398, 427` | The undo toast's place |
| Shop | B: pose grid three to four across | same | `app/shop/page.tsx:192` | low |
| Upload | B | B | `app/upload/page.tsx:168` | low |
| Settings and its pages | B: `--col-read` | B | `app/settings/**`, `components/settings/Rows.tsx:19`, `components/settings/SaveProgress.tsx:15` | Delete and Restore unchanged |
| About, Privacy, Terms | B: 640 reading measure | same | `app/(marketing)/about/page.tsx:81`, `privacy/page.tsx:118`, `terms/page.tsx` (its `<main>`), `components/TermsBilling.tsx` (`TermsBilling`'s App Store lead, "In the iPhone app, Premium is..."; `WebLadder`'s "Bought in the iPhone app." bullet) | Privacy changes with the code |
| Every other sheet (word, swap, support, trait, picture, manage, PremiumHave, command) | form sheet | form sheet | `components/WordSheet.tsx`, `say/SwapSheet.tsx`, `SupportSheet.tsx`, `premium/ManageSheet.tsx`, `premium/PremiumHave.tsx`, `picture/PictureChoices.tsx`, `CommandSheet.tsx` | Each restates 430: the token |

## 5. Native and CI

### 5.1 Device family and uploads, behind switches

- **The project.** `ethosProject` writes `TARGETED_DEVICE_FAMILY = 1` over Capacitor's `"1,2"` (`scripts/ios-plist.mjs:148-160`). It becomes `ethosProject(pbxproj, { universal })`: `"1,2"` when `universal`, `1` otherwise. `scripts/ios-setup.mjs` sets it from `ETHOS_UNIVERSAL=1`.
- **Uploads only on purpose.** Today `UPLOAD` is true for every Run-button run on any branch (`.github/workflows/ios.yml:58`). It becomes `github.event_name == 'workflow_dispatch' && inputs.upload && secrets.ASC_KEY_P8 != ''`, with a new `upload` boolean that defaults to false, read by both "Sign for the App Store" and "Upload to TestFlight" (`:174-175, 227-228`). A push to main archives only: after 1.0.0's approval an upload at 0.6 is refused (ITMS-90062, https://developer.apple.com/forums/thread/759988), and every push would go red.
- **The version.** The `release` boolean (`:26-31, 46`) becomes a `version` string validated against `^\d+\.\d+(\.\d+)?$` (default 0.6), so 1.0.1, 1.1 and a 1.1.1 hotfix need no workflow edit. Paywall v2's release step 3 edits `:46` too; WP2 merges after it (R11).
- **The door guard.** A first step fails when `universal` and `upload` are both on unless a third boolean, `ipad_door_ok`, is ticked, described as "only after 1.0.1 is approved and released". With `universal` on and `upload` off, the run archives unsigned, asserts the plist and feeds the simulator jobs, and nothing reaches App Store Connect.
- **The archive's assertions** (`:139-149`): `UIDeviceFamily` is `(1)` with universal off and `(1, 2)` with it on. A plugin can add iPad to a project that says iPhone only (https://developer.apple.com/forums/thread/852872), so the built plist is read.
- **The agent follows the build.** `appendUserAgent` (`capacitor.config.ts:26`) becomes `` `EthosApp/${process.env.APP_VERSION ?? "1.0"}` ``, pinned in `lib/ios-plist.test.ts:233` and `lib/native.ts:27`. Note: push builds are 0.6, so their agent says `EthosApp/0.6` and matches neither `new-shell` gate; that is intended.

### 5.2 Info.plist and orientation keys

| Key | iPhone-only build (unchanged) | Universal 1.1 |
|---|---|---|
| `UIDeviceFamily` (from the project) | 1 | 1, 2 |
| `UISupportedInterfaceOrientations` | Portrait | Portrait (D2) |
| `UISupportedInterfaceOrientations~ipad` | Portrait | all four |
| `UIRequiresFullScreen` | absent | absent (TN3192; do not add) |
| `UIApplicationSupportsMultipleScenes` | false (template) | false: one window, one recorder, one web view |
| `UILaunchStoryboardName` | present | present (TN3192: required from iOS 27) |
| App icon | one 1024 universal image | unchanged (https://developer.apple.com/documentation/xcode/configuring-your-app-icon) |

- `ORIENTATIONS` (`scripts/ios-plist.mjs:120`) splits into `PHONE_ORIENTATIONS` and `PAD_ORIENTATIONS`; the `~ipad` key takes all four only when universal. ios.yml's check (`:142-149`) inverts for universal runs. `lib/ios-plist.test.ts` tests both modes.
- **The launch screen** was measured only on phones (`native/ios/App/App/Base.lproj/LaunchScreen.storyboard`). Look at its hand-over to the web splash on 13-inch, both orientations and in a window.

### 5.3 Windows on iPadOS 26 and 27

- **Rotation.** UIKit asks the app delegate, and Capacitor 9's template AppDelegate forwards `application(_:supportedInterfaceOrientationsFor:)` to `ApplicationDelegateProxy` (the template's `App/App/AppDelegate.swift:19-24`, in `node_modules/@capacitor/cli/assets/ios-spm-template.tar.gz`), which asks the bridge controller inside the SwiftUI host for its `supportedInterfaceOrientations` (`node_modules/@capacitor/ios/Sources/Capacitor/CAPApplicationDelegateProxy.swift:32-51`). The bridge builds that mask from the plain key only (`CAPBridgeViewController.swift:206-208, 260-274`); whether `infoDictionary` resolves `~ipad` there is unknown. So `EthosBridgeViewController` (`native/ios/App/App/CapacitorView.swift:28`) overrides `supportedInterfaceOrientations`: `.all` for the pad idiom, `.portrait` for the phone. No AppDelegate edit: the template already has the method.
- **No orientation lock.** TN3192: "The system does not guarantee that the prefersInterfaceOrientationLocked preference will be honored", and on 27 orientation is ignored in resizable environments. Instead the recorder must survive rotation and resize: an XCUITest leg rotates and Split-View-resizes during a take and asserts the take uploads (5.7).
- **Minimum window.** Ask for 375x667 through `view.window?.windowScene?.sizeRestrictions` (https://developer.apple.com/documentation/uikit/uiscenesizerestrictions), from `EthosBridgeViewController`. Apple calls it best effort (https://developer.apple.com/forums/thread/802069).
- **Window controls.** In a window, iPadOS puts close, minimise and full screen at the top leading corner (https://developer.apple.com/design/human-interface-guidelines/windows; https://developer.apple.com/videos/play/wwdc2025/208/), where every BackLink chevron sits (`app/globals.css:5087-5100`). Whether WKWebView's `env(safe-area-inset-top)` clears them is **unknown**; the probe measures it. If not, the controller reads `layoutGuide(for: .margins(cornerAdaptation: .horizontal))` and writes `--window-lead` (3.4; https://developer.apple.com/forums/thread/790994).

### 5.4 User agent and content mode

- **The default.** A universal web view defaults to "Recommended": mobile on iPad mini and iPhone, desktop on other iPads (https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/API/Cocoa/WKWebpagePreferences.h). Desktop mode sends a Macintosh agent and **ignores the meta viewport**, which is how text size works (#451), and stays desktop even at 375pt (https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/WebPageProxyIOS.mm).
- **Set `ios.preferredContentMode: "mobile"`** in `capacitor.config.ts` (`CAPBridgeViewController.swift:142-149`). The agent should then read `(iPad; CPU OS …) … EthosApp/1.1`; the probe confirms it.
- **What holds in either mode.** `isNativeApp` asks the bridge (`lib/native.ts:39-45`); `inEthosShell` reads `/\bEthosApp\//` (`lib/native.ts:63`); `videoOffered` stays false (`lib/pose-client.ts:94-95`); the Haptics row hides (`lib/haptics.ts:772-775`); Lite is off for an iPad agent on a fresh install (`lib/graphics.ts:51`), and WP6 clears it for one updated over 1.0.
- **The probe**, compiled only under `ETHOS_PROBE` (a Debug-only Swift condition). After load, `EthosBridgeViewController` logs `navigator.userAgent`, `devicePixelRatio`, `innerWidth`, `innerHeight`, the computed `env(safe-area-inset-top)` and `html[data-regular]`; CI reads them with `xcrun simctl spawn <udid> log show`. The simulator jobs build with Debug, or Release with `SWIFT_ACTIVE_COMPILATION_CONDITIONS=ETHOS_PROBE` (today's job builds Release, `ios.yml:308`). 1.0.0's archived build has no probe, so 1.0's faults are settled by **an iPhone-only build of the same source on an iPad simulator**.

### 5.5 Browser sheets on iPad

- **Today.** Every external page opens with `presentationStyle: "popover"`: `lib/native-oauth.ts:152`, `lib/native-shell.ts:148`, `components/AiConsentGate.tsx:239`, `components/Paywall.tsx:1047`. On a universal iPad that is a centred popover with no set size, whose anchor does not follow a resize (`node_modules/@capacitor/browser/ios/Sources/BrowserPlugin/BrowserPlugin.swift:40-46`).
- **The fix (WP1).** `browserStyle()` in `lib/native-shell.ts` answers "fullscreen" on an iPad and "popover" elsewhere; all four call sites use it.
- **Check on iPad as well:** `navigator.share` (`app/settings/data/page.tsx:84, 263`), the StoreKit sheet, Manage subscription, and Sign in with Apple, which anchors on `webView.window` (`native/ethos-native/ios/Sources/EthosNativePlugin/EthosNativePlugin.swift:61`).

### 5.6 Haptics, Lite and the copy that must change on iPad

- **The hardware.** Core Haptics reports `supportsHaptics` false on iPad (`CapacitorView.swift:114, 141-152`); the page marks the plugin absent (`lib/native-haptics.ts:108-134`) and plays nothing. Ethos plays no haptics on iPad; Apple Pencil Pro and some trackpads give haptic feedback of their own, which Ethos does not use.
- **The 1.0 fix (WP6, from main).**
  - **The row.** Settings decides the row before paint (`app/settings/accessibility/page.tsx:34, 40-44`), but `capabilities()` is an async bridge call (`lib/native-haptics.ts:116-124`). So the plugin's answer is cached: when `capabilities()` resolves, `ethos.haptics.caps` is written, and the layout effect reads, in order, the in-memory answer, the cache, then the agent rule. The answer is never applied after paint: a first visit that disagrees with the plugin is corrected on the next. The plugin is asked the first time a screen draws a TapTick or plays a haptic (`lib/haptics.ts:752-764`, `lib/tap-tick.ts:32, 42`), so the cache is normally warm before Settings opens.
  - **Lite.** The boot script re-checks a stored `"device"` reason on every launch and removes it when the device rule no longer holds: an iPad agent, or an iPhone agent whose cached caps say `supportsHaptics` false (the app needs iOS 16, `IPHONEOS_DEPLOYMENT_TARGET = 16.0` in Capacitor's template, so every iPhone it installs on is an iPhone 8 or later, which Core Haptics supports: a "no" is an iPad's window). A `"crash"` or `"gpu"` reason stays sticky, and a person's own choice always wins.
- **The copy inventory**, each routed to the package that owns the file:

  | String | Where | Package | Becomes |
  |---|---|---|---|
  | "Follows your phone's text size." | `app/settings/accessibility/page.tsx:68` | WP5 | `deviceWord()`; on iPad, a note that says the size grows to a limit (3.9) |
  | "Ethos grows with your phone's text size." | `:76` | WP5 | `deviceWord()` |
  | "Ethos follows your phone's setting." | `:81` | WP5 | `deviceWord()` |
  | "Your phone's own setting still counts." | `:88` | WP5 | `deviceWord()` |
  | "System follows your phone's light and dark." | `app/settings/appearance/page.tsx:37` | WP5 | `deviceWord()` |
  | "this phone", "On for this iPhone." | `appearance/page.tsx:73-76` | WP5 | `deviceWord()` |
  | "It rings on this phone with Ethos closed." | `app/settings/notifications/page.tsx:214` | WP5 | `deviceWord()` |
  | "On this phone only" | `app/settings/data/stored/page.tsx:21` | WP5 | "On this device only" |
  | "Video never leaves the phone." | `content/settings-help.ts` `STORED.account`, the "Your camera" row | WP5 | "the device" |
  | "On an iPhone ...", "Reminders in the iPhone app" | `content/settings-help.ts` `FAQ`'s "Why didn't my reminder come?" answer; `STORED.phone`, the "Reminders in the iPhone app" row | WP5 | "the app" |
  | "An account keeps them on any phone." | `components/settings/SaveProgress.tsx:15` | WP5 | "any device" |
  | "the iPhone app ... stays on the phone" | `app/(marketing)/privacy/page.tsx:210, 225, 271, 276-277` | WP5 | "the app", "the device", in the same commit as the code (COPY-RULES.md:132-134) |
  | "In the iPhone app", "Bought in the iPhone app." | `components/TermsBilling.tsx`: `TermsBilling`'s App Store lead and `WebLadder`'s "Bought in the iPhone app." bullet | WP5 | "In the app" |
  | "Shake to promise", "Shake your phone, or press and hold." | `lib/onboarding.ts:133, 137` | WP3 | on iPad: "Hold to promise", "Press and hold.", and no `askMotion` |
  | "Check this iPhone is signed in to an Apple Account" | `lib/apple-auth.ts:226` | WP3 | `deviceWord()` |
  | "Video is off on iPhone for now." | `app/rep/page.tsx:2986` | WP4 | `deviceWord()` |
  | "Tap Allow when your iPhone asks" | `lib/permission-help.ts:65` | WP4 | `deviceWord()` |
  | "stays on your phone" | `content/tester.ts:46` | none | **kept**: it is the versioned consent, and a word change bumps `CONSENT_VERSION`, needs a migration and asks every tester again (COPY-RULES.md:176-182). Logged in DECISIONS; revisited only if an iPad tester exists |
  | Core Haptics, "the iPhone's microphone", the iPad leg | `docs/native/app-review.md`: section 1 (the notes' native paragraph, and the Core Haptics row of "Every sentence, traced"), section 5 (legs 8 and 9, the iPad's) and section 7 (the 4.2 reply) | WP7 | 6.4 |

- **The sweep.** About 80 string literals in `app/`, `components/`, `content/` and `lib/` mention phone or iPhone. Topics and lessons about phones in general stay. Each package sorts its own; `lib/device-word.test.ts` lists each one kept, and check-ipad's copy leg (WP7) scans Settings, Privacy and the introduction with an iPad agent for "phone" and "iPhone" against those lists.

### 5.7 The simulator jobs

- **Today** (`ios.yml:259-377`). It builds the iPhone-only app in Release, prefers an iPad mini, takes three pictures, asserts nothing and loads production. It stays for iPhone-only runs (#644).
- **The image.** GitHub's macos-26 image has Xcode 26.0.1 to 26.6 (26.6 the default) and iOS 26.2, 26.4 and 26.5 runtimes, with iPad (A16), iPad Air 11-inch and 13-inch (M3 on 26.2, M4 on 26.4 and 26.5), iPad mini (A17 Pro), and iPad Pro 11-inch and 13-inch (M5) (https://github.com/actions/runner-images/blob/main/images/macos/macos-26-arm64-Readme.md). Xcode 27 is a separate image, the `xcode-27` label (https://github.com/actions/runner-images/issues/15397).
- **`ipad-universal`** (macos-26, 30 minutes, runs when `universal` is on; never uploads):
  - Builds a Debug simulator app with the probe, whose `server.url` comes from an environment variable (`ETHOS_SERVER_URL`, read by `capacitor.config.ts` at `cap sync`).
  - Starts the fixture server on the runner at `http://localhost:4440`, built with `NEXT_PUBLIC_REGULAR_LAYOUT=all`. `localhost` is already an app-bound domain (STATE.md, "The iPhone app"); whether App Transport Security needs `NSAllowsLocalNetworking` in the Debug plist is unknown until the first run.
  - The look fixtures answer Supabase through Playwright's `page.route` (`scripts/look-fixtures.mjs`), which a simulator cannot use. So a small adapter, `scripts/supabase-standin.mjs`, serves the same answers over HTTP at `localhost:54321`, and a Debug-only document-start `WKUserScript` seeds the fixture account's session. If that slips, the minimum is the signed-out screens (the room's door, sign in, the introduction, About, Privacy, Terms) plus `xcrun simctl openurl` into iPad Safari.
  - Devices: iPad Pro 13-inch (M5), iPad Air 11-inch (M3, the reported review device, on 26.2), iPad mini (A17 Pro).
  - Assertions: the probe's agent holds `iPad` and `EthosApp/1.1`; `innerWidth` equals the window's width in points; `data-regular` is present; the archive's plist matches 5.2.
- **`ipad-27`** (`xcode-27`, 30 minutes, after `ipad-universal`): downloads that job's simulator app as an artifact (built with the iOS 26 SDK, as 1.1 ships) and runs the rotation, resize and probe legs on iPadOS 27 simulators. Whether the image has iPadOS 27 runtimes is unknown until its first run prints `simctl list runtimes`.
- **Rotation, resize and screenshots** come from an XCUITest project, `native/ipad-ui-tests/`, launching `com.speakethos.app` by bundle ID. XCUITest needs a target with a host, so it is its own small xcodeproj, generated in CI, outside the generated `ios/` project (whose sources are listed by hand, `CapacitorView.swift:12-14`). It sets `XCUIDevice.shared.orientation` (https://developer.apple.com/documentation/xcuiautomation/xcuidevice/orientation) through all four and back, resizes in Split View where the runtime allows it, records a take across both, and saves an `XCUIScreen` shot of each step.
- **What this proves.** The layout is drawn by WebKit on the fixture server before anything merges to main, so `:has()` invalidation, `env(safe-area-inset-*)` in windows, `svh` and `dvh`, `visualViewport` under the iPad keyboard and `initial-scale` in resizing windows are seen in WebKit, not only in Chromium.

### 5.8 Screenshots at 2064x2752

- **Store frames (D5).** `scripts/look-ipad-store.mjs` drives the fixture server at 1032x1376 with `deviceScaleFactor` 2, an iPad agent with `EthosApp/1.1`, `scripts/look-native.mjs`'s shell stand-in and `NEXT_PUBLIC_REGULAR_LAYOUT=all`, and writes each capture at 2064x2752 into v6's navy frame, recomposed for 3:4.
- **Checked against WebKit.** `ipad-universal`'s XCUITest shots of the same screens on the iPad Pro 13-inch simulator (1032x1376 at 2x) are laid beside them; any difference beyond font rasterising is fixed before upload.

### 5.9 iPadOS 27

- **The facts.** TN3192 was revised on 2026-10-09: "Updated content for both iOS 27 and iPadOS 27". WWDC26-278: "an iPhone-only app running on iPad will be fully resizable like any other iPad app"; orientation is a preference "ignored when your app is running in a resizable environment"; "Stop checking the user interface idiom for any layout decisions". Apple on Mirroring: the size class "should update ... as the screen grows larger" (https://developer.apple.com/forums/thread/836088). **Unknown:** whether 27's resizing of iPhone-only apps depends on the SDK the app was built with.
- **Before Fri 18 Dec (15 minutes).** Open TestFlight 1.0.0 on an iPadOS 27 iPad: Timothy's if it runs 27, else an agent's branch run of today's `ipad` job on the `xcode-27` image (archive only, no upload). Record whether the window widens and whether it rotates. Fill app-review.md's IPAD_MODEL and IPADOS_VERSION truthfully, and if leg 9's "sideways stays portrait" (docs/native/app-review.md section 5, "The phone matrix", leg 9, "The iPad's frame") is false there, the submission agent rewrites that leg.
- **Result, 16 Dec (simulator).** `.github/workflows/ipad27.yml` run 49719766375 built 1.0.0's shell (0a761932, `iphonesimulator26.5` SDK, `UIDeviceFamily (1)`, both orientation keys portrait, no `UIRequiresFullScreen`) and opened it on an iPad mini (A17 Pro), iOS 27.0, Xcode 27.1. **It opens in the same iPhone-sized window as on iPadOS 26.5** (run 49705452998), with the window's title "Ethos" in the status bar and a resize grip at its corner: `docs/look/ipad/1.0.0-ipados26-vs-27.jpg`. So at launch a reviewer sees what 26 shows. Dragging the grip and turning the iPad needed an XCUITest (simctl cannot drag); the next bullet has both. The first run (49711226274) lost its runner under an iPad Air 11-inch; the second's later picture timed out waiting for the screen, the simulator's slowness, not the app.
- **Result, 16 Dec (the drag).** An XCUITest, `native/ipad-probe/UITests/WindowProbe.swift`, drags the grip Springboard names `resize-grabber` ("Resize Ethos", a 40-point square on the window's bottom-right corner). Run 49798927847, same iPad mini, iOS 27.0, 1.0.0's shell built by the same job: it opens at 636 by 1133 (the phone at about 1.7 times). Dragged in: 375 by 667. Dragged only sideways: 427 by 761. Dragged back out: 636 by 1133. The shape stays 0.56 at every size, and the app's own frame stays 375 by 667 points throughout, so the web view never lays out wider than a phone. Turned sideways, the window is 418 by 744, still upright and portrait. The window controls sit in the status bar, clear of "Sign in". Picture: `docs/look/ipad/1.0.0-ipados27-drag.jpg`. **1.0.0 does not widen on iPadOS 27**, leg 9's "sideways stays portrait" holds there, and D9 is not needed. The same job's iPadOS 26 leg never ran its test (its runner hung, three times); 26's launch window is in run 49705452998. Runs 49757640332 and 49781503831 ran out of time in Xcode's wrap-up after the test, not in the app.
- **So:** 1.0.0's review carries R2 as on iPadOS 26 (nothing merges during a review), and 1.0.1, built the same way, needs no fit (D9).
- **For 1.1:** any 1.1 shell at 600 or wider gets regular (3.2). check-ipad adds legs with an iPhone agent plus `EthosApp/1.1` at 700x900 and 1180x820, asserting the layout and that the Haptics row and device words stay right for an iPhone.
- **The SDK.** 1.1 builds with the iOS 26 SDK, because macos-26 carries only Xcode 26.x, and runs on 27. With the 27 SDK, `UIRequiresFullScreen` gives only a discrete resize (TN3192), so it is no way out of resizing. When Apple will require the 27 SDK for uploads is unknown.

## 6. Rollout

### 6.1 The switches

- **Native: `universal` and `upload`** on the Run button, both off by default, plus `ipad_door_ok` for the two together (5.1). A push to main never sets any of them and never uploads.
- **Web: `NEXT_PUBLIC_REGULAR_LAYOUT`.** Inlined at build, so a change is a Vercel variable plus a deploy. Unset is off, `new-shell` is shells reporting 1.1 or later, `all` is browsers too. **`NEXT_PUBLIC_WIDE_FIT`** exists only if D9 (a) is chosen.
- **Why the web flag is enough.** A 1.0.x shell never matches `new-shell`, at any width. A 1.1 shell matches on any device, and at 600 or wider it draws regular: on an iPad, or on an iPhone in Mirroring on macOS 27. Both are the build whose review notes name the layout (#631).

### 6.2 Who sees what

| When | Native | Web flag | Who sees what |
|---|---|---|---|
| Now to 1.0.0's approval | Branch only; simulator runs, never an upload | not on main | Everyone: today |
| 1.0.0 approved, no build in review | WP6 merges to main alone; D9's fit if chosen | unset | 1.0 iPads: no Haptics row, Lite off. iPhones: unchanged (golden) |
| Paywall v2 merged; 1.0.1 in TestFlight and review | nothing from iPad | not on main | Everyone: today |
| 1.0.1 approved | WP2 merges (universal off, push archives only) | iPad web merged, unset | Everyone: today, box for box at phone sizes |
| 1.0.1 released by Timothy | Run: version 1.1, universal, upload, `ipad_door_ok` (TestFlight) | `new-shell` | TestFlight 1.1: the iPad app. Everyone else: today |
| 1.1 submitted, then approved (manual release) | the same build | `new-shell` | The reviewer: the iPad app. Store users: today |
| 1.1 released | nothing | `new-shell`; `all` is a separate call (Q9) | 1.1 iPads: the iPad app. iPhones: today's layout |

### 6.3 Release steps (each on Timothy's go; WP7 prepares them)

0. **Before Fri 18 Dec.** The iPadOS 27 check (5.9) and D7's two settings.
1. **1.0.0 is approved.** On a day no build is in review, WP6 merges to main alone, with D9's fit if chosen. Then paywall v2 merges and ships 1.0.1 by its own steps.
2. **1.0.1 is approved.** Recapture the phone golden from main in a clean worktree with no iPad commits (WP7), run every gate on the rebased branch, then merge the iPad web packages with the flag unset and WP2's native and CI changes with universal off. **Nothing iPad merges before 1.0.1 is approved, and nothing merges while any build is in review.** If 1.0.1 is rejected, iPad waits.
3. **1.0.1 is released** (Timothy). Set `new-shell` and deploy. Run the workflow: version 1.1, universal, upload and `ipad_door_ok` ticked. This is the first universal upload, and the door may close here.
4. **Timothy's device pass** on his iPad with TestFlight 1.1 (about 90 minutes, and 45 for a second pass after fixes):
   - **Settle the open questions:** the window controls, a floating keyboard over a field, ⌘K, a trackpad's hover.
   - **Rotate and resize everything:** every first-five-minutes screen, during a recording, and Stage Manager down to the smallest window.
   - **The core flows:** the guest login, Continue with Apple, one recording with the consent sheet, the purchase sheet and Restore, Settings, Account and Delete.
   - **Install over the top:** 1.0.0 (or 1.0.1) from the App Store, then TestFlight 1.1 over it: the session and settings carry over, **Lite is off**, and Appearance never says "iPhone".
5. **Upload the 13-inch set** (D5) after WP7 has compared it with the simulator shots.
6. **Submit 1.1** with the note in 6.4, "Manually release this version" ticked.
7. **On approval, Timothy releases.**

### 6.4 The review notes

The 1.1 note (2.3.1(a) wants new features named "with specificity"):

> New in 1.1: Ethos runs as an iPad app, in every orientation and at any window size. On iPad the tab bar is at the top, landscape shows two panes, and sheets open in the centre. Ethos plays no haptics on iPad, so on iPad Settings, Accessibility shows Sound only. To see it: on an iPad, sign in with the demo account, record once from Today, then rotate the iPad on the results.

Also edit `docs/native/app-review.md`: section 1's native paragraph ("Native on iPhone (4.2)": "the iPhone's microphone" becomes "the microphone"; Core Haptics "on iPhone"), the Core Haptics row of section 1's "Every sentence, traced" table and section 7's 4.2 reply ("4.2, a repackaged website") mark Core Haptics iPhone only, section 1's test line ("Tested on IPHONE_MODEL") names the iPad model and iPadOS version, and section 5's iPad legs, 8 ("Restore, two devices, and delete with a plan") and 9 ("The iPad's frame"), become rotation on Today, the recorder and the results, a window at half and at a third, and the purchase sheet.

### 6.5 App Store screenshots

- **Upload** the 13-inch set (5.8). Smaller iPads fall back to it, and the iPhone sets (#762) are unchanged.
- **Before uploading,** check the listing's description and subtitle for "iPhone". `listing.md` is not in this checkout: unknown.

### 6.6 Rollback

- **Before 1.1 is released.** Unset the flag and deploy, and 1.1 shells show today's column. Or submit 1.1 or any later version with universal off: the store still holds only iPhone versions, so QA1623 allows it.
- **A broken screen after release.** Revert that page's `regular:` and `wide:` rules on main and deploy. The page falls back to the read column with full-window grounds, never the 430 strip. Each package keeps its CSS in its own block, so a revert is one block.
- **A broken layout everywhere.** Unset the flag and deploy. iPads show the phone column in a full window: it works, and the next review carries R2.
- **A broken binary.** A 1.1.1 with the fix (the version input takes it), asking for an expedited review if it blocks recording.
- **iPad itself cannot be removed after release** (https://developer.apple.com/library/archive/qa/qa1623/_index.html; error 409, https://developer.apple.com/forums/thread/852260, which never says whether the earlier universal version was released, only approved or only uploaded).

## 7. Work packages for the build workflow

### Shared for every package

- **Branching.** One iPad session branch, cut from `wt-pv2` at 6f6328c2. Each package works in its own worktree off the session branch and merges only into it. WP6 is the exception: it branches from main. WP7 rebases the session branch on main once paywall v2 has merged.
- **The phone golden** (WP0): every visible element's box (rounded to 0.5pt), font size and colour, on 28 screens plus Settings, Accessibility in the app shell, at 320x568, 390x844, 430x932 and 440x956, light and dark, reduced motion, with the flag unset and with `all`.
- **The golden in CI** (WP0). A `phone-golden` job in `.github/workflows/ci.yml` on ubuntu: Playwright Chromium, a fixture build with the Supabase mocks, then the golden. To avoid font-raster drift between machines, the job captures the merge base's golden and the head's on the same runner and compares them. Agents merge to main only on a green run; Timothy can also make it a required check in GitHub's branch protection (one setting).
- **The existing gates.** Every existing look and check script still passes at phone sizes, with no count worse than the base run the same way (STATE.md, "Checks", the "Forty-one gates" paragraph, lists the older misses). Run them against a production build with `NEXT_DIST_DIR=.next-build` on its own port, one at a time (STATE.md, "Checks", the paragraph after the gate list).
- **File ownership.** A file belongs to one package per wave. Where a later package edits a file an earlier one owned, it touches only the lines named in its contract. CSS goes only in the package's own marked block of `app/globals.css` (WP0 places the blocks before the corner-shape `@supports` block). check-ipad's legs live in one file per package under `scripts/ipad-legs/`, loaded by `scripts/check-ipad.mjs` (WP0), so no two packages edit one script.
- **Look loop shots.** 820x1180, 1180x820, 1032x1376, 744x1133, 590x820 and 375x1180 in light and dark, plus 390x844 to show nothing moved, via `scripts/look-ipad.mjs` into `docs/look/ipad/<package>/`. A frame strip (0, 80, 160, 240, 400ms) for anything that moves, and one for each resize crossing.

### Order

| Step | Packages | Notes |
|---|---|---|
| Any time from now | WP6, and D9's fit if chosen (from main) | Merge to main alone after 1.0.0's approval, with no build in review |
| Wave 0 | WP0 | The switch, the tokens, the golden in CI, check-ipad's loader |
| Wave 1 | WP1, WP2 in parallel | WP1 web, WP2 native and CI; no file in common |
| Wave 2 | WP3, WP4, WP5 in parallel | Each owns its files, its strings and its CSS block |
| Rework | WP3 to WP5 | One round after Timothy's looks at WP3 and WP4 |
| Wave 3 | WP7 | After paywall v2 is on main: rebase, the v2 sheet, integration, gates, the store set |

### WP6. The 1.0 truths on iPad (from main)

- **Files:** `lib/native-haptics.ts` (write `ethos.haptics.caps`); `lib/haptics.ts:772-775` (`hapticsHere` reads it); `lib/graphics.ts` (the boot re-check, `:162-168`, and `liteDevice`); `app/settings/accessibility/page.tsx:34-44` only (the row's decision); their tests; `scripts/check-haptics.mjs` (legs).
- **Contract:** 5.6, "The 1.0 fix". No copy changes; no layout changes.
- **Tests:** unit tests for the cache, the row's three sources and the re-check (a stored `"device"` with an iPad agent, and with an iPhone agent whose caps say no, is removed; `"crash"` stays; a chosen setting wins). check-haptics legs: an iPad agent (no row, nothing played); an iPhone agent with the plugin saying yes (row present at first paint, nothing shifts); the plugin saying no (no row on the next visit); the plugin missing (agent rule). A look-native leg seeds `ethos.lite=device`, loads with an iPad agent, and asserts `data-graphics=full`, no `data-motion`, and no "iPhone" on Appearance.
- **Gate:** Settings, Accessibility in the app shell at 390x844, light and dark, captured on main before the change and compared box for box after it; check-haptics; `tsc`, `npm test`.
- **Done:** a 1.0 iPad shows no Haptics row and no Lite, and every iPhone's Settings is unchanged.

### WP0. The switch, the column token, the golden in CI (wave 0)

- **Files:** `lib/regular.ts` and its test (new); `app/layout.tsx` (the head script; `:158` to `max-w-(--col)`); `app/globals.css` (tokens including `num-display` and `num-pane`, the three variants, the empty blocks, `.swipe-clip` `:1405-1415`, `.toast-dock` `:7754-7763`); the 30 `max-w-[430px]` sites outside `app/workbench`; `components/Nav.tsx:380`; `app/hostile/page.tsx:680, 947`; `lib/column.test.ts` (new); `scripts/check-phone-golden.mjs` and `scripts/golden/phone-layout/*.json` (new); `.github/workflows/ci.yml` (the `phone-golden` job); `scripts/check-ipad.mjs` (the loader and the switch matrix); `scripts/look-ipad.mjs` (new); `docs/look/ipad/before/` and `docs/look/ipad/mock/`.
- **First commit, on the untouched base:** the golden, and the before and mock sheets.
- **Contract:** `regularMode(v: string | undefined): "off" | "new-shell" | "all"`; `regularHere(userAgent: string, mode): boolean`; `<html data-regular>` set before paint; `roomy:`, `regular:`, `wide:` (3.2); `--col`, `--col-read`, `--col-wide`, `--col-split`; `data-col` and `data-ground` read through `:has()`.
- **Tests:** off is false everywhere. `new-shell` is false for `EthosApp/1.0`, `1.0.1`, `0.6` and every browser, and true for `EthosApp/1.1` and `1.2`, with an iPad or an iPhone agent. `all` is true everywhere. `lib/column.test.ts` fails on a literal 430 outside the tokens and outside `app/workbench`.
- **Gates:** `tsc`, `npm test`, the golden (off and `all`) locally and in CI, check-gaps and check-today at phone sizes.
- **Done:** with the flag off nothing moves anywhere; with `all`, every page at 600 or wider sits in the read column with full-window grounds, and nothing else changes.

### WP1. The shell at regular width (wave 1)

- **Files:** `components/Nav.tsx`; `app/globals.css` (the shell block; the nav at `:4869-5050`; `.screen-bar` and the BackLink row with `--window-lead: 0px`); `components/TabSwipe.tsx`; `components/ui/Overlay.tsx` (`:233, 836, 872, 947-957`; sheet CSS `:1553-1620`); `components/ui/FooterShelf.tsx`; `components/ui/ScreenHeader.tsx`; `lib/text-size.ts`; `lib/device-word.ts` and its test (new); `lib/native-shell.ts` (`browserStyle`) and its call sites `lib/native-oauth.ts:152`, `lib/native-shell.ts:148`, `components/AiConsentGate.tsx:239`, `components/Paywall.tsx:1047` (those lines only); `scripts/ipad-legs/shell.mjs`.
- **Contract:**
  - The capsule at the top at regular (3.4); `--nav-clear` there is 40 plus the bottom safe area; the tab swipe under 441 only.
  - Sheet placement in CSS (3.6): bottom under 600 wide or 600 tall, `form` (540) or `page` (720, `variant="page"`) otherwise, re-placed on any crossing. Gesture maths read the panel's current box.
  - FooterShelf docks under 600 wide only. The text zoom on an iPad agent is clamped to 1.17 from `screen` alone (3.9).
  - `deviceWord()` gives "phone" or "iPad" from the agent; `browserStyle()` gives "fullscreen" on an iPad.
- **Tests:**
  - Unit tests for `deviceWord`, `browserStyle` and the zoom clamp.
  - Legs in `scripts/check-sheets.mjs` and `scripts/check-sheet-touch.mjs` at 820x1180 and 1180x820: centred, swipe to close, scrim, Escape, focus returned.
  - `scripts/ipad-legs/shell.mjs`: each sheet open while the window steps 1180, 683, 590, 375 wide (3.10).
  - `scripts/check-nav.mjs`: the top capsule, digits 1 to 5, ⌘K, the hide rules. `scripts/check-swipe.mjs`: no swipe from 441.
  - `scripts/check-text-size.mjs`: an 820 screen in a 375 window, two steps up, lays out at 320 or wider; a 320x900 window two steps up reports its width (best effort).
  - `scripts/look.mjs` and `scripts/check-targets.mjs` gain a height parameter (both fix 844 today, `:92` and `:126`).
- **Look:** Today, Settings and the Premium sheet at the six sizes, the form sheet's entrance and a 600 crossing as strips. Timothy looks once (20 minutes).
- **Done:** the golden passes, and the sheets and the capsule pass at iPad sizes and across crossings.

### WP2. Native and CI (wave 1)

- **Files:** `scripts/ios-plist.mjs`; `scripts/ios-setup.mjs`; `lib/ios-plist.test.ts`; `capacitor.config.ts` (`preferredContentMode`, the agent from `APP_VERSION`, `server.url` from `ETHOS_SERVER_URL` in the simulator build); `lib/native.ts:27`; `native/ios/App/App/CapacitorView.swift` (orientations by idiom on the bridge, `sizeRestrictions`, the probe under `ETHOS_PROBE`, the Debug session seed, the `--window-lead` writer if the probe calls for it); `.github/workflows/ios.yml` (inputs, the door guard, push archives only, the assertions, `ipad-universal`, `ipad-27`); `native/ipad-ui-tests/` (new); `scripts/supabase-standin.mjs` (new); `docs/native/ios.md`.
- **Contract:** 5.1 to 5.4, 5.7 and 5.9's CI. A run with universal off makes the same archive as today apart from the agent's version. No run in this package uploads.
- **Tests:** `lib/ios-plist.test.ts` in both modes, the agent string, and a workflow lint that `universal && upload` without `ipad_door_ok` fails its first step.
- **Gates (CI rounds, upload off):** a branch run with universal off (`UIDeviceFamily (1)`, both keys portrait); a run with universal on at 1.1 (`(1, 2)`, the `~ipad` key with all four, the probe's lines, the three iPads' shots in four orientations against the fixture server, the take across a rotation and a resize uploaded); the same app on `xcode-27`.
- **Done:** the probe's answers for an iPhone-only build and for 1.1, on 26 and 27, are written into `docs/native/ios.md`, settling every unknown in 5.3, 5.4 and 5.9 a simulator can settle.

### WP3. Arrive: the room, sign in, the introduction, the pact, Today (wave 2)

- **Files:** `components/room/*` and `art/*`; `components/AuthForm.tsx`; `lib/apple-auth.ts:226`; `app/welcome/page.tsx`; `components/LessonScreen.tsx`; `components/ShakePact.tsx`; `lib/onboarding.ts` (`PACT_COPY` only); `app/page.tsx`; `components/home/*`; the "arrive" CSS block; `scripts/ipad-legs/arrive.mjs`.
- **The room's art.** Extend the nine flat layers sideways to about 1600 wide for portrait and 2400 for landscape (`components/room/art/geometry.ts:4-10`). If it does not pass the look loop, fall back to the art at window height on `--room-deep`, the door in a 560 column.
- **Contract:** section 4's rows, D6, the pact on iPad (5.6), `--rows-end` replaced at regular by the grid's own row, and Today's grid surviving a resize mid-spin.
- **Tests:** iPad legs in `scripts/check-today.mjs`, `scripts/check-onboarding.mjs`, `scripts/look-welcome.mjs` and `scripts/check-room.mjs` (the door's taps at the six sizes); check-gaps at the iPad sizes fails a band over 64 and reports 375x1180 and 320x900; the resize steps on Today.
- **Look:** the room, sign in, every introduction step, and Today on an open day and on One more, both themes, six sizes. Timothy looks (20 minutes), then one rework round.
- **Done:** no band over 64 at the full iPad sizes, the 4.0 proxy holding on these screens, and the golden.

### WP4. The loop: recorder, games, wait, glance, sheets' sizes, streak moment, Since day one, Premium v1 (wave 2)

- **Files:** `app/rep/page.tsx` (including `:2986`); `components/rep/*`; `components/RepResult.tsx`; `components/StreakMoment.tsx`; `components/ComparisonCard.tsx`; `components/Paywall.tsx` (widths only); `components/AiConsentGate.tsx` (placement only); `lib/permission-help.ts:65`; the "loop" CSS block; `scripts/ipad-legs/loop.mjs`.
- **Contract:** section 4's rows and the display sizes in 3.5. Demos up to 320 through DemosArt's real size. Every number on `variant="page"`. The glance's word ceiling and its sound and haptic times unchanged. A take survives rotation and resize (3.10).
- **Tests:**
  - iPad sizes in `scripts/look-glance.mjs` (`LOOK_SIZES`), `scripts/look-streak.mjs`, `scripts/look-since-day-one.mjs` and `scripts/look-scored-used.mjs`.
  - `scripts/check-app-money.mjs`: v1's Subscribe and price on the form sheet's first screen at 820x1180, 1180x820 and 1180x600. `scripts/check-ai-consent.mjs`: an iPad leg.
  - Record on the first screen at every iPad size and window; the resize steps during a take (Record, Stop, the trace).
- **Look:** the recorder (idle, ready, recording, a game), the glance (daily, capped, first take), Every number, the streak moment and Premium v1, at the six sizes, with strips of the count, the stars and the sheet. Timothy looks (20 minutes), then one rework round.
- **Done:** bands at 64 or under at the full iPad sizes, the golden, and check-app-money at its full count.

### WP5. The tabs, Settings and the words (wave 2)

- **Files:** `app/lessons/**`; `app/practice/[trait]/page.tsx`; `app/lesson/[unit]/page.tsx`; `app/games/page.tsx`; `app/boss/page.tsx`; `app/hostile/page.tsx`; `app/history/page.tsx`; `components/log/*`; `app/rep/[id]/page.tsx`; `app/you/page.tsx`; `app/say/**`; `app/shop/page.tsx`; `app/upload/page.tsx`; `app/settings/**` (on `accessibility/page.tsx`, the strings at `:68, 76, 81, 88` only, since WP6 owns the row); `components/settings/*`; `content/settings-help.ts`; `components/TermsBilling.tsx`; `app/(marketing)/{about,privacy,terms}/page.tsx`; the "tabs" CSS block; `scripts/ipad-legs/tabs.mjs`.
- **Contract:** section 4's rows (with D8's cut) and the WP5 rows of 5.6's inventory. Settings, Upload and a stored recording name `read`; the others `wide`.
- **Tests:** iPad legs in `scripts/check-lessons.mjs`, `scripts/look-settings.mjs`, `scripts/look-log-simple.mjs`, `scripts/look-say-it-better.mjs` and `scripts/check-privacy-data.mjs`; `PHONES=` at the six sizes for `scripts/look-bands.mjs` (Hostile, the boss, the Lessons hero); the copy leg over Settings and Privacy with an iPad agent.
- **Look:** every tab, the lesson page, the boss lobby, a Hostile question, and Settings, Account and Plan, at the six sizes.
- **Done:** bands at 64 or under at the full iPad sizes, the golden, and no device word false on an iPad.

### WP7. Rebase, the v2 sheet, integration, gates, the store set, release prep (wave 3)

- **Merge** WP1 to WP5 into the session branch with `--no-ff`, never a reset (#760). Then, once paywall v2 is on main, rebase on main and, in a clean worktree of main with no iPad commits, recapture the phone golden there; the branch is held to that.
- **Paywall v2's sheet.** Put `components/premium/AppSheetV2.tsx`'s widths on the tokens (it copies v1's frame and its two `max-w-[430px]`, so `lib/column.test.ts` fails until then), and add check-app-money's v2 legs at 820x1180, 1180x820 and 1180x600.
- **`scripts/check-ipad.mjs`:**
  - The switch matrix: `EthosApp/1.0` with an iPhone agent at 1180x820 shows the 430 column (or D9's fit); `EthosApp/1.1` with an iPad agent shows regular; `EthosApp/1.1` with an iPhone agent at 700x900 and 1180x820 shows regular with the iPhone's Haptics row and words; a browser with the flag unset shows the column.
  - No sideways overflow at any size; the capsule's position; sheet placement; the resize legs from every package.
  - The 4.0 proxy's two checks (3.3) at every regular and wide size.
  - The copy leg (5.6).
- **WebKit before main:** `ipad-universal` and `ipad-27` against the fixture server on the rebased branch (5.7).
- **Gates:** every existing gate at phone sizes with the flag unset and with `all` (about 82 runs, one at a time), the golden, every iPad leg, `tsc`, `npm test`, `next build`.
- **Look:** a contact sheet of every screen in section 4, before and after, at 820x1180 and 1180x820.
- **The store set:** `scripts/look-ipad-store.mjs` (5.8, D5), compared with the simulator shots.
- **Docs:** STATE.md ("The iPhone app" becomes "The app", with an iPad paragraph; the "Desktop shell" line under "Open, with the leaning answer" retired); DESIGN.md (rule 7's sizes, a short regular-width section from section 3); DECISIONS lines; `docs/native/app-review.md` (6.4).
- **Release prep:** 6.3 written out as Timothy's checklist.
- **Done:** every gate at its base count, the 4.0 proxy holding, WebKit shots seen, the store set rendered, and the branch ready to merge after 1.0.1's approval.

## 8. Risks and App Review exposure

| # | Risk | Exposure | What holds it |
|---|---|---|---|
| R1 | The one-way door | Permanent; possibly from the first universal upload | No universal upload before 1.0.1 is released; ios.yml's `upload` and `ipad_door_ok` (5.1); manual release |
| R2 | 4.0, "uses only a portion of the screen" (https://developer.apple.com/forums/thread/800657) | High if any page stays a strip; for 1.0.0 and 1.0.1 on iPadOS 27, the same as on 26 (the window only scales, 5.9) | Full-window grounds and the read column (3.3); the two-part proxy in check-ipad; 5.9 (done: no widening); D9 only for a 1.0.x on the iOS 27 SDK |
| R3 | The web layout reaching 1.0.x, or the reviewer of 1.0.1 | High: a deploy is the app | The `new-shell` gate (3.2); the golden in CI on every push; nothing iPad on main before 1.0.1 is approved |
| R4 | Desktop content mode ignoring the meta viewport and sending Macintosh | Text size and widths wrong | `preferredContentMode: "mobile"` (5.4), checked by the probe |
| R5 | No rotation, if the bridge's mask stays portrait on iPad | iPad stuck in portrait | The bridge override, which the template AppDelegate's proxy asks (5.3); the XCUITest legs |
| R6 | ITMS-90474 for a portrait-only iPad | Upload refused | All four orientations on iPad (D2) |
| R7 | Window controls over the back chevron | A tap that cannot be hit | The probe, then `--window-lead` (5.3) |
| R8 | 4.2 notes claiming Core Haptics on iPad | A false claim | 5.6 and 6.4 |
| R9 | 2.3.3: iPad screenshots that misrepresent the app | Metadata rejection | Renders of the iPad layout checked against simulator shots (5.8) |
| R10 | Macs or Vision Pro running an untested build | Faults there, from 1.0.0 on | D7, before Friday |
| R11 | Paywall v2 and iPad in the same files: `components/Paywall.tsx`, `components/premium/AppSheetV2.tsx`, `app/history/page.tsx`, `app/settings/plan/page.tsx`, `components/DemosArt.tsx`, `app/globals.css`, `capacitor.config.ts`, `lib/native.ts`, `.github/workflows/ios.yml:46` (docs/paywall-v2/plan.md section 7, the **Files:** lines of WP4, WP5 and WP6) | Conflicts, a wrong version | Cut from `wt-pv2` wave 0; rebase after paywall v2 merges (WP7); WP2 merges after paywall v2's step 3 |
| R12 | 1.0 iPad users updating to 1.1 | A lost session, or Lite and reduced motion kept | WP6's re-check; the install-over leg in 6.3 step 4 |
| R13 | The text zoom fixed at boot while windows resize | Layout under 320 | The screen-only clamp (3.9); 320 windows best effort |
| R14 | A floating keyboard over a centred card or a docked tap | A hidden tap | Centring in `visualViewport`; the device pass |
| R15 | Browser popovers with no size | An odd sheet in review | `browserStyle()` (5.5) |
| R16 | iPadOS 27's resizable environments | Orientation ignored; iPhone builds widened in Mirroring (1.0.0, on the iOS 26 SDK, only scales on a 27 iPad: 5.9) | The layout reads width only (3.1); `ipad-27` in CI; the SDK stays 26 for 1.1, the runtime is 27 (5.9) |
| R17 | The room's art, extended by an agent, reading as patched | The first frame looks cheap | WP3's fallback; Timothy's look and a rework round |
| R18 | A layout bug only WebKit draws | Found on production | The simulator against the fixture server before main (5.7) |

## 9. Effort and calendar

**Agent time:**

| Step | Packages | Agent days, full (D8 a) | With the cut (D8 b) | CI rounds |
|---|---|---|---|---|
| From main | WP6 | 0.5 | 0.5 | none |
| Wave 0 | WP0 | 1 | 1 | the ubuntu job |
| Wave 1 | WP1, WP2 | 1.5 to 2 | 1.5 to 2 | WP2: 4 to 8 on GitHub's Macs, 30 to 45 minutes each, queues aside (`ios.yml:264`) |
| Wave 2 | WP3, WP4, WP5 | 2.5 to 4 | 1.5 to 2.5 | none |
| Rework | after Timothy's looks | 1 to 1.5 | 1 | none |
| Wave 3 | WP7 | 2 to 3 | 1.5 to 2 | 1 to 2 |
| | **Total** | **8.5 to 12 working days** | **7 to 9** | |

**Timothy's hours (about 7 to 9):**

| What | Time |
|---|---|
| Read this plan and decide D1 to D9 | 60 minutes |
| Before Friday: the iPadOS 27 check and the two availability settings | 20 minutes |
| Looks: WP1, WP3, WP4 and WP5, and one rework round on WP3 and WP4 | 2 hours |
| The device pass, and a second pass after its fixes | 2 hours 15 minutes |
| Approve the store set | 20 minutes |
| App Store Connect: the 13-inch set, submit with manual release, release | 45 minutes |
| Answering anything the review asks | 30 to 90 minutes, if needed |

**Calendar (estimates; Apple's dates are unknown):**

- **16 to 18 Dec.** Timothy decides; the iPadOS 27 check and D7 before Friday. WP6 is written on its own branch from main, and WP0 to WP2 run on the iPad branch, with simulator rounds only. 1.0.0 goes to App Review on Fri 18 Dec.
- **While 1.0.0 is in review.** Wave 2 and the rework round on the branch.
- **After 1.0.0 is approved.** WP6 (and D9's fit) merges to main on a day no build is in review. Paywall v2 merges, and 1.0.1 goes to TestFlight and review. WP7 rebases and runs on the branch.
- **After 1.0.1 is approved.** The iPad web packages and WP2 merge with everything off.
- **After 1.0.1 is released.** `new-shell`, the first universal TestFlight 1.1, the device pass and the store set. 1.1 is submitted in late January 2027 at the earliest; February is realistic.

## 10. Open questions

1. **iPadOS 27 and 1.0.0.** Answered 16 Dec: 1.0.0, built with the iOS 26 SDK, does not widen on iPadOS 27. Its window only scales at the phone's shape, the app stays 375 by 667 points, and turned sideways it stays a portrait phone (5.9).
2. **Window controls.** Does WKWebView's `env(safe-area-inset-top)` clear them? The probe (5.3).
3. **Floating keyboard.** Does a floating or split keyboard shrink `visualViewport` (`lib/keyboard-up.ts:11, 36-41`)? The device pass.
4. **⌘K and hover.** Does WKWebView pass ⌘K to the page, and does a trackpad match `(hover: hover) and (pointer: fine)` for the Search hint (`app/globals.css:7972`)? The device pass.
5. **Simulators (answered).** macos-26 has the iPad Pro 13-inch and 11-inch (M5), the iPad Air 11-inch (M3 on 26.2, M4 on 26.4 and 26.5), the iPad mini (A17 Pro) and the iPad (A16), with Xcode 26.6 (5.7). Open: whether the `xcode-27` image has iPadOS 27 runtimes.
6. **The two availability settings.** Their values today (D7).
7. **The listing.** Do the description or subtitle say "iPhone"? `listing.md` is not in this checkout.
8. **13-inch portrait.** Is one 760 column at 1032 enough? WP3's look loop decides and logs it.
9. **The web.** Should the regular layout go on for browsers (`all`) after 1.1? Recommended after 1.1's approval, as its own deploy.
10. **Later.** Settings as two panes, anchored popovers, and D8's remaining panes: 1.2.
11. **The door's real rule.** Does App Store Connect compare a new upload with the last released, approved or uploaded version? This plan does not test it; 0.4's rule makes the answer not matter.
12. **Apple's holidays.** Whether Apple's holiday period moves the review dates in section 9.

## 11. Review notes

The 16 Dec review raised 20 findings, numbered here in its order (1 the door, 2 iPadOS 27, 3 Lite, 4 the 1.0 haptics fix, 5 the golden, 6 file ownership, 7 the paywall v2 base, 8 the 70% gate, 9 copy, 10 text size, 11 orientation, 12 live resizing, 13 WebKit, 14 430 to 599, 15 Mac, 16 effort, 17 merge timing, 18 the version input, 19 the probe, 20 stale facts). Each was checked against the code, the paywall v2 branch, Capacitor's template and Apple's pages. The plan above takes every finding except the parts below.

- **Finding 11, the orientation override "aimed at a controller UIKit does not ask": not taken as written.** The root is a `UIHostingController`, but Capacitor 9's template AppDelegate already implements `application(_:supportedInterfaceOrientationsFor:)` and forwards it to `ApplicationDelegateProxy` (`App/App/AppDelegate.swift:19-24` in `node_modules/@capacitor/cli/assets/ios-spm-template.tar.gz`). The proxy asks the bridge controller inside the host for its `supportedInterfaceOrientations` (`node_modules/@capacitor/ios/Sources/Capacitor/CAPApplicationDelegateProxy.swift:32-51`), so overriding that property on `EthosBridgeViewController` works. The suggested `extension AppDelegate` with the same method would be a redeclaration and would not compile. Taken from the finding: R5 is uncertain rather than settled, and the lock during a take is dropped in favour of a recorder that survives rotation and resize.
- **Finding 4, "reserve the row's height until the answer is known": not taken.** The row is decided before paint from the in-memory answer, then the cache, then the agent rule, and it never changes after paint. A first visit that disagrees is corrected on the next. Reserving height for a row that may not come would leave an empty band at the page's foot, and the cache is normally warm because the plugin is asked as soon as a screen with a tap draws.
- **Finding 9, "the pact also asks for motion permission on a tablet": taken with a correction.** In the app, motion is granted without a prompt, because Capacitor answers WebKit's ask (`components/room/Room.tsx:902-904`). Skipping `askMotion` on iPad is still taken: it matters in iPad Safari under `all`, and the hold is the iPad's way to promise.
- **Finding 5, "require it before merging to main": taken as a merge rule.** A required check is a GitHub branch protection setting only Timothy can change, so the plan makes a green run the agents' rule and offers him the setting. Added beyond the finding: the CI job compares the merge base and the head on the same runner, because a golden committed from one machine drifts in font rasterising on another.
- **Finding 13, the WebKit check: taken, with a gap named.** The fixture data reaches pages through Playwright's `page.route`, which a simulator cannot use. So the plan adds an HTTP stand-in and a Debug session seed, with signed-out screens and iPad Safari as the fallback.
- **Finding 2's "the 1.1 binary in Mirroring can exceed 600": taken.** One nuance: on an iPhone's own screen the portrait lock still holds, and in Mirroring apps "will always be running in the portrait interface orientation" (WWDC26-278). So D2 stands, and the layout reads only width.
- **Finding 1, keep the push-to-main upload rule: superseded by finding 18.** After 1.0.0's approval an upload at 0.6 is refused, so pushes archive only and only the Run button uploads.
