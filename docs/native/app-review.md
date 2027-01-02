# App Review: the notes, the demo accounts and the checks

Everything App Review reads or uses for Ethos on iPhone, written 14 Dec 2026 for 1.0.0, which is on the App Store since 19 Dec (#842). The next build is 1.0.1 (docs/native/ios.md).

**Read again on 23 Dec 2026 for the redesign** (`docs/duo/plan.md`). 1.0.0 was reviewed in the old design, and the shell loads the live site, so the redesign is in the app the moment it is deployed. 2.5.19 removes apps whose changes after approval were not disclosed: a new version goes in with it, and its notes open with what changed. Section 1 is those notes. The notes 1.0.0 was sent with, and the 1.0.1 set written on 16 Dec for a Premium sheet that shipped in 1.0.0 instead (#833 to #842), are in this file's history.

What is here, in the order Timothy needs it:

1. The review notes for the next submission, ready to paste, with the variants
2. The two demo accounts
3. The listing's Premium paragraph and its Terms of Use line
4. The 60-second review video, shot by shot
5. The phone matrix on TestFlight
6. The submission checklist
7. If App Review rejects: the replies and the fixes held ready
8. The next version: what has to be true before the redesign is submitted

No password is written in this file: the repository is public. The guest login's password lives in App Store Connect and Timothy's password manager (`docs/guest-login.md`); the second account's is typed straight into App Store Connect.

## 1. The review notes

Read against the running app on 2 Jan 2027, in the iPhone shell with Apple's store in it: ten things the set of 23 Dec sent a reviewer to had other names by then (Log in, Haptics, Withdraw, Download your data among them), and the yes to the AI services is now asked before a recording is sent and not after.

App Store Connect, the version's page, **App Review Information**, **Notes** (4000 bytes at most). The guest login goes in the **Sign-In Information** fields, not here. Replace the four capitalised placeholders in App Store Connect itself, then apply any variant below before saving.

The order is a decision (plan C9): what changed leads, because 2.5.19 asks for it, then the native case, because 4.2 is the rejection nobody controls, and the WebKit sentence closes the notes.

```text
New in this version: every screen is redrawn, and three things moved. The first recording and its score now come before an account. The practice interview is a game ("Sell me this pen"). Lessons open from Today and You. What Ethos asks for, sends and sells is the same. It now also keeps how loud each part of a recording was, as 48 numbers, to draw it.

Ethos measures how you speak. Native on iPhone (4.2): the core task is recording your voice with the iPhone's microphone and measuring its pauses, pace, fillers and sentence restarts from the word timings. The app uses the system microphone permission, Sign in with Apple, StoreKit with Apple's purchase and subscription sheets, local notifications for the daily reminder (Settings, Reminder), Core Haptics on results and controls (Settings, "Buzz when I press"), the share sheet for a copy of your data (Settings, Privacy and data), a native launch screen and an offline screen.

Sign in: on the first screen press Sign in and use the demo account above. Each sign-in with it makes a new, empty free account, which starts with a one-minute introduction (pick any age 16 or over). Signing out deletes that account, so it is the one to test deletion with. To see it as a new person does, press Get started.

To see a score: on Today press Talk, press Talk again, allow the microphone, talk for 30 to 60 seconds and press it again. The result shows up to three stars, the Ethos score out of 1000 and feedback tied to a number or a moment in the recording. A free account gets 3 scored recordings a day; after that a recording still gets its stars, and the page says "More at midnight."

Third-party AI (5.1.2(i)): nothing you say goes to an AI service before you agree. A sheet names both: OpenAI turns your voice into words, and Anthropic writes the feedback from those words and the numbers. It opens in the introduction before the first recording, or when a recording stops, before it is sent. Agree sends it. Not now keeps it on the phone. Hostile Q&A, Say it better's test and Upload ask on first open. To take the yes back: Settings, Privacy and data, "Stop sending". Feedback is labelled AI-generated, with "Report this" beside it.

In-app purchase: Ethos Premium is one group of three auto-renewable plans, weekly, monthly and yearly (com.speakethos.app.premium.weekly, .monthly, .yearly). Open Games and press the game marked Premium, or open You and press See Premium. The sheet shows the App Store price, the renewal terms, a 2-week free trial where your Apple Account is eligible, Restore purchases, Terms of Use (Apple's standard EULA) and Privacy. Restore is also in Settings, Plan. The app offers no other way to pay.

Sign in with Apple (4.8): Continue with Apple is above Google wherever the app offers a way in, and nothing asks for a name or an email after it.

Account (5.1.1(v)): the introduction, the first recording and its score need no account. Then Ethos asks for one, with Later under it: recordings, scores, the streak and Premium are kept on the account, so a second recording needs one. To delete: Settings, Privacy and data, "Delete your account" ("Delete everything here" on the demo account). It deletes the account and every recording at once, revokes Sign in with Apple, and tells an App Store subscriber that billing continues until they cancel it with Apple. A recording made without an account is deleted on the same page.

Ethos is for people 16 and over. Choosing Under 16 in the introduction deletes a new account and locks recording and sign-up on that device by design; reinstall the app to start again. The app is available in Australia. Tested on IPHONE_MODEL (iOS IOS_VERSION) and IPAD_MODEL (iPadOS IPADOS_VERSION). Services: Supabase (accounts and storage), OpenAI and Anthropic (above), Vercel (hosting). The interface is Ethos's own phone-first web app shown in WebKit; new features come with a new build and are named in its notes.
```

As written: 3,935 bytes with the placeholders, the text as pasted with no closing line break and each of its line breaks as one byte; filled in it comes to about the same (two models, two versions like "26.2"), and a field that counts a line break as two adds 16. `lib/app-review-notes.test.ts` counts them, and fails when a word the notes send a reviewer to is no longer in the app or a file named under them is gone.

### Variants, applied before pasting

| When | Change |
|---|---|
| The trial is pulled (`NEXT_PUBLIC_APP_TRIAL_COPY=off`) | Drop "a 2-week free trial where your Apple Account is eligible, ". |
| A screen recording is attached (section 4) | After "an offline screen.": "A one-minute screen recording is attached." (43 bytes; it fits.) |
| A second account is offered (section 2) | After "test deletion with.", in place of the sentence there: "A second account holds recordings from several days and has an expired subscription: SECOND_EMAIL / SECOND_PASSWORD." Count the bytes again: with the recording's sentence too it does not fit. |
| The Sign in with Apple key is not in Vercel (T8) | **Do not submit.** Apple requires the revoke at deletion (5.1.1(v)), and without the key no token is kept at sign-in, so deleting an Apple account revokes nothing and logs `apple.revoke_no_token` with `"key":"missing"`: a reviewer who checks the Apple Account's list still finds Ethos. `curl https://speakethos.com/api/auth/apple/token` must answer `{"configured":true}` first (review fix F7). |

### Every sentence, traced

| Claim | Where it is true |
|---|---|
| Measures pauses, pace, fillers and restarts from word timings | `lib/transcribe.ts` (word timestamps), `lib/metrics.ts`; `content/traits.ts` units |
| The system microphone permission | `scripts/ios-plist.mjs` `MIC_USE`: "Ethos records your voice and sends each recording to be transcribed and scored for pauses, pace and fillers." |
| Sign in with Apple | `native/ethos-native` (Apple's sheet in Swift), `lib/apple-auth.ts`, `components/AppleButton.tsx` (C2) |
| StoreKit, Apple's purchase and subscription sheets | `@capgo/native-purchases` 9.0.1 under `lib/native-store.ts` (`buyPremium`, `restorePlan`, `manageSubscriptions`, C1) |
| Every screen redrawn; the interview a game; Lessons from Today and You | `DESIGN.md`; `lib/tabs.ts` `TAB_HREFS` (Today, Games, Log, You); `app/interview/page.tsx`, which records and sends nothing; `components/lessons/LessonsSheet.tsx`, opened by the row under the record (`components/home/Today.tsx`: "Your first lesson" on a new account) and by Lessons on You |
| 48 numbers of loudness, kept | `lib/envelope.ts` `voiceOf`; `supabase/migrations/0044_voice.sql`; Privacy, "What we store" |
| Local notifications, Settings, Reminder | `lib/native-reminders.ts` (`@capacitor/local-notifications`, P5); `app/settings/notifications/page.tsx` |
| Core Haptics; Settings, "Buzz when I press" | `native/ios/App/App/CapacitorView.swift` `EthosHapticsPlugin` playing the AHAP patterns in `native/www/haptics/`; `app/settings/page.tsx`, the switch under Feel |
| The share sheet for a copy of your data | `app/settings/data/page.tsx`, "A copy to keep", through `navigator.share({ files })` in the app (P2b) |
| Launch screen, offline screen | `capacitor.config.ts` SplashScreen; `native/www/index.html` "No signal, and nothing kept here yet", Try again |
| Sign in and Get started on the first screen | `app/welcome/Landing.tsx` (Sign in is not drawn for somebody who is in) |
| Each guest sign-in makes a new account, at the introduction; sign-out deletes it | `docs/guest-login.md`, What it does and Wiped; `app/api/guest/route.ts` |
| Today, Talk, Talk again; three stars, the score out of 1000, feedback tied to a number or a moment | `components/home/Today.tsx`; `components/rep/Minute.tsx` `RecordKey` (Talk and Stop are one key, and the phone asks for the microphone on the recorder and not before it); `components/result/Score.tsx`; `components/result/Heard.tsx` and `lib/heard.ts` (every line of it has a second or a count); `lib/metrics.ts` `starsFor` |
| 3 scored a day, then stars and "More at midnight." | `lib/metering.ts` `DAILY_GRANT`; `lib/allowance-copy.ts` `SCORED_BACK`; `lib/score-view.ts` ("Stars only: you've had today's 3 scores. More at midnight.") |
| Nothing goes before the yes; the sheet names both services, Agree and Not now; in the introduction before the first recording, else when one stops | `app/welcome/FirstRun.tsx` ("Before you talk"); `lib/rep-outbox.ts` `waitsForYes` ("Before I score this", asked before the first byte is sent); `lib/ai-consent.ts` `AI_PROCESSORS`, `AI_CONSENT_COPY`; `components/AiConsentGate.tsx`. Behind it `app/api/analyze/route.ts` answers 428 before Whisper, Claude or storing anything to whatever comes without one (`lib/ai-consent-server.ts`). After Not now the recording waits on the phone, and its page and Today say "It needs your yes" (`lib/waiting-takes.ts`) |
| Hostile Q&A, Say it better's test and Upload ask on first open | `components/AiConsentGate.tsx` `onEntry`, from `app/hostile/layout.tsx`, `app/say/layout.tsx`, `app/upload/layout.tsx` (P2a) |
| "Stop sending" in Settings, Privacy and data | `app/settings/data/page.tsx`, under AI scoring (P2b) |
| Feedback labelled AI-generated, Report this beside it | "AI-generated feedback" in `components/RepResult.tsx`, `components/WordSheet.tsx`, `components/hostile/Verdict.tsx` and `components/games/BossRound.tsx`, "AI-generated" on the question in Hostile Q&A (`lib/hostile-view.ts` `AI_WROTE`); `components/AiReport.tsx` |
| One group, three plans, their product ids | `lib/premium-plans.ts` `PREMIUM_PLANS` (#833) |
| Games, the game marked Premium; You, See Premium | `lib/games-menu.ts` `premiumKey` and `app/games/page.tsx` (one of the two is free for a round each day, the other says Premium); `components/you/PlanPlace.tsx`, the plan's row at the foot of You |
| The sheet: price, renewal, the trial where eligible, Restore, Terms of Use, Privacy | `components/premium/AppSheet.tsx` and `components/premium/AppPages.tsx`; `lib/trial.ts` `trialOffer`; `lib/plan-view.ts` `APPLE_EULA_URL` (C1, #834) |
| Restore in Settings, Plan (it moves a plan between demo sign-ins, and names the account that holds one) | `app/settings/plan/page.tsx` "Restore purchases"; `lib/apple-billing.ts` `bindingFor` (a guest's plan moves, a gone account's binds, a live real account's answers 409 with its address masked); `lib/paywall-v2-copy.ts` `restoreSays` |
| No other way to pay | `lib/app-money.ts` (no checkout, code, ladder or portal in the app, P1) |
| Continue with Apple above Google wherever there is a way in; nothing asked after | `Ways` in `components/AuthForm.tsx` (sign-in and sign-up) and `components/account/KeepIt.tsx` (after the first recording), `app/auth/callback/page.tsx`; the introduction asks no name |
| No account for the introduction, the first recording and its score; Later once; a second recording needs one | `lib/account-gate.ts` `needsAccount`; `components/account/PutYourName.tsx`; `app/welcome/name/page.tsx` |
| "Delete your account" in Settings, Privacy and data, and on the account's own page | `components/settings/Leaving.tsx` `DeleteAccount`, in `app/settings/data/page.tsx` and `app/settings/account/page.tsx`. The demo account has one key there, which signs it out and deletes it (`GuestLeaving`) |
| A recording made without an account is deleted in Privacy and data | `app/settings/data/page.tsx`; `app/api/recordings/route.ts` and `app/api/account/route.ts`, which answer any session, a guest's included; or on the recording's own page (`app/api/recordings/[id]/route.ts`) |
| Deletes everything at once, revokes, warns an App Store subscriber | `lib/account-delete.ts` (S2's revoke first, never blocking, C10); `lib/plan-view.ts` `appleDeleteLine` "Your App Store plan keeps billing until you cancel it with Apple." |
| 16 and over; Under 16 locks recording and sign-up on the device, and deletes a new account | `lib/age-gate.ts` (`MIN_AGE`, `markUnderAge` in the web view's storage, which a reinstall clears); `lib/age-stop.ts` and `lib/account-delete.ts` `madeInThisSitting` (under an hour old with nothing recorded, as the demo account is); `lib/account-gate.ts` (`ready` is an age of 16 or over, given) |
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
2. **Wait for that plan to end**, about a day after the purchase. A guest account's Settings, Plan, Restore purchases then reads "Nothing to restore on this Apple Account." T19's legs without a purchase can run meanwhile.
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
- **The listing in App Store Connect was changed on 17 Dec to name the three plans and the trial (#838)**; the text above is what it grew from, and what it says Premium gives still holds.
- **What it says Premium gives is `lib/paywall-gives.ts`, less video**, which the app never offers on an iPhone or iPad (`lib/pose-client.ts` `videoOffered`). Each clause, and the row of the sheet that says it now: "Every recording scored" (the free plan's 3 a day is in the description's free paragraph already), "Your whole Log" and "Four more skills" (the Log shows a free account its first day and its last seven, `lib/log.ts` `logList`, `lib/allowance-copy.ts` `FREE_DAYS`; nine is the five measured skills and the four Demos reads), "The weekly boss, any day" (you pick the topic), "Every game, every day" (Speed rush, Interview, more Hostile Q&A). It says "opens" and never "keeps": a free account's recordings are kept too.
- **No price.** The App Store shows the subscription's price on the listing, in each storefront's currency. The old draft's "Its price drops every month you keep it." describes the web's ladder, which the app does not sell (3.1.1(a), 2.3.1(a)).
- **Terms of Use is Apple's standard EULA** (plan C13). The License Agreement field stays on Apple's standard agreement (T18), so it is the agreement that governs the App Store purchase. Our `/terms` is the web's deal; in the app its billing section leads with the App Store's terms and shows no web price (`components/TermsBilling.tsx`, P1 and C1). The in-app sheet's Terms of Use link opens the same EULA (`APPLE_EULA_URL`).
- **Privacy** is the policy URL already set on the app.

The whole listing, counted by script (description 3,435 of 4,000 characters), with the App Privacy answers updated for in-app purchase (Purchase History is now declared: linked, App Functionality, not tracking), is the store folder's `listing.md` and `listing.json` beside the screenshots.

Screenshots: eight, drawn by one command from whatever build is running (`marketing/store/render.mjs`), at 1320 x 2868 and 1206 x 2622 (#1027). Everything on them is open to a free account (2.3.2): the month in the seventh is a first week, which the free Log opens whole. Every line the app says on them is on the screen under it (2.3.3), and the command fails otherwise. What was written for them by us, in the shape the servers answer in: what she says in the first, the two better words in the sixth, and every score. No price, no award, nobody's name. Apple now requires "at least one screenshot for iPhone with Dynamic Island (medium display)" (Screenshot specifications, read 14 Dec): the 1206 x 2622 set is that one.

## 4. The 60-second review video (T27)

1.0.0 went in without one (#838). These are its shots in the new design, if one is wanted: attached in App Review Information (T20). It shows, in one take, what a reviewer of a web-view app doubts: that the mic, Sign in with Apple, the purchase and the reminder are the system's own, and that a recording comes back measured. About 60 to 75 seconds; App Review takes any length, so a slow scoring wait costs nothing.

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
| 0:03 | Press Sign in, Continue with Apple, approve in Apple's sheet | Sign in with Apple as the system sheet; landing on Today with no question after it |
| 0:11 | Today: Talk, then Talk again. iOS asks for the microphone: Allow. Talk about 20 seconds, then press it again | The system permission with nothing of ours before it (5.1.1(iv)); the line standing up as they talk |
| 0:38 | "Before I score this" names OpenAI and Anthropic: Agree. Wait for the result, hold on it 3 seconds, Continue | The consent before anything is sent (5.1.2(i)); the stars, the score out of 1000, and a line of yours at its second |
| 0:52 | Games tab, the game marked Premium: the sheet with the App Store price. Subscribe, confirm in Apple's sheet, "You're in" | StoreKit's own purchase sheet; Terms of Use and Privacy on the sheet |
| 1:04 | Settings, Plan: Ethos Premium, billed by Apple. Press Restore purchases and let its line show | Restore (3.1.1) |
| 1:09 | Settings, Reminder, on, Allow in iOS's prompt | Local notifications |

Stop the recording there, trim the start and end in Photos, and check the file plays.

**After the camera stops**, on the same account: Settings, Plan, **Manage subscription**, and cancel in Apple's sheet. Then Settings, Privacy and data, **Delete your account**, type DELETE. The cancel lets the plan end in about a day; the delete takes its row, so the plan is free for the phone matrix and T26 (section 2, the order).

A take that goes wrong after Subscribe cannot buy again until that plan ends, about a day. Cancel and delete as above, then film the next day on a new video account (step 1).

## 5. The phone matrix (T19)

On TestFlight 1.0.0 once push 2 is live (so the guest limit is 50), on Timothy's iPhone and an iPad, about 75 minutes. Count the guest sign-ins as you go: none may be refused. Note the models and iOS versions for the notes. Each leg names what passes. Legs 5 to 8 make the matrix's one purchase, after the video's plan has ended (section 2, the order); the rest can run any time.

1. **Fresh install, a new person.** Get started, the questions (any age 16 or over), then on to talking: "Before you talk" names both services first. Agree, then Talk: iOS's mic prompt comes at that press, and at nothing before it. Allow, about 60 seconds, press it again: the score, what Demos heard, then "Save your first recording". Later: Today, the Log and Settings open, and the next Talk asks for the account again. Then Settings, Privacy and data deletes the recording with no account made.
2. **Guest sign-in.** Sign in, the guest login: "This is a new guest account", the introduction, then Today.
3. **Not now.** Not now on "Before you talk", then a minute of talking, and Not now again when it stops: nothing is sent, and the page and Today say "It needs your yes". Record again, Agree: both are scored.
4. **Browser tells.** Pinch Today and a result twice each: nothing zooms. Long-press Privacy policy in Settings, Privacy and data: no web preview, no Safari menu. Turn the phone sideways: it stays portrait.
5. **The paywall and the purchase, offline at the end.** On the guest account, Games, the game marked Premium: the price from Apple is the largest figure, "Ethos Premium" over three plans with Yearly picked, what it gives on the crate over them (nothing about video), the days of the trial where Apple offers one; over the key what pressing it agrees to, with Terms of Use (opens Apple's EULA) and Privacy; scrolled down, three questions and Restore purchases. Hold it beside the plans' review picture (section 8): they are the same sheet. Press the key, confirm in Apple's sheet, and turn on Airplane mode the moment Apple's sheet says done. The sheet says "Ethos couldn't confirm the purchase yet. It's kept, and checked again when Ethos next opens." Airplane mode off, close and reopen the app: Premium arrives, and a Premium game opens. (If Premium arrived before Airplane mode took hold, the purchase simply went through: note it and go on.)
6. **The plan.** The plan's row on You and in Settings reads "Premium, renews …, billed by Apple" ("Premium, free until …" while it is the trial); press it, and Manage subscription opens Apple's sheet. Close it without cancelling.
7. **Restore, one device.** Settings, the name at the top, Sign out and delete it all: it says that the App Store plan keeps billing and asks once ("Delete it and sign out"). Sign in with the guest login again, Settings, Plan, Restore purchases: "Found it. Premium is on."
8. **Restore, two devices, and delete with a plan.** On the iPad, signed in to the same Apple Account, sign in with the guest login, Settings, Plan, Restore purchases: Premium moves to the iPad's account, and the iPhone's account reads Free. On the iPad: Settings, Privacy and data, Delete everything here: it says that its App Store plan keeps billing until you cancel it with Apple, with Manage subscription (don't cancel: T26 takes the plan); Delete it and sign out: it is gone.
9. **The iPad's frame.** On the iPad: Continue with Apple, one recording, every screen fits the frame, sideways stays portrait. Delete that account at the end. On iPadOS 27 the window has a corner grip: dragging it scales the window at the phone's shape, never wider (docs/ipad/plan.md 5.9, simulator, 16 Dec).
10. **Sign in with Apple.** On the iPhone, a new account with Hide My Email: no name or email asked after it. T9's test mail reaches the relay address. After T26 only, on your own account: Settings, your name, Apple, Link, then "Linked".
11. **Sign in with Apple with no Apple Account, and offline.** A clear line under the button, and the button comes back.
12. **Mic denied.** Settings app, Apps, Ethos, Microphone off. The recorder says "The mic is blocked", and Open Settings goes to the switch.
13. **Offline at launch.** Airplane mode, open the app: Today as it was last seen, or "No signal, and nothing kept here yet" and Try again on a fresh install; it opens by itself once there is signal.
14. **Delete an Apple account.** The Hide My Email account from leg 10: Settings, Privacy and data, Delete your account, type DELETE: it is gone, and with T8 in Vercel Ethos leaves the Apple Account's list of apps using Sign in with Apple (iPhone Settings, your name, Sign in with Apple). Without T8 nothing is revoked: Vercel's log shows `apple.revoke_no_token` with `"key":"missing"`, and the account is still gone. An account that signs in with Apple before T8 keeps no token, so test this leg on one made after it.
15. **Email sign-up in the app** with an address of yours: the link opens Safari, which says to open the app and sign in; Sign in in the app works. Before T26, delete that account at the end (Settings, Privacy and data, Delete your account): a renewal that lands while it is signed in would bind the matrix's plan to it (section 2, step 4).
16. **The reminder.** Settings, Reminder, on, at the next hour you can wait for (or Send me one now): it arrives with the app closed. Record a take: today's is gone. Skip if D2 hid it.
17. **Last, on a fresh install: Under 16.** The stop screen, and recording and sign-up stay locked on that device; delete and reinstall clears it. Then once more, signed in with the demo account first: the account goes and the phone is signed out.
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
- [x] Vercel Pro, so a failure seen in review can still be read in the logs the next day (T28; read back from Vercel on 23 Dec); [ ] the firewall exemptions (T21)
- [ ] Freeze from submission to approval (T23)

## 7. If App Review rejects

Reply in App Store Connect the same day, specific to what the reviewer saw. Claude drafts the reply and the fix; the package that owns the screen fixes it, the integrator runs its gates, a new build goes up, Timothy resubmits. The last safe resubmission for approval before 31 Dec is Tue 22 Dec, 09:00.

### 4.2, a repackaged website

1. **Reply the same day**, in this shape (fill the timestamps from the video):

   > Ethos's core task is recording the person's voice on the iPhone's microphone and measuring it: pauses, pace, fillers and sentence restarts, each traced to its second in the recording. The attached recording shows it at 0:11 to 0:52. The app uses Sign in with Apple (0:03), StoreKit's purchase and subscription sheets (0:52), local notifications for the daily reminder (1:09), Core Haptics patterns on each result, the share sheet for the person's data and an offline screen. Which screen read as a website to you? We will change it in the next build.

2. **Within 48 hours, one build with more native weight:** a Home Screen quick action, "Record today's topic", through the shell's URL handling (`lib/native-oauth.ts` already lands `appUrlOpen` addresses); the reminder, if D2 hid it; the share sheet for Download your data, if it is still a web download; the blocked-mic help opening the app's own Settings page. The resubmission's notes name each one.
3. **If the second answer is the same template:** appeal to the App Review Board with the specific reasons, one appeal per rejected submission, and ask for a 30-minute App Review appointment beside it.
4. **The structural answer, January:** recording itself in Swift (an `AVAudioRecorder` method in `native/ethos-native`, the take handed to the page as a file). About a week of Swift without a Mac.

### 5.1.1(v), an account required

Built, in the redesign of December 2026, and not only for the app: the introduction, the first recording and its score need no account (`lib/account-gate.ts`), and the recording is kept under a guest session that the account is then made of (`lib/auth.ts`).
- **The reply** says that, and that history, the streak and Premium need an account because they are kept for the person across devices.
- **If they ask for more**, Later can stop being once: `needsAccount` is where a second recording is refused.

### Any other guideline

2.1, 1.2, 2.3, 3.1.1, 3.1.2, 4.8, 5.1.1 and 5.1.2 each have a fix inside a day: the package that owns the screen fixes it, and Timothy resubmits with notes that name the change.

## 8. The next version: before 1.0.1 is submitted

Written 23 Dec 2026, gone through again on 2 Jan 2027: the redesign is live since that day (#1024), and what is left is in App Store Connect, in Vercel and on a phone. The 1.0.1 plan that stood here was for a Premium sheet that shipped in 1.0.0; its steps are done or gone, and the ones still owed are in this list.

- [x] The redesign and the build go together (`capacitor.config.ts` loads the live site, so a deploy alone changes the app a reviewer passed): the version's number, its build from the deployed code, and section 1's notes naming what is new. The icon, the launch screen and `native/www/index.html` are in the binary, so without the build the old Demos opens into the new one (`docs/duo/plan.md`, section 7). Build 33 is that: 1.0.1, from the deployed code, in TestFlight since 2 Jan, and nothing that goes into one has changed since
- [x] `supabase/migrations/0044_voice.sql` applied in production, with 0045 and 0046, on 28 Dec (#1025). Before it, a recording is stored without its loudness and nothing else changes
- [ ] The listing's screenshots replaced: all of them show the old design (2.3.3). The new eight are drawn and in `marketing/store/drawn` (section 3, 2 Jan): upload both sizes
- [ ] The three plans' review screenshot replaced (owed since #842). It is drawn with the eight, 1320 x 2868, as `plans-review.png`: the sheet as it is now, with Apple's Australian prices on it. The same picture goes in each plan's review information
- [ ] App Privacy answers read again. Nothing new to declare: the loudness is audio data and a guest session is a user id, both of which the answers of 14 Dec already declare as linked (look before saying so)
- [ ] What's New in This Version, true and with no price: "Ethos has a new look, and buttons you can feel. You talk first and make an account after. Your recordings are cut into a record of your voice, and it goes gold at 45. The practice interview is a game."
- [ ] `APPLE_SANDBOX_OPEN=1` from submission to approval, then removed; the guest login's cap at 200 for the review (section 2)
- [ ] Section 5's legs 1 to 4, 12 and 17 on a phone, on that build: they are what moved
- [ ] The guest ceilings raised (`future.md`, "How many recordings people with no account may make in a day"): a reviewer who presses Get started is a guest, and all guests share them
- [ ] The notes pasted, the four placeholders filled, the variants applied
