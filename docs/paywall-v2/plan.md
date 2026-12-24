# Premium sheet v2 (app only): the plan

> Written for the look before 23 December 2026. DESIGN.md is the one to follow. The sheet it planned was drawn again: components/premium/, and STATE.md, section 7.

Written 15 Dec 2026 from three read-only reports (the code map, the Apple rules report, the copy and design draft), then revised the same day after a review of 26 findings (where it departs from them: Review notes, at the end). No code was changed to write it. Every code claim cites file:line as of branch `claude/compassionate-ptolemy-xp1v8x`; every Apple claim cites a URL. "Unknown" means nobody could find it.

## 0. Summary

1. v2 rebuilds the iPhone app's Premium sheet the way @charles.unemployed's reel (8 Dec) rebuilds a paywall: a headline from the person's own numbers, a Questions section, a 7-day free trial with "Cancel by <date> and it stays free" under the tap, and a reminder before the trial ends.
2. Expected effect: more trial starts than v1 has purchases, because the first payment moves a week out and the "what if I forget" doubt gets an answer with a date. We do not know by how much. The reel's figures (Spiegel's 270%, Blinkist's 23%) are other people's claims about other products. We cite none of them and promise none of them.
3. Nothing 1.0.0 runs may change before it is approved: not the sheet, not the purchase path, not the reminders. Every deploy to main is the app (DECISIONS.md:1189), so until approval v2 lives only on the session branch. After approval: migration 0043 first, then the code merges to main with `NEXT_PUBLIC_APP_PAYWALL_V2` unset (v1 everywhere), then v2 turns on in a 1.0.1 shell whose review notes name it, then in every shell once 1.0.1 is approved.
4. The trial is an App Store Connect introductory offer that Claude creates through the API on the day 1.0.1 is submitted, never earlier. StoreKit decides who is eligible. Whether a purchase actually was a trial is read from Apple's verified transaction on our server, never guessed from what the sheet showed before purchase.
5. Steps kept from the reel: the personal headline, the Questions, the cancel-by date and the reminder. Steps skipped: reviews (the app has none at launch), the cost table (it needs typed prices and banned words) and a green button (sage means earned).
6. Timothy decides five things (section 2): the trial and its length (it reverses DECISIONS #377), a yearly plan, whether the web paywall changes, how the reminder asks for permission, and the reel's "finish by" date.

## 1. Charles's ladder, and ours

| His step | His evidence | Ethos version | Verdict and why |
|---|---|---|---|
| 0/10: a list of features, the price, a small CTA | None, it is the baseline | Today's sheet: four benefits, StoreKit's price as the largest figure, the renewal line, a 48px tap (components/Paywall.tsx:656-668, 780-821) | The start point. The price-and-terms block is already what Apple asks for and stays as it is |
| 2/10: an outcome headline (a physical result "by April"), a subline, and "Finish your path by Apr 24, 2027" | None given | Headline from their own record: "23 recordings since 12 Nov". Then the four benefits, then the Log line, "Your Log on free shows the last 7 days. Premium shows all 23, back to 12 Nov." The only date on the sheet is the cancel-by date | **Changed.** A promised outcome is banned ("No promise of an outcome", COPY-RULES.md:137). A "finish by" date here would claim Premium moves it, but lessons are free (components/lessons/LessonCard.tsx:29), so it fails True or gone (COPY-RULES.md:130-138). See D5 |
| 4/10: features rewritten as outcomes; a photo of the coach on top (his spoken reason is cut off) | None given | The four benefits stay concrete, with the free figure in brackets. Demos appears at the moment of purchase ("You're in"), not on the sell screen | **Changed.** 3.1.2(c) asks us to "clearly describe what the user will get for the price" (https://developer.apple.com/app-store/review/guidelines/), so concrete beats outcome. A Demos always on the sheet is furniture (CLAUDE.md; DESIGN.md:17; components/premium/Moments.tsx:17-18) |
| 6/10: reviews ("5 reviews, 270% more likely to sell", Spiegel); a "What it costs" table against coffee and a coach | Spiegel Research Center, as he quotes it. Not verified | None in v2. "(free: 3 a day)" in the benefits already does the comparison, with numbers and no money | **Skipped.** The app launches with zero ratings. Filtered, incentivized or fake feedback is grounds for removal (guidelines, section 3 intro and 5.6.3, same URL). Typed prices fail check-app-money's no-`A$` rule (scripts/check-app-money.mjs `PRICED`), and the reel's comparison words are banned here (CLAUDE.md). Real App Store reviews can come later (section 10) |
| 8/10: a Questions FAQ (worth it, refund, forget to cancel); "Cancel before <date> and pay nothing" by the button | Blinkist's reminder, "+23%", as he quotes it. Not verified | Three questions that open in place. "Cancel by Sat 19 Dec and it stays free." under the tap. A reminder booked with one tap after purchase, or later in Settings, Plan | **Kept.** The refund answer points to Apple and never promises a refund (HIG, https://developer.apple.com/design/human-interface-guidelines/in-app-purchase). The reminder answer depends on the phone's notification setting |
| 10/10: Fitts' law: a huge CTA, one after every section, in the accent colour ("Try for $0.00") | Fitts' law (general) | One tap in the fixed shelf, so it stays under every section as the body scrolls. Full width, 48 tall, the pale plum tint cut from the card. Label "Try it free" | **Changed.** Exactly one filled tap per screen (DESIGN.md:24, pinned at lib/tap.test.ts:156). Green is sage, which means earned, and the sheet may not contain `sage-` (DESIGN.md:10-11; lib/premium-mark.test.ts:184-189). "$0.00" in the largest control is App Review's 3.1.2 rejection pattern (section 8) |

## 2. Decisions for Timothy

Each decision has a recommendation. Until Timothy answers, the build follows the recommendations, so nothing waits. The trial itself (D1) is the exception: it reverses a logged rule, so it ships only on his word.

**D1. The trial and its length.** DECISIONS #377 keeps "no time-limited trial" (DECISIONS.md:609), carried over from #197's "the free tier IS the permanent trial" (DECISIONS.md:254).
- Options: (a) no trial, v2 ships with v1's terms and keeps #377; (b) 3 days; (c) **7 days**; (d) 14 days.
- Free-trial lengths Apple allows for a 1-month product: 3 days, 1 or 2 weeks, 1, 2, 3 or 6 months, 1 year (https://developer.apple.com/help/app-store-connect/manage-subscriptions/set-up-introductory-offers-for-auto-renewable-subscriptions).
- **Recommendation: 7 days.** It covers one full week of the daily loop, and the free Log already shows 7 days (app/history/page.tsx:34), so the free week lines up with what the Log shows.
- Cost: it reverses #377's trial line (the build logs the break); each start pays a week later; each Apple Account gets one intro offer per subscription group, ever (same URL), so an unused trial is gone for good; 14 days pushes revenue out and adds nothing the loop needs; 3 days doesn't reach a week of the loop.

**D2. A yearly plan.**
- Options: (a) **not in v2**, revisit as v2.1 once a month of trial data exists; (b) add it in 1.0.1, in the same "Premium" group (lib/native-store.ts `PREMIUM_PRODUCT_ID`), at a price Timothy sets.
- **Recommendation: (a).** #377 dropped the annual plan (DECISIONS.md:609); a plan picker adds two rows to a shelf that is already the tightest part of the 320x568 fit (3.3); and measuring one change at a time is the only way to read the trial.
- Cost: no annual anchor. When it comes, Apple requires the annual total to be the most prominent figure, with any monthly breakdown smaller and subordinate (https://developer.apple.com/app-store/subscriptions/), and it needs a second product id in the server's allowlist (lib/apple-billing.ts:290-311).

**D3. Whether the web paywall gets v2.**
- Options: (a) **no**, app only; (b) only the Questions and the numbers headline on the web; (c) all of it, with a Stripe trial.
- **Recommendation: (a).** The web sells #377's falling-price ladder through Stripe (Paywall.tsx:113, 415-590, 670-712), which a trial would cut across; a Stripe trial is a separate build and a Terms change; and an unchanged web keeps a stable baseline.
- Cost: the two sheets drift apart. What works in the app is ported later, one piece at a time.

**D4. How the reminder asks for notification permission.**
- Options:
  - (a) **A tap on the trial's "You're in": "Remind me on Sat 19 Dec", and the same row on Settings, Plan while a trial runs.** It books at once if permission is granted and asks first if it was never asked.
  - (b) The system prompt straight after purchase, with no tap.
  - (c) Book only when permission is already granted, and never ask.
  - (d) No reminder.
- **Recommendation: (a).** The house rule is that the phone is asked only from a tap (lib/native-reminders.ts:17-20; STATE.md, "The iPhone app": "iOS is asked only from Settings, Notifications' switch"). (b) would also be cut off: v1 reloads or continues 900ms after "You're in" (Paywall.tsx:477-482). The Settings, Plan row reaches people who tapped Not now, were approved later through Ask to Buy, or restored on another phone.
- Cost: the trial's "You're in" waits for an answer instead of moving on after 900ms; this adds two places that ask for permission (today only Settings, Notifications asks, app/settings/notifications/page.tsx:141); some people won't tap and get only the date.

**D5. The reel's "finish by" date.**
- Options: (a) **not on the sheet**, offer it to the Lessons page later, under "N of 45 practices"; (b) on the sheet as "At your pace, all 45 practices by 3 Mar".
- **Recommendation: (a).** Lessons are free, so on a Premium sheet the date reads as something Premium buys.
- Cost: we lose the reel's most personal line. The person's own count and first date take its place, and so does the one date that is real on this sheet: the cancel-by date.

## 3. The v2 app sheet

### 3.1 Layout, top to bottom

v2 is its own component from the root down (section 6, The gate): `AppSheetV2` draws the whole sheet, its `Overlay` included. Its frame copies v1's: a `card-premium` sheet with a fixed head, a scrolling body and a fixed shelf (Paywall.tsx:629-651, 720). Under 640px tall the head scrolls with the body, as v1's does (lib/paywall-head.ts:12-16; Paywall.tsx:651).

| # | Part | Element | Type and register |
|---|---|---|---|
| 1 | Head | Grabber, PremiumMark chip | As v1 (Paywall.tsx:638-643); since 18 Dec cut from the plum (`tone="plum"`: a cream ring and word), so the tap is the sheet's one pale filled object |
| 2 | Head | Headline, `data-look="paywall-v2-headline"`; since 18 Dec "Every recording scored, every day" where the opener brings none, with "Free plan: 3 a day" under it (`data-look="paywall-allowance"`, `DAILY_GRANT`) | 26/700, two lines at most, no full stop; the allowance 15, cream at 70% (13 under 700 tall). Ledger |
| 3 | Body | Since 18 Dec: what Premium adds in three lines (`benefitLines`, `data-look="paywall-benefits"`): "Your whole Log, all {N} recordings" (or "from day one"), "Speed rush, Interview, more Hostile Q&A", "Any Weekly boss topic, any time"; then the three plans, then the timeline. Until 18 Dec: the four benefits, byte for byte v1's (`benefitsFor`, Paywall.tsx:159-161, 252): what the subscription provides, which Apple requires on the sign-up screen (https://developer.apple.com/app-store/subscriptions/) | As v1. Ledger |
| 4 | Body | Log line, `data-look="paywall-log-line"` (gone since 18 Dec: its count is the Log's benefit line) | 15 regular, cream at 80%. Ledger |
| 5 | Body | "Questions" (17/700), then three rows that open in place, each at least 44 tall | Ledger |
| 6 | Body | The mantra, "Money never buys stars, streaks, or a higher score.", in the body instead of v1's shelf (Paywall.tsx:986-988) | 13, cream at 60%. Ledger |
| 7 | Shelf | "Ethos Premium, monthly" (`STORE_COPY.name`, lib/plan-view.ts:830) | As v1 |
| 8 | Shelf | StoreKit `displayPrice` and "a month", `data-look="paywall-price"` | num-l 36, the largest figure on the sheet |
| 9 | Shelf | Terms, `data-look="paywall-terms"` | 13/500, white at 72%, up to 3 lines |
| 10 | Shelf | The one filled tap: tonal, full width, 48 tall, `TapTick primary`, `data-look="paywall-subscribe"` (name kept so existing legs find it) | Ledger |
| 11 | Shelf | Cancel-by line, trial only, `data-look="paywall-cancel-by"` | 13/600, centred, cream at 80%. Ledger |
| 12 | Shelf | Restore, Terms of Use, Privacy, Not yet, in one row | As v1 (Paywall.tsx:826-843) |

There is no Demos on the sell state and no review block. Demos arrives only on the trial's "You're in" (3.4).

### 3.2 Recommended copy (one set; the alternative is in the right column)

Tokens:
- `{price}` is StoreKit's `displayPrice`. We never type a price.
- `{trial}` is the intro period in words ("7 days").
- `{N}` is the number of rows in the spine; `{first}` is `shortDate` of the earliest row (lib/plan-view.ts:105-108).
- `{cancelBy}` is a weekday plus `shortDate` ("Sat 19 Dec"); `{endShort}` the same for the trial's end. The rule is in 4.1.
- `{busy}` is how many of the last 14 local days hold a capped take (4.2).
- `{hour}` is 9:00 through the shared hour formatter (lib/time-label.ts:18, `formatHour`): "9 am" in Melbourne.
- `3` is `DAILY_GRANT` (lib/metering.ts) through lib/allowance-copy.ts; `7` in the Log line is `FREE_DAYS` (app/history/page.tsx:34), which moves to lib/allowance-copy.ts.
- The cancel path is always the whole of it: "Settings, Plan, Manage plan, then Manage subscription" (content/settings-help.ts `NATIVE_CANCEL_ANSWER`).

| Slot | Recommended | Alternative |
|---|---|---|
| Headline, N of 2 or more | `{N} recordings since {first}` | `Your Ethos, {from} to {to} since {first}` (copy draft set A). Not chosen: showing it only when the score went up is a filtered figure |
| Headline, N is 1 | `Your first recording, {first}` | |
| Headline, N is 0, or the spine failed | The opener's headline, else `Premium opens everything` (Paywall.tsx:199). Never a 0 | |
| Headline from an opener | The opener's own headline still wins (app/history/page.tsx:319-320, app/you/page.tsx:1146-1147). The numbers headline replaces only the default | |
| Log line, first recording more than 7 days ago | `Your Log on free shows the last 7 days. Premium shows all {N}, back to {first}.` | |
| Log line, otherwise | `Your Log on free shows the last 7 days. Premium shows every day, from your first recording on.` | |
| Terms, trial | `{trial} free, then renews monthly at {price} until you cancel. Billed to your Apple Account.` | `Free for {trial}, then {price} a month until you cancel. Billed to your Apple Account.` |
| Terms, no trial | `storeTerms(price)`, v1's exact sentence (lib/plan-view.ts:857-859) | |
| Tap, trial | `Try it free` (the wording of Apple's own HIG example) | `Try 7 days free` (copy draft). Not chosen: it puts the trial in the tap as well as the terms, the prominence App Review has rejected |
| Tap, no trial | `Subscribe` | |
| Cancel-by | `Cancel by {cancelBy} and it stays free.` | `Cancel by {cancelBy} and you pay nothing.` (the reel's wording; it spends the screen's one negation) |
| Q: Is it worth it? (busy 1 or more) | `On {busy} of your last 14 days you went past the free 3 scored recordings.` | |
| Q: Is it worth it? (busy 0 or unknown, trial) | `Use it the way you practise now, then decide by {cancelBy}. Your recordings stay on your account either way.` (review of 16 Dec, #778: no length, which would outrun a date two days before the end) | |
| Q: Is it worth it? (busy 0 or unknown, no trial) | `Free keeps 3 scored recordings a day and the last 7 days of your Log. The list above is what Premium adds.` | |
| Q: Can I get a refund? | `Apple takes every payment in the app, so refunds go through Apple: reportaproblem.apple.com, then Request a refund.` | |
| Q: What if I forget to cancel? (reminders on, or never asked) | `After you start, one tap books a reminder for {cancelBy}, on the next screen or in Settings, Plan. To cancel: Settings, Plan, Manage plan, then Manage subscription.` | |
| Q: What if I forget to cancel? (denied) | `Notifications are off for Ethos on this phone, so keep the date: cancel by {cancelBy} in Settings, Plan, Manage plan, then Manage subscription.` | |
| Q: What if I forget to cancel? (no plugin) | `Keep the date: cancel by {cancelBy} in Settings, Plan, Manage plan, then Manage subscription.` | |
| Q: How do I cancel? (no trial; it replaces "forget") | `NATIVE_CANCEL_ANSWER` (content/settings-help.ts) | |
| You're in, Demos (trial only) | `You're in. I'll be listening.` | |
| You're in, line (trial only) | `Cancel by {cancelBy} and it stays free.` | |
| You're in, granted or never asked | Tap `Remind me on {cancelBy}`, then `Reminder set for {cancelBy}, {hour}.`; and Not now | |
| You're in, denied | `Notifications are off for Ethos on this phone. To cancel: Settings, Plan, Manage plan, then Manage subscription.` and Done | |
| You're in, no plugin | `To cancel: Settings, Plan, Manage plan, then Manage subscription.` and Done | |
| Notification title (Demos register, COPY-RULES.md:79-82) | `Demos checked the calendar` | `Ears up: two free days left` |
| Notification body (ledger, no price, no instruction) | `Your free trial of Ethos Premium ends {endShort}.` | |
| Settings, Plan, trial renewing (behind the switch, 5.3) | Title `Free trial, then renews {endShort}`; line `Cancel by {cancelBy} and it stays free.`; row `Remind me on {cancelBy}`, or once booked `Reminder set for {cancelBy}, {hour}.` with Remove | |
| Settings, Plan, trial cancelled | Title `Free trial, ends {endShort}`; no line, no row | |
| Help, cancelling (in every app shell, under every flag, #798; to an App Store plan or no plan, #800) | `NATIVE_CANCEL_ANSWER` with its last sentence replaced: `Cancelled in a free trial, Premium runs to the trial's last day. A paid month runs to its end.` | |
| Help, cancelling, an App Store plan on the web (#800) | The same answer as in the app | |
| Help, cancelling, an App Store plan past its end that Apple may still renew, its notice not yet landed (#809) | The same Apple answer, in the app and on the web; Settings, Plan reads `Billed by Apple` with Manage plan | `Your plan is being updated. Ask at hello@speakethos.com for help.` Not chosen: Apple may be billing it, and Manage plan opens the subscriptions that cancel it |
| Help, cancelling, no plan on the web | `Settings, Plan, Manage plan, then Cancel plan. Premium runs to the end of the month you paid for.` (`WEB_CANCEL_ANSWER`) | |
| Help, cancelling, a web plan, in the app and on the web (#800) | `WEB_CANCEL_ANSWER` | |
| Help, cancelling, a web plan whose renewal was declined (#800) | `Settings, Plan, Manage plan, then Cancel plan. Your plan ends now, and the declined charge is cancelled.` (`DECLINED_CANCEL_ANSWER`, the confirm's words) | |
| Help, cancelling, Premium from a code (#802), only where Premium has no end (#805) | `Premium from a code is free and stays on.` | |
| Help, cancelling, Premium with an end and no plan that runs: a paid plan whose row moved on first (#805) | `Your plan is being updated. Ask at hello@speakethos.com for help.` (`SETTLING_CANCEL_ANSWER`) | `Your plan failed to load.` with `Try again`. Not chosen: the reads answered, and Try again could not succeed until Apple's or Stripe's notice lands |
| Settings, Plan, the same plan catching up (#810) | Row `Premium, updating` (`SETTLING_ROW`), no Manage plan | `Premium, from a code`, planView's. Not chosen: it names a code to someone who paid, beside Help's "being updated" |
| Help, cancelling, a plan already set to end (#802) | `Your plan is already set to end. Settings, Plan says when.` | |
| Help, cancelling, a declined web plan set to end, whose row has no date (#806) | `Your plan is already set to end. Settings, Plan, Manage plan says when.` (`DECLINED_ENDING_CANCEL_ANSWER`) | The date on Settings, Plan's row. Not chosen: the end waits on the retried renewal, which a date alone would not say |
| Help, cancelling, a first payment pending (#802) | `Premium switches on once your first payment goes through.` (`PENDING_LINE`, Manage plan's own line) | |
| Help, the plan's read failed (#802) | `Your plan failed to load.` and `Try again`, in the question's place | `Your plan didn't load.` (Settings, Plan's words). Not chosen: Help's visible question "Why didn't my reminder come?" already spends the screen's one negation |

Rules check for the set:
- No em dash, no full stop on a title, none of the banned words, and no "confidence" (lib/copy.test.ts:44-58).
- The only negation is the mantra.
- No outcome promise and no urgency. The cancel date is a fact, not a countdown.
- One laugh: Demos's line, and only at the moment of purchase.
- One scoring sentence on the sell state: the benefit row. CLAUDE.md says money buys cosmetics only; Premium already sells scoring (#514), and v2 adds no new paid-scoring claim. The build logs this line in DECISIONS.
- The notification states one date and nothing else, so it stays true if it rings after a cancel, a conversion or an account deletion (5.4).

### 3.3 The first-screen fit rule

Everything Apple requires about the price stays in the shelf, never in the body: the name and length, the price, the trial length and the price after it, the tap, the cancel-by line, Restore, Terms of Use and Privacy (https://developer.apple.com/app-store/subscriptions/; DPLA Schedule 2 §3.8(b), https://developer.apple.com/support/terms/apple-developer-program-license-agreement/). What the subscription provides (the four benefits) is the body's first block, straight under the headline.

**The rule.** At 320x568, 375x667, 390x844 and 430x932, plus 320x692 with 59/34 insets (DESIGN.md:33), with nothing scrolled:
- whole on the first screen at every size: the price, `paywall-terms`, the tap, `paywall-cancel-by`, the link row;
- the first two benefits whole at 320x568 and 320x692; all four at 375x667 and taller;
- under 640 tall, the Log line is dropped before any benefit moves below the fold;
- the trial's "You're in": `paywall-remind` and Not now whole, the tap at least 48 tall.

Size checks at every one of those sizes:
- The tap is at least 48 tall. The link row is one line, at most 46 tall.
- The price is the largest currency figure and at least 30px (scripts/check-app-money.mjs, the leg "store: the price is the largest price on the sheet"). The tap's label is smaller than the price.
- No "0.00" appears anywhere on the sheet.

**Heights are not measured yet.**
- The copy draft estimates the trial shelf at about 300px at 320 wide, which leaves about 216px of body at 320x568, where the head scrolls inside it.
- The mantra in the body gives back about 42px of shelf. Keeping Demos off the sell state saves the 120px he would need.
- If the shelf still doesn't fit at 320x568, the terms' leading drops to 16 (from about 18: `text-link` is 13 on 1.35, app/globals.css:404-405) before anything leaves the shelf. Nothing in the shelf ever moves into the body.

### 3.4 States

AppSheetV2 has every state v1 has. Where a row says "as v1", it uses v1's copy constants and behaviour.

| State | What shows |
|---|---|
| Loading | v1's loading shelf: the price placeholder (Paywall.tsx:780-790) and a disabled `Subscribe`. The terms block holds 3 lines; the third question's label is a skeleton; the headline holds 2 lines. When the product lands, `ShelfMorph` glides to the final state (Paywall.tsx:1030-1032). No trial words before StoreKit answers |
| No product | `STORE_COPY.noProduct` and Try again, as v1 |
| Trial eligible | Intro price 0 **and** `introEligibility === 2` **and** `NEXT_PUBLIC_APP_TRIAL_COPY` is not `off`: the trial terms, `Try it free`, the cancel-by line, the "forget" question |
| Not eligible, or unknown (1 or 0), or trial copy off | v1's shelf exactly: `storeTerms`, `Subscribe`, no cancel-by, "How do I cancel?". We never say why |
| Pending (Ask to Buy) | `STORE_COPY.pending`, as v1 (Paywall.tsx:505-506). No reminder ask: there is no transaction yet. If it is approved later, the shell confirms it with no screen (lib/native-store.ts `startStore`'s transaction listener) and Settings, Plan carries the trial lines |
| Purchased, verified free trial | Only when the server's answer says `offer: "free_trial"` (5.3). Demos (pose `hello`, 112, or 88 under 360 wide, plum SpeechBubble, as the price drop does, components/premium/Moments.tsx:158-162), the cancel-by line, then by permission: the reminder tap and Not now, the denied line and Done, or the no-plugin line and Done. Nothing reloads until the person answers. While it is up, `<html data-premium-moment>` is set, and every Demos outside the sheet steps off (DESIGN.md:31, rule 9; WP5) |
| Purchased, paid or unknown | v1's "You're in" (`PAYWALL_COPY.unlockedTitle`, `unlockedLine`), continuing after 900ms. No trial lines, whatever the shelf showed before |
| Bought, not confirmed (kept) | `STORE_COPY.kept`, as v1, with no cancel-by and no reminder tap: whether it was a trial is not verified yet, and a second filled tap beside Subscribe would break DESIGN rule 2 (DESIGN.md:24). Once a later verify confirms a trial, Settings, Plan offers the reminder |
| Other account | `otherAccountLine` and Sign in to it (Paywall.tsx:750-761), as v1 |
| Failed, test only, restoring, restore found nothing, needs an account, unavailable | As v1 (Paywall.tsx:487-520, 897-917) |
| Already Premium | `STORE_COPY.have`, as v1 |

## 4. Data

### 4.1 Trial dates (`lib/trial.ts`, new, pure)

**Inputs**
- Before purchase: StoreKit's `introductoryPrice.subscriptionPeriod` (node_modules/@capgo/native-purchases/dist/esm/definitions.d.ts:877-885), the current time and the device's time zone.
- After purchase: the verify answer's trial facts (5.3): `offer`, `expiresAt`, `purchasedAt`, `offerPeriod`, `environment`.

**Formula**
- `trialEnd` before purchase: now plus the period, in absolute milliseconds for day and week units (7 days is 168 hours), in calendar terms only for month and year.
- `trialEnd` after purchase: `expiresAt`, except when `environment` is `Sandbox` or `expiresAt - purchasedAt` is shorter than `offerPeriod`: then `purchasedAt + offerPeriod` (the verify answer's period, else the one StoreKit showed). Sandbox, TestFlight and App Review shorten periods: TestFlight renews daily whatever the duration (https://developer.apple.com/help/app-store-connect/test-a-beta-version/subscription-renewal-rate-in-testflight), and sandbox runs a 1-week period in 3 minutes by default (https://developer.apple.com/help/app-store-connect/test-in-app-purchases/manage-sandbox-apple-account-settings/). Without this, a reviewer would read a cancel-by date already gone. Whether intro periods are shortened the same way is not stated there; the rule holds either way.
- `cancelBy`: the latest local date D whose next local midnight is at or before `trialEnd - 25h`.
  - Apple Support says to cancel "at least 24 hours before the trial ends" (https://support.apple.com/en-us/118428).
  - The extra hour covers a 25-hour fall-back day, and whether Apple adds a period in absolute or calendar time across a clock change (unknown).
  - Anyone who acts on any part of that day acts more than 24 hours before the end. We show no time of day.
- `reminderAt`: 09:00 local on `cancelBy`. If that is less than an hour away, nothing is booked and the person sees the date only.
- Before purchase, the dates are recomputed on focus and on `visibilitychange`. A sheet left open past midnight shows a date a day early, which is safe. A shown `cancelBy` is never before today; if it would be, there is no cancel-by line and no reminder.

**Fallbacks**
- No intro offer, an intro price above 0, eligibility other than 2, or trial copy off: no trial on the shelf, nothing to compute.
- A period unit we can't parse: the no-trial shelf. That would be a bug, so unit tests cover all four units.

**Tests** (`lib/trial.test.ts`)
- The four periods: 3 days, 1 week, 2 weeks, 1 month; a year rollover (a purchase on 28 Dec gives a January date).
- A property check against an absolute-time model: over every IANA zone with a clock change, instants within 2 hours either side of each change, plus 10,000 random instants, the next local midnight after `cancelBy` is at or before `trialEnd - 24h`.
- Sydney's switches (first Sunday of October and of April), including a purchase at 00:15 on the April Sunday; purchases at 23:59 and 00:01.
- Sandbox: a 3-minute expiry and a 1-day TestFlight expiry both give `purchasedAt + 7 days`, and the shown cancel-by is never before today.
- The skip rule for a reminder less than an hour away; `shortDate` adds the year beyond 300 days (lib/plan-view.ts:105-108).

### 4.2 The numbers in the headline, the Log line and "Is it worth it?" (`lib/paywall-v2-copy.ts`, new)

**Sources**
- `N` and `first`: `heldSpine()` if this visit has read it (lib/client-data.ts:240), else `fetchRepSpine()` (lib/client-data.ts:423). `N` is the number of rows; `first` the earliest `created_at`.
- `busy`: a narrow read of the person's own `reps` (row security as the spine's): `created_at` of rows from the last 14 local days whose `dimensions` carry `capped: true`, the marker every take past the day's scored recordings is stored with since #524 (lib/db.ts:409-417, 447). `busy` is the number of distinct local dates among them.
  - Not a count of rows per day: a take with no substance never spends a scored recording (app/api/analyze/route.ts:809), a coach that fails gives it back (:878-882), and Premium days are never metered, so "more than 3 rows" is not "past 3 scored".
- The reads are async, so the headline and Log line hold their height and land with `.arrive` (DESIGN.md rule 8).

**Fallbacks.** A failed spine read gives the opener's headline or the default, never a 0 (DESIGN.md:30). A failed `busy` read counts as unknown: the busy-0 answer, which states no figure of theirs.

**Tests:** 0, 1, 2 and 500 rows; a first date inside the last 7 days; a failed read; the opener headline winning; a day with 5 takes and no capped one gives busy 0; a day with one capped take gives 1; a failed `busy` read gives the busy-0 answer.

### 4.3 The pace date (specified, not built in v2)

If Timothy chooses D5 (b), or for Lessons later:
- `D` = distinct lesson practices done (lib/lesson-progress.ts:43-57); `E` = calendar days from the first lesson practice to today.
- Show the date only when `D >= 3` and `E >= 2`. It is today plus `ceil((45 - D) / (D / E))` days, shown only if within a year, never when `D` is 45, and a new user gets no default rate (an invented pace is an invented number).
- Total 45 comes from content/lessons.ts:57-77 and app/lessons/page.tsx:109-112. It would live in `lib/finish-date.ts`.

### 4.4 Where eligibility comes from

StoreKit only, through capgo 9.0.1:
- `Product.introEligibility`: 0 unknown, 1 ineligible, 2 eligible (definitions.d.ts:134-147, 1035-1041).
- iOS sets it from `subscription.isEligibleForIntroOffer`, and only when the product has an intro offer (Product+CapacitorPurchasesPlugin.swift:97-110).
- It is tied to the Apple Account, not the Ethos account (https://developer.apple.com/documentation/storekit/implementing-introductory-offers-in-your-app). The server cannot know before a purchase, and so it is never asked.

## 5. The trial

### 5.1 The introductory offer in App Store Connect (Claude makes the call)

```
POST https://api.appstoreconnect.apple.com/v1/subscriptionIntroductoryOffers
{ "data": { "type": "subscriptionIntroductoryOffers",
  "attributes": { "duration": "ONE_WEEK", "offerMode": "FREE_TRIAL", "numberOfPeriods": 1,
                  "startDate": "<the day 1.0.1 is submitted>" },
  "relationships": {
    "subscription": { "data": { "type": "subscriptions", "id": "<ASC resource id of com.speakethos.app.premium.monthly>" } },
    "territory":    { "data": { "type": "territories", "id": "<each territory it is sold in, one POST each: AUS, USA, ...>" } } } } }
```

**Sources**
- The request: https://developer.apple.com/documentation/appstoreconnectapi/subscriptionintroductoryoffercreaterequest (`duration`, `numberOfPeriods` and `offerMode` required; `startDate` and `endDate` optional; `subscription` required; `territory` and `subscriptionPricePoint` optional). The endpoint: https://developer.apple.com/documentation/appstoreconnectapi/post-v1-subscriptionintroductoryoffers
- `duration`: https://developer.apple.com/documentation/appstoreconnectapi/subscriptionofferduration; `offerMode`: https://developer.apple.com/documentation/appstoreconnectapi/subscriptionoffermode
- `endDate` is left out, not sent as null: the offer runs until it is deleted.

**How Claude makes it**
- The key is the Admin key already used for #761 (`ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, docs/native/ios.md:24-26). Where Claude reads it on the day is for Timothy to supply.
- None of the ids are in the repo. In order: `GET /v1/apps?filter[bundleId]=com.speakethos.app`, then `GET /v1/apps/{appId}/subscriptionGroups`, then `GET /v1/subscriptionGroups/{groupId}/subscriptions`.
- Afterwards, `GET /v1/subscriptions/{id}/introductoryOffers` confirms the offers. Claude logs their count in DECISIONS, as #761 did, with the ids in a file beside this plan.

**Territories** (changed by the review of 16 Dec, #780)
- Every territory the subscription is sold in (all 175, DECISIONS.md:1449), one POST each with its `territory`, scripted, each id logged. The app ships in Australia only (docs/native/app-review.md section 6, Pricing and availability), so customers elsewhere can't reach the offer, but App Review's own sandbox account may be on any storefront: an AUS-only offer would show that reviewer Subscribe and v1's terms under a review screenshot of the trial.
- The schema allows leaving `territory` out; what that does is untested, so we send each territory explicitly. Rolling back deletes every one of them, by the same script.

**Timing**
- Never before 1.0.0 is approved. The offer appears for eligible users as soon as it exists (ASC Help URL in D1), and StoreKit applies it at purchase. Earlier, it would start trials through a v1 sheet that never mentions one: a 3.1.2(c) gap during review.
- Created on the day 1.0.1 is submitted, before the submission, with time for the sandbox gate: "It may take up to 1 hour for changes you make to product metadata to appear in the sandbox environment" (same ASC Help URL). The order is in section 6, Release steps.

**What can't be done later**
- An offer can't be edited, only deleted and created again (same URL). One developer-forum report, unverified, says changing an offer put the group back into Prepare for Submission. So we create it once and leave it.

**Unknowns:** whether the offer itself is reviewed; whether `numberOfPeriods` must be 1; whether sandbox honours a future `startDate`; how long a deleted offer takes to leave StoreKit in production.

### 5.2 StoreKit and capgo

**What we read.** `lib/native-store.ts` maps `introductoryPrice` and `introEligibility` into `StoreProduct`. Before WP1, `products()` dropped both (lib/native-store.ts `products`).

**What counts as a trial on the shelf**
- `introductoryPrice.price === 0` **and** `introEligibility === 2`.
- `paymentMode` is recorded but never trusted. capgo maps freeTrial to 0 (Product+CapacitorPurchasesPlugin.swift:152-166), but StoreKit 1's enum lists freeTrial third (https://developer.apple.com/documentation/storekit/skproductdiscount/paymentmode-swift.enum). The price decides.

**At purchase**
- `purchaseProduct` takes no iOS offer option (definitions.d.ts:1252-1265). StoreKit applies an eligible intro offer by itself, according to capgo's docs (https://capgo.app/docs/plugins/native-purchases/ios-introductory-offer/) and WWDC18 session 704 (https://developer.apple.com/videos/play/wwdc2018/704/). Apple's pages we fetched don't state this, so the sandbox gate in section 6 is a hard gate.

**After purchase, the device can't tell.** capgo's iOS transaction carries ids, dates, `environment` and `willCancel`, and no offer type (node_modules/@capgo/native-purchases/ios/Sources/NativePurchasesPlugin/TransactionHelpers.swift:38-127); `isTrialPeriod` is declared (definitions.d.ts:551) but never filled on iOS. `buyPremium` returns `{ status: "on" }` with no transaction (lib/native-store.ts `buyPremium`). So the server says it (5.3), and the sheet's "You're in" follows the server, not the shelf.

**No new binary is needed for the trial itself.**

### 5.3 Server verification of a free-trial transaction

**What happens today.** A trial already verifies and grants Premium:
- `transactionFacts` accepts any auto-renewable transaction with our product id (lib/apple-billing.ts:290-311).
- `expires_at` becomes the trial's end (lib/apple-billing.ts:383); `premium_until` is the end plus the 3-day backstop (lib/billing.ts:126, 698).
- A trial start is a PURCHASE, so binding works (lib/apple-billing.ts:307, 581-585).

**What v2 adds**
- `transactionFacts` also reads `offerType` (1 is introductory), `offerDiscountType` (`FREE_TRIAL`), `offerPeriod` and `price` (@apple/app-store-server-library 3.1.0, JWSTransactionDecodedPayload.d.ts:127, 169, 175, 187; https://developer.apple.com/documentation/appstoreserverapi/offertype, https://developer.apple.com/documentation/appstoreserverapi/offerdiscounttype).
- `/api/billing/apple/verify` (app/api/billing/apple/verify/route.ts:82) adds `trial` to its 200 answer, from the newest verified Premium transaction in the request: `{ offer: "free_trial" | "none", expiresAt, purchasedAt, offerPeriod, environment }`. It comes from the verified JWS, so it needs no new column. v1 ignores the field.
- Migration `0043_apple_trial.sql` adds three columns to `apple_subscriptions` (today's: supabase/migrations/0042_apple.sql:66-88):
  - `trial_started_at timestamptz null`, set once and never cleared;
  - `in_trial boolean not null default false`, which follows the latest transaction;
  - `cancelled_in_trial_at timestamptz null`, set when auto-renew turns off while `in_trial` is true (for counting, section 9).
- `AppleRow` and `APPLE_ROW_COLUMNS` carry them (lib/apple-plan.ts:84-85; lib/client-data.ts:692-730).
- The `apple.verify` and `apple.notify` log lines gain `offer`: `free_trial` or `none`. Still no user id (lib/apple-billing.ts:751-758, 793-801).

**Deploy order, a hard rule.** `mergeAppleRow` builds the whole row (lib/apple-billing.ts:351-397) and upserts it; any error throws `AppleRetry` (:488-494), so a row carrying columns the database lacks fails every verify and every notification (503, the purchase left "kept"). The browser reads (lib/client-data.ts:710-730; lib/account-settings.ts:147-157) would fail too: the plan reads as unknown, and Delete account loses its warning that an App Store plan still bills. So:
1. WP2 never merges to main before 1.0.0 is approved **and** 0043 is applied in production, PostgREST's schema reloaded, and the three columns read back from `information_schema` (release step 1). check-apple-sql runs the migrations on an in-memory PGlite only: it proves the migration, never production.
2. WP2 still carries a fallback for a database without the columns, the way the spine does for 0037 (lib/client-data.ts:451-461) and the carried cue for 0034 (lib/carried-cue.ts:700-701): on 42703 or PGRST204, the write and the reads go again without the three columns, once per process or page load.
3. Tests: a write and both reads against a table without the columns still succeed, and `readAppleBilling` still warns.

**What the person sees on Plan during a trial**
- Only where `paywallV2Here(native, userAgent)` is true, or on the web: "Free trial, then renews {endShort}" while it renews, and "Free trial, ends {endShort}" once cancelled. Today they read "Renews" and "Premium until" (lib/plan-view.ts:993-996), and 1.0.0 shells keep exactly that until `all` (#631, DECISIONS.md:1189).
- While it renews, Settings, Plan also shows the cancel-by line and the reminder row (3.2; WP5).
- Help's "Premium runs to the end of the month you paid for" (content/settings-help.ts `NATIVE_CANCEL_ANSWER`) is wrong during a trial. In the app it becomes the trial line in 3.2, in every shell and under every flag, since StoreKit gives the free week whichever sheet sold it (#798), to an App Store plan or no plan; Premium from anywhere else gets its own source's answer or none (#800). That line is ours to keep: Premium runs to `expires_at` whether or not auto-renew is on, and only a revocation ends it early (lib/apple-plan.ts:99-126). A test pins `appleEntitledUntil` with `auto_renew: false` during a trial.

**Cancel and expiry**
- `AUTO_RENEW_DISABLED` sets `auto_renew = false` (lib/apple-billing.ts:313-324, 388-395); `EXPIRED/VOLUNTARY` clears Premium (lib/billing.ts:719-735). If that notification is lost, the backstop gives up to 3 extra days. We accept that.

**Unknown:** whether `APPLE_IAP_KEY_*` is set in Vercel. Without it, a new row keeps `auto_renew: true` until a notification arrives (lib/apple-billing.ts:372, 697-712). That is one reason the reminder re-checks on the device (5.4).

### 5.4 The reminder notification

**Ids and routing**
- Id **4390**, kind `ethos-trial`, URL `/settings/plan` (app/settings/plan/page.tsx exists). It sits outside the daily ids 4300 to 4327 and the test id 4399 (lib/native-reminders.ts:48-57).
- `tapGoesTo` learns the new kind (lib/native-reminders.ts:138-142).

**When it is booked**
- Only from a tap: "Remind me on {cancelBy}" on the trial's "You're in" (D4), or the same row on Settings, Plan during a verified trial. At `reminderAt` (4.1), from the verify answer's trial facts.

**Permission**
- Read `permission()` first (lib/native-reminders.ts:195-203). Granted: book. Never asked: `askPermission()` from the tap (:209-217), then book. Denied, or the plugin missing (`remindersOffered() === "no"`, :160-169): the date line instead.
- Never call `schedule` without checking first: the plugin prompts by itself (:17-20).

**Copy:** in 3.2. One date, no price and no instruction, so it is true whether the person cancelled, converted, or deleted their account, even if nothing re-checked. DPLA Attachment 1 §4 warns against transactional information in notifications (https://developer.apple.com/support/terms/apple-developer-program-license-agreement/). It uses the default interruption level, never Time Sensitive (https://developer.apple.com/design/human-interface-guidelines/managing-notifications).

**The re-check (`checkTrialReminder`)**
- Runs from `startNativeReminders` and `listenForReturns` (lib/native-reminders.ts:350-378), in every shell. Its first call is `LocalNotifications.getPending()`; unless 4390 is pending it returns with no StoreKit call, so a shell without a trial does nothing new.
- With 4390 pending, it reads the on-device entitlement (`willCancel`, `expirationDate`) and cancels 4390 when: `willCancel === true`; there is no current entitlement for the product; or the expiry has moved past the trial's end (it converted). `willCancel` null never cancels.
- In the `Sandbox` environment, where periods run in minutes, only `willCancel === true` cancels.

**What never clears it**
- `clear()` and `cancelNative` (lib/native-reminders.ts:258-260, 309-314) leave 4390 alone. `cancelNative` runs when the daily reminder is turned Off (app/settings/notifications/page.tsx:296-300, then lib/reminders.ts:533-541) and from every `emptyDevice` (lib/device-empty.ts:18-19): Delete account (app/settings/data/page.tsx:348), the guest wipe and the guest sign-in (lib/auth.ts:1098, 1205). None of these cancels the Apple plan (deleting never does: STATE.md, "The iPhone app", "deleting never cancels it"), so none removes a reminder Ethos promised.
- 4390 goes only through the re-check, or the Remove on Settings, Plan's reminder row.
- iOS holds 64 pending notifications per app; this makes 29.

**Is it allowed?** It is a service message the person asked for, with no upsell, so 4.5.4's marketing-consent rule doesn't apply (https://developer.apple.com/app-store/review/guidelines/).

**Unknown:** whether Apple sends its own email before a trial ends. The copy never says it does.

## 6. The switch and the rollout

**The flags.** Both are read once at module level in lib/app-money.ts, like `CHECKOUT_OPEN` (Paywall.tsx:113), and inlined at build time, so a change is a Vercel variable plus a deploy (lib/apple-auth.ts:72-80).
- `NEXT_PUBLIC_APP_PAYWALL_V2`: unset (the **default**) is v1 in every shell; `new-shell` is v2 only in shells whose agent reports `EthosApp/1.0.1` or later; `all` is v2 in every app shell.
- `NEXT_PUBLIC_APP_TRIAL_COPY`: unset means v2's shelf follows StoreKit; `off` means v2 shows its no-trial shelf whatever StoreKit says. It exists for rollback (below). A purchase that the server says was a free trial still gets the trial's "You're in": it is true.

**The gate, at the root.** `components/Paywall.tsx` keeps today's component whole, renamed `PaywallV1` with nothing inside it changed, in the same file, and exports a new `Paywall`:
```tsx
export function Paywall(p: PaywallProps) {
  const [v2] = useState(() => isNativeApp() && storeAvailable() && premiumOffered(true) && paywallV2Here(true, navigator.userAgent));
  return v2 ? <AppSheetV2 {...p} /> : <PaywallV1 {...p} />;
}
```
- Decided once at mount, as v1 decides `native` and `sells` (Paywall.tsx:247, 251). The web never reaches AppSheetV2.
- Because `PaywallV1` stays in components/Paywall.tsx, the source rules that read that file (lib/tap.test.ts:150-158, five `ACTION_TONAL_CLASS}`; lib/premium-mark.test.ts:184-189; lib/paywall-head.test.ts:46-109) keep reading v1 unchanged. The same rules are added for components/premium/AppSheetV2.tsx.

**How the shell says its version**
- The agent string today is the fixed "EthosApp/1.0" (capacitor.config.ts; lib/native.ts:27). 1.0.1 appends `EthosApp/1.0.1`. Every check reads `/\bEthosApp\//` (lib/native.ts:64; lib/settings-index.ts:140), so nothing else changes.
- The agent string is synchronous and needs no plugin. The alternative, `App.getInfo()` from @capacitor/app (package.json:18), is async.

**C7 (DECISIONS #631) and 2.5.19**
- #631: a feature added after approval stays hidden in the app "until a build whose review notes name it" (DECISIONS.md:1189). `new-shell` is exactly that: the only shell that can draw v2 is the one App Review is reading notes for. After 1.0.1 is approved, v2 is documented, so `all` is allowed.
- 2.3.1(a): new features "must be described with specificity in the Notes for Review ... and accessible for review"; 2.5.19 bans "hidden, dormant, or undocumented features" (https://developer.apple.com/app-store/review/guidelines/).

**Rollout**

| When | Flags and server | App Store Connect | Who sees what |
|---|---|---|---|
| Now until 1.0.0 is approved and released | v2 only on the session branch; main untouched | No offer | v1 everywhere, unchanged |
| 1.0.0 approved and released | 0043 applied, schema reloaded; v2 merged to main with both flags unset | Nothing | v1 everywhere |
| TestFlight 1.0.1 | `new-shell` | Nothing | v2's no-trial shelf in TestFlight 1.0.1 only |
| 1.0.1 submission day | `new-shell`; `APPLE_SANDBOX_OPEN=1`; `TRIAL_COPY` unset | Offers created in every territory; gate passed; review screenshot replaced | Reviewer: v2 with the trial. 1.0.0 users: v1's sheet, while the offer is live (R1), and Terms with the trial's lines in every shell (#793) |
| Gate failed (step 8) | `TRIAL_COPY=off` and `APPLE_SANDBOX_OPEN` removed in one deploy, then the offers deleted an hour later; not submitted | Offers deleted the same day | v2's no-trial shelf in TestFlight 1.0.1; v1 in 1.0.0; R1 ends |
| 1.0.1 rejected | `TRIAL_COPY=off` and `APPLE_SANDBOX_OPEN` removed in one deploy, then the offers deleted an hour later | Offers deleted the same day | v1 in 1.0.0; R1 ends |
| 1.0.1 approved | `all` and `APPLE_SANDBOX_OPEN` removed in one deploy | Nothing | v2 in every shell |

**Release steps (Claude, each on Timothy's go; WP6 prepares them; corrected by the review of 16 Dec, #782).** future.md holds the working copy, with the exact SQL and the gate counts.
1. 1.0.0 is approved **and released** (App Store Connect starts version 1.0.1 only once 1.0.0 is Ready for Distribution). Apply 0043 in production, run `notify pgrst, 'reload schema';`, and read the three columns back from `information_schema.columns` (`in_trial` boolean, not null, default false; `trial_started_at` and `cancelled_in_trial_at` timestamptz, null). check-apple-sql is local (PGlite) and proves the migration only.
2. Merge the integrated session branch to main with both flags unset, and deploy. v1's sheet stays byte-identical in every shell (the golden). No `apple.before_0043` line in the logs afterwards.
3. Replace the agent with "EthosApp/1.0.1" in capacitor.config.ts and lib/native.ts `SHELL_AGENT`, with lib/ios-plist.test.ts:233 and lib/native.test.ts; npm test; `APP_VERSION` 1.0.1 (.github/workflows/ios.yml:46); build 1.0.1. The iPad plan's agent from `APP_VERSION` waits for 1.1, after `all`.
4. Set `NEXT_PUBLIC_APP_PAYWALL_V2=new-shell` and deploy. TestFlight 1.0.1 shows v2's no-trial shelf.
5. Submission day: set `APPLE_SANDBOX_OPEN=1` in Vercel production, check `NEXT_PUBLIC_APP_TRIAL_COPY` is unset (after a rollback, unset it in this same deploy), and redeploy. A reviewer may buy on an account they made, and without it they get "Test purchases unlock Premium on test accounts only." and never reach the trial's "You're in" (docs/native/app-review.md section 2, "Test purchases", and section 6, "Binary and server"; the route's 422 `testOnly`, read by lib/native-store.ts `verifyTransactions`).
6. Create the offers, `startDate` today, in every territory the subscription is sold in (5.1). R1 starts here. From here Terms' App Store section says the trial in every shell, 1.0.0's included, because it reads the offer from StoreKit (#793); before the offers and after they are deleted, it is 1.0.0's section byte for byte, its three lines held as bars until StoreKit answers (#797).
7. Wait until TestFlight 1.0.1 on a Sandbox Apple Account shows the trial (up to an hour).
8. **Hard gate.** Eligible sandbox accounts on the Australian and the United States storefronts each see the trial shelf, buy, and get the trial's "You're in" with a customer's dates in the phone's time zone: the end 7 days after the purchase, and a cancel-by date 2 days before the end's date, or 3 for a purchase between midnight and 1 am (lib/trial.ts `cancelBy`; bought Wed 16 Dec at 10:00, it ends Wed 23 Dec and says cancel by Mon 21 Dec; #787). Settings, Plan says the same dates; the same account after Clear Purchase History gets it again (Apple's page doesn't say that clearing resets eligibility; if it doesn't, a new sandbox account); a used account gets v1's terms. The rollback build (`new-shell`, `TRIAL_COPY=off`) has been gated by check-app-money. If the gate fails: remove `APPLE_SANDBOX_OPEN` and set `TRIAL_COPY=off`, then deploy once, as step 10 does (#786); an hour after that deploy (same day), delete every offer; stop. A later try starts again at step 5: unset `TRIAL_COPY` in the same deploy as `APPLE_SANDBOX_OPEN=1`, as step 10's resubmission does, then steps 6 to 9 with new offers.
9. Replace the subscription's review screenshot with v2's trial sheet, rendered as #761's was (the C1 look script at 440x956, scale 3); fill What's New; submit with the notes in docs/native/app-review.md section 8.
10. If 1.0.1 is rejected: remove `APPLE_SANDBOX_OPEN` and set `TRIAL_COPY=off`, then deploy once; an hour after that deploy (same day), delete every offer; put back the v1 screenshot. On resubmission: unset `TRIAL_COPY` in the same deploy as step 5's `APPLE_SANDBOX_OPEN=1` (safe: with no offer StoreKit reports none, and v2 shows v1's terms), then steps 6 to 9 with new offers.
11. On approval: remove `APPLE_SANDBOX_OPEN` and set `all`, then deploy once (docs/native/app-review.md section 6, "Binary and server", the `APPLE_SANDBOX_ACCOUNTS` line). A server variable changes only with a deploy.

**Review note for 1.0.1**

> Premium sheet, redesigned in this version. If your sandbox Apple Account has not used an introductory offer for the Premium group, the sheet offers a 7-day free trial, shown with its length and the A$12.99 a month that follows; otherwise it shows the monthly terms. After purchase, an optional reminder on the day it is still safe to cancel (a local notification, asked for from a tap); during the trial, Settings, Plan shows its end date and the same reminder. Sandbox runs subscription time fast, so the dates on screen are the ones a customer would see. To see it: sign in with the demo account below, then Practice, Unlock.

Eligibility belongs to the reviewer's own sandbox Apple Account, which is not one we supply (docs/native/app-review.md section 2, "What a reviewer sees on it"), so the note promises neither state.

**The App Review screenshot.** Today it is a 1320x2868 render of the v1 sheet (docs/native/app-review.md section 6, In-app purchase, the Group "Premium" line; DECISIONS #761). The listing's eight screenshots are all of a free account (docs/native/app-review.md section 3, "Screenshots"); whether any shows the sheet is unknown, because `listing.md` isn't in this checkout. Check before submitting.

**Rollback**
- To pull the trial: set `NEXT_PUBLIC_APP_TRIAL_COPY=off` and deploy; wait an hour (sandbox's lag; production's is unknown); then `DELETE /v1/subscriptionIntroductoryOffers/{id}` for every territory's offer. Nothing forces a page to reload after a deploy (public/sw.js is network-first for pages only, and there is no build-id check), so a sheet opened from an app kept in memory can hold the old bundle past the hour; the hour is the floor, not a guarantee. Deleting first would let a sheet that read eligibility before the change say "7 days free" over a purchase that charges at once, which is "promoting a false price" (2.3.1(a), same URL). In the order above, the only gap is R1's: v1's sheet terms while StoreKit may still give a free week. Terms itself follows the offer, not the switch (#793): its trial lines stand in every shell while StoreKit still reports an offer, and v1's come back once every offer is deleted.
- To pull v2: pull the trial first, then unset `NEXT_PUBLIC_APP_PAYWALL_V2` and deploy. Never unset it while the offer is live, or v1 sells undisclosed trials again.
- Trials already started run to their end, and booked reminders stay true (one date, 5.4).

## 7. Work packages for the build workflow

**Shared for every package**
- Each package works in its own worktree off the session branch and merges only into the session branch. **No v2 package merges to main before 1.0.0 is approved**; the whole branch merges at release step 2.
- Each one finishes with `npx tsc --noEmit`, `npm test`, and `scripts/check-app-money.mjs` passing with both flags unset and the v1 sheet byte-identical to the golden (WP4).
- Builds follow DESIGN.md's gotcha: `NEXT_DIST_DIR=.next-build` while a dev server is up.

**Waves**
- Wave 0, on the untouched base, merged into the session branch before wave 1: WP4 whole (but its agent change, which waits for release step 3), and WP1's types (the new `StoreProduct`, `StoreTransaction`, `VerifyAnswer` and `PlanOutcome` fields, no logic).
- Wave 1, in parallel: WP1 (logic), WP2, WP3. Their files don't overlap, and they meet only at wave 0's types.
- Wave 2: WP5 builds against the contracts below while WP6 writes its stub and legs.
- Wave 3: WP6 integrates, runs the look loop and prepares the release steps.

### WP1. Store data and trial dates
- **Files:** lib/native-store.ts, lib/native-store.test.ts, lib/trial.ts (new), lib/trial.test.ts (new).
- **Contract**
  - `StoreProduct` gains `intro: { price: number; priceString: string; paymentMode: number; periods: number; period: { unit: "day" | "week" | "month" | "year"; count: number } } | null` and `introEligibility: 0 | 1 | 2`.
  - `StoreTransaction` gains `expirationDate?: string`, `purchaseDate?: string`, `willCancel?: boolean | null` and `environment?: string` (TransactionHelpers.swift:38-127 fills them; `toStoreTransaction` dropped them before WP1, lib/native-store.ts `toStoreTransaction`).
  - `TrialFacts = { offer: "free_trial" | "none"; expiresAt: string | null; purchasedAt: string | null; offerPeriod: string | null; environment: "Production" | "Sandbox" }`. `verifyTransactions` returns the route's `trial`; `PlanOutcome`'s `on` becomes `{ status: "on"; trial?: TrialFacts }`.
  - lib/trial.ts exports `trialOffer(p)` (non-null only when the price is 0 and eligibility is 2), `trialEnd`, `shownEnd(trial, introPeriod)`, `cancelBy(end)`, `reminderAt(cancelBy, now)`, `cancelByLabel(date)`.
- **Tests:** the rows in 4.1; each eligibility value; `paymentMode` 0 and 2 give the same answer at price 0; a null intro; a paid answer with eligibility 2 gives no trial facts; a trial answer with eligibility 0 gives them.
- **Done:** check-app-money's existing purchase, pending, kept, other and have legs pass unchanged; `buyPremium` on a paid transaction answers v1's `{ status: "on" }` plus fields v1 ignores; the golden is unchanged.

### WP2. Server trial facts
- **Files:** lib/apple-billing.ts, lib/apple-billing.test.ts, lib/apple-plan.ts, app/api/billing/apple/verify/route.ts, lib/client-data.ts (:692-730), lib/account-settings.ts (:147-157), supabase/migrations/0043_apple_trial.sql, scripts/check-apple-sql.mjs, lib/plan-view.ts (the trial plan lines only), content/settings-help.ts and app/settings/help/page.tsx (:31, the trial sentence behind `paywallV2Here`).
- **Contract:** `AppleRow` gains `in_trial`, `trial_started_at`, `cancelled_in_trial_at`. The verify answer gains `trial` (5.3). Log lines gain `offer`. The plan lines take `(view, native, userAgent)` and draw the trial wording only where `paywallV2Here` is true, or on the web.
- **Tests:** a FREE_TRIAL payload grants Premium and answers `offer: "free_trial"` with its period; it sets `trial_started_at` once; DID_RENEW clears `in_trial` and keeps `trial_started_at`; AUTO_RENEW_DISABLED during a trial sets `cancelled_in_trial_at`; EXPIRED/VOLUNTARY; plan lines for all four combinations, and v1's lines in an `EthosApp/1.0` shell; `appleEntitledUntil` with `auto_renew: false`; the missing-column fallback (5.3).
- **Gates:** shared, plus check-apple-sql.
- **Done:** merges to main only at release step 2, after 0043 is applied in production on Timothy's go (as #761 was).

### WP3. The trial reminder
- **Files:** lib/native-reminders.ts, lib/native-reminders.test.ts, scripts/check-native-reminders.mjs.
- **Contract**
  - Exports `TRIAL_ID = 4390`, `TRIAL_KIND`, `bookTrialReminder({ end, cancelBy, now }): Promise<"booked" | "denied" | "absent" | "too-late">`, `cancelTrialReminder()`, `trialReminderPending(): Promise<boolean>`.
  - Adds `checkTrialReminder()`, called from `startNativeReminders` and `listenForReturns`, which reads entitlements through native-store's `entitlements()` with wave 0's fields and does not edit native-store.ts.
  - The notification strings live in this file.
- **Tests:** permission granted, prompt and denied; plugin absent; booking less than an hour ahead skipped; `reschedule` keeps 4390; daily Off keeps 4390; `emptyDevice` keeps 4390; `cancelNative` keeps 4390; no StoreKit call without a pending 4390; the re-check cancels on `willCancel === true`, on no entitlement and on conversion; `willCancel` null keeps it; in Sandbox only `willCancel === true` cancels; `tapGoesTo` routes the kind; the body has no "cancel today" and no price.
- **Gates:** shared, plus check-native-reminders (46 of 46 then; STATE.md, "Checks", the App Store build line, has the count now) with the new legs.
- **Done:** the daily reminders behave exactly as before.

### WP4. The switches, the shell version and the golden
- **Files:** lib/app-money.ts, lib/app-money.test.ts, lib/native.ts, lib/native.test.ts, scripts/check-app-money.mjs (the golden leg and stub modes only), scripts/golden/paywall-app-v1/*.html (new), capacitor.config.ts and lib/ios-plist.test.ts:233 (the agent, merged at release step 3).
- **First commit, on the untouched base:** capture the normalised `outerHTML` of the sheet at 320x568 and 390x844 (the head inside the scroller and fixed) for every v1 state: ready, loading, have, other, noProduct, pending, kept, failed, testOnly, none, restoring and needsAccount. Where the stub has no way to reach a state, add a stub mode without changing an existing leg. Also one v1 leg with a stub that returns an intro offer, which proves v1 ignores it.
- **Contract:** `paywallV2Here(native: boolean, userAgent: string): boolean`; `trialCopyOn(): boolean`; `shellVersion(ua): string | null`.
- **Tests:** unset is off everywhere; `new-shell` is off for `EthosApp/1.0` and on for `EthosApp/1.0.1` and later; `all` is on in any shell and off on the web; `TRIAL_COPY=off` turns trial copy off; `PREMIUM_IN_APP` is still pinned (lib/app-money.test.ts:32-33).
- **Done:** the golden leg fails on any change to the v1 sheet.

### WP5. The v2 sheet and the trial on Settings, Plan
- **Files:** components/premium/AppSheetV2.tsx (new: Overlay, head, body, shelf, every state, both "You're in"), lib/paywall-v2-copy.ts (new: every string and token, the `busy` read), lib/paywall-v2-copy.test.ts, lib/paywall-v2.test.ts (source rules), components/Paywall.tsx (the root gate in section 6 only), lib/allowance-copy.ts (export `FREE_DAYS`), app/history/page.tsx (import it; the web output is unchanged), app/settings/plan/page.tsx (the trial line and reminder row, behind the switch), components/DemosArt.tsx (a `data-demos` attribute on its root), app/globals.css (the step-off rule).
- **The step-off.** While the trial's "You're in" is up, AppSheetV2 sets `data-premium-moment` on `<html>`; one rule hides every `[data-demos]` outside `[data-look="paywall-v2"]`. The openers that bring their own Demos (/boss's HeroStage, Hostile Q&A, the Log at day zero, the results glance) need no change.
- **Contract**
  - Consumes WP1's `trialOffer`, `shownEnd` and dates and `buyPremium`'s `trial`; WP3's `bookTrialReminder`, `trialReminderPending` and `permission`; WP4's `paywallV2Here` and `trialCopyOn`; WP2's plan lines.
  - Emits `data-look`: `paywall-v2` on the root; `paywall-v2-headline`, `paywall-allowance`, `paywall-benefits` (`paywall-log-line` until 18 Dec), `paywall-questions`, `paywall-q-{worth,refund,forget,cancel}`; `paywall-price`, `paywall-terms`, `paywall-subscribe`, `paywall-cancel-by`; `paywall-links`; `paywall-youre-in`, `paywall-remind`; on Settings, Plan, `plan-trial-remind`.
- **Tests** (lib/paywall-v2.test.ts): exactly one tonal tap per state, `kept` included; no `ACTION_CLASS`; no `sage-`; `card-premium` and `<PremiumMark`; no `$0` or `0.00`; no em dash, no banned words, no "confidence"; no full stop on the headline; every number from a token; trial lines only when `trial.offer === "free_trial"`.
- **Look loop**
  - Before: v1 at 320, 390 and 430, light and dark, in `docs/look/paywall-v2/before-*`.
  - After: the same sizes, every state in 3.4, the trial's "You're in" granted, prompt, denied and no plugin, one Question open, and Settings, Plan during a trial.
  - Name five differences and fix the top three. Frame strips of the loading-to-trial morph and the purchase-to-"You're in" step.
- **Done:** every state exists; nothing shifts on load; the shots have been seen.

### WP6. Gates, integration and release
- **Files:** scripts/check-app-money.mjs (v2 legs), scripts/look-paywall-v2.mjs (new), docs/native/app-review.md (1.0.1 notes, checklist), DECISIONS.md, STATE.md, .github/workflows/ios.yml (:46, `APP_VERSION` 1.0.1, at release step 3).
- **check-app-money**
  - Adds to the stub, never replaces it: `introductoryPrice: null` (scripts/app-store-stub.mjs, `getProducts`'s answer in `withStore`) stays the default for every existing leg, and each new leg picks its intro variant (trial, used, unknown, none), a verify answer (free trial or paid), and a LocalNotifications stub (granted, prompt, denied, absent).
  - Two separate gate runs, one build each (STATE.md, "Checks", the paragraph after the gate list): flags unset, and `new-shell`.
  - With `new-shell` and agent `EthosApp/1.0`: still the golden, and v1's Plan lines.
  - With agent `EthosApp/1.0.1`: the fit rule in 3.3 at all five sizes; the content of every state; the purchase legs with a free-trial answer and with a paid answer under a trial shelf (no trial lines); pending, kept (no reminder tap, one filled tap), other and have; one Demos on screen at the trial's "You're in", opened from /boss and from Hostile Q&A; `TRIAL_COPY=off` shows v1's terms.
- **Before merging:** Privacy and "What Ethos keeps" checked for any line the reminder makes false (COPY-RULES.md:130-138).
- **DECISIONS lines:** the #377 trial break; Demos (hello) at the trial's "You're in" and the step-off; the mantra moved to the body; the cancel-by rule (25 hours, absolute time); the trial reminder outliving Off and account deletion, and why; no new paid-scoring claims beyond #514; reviews and the cost table skipped; both flags and their stages; 1.0.0 shells keeping v1's Plan lines during R1; the deploy order; the new fit legs.
- **Release:** the steps in section 6, each on Timothy's go.
- **Done:** all gates pass in both runs; the integrated look loop has been viewed; `web-design-guidelines` and the anti-slop check have run (DESIGN.md, Skills).

## 8. Risks and App Review exposure

| # | Risk | Mitigation |
|---|---|---|
| R1 | Once the offer is live, 1.0.0 users on the v1 sheet get a trial the sheet doesn't mention, from offer creation until `all`, or until the offer is deleted after a rejection | It favours the customer: a free week, then exactly the price and renewal v1 states. 1.0.0 is not reviewed again. A rejection deletes the offer the same day (release step 10), so R1 cannot outlive a failed review. Never create the offer before 1.0.0 is approved. Terms are true for them (#793): a 1.0.0 shell carries the same capgo 9.0.1 as 1.0.1, which reports the product's `introductoryPrice`, so Terms' App Store section reads it and says the trial's conditional lines wherever an offer exists (held while StoreKit's read is out, #797), and Help's "How do I cancel Premium?" says a trial's last day and a paid month's end in every app shell (#798); only the sheet stays silent |
| R2 | A 3.1.2 rejection because the trial is more prominent than the billed amount. A RevenueCat thread (https://community.revenuecat.com/general-questions-7/rejected-due-to-guideline-3-1-2-business-payments-subscriptions-4775) quotes this; the button there was changed to "Continue" | The price is the largest figure and is asserted. No "$0.00". The tap uses Apple's own "Try it free". Fallback ready: the tap reads `Subscribe` and everything else stays |
| R3 | 2.5.19 or 2.3.1(a): undocumented or dormant features | Nothing merges to main before approval; the `new-shell` stage; the 1.0.1 note; `all` only after approval; the trial Plan lines behind the same switch. A per-account gate would count as dormant, so there is none |
| R4 | StoreKit doesn't apply the offer, or eligibility reads 0 on a fresh account | The sandbox gate (release step 8). Unknown (0) shows the no-trial terms. After purchase, the trial lines follow the server's verified offer type, never the shelf |
| R5 | capgo's `paymentMode` numbers differ from Apple's enum | The price decides. The mode is never trusted |
| R6 | The reminder doesn't ring: permission denied, plugin absent, phone off | The copy depends on permission and never promises. Today the iOS build fails without LocalNotificationsPlugin (.github/workflows/ios.yml:96), but D2 can still take the plugin out of 1.0 until Wed 16 Dec 18:00 (DECISIONS #629; lib/native-reminders.ts:31-33). A shell without it gets the date line, never a reminder tap |
| R7 | The server's `auto_renew` is stale if `APPLE_IAP_KEY_*` is missing | The reminder re-checks on-device `willCancel`. Timothy checks the variable (we don't read it) |
| R8 | The fit at 320x568 | The fit rule is a gate at five sizes, with the first two benefits on the first screen. Demos and reviews stay off the sell state; the mantra moves to the body; the Log line drops first |
| R9 | Up to 3 extra days of Premium after a cancelled trial if Apple's notification is lost (lib/billing.ts:126, 698) | Accepted. `profileOf` lapses it on the device after `premium_until` (lib/client-data.ts:585-594) |
| R10 | An offer can't be edited, and changing it may send the group back for review (one unverified report) | Create it once, on submission day. Roll back in the order in section 6 |
| R11 | The trial reverses #377 and #197 | Only on Timothy's word, logged as a DECISIONS line |
| R12 | Reviews added later turn out filtered or incentivized | Not in v2. When they come: real App Store reviews, verbatim, with nickname and date, and a live count per storefront |
| R13 | Sandbox and TestFlight shorten periods, so dates read from `expiresAt` there would already be past | `shownEnd` (4.1); the review note says the dates are a customer's; the re-check acts only on `willCancel` in Sandbox |
| R14 | WP2's columns reach production before 0043 and every verify fails | The deploy order in 5.3 and the missing-column fallback |

## 9. Measuring it (aggregates only)

**Ground rules**
- Counts only, by day, in Production, run as aggregate SQL on the database. Never a user row, never an id. Not from the logs: runtime logs are kept 1 day on Pro without Observability Plus (https://vercel.com/docs/observability/observability-plus), and whether this team has Plus is unknown.
- Before: v1 from release until the offer is created. Mixed (R1): from the offer until `all`, reported on its own. After: v2 from `all`.

**What we count**

| Count | Source | Before | After |
|---|---|---|---|
| New App Store plans a day | `apple_subscriptions` `created_at`, `environment = 'Production'` (0042_apple.sql:66-88) | Yes | Yes |
| Trial starts a day | `trial_started_at` is not null (WP2) | Zero | Yes |
| Paid starts with no trial | `trial_started_at` is null | Yes | Yes (ineligible accounts) |
| Trial to paid | Trial rows where `in_trial` is false and `last_transaction_id` differs from `original_transaction_id`, from day 8 of each day's cohort, leaving out rows still in billing retry or the 16-day grace period (#761) | None | Yes |
| Cancelled in the trial | `cancelled_in_trial_at` is not null (WP2) | None | Yes |
| Refunds | Rows with `revoked_at` set | Yes | Yes |
| Premium from Apple | `profiles.premium_source = 'apple'` count | Yes | Yes |

**What we don't count.** Paywall views. No view event exists. Adding one means changing the Privacy page in the same commit (COPY-RULES.md, True or gone; app/(marketing)/privacy/page.tsx, "Cookies and analytics") and likely the App Privacy label (docs/native/app-review.md section 6, App Privacy). Tester `tap` events count taps among consenting testers only (lib/tester-events.ts:6-12): a hint, not a rate.

**How much this can tell us.** The v1 window will be short; Australia only, small numbers; no view denominator. So the comparison is a direction, not a measured lift. The first trial-to-paid figures arrive 8 days after `all`.

## 10. Open questions

1. When is 1.0.0 approved, and how long does 1.0.1 sit in review? Both set the length of R1.
2. Does D2 take LocalNotifications out of the 1.0 binary? Settled at Wed 16 Dec 18:00 (DECISIONS #629); until then ios.yml:96 requires it.
3. The App Store Connect ids of the app, the group and the subscription. Read through the API on the day (5.1).
4. Does sandbox honour a future `startDate`? Does StoreKit's confirmation sheet show the trial terms? Must `numberOfPeriods` be 1? Does leaving out `territory` cover every storefront? Are intro periods shortened in sandbox and TestFlight? Does Clear Purchase History reset intro eligibility?
5. Is the intro offer reviewed, or can it send the group back into review? How long does a deleted offer take to leave StoreKit in production?
6. Does Apple email before a trial ends?
7. Is `APPLE_IAP_KEY_*` set in Vercel? Does the Vercel team have Observability Plus?
8. Should the tap be 56 tall (the reel's Fitts point) instead of 48 (DESIGN.md:29)? The fit rule decides at 320x568.
9. Reviews: once real ratings exist, at what count do they earn a place, and from which source (`GET /v1/apps/{id}/customerReviews`, https://developer.apple.com/documentation/appstoreconnectapi/get-v1-apps-_id_-customerreviews)?
10. Is a paywall-view count worth a Privacy page and App Privacy label change?
11. Does any listing screenshot show the sheet? (`listing.md` isn't in this checkout.)
12. Yearly plan (D2) in v2.1: at what price, and with or without its own trial? Apple allows one intro offer per Apple Account per group either way.

## Review notes

Every one of the 26 findings of the 15 Dec review was checked against the code and Apple's pages. All 26 changed the plan, one of them (R6 and Q2) only in part. Where the plan departs from a finding's evidence or its proposed fix, the reason is here.

- **Busy days (4.2).** Agreed that counting rows misleads, but not for the reason given: Hostile Q&A takes are banked through /api/analyze (app/hostile/page.tsx:258-276) and are metered like any take (app/api/analyze/route.ts:809-821). The real gaps are takes with no substance, coaches that fail and hand the read back, and Premium days. The fix reads the stored `capped` marker instead of inferring it from `scorable` and `ethos_index`, because a failed coach also leaves a scorable take with no number. The copy uses the house wording for the allowance ("past the free 3 scored recordings", lib/allowance-copy.ts:49) and drops "Premium scores every one", per the money finding.
- **LocalNotifications in 1.0.0 (R6, Q2).** Not closed, only narrowed. ios.yml:96 fails a build without the plugin today, but DECISIONS #629 and lib/native-reminders.ts:31-33 keep D2's cut-off open until Wed 16 Dec 18:00, when the plugin can still leave the 1.0 binary.
- **Notification body (3.2, 5.4).** Agreed on removing the instruction; the body is "Your free trial of Ethos Premium ends {endShort}." rather than the proposed "Settings, Plan shows whether it renews.", because the reminder now outlives account deletion (5.4), after which Settings, Plan has no plan to show.
- **Rollback switch (6).** Agreed; a second variable, `NEXT_PUBLIC_APP_TRIAL_COPY=off`, instead of an `all-no-trial` value, so the kill also works during `new-shell` (a rejection or a failed gate) without new combined values.
- **Access after a cancelled trial (5.3).** Agreed, on the code alone (lib/apple-plan.ts:99-126). The DPLA Schedule 2 §3.8(c) citation was not checked here, and the plan doesn't rest on it.
- **The root gate (6).** Agreed; `PaywallV1` stays in components/Paywall.tsx, so the existing source tests need no repointing. `premiumOffered(true)` joins the condition so fallback B still sells nothing.
- **"You're in" Demos line.** Not in the findings: "I'm scoring every one now." became "I'll be listening.", to keep the sheet to one scoring sentence.
