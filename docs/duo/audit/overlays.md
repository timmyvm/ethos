# Overlays: every popup, sheet, toast, error, empty and loading state

Read at commit d678a49; every line number is from there, and 3b7dcef on top of it adds only new files. Read-only: I changed nothing in the repo.
Sizes are CSS px at 390x844 unless said. `rounded-*` radii are the token value; Chromium draws the corner a third larger (superellipse, globals.css:8056-8110), so `rounded-t-sheet` (20) measures 27 in a Chromium shot and 20 on an iPhone.
Each row: what it is, **when** it shows, where in the code, what it looks like now, its words and buttons, and the **camera** that reaches it. Tick a row when it has been redrawn AND looked at in light and dark.

"Proof" means I photographed it myself for this audit with a scratch camera (mocks only): `(session scratch, not kept) audit/overlays-work/cam.mjs <scene>`, shots in `(session scratch, not kept) audit/overlays-work/shots/`. See section 6.

---

## 0. The short version

- **One modal shell, used 14 times.** Every sheet goes through `components/ui/Overlay.tsx` (dialog role, focus trap, Escape, scroll lock, finger drag, spring). There is no `window.confirm`, no `alert()`, no native `<dialog>` and no second modal library. Redraw the shell and its head once and 14 sheets change.
- **The insides do not agree.** The grabber is drawn in 8 places; 4 title sizes; 6 different ways out; 3 grounds; 2 side paddings; "Done" stands on three different lines.
- **About 12 different looks for "it failed".** Card, one-line link, rust box, bare rust, terracotta on plum, cream on plum, stone text over a sheet's tap, recorder panel, mic card, full page, grey settings row, and the Shop's plain card.
- **6 confirms, none of them a popup.** All unfold in place, with 4 different button recipes.
- **4 toasts share one capsule**; the Shop's purchase note is a card pretending to be one.
- **`EmptyState` is dead code.** Every empty state is drawn by hand.
- **Missing altogether:** `app/global-error.tsx`, any `loading.tsx`, a web offline page.
- **The "before" gallery holds 2 of the 14 sheets** and no toast, confirm, error, 404, offline, empty or loading state. I took 78 shots for this audit, covering 51 of the 109 rows (section 6), so most of them now have a before.
- **Two things to fix whatever the look:** "Try again" on "The test didn't load" does nothing, and a Log or You that can't be read is a blank white page with one grey line (section 5).

---

## 1. The shared parts (redraw these first)

| Part | Where | Today |
|---|---|---|
| Sheet shell | components/ui/Overlay.tsx:947-994 | wrapper `fixed inset-0 z-50 sheet-scrim flex items-end justify-center`; panel `outline-none! sheet-panel ${className}`; `variant="full"` exists (:218-234, :949), 0 live uses |
| Scrim | app/globals.css:1591-1605 | `::before`, `--color-stage` at 42%, `blur(2px) saturate(110%)`, fade 300ms in, 260ms out; 62% and no blur under reduced transparency (:5336) and Lite graphics (:5373) |
| Rise | globals.css:1609-1622, lib/spring.ts | `--spring-sheet-in`, 562ms; out on a JS spring that takes the finger's speed |
| Sheet surface | typed out in each sheet | the common form is `elev-3 w-full max-w-[430px] rounded-t-sheet bg-raised px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2` (you:1372, SupportSheet:34, PremiumHave:32); 8 more sheets vary it (padding, foot, max height, edge, ground); the 3 plum ones wear `.card-premium`. All 14 carry `--shadow-3`; none has an edge in light |
| Sheet head | components/ui/SheetHead.tsx:24-59 | 44px row: grabber `h-1 w-10 rounded-full bg-stone-300` in the middle, a text button "Done" at the right `press font-display min-h-11 min-w-11 shrink-0 rounded-control px-3 text-detail font-semibold text-ink`. Used by 7 sheets |
| Elevation | globals.css:1000-1035 | `--shadow-1/2/3` through `.elev-1/2/3`. `elev-3` is written 13 times, 11 of them sheets (section 3) |
| Toast capsule | globals.css:7780-7916 | `.toast-dock` fixed z 25 over the tab bar; `.toast` pill, max 350, min 48 tall, ink ground, `inset 0 0 0 1px var(--color-ink-edge), var(--shadow-3)`; `.toast-action` 36 tall pill in 16% of the ground colour |
| Error card | components/ui/ErrorState.tsx:22-53 | `card p-4`, title 14/700, body caption stone-500, a `rounded-tap border border-edge bg-surface min-h-11` "Try again" |
| Error line | ErrorState.tsx:71-101 | one caption line in stone-500 with "Try again" underlined inside the sentence |
| Empty | components/ui/EmptyState.tsx:16-41 | `card p-5 text-center`; **0 uses** |
| Skeleton | components/ui/Skeleton.tsx, globals.css:2376-2420 | sand bar, `rounded-control`, 1.5s sweep, waits 300ms before it draws |
| Unknown | components/ui/Unknown.tsx | a short bar for a number not known; 5 uses, beside 13 typed dashes doing the same job: 8 short (calibrate:422, :425, practice/[trait]:519, shop:216, you:718, :1259, :1383, TestTile:236) and 5 long (active:221, :232, :335, ComparisonCard:240, EthosScore:90) |
| Shelf | components/ui/FooterShelf.tsx:22-45 | `sticky bottom-0 z-10 -mx-5 mt-auto bg-ground px-5 pt-4 pb-[max(16px,env(safe-area-inset-bottom))]` |
| Taps | lib/ui.ts:24-107 | `ACTION_CLASS` ink pill 48; `ACTION_TONAL_CLASS` pill cut from the card, with its own glow; `ACTION_ARROW_CLASS`; `DISABLED_CLASS` (all `!important`); `WAITING_TAP_CLASS` |

Stacking order, low to high: undo, landed and kept toasts 25; sign-in note and under-bar toast 40; sheets 50; paper grain over everything 60 (`body::after`, globals.css:1110); Shake pact 80; Google-taken cover 200.

---

## 2. The checklist

### A. Sheets (all through Overlay)

- [ ] **1. A trait.** When: tap a row under "Trait levels" on You (app/you/page.tsx:882). Where: app/you/page.tsx:1350-1436, mounted :1139. Look: the shared surface, neutral, `elev-3`; measured 390x479. Eyebrow "Trait" with its dot, name 26/800, how you speak it as a large number, level meter, XP line. Buttons: "Done" (text, top right); "Practise Pausing" ink pill, only for the five traits the lessons teach. Camera: scripts/look-trait-xp.mjs, scripts/look-levels.mjs. Proof: `trait`.
- [ ] **2. First reminder ask.** When: 2.4s after the first scored take of the day lands, once ever, never in the iPhone app (`native: isNativeApp()`, components/rep/ReminderAsk.tsx:150). Where: ReminderAsk.tsx:245-272, body :427-540. Look: the only centred sheet; Demos with a clock at 120 on a sky coin; bottom padding 20 not 24. Words: "Same time tomorrow?" / "Your reminder isn't on yet"; "One a day, only on days you haven't practised yet."; an hour field (`rounded-control border border-edge bg-surface min-h-14` over a native `<select>`). Buttons: "Remind me", "Not now". States: saving (60% opacity), saved "Tomorrow, 6 to 8 pm." then it closes itself after 1.5s, failed "That didn't save." with "Try again", blocked with "Done". Camera: scripts/look-reminders.mjs (glance-ask, -chosen, -saved, -failed, -denied, -blocked, -install). Needs a server started with NEXT_PUBLIC_VAPID_PUBLIC_KEY; the one on :3123 has none, so this sheet cannot show there.
- [ ] **3. Every number.** When: tap the glance's door, or "See every number", after a take (app/rep/page.tsx:4934-4946, mounted :4998). Where: components/rep/WholeRecording.tsx:43-114. Look: near full height; ground colour, not raised; 1px edge in dark only; title 17/700 on the left; hairline appears under the head once scrolled; its own copy of the Done button (:80-87); a fixed foot with the arrow tap. Camera: scripts/look.mjs `rep-sheet` (before photo exists).
- [ ] **4. A word.** When: tap any word in a transcript (Every number, a stored recording, an upload; components/InteractiveTranscript.tsx:128). Where: components/WordSheet.tsx:82-433. Look: the word itself at 34/800, no eyebrow row when plain; its own grabber (`mb-4`, `pt-3`) and its own Done (:267-274). States, each its own row to check: filler ("Pause instead"); small word ("Nothing to swap in a word this small."); loading (3 bars, :349-354); failed (:361, "The alternatives didn't load." or "You're offline, so the alternatives didn't load.", with a **square-cornered** 103x44 "Try again", not a pill); "Try instead" rows with Save and Saved; "Keep it"; save failed (:407 "That didn't save. Tap Save to try again."); the door row "Say it better". Camera: scripts/look-words.mjs (sheet-filler, -vague, -repeat, -word, -word-loading, -word-failed, -saved, stored-sheet). Proof: `words` (loading, failed, filler).
- [ ] **5. AI consent.** When: the server answers 428 after Stop; on entering Hostile Q&A, the Say it better test and Upload; on looking up a word; on a waiting take. Where: components/AiConsentGate.tsx:134-238; mounted by the rep, hostile, say and upload layouts and, with `stay`, on Today (app/page.tsx:915) and the Log (app/history/page.tsx:406). Look: shared surface, 390x393, left-aligned, 26/800 title, two bullets with 6px dots, a terracotta "Privacy" link. Words: "Before Ethos scores this" / "Before your first round" / "Before Ethos looks this up". Buttons: "Agree" ink pill, "Not now" stone text 44 tall; failed adds "Your answer didn't save." and the tap turns to "Try again". Camera: `SHOTS=<dir> node scripts/check-ai-consent.mjs`; the plain fixtures never ask. Proof: `consent`.
- [ ] **6. A swap (Say it better).** When: tap a row on /say (app/say/page.tsx:297, :330, mounted :354) or the glance's "you said it" token (app/rep/page.tsx:5058, no Remove there). Where: components/say/SwapSheet.tsx:61-162. Look: shared surface; the old phrase struck through over the better one at 26/800; quotes from your recordings. Buttons: "Done", and "Remove" as plain text. Camera: scripts/look-say-it-better.mjs `sheet`, scripts/look-proof.mjs `door`. Proof: `swap`.
- [ ] **7. The support line.** When: a transcript sounds like someone thinking of harming themselves (lib/support-line.ts:23-42), on results, a stored recording and Hostile. Where: components/SupportSheet.tsx:18-69; components/RepResult.tsx:774, app/hostile/page.tsx:765. Look: shared surface, 26/800 title "If things feel heavy right now". Buttons: "Close" (not Done), "Call Lifeline on 13 11 14" ink pill (a `tel:` link), the site as a text link, then a second way out "Back to my results" / "Back to Hostile Q&A". **No camera in scripts/ reaches it** (grep of every .mjs). docs/look/support has old shots. How to reach: record with /api/analyze answering a transcript that contains one of the phrases. Proof: `support`. Redraw it calmly: no bounce, no mascot, no celebration.
- [ ] **8. What Premium gives you.** When: "Explore" on You for a person given Premium by code (app/you/page.tsx:1107, mounted :1135). Where: components/premium/PremiumHave.tsx:26-50. Look: shared neutral surface, plum chip, 26/800 title, benefits with 18px plum glyphs. Buttons: "Done" only. Camera: `LOOK_PLAN=code node scripts/look-true-lines.mjs after have`. Proof: `have`.
- [ ] **9. Paywall v2 (iPhone app).** When: any Premium door inside the app (the gate is components/Paywall.tsx:248-253). Where: components/premium/AppSheetV2.tsx, panel :862. Look: plum `card-premium paywall-glow`, 16px top padding, its own grabber at 30% cream, scrolling middle with fade masks, fixed shelf. States: loading, plans ready, trial, no trial, no product, busy, restoring, waiting for approval (Ask to Buy), kept ("Your purchase went through with Apple": Check again, Email us, Close), refused ("Apple took the purchase and Ethos couldn't confirm it"), other account, needs an account, already have it, "You're in" (paid), "You're in" (trial, with the reminder line). Camera: scripts/look-paywall-v2.mjs, 33 scenes (:141-240). It needs its own server on :4457 and scripts/app-store-stub.mjs.
- [ ] **10. Paywall v1 (web, and app builds with v2 off).** When: any Premium door on the web; 11 mounts in 8 pages (app/page.tsx:916, games:531, boss:519, hostile:913, history:394, you:1144, rep:2539, :3507, :4761, :5239, rep/[id]:462). Where: components/Paywall.tsx:256-1016. Look: plum; "Premium opens everything" 26/700; five benefits; the price stair; tonal pill "Start at A$12.99 a month"; "Not yet"; a closing line. States: busy "One moment…", error in terracotta-300 (:956), needs an account, invite code form (:870-919) with its own error (:904), held plan, unlocked "You're in" (:766), not for sale in this build (:752-763). Camera: scripts/look.mjs `paywall paywall-scrub paywall-end paywall-code` (before photos exist); `paywall-busy -account -error` need NEXT_PUBLIC_CHECKOUT_OPEN=1.
- [ ] **11. Your plan.** When: tap the plan card on You (:1151) or "Manage plan" in Settings, Plan (app/settings/plan/page.tsx:199). Where: components/premium/ManageSheet.tsx:81-483. Look: neutral raised with a dark-mode gradient, 1px edge in dark; heads for price, ending, declined, pending, billed by Apple, ended; content swaps inside a height-animated box (`Morph`, :567-633). Buttons: "Done", "Card and receipts", "Keep my plan", "Cancel plan" as red words; its confirm is row 68. Error at the foot in rust (:477). Camera: `LOOK_PLAN=active3 node scripts/look.mjs <tag> manage manage-confirm settings-manage`; other plans: floor, ending, pastdue, pastdueending, unpaid, unpaidending, incomplete, ended, lapsed, month1. Proof: `manage`, `manage-pastdue`.
- [ ] **12. Your price dropped.** When: opening Today or You in the first days of a new, cheaper month (web only). Where: components/premium/Moments.tsx:103-189. Look: plum; Demos at 112 beside his line; the price rolls down; the stair. Buttons: "Done" in cream. Camera: `LOOK_PLAN=drop4 LOOK_SEEN=3 node scripts/look.mjs <tag> price-drop`. Proof: `drop`.
- [ ] **13. Your picture.** When: tap the coin on You. Where: components/picture/PictureChoices.tsx:105-129. Look: 390x376, 20px side padding (the rest use 24), title 17/700 in the head row, a grouped list of 64px radio rows with 40px coins, then "More poses in the Shop", "Add a photo". Errors: PictureProblem :83-102, its own hand-drawn line. Camera: scripts/look-picture.mjs. Proof: `picture`.
- [ ] **14. Command menu (computers).** When: Command K or the corner hint (components/CommandMenu.tsx:81-88). Where: components/CommandSheet.tsx:24-178. Look: `command-sheet elev-3`, a search field, grouped rows, an `esc` keycap as the way out; nothing found: "Nothing called "zzz"." (:142). Camera: scripts/look-command.mjs (hint, open, typed, lesson, none). Proof: `command`.

### B. Full-screen moments and covers

- [ ] **15. Shake to promise.** When: the end of the introduction's plan (app/welcome/page.tsx:669). Where: components/ShakePact.tsx:209-284; its own portal, `role="dialog"`, `fixed inset-0 z-[80]`, orange #f5600a. Words: "Shake to promise", then "You promised" with "Next" (white-tint pill). There is no way to skip it. Camera: scripts/look-pact.mjs; before/welcome/pact exists.
- [ ] **16. Your streak.** When: leaving the first take of the day that counts (app/rep/page.tsx:4808-4820), or leaving the idle recorder with one owed (:2659-2668). Where: components/StreakMoment.tsx:290-459. Look: flat ground already, flame, a number that rolls, the week's row. Button: "Continue" ink pill. Camera: scripts/look-streak.mjs (roll, freeze, first, calm, second, short, done, pro, repair).
- [ ] **17. Before you go (save your progress).** When: a guest with an email link on its way leaves the results. Where: app/rep/page.tsx:5080-5169. Look: flat ground, eyebrow, 26 title. Buttons: "Save my progress", "Not now" (stone text, `mt-3`, no weight, while the sheets' "Not now" is `mt-1` and 600). Camera: scripts/look-since-day-one.mjs `save*`.
- [ ] **18. Since day one.** When: a free account's third day, on leaving the results. Where: app/rep/page.tsx:5184-5250. Buttons: "See Premium", "Not now". Camera: scripts/look-since-day-one.mjs `progress`.
- [ ] **19. The room (first run).** Where: components/room/Room.tsx: the door :959-1023, "Skip" :1029, the "Your turn" bar with "Done" :1043-1069, the ending sheet `room-sheet rounded-t-sheet` :1082-1147, which is **not** an Overlay. Camera: scripts/look-room.mjs; before/welcome/room-door exists.
- [ ] **20. Under 16.** Where: app/welcome/page.tsx:759-776 and components/AuthForm.tsx:338-347. Words: "Ethos is for 16 and up", "Come back when you're 16. I'll save your seat.", "About Ethos". Camera: none by name; seed localStorage `ethos.under16` = "1" (read at welcome:399 and AuthForm:125), then open /welcome or /signup.
- [ ] **21. Your plan is being made.** Where: app/welcome/page.tsx:1022-1096. Three rows already drawn with a lip (`rounded-control border-2 border-b-4`), ticking every 900ms. Camera: before/welcome/crafting exists.
- [ ] **22. Opening splash and its lift.** Where: components/Splash.tsx, components/SplashLift.tsx. Camera: scripts/look.mjs `splash` (before photos exist).
- [ ] **23. "That Google account already has Ethos. Signing you in…"** Where: components/GoogleTakenSwitch.tsx:75-84, `fixed inset-0 z-[200] … bg-ground`: a blank page with one grey sentence. Camera: scripts/check-signup-existing.mjs walks through it; I did not confirm it saves a picture of this moment.
- [ ] **24. Account deleted.** Where: app/settings/data/page.tsx:365-386. Demos asleep at 160, "All gone", "The door stays open". Camera: scripts/check-privacy-data.mjs (SHOTS).
- [ ] **25. Back from paying (web).** Where: components/premium/Moments.tsx:36-93, app/you/page.tsx:1077-1087. "Switching Premium on…", the slow line, then on. Camera: scripts/look.mjs `checkout-return` (before exists).
- [ ] **26. Think time.** Where: app/rep/page.tsx:3048-3082 and :3470-3480 (phase `frame`): a countdown, "seconds to think", "Shape it like this", a notes box, the tap "I'm ready". Not an overlay; listed because it replaces the recorder. Camera: none by name; seed `ethos.prefs` with `frameStep: true`.

### C. Toasts, notes and banners

- [ ] **27. Undo.** Where: components/ui/Toast.tsx:24-116, 6s, held while touched. Mounted on Today (app/page.tsx:910), the Log (history:403), the recorder (rep:3497, `at="under-bar"`), Say it better (say:380). Words: "Take deleted.", "decide on removed", with "Undo" (and a ⌘Z key on a computer). Camera: `SHOTS=<dir> node scripts/check-in-transit.mjs` leg j; `ONLY=delete node scripts/check-take-outcomes.mjs`; scripts/look-say-it-better.mjs `undo`. Proof: `swap` (toast-undo).
- [ ] **28. "Recording kept until you agree".** Where: components/AiConsentKept.tsx:21-67, on Today (app/page.tsx:900), with "Agree". Padding set inline because `.toast` is unlayered CSS and beats utilities. Camera: scripts/check-ai-consent.mjs, scripts/check-in-transit.mjs leg f.
- [ ] **29. "Your 0:34 recording scored 665. It's in your Log."** Where: components/OutboxRetry.tsx:90-151, on Today (:909) and the Log (:402). No action, inline padding, wraps to two lines. Camera: scripts/check-in-transit.mjs leg d.
- [ ] **30. Signed in to your account.** Where: components/AuthNote.tsx:20-47, top of the screen, 4s, app/layout.tsx:174. Camera: scripts/look-auth-note.mjs.
- [ ] **31. The Shop's note (not a toast).** Where: app/shop/page.tsx:243-249: `arrive card mt-7 p-4 font-display text-row`, pushed into the page. It says success and failure in the same plain card: "Streak freeze bought. It'll wait for a day off.", "It's yours, and it's your picture now.", "Not enough coins yet.", "That didn't go through. Your coins are untouched." Camera: none. Proof: `shopnote` (taps Buy with the mock refusing it).
- [ ] **32. "A freeze covered a quiet day."** Where: app/page.tsx:857-869, a line on the ground with the freeze mark. Camera: only scripts/look-icons-flat-a.mjs names it.
- [ ] **33. "3 recordings deleted."** Where: app/settings/data/page.tsx:526, a grey foot line. **"Saved."** Where: app/settings/profile/page.tsx:88. Camera: scripts/look-settings.mjs.
- [ ] **34. Guest banners.** Today's line (app/page.tsx:885-894), You's card (you:802-823), Settings' `card elev-2` (components/settings/SaveProgress.tsx:12-27). Three looks for one ask. Camera: `LOOK_GUEST=1`.
- [ ] **35. Inside another app's browser.** app/rep/page.tsx:3315-3319; components/AuthForm.tsx:656 and app/settings/account/page.tsx:177 ("Google sign-in works in your browser. Open the ••• menu and choose your browser."). Grey captions. Camera: scripts/check-social-signup.mjs (Instagram's user agent).

### D. The recorder: waiting, sending, failing

- [ ] **36. The wait after Stop.** Where: components/rep/ScoringStage.tsx:88-212. A warm `topic-card scoring-panel` with "RECORDED 0:02", Demos listening, a wave, then grey bars that become your words. Camera: scripts/look-wait.mjs. Proof: `wait` (and behind the consent sheet).
- [ ] **37. Still sending.** Where: ScoringStage.tsx:228-283. "Still sending, 0:15 so far."; "Try 1 of 4 didn't go through. Next try in 0:28." with "Send now"; "Sending again, try 2 of 4."; "Your recording is saved on this device." or "Keep this screen open until it sends."; "Back to Today". Links in terracotta text. Camera: scripts/check-in-transit.mjs legs a and b. Proof: `wait` (take-stalled).
- [ ] **38. The take that did not score.** Where: app/rep/page.tsx:3149-3194, the tap :2762-2792, all copy in lib/take-outcome.ts:141-323, the panel in components/rep/TakePanel.tsx. One layout, 11 causes: the still panel with Play, a title, one line, one tap, grey text links ("Record a new one", "Email us", "Back to Today", "Delete this take"). Each cause to look at:
  - 38a offline: "Saved on this device" / disabled "Waiting for a connection"
  - 38b server failed: "The scoring server failed 4 times. …" / "Send it again"
  - 38c scoring down (503) / "Send it again"
  - 38d today's limit, 38e this hour's limit: disabled "Sends at 3:40 pm"
  - 38f guest recording full: "Create an account"
  - 38g signed out: "Sign in"
  - 38h needs your yes: "Agree"
  - 38i "No speech heard in 0:06" / "Record", with "Play what the mic caught"
  - 38j "Too long to send without an account" / "Create an account"; "Over 25 MB, more than one score takes" / "Record a shorter one"
  - 38k "This one can't be scored" / "Record"
  - 38l the same causes when the phone refused to store it: "Only on this screen"
  Camera: scripts/check-take-outcomes.mjs, one leg each (offline, 500, 503, 429-day, 429-hour, 401, unheard, 413, 413-guest, idb-blocked, idb-stall, delete, lost). `before` as the tag shoots without asserting; LOOK_OUT moves the shots. Proof: `outcome`, `offline`.
- [ ] **39. Stopped too soon.** Under Record: "Stopped at 0:01, so nothing was sent. A score needs 20 words." (app/rep/page.tsx:3442-3446, caption 600 stone). Camera: check-take-outcomes `short`. Proof: `short`.
- [ ] **40. The mic went before Stop.** lib/rep-screen.ts:139-148, said on the wait and on the glance (rep:3159, :4627). Camera: check-take-outcomes `lost`.
- [ ] **41. A take waiting on Today and the Log.** components/home/ModeRows.tsx and app/history/page.tsx:290-321. "Waiting to send" with one of: "Send it now", "Sends itself when you're online", "Needs your yes to send", "Sending now", "Didn't go through. Send it again" (lib/home-modes.ts:164-175); "Delete this take" as an 18px-tall text link; also "Recording kept / Score it before midnight" (:149-160). Camera: scripts/check-in-transit.mjs legs c, e, f, j; scripts/look-kept.mjs. Proof: `consent` (toast-kept shows the row).
- [ ] **42. Hostile Q&A didn't go through.** app/hostile/page.tsx:1245-1336: "Not sent" or "The verdict didn't come back"; "Send it again", "Get the verdict", "Waiting for a connection"; "Record a new take", "Email us". Camera: scripts/check-hostile-failures.mjs (hostile-offline, hostile-500, hostile-verdict). That gate saves no pictures.
- [ ] **43. Hostile's small error.** app/hostile/page.tsx:861, :1061: the rust box (too few words, a failed question).
- [ ] **44. Demos thinks (Hostile).** app/hostile/page.tsx:983-1006: "Demos is chewing on that…", "Demos is weighing it up…". Camera: scripts/look-hostile.mjs passes through it.
- [ ] **45. Say it better test: every answer.** app/say/test/page.tsx:466-529: said, missed, shown, blocked, recording, "Listening back…", unheard, offline, failed, limited ("That's a lot of lines for now. Try again later."). One 56px-tall centred slot. Camera: scripts/look-say-it-better.mjs `walk unheard blocked offline`.
- [ ] **46. "The test didn't load" / "Nothing to test today".** app/say/test/page.tsx:368-388: art 132, 26/700 title, one tap in the shelf. Its "Try again" is a link to the page it is already on (:382) and **does nothing** (section 5, 9). Proof: `sayretry`.
- [ ] **47. The mic is blocked / No mic found.** components/PermissionHelp.tsx:46-106. `card w-full p-4`, Demos 56, 17/800 title, numbered steps for 7 kinds of browser (lib/permission-help.ts), "Check again" ink pill, a caption. Mounted in the recorder (rep:3321), Hostile three times (:858, :1058, :1304, no button there), the Say it better test (:507). Camera: scripts/check-awake.mjs (SHOTS). Proof: `micblocked`, `nomic`.
- [ ] **48. The day's scored count.** components/ui/Allowance.tsx:45-73 (rep:3458, :4593, hostile:897): three dots and "1 of 3 scored today", "Ethos score back at midnight."; on a capped glance a plum "See Premium". Camera: scripts/look-scored-used.mjs, check-take-outcomes `meter-2 meter-0 capped`.
- [ ] **49. Results that say why a number is missing.** components/RepResult.tsx:918-946, :1314-1318, :1501-1521, :1978-1995 ("Not scored", "12 of 20 words", "Too short"). Camera: scripts/look-glance.mjs `short unscored game0`.

### E. Pages that failed, and account answers

- [ ] **50. "That screen didn't load" (any crash).** app/error.tsx:29-57. No Demos. 26/700 title; "It lost its place mid-sentence. Your recordings are safe."; "Email us this reference"; "Try again" ink pill max 300; "Back to today" text. It takes its button class from components/LessonScreen (:5). No camera in scripts/. Proof: `crash` (a boss recording stored without its accuracy lists throws in AccuracyCard).
- [ ] **51. "Nothing here" (404).** app/not-found.tsx:6-24. Demos asleep 140, "This page never said a word. Demos dozed off waiting.", "Back to today" 300x48, tab bar still showing. No camera in scripts/. Proof: `notfound`.
- [ ] **52. A crash in the layout itself.** No app/global-error.tsx exists, so Next's own plain page would show. To design: one self-contained page with inline CSS.
- [ ] **53. The app has no internet at launch.** native/www/index.html, self-contained CSS: Demos 128, "You're offline", "Ethos needs the internet to open. Connect, then try again.", "Try again" ink pill 320x48, reloads by itself on reconnect. It ships inside the iPhone app. Proof: `nativeoffline`.
- [ ] **54. The web app has no internet.** public/sw.js answers with the cached page or `/`; there is no offline page and no "You're offline" bar.
- [ ] **55. This recording didn't load.** app/rep/[id]/page.tsx:162, ErrorState card. Proof: `repfail` (error-recording).
- [ ] **56. This recording isn't in your Log.** app/rep/[id]/page.tsx:193-200: one 14/700 line and nothing else: no Demos, no tap. Proof: `missing`.
- [ ] **57. Your coins / Say it better / Your games / the tester page didn't load.** ErrorState cards: app/shop/page.tsx:252, app/say/page.tsx:196, components/log/GamesLog.tsx:68, app/active/page.tsx:104. Proof: `repfail`, `profilefail`.
- [ ] **58. One-line failures (ErrorLine, 23 places).** Today "Your numbers didn't load." app/page.tsx:722; Lessons lessons/page.tsx:145; a lesson lessons/[id]/page.tsx:323; the Log history/page.tsx:213; You you/page.tsx:604, :755 "Your XP didn't load.", :796 "Your name didn't save.", :1091 "Premium didn't load."; Practice games/page.tsx:431; a trait practice/[trait]/page.tsx:156; Say it better say/page.tsx:260, components/say/SayCard.tsx:70; Settings profile/page.tsx:84, :86, plan/page.tsx:155, notifications/page.tsx:202, :408, data/page.tsx:467, :491, :496, help/page.tsx:67, components/settings/AnswerPicker.tsx:86; testers components/tester/MatchCheck.tsx:206. Camera: `testerMode.repsFail` in scripts/look-fixtures.mjs; check-in-transit leg g; check-hostile-failures `reads`. Proof: `repfail`, `profilefail`.
- [ ] **59. Settings' own "didn't load" words.** app/settings/page.tsx:118 "Didn't load", :141 "Name didn't load", in the row's value slot.
- [ ] **60. Sign-in and sign-up errors (the rust box).** `mt-4 rounded-control border border-edge bg-surface px-4 py-3 text-caption leading-relaxed text-rust` (components/AuthForm.tsx:838-846): Apple :490, Google :514, email :626; forgot:109; reset:196; Settings email:94, password:126. The same string is typed again at app/hostile/page.tsx:1371, app/upload/page.tsx:224 and app/calibrate/page.tsx:34. The note version in stone-700 is AuthForm:810-820. Camera: scripts/check-hostile-failures.mjs `signin`; scripts/check-signup-existing.mjs. Proof: `auth` (auth-signin-error).
- [ ] **61. Coming back from Google, Apple or an email link.** app/auth/callback/page.tsx:187-306 and :318-372. Eleven endings: "Signing you in…" / "Confirming…" (a bare grey line), "You're in", "You're confirmed", "Email changed", "Google is linked", "Google sign-in didn't finish", "Google didn't link", "That Google account already has Ethos", "That Google account has its own Ethos account", "One more link", "That link has expired". GoogleTile `elev-1 h-14 w-14 rounded-card border border-card-edge bg-raised` (:376-380). Its error is bare rust text (:357). Camera: scripts/check-google-return.mjs, check-auth-onboard.mjs, check-apple-signin.mjs. Proof: `auth`.
- [ ] **62. Check your inbox / link expired / password saved.** components/AuthForm.tsx:349-417, app/auth/forgot/page.tsx:51-86, app/auth/reset/page.tsx:117-162, Settings email:57-68, password:68-77. Proof: `forgotsent`.
- [ ] **63. Bare rust text errors (no box).** callback:357, welcome:871, settings/account:225, settings/data:511 and :596, tester:181, :233, :520, ManageSheet:477. Weight 600 in five of them, 400 in the rest.
- [ ] **64. Errors that are only a grey row note.** settings/account:188, :201 (Apple or Google didn't link), notifications:234, :457 ("That didn't send. Tap to try again."), help:66.
- [ ] **65. Upload refused.** app/upload/page.tsx:220-232: "That file is over 4MB. Trim it and try again.", "Scoring timed out. …", "The scoring server didn't answer." (lib/upload.ts:13-28), in the rust box.
- [ ] **66. The camera bench's warnings.** app/calibrate/page.tsx:296-316, :359, :450, the rust box (web only).
- [ ] **67. Photo problems.** components/picture/PictureChoices.tsx:83-102 with lib/avatar.ts:142-160: "That file isn't a photo.", "Photos aren't on yet.", "Too many photos for now. Try again in an hour.", "Your photo didn't save.", "That session has expired. Sign in and try again." No camera reaches the errors (look-picture.mjs shoots the choices only); answer /api/avatar with 415, 429, 500 or 503.

### F. "Are you sure?" (all unfold in place, none is a popup)

- [ ] **68. Cancel your plan?** components/premium/ManageSheet.tsx:383-416, inside sheet 11. Two columns: "Keep my plan" `min-h-12 rounded-tap border-2 border-edge`, "Cancel plan" **ink filled** (`ACTION_CLASS px-4!`). Proof: `manage` (sheet-manage-confirm).
- [ ] **69. Delete my recordings.** app/settings/data/page.tsx:506-523. "Keep them", "Delete recordings" in red words. Proof: `confirms`.
- [ ] **70. Delete my account.** app/settings/data/page.tsx:554-613. Type DELETE; "Keep it", "Delete everything" in red words, dead until typed; a line about an App Store plan that still bills. Camera: scripts/check-privacy-data.mjs, scripts/check-sheets.mjs. Proof: `confirms`.
- [ ] **71. Sign out of all devices.** app/settings/account/page.tsx:220-249. "Keep me signed in", "Sign out everywhere" (not red). Proof: `confirms`.
- [ ] **72. Guest signs out with a plan.** components/settings/GuestSignOut.tsx:83-107. "Keep signed in", "Delete and sign out" in red words. Camera: scripts/check-apple-signin.mjs.
- [ ] **73. Stop testing.** app/tester/page.tsx:516-541. **The odd one out:** the destructive answer comes first and is the ink pill. Camera: scripts/look-testers.mjs.

  Shared recipe of 69 to 72: `press font-display min-h-11 flex-1 rounded-tap border border-edge … text-row`, typed out in full 4 times and once as `CONFIRM_BUTTON` (settings/data:29).

### G. Loading

- [ ] (74 to 82 proof: `skeletons`.) **74. Today.** components/home/HomeHero.tsx:207-225, :260-268; components/home/TodayFoot.tsx:64-67; app/page.tsx:875.
- [ ] **75. Lessons and a lesson.** app/lessons/page.tsx:135-150, :216; app/lessons/[id]/page.tsx:196-199, :274, :336 (square `rounded-none` bones).
- [ ] **76. Practice.** app/games/page.tsx:434-445.
- [ ] **77. The Log.** app/history/page.tsx:220-245, `SkeletonLogStage`, components/log/LogRow.tsx:139-146, components/log/GamesLog.tsx:183-188.
- [ ] **78. You.** app/you/page.tsx:829, :857, :918, :1093 (components/premium/PlanCard.tsx:271-300).
- [ ] **79. Shop.** app/shop/page.tsx:218, :257-279.
- [ ] **80. Settings and its pages.** app/settings/page.tsx:135, :148; components/settings/Rows.tsx:107-141; plan:158-167, :249; account:143-144; email:54; password:65; data:424; help:63.
- [ ] **81. A stored recording.** app/rep/[id]/page.tsx:171-189, :406-411, :482-516.
- [ ] **82. Say it better, its card, its test.** app/say/page.tsx:198-210, components/say/SayCard.tsx:73-78, app/say/test/page.tsx:457-459.
- [ ] **83. Upload being scored.** app/upload/page.tsx:245-255: "Demos is listening. A long file takes a little while." over two `elev-1` bones.
- [ ] **84. Sign-in waiting.** components/AuthForm.tsx:766-785.
- [ ] **85. The rest.** tester tile components/tester/TestTile.tsx:217-225, :282; Timothy's page app/active/page.tsx:111, :561-580; Terms' price components/TermsBilling.tsx:195; paywall v2's plain pulses (AppSheetV2.tsx:805, :953, :1036, :1134), which are **not** the skeleton; "Opening the camera…".
  87 `<Skeleton>` in 27 files. Camera for all of G: hold the mock's reads (my `skeletons` scene). Nothing in scripts/ photographs loading as a set.
- [ ] **86. Buttons that are busy.** They only change words; there is no spinner anywhere: "One moment…", "Sending…", "Saving…", "Creating…", "Signing in…", "Opening Google…", "Deleting…", "Signing out…", "Buying…", "Building your file…", "Withdrawing…", "Restoring…", "Checking…", "Setting your reminder…", "Listening back…". Some also drop to 60% opacity (ReminderAsk, AiConsentGate, account, GuestSignOut); others take `DISABLED_CLASS`.
- [ ] **87. Moving between pages.** No `loading.tsx` in app/. The recorder's Suspense fallback is an empty `<main>` (app/rep/page.tsx:487) and the tester page's first read is too (app/tester/page.tsx:151).

### H. Nothing here yet

- [ ] **88. Day one on Today.** Camera: `LOOK_FRESH=1 node scripts/look.mjs <tag> today`. Proof: `empties`.
- [ ] **89. The Log, day zero.** app/history/page.tsx:323-330, components/log/LogStage.tsx. A blue stage with Demos and "Your first recording starts the line.", then an ink pill "Today's practice". Camera: `LOOK_FRESH=1 … log`. Proof: `empties`.
- [ ] **90. The Log's Games side.** components/log/GamesLog.tsx:130. Two grey sentences with a terracotta "Practice" link, no picture, no button. Proof: `empties`.
- [ ] **91. Say it better, nothing saved.** app/say/page.tsx:214-225, components/say/SayCard.tsx:80-86; nothing due :243-257. A lavender stage with Demos at full size. Camera: scripts/look-say-it-better.mjs `page-new page-dry you-new you-dry`. Proof: `empties`.
- [ ] **92. "Nothing to test today".** Row 46's twin: small art in the middle of white. Proof: `empties`.
- [ ] **93. Boss library, no match.** app/boss/page.tsx:426 "Nothing with that name. Spin instead?".
- [ ] **94. "Nothing was picked up."** components/InteractiveTranscript.tsx:85, a transcript with no words.
- [ ] **95. You and Lessons with no recordings.** Camera: `LOOK_FRESH=1 … you lessons`. Proof: `empties`.

### I. Tips, coach marks, small asks

- [ ] **96. Tip tiles before a take.** components/rep/TipStrip.tsx:75-111, :242-326: three bordered tiles, one opens to a sentence.
- [ ] **97. The cue warm-up.** components/rep/CueWarmup.tsx.
- [ ] **98. Demos cuts in.** components/rep/CutInPill.tsx; the live tip app/rep/page.tsx:3109-3124.
- [ ] **99. Small limits said in a line.** "Up to 2 at a time." (components/ModPicker.tsx), the reason under a locked mode (components/ModeToggle.tsx:67).
- [ ] **100. Premium doors inside a page.** components/PresenceCard.tsx:42-61, :102-124; `.premium-wall` on Practice.
- [ ] **101. The browser's own tooltip.** components/PresenceCard.tsx:213, `title={m.note}` on a button: a system box on a computer, nothing on a phone. The only native tooltip in the app (checked by parsing every live .tsx).
- [ ] **102. Rows that open.** Help's `<details>` (app/settings/help/page.tsx:77), the results' extra scores (components/DimensionList.tsx:326), paywall v2's Questions (AppSheetV2:944-1000).
- [ ] **103. The reminder ask in the glance's slot.** components/rep/ReminderAsk.tsx:280-416: a split grey pill, "Remind me 6 to 8 pm", with saved, failed, blocked and "To get reminders, tap Share, then Add to Home Screen." Camera: scripts/look-reminders.mjs.

### J. Tester mode (friends only)

- [ ] **104. Consent page** app/tester/page.tsx:168-203; **105. code entry** :205-253; **106. "You're testing Ethos"** :425-453; **107. "How did that feel?"** components/tester/FeltCheck.tsx (already lipped, :45); **108. "Did 665 feel right?"** components/tester/MatchCheck.tsx; the chip and the tile. Camera: scripts/look-testers.mjs.

### K. Shown by the phone, not by us

- [ ] **109.** Microphone, motion and notification questions; Apple sign-in; Apple's purchase sheet; share sheet; file and photo pickers; the in-app browser; the native hour wheel (`<select>` at ReminderAsk.tsx:289, :482 and notifications:496); push notifications. We only own the words and the screen behind them. The mic question's words are scripts/ios-plist.mjs:19 and need an app release.

---

## 3. Counts (d678a49, by parsing every live .tsx; comments, tests and app/workbench left out)

| What | Count |
|---|---|
| `<Overlay>` call sites | 14 live |
| `role="dialog"` elements | 2 (Overlay:964, ShakePact:209) |
| `role="alert"` written out | 27, plus 2 chosen at run time (AppSheetV2:1283, Paywall:818) |
| `role="status"` | 56 |
| `ErrorState` / `ErrorLine` / `EmptyState` | 5 / 23 / 0 |
| Rust box string | typed 4 times, shown in 13 places (FormError 7, Hostile 2, upload 1, calibrate 3) |
| Bare rust errors | 9 |
| `elev-3` / `elev-2` / `elev-1` | 13 / 12 / 6 (`elev-3`: 11 sheets and the 2 round Record buttons, rep:3390 and say/test:578) |
| Places that draw their own grabber | 8 (SheetHead:40, AiConsentGate:183, WordSheet:248, WholeRecording:101, Paywall:664, AppSheetV2:865, CommandSheet:106, ReminderAsk:461) |
| `<Skeleton>` | 87 in 27 files; `SkeletonRegion` 7 |
| `<Paywall>` | 11 in 8 pages |
| `SheetHead` | 7 |
| Strings that say "Try again" in .tsx | 18 (more in lib copy) |
| Browser `confirm`, `alert`, `prompt` | 0 |
| Native `title=` tooltips | 1 |
| `loading.tsx`, `global-error.tsx` | 0, 0 |

---

## 4. What does not match today

| Thing | How many ways | Where |
|---|---|---|
| Way out of a sheet | 6 words: "Done" (8 sheets), "Close" (support), "Not now" (consent, reminder), "Not yet" (paywalls), an `esc` keycap (command menu), "Back to my results" (support, a second one) | rows 1-14 |
| Where "Done" stands | on its own line under the grabber (trait, swap, have, manage, support, price drop); beside the title (picture, every number); beside a 34px word (word sheet) | see the contact sheets |
| Sheet title | 26/800 (consent, support, swap, have, reminder, trait), 26/700 (paywalls, plan heads), 17/700 (every number, picture), 34/800 (word); price drop has no heading at all, its title is Demos's bubble | |
| Sheet ground | raised (10), page ground (every number), plum (paywall v1, v2, price drop) | |
| Side padding | 24 (most), 20 (picture, every number) | |
| Text alignment | left everywhere but the reminder ask, which is centred | |
| The sheet's main tap | ink pill, ink pill with an arrow disc, pale pill cut from plum with a glow, or none (swap, have, word, picture, price drop, command) | |
| "Not now" | `mt-1 min-h-11 w-full text-link font-semibold` in sheets, `mt-3 block py-2 text-link` with no weight on rows 17 and 18, `font-display mt-1 text-cream/70` on plum | AiConsentGate:231, ReminderAsk:531, rep:5163, :5233, Paywall:1003 |
| "Try again" | grey pill full width (ErrorState), square-cornered 103x44 (WordSheet:365-374), underlined words in the sentence (ErrorLine), ink pill (crash, offline, callback, say/test), grey pill 48 tall (calibrate:327), or the sheet's own tap changes its word (consent, reminder) | |
| Failure words | stone 13, rust 13 in a box, rust 13/600 bare, rust 13/400 bare, terracotta-300, cream/80 in a panel, stone 15 or 17 in sheets | rows 50-67 |
| Failure pages | 404 has Demos asleep; the app's offline page has Demos's bust; the crash page, the expired link, "Google sign-in didn't finish" and the missing recording have nobody | rows 50-62 |
| Yes/no pairs | the safe answer is outlined and the destructive one is ink filled (cancel plan); both outlined with red words (delete ×3); both outlined, no red (sign out everywhere); destructive first and ink filled (stop testing) | rows 68-73 |
| Busy | word changes only; plus 60% opacity in some (ReminderAsk, AiConsentGate, account, GuestSignOut, Rows, profile); plus the grey disabled look in others | row 86 |
| Skeleton corners | 12 by default, square on Lessons, pills on some lines, plain cream pulses on paywall v2 | rows 74-85 |

### One set of parts that would cover all of it

The feel prototype (commit 3b7dcef, made while I was reading: components/press/press.css, parts.tsx, engine.ts, app/workbench/feel; no live screen imports it) has a key, a choice, a tinted `Panel` and a flat `Sheet`. Against this list it still needs a one-line error, a toast, a page message, a confirm and a loading bone. Mapping:

| Part | Rows it replaces |
|---|---|
| **Sheet** (keep Overlay's behaviour, take the prototype's clothes: flat, 2px top edge or none, dim with no blur, one grabber, one title, one way out) | 1-14, 19's ending, 103 |
| **Confirm** = a Sheet with one line, a lipped safe key and the destructive answer as red words under it, always stacked | 68-73, "leave while recording" |
| **Panel** (tinted, slides up, carries its own key) | 31, 38, 39, 42, 45, 47, 65 |
| **Note line** (one line, one underlined "Try again") | 40, 43, 58, 59, 60, 63, 64, 66, 67 |
| **Toast** | 27-30, 33, and 31 if it stays small |
| **Page message** (Demos, one title, one line, one key) | 20, 23, 24, 46, 50-57, 61, 62, 88-95 |
| **Bone** (flat, no sweep or one shared sweep, the shape of what lands) | 74-85 |
| **Moment** (full screen, one key) | 15-18, 25 |

---

## 5. Faults seen while looking (all in today's app)

1. **"Google sign-in didn't finish" breaks inside "sign-in"** at 390 wide: "Google sign- / in didn't finish" (app/auth/callback, shot auth-callback-cancel). Use a no-break hyphen.
2. **"Keep me signed in" and "Sign out everywhere" both wrap inside their pills** at 390: 155x58 instead of 44 tall (shot confirm-sign-out-all).
3. **A recording that isn't yours or is gone is a dead end:** a title, one sentence, white space (shot page-missing-recording).
4. **Half the full-page failures have nobody on them:** the crash page, "Google sign-in didn't finish", "That link has expired", the taken Google account, the missing recording. The 404 and the app's offline page have Demos. The crash page also takes its button class from components/LessonScreen (app/error.tsx:5) instead of `@/lib/ui`, so it depends on the lesson code.
5. **"Notifications are blocked for Ethos…" is said inside Demos's bubble on the results** (components/rep/ReminderAsk.tsx:404 and the glance). A settings error in the middle of the reward. A person who blocked notifications reads it once.
6. **When the Log or You can't be read, the whole page is one 13px grey line on white** (history:213, you:604; shots errline-log, errline-you). Lessons keeps its list and Today keeps its card, so only these two look broken.
7. **Cancel plan and Stop testing put the filled button on the answer we don't want tapped** (ManageSheet.tsx:405-413, tester:525-534).
8. **The Shop says "That didn't go through" in the same card as "Streak freeze bought"** (shop:243-249).
9. **"Try again" on "The test didn't load" does nothing.** It is a link to /say/test on /say/test (app/say/test/page.tsx:382). I failed the reads, let them recover, tapped it and waited 6 seconds: no read was made and the page did not change (scene `sayretry`). Only the back link or a reload gets out.
10. **`EmptyState` has no users** and `Overlay variant="full"` has none either. Delete both or use them.

---

## 6. Cameras

### Mine (scratch, mocks only, nothing in the repo touched)

`node (session scratch, not kept) audit/overlays-work/cam.mjs <scene> …` with `THEME=dark`, `TAG=after`, `LOOK_BASE=…`, and `LOOK_FRESH=1` for the empties. It prints each shot's title sizes, button sizes, radii, borders and whether a shadow is on, so before and after can be compared as numbers.

| Scene | What it shoots | How it gets there |
|---|---|---|
| `trait`, `picture`, `have`, `manage`, `manage-pastdue`, `drop` | sheets 1, 13, 8, 11 (and its confirm), 11 declined, 12 | You or Today with plan `code`, `active3`, `pastdue`, `drop4` and `ethos.ladder.seen` = 3 |
| `words` | sheet 4 loading, failed, filler | /rep/rep-22, /api/words held or answered 500 |
| `swap` | the list, sheet 6, the Undo toast | `sayMode.on`, /say, then Remove |
| `support` | sheet 7 | a take whose transcript holds one of lib/support-line.ts's phrases |
| `consent` | sheet 5, then Today with the waiting row | /api/analyze answers 428, /api/ai-consent `required: true` |
| `command` | sheet 14, and nothing found | 1280x800, Control K |
| `every` | the glance, then sheet 3 | a take, then `[data-glance-door]` |
| `crash`, `notfound`, `missing`, `nativeoffline` | 50, 51, 56, 53 | a boss row stored without `covered`; /nope; an unknown id; the file itself |
| `micblocked`, `nomic` | 47 | `getUserMedia` rejects with NotAllowedError or NotFoundError |
| `auth`, `forgotsent` | 60, 61 (three endings), 62 | /auth/callback with `error=…` in the address |
| `confirms` | 69, 70, 71 | Settings, Privacy and data (`?delete=1`) and Account |
| `outcome`, `offline`, `wait`, `short` | 38i, 38k, 38e, 38a, 36, 37, 39 | /api/analyze answers 400, 422 `unheard`, 429, never, or the network drops |
| `repfail`, `profilefail` | 55, 57, 58, 59 on 14 pages | the mock refuses the reads |
| `skeletons` | 74, 75, 76, 77, 78, 79, 80, 81, 82 | every read held 20s |
| `sayretry`, `saytest`, `shopnote` | 46 and its dead retry, 45, 31 | reads refused then allowed; Buy refused |
| `empties` (with `LOOK_FRESH=1`) | 88 to 92, 95 | an account with no recordings |

Contact sheets: overlays-work/sheets-1.jpg to sheets-7.jpg.

### In scripts/ (132 files)

Most cameras default to writing into docs/look, so pass `LOOK_OUT=<scratch dir>` (or `SHOTS=<dir>` for the check-* ones). `look-wait.mjs` has no such switch and always writes docs/look/wait. Default ports differ per script; pass `LOOK_BASE` (some auth ones read `BASE`).

### Traps for whoever photographs this

- **Headless Chromium says notifications are "denied".** Every results shot then carries the "Notifications are blocked" line, including the before gallery's rep-glance and rep-results. Stub `Notification.permission` to "default" (or grant it) before comparing before and after.
- **On the dev server under load, a page is drawn 10 to 20 seconds before it can be tapped,** and now and then a script arrives cut ("Invalid or unexpected token") and the page never wakes up. Wait for React on the button, reload if it never comes, or shoot a production build.
- **52 of the 132 scripts name `.skeleton`,** most to wait for it to be gone. Rename that class and every camera photographs loading screens and calls them done.
- **`innerText` follows `text-transform`.** 28 scripts read it (15 of them gates). If keys go uppercase in CSS, "Send it again" reads back as "SEND IT AGAIN" there.
- 39 scripts find a sheet by `[role="dialog"]`, 6 by `.card-premium`, 7 by `.toast`, 14 by `data-look`. Keep those hooks through the redraw.

---

## 7. What will break or bite

1. **The press engine and the sheet's drag do not know about each other** (by reading; not run, since the prototype's Sheet is not Overlay). Overlay stops a press that only halted a glide with `e.stopPropagation()` and swallows its click (Overlay.tsx:568-575, :976-983); a listener on `document` (components/press/engine.ts `attachPress`) still hears it, so the key would dip and nothing would happen. And when the finger takes the sheet (`grab`, Overlay.tsx:682-703) no `pointercancel` is fired, so a key under the finger stays down until the finger is 18px outside where the key was when the press began. Let `grab` and the glide tell the engine to let go.
2. **Side-by-side answers do not fit the new key.** Measured in the prototype's type (Lexend 800, 15px, capitals, .045em; 18px side padding, 16px gutters): two-up leaves 138px a key at 390 and 103 at 320. "Delete recordings" is 186, "Delete everything" 184, "Keep me signed in" 176, "Sign out everywhere" 208, "Delete and sign out" 200. "Keep my plan" (125) and "Cancel plan" (118) fit at 390 and not at 320. Only "Keep them" (98) and "Keep it" (71) fit at both. So at 390 only the cancel-plan pair fits side by side, and at 320 none does. Stack every confirm. Full width at 320 is 252px: "Waiting for a connection" (262) and "Practise finishing sentences" (297) wrap even alone.
3. **Old press rules win.** `.press` is unlayered CSS: `.press:active` scales to .97 and lays a veil (globals.css:1219), and `.press.elev-*:active`, `.press.card:active` replace `box-shadow` (:1053-1064). A lip drawn as a box-shadow on an element that still has `press` loses its lip and shrinks at the same moment. `ACTION_SHAPE` starts with `press` (lib/ui.ts:24).
4. **Clipped lips.** `Morph` in the plan sheet is `relative -mx-1 -mb-1 overflow-hidden p-1` (ManageSheet.tsx:610), which is exactly 4px of room; paywall v1 and v2, every number and the picture sheet have `overflow-hidden` or scrolling panels. The lip has to live in the key's own margin, as the prototype does, and be looked at in each.
5. **The tap class sits on four kinds of element:** button, Link, `<a>` (support's call, refused's Email us) and `<label>` (upload:236). `:disabled` works only on the first; the rest use `aria-disabled`. The prototype's `Key` is a `<button>` only (components/press/parts.tsx:9), so it needs a link and a label form before it can stand in these places.
6. **`DISABLED_CLASS` is all `!important`** (lib/ui.ts:66) and beats a new face, lip and colour.
7. **A toast sits under every sheet** (z 25 against 50, under the dim). Say it better raises its Undo in the same tap that closes the sheet (SwapSheet.tsx:152-155), so it starts behind the fading dim. Raise it as the sheet leaves, or lift it over.
8. **Swiping between tabs is switched off only while `[role='dialog'][aria-modal='true']` is in the page** (components/TabSwipe.tsx:495). A new panel or confirm that skips Overlay would let the page be swiped away under it.
9. **Tests that hold the old look:** lib/toast-edge.test.ts:41 (the toast's exact shadow), lib/tap.test.ts (17: ink fill, pill radius, 48 tall, arrow disc, five tonal taps on the paywall), lib/corners.test.ts:52-55 (taps stay round), lib/trait-sheet.test.ts:81-88 (every information sheet has SheetHead; the price drop has no button), lib/destructive.test.ts:71 (red is never a fill, so no red key), lib/premium-mark.test.ts:96-176 (plum only on the two Premium sheets), lib/whole-recording-head.test.ts:26, lib/type-tracking.test.ts. I read these; I did not run them.
10. **Paywall v1 inside the app is held byte for byte** against scripts/golden/paywall-app-v1/ by scripts/check-app-money.mjs (Paywall.tsx:245-246). Any class change means capturing it again with GOLDEN_WRITE=1, on purpose, or leaving the rollback sheet in the old look.
11. **Two things only change with a new app release:** native/www/index.html (the app's offline page) and the words iOS shows when it asks for the mic (scripts/ios-plist.mjs:19). Everything else changes in every installed app the moment it is deployed.
12. **Words and prominence Apple has reviewed:** the consent sheet names both services and gives Agree and Not now equal reach (AiConsentGate); "Report this" under every AI label (components/AiReport.tsx); the price as the paywall's largest figure with its terms, Restore, Terms and Privacy (AppSheetV2:97-140). Restyle, don't rewrite.
13. **Apple's and Google's buttons are theirs** (components/AppleButton.tsx:9-37, components/AuthForm.tsx:690-699). A lip can go under them only within their rules.
14. **Room at 320x568 and 375x667.** A lip adds 4px and a 2px edge adds 4 to every key and card; the paywalls, the take panel and the recorder are fitted to the pixel there (AppSheetV2's `max-height:699px` rules, check-app-money's fit, check-gaps, check-text-size).
15. **The support sheet and the delete confirms must not feel like a game.** Same parts, no bounce, no mascot, no colour.

---

## 8. What I did not read or check

- Not run: any test, gate, build or type check. Section 7's "will break" is from reading the assertions.
- Not opened: STATE.md beyond a search, COPY-RULES.md, the marketing pages, app/workbench beyond the prototype's own files, the room's CSS and art, AccuracyCard and ComparisonCard beyond their error parts.
- Seen only in code, never photographed by me: rows 2, 9, 10 (four states are in the before gallery), 15-26 (15, 19, 21, 22 and 25 are in the before gallery), 28-30, 32-35, 37's retry countdown, 38b to 38d, 38f to 38h, 38j, 38l, 40, 42-44, 48, 49, 52, 54, eight of 61's eleven endings, 63-67, 72, 73, 83-87, 93, 94, 96-109.
- I looked in light at 390x844 only: 78 shots on the shared dev server, with the mocks. Dark, 320 and 375 are not looked at here.
- The dev server restarted itself once while I was shooting ("approaching the used memory threshold", dev.log); I started and stopped only my own cameras.
- The Mobbin side (what Duolingo's own popups and errors look like) belongs to another part and is not here.
- Real iPhone behaviour (haptics, the shell, StoreKit, system prompts) is out of reach of this machine.
