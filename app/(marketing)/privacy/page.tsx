import type { Metadata } from "next";
import { OG_BASE } from "@/lib/og";
import { webAnalyticsOn } from "@/lib/web-analytics";
import { Lead, Legal, Mail, P, Part, Points } from "../legal";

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
 *  - everything kept, on the phone and on the account, and which way out
 *    takes it: lib/what-is-kept.ts, whose test holds this page to it
 *  - deleting recordings keeps lexicon, and saved_words without their
 *    sentences (app/api/recordings/route.ts step 3, lib/clear-account.ts);
 *    deleting one takes its lexicon row too
 *  - taking a phrase off Say it better's list deletes it: a saved word at
 *    once (lib/saved-words.ts), a coach's pair once the offer to undo has
 *    gone (app/api/say/off)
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
 *    reminder hour, the plan built from them, the minutes a day inside it
 *    as portfolio.daily), moved from the device to
 *    the account by lib/answers-sync.ts; the name is
 *    profiles.display_name
 *  - the first recording before the account: lib/account-gate.ts
 *    (docs/duo/plan.md, decision 6; from 4 November to December 2026 the
 *    account came first, #410). The walk finished and an age of 16 or over
 *    let the recorder open; once something is scored the next recording
 *    needs an account, and "Later" (once) opens only what looks
 *  - where it is kept: the send makes a guest session (Supabase anonymous,
 *    lib/supabase-browser.ts ensureSession), and lib/db.ts saveRep stores it
 *    under that user id as it stores anybody's. A web reminder
 *    (lib/reminders.ts) and a tester code (lib/tester-client.ts) make one
 *    too, and lib/answers-sync.ts sends the answers up to whichever comes
 *    first
 *  - making the account: lib/auth.ts attaches the email, Apple or Google to
 *    the same user id. Signing in to an account that exists moves everything
 *    the guest had to it and deletes the guest's login (lib/bring.ts,
 *    app/api/bring, lib/bring-guest.ts). Where the account came in a link's
 *    address they are asked first (lib/left-guest.ts,
 *    components/auth/FromBefore.tsx)
 *  - deleting without an account: app/api/recordings, app/api/recordings/[id]
 *    and app/api/account answer any session, a guest's included. Nothing
 *    sweeps a guest's recordings: lib/guest-accounts.ts sweeps the guest
 *    login's accounts and no others
 *  - how loud each part was: lib/envelope.ts voiceOf, 48 numbers from 0 to
 *    100 in reps.voice (supabase/migrations/0044_voice.sql), and in the
 *    export (lib/client-data.ts fetchAllReps)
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
    <Legal
      title="Privacy"
      updated="23 December 2026"
      back={{ href: "/about", label: "Ethos" }}
      intro="You record yourself, the recording gets measured, you get feedback. Here is what happens to your recordings."
      other={{ href: "/terms", label: "Terms" }}
    >
      <Part id="camera" name="Your camera never uploads">
        <P>
          Body-language analysis runs entirely on your device, using MediaPipe.
          Video frames never leave it, are never
          uploaded and are never stored by us. What we keep is seven numbers worked out
          from them (how often your hands move, how your
          posture drifts, how steady your head is, where you look, how your head
          lifts, the gap at your neck and the score they make) and short timestamped
          notes like “0:42 · hands still for 9s”. None of it
          can identify your face or body.
          The optional local replay clip lives only on the device it was
          made on.
        </P>
      </Part>

      <Part id="audio" name="Audio, and where it goes">
        <P>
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
        </P>
        <P>
          Ethos asks before anything goes to either service: a screen names
          both and what each does, and nothing is sent to them until you press
          Agree. Not now after a recording keeps it on your device, unscored. Your yes is kept with your
          account, or with the guest session you have before one, with the date
          and the version of that screen. If you have neither, it is kept on
          your device. If either service changes, Ethos
          asks again. You can withdraw it in Settings, under Privacy and data:
          Ethos then sends nothing more to either service until you agree
          again, and keeps the recordings and scores you already have.
        </P>
      </Part>

      <Part id="store" name="What we store">
        <Points>
          <li>
            <Lead>Your recordings.</Lead> The audio files, transcripts
            (including the raw transcription output), and the AI feedback
            written about them.
          </li>
          <li>
            <Lead>Your numbers.</Lead> Ums, likes and other fillers, pauses, pace, scores, stars,
            how loud each part of a recording was (48 numbers from 0 to 100),
            and the camera’s seven numbers described above.
          </li>
          <li>
            <Lead>Your progress.</Lead> Days in a row, days off, coins,
            points for each recording, the
            better phrases found for what you said, the words you
            saved with the sentence each was said in, and the one sentence
            your next recording warms up on.
          </li>
          <li>
            <Lead>Your answers.</Lead> What you tell the introduction: your
            age range, your goal, up to three things you notice in your own
            speaking, how much you have practised, where you speak most, how
            long you want to talk each day, and the plan built from them.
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
            account, or to your IP address when there is no account, and when
            you last had one of the free plan’s rounds, so a round still
            counts once its recording is deleted. Both are kept for two days.
          </li>
        </Points>
        <P>
          Some things stay on your device only: preferences like theme, sound
          and text size, your sign-in session, any recording waiting to
          upload, and one you left part way, until midnight or until you
          record another.
        </P>
        <P>
          Your device also keeps a copy of your numbers, your name and your
          plan, with the sentence your next recording warms up on and the
          words you looked up, so Ethos opens at once and without a signal.
          Signing out clears that copy. Your answers to the introduction stay
          for when you sign in again, and a recording that had not reached us
          waits there for you and nobody else.
        </P>
      </Part>

      <Part id="payments" name="Payments">
        <P>
          Premium bought in the iPhone app is paid to Apple. Premium bought on
          the web is paid through Stripe.
        </P>
        <Points>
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
            <Lead>What we keep.</Lead> For an App Store plan: Apple’s ids
            for it, its status, when it renews or ends, whether it renews,
            whether it was a test purchase, and, for a plan that began with a
            free trial, when the trial started and when the plan was cancelled
            during it. For a Stripe plan: Stripe’s ids
            for you and your plan, the plan’s status, the months paid in a
            row, this month’s and next month’s price, the renewal
            date, and whether the plan is set to end.
          </li>
        </Points>
      </Part>

      <Part id="cookies" name="Cookies and analytics">
        <P>
          Ethos runs no advertising trackers and sets no third-party cookies.
          Vercel Speed Insights measures how fast each page loads, without
          cookies.
          {counted &&
            " On the web, Vercel Web Analytics counts visits to each page, with the site and campaign tag that sent you, your country, browser, operating system and device type, also without cookies."}{" "}
          Your sign-in session is kept in your device’s own
          storage by Supabase, our database and login provider. Testers also
          send their usage, device and error details to our own server, as
          the Testers section says.
        </P>
      </Part>

      <Part id="who" name="Who touches the data">
        <P>
          Five processors, each doing one job: Supabase (accounts, database and
          audio storage), OpenAI (transcription), Anthropic (feedback), Stripe
          (payments), and Vercel (hosting, with standard server logs and page
          load timings{counted ? ", and visit counts on the web" : ""}). Three more take part only if you use them. Apple, in
          the iPhone app, takes payment for Premium and, if you sign in with
          Apple, confirms who you are. Google, when
          you sign in with it, confirms who you are and learns that you use
          Ethos. On the web, your browser maker’s push service (Apple,
          Google or Mozilla) delivers a reminder, encrypted so that only your
          browser can read it; in the iPhone app, a reminder is set on the
          phone itself and nothing about it is sent. We never sell your data
          and never share it beyond these services.
        </P>
      </Part>

      <Part id="where" name="Where your data goes">
        {/* APP 1.4(f) and (g), APP 8: say whether data goes overseas and
            where. vercel.json regions ["icn1"] (Seoul); the Supabase
            project's region is ap-northeast-2 (Seoul); OpenAI, Anthropic
            and Stripe are United States companies (#561). */}
        <P>
          Ethos is run from Australia, but its servers are not here. Your
          account, recordings and numbers are stored in South Korea (Supabase,
          Seoul), and the app’s server runs there too (Vercel, Seoul). The
          audio and transcripts are processed in the United States by OpenAI
          and Anthropic. Stripe handles payments on the web, and Apple handles
          payments and Sign in with Apple in the app, both from the United
          States.
          Pages may be served from the Vercel location nearest you. We choose
          these services for how they protect data. Each is bound by its terms
          to use your data only to do its job for Ethos, and to give it the
          same or equal protection as this policy does.
        </P>
      </Part>

      <Part id="no-account" name="Before you have an account">
        {/* #452. The order has changed twice: practise first and sign up later
            (#15, #134), an account before the first recording (#410, 4 November
            2026), and since December 2026 the first recording first again. */}
        <P>
          The introduction, your first recording and its score come before an
          account. The introduction asks your age, and if you are under 16 it
          stops there: there is no recording. Once a recording has been
          scored, Ethos asks for an account before the next one.
        </P>
        <P>
          Your first recording goes the way every recording does. Nothing goes
          to either AI service until you press Agree, the same two services score
          it, and we store the same things. With no account to store them under,
          they are kept under a guest session: an id that only the browser or
          phone you used can open, with no email address on it.
        </P>
        <P>
          Your answers stay on your device until there is a guest session or an
          account to save them to. Your first recording makes a guest session.
          So does turning on a reminder in a browser, or entering a tester code.
          If you make an account on the web before any of those, the email that
          confirms it carries your answers in its link, so they reach the
          account in whichever browser opens it. If you begin inside another
          app’s browser, such as Instagram’s, the address of the last
          question holds what you picked, so your answers come with you when you
          open it in your own browser. It never holds your name or your age.
        </P>
        <P>
          Making an account turns the guest session into that account, with the
          recording, its score and your answers already in it. Signing in to an
          account you already had moves what you recorded to that account and
          deletes the guest session. If you got there by opening a link, Ethos
          asks first whether the recordings are yours, and deletes them if you
          say they are not.
        </P>
        <P>
          If you never make an account, what you recorded stays under the guest
          session until you delete it: on the recording’s own page, or in
          Settings, under Privacy and data. Neither needs an account. If the
          browser’s data is cleared or the app is deleted first, nobody can
          open that session again, and there is no email address to find it by.
          Some browsers clear a site by themselves when you have not opened it
          for a long while.
          Anyone who used Ethos before 4&nbsp;November&nbsp;2026 without making an account
          has a guest session too, and all of this is true of it.
        </P>
      </Part>

      <Part id="testers" name="Testers">
        {/* Tester mode: migrations 0020 to 0022 (testers, tester_feedback,
            tester_events, the tester_admin report only the service role
            reads), app/api/tester and app/api/tester/collect,
            lib/tester-collect.ts, content/tester.ts CONSENT (version 3),
            docs/testers.md. Says what the consent says. */}
          <P>
            If you joined with a tester code and agreed to the list on the
            consent screen, Ethos keeps all of this while you test. Testing
            keeps going after 15 November until you tap Stop testing in
            Settings, Testing Ethos:
          </P>
          <Points>
            <li>
              <Lead>Your recordings.</Lead> Every audio recording, every file
              you upload (video included), and the camera’s numbers when
              it’s on. The live camera’s video stays on your phone.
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
              when, and for how long. A tap is kept by the button’s name,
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
          </Points>
          <P>
            It’s for making the scores accurate and fixing what breaks.
            Timothy, who makes Ethos, is the only person who reads it. Nothing is
            sold, and it goes only to the services that run the app, the
            processors above (Supabase, OpenAI, Anthropic and Vercel). It’s
            kept up to 12 months after the test ends, then deleted; if you keep
            using Ethos, your recordings and scores stay in your account, as
            everyone’s do. Ask him and
            it’s all deleted within 7 days; deleting your account in
            Settings deletes it too. If you’re under 18, a parent or
            guardian says yes first.
          </P>
      </Part>

      <Part id="age" name="Age">
        {/* #561: the floor is 16 (the introduction's age question stops an
            under-16, and deletes an account made in the same sitting: one can
            be made with Google before the question is reached,
            lib/age-stop.ts). */}
        <P>
          Ethos is for people 16 and over. The introduction asks, and somebody
          under 16 cannot record or keep an account: one they have just made is
          deleted as they answer. If we learn an account belongs to someone
          under 16, we delete it and everything in it. If you think that has
          happened, write to us and we will.
        </P>
      </Part>

      <Part id="deleting" name="Keeping it, deleting it">
        <P>
          We keep your data until you delete it. A recording’s own page
          deletes that one, with the better phrase found in it and the sentence
          around any word you saved from it. Settings, under Privacy and
          data, deletes every recording with its audio, transcript and scores
          and keeps the account. Under Your account it deletes the account.
          Deleting your
          recordings keeps your progress, including the words you saved,
          without their sentences, and the better phrases found in your
          recordings. Take one off the list in Say it better and it is
          deleted there; the recording it came from keeps the feedback it was
          part of. All of it goes with the account.
          Deleting the account ends a Stripe plan at once, then removes
          everything: recordings, transcripts, scores, progress, plan details,
          and the account itself. Your email and saved card are deleted at
          Stripe too. Stripe keeps its records of the payments already made,
          which the law requires it to hold. An App Store plan is Apple’s
          to stop: deleting the account removes Premium, and the subscription
          keeps billing until you cancel it in your Apple Account’s
          subscriptions. For the same reason, a free trial’s reminder
          stays on the phone. You can also write to{" "}
          <Mail />{" "}
          for deletion, access or correction.
        </P>
      </Part>

      <Part id="operate" name="Where we operate">
        <P>
          Ethos is operated from Australia and handles personal information
          under the Australian Privacy Principles. If you think we’ve
          handled yours badly, tell us first; if we don’t sort it out, you
          can complain to the Office of the Australian Information Commissioner.
          If your data is ever caught in a breach likely to cause you serious
          harm, we will tell you and the Commissioner as soon as we know.
        </P>
      </Part>
    </Legal>
  );
}
