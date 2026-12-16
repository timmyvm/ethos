# App Review: the notes, the demo accounts and the checks

Everything App Review reads or uses for Ethos 1.0.0 on iPhone, written 14 Dec 2026 for the submission targeted at Fri 18 Dec. It replaces step 19's first draft in `docs/native/ios.md`. The version scheme is #573: TestFlight builds are 0.6, the App Store build is 1.0.0.

What is here, in the order Timothy needs it:

1. The review notes, ready to paste, with the variants each fallback needs
2. The two demo accounts
3. The listing's Premium paragraph and its Terms of Use line
4. The 60-second review video, shot by shot
5. The phone matrix on TestFlight
6. The submission checklist
7. If App Review rejects: the replies and the fixes held ready
8. Version 1.0.1: the Premium sheet v2 and its free trial (notes, variants, checklist)

No password is written in this file: the repository is public. The guest login's password lives in App Store Connect and Timothy's password manager (`docs/guest-login.md`); the second account's is typed straight into App Store Connect.

## 1. The review notes

App Store Connect, the 1.0.0 version page, **App Review Information**, **Notes** (4000 bytes at most). The guest login goes in the **Sign-In Information** fields, not here. Replace the six capitalised placeholders in App Store Connect itself, then apply any variant below before saving.

The order is a decision (plan C9): the native case leads, because 4.2 is the rejection nobody controls, and the WebKit sentence closes the notes, because 2.5.19 removes apps whose changes after approval were not disclosed.

```text
Ethos measures how you speak. Native on iPhone (4.2): the core task is recording your voice with the iPhone's microphone and measuring its pauses, pace, fillers and sentence restarts from the word timings. The app uses the system microphone permission, Sign in with Apple, StoreKit with Apple's purchase and subscription sheets, local notifications for the daily reminder (Settings, Notifications), Core Haptics on results and controls (Settings, Accessibility turns them off), the share sheet for Download your data, a native launch screen, a status bar that follows the theme and an offline screen. A one-minute screen recording is attached.

Sign in: on the first screen tap Sign in at the top and use the demo account above. Each sign-in with it makes a new, empty free account, which starts with a one-minute introduction (pick any age 16 or over). Signing out deletes that account, so it is the one to test deletion with. A second account has finished the introduction, holds recordings from several days and has an expired subscription: SECOND_EMAIL / SECOND_PASSWORD. It has already agreed to the AI sheet below.

To see a score: on Today tap Start, then Record, allow the microphone, talk for 30 to 60 seconds and tap Stop. The result shows the Ethos score out of 1000, up to three stars and one line from Demos tied to a number or a moment in the recording. A free account gets 3 scored recordings a day; after that a recording is still measured and reads "Ethos score back tomorrow".

Third-party AI (5.1.2(i)): when a new account's first recording stops, it goes to Ethos's own server, which passes nothing to either AI service and answers with a sheet naming both: OpenAI turns the audio into words, and Anthropic writes the feedback from those words and the numbers. Agree sends it on. Not now keeps the recording on the phone, and the server keeps nothing. Hostile Q&A, Say it better and Upload ask on first open. Withdraw in Settings, Privacy and data. AI feedback is labelled, with Report this under it.

In-app purchase: Ethos Premium is one auto-renewable subscription (com.speakethos.app.premium.monthly, 1 month). Open Practice and tap Unlock, or open You and tap Premium. The sheet shows the App Store price, the renewal terms, Subscribe, Restore, Terms of Use (Apple's standard EULA) and Privacy. Restore is also in Settings, Plan. A plan bought on a demo sign-in moves to the demo sign-in that restores it; one bought on the second account stays there, and Restore elsewhere names that account. The app offers no other way to pay.

Sign in with Apple (4.8): Continue with Apple is above Google on the sign-in and sign-up screens and on the introduction's account step, and nothing asks for a name or an email after it. Settings, Account links Apple to an account made another way (demo sign-in accounts link nothing). An email sign-up confirms by a link that opens Safari; then come back to the app and tap Sign in.

Account (5.1.1(v)): recordings, scores, the streak and Premium are kept on the account and follow the person to their other devices, so an account comes before the first recording. To delete: Settings, Account, Delete account (also in Settings, Privacy and data). It deletes the account and every recording at once, revokes Sign in with Apple, and tells an App Store subscriber that billing continues until they cancel it with Apple, with Manage subscription beside it.

Ethos is for people 16 and over. Choosing Under 16 in the introduction locks sign-up on that device by design; delete and reinstall the app to start again. The app is available in Australia. Tested on IPHONE_MODEL (iOS IOS_VERSION) and IPAD_MODEL (iPadOS IPADOS_VERSION). Services: Supabase (accounts and storage), OpenAI and Anthropic (above), Vercel (hosting). The interface is Ethos's own phone-first web app shown in WebKit; new features come with a new build and are named in its notes.
```

As written: 3,903 bytes with the placeholders, about 3,914 filled in (an email of 25 characters, a password of 18, "iPhone 16 Pro", "iPad Air 11-inch (M3)", two versions like "26.2"). Counted by script as UTF-8 bytes, the text as pasted with no closing line break and each of its 14 line breaks as one byte; a field that counts a line break as two adds 14. Every variant below only removes words.

### Variants, applied before pasting

| When | Change |
|---|---|
| Fallback A: Sign in with Apple ships in 1.1 (plan 3.6 A) | Native list: drop "Sign in with Apple, ". The 4.8 paragraph becomes "Sign in: the app signs in with email and password only." Account: drop "revokes Sign in with Apple, ". |
| Fallback B: 1.0 is free (plan 3.6 B) | Native list: "StoreKit with Apple's purchase and subscription sheets, " goes. The purchase paragraph becomes "Premium is not offered in this version of the app." Second account: drop " and has an expired subscription". Account: drop ", and tells an App Store subscriber that billing continues until they cancel it with Apple, with Manage subscription beside it". |
| D2 hid the reminder (plan C5) | Drop "local notifications for the daily reminder (Settings, Notifications), ". |
| Download your data has no share sheet in the app (P2b) | Drop "the share sheet for Download your data, ". |
| Settings, Privacy and data has no AI scoring row (P2b) | Drop "Withdraw in Settings, Privacy and data. " |
| Report this is not rendered under the labels (Wave 3) | Drop ", with Report this under it". |
| The Sign in with Apple key is not in Vercel (T8) | **Do not submit.** Apple requires the revoke at deletion (5.1.1(v)), and without the key no token is kept at sign-in, so deleting an Apple account revokes nothing and logs `apple.revoke_no_token` with `"key":"missing"`: a reviewer who checks the Apple Account's list still finds Ethos. `curl https://speakethos.com/api/auth/apple/token` must answer `{"configured":true}` first (review fix F7). |
| The second account never agreed to the AI sheet | Drop "It has already agreed to the AI sheet below." |

### Every sentence, traced

| Claim | Where it is true |
|---|---|
| Measures pauses, pace, fillers and restarts from word timings | `lib/transcribe.ts` (word timestamps), `lib/metrics.ts`; `content/traits.ts` units |
| The system microphone permission | `scripts/ios-plist.mjs` `MIC_USE`: "Ethos records your voice and sends each recording to be transcribed and scored for pauses, pace and fillers." |
| Sign in with Apple | `native/ethos-native` (Apple's sheet in Swift), `lib/apple-auth.ts`, `components/AppleButton.tsx` (C2) |
| StoreKit, Apple's purchase and subscription sheets | `@capgo/native-purchases` 9.0.1 under `lib/native-store.ts` (`buyPremium`, `restorePlan`, `manageSubscriptions`, C1) |
| Local notifications, Settings, Notifications | `lib/native-reminders.ts` (`@capacitor/local-notifications`, P5); `app/settings/notifications/page.tsx` "Daily reminder" |
| Core Haptics; Settings, Accessibility turns them off | `native/ios/App/App/CapacitorView.swift` `EthosHapticsPlugin` playing the AHAP patterns in `native/www/haptics/`; `app/settings/accessibility/page.tsx` "Haptics" |
| The share sheet for Download your data | `app/settings/data/page.tsx` through `navigator.share({ files })` in the app (P2b) |
| Launch screen, status bar, offline screen | `capacitor.config.ts` SplashScreen; `lib/native-shell.ts` `statusBarStyleFor`; `native/www/index.html` "You're offline", Try again |
| Sign in at the top of the first screen | `lib/room-script.ts` `ROOM_COPY.signIn`; `components/room/Room.tsx` (the door drops it once signed in) |
| Each guest sign-in makes a new account, at the introduction; sign-out deletes it | `docs/guest-login.md`, What it does and Wiped; `app/api/guest/route.ts` |
| Today, Start, Record, Stop; score out of 1000, three stars, one line from Demos | `lib/home.ts` `todayHref`; `components/RepResult.tsx`; `lib/glance.ts` `glanceLine`; `lib/metrics.ts` `starsFor` |
| 3 scored a day, then "Ethos score back tomorrow" | `lib/metering.ts` `DAILY_GRANT`; `lib/allowance-copy.ts` `CAPPED_LINE` |
| The recording reaches Ethos's server, which passes nothing on before the yes; the sheet names both services, Agree and Not now | `app/api/analyze/route.ts` answers 428 before Whisper, Claude or storing anything (`lib/ai-consent-server.ts`, read from the account's current record); `lib/ai-consent.ts` `AI_PROCESSORS`, `AI_CONSENT_COPY`; `components/AiConsentGate.tsx`; the recorder's outbox keeps the take on Not now and Today says "Recording kept until you agree" |
| Hostile Q&A, Say it better and Upload ask on first open | `app/hostile/layout.tsx`, `app/say/layout.tsx`, `app/upload/layout.tsx` (P2a) |
| Withdraw in Settings, Privacy and data | `app/settings/data/page.tsx`, the AI scoring row (P2b) |
| AI feedback labelled, Report this under it | "AI-generated feedback" in `components/RepResult.tsx`, "AI-generated question" in `app/hostile/page.tsx`; `components/AiReport.tsx` (rendered at Wave 3) |
| One subscription, its product id, 1 month | `lib/native-store.ts` `PREMIUM_PRODUCT_ID`; T12 |
| Practice, Unlock; You, Premium | `app/games/page.tsx` (the Premium card's Unlock); `app/you/page.tsx` (the Premium door) |
| The sheet: price, renewal, Subscribe, Restore, Terms of Use, Privacy | `components/Paywall.tsx` app branch; `lib/plan-view.ts` `STORE_COPY`, `storeTerms`, `APPLE_EULA_URL` (C1) |
| Restore in Settings, Plan; moves between demo sign-ins; names the account holding a plan | `app/settings/plan/page.tsx` "Restore purchases"; `lib/apple-billing.ts` `bindingFor` (a guest's plan moves, a gone account's binds, a live real account's answers 409 with its address masked); `otherAccountLine` |
| No other way to pay | `lib/app-money.ts` (no checkout, code, ladder or portal in the app, P1) |
| Continue with Apple above Google on three screens; nothing asked after | `components/AuthForm.tsx`, `app/welcome/page.tsx` `AccountStep`, `app/auth/callback/page.tsx`; the name from Apple skips "What do I call you?" (`lib/onboarding.ts`), and without one the step keeps its Skip (C2) |
| Settings, Account links Apple; demo accounts link nothing | `app/settings/account/page.tsx` "Link Apple" (C2); `docs/guest-login.md` (a guest account links nothing) |
| Email sign-up from the app confirms in Safari | `lib/auth.ts` (`from=app` on the link), `app/auth/callback/page.tsx` (C2) |
| Delete account in Settings, Account and in Privacy and data | `app/settings/account/page.tsx` `DeleteRow` opening `/settings/data?delete=1` (C2, P2b); `app/settings/data/page.tsx` "Delete my account" |
| Deletes everything at once, revokes, warns an App Store subscriber | `lib/account-delete.ts` (S2's revoke first, never blocking, C10); `lib/plan-view.ts` `appleDeleteLine` "Your App Store plan keeps billing until you cancel it with Apple." |
| 16 and over; Under 16 locks sign-up on the device | `lib/age-gate.ts` (`MIN_AGE`, `markUnderAge` in the web view's storage, which a reinstall clears) |
| Available in Australia | T14 (plan C3) |
| Phone-first web app in WebKit; features come with a build | `capacitor.config.ts` `server.url`; plan C7 |

## 2. The two demo accounts

Apple asks for credentials that work at submission and, for a subscription, "a demo account with an expired subscription to enable review of the entire purchase flow" (Complete review). Ethos gives two (plan C12).

**The guest login** (Sign-In Information fields). guest@speakethos.com and its password make a brand-new free account on every sign-in, starting at the introduction, and Sign out deletes it (`docs/guest-login.md`). It is the one for testing deletion and a purchase from nothing. App Review signs in many times from one network, so before submitting:
- S2's limit is live: 50 new guest accounts a day per address (`lib/rate-limit.ts` `guestMade`).
- The cap is raised as `docs/guest-login.md` says under "While App Review has a build", and its logs are read now and then for `limit.guestlogin`.
- The guest login is enabled and its password row is in production (T16).

**The second account** (in the notes). A normal account made in a browser at speakethos.com, never through the guest login, whose sweep deletes guest accounts after seven days. It must hold:
- the introduction finished, with an age of 18 or over;
- recordings on several days (T25: three a day from Mon 14 to Thu 17), so Today, the Log and the streak show numbers;
- the AI sheet agreed to on one of those recordings;
- an App Store plan that has ended (T26, below), and no code, tester grant or web plan.

What a reviewer sees on it: Today, its recordings in the Log, and Settings, Plan reading "Plan, Free" with See Premium and Restore purchases. An ended App Store plan draws as Free (`lib/plan-hint.ts` `settingsRowSlot`; `lib/plan-view.ts` `hasPlan`), so the sheet offers Subscribe, which is the purchase flow Apple wants to walk. The reviewer's sandbox Apple Account is not Timothy's, so their purchase is a new plan on the account.

### One Apple Account, three purchases: the order (T27, T19, T26)

Two rules decide the order of the video, the phone matrix and the second account's plan, all bought with Timothy's own Apple Account on TestFlight:
- **Apple:** a TestFlight plan renews daily. Cancelled, it runs to the end of its day, and while it runs the same Apple Account cannot buy it again.
- **Our server:** a running plan stays on the Ethos account it is bound to (`lib/apple-billing.ts` `bindingFor`; one Apple Account keeps one original transaction id in the group). From a guest account it moves, from a deleted one it binds anew, and from a live real account Restore answers "This plan is on another Ethos account". Once that plan has ended, the same Apple Account can subscribe again on any Ethos account: Apple signs the new purchase for the account that bought it, and the server binds it there (review fix F1).
- **Test purchases:** a sandbox purchase (TestFlight and App Review buy in the sandbox, for nothing) gives Premium only on a guest account, on an account listed in Vercel's `APPLE_SANDBOX_ACCOUNTS` (addresses or account ids, comma-separated), or on any account while `APPLE_SANDBOX_OPEN=1` (`lib/apple-sandbox.ts`). Anywhere else it is refused with "Test purchases unlock Premium on test accounts only." and an `apple.sandbox_refused` line. So list the second account's address (and your own, for tests on it) before T26, and set `APPLE_SANDBOX_OPEN=1` from submission until approval, since a reviewer may buy on an account they made with Sign in with Apple. Remove it once approved.

The order that works with both:
1. **T27, the video** (Wed evening, after push 2; section 4). Its account buys on camera; once the camera stops, the plan is cancelled in Apple's sheet and the account deleted, which deletes the plan's row. This is also D3's verified sandbox purchase.
2. **Wait for that plan to end**, about a day after the purchase. A guest account's Settings, Plan, Restore purchases then reads "No App Store plan is running on this Apple Account." T19's legs without a purchase can run meanwhile.
3. **T19's purchase legs** (section 5, legs 5 to 8). One fresh purchase on a guest account, moved by Restore, ending on an iPad guest account that is deleted.
4. **T26, straight after, and before that plan's first renewal a day later.** Until then, sign in on the phones only to guest accounts, the accounts the matrix deletes, and the second account: StoreKit hands a renewal to whichever account is signed in when it lands (`lib/native-store.ts` `startStore`), and the server binds it there if the plan's last account is gone. Then, in the TestFlight app, sign in to the second account and open Settings, Plan, **Restore purchases** (not Subscribe: the plan from step 3 is still running). The server binds it to the second account, because the account it was last on is gone; it reads "Test purchases unlock Premium on test accounts only." instead if the second account is not in `APPLE_SANDBOX_ACCOUNTS` yet. Then Settings, Plan, Manage plan, **Manage subscription**, and cancel it in Apple's sheet. It ends within a day; a reviewer who signs in before then sees Premium until that date and can still buy on a guest sign-in.
5. **After T26**, once the second account's plan has ended (about a day after the cancel), Timothy's Apple Account can subscribe again on any other Ethos account, and that purchase binds where it was made. Restore elsewhere still names the second account while its plan runs.

If push 2 slips, keep the order and move every step by the same amount. The Apple rule still keeps one fresh purchase a day.

**Before every submission and resubmission** (T23): sign in to the second account once on the phone. It lands on Today, Settings, Plan reads Free, and Settings, Privacy and data shows the AI scoring row allowed. If a reviewer deleted it, make it again (T25, fifteen minutes plus the recordings) and update the notes.

## 3. The listing: the Premium paragraph and Terms of Use

At the end of the App Store description, after "Ethos is for people 16 and over.", paste:

```text
Ethos Premium is an optional monthly subscription that renews automatically until you cancel it. It scores every recording, opens your whole history across all nine skills and the Weekly boss on any topic at any time, and adds Speed rush, Interview and more Hostile Q&A. Payment is charged to your Apple Account, where you manage or cancel it.

Terms of Use (EULA): https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Privacy: https://speakethos.com/privacy
```

Why each part:
- **The benefits are `BENEFITS` in `components/Paywall.tsx`, less Presence on video**, which the app never offers on an iPhone or iPad (`lib/pose-client.ts` `videoOffered`; C1 drops that row in the app). Each clause: "Every recording scored" (the free plan's 3 a day is in the description's free paragraph already), "Your whole history, all nine skills" (the Log shows a free account its last seven days, `app/history/page.tsx` `FREE_DAYS`; nine is the five measured skills and the four Demos reads), "Weekly boss: any topic, any time", "Speed rush, Interview, more Hostile Q&A". It says "opens" and never "keeps": a free account's recordings are kept too.
- **No price.** The App Store shows the subscription's price on the listing, in each storefront's currency. The old draft's "Its price drops every month you keep it." describes the web's ladder, which the app does not sell (3.1.1(a), 2.3.1(a)).
- **Terms of Use is Apple's standard EULA** (plan C13). The License Agreement field stays on Apple's standard agreement (T18), so it is the agreement that governs the App Store purchase. Our `/terms` is the web's deal; in the app its billing section leads with the App Store's terms and shows no web price (`components/TermsBilling.tsx`, P1 and C1). The in-app sheet's Terms of Use link opens the same EULA (`APPLE_EULA_URL`).
- **Privacy** is the policy URL already set on the app.

The whole listing, counted by script (description 3,435 of 4,000 characters), with the App Privacy answers updated for in-app purchase (Purchase History is now declared: linked, App Functionality, not tracking), is the store folder's `listing.md` and `listing.json` beside the screenshots.

Screenshots: every frame was captured on a free account (the capture script opens each scene on the fixtures' free plan), so none shows a Premium-only screen (2.3.2). Frame 07, the Log, shows recordings from the last seven days only, which a free account sees. Apple now requires "at least one screenshot for iPhone with Dynamic Island (medium display)" (Screenshot specifications, read 14 Dec): a set of eight at 1206 x 2622 is rendered from the same frames, beside the 1320 x 2868 set.

## 4. The 60-second review video (T27)

Attached in App Review Information (T20). It shows, in one take, what a reviewer of a web-view app doubts: that the mic, Sign in with Apple, the purchase and the reminder are the system's own, and that a recording comes back measured. About 60 to 75 seconds; App Review takes any length, so a slow scoring wait costs nothing.

**Before filming** (15 minutes, on the TestFlight build that carries the purchase plugin, after push 2):
1. Make the video's account: in the app, Sign in, Continue with Apple, then walk the introduction (age 18 or over). No recording on it, no code, no plan. Settings, Sign out (it is a normal account, so it stays).
2. Your Apple Account has no Ethos plan running, and T26 is not done yet (section 2, the order).
3. Delete Ethos from the iPhone and install it again from TestFlight, so iOS asks for the microphone afresh.
4. Settings on the iPhone: Focus, Do Not Disturb on (no banners); Display, Light; text size at the default; Control Center has Screen Recording. Turn the recording's own microphone on in Control Center (long-press Screen Recording) if you want your voice in the video.
5. Have a one-line answer ready for a topic, about 20 seconds of talking.

**Shots**

| At | Do | It shows |
|---|---|---|
| 0:00 | From the Home Screen, tap Ethos | The native launch screen handing over to the first screen |
| 0:03 | Tap Sign in at the top, Continue with Apple, approve in Apple's sheet | Sign in with Apple as the system sheet; landing on Today with no question after it |
| 0:11 | Today: Start, Record. iOS asks for the microphone: Allow. Talk about 20 seconds, then Stop | The system permission with nothing of ours before it (5.1.1(iv)); the take's wave |
| 0:38 | "Before Ethos scores this" names OpenAI and Anthropic: Agree. Wait for the result and hold on it 3 seconds | The consent before anything reaches OpenAI or Anthropic (5.1.2(i)); the score out of 1000, the stars, Demos's line with its moment |
| 0:52 | Practice tab, Unlock: the sheet with the App Store price. Subscribe, confirm in Apple's sheet, "You're in" | StoreKit's own purchase sheet; Terms of Use and Privacy on the sheet |
| 1:04 | Settings, Plan: "Billed by Apple". Tap Restore purchases and let its line show | Restore (3.1.1) |
| 1:09 | Settings, Notifications, Daily reminder on, Allow in iOS's prompt | Local notifications (skip if D2 hid the reminder) |

Stop the recording there, trim the start and end in Photos, and check the file plays.

**After the camera stops**, on the same account: Settings, Plan, Manage plan, **Manage subscription**, and cancel in Apple's sheet. Then Settings, Account, **Delete account**, type DELETE. The cancel lets the plan end in about a day; the delete takes its row, so the plan is free for the phone matrix and T26 (section 2, the order).

A take that goes wrong after Subscribe cannot buy again until that plan ends, about a day. Cancel and delete as above, then film the next day on a new video account (step 1).

## 5. The phone matrix (T19)

On TestFlight 1.0.0 once push 2 is live (so the guest limit is 50), on Timothy's iPhone and an iPad, about 75 minutes. Count the guest sign-ins as you go: none may be refused. Note the models and iOS versions for the notes. Each leg names what passes. Legs 5 to 8 make the matrix's one purchase, after the video's plan has ended (section 2, the order); the rest can run any time.

1. **Fresh install, the door.** Hold to step in: the scene runs, and iOS's mic prompt comes at "Your turn", not at the door. Allow.
2. **Guest sign-in.** Sign in at the top, the guest login: "Signed in to a new guest account.", the introduction (any age 16 or over), then Today.
3. **First recording.** Today, Start, Record, about 60 seconds, Stop: "Before Ethos scores this" names both services. Not now: nothing is sent and Today reads "Recording kept until you agree". Record again, Stop, Agree: both are scored.
4. **Browser tells.** Pinch Today and a result twice each: nothing zooms. Long-press the Privacy link under Record: no web preview, no Safari menu. Turn the phone sideways: it stays portrait.
5. **The paywall and the purchase, offline at the end.** On the guest account, Practice, Unlock: the price from Apple is the largest figure, "Ethos Premium, monthly", four benefits (no Presence on video), the renewal line, Subscribe, Restore, Terms of Use (opens Apple's EULA), Privacy, Not yet. Screenshot the sheet for T12's review screenshot. Subscribe, confirm in Apple's sheet, and turn on Airplane mode the moment Apple's sheet says done. The sheet says "Ethos couldn't confirm the purchase yet. It's kept, and checked again when Ethos next opens." Airplane mode off, close and reopen the app: Premium arrives, and a Premium game opens. (If Premium arrived before Airplane mode took hold, the purchase simply went through: note it and go on.)
6. **The plan.** You's card reads "Renews …" over "Billed by Apple.", and Settings, Plan reads "Billed by Apple, renews …"; Manage plan, Manage subscription opens Apple's sheet. Close it without cancelling.
7. **Restore, one device.** Settings, Sign out: the line names the App Store plan and asks once ("Delete and sign out"). Sign in with the guest login again, Settings, Plan, Restore purchases: "Premium is on this account."
8. **Restore, two devices, and delete with a plan.** On the iPad, signed in to the same Apple Account, sign in with the guest login, Settings, Plan, Restore purchases: Premium moves to the iPad's account, and the iPhone's account reads Free. On the iPad: Settings, Account, Delete account: "Your App Store plan keeps billing until you cancel it with Apple." with Manage subscription (don't cancel: T26 takes the plan), type DELETE: it is gone.
9. **The iPad's frame.** On the iPad: Continue with Apple, one recording, every screen fits the frame, sideways stays portrait. Delete that account at the end. On iPadOS 27 the window has a corner grip: dragging it scales the window at the phone's shape, never wider (docs/ipad/plan.md 5.9, simulator, 16 Dec).
10. **Sign in with Apple.** On the iPhone, a new account with Hide My Email: no name or email asked after it, and the introduction skips "What do I call you?" when Apple shared a name. T9's test mail reaches the relay address. After T26 only, on your own account: Settings, Account, Link Apple, then "Apple, Linked".
11. **Sign in with Apple with no Apple Account, and offline.** A clear line under the button, and the button comes back.
12. **Mic denied.** Settings app, Apps, Ethos, Microphone off. The door's scene goes on with "I couldn't hear you". Record shows the help steps and Upload as the other way.
13. **Offline at launch.** Airplane mode, open the app: "You're offline" and Try again, which brings it back.
14. **Delete an Apple account.** The Hide My Email account from leg 10: Settings, Account, Delete account, type DELETE: it is gone, and with T8 in Vercel Ethos leaves the Apple Account's list of apps using Sign in with Apple (iPhone Settings, your name, Sign in with Apple). Without T8 nothing is revoked: Vercel's log shows `apple.revoke_no_token` with `"key":"missing"`, and the account is still gone. An account that signs in with Apple before T8 keeps no token, so test this leg on one made after it.
15. **Email sign-up in the app** with an address of yours: the link opens Safari, which says to open the app and sign in; Sign in in the app works. Before T26, delete that account at the end (Settings, Account, Delete account): a renewal that lands while it is signed in would bind the matrix's plan to it (section 2, step 4).
16. **The reminder.** Settings, Notifications, Daily reminder at the next hour you can wait for (or Send a test): it arrives with the app closed. Record a take: today's is gone. Skip if D2 hid it.
17. **Last, on a fresh install: Under 16.** The stop screen, and sign-up stays locked on that device; delete and reinstall clears it.
18. **Then T26** (section 2, the order, step 4), and check the second account as T23 says.

## 6. The submission checklist

**App information**
- [x] Content Rights: no third-party content (T18, set by the API 16 Dec)
- [x] Age rating 16+ by override; Unrestricted Web Access No (C8)
- [x] License Agreement: Apple's standard EULA; [ ] the description links it (section 3)
- [x] App Store Server Notifications V2, production and sandbox: https://speakethos.com/api/billing/apple/notify (T13, set by the API 15 Dec)
- [x] EU trader status (Timothy, 14 Dec)
- [x] Sign in with Apple on the App ID (T7, 14 Dec); Supabase's Apple provider with Client ID `com.speakethos.app` and the app's redirect URL (T10, Timothy)

**Pricing and availability**
- [x] Free, Australia only (T14, C3; set by the API 16 Dec: price Free with Australia as the base, available in Australia only, new territories off)

**App Privacy**
- [ ] The listing's answers plus Purchase History (linked, App Functionality, not tracking), published (T17). The store folder's older `app-store-steps.md` step 1 says to leave Purchase History unticked; T17 replaces it.

**In-app purchase**
- [x] Paid Apps Agreement, tax and banking (Timothy, 14 Dec); [ ] it reads Active
- [x] Group "Premium", `com.speakethos.app.premium.monthly`, 1 month, A$12.99 base, every territory, en-AU name and description without Presence on video, Family Sharing off, review note, grace period 16 days (T12, made by the API 15 Dec, #761). The review screenshot is a 1320 x 2868 render of the app's own Premium sheet; [ ] replace it with the phone's from leg 5 if the two differ
- [ ] One sandbox purchase verified by the server (the video's; an `apple.verify` line in Vercel's log; D3, Fri 12:00)
- [ ] Added to the same draft submission as 1.0.0 (T22)

**Version 1.0.0**
- [x] Eight screenshots at 1320 x 2868 and eight at 1206 x 2622 uploaded, the v6 set that leads with Hostile Q&A, the Q&A cut-in and the Weekly boss (#762, 16 Dec); [x] every frame on a free account
- [ ] Description with the Premium paragraph and the two links (section 3)
- [x] Copyright "2026 " and the Seller name (T20, already set in App Store Connect); version string 1.0.0 (set by the API 16 Dec)
- [x] Build: 1.0.0 (18) attached (16 Dec, run 49705452998 on main 0a761932; VALID, internal TestFlight IN_BETA_TESTING; build 7 detached); [x] 1.0.0 (5.1) expired (T24, 16 Dec)
- [x] Release: manually release this version (set by the API 16 Dec)
- [x] Mac availability off (done by Timothy 16 Dec, #766; the API cannot read it back): App Store Connect, the app, Pricing and Availability, section "iPhone and iPad Apps on Apple Silicon Mac", untick "Make this app available", Save. App-level, so it decides 1.0.0's reach; the API (spec 4.6.1) has no field for it
- [x] Vision Pro availability off (done by Timothy 16 Dec, #766): the same page, section "iPhone and iPad Apps on Apple Vision Pro", untick "Make this app available on Apple Vision Pro", Save

**App Review Information**
- [x] Contact; [x] Sign-in required, the guest login
- [x] The guest login live with S2's limit and the raised cap (section 2; live 15 Dec, cap 200, password in the Sign-In fields 16 Dec)
- [ ] The second account ready (section 2), its email and password in the notes
- [ ] Notes from section 1 pasted by the API 16 Dec with the six capitalised placeholders still in: SECOND_EMAIL, SECOND_PASSWORD, IPHONE_MODEL, IOS_VERSION, IPAD_MODEL, IPADOS_VERSION; fill them and apply any variant before submitting
- [ ] The video attached (section 4)

**Binary and server**
- [ ] 1.0.0 with the Sign in with Apple entitlement verified by the workflow, no ITMS-91053 or ITMS-91061 mail, portrait, the new mic string, link previews off
- [x] T8 (16 Dec, `{"configured":true}`): `APPLE_TEAM_ID`, `APPLE_SIWA_KEY_ID`, `APPLE_SIWA_KEY_P8` in Vercel production (the revoke at deletion), and `curl https://speakethos.com/api/auth/apple/token` answers `{"configured":true}`. A blocker: without it deleting an Apple account revokes nothing (5.1.1(v)), and leg 14 must be run on an account made after it
- [ ] `APPLE_SANDBOX_ACCOUNTS` in Vercel production lists the second account's address (before T26); `APPLE_SANDBOX_OPEN=1` from submission to approval, then removed (section 2)
- [ ] T9: the relay registration, and one mail to a Hide My Email address arrives (leg 10)
- [ ] Vercel Pro, so a failure seen in review can still be read in the logs the next day (T28); the firewall exemptions (T21)
- [ ] Freeze from submission to approval (T23)

## 7. If App Review rejects

Reply in App Store Connect the same day, specific to what the reviewer saw. Claude drafts the reply and the fix; the package that owns the screen fixes it, the integrator runs its gates, a new build goes up, Timothy resubmits. The last safe resubmission for approval before 31 Dec is Tue 22 Dec, 09:00.

### 4.2, a repackaged website

1. **Reply the same day**, in this shape (fill the timestamps from the video):

   > Ethos's core task is recording the person's voice on the iPhone's microphone and measuring it: pauses, pace, fillers and sentence restarts, each traced to its second in the recording. The attached recording shows it at 0:11 to 0:52. The app uses Sign in with Apple (0:03), StoreKit's purchase and subscription sheets (0:52), local notifications for the daily reminder (1:09), Core Haptics patterns on each result, the share sheet for the person's data and an offline screen. Which screen read as a website to you? We will change it in the next build.

2. **Within 48 hours, one build with more native weight:** a Home Screen quick action, "Record today's topic", through the shell's URL handling (`lib/native-oauth.ts` already lands `appUrlOpen` addresses); the reminder, if D2 hid it; the share sheet for Download your data, if it is still a web download; the blocked-mic help opening the app's own Settings page. The resubmission's notes name each one.
3. **If the second answer is the same template:** appeal to the App Review Board with the specific reasons, one appeal per rejected submission, and ask for a 30-minute App Review appointment beside it.
4. **The structural answer, January:** recording itself in Swift (an `AVAudioRecorder` method in `native/ethos-native`, the take handed to the page as a file). About a week of Swift without a Mac.

### 5.1.1(v), an account required: the sessionless first recording

Designed here, built only on this rejection; about a day.
- **In the app only**, the introduction's account step (`app/welcome/page.tsx` `AccountStep`, "No 'Not now' since #410") gains Not now.
- **The account gate** (`lib/account-gate.ts` `needsAccount`) lets the recorder through without an account for one recording.
- **The take** goes to `/api/analyze`, which already scores without a session (`app/api/analyze/route.ts`, its header comment), carrying `x-ethos-ai-consent` once the AI sheet's Agree is given on this device (`lib/ai-consent.ts` `AI_CONSENT_HEADER`).
- **After the result**, the account ask, with the take kept in the outbox and attached to the new account when it is made.
- **Gates:** check-auth-onboard's lines move by exactly the new step; check-ai-consent gains a leg for the sessionless take.
- **The reply** says Ethos now scores a first recording without an account, and that history, the streak and Premium need one because they are kept for the person across devices.

### Any other guideline

2.1, 1.2, 2.3, 3.1.1, 3.1.2, 4.8, 5.1.1 and 5.1.2 each have a fix inside a day: the package that owns the screen fixes it, and Timothy resubmits with notes that name the change.

## 8. Version 1.0.1: the Premium sheet v2 and its free trial

Written 16 Dec 2026 for paywall v2 (docs/paywall-v2/plan.md, DECISIONS #764, #767 to #790). 1.0.1 is the first build whose shell says `EthosApp/1.0.1`, the only shell `NEXT_PUBLIC_APP_PAYWALL_V2=new-shell` draws v2 in, so the build App Review reads these notes for is the only one that shows it (#631, 2.3.1(a), 2.5.19). The steps around the submission, each on Timothy's go, are in `future.md` (Waiting on Timothy, Paywall v2) and plan section 6.

### The notes

The 1.0.0 notes (section 1) with the plan's paragraph put first, as the change this version makes, and five cuts so the whole stays under App Store Connect's 4000 bytes: the video sentence (none is attached to 1.0.1 unless one is shot again), the free plan's after-the-third line, the email sign-up's Safari line, the demo accounts' Link Apple aside, and ", a status bar that follows the theme" from the native list (37 bytes; the shell still does it, lib/native-shell.ts). 3,947 bytes with the placeholders, about 3,958 filled in, counted as section 1 counts. The status bar stays cut (#788): put back, the notes are 3,995 bytes filled in, 5 under the limit, and a longer email or password, or a field that counts line breaks as two, passes it. Section 1's placeholders and variants still apply.

```text
New in 1.0.1, the Premium sheet (com.speakethos.app.premium.monthly, auto-renewable, 1 month): Practice, Unlock, or You, Premium. If your sandbox Apple Account has not used an introductory offer for the Premium group, it offers a 7-day free trial with its length and the monthly price after it; otherwise Subscribe and the monthly terms. Both show the App Store price, Restore, Terms of Use (Apple's EULA) and Privacy. After a trial purchase, an optional reminder on a day it is still safe to cancel (a local notification, asked for from a tap), also offered in Settings, Plan during the trial. Sandbox runs time fast: the dates shown are a customer's; Settings, Plan shows them until the sandbox ends the trial, minutes in. Restore is also in Settings, Plan; a plan bought on a demo sign-in moves to the demo sign-in that restores it. The app offers no other way to pay.

Ethos measures how you speak. Native on iPhone (4.2): the core task is recording your voice with the iPhone's microphone and measuring its pauses, pace, fillers and sentence restarts from the word timings. The app uses the system microphone permission, Sign in with Apple, StoreKit with Apple's purchase and subscription sheets, local notifications for the daily reminder (Settings, Notifications), Core Haptics on results and controls (Settings, Accessibility turns them off), the share sheet for Download your data, a native launch screen and an offline screen.

Sign in: on the first screen tap Sign in at the top and use the demo account above. Each sign-in with it makes a new, empty free account, which starts with a one-minute introduction (pick any age 16 or over). Signing out deletes that account, so it is the one to test deletion with. A second account has finished the introduction, holds recordings from several days and has an expired subscription: SECOND_EMAIL / SECOND_PASSWORD. It has already agreed to the AI sheet below.

To see a score: on Today tap Start, then Record, allow the microphone, talk for 30 to 60 seconds and tap Stop. The result shows the Ethos score out of 1000, up to three stars and one line from Demos tied to a number or a moment in the recording. A free account gets 3 scored recordings a day.

Third-party AI (5.1.2(i)): when a new account's first recording stops, it goes to Ethos's own server, which passes nothing to either AI service and answers with a sheet naming both: OpenAI turns the audio into words, and Anthropic writes the feedback from those words and the numbers. Agree sends it on. Not now keeps the recording on the phone, and the server keeps nothing. Hostile Q&A, Say it better and Upload ask on first open. Withdraw in Settings, Privacy and data. AI feedback is labelled, with Report this under it.

Sign in with Apple (4.8): Continue with Apple is above Google on the sign-in and sign-up screens and on the introduction's account step, and nothing asks for a name or an email after it. Settings, Account links Apple to an account made another way.

Account (5.1.1(v)): recordings, scores, the streak and Premium are kept on the account and follow the person to their other devices, so an account comes before the first recording. To delete: Settings, Account, Delete account (also in Settings, Privacy and data). It deletes the account and every recording at once, revokes Sign in with Apple, and tells an App Store subscriber that billing continues until they cancel it with Apple, with Manage subscription beside it.

Ethos is for people 16 and over. Choosing Under 16 in the introduction locks sign-up on that device by design; delete and reinstall the app to start again. The app is available in Australia. Tested on IPHONE_MODEL (iOS IOS_VERSION) and IPAD_MODEL (iPadOS IPADOS_VERSION). Services: Supabase (accounts and storage), OpenAI and Anthropic (above), Vercel (hosting). The interface is Ethos's own phone-first web app shown in WebKit; new features come with a new build and are named in its notes.
```

Where it departs from the plan's paragraph (plan section 6, "Review note for 1.0.1"), and why:
- **Every storefront** (review of 16 Dec, #780). The draft named the Australian storefront, because the offer was to be made for AUS only, so a reviewer's sandbox account on another storefront would have seen Subscribe and the monthly terms under a review screenshot of the trial. The offer is now made in every territory the subscription is sold in (plan 5.1), so the notes name the account's history only, as the plan's sentence did.
- **"The monthly price after it", not "A$12.99 a month".** The sheet shows StoreKit's price in the reviewer's own storefront, and a typed price in the notes could disagree with it.
- **Settings, Plan in Sandbox** (review of 16 Dec, #779). The draft said Settings, Plan "shows the sandbox's own" dates: it read the end from the App Store row, which in Sandbox is Apple's shortened one (a 1-week trial runs about 3 minutes), so it showed no cancel-by line and no reminder row while the sheet had just promised one "in Settings, Plan". Now, in a shell that draws v2, a Sandbox trial row is drawn to its start plus StoreKit's period (lib/trial.ts `rowTrialEnd`, lib/use-plan.ts), so Settings, Plan, You's card and the manage sheet say the sheet's dates and offer the reminder, until the sandbox ends the trial a few minutes in. The notes say that.
- **"On a day it is still safe to cancel", not "the last day"** (#778). The cancel-by date is 25 hours and a midnight before the end, so Apple's own limit (24 hours before) falls a day or more later: it is a safe day, never the last one.
- **"The demo account above".** Section 1 says above: App Store Connect puts the Sign-In Information over the Notes.
- **The purchase paragraph folded in.** The 1.0.0 "In-app purchase" paragraph and the plan's paragraph said the same things twice; the product id, the doors, Restore and the demo sign-in's move are kept once, in the new paragraph.

### Variants, applied before pasting

| When | Change |
|---|---|
| The trial is pulled before submission (plan step 8's gate failed: `APPLE_SANDBOX_OPEN` removed and `TRIAL_COPY=off` in one deploy, the offers deleted) | Do not submit with these notes: plan step 8 says stop. If v2 still ships without a trial, the second sentence becomes "It shows Subscribe and the monthly terms." and the reminder and Sandbox sentences go. |
| D2 took LocalNotifications out of the binary (plan R6) | "After a trial purchase, an optional reminder ... during the trial." becomes "After a trial purchase, the sheet shows a day it is still safe to cancel by." The native paragraph drops "local notifications for the daily reminder (Settings, Notifications), " as section 1's D2 variant does. |
| Fallback B from 1.0.0 still holds (Premium not offered in the app) | Not 1.0.1: v2 is the Premium sheet, so there is nothing to note. Submit 1.0.1 only with Premium offered. |
| A screen recording is attached to 1.0.1 | Put back "A one-minute screen recording is attached." at the end of the native paragraph (43 bytes). Alone it takes the notes to 4,001 bytes filled in, over the limit, so make room: drop "It has already agreed to the AI sheet below." from the second account's paragraph (45 bytes with its space; section 1's variant for an account that never agreed drops it anyway). That makes 3,956 (#788). |

### Every sentence of the new paragraph, traced

| Claim | Where it is true |
|---|---|
| One auto-renewable subscription, 1 month, the id | `lib/native-store.ts` `PREMIUM_PRODUCT_ID`; #761 |
| Practice, Unlock, or You, Premium | the openers pass to `components/Paywall.tsx`, whose root gate draws `components/premium/AppSheetV2.tsx` in a 1.0.1 shell (`lib/app-money.ts` `paywallV2Here`) |
| The trial only on an eligible account, with its length and the price after it | `lib/trial.ts` `trialOffer` (intro price 0 and `introEligibility` 2), `lib/paywall-v2-copy.ts` (the trial terms, StoreKit's `displayPrice`); check-app-money's intro legs (trial, used, unknown, none, paid) |
| Otherwise Subscribe and the monthly terms | v1's `storeTerms`, byte for byte (check-app-money, "v1's terms, exactly") |
| The App Store price, Restore, Terms of Use and Privacy on both | the shelf's link row (`paywall-links`), every intro leg |
| An optional reminder on a day it is still safe to cancel, asked for from a tap | `lib/trial.ts` `cancelBy` (the latest day whose next midnight is at least 25 hours before the end), `lib/native-reminders.ts` `bookTrialReminder` (id 4390, permission read first, asked only from the tap); check-app-money's four permission legs, check-native-reminders |
| Also offered in Settings, Plan during the trial | `app/settings/plan/page.tsx` `TrialReminderRow`, behind `trialWordsHere`; in Sandbox too, from `rowTrialEnd` (check-app-money, "Settings, Plan in a Sandbox trial") |
| The dates shown are a customer's in Sandbox | the sheet: `lib/trial.ts` `shownEnd`, purchase plus the offer's period when the environment is Sandbox or the expiry is shorter (check-app-money, "Sandbox's 3 minutes never shown"); the plan surfaces: `rowTrialEnd` with StoreKit's period (`lib/native-store.ts` `premiumIntroPeriod`), read only for a running Sandbox trial in a v2 shell |
| Settings, Plan shows them until the sandbox ends the trial | `lib/plan-view.ts` draws the trial lines while the row's `in_trial` holds; Apple's renewal (DID_RENEW) clears it, and the status is always Apple's |
| Restore in Settings, Plan; the demo sign-in's move | as section 1 (`lib/apple-billing.ts` `bindingFor`) |
| No other way to pay | check-app-money: no ladder, no code, no Stripe in any shell |

### The 1.0.1 checklist

In the order of the release steps (future.md, Paywall v2; plan section 6, corrected by the review of 16 Dec, #782, and step 8 by #786 and #787); every step waits for Timothy's go.
- [ ] 1.0.0 approved **and released**: App Store Connect starts version 1.0.1 only once 1.0.0 is Ready for Distribution, never while it is Pending Developer Release (step 1)
- [ ] 0043 applied in production; `notify pgrst, 'reload schema';`; the read-only `information_schema.columns` check in future.md step 1 returns its three rows (`in_trial` boolean, NO, false; `trial_started_at` and `cancelled_in_trial_at` timestamp with time zone, YES, null). check-apple-sql is PGlite only: it proves the migration, not production (step 1)
- [ ] The session branch merged to main with both flags unset, deployed; the golden holds; no `apple.before_0043` line in the logs (step 2)
- [ ] The agent **replaced** by "EthosApp/1.0.1", not appended to "EthosApp/1.0" (`shellVersion` reads the first match), in `capacitor.config.ts:26` and `lib/native.ts:27` `SHELL_AGENT`; `lib/ios-plist.test.ts:233` and `lib/native.test.ts` (:69 now 1.0.1, a literal "EthosApp/1.0" case kept) move with it; npm test passes; `APP_VERSION` 1.0.1 (.github/workflows/ios.yml:46); 1.0.1 built. The iPad plan's agent from `APP_VERSION` waits for 1.1 (step 3)
- [ ] `NEXT_PUBLIC_APP_PAYWALL_V2=new-shell` in Vercel production, deployed; TestFlight 1.0.1 shows v2's no-trial shelf (step 4)
- [ ] Submission day: `APPLE_SANDBOX_OPEN=1` in Vercel production, redeployed (step 5)
- [ ] `NEXT_PUBLIC_APP_TRIAL_COPY` unset, in that same deploy, after a rollback too (step 5)
- [ ] `APPLE_SANDBOX_ACCOUNTS` still lists the second account (section 2)
- [ ] The guest login's `daily_cap` at 200 for the review, back to 40 after step 11 (section 2)
- [ ] The introductory offers created by the API, one week, free, `startDate` today, in every territory the subscription is sold in, their count logged in DECISIONS (step 6, plan 5.1, #780)
- [ ] The sandbox gate passed on TestFlight 1.0.1: eligible accounts on the Australian and the United States storefronts see the trial, buy, and get the trial's "You're in" with a customer's dates in the phone's time zone (the end 7 days after the purchase; cancel by 2 days before the end's date, or 3 for a purchase between midnight and 1 am: bought Wed 16 Dec at 10:00, it ends Wed 23 Dec and says cancel by Mon 21 Dec), and Settings, Plan says the same dates; the same account again after Clear Purchase History, or a new one; a used account gets v1's terms. If it fails: `APPLE_SANDBOX_OPEN` removed and `NEXT_PUBLIC_APP_TRIAL_COPY=off`, in one deploy; an hour after it (same day) every offer deleted; stop. A later try starts again at step 5: `NEXT_PUBLIC_APP_TRIAL_COPY` unset in the same deploy as `APPLE_SANDBOX_OPEN=1`, as step 10's resubmission does, then steps 6 to 9 with new offers (steps 7 and 8)
- [ ] The rollback build gated: check-app-money on `new-shell` with `NEXT_PUBLIC_APP_TRIAL_COPY=off` and on `all`, every leg passing on each, as many as STATE.md, Checks, "The App Store build (#624)" counts for that build (again on the merged head if the code changed; #803) (steps 8, 10, 11)
- [ ] The subscription's review screenshot replaced with v2's trial sheet, a 1320 x 2868 render as #761's was (step 9)
- [ ] What's New in This Version for 1.0.1, true and with no price: "A redesigned Premium sheet. Where you are eligible, a 7-day free trial, with a reminder before it ends if you ask for one." (step 9)
- [ ] The listing's Premium paragraph (section 3) unchanged: it promises no trial, which stays true for every account
- [ ] Notes from this section, placeholders filled, variants applied; submitted (step 9)
- [ ] Rejected: `APPLE_SANDBOX_OPEN` removed and `NEXT_PUBLIC_APP_TRIAL_COPY=off`, in one deploy; an hour after it (same day) every offer deleted; the v1 screenshot back. On resubmission, `NEXT_PUBLIC_APP_TRIAL_COPY` unset in the same deploy as step 5's `APPLE_SANDBOX_OPEN=1`, then steps 6 to 9 with new offers (step 10)
- [ ] Approved: `APPLE_SANDBOX_OPEN` removed and `NEXT_PUBLIC_APP_PAYWALL_V2=all`, in one deploy (step 11)
