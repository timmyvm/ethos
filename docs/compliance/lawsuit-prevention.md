# Lawsuit prevention: the risk register (#561)

10 December 2026. A compliance review of Ethos against the lawsuits, class actions and regulator actions that hit comparable apps. Written by a compliance read of the code, not by a lawyer: it is not legal advice, and the items under "Only Timothy can do" include getting one to read the Terms and Privacy pages before checkout opens.

Precedents come from web research done on 10 Dec 2026, with a source for each. Items marked ⚠ rest on trade press or law-firm alerts rather than a court record, or were still unsettled; re-check them before relying on them.

## Where Ethos stands

Ethos is low risk on the categories that cost other apps the most:

- **No ad pixels, SDKs or session replay.** Vercel Speed Insights only, no cookies (`app/layout.tsx`). The Flo, BetterHelp, GoodRx and Cerebral cases all started with a pixel.
- **Camera analysis stays on the device.** MediaPipe pose landmarks in the browser (`lib/pose-client.ts`); only seven derived numbers and timestamped notes are stored. This is the line between G.T. v. Samsung (dismissed: data never left the phone) and the Apple Photos class action (certified: data synced to Apple).
- **No voiceprints.** Whisper transcribes; nothing identifies a speaker. Every voice case that survived (Otter.ai) involved speaker profiles.
- **Money cannot buy coins, spins, stars or streaks.** Coins are written only for a day with a recording (migration 0039), and the spin pays a topic, never a number. The Epic, HoYoverse and Australian loot-box rules all turn on paid chance.
- **Cancellation is one tap in the app**, renewal is stated above the pay button and again in Stripe Checkout, and there is no free trial to convert. These were Noom's, Amazon's and Adobe's failures.
- **Only transactional email**, no marketing list. The Spam Act and CAN-SPAM cases were all marketing mail without a working unsubscribe.
- **Recordings stay out of training.** OpenAI and Anthropic API terms keep API data out of model training by default.

The real exposure was smaller and closer: pages that said things the code did not do, and no age floor at all. Both are fixed below.

## Fixed in #561

| What was wrong | Why it mattered | Fix |
|---|---|---|
| No minimum age. The introduction offered "Under 18" with no floor, so a 12-year-old could make an account | COPPA (under 13, US: Epic $275M, Alexa $25M), the Children's Online Privacy Code (Australia, under 18), state teen laws, Replika €5M for no age check | A neutral age screen: "Under 16" is a row like any other, its Next ends the walk on a stop screen, the device remembers, and the sign-up form refuses too (`lib/age-gate.ts`). "Under 18" became "16 or 17". Terms and Privacy state 16 |
| Privacy named no countries. Data sits in Seoul (Supabase `ap-northeast-2`, Vercel `icn1`) and goes to the US (OpenAI, Anthropic, Stripe) | APP 1.4(f)/(g) and APP 8 require it; Bunnings lost on APP 1 (policy) and APP 5 (notice) | New "Where your data goes" section |
| Privacy said the camera keeps "five derived numbers"; the code stores seven (`lib/presence.ts` toRow) | A privacy policy that misstates collection is the FTC's Everalbum case and an APP 1 breach | Seven, named, on Privacy and Settings; About says "the numbers, never a frame" |
| Privacy omitted the profile photo (private `avatars` bucket) | Same | Added to "What we store" |
| "Delete my recordings" said it removes transcripts, but saved words and word upgrades (transcript fragments) stay | Same | Privacy and the confirm now say saved words stay |
| The Settings switch "Verbatim transcripts" did nothing, and its note promised a change | A control that misstates what it does is misleading conduct (ACL s18) | Switch removed |
| About: "Money buys cosmetics." Cosmetics cost coins; money buys Premium | ACL s18, the ACCC's most-used section | "Money never buys stars, streaks or a higher score" |
| About: "Nobody is doing daily, streak-driven, gamified practice with video" | An absolute claim about every competitor cannot be substantiated (Lumosity, Workado, DoNotPay) | Ethos's format said as its own; a test forbids "Nobody / No one / the only" |
| Terms limited liability "to re-supplying the service" | ACL s64A allows that only for services not bought for personal use. ACCC v Valve (A$3M) and v Sony (A$3.5M) were terms that misstated consumer guarantees | The consumer guarantees, in the ACCC's own terms, before any disclaimer |
| Terms: deleting the account ends the plan "with no refund" | A flat no-refund statement is the Valve pattern | "unless the Australian Consumer Law gives you one" |
| Terms let the terms change with only a date | Unfair Contract Terms (penalties since Nov 2023): one-sided variation | 30 days' notice, and the right to cancel before |
| Nothing said the characters are AI | SB 243, Utah SB 226, EU AI Act Art. 50 (from 2 Aug 2026) all turn on disclosure | Terms and Privacy: Demos, the interviewer and every character are AI or scripted, never a person |
| No floor for who may buy | A minor's contract is voidable | Terms: under 18 needs a parent or guardian's OK before Premium |
| Privacy made no breach promise | Australian Clinical Labs (A$5.8M), Medibank, Optus | "We will tell you and the Commissioner" |

## The register, ranked by likelihood times cost

| # | Risk | Precedent | Ethos today | Next action |
|---|---|---|---|---|
| 1 | Subscription traps at launch | FTC v Amazon Prime $2.5B (2025); US v Adobe $150M ⚠; Mahood v Noom $62M; FTC v Match $14M; ACCC v Microsoft 365 (pending); Australia's Unfair Trading Practices Act ⚠ (commences 1 Jul 2027); ACL maximum A$100M per contravention ⚠ | Dormant checkout. Renewal stated above Start and in Checkout; cancel in-app; no trial | The checklist below, before `NEXT_PUBLIC_CHECKOUT_OPEN=1` |
| 2 | Privacy policy drifting from the code | FTC v Everalbum (2021); Bunnings (APP 1, APP 5); OAIC v Australian Clinical Labs A$5.8M; statutory privacy tort (from 10 Jun 2025) | Fixed today; the page's code comment lists each claim's source | Any change to what is stored changes Privacy and Settings' "What Ethos keeps" in the same commit |
| 3 | Teen users, streaks and notifications | State AGs v Snap over Snapstreaks (pending); New Mexico v Meta $375M ⚠; K.G.M. v Meta ⚠; NY SAFE for Kids Act (from 25 Jan 2027); Children's Online Privacy Code ⚠ (registration due 10 Dec 2026) | 16+ now. One push a day, none in quiet hours (22 to 7), none once practised; no feed, no social | Never add streak-loss threats, overnight pushes or a feed; read the Code when it is registered |
| 4 | Recordings sent to AI vendors | Lopez v Apple (Siri) $95M; Google Assistant $68M ⚠; US v Amazon (Alexa) $25M; Otter.ai (BIPA and wiretap claims survived, 2026) ⚠; Ambriz v Google | API terms keep data out of training; audio stored privately, signed URLs, deleted with the account | Never use recordings to train or tune anything without a separate, opt-in consent; keep the vendor list on Privacy exact |
| 5 | AI characters talking with teens | Character.AI suits, settled Jan 2026 ⚠; California SB 243 ($1,000 per violation; Ethos is probably outside its "companion chatbot" definition); Garante v Replika €5M | AI-labelled feedback, disclosure in Terms and Privacy; a support line when a recording's words sound like self-harm (#562): results and Hostile Q&A lead with the free line for the phone's region, Say this instead is held back, Hostile asks nothing and gives the round back | Every AI-written line on screen is labelled since #563 (feedback, verdict, Hostile's questions). Keep the self-harm phrases narrow and the line list checked once a year |
| 6 | Efficacy and "measured" claims | FTC v Lumos Labs $2M; FTC v Workado; FTC v DoNotPay | Claims trace to numbers; percentiles say "an estimate for now"; no testimonials | No outcome promises ("cures nerves", "get the job"); never call it therapy or anxiety treatment, which would also make the data health information |
| 7 | Biometrics | Texas v Meta $1.4B; Texas v Google $1.375B ⚠; Boone v Snap $35M; G.T. v Samsung ⚠ | On-device only; no face template, no voiceprint | Never upload frames, landmarks or a speaker profile |
| 8 | A storage or access misconfiguration | Medibank and Optus (one contravention per person); Australian Clinical Labs | RLS on every table; private buckets; Supabase advisors show no exposure | Turn on leaked-password protection when the plan allows; keep running the advisors |
| 9 | Marketing email | ACMA v Commonwealth Bank A$7.5M; Kmart A$1.3M; Uber A$412.5K; US v Verkada $2.95M; Babbel (fake deadlines) ⚠ | Transactional auth mail only | Before any newsletter: opt-in consent, a one-tap unsubscribe honoured within 5 working days, no fake deadlines |
| 10 | Accessibility | Robles v Domino's; 5,114 US digital-accessibility suits in 2025 ⚠; Maguire v SOCOG | Contrast tests, a11y checks, reduced motion, alt text | Keep `scripts/check-a11y.mjs` in the look loop |
| 11 | Paid chance | FTC v HoYoverse $20M; FTC v Epic $245M; Australian classification (paid chance M, simulated gambling R18+) | Nothing chance-based can be bought | Never sell coins or spins. If that ever changes, disclose odds and stop under-18 purchases |
| 12 | Fake reviews | FTC Consumer Reviews Rule (2024); ACCC v Meriton A$3M | None shown | Real reviews only, never filtered for stars |

## Before checkout opens

1. Express consent: the renewal is said right above the pay button ("Renews monthly until you cancel in the app", `lib/plan-view.ts`) and again over Stripe's button. Keep both.
2. A confirmation email after purchase with the price, the renewal, and how to cancel (California's automatic renewal law requires it for Californian users; Stripe's receipt can carry it).
3. Cancellation stays one tap in the app and in Stripe's portal: never a call, a chat or a survey in the way.
4. The 30-day price-change email the Terms promise has a process (none is built; the ladder's own drops are disclosed).
5. GST: "GST included" is only true once Ethos is registered for GST. If it is not, the Terms and Checkout must drop the phrase and no GST may be charged.
6. The legal name and ABN of the business on the Terms and on Stripe's receipts.
7. A lawyer reads Terms and Privacy once. A free first consult through a state Law Society referral service, or a university law clinic, is enough for this size.

## Only Timothy can do

- The trading name and ABN (Terms, Stripe), and the state whose law governs (the Terms say only "Australian law").
- GST registration, or dropping "GST included" (above).
- ~~Whether to delete an account that answers "Under 16" after it already exists (a Google sign-up runs the introduction after the account is made).~~ Decided 24 Dec 2026: the answer deletes one made within the hour with nothing recorded on it (`lib/age-stop.ts`, `lib/account-delete.ts` `madeInThisSitting`), so nothing is kept about them. Any other account on that phone goes by its own age or its recordings.
- Leaked-password protection in Supabase Auth (a paid-plan feature).
- Reading the Children's Online Privacy Code once the OAIC registers it.

## Known gaps, not fixed in #561

- ~~No self-harm handling in the coach or Hostile Q&A (risk 5).~~ Done in #562 (`lib/support-line.ts`).
- ~~Hostile Q&A's questions carry no AI label; only its verdict does.~~ Done in #563 ("AI-generated question").
- The data export omits audio files, onboarding answers, coins, streaks and billing (APP 12 access is still met by email request).
- Up to 40 client-supplied presence notes are stored without shape checks (`app/api/analyze/route.ts`).
- `scripts/check-onboarding.mjs` still waits for the hour question #552 removed; every check before it passes, the age band's included.

## Standing rules (so this register stays short)

- Privacy and Settings' "What Ethos keeps" change in the same commit as the code they describe.
- A setting does what its label says, or it is not shown.
- No sentence about what no one else does; say what Ethos does.
- No ad pixel, analytics SDK or session replay, ever, on any page that records.
- No purchasable chance. No streak threats or guilt in notifications (COPY-RULES.md already bans them).
- Camera frames, landmarks and speaker profiles never leave the device.

## Precedent sources

Voice: Lopez v Apple, lowey.com/news/the-courts-granted-final-approval-for-apple-siri-litigation-for-95-million · Google Assistant ⚠, techcrunch.com/2026/01/26/google-pays-68-million-to-settle-claims-its-voice-assistant-spied-on-users · US v Amazon (Alexa), justice.gov/opa/pr/amazon-agrees-injunctive-relief-and-25-million-civil-penalty-alleged-violations-childrens · Otter.ai ⚠, idtechwire.com/otter-ai-must-face-voiceprint-claims-under-illinois-biometric-law · Ambriz v Google, zwillgen.com/privacy/federal-judge-allows-google-customer-service-ai-class-action-to-proceed

Biometrics: Texas v Meta, texasattorneygeneral.gov/news/releases/attorney-general-ken-paxton-secures-14-billion-settlement-meta-over-its-unauthorized-capture · Texas v Google ⚠, texasattorneygeneral.gov/news/releases/attorney-general-ken-paxton-secures-historic-1375-billion-settlement-google-related-texans-data · Boone v Snap, techcrunch.com/2022/08/24/snap-35-million-settlement-in-illinois-bipa · G.T. v Samsung ⚠, mayerbrown.com/en/insights/publications/2026/08/seventh-circuit-holds-that-bipa-does-not-reach-biometric-data-that-remains-on-a-users-device · Bunnings, oaic.gov.au/news/media-centre/oaic-statement-on-administrative-review-tribunals-bunnings-decision

Subscriptions: Noom, winston.com/en/class-action-insider/noom-settlement-showcases-potential-pitfalls-on-auto-renewals.html · Amazon Prime, pbs.org/newshour/economy/amazon-to-pay-2-5-billion-to-settle-ftc-allegations-it-duped-customers-into-enrolling-in-prime · Adobe ⚠, justice.gov/opa/pr/adobe-agrees-150-million-settlement-and-injunction-resolve-alleged-violations-restore-online · Match, news.bloomberglaw.com/litigation/match-group-to-pay-14-million-to-resolve-ftc-deception-charges · Valve, accc.gov.au/media-release/high-court-dismisses-valves-special-leave-to-appeal-application · Sony, accc.gov.au/media-release/sony-to-pay-35-million-penalty-for-misrepresenting-playstation-gamers-rights · Microsoft 365, accc.gov.au/media-release/microsoft-in-court-for-allegedly-misleading-millions-of-australians-over-microsoft-365-subscriptions · California AB 2863, btlaw.com/en/insights/alerts/2025/california-expands-automatic-renewal-law-new-requirements-now-in-effect · Unfair Trading Practices ⚠, mccullough.com.au/2026/07/03/unfair-trading-practices-laws-australia-2027

Claims and health: Lumosity, ftc.gov/news-events/news/press-releases/2016/01/lumosity-pay-2-million-settle-ftc-deceptive-advertising-charges-its-brain-training-program · BetterHelp, ftc.gov/news-events/news/press-releases/2023/03/ftc-ban-betterhelp-revealing-consumers-data-including-sensitive-mental-health-information-facebook · Flo, labaton.com/cases/frasco-v-flo-health-inc · Workado, crowell.com/en/insights/client-alerts/ftc-cracks-down-on-ai-models-ai-detection-claims

Minors and AI: Epic, npr.org/2022/12/19/1144119348/fortnite-epic-games-ftc-child-privacy-dark-patterns-deceptive-design · Snap AG suits ⚠, news.bgov.com/litigation/pennsylvania-sues-snapchat-over-childrens-compulsive-app-usage · Character.AI ⚠, jurist.org/news/2026/01/google-and-character-ai-agree-to-settle-lawsuit-linked-to-teen-suicide · SB 243, fpf.org/blog/understanding-the-new-wave-of-chatbot-legislation-california-sb-243-and-beyond · Replika, edpb.europa.eu/news/ai-the-italian-supervisory-authority-fines-company-behind-chatbot-replika_en · HoYoverse, ftc.gov/business-guidance/blog/2025/01/level-tips-businesses-ftcs-settlement-genshin-impact-developer-hoyoverse · Children's Code ⚠, oaic.gov.au/privacy/privacy-registers/privacy-codes/childrens-online-privacy-code

Breaches and email: Australian Clinical Labs, oaic.gov.au/news/media-centre/australian-clinical-labs-ordered-to-pay-penalties-in-relation-to-medlab-pathology-data-breach-in-first-for-privacy-act · Everalbum, ftc.gov/news-events/press-releases/2021/05/ftc-finalizes-settlement-photo-app-developer-related-misuse · Commonwealth Bank, acma.gov.au/articles/2024-10/commonwealth-bank-pays-75m-more-spam-breaches · Kmart, acma.gov.au/articles/2023-11/kmart-pays-13m-penalty-spam-breaches · Verkada, justice.gov/opa/pr/295m-penalty-and-permanent-injunction-resolves-lawsuit-against-verkada-inc-alleged-unlawful
