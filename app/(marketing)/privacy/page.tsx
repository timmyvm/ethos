import { Suspense } from "react";
import type { Metadata } from "next";
import { MarketingHeader, MarketingLink } from "@/components/MarketingBack";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { webAnalyticsOn } from "@/lib/web-analytics";
import { OG_BASE } from "@/lib/og";

export const metadata: Metadata = {
  title: "Privacy · Ethos",
  description:
    "What Ethos records, where it goes, and what never leaves your device.",
  openGraph: { ...OG_BASE,
    title: "Privacy · Ethos",
    description:
      "What Ethos records, where it goes, and what never leaves your device.",
  },
};

/** A heading on the page, and the paragraph under it (marketing-3, -15). */
const HEAD = "section-head mt-8";
const READ = "mt-3 text-read text-stone-800";

/** An inline link: underlined at 40% of its colour, full on hover, so it
    reads as a link in both themes (marketing-17). */
const INLINE_LINK =
  "font-semibold text-terracotta-700 underline decoration-[color-mix(in_srgb,currentColor_40%,transparent)] underline-offset-2 hover:decoration-current";

/** A footer link: a 44px target in the caption's voice (marketing-9). */
const FOOT_LINK =
  "press inline-flex min-h-11 items-center px-3 font-semibold text-stone-500 hover:text-ink";

/** A list item's lead, the way About's daily loop names each step. */
function Lead({ children }: { children: React.ReactNode }) {
  return <span className="font-semibold text-ink">{children}</span>;
}

/*
 * Every claim on this page is checked against the code that makes it
 * true, and the code references are kept here so the next edit checks
 * them again:
 *  - audio upload + third parties: lib/transcribe.ts (OpenAI),
 *    lib/coach.ts + lib/accuracy.ts (Anthropic)
 *  - camera stays on-device: lib/pose-client.ts + app/rep/page.tsx
 *    (seven numbers, lib/presence.ts toRow, and timestamped notes,
 *    never frames)
 *  - the profile photo: the private avatars bucket (0033), app/api/avatar
 *  - where it goes: vercel.json (icn1), the Supabase project in
 *    ap-northeast-2, OpenAI/Anthropic/Stripe in the United States
 *  - deleting recordings keeps lexicon and saved_words
 *    (app/api/recordings/route.ts step 3)
 *  - what's stored: lib/db.ts saveRep + supabase/migrations/*
 *  - an upload goes as it is: app/upload/page.tsx (audio or video
 *    files) to app/api/analyze, stored by lib/db.ts saveRep under
 *    "rep" and its extension (lib/audio-name.ts), never its own name
 *  - no advertising trackers or third-party cookies; Vercel Speed
 *    Insights (app/layout.tsx, @vercel/speed-insights) times page loads
 *    without cookies
 *  - Vercel Web Analytics (lib/web-analytics.ts, components/WebAttribution.tsx):
 *    loaded only when NEXT_PUBLIC_WEB_ANALYTICS=1 was set for the build,
 *    only in a browser, never in the shell; every page address cut to its
 *    path and utm_ tags before it is sent. Its sentences below are drawn
 *    only when that switch is on (`counted`)
 *  - where a web visit came from (lib/first-touch.ts): the four utm_ tags
 *    and the in-app browser's name (lib/in-app.ts), noted once in
 *    localStorage `ethos.first-touch`, kept as user_metadata.first_touch
 *    by createAccount's signUp (lib/auth.ts) and, for a new Google
 *    account, by app/auth/callback updateUser; never in the shell
 *  - the walk in the confirmation link (lib/walk-carry.ts): a web
 *    sign-up's emailRedirectTo carries the seven answers and the pact as
 *    `walk=`, written to the browser that opens it, then taken off the
 *    address
 *  - the introduction's answers: supabase/migrations/0009_onboarding.sql
 *    and 0010 (age band, goal, up to three pains, level, context, the
 *    reminder hour, the plan built from them), moved from the device to
 *    the account by lib/answers-sync.ts; the name is
 *    profiles.display_name
 *  - an account before the first recording: lib/account-gate.ts (#410,
 *    4 November 2026). A guest session (Supabase anonymous) is still
 *    made by lib/supabase-browser.ts ensureSession for a tester who
 *    enters a code first (lib/tester-client.ts), and older guests keep
 *    theirs; lib/auth.ts attaches either to the account, same user id
 *  - Google: lib/auth.ts signInWithGoogle asks Supabase's Google
 *    provider for nothing beyond its defaults (email and profile), and
 *    no screen reads the profile (the user_metadata the app touches is
 *    its own: `password_set`, written by Settings when a Google account
 *    sets a password, lib/account-settings.ts, #479; and `ai_consent`)
 *  - the yes to the AI services (App Review 5.1.2(i)): lib/ai-consent.ts
 *    (`ai_consent: { v, at }` in user_metadata, AI_CONSENT_VERSION; this
 *    device's own yes in localStorage only for a send with no session),
 *    lib/ai-consent-server.ts (/api/analyze, /api/hostile, /api/say and
 *    /api/words answer 428 without it, before Whisper or Claude),
 *    components/AiConsentGate.tsx (asked after Stop, or on entry to
 *    Hostile Q&A, Say it better's test and Upload; Not now keeps the take
 *    in lib/rep-outbox.ts), withdrawn in Settings, Privacy and data
 *    (withdrawAiConsent, plan P2b)
 *  - "the same or equal protection" (App Review 5.1.1(i)): the API terms
 *    of each processor, as the Where your data goes paragraph says
 *  - Settings' "What Ethos keeps" (app/settings/data/stored,
 *    content/settings-help.ts STORED) repeats "What we store" as rows:
 *    change one and the other together
 *  - reminders: supabase/migrations/0008_push_subscriptions.sql and
 *    0019 (the browser's push address and keys, the hour, the zone,
 *    quiet hours, the last day sent), written by app/api/push/route.ts;
 *    app/api/push/cron/route.ts sends through web-push, which encrypts
 *    the message to the browser's own keys
 *  - on the device only: lib/prefs.ts (theme, sound, haptics, text
 *    size and the rest), the sign-in session, lib/rep-outbox.ts; the
 *    app's reminders (lib/native-reminders.ts), the free trial's (id
 *    4390, paywall v2) among them: its day and the trial's end, booked
 *    only from a tap, and left by Off and by account deletion
 *    (emptyDevice), since the subscription is Apple's to stop
 *  - payments: lib/billing.ts (Stripe Checkout holds the card; the
 *    customer is made with the email and metadata.user_id only), the
 *    billing row in supabase/migrations/0012_price_ladder.sql (ids,
 *    status, ladder_month, price_cents, next_price_cents,
 *    current_period_end, cancel_at_period_end), and
 *    app/api/account/route.ts (every Stripe plan cancelled and the Stripe
 *    customer, with its email and saved card, deleted before anything
 *    else is; Stripe keeps its own records of the payments)
 *  - payments in the iPhone app (plan C1, S): lib/native-store.ts buys
 *    through StoreKit with the account id as the transaction's
 *    appAccountToken (and lib/apple-billing.ts may set it again through
 *    Apple's Set App Account Token); Apple holds the payment; the server
 *    keeps apple_subscriptions (supabase/migrations/0042_apple.sql: the
 *    original and last transaction ids, the product, Sandbox or
 *    Production, the status, the period's end, the grace period's end,
 *    auto-renew, billing retry, a refund's date; 0043_apple_trial.sql, paywall
 *    v2: whether the latest transaction is a free trial, when a trial
 *    started, when auto-renew went off during one) and profiles'
 *    premium_source 'apple'; deleting the account never cancels an App
 *    Store plan (plan C10), it keeps billing until cancelled with Apple
 *  - Sign in with Apple (plan C2, S): lib/apple-auth.ts saves the name
 *    Apple gives on the first sign-in as the account's name; Apple gives
 *    an email or a private relay address; lib/apple-siwa.ts keeps the
 *    refresh token in apple_tokens (0042) only to revoke it when the
 *    account is deleted (Apple's rule), and only once the key is set
 */
export default function Privacy() {
  /* Vercel Web Analytics is named only on a build that loads it. */
  const counted = webAnalyticsOn();
  return (
    <main className="px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-7">
      {/* Static for a stranger (back to the landing page); back to
          Settings for somebody who came from there (marketing-3). */}
      <Suspense
        fallback={
          <ScreenHeader title="Privacy" back={{ href: "/about", label: "Ethos" }} />
        }
      >
        <MarketingHeader title="Privacy" />
      </Suspense>
      <p className="mt-2 text-caption text-stone-400">Last updated 17 December 2026</p>

      <p className="mt-5 text-read text-stone-800">
        You record yourself, the recording gets measured, you get feedback.
        Here is what happens to your recordings.
      </p>

      <div className="card elev-2 mt-7 p-5">
        <h2 className="font-display text-lead font-bold">Your camera never uploads</h2>
        <p className="mt-3 text-read text-stone-800">
          Body-language analysis runs entirely on your device, using MediaPipe.
          Video frames never leave it, are never
          uploaded and are never stored by us. What we keep is seven numbers worked out
          from them (gesture rate, posture drift, head steadiness, eye line,
          head lift, neck gap and the Presence score) and short timestamped
          notes like &ldquo;0:42 · hands still for 9s&rdquo;. None of it
          can identify your face or body.
          The optional local replay clip lives only on the device it was
          made on.
        </p>
      </div>

      <h2 className={HEAD}>Audio, and where it goes</h2>
      <p className={READ}>
        When you finish a recording, the audio uploads to our server to be
        scored. Two third-party AI services process it on our behalf: OpenAI
        (Whisper) turns the audio into a transcript with word timings, and
        Anthropic (Claude) turns the transcript and your numbers into written
        feedback. Both run under API terms that keep your audio and
        transcripts out of model training; each may keep what it receives
        for a short time to check for abuse, then deletes it. All feedback in
        Ethos is AI-generated, and Demos, the interviewer and every other
        character in the app are AI or scripted, never a person. A file you
        upload goes the same way, as it is, video included.
      </p>
      <p className={READ}>
        Ethos asks before anything goes to either service: a screen names
        both and what each does, and nothing is sent to them until you tap
        Agree. Not now after a recording keeps it on your device, unscored. Your yes is kept with your
        account, with the date and the version of that screen, or on your
        device if you are not signed in. If either service changes, Ethos
        asks again. You can withdraw it in Settings, under Privacy and data:
        Ethos then sends nothing more to either service until you agree
        again, and keeps the recordings and scores you already have.
      </p>

      <h2 className={HEAD}>What we store</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-read text-stone-800 marker:text-stone-300">
        <li>
          <Lead>Your recordings.</Lead> The audio files, transcripts
          (including the raw transcription output), and the AI feedback
          written about them.
        </li>
        <li>
          <Lead>Your numbers.</Lead> Pace, fillers, pauses, scores, stars,
          and the on-device presence numbers described above.
        </li>
        <li>
          <Lead>Your progress.</Lead> Streaks, freezes, XP, coins, and the
          word upgrades pulled from your own transcripts.
        </li>
        <li>
          <Lead>Your answers.</Lead> What you tell the introduction: your
          age range, your goal, up to three things you notice in your own
          speaking, how much you have practised, where you speak most, and
          the plan built from them.
        </li>
        <li>
          <Lead>Your account.</Lead> Your email address, the name you gave
          if you gave one, your profile photo if you add one (kept private,
          shown only to you), and your plan, detailed under Payments. If you
          sign in with Google, Google also passes on the name and profile
          picture address on your Google account. Ethos uses neither. If you
          sign in with Apple, Apple passes on your name the first time, which
          becomes your name in Ethos, and an email address, which can be a
          private relay address that forwards to yours. Ethos keeps a token
          from Apple so that deleting your account also signs Ethos out of
          your Apple Account.
        </li>
        {/* lib/first-touch.ts noteFirstTouch keeps the first page load
            that has a tag or an app's browser, which is not always the
            first visit (site review final F3). */}
        <li>
          <Lead>Where you came from.</Lead> On the web only: the campaign
          tag on the link that brought you (the utm part of the address),
          and the app whose browser opened it, such as Instagram or TikTok.
          Your device notes them the first time it sees either, and an
          account made there keeps them, so we can count which posts bring
          people to Ethos. The iPhone app notes neither.
        </li>
        <li>
          <Lead>Reminders.</Lead> On the web, if you turn them on: the
          address we send them to, the hour you chose, and your time zone.
          A reminder set in the iPhone app stays on the phone, and so does
          the reminder the app sets when you start a free trial with
          notifications on: the day it rings and the day the trial ends.
        </li>
        <li>
          <Lead>Abuse protection.</Lead> Request timestamps keyed to your
          account, or to your IP address when there is no account.
        </li>
      </ul>
      <p className={READ}>
        Some things stay on your device only: preferences like theme, sound
        and text size, your sign-in session, and any recording waiting to
        upload.
      </p>

      <h2 className={HEAD}>Payments</h2>
      <p className={READ}>
        Premium bought in the iPhone app is paid to Apple. Premium bought on
        the web is paid through Stripe.
      </p>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-read text-stone-800 marker:text-stone-300">
        <li>
          <Lead>What Apple holds.</Lead> Your Apple Account and how it pays.
          Apple takes each payment for Premium bought in the app.
        </li>
        <li>
          <Lead>What Apple gets from us.</Lead> Your account id, attached to
          the purchase so the plan reaches your account.
        </li>
        <li>
          <Lead>What Stripe holds.</Lead> Your card. Stripe takes each payment
          for Premium on the web, and Ethos never sees the card number.
        </li>
        <li>
          <Lead>What Stripe gets from us.</Lead> Your email address and
          account id, so the plan and its receipts reach you.
        </li>
        <li>
          <Lead>What we keep.</Lead> For an App Store plan: Apple&apos;s ids
          for it, its status, when it renews or ends, whether it renews,
          whether it was a test purchase, and, for a plan that began with a
          free trial, when the trial started and when the plan was cancelled
          during it. For a Stripe plan: Stripe&apos;s ids
          for you and your plan, the plan&apos;s status, the months paid in a
          row, this month&apos;s and next month&apos;s price, the renewal
          date, and whether the plan is set to end.
        </li>
      </ul>

      <h2 className={HEAD}>Cookies and analytics</h2>
      <p className={READ}>
        Ethos runs no advertising trackers and sets no third-party cookies.
        Vercel Speed Insights measures how fast each page loads, without
        cookies.
        {counted &&
          " On the web, Vercel Web Analytics counts visits to each page, with the site and campaign tag that sent you, your country, browser, operating system and device type, also without cookies."}{" "}
        Your sign-in session is kept in your device&apos;s own
        storage by Supabase, our database and login provider. Testers also
        send their usage, device and error details to our own server, as
        the Testers section says.
      </p>

      <h2 className={HEAD}>Who touches the data</h2>
      <p className={READ}>
        Five processors, each doing one job: Supabase (accounts, database and
        audio storage), OpenAI (transcription), Anthropic (feedback), Stripe
        (payments), and Vercel (hosting, with standard server logs and page
        load timings{counted ? ", and visit counts on the web" : ""}). Three more take part only if you use them. Apple, in
        the iPhone app, takes payment for Premium and, if you sign in with
        Apple, confirms who you are. Google, when
        you sign in with it, confirms who you are and learns that you use
        Ethos. On the web, your browser maker&apos;s push service (Apple,
        Google or Mozilla) delivers a reminder, encrypted so that only your
        browser can read it; in the iPhone app, a reminder is set on the
        phone itself and nothing about it is sent. We never sell your data
        and never share it beyond these services.
      </p>

      {/* APP 1.4(f) and (g), APP 8: say whether data goes overseas and
          where. vercel.json regions ["icn1"] (Seoul); the Supabase
          project's region is ap-northeast-2 (Seoul); OpenAI, Anthropic
          and Stripe are United States companies (#561). */}
      <h2 className={HEAD}>Where your data goes</h2>
      <p className={READ}>
        Ethos is run from Australia, but its servers are not here. Your
        account, recordings and numbers are stored in South Korea (Supabase,
        Seoul), and the app&apos;s server runs there too (Vercel, Seoul). The
        audio and transcripts are processed in the United States by OpenAI
        and Anthropic. Stripe handles payments on the web, and Apple handles
        payments and Sign in with Apple in the app, both from the United
        States.
        Pages may be served from the Vercel location nearest you. We choose
        these services for how they protect data. Each is bound by its terms
        to use your data only to do its job for Ethos, and to give it the
        same or equal protection as this policy does.
      </p>

      {/* #452. Until 4 November a person could practise first and sign
          up later (#15, #134); #410 put the account before the first
          recording, and this section still promised the old order. */}
      <h2 className={HEAD}>Before you have an account</h2>
      <p className={READ}>
        The introduction asks its questions before you have an account.
        Your answers stay on your device until you make one, then they are
        saved to it. On the web, the email that confirms a new account
        carries them in its link, so they reach the account in whichever
        browser opens it. Ethos asks for the account before your first
        recording.
      </p>
      <p className={READ}>
        A few people have a guest session in their browser from before
        their account: a tester who entered a code first, or anyone who used
        Ethos before 4 November 2026. What they answered and recorded is
        kept under it, and making the account attaches it to them. If the
        browser&apos;s data is cleared first, they can no longer sign in to
        it, and it carries no email address.
      </p>

      {/* Tester mode: migrations 0020 to 0022 (testers, tester_feedback,
          tester_events, the tester_admin report only the service role
          reads), app/api/tester and app/api/tester/collect,
          lib/tester-collect.ts, content/tester.ts CONSENT (version 3),
          docs/testers.md. Says what the consent says. */}
      <section id="testers">
        <h2 className={HEAD}>Testers</h2>
        <p className={READ}>
          If you joined with a tester code and agreed to the list on the
          consent screen, Ethos keeps all of this while you test. Testing
          keeps going after 15 November until you tap Stop testing in
          Settings, Testing Ethos:
        </p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-read text-stone-800 marker:text-stone-300">
          <li>
            <Lead>Your recordings.</Lead> Every audio recording, every file
            you upload (video included), and the camera&apos;s numbers when
            it&apos;s on. The live camera&apos;s video stays on your phone.
          </li>
          <li>
            <Lead>Transcripts.</Lead> Everything you say, word for word, with
            timestamps.
          </li>
          <li>
            <Lead>Your scores.</Lead> Every score, star, streak and number
            Ethos gives you.
          </li>
          <li>
            <Lead>Your answers.</Lead> Everything you answer in the
            introduction (your name, age, goal and the hour you picked), your
            email if you make an account, and every answer and note after a
            recording.
          </li>
          <li>
            <Lead>How you use it.</Lead> Which screens you open, what you tap,
            when, and for how long. A tap is kept by the button&apos;s name,
            never by anything you type.
          </li>
          <li>
            <Lead>Your device.</Lead> Phone model, operating system, browser,
            screen size, language, time zone, and whether Ethos is on your
            home screen.
          </li>
          <li>
            <Lead>Your connection.</Lead> IP address and basic network info.
          </li>
          <li>
            <Lead>Problems.</Lead> Errors and crashes, and what was on screen
            when they happened.
          </li>
        </ul>
        <p className={READ}>
          It&apos;s for making the scores accurate and fixing what breaks.
          Timothy, who makes Ethos, is the only person who reads it. Nothing is
          sold, and it goes only to the services that run the app, the
          processors above (Supabase, OpenAI, Anthropic and Vercel). It&apos;s
          kept up to 12 months after the test ends, then deleted; if you keep
          using Ethos, your recordings and scores stay in your account, as
          everyone&apos;s do. Ask him and
          it&apos;s all deleted within 7 days; deleting your account in
          Settings deletes it too. If you&apos;re under 18, a parent or
          guardian says yes first.
        </p>
      </section>

      {/* #561: the floor is 16 (the introduction's age question stops an
          under-16 before an account exists, lib/onboarding.ts). */}
      <h2 className={HEAD}>Age</h2>
      <p className={READ}>
        Ethos is for people 16 and over, and nobody under 16 can make an
        account. If we learn an account belongs to someone under 16, we
        delete it and everything in it. If you think that has happened,
        write to us and we will.
      </p>

      <h2 className={HEAD}>Keeping it, deleting it</h2>
      <p className={READ}>
        We keep your data until you delete it. Settings, under Privacy and
        data, deletes every recording with its audio, transcript and scores
        and keeps the account, or deletes the account. Deleting your
        recordings keeps your progress, including the words you saved and
        the upgrades pulled from them, until you delete those or the
        account.
        Deleting the account ends a Stripe plan at once, then removes
        everything: recordings, transcripts, scores, progress, plan details,
        and the account itself. Your email and saved card are deleted at
        Stripe too. Stripe keeps its records of the payments already made,
        which the law requires it to hold. An App Store plan is Apple&apos;s
        to stop: deleting the account removes Premium, and the subscription
        keeps billing until you cancel it in your Apple Account&apos;s
        subscriptions. For the same reason, a free trial&apos;s reminder
        stays on the phone. You can also write to{" "}
        <a href="mailto:hello@speakethos.com" className={INLINE_LINK}>
          hello@speakethos.com
        </a>{" "}
        for deletion, access or correction.
      </p>

      <h2 className={HEAD}>Where we operate</h2>
      <p className={READ}>
        Ethos is operated from Australia and handles personal information
        under the Australian Privacy Principles. If you think we&apos;ve
        handled yours badly, tell us first; if we don&apos;t sort it out, you
        can complain to the Office of the Australian Information Commissioner.
        If your data is ever caught in a breach likely to cause you serious
        harm, we will tell you and the Commissioner as soon as we know.
      </p>

      <footer className="mt-12 border-t border-hairline pt-6 text-center text-caption text-stone-400">
        <div className="flex flex-wrap justify-center">
          <MarketingLink href="/terms" className={FOOT_LINK}>
            Terms
          </MarketingLink>
          <a href="mailto:hello@speakethos.com" className={FOOT_LINK}>
            hello@speakethos.com
          </a>
        </div>
      </footer>
    </main>
  );
}
