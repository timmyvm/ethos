# The iPhone app

Ethos for iPhone is a Capacitor 9 shell around the live site (DECISIONS #570). The app opens https://speakethos.com in a web view, so every deploy is in the app the moment it ships. What the app adds: Sign in with Apple in Apple's own sheet, Google sign-in through the system browser's sheet, in-app purchase through the App Store, the mic and camera asks in our words, a launch screen that hands over to the web splash without moving, a status bar that follows the app's theme, an offline page, and native haptics (built beside this, #571). The web view behaves like an app's: no long-press link previews, no pinch zoom, portrait only.

The repo holds the setup: `capacitor.config.ts`, `native/` (the offline page, the iOS pictures, the launch screen, the entitlements, and `native/ethos-native`, Ethos's own Swift as a local Capacitor plugin), `scripts/ios-setup.mjs`. The `ios/` folder is generated, because Capacitor's tools need macOS: GitHub's Mac makes it on every build (`.github/workflows/ios.yml`), and a Mac makes it in step 2 below.

There are two ways to get the app onto an iPhone:
- **TestFlight from GitHub.** No Mac. GitHub builds, signs and uploads the app; you install it from the TestFlight app. This is the everyday way.
- **On a Mac with Xcode.** For running a build straight from Xcode and for the web inspector. Steps 1 to 15 below.

## TestFlight from GitHub (no Mac)

`.github/workflows/ios.yml` runs on GitHub's Mac. Every push that touches the app's native side (`capacitor.config.ts`, `native/`, `scripts/ios-*.mjs`) makes the Xcode project, checks it is Ethos's (both plugins registered for the bridge, link previews and zoom off, portrait, the entitlements file named), archives it unsigned, which proves it still compiles, and puts Sign in with Apple's entitlement on the archive. On main, and from the Run workflow button, it then signs the archive with Apple's cloud signing, checks the signed app still holds the entitlement, and uploads it to TestFlight. Every run also opens the app on an iPad simulator, in a job of its own beside the build, and keeps three pictures with the run (the `ipad-…` artifact on the run's page): the first the simulator manages after launch, the painted screen in light a minute later, and the same in dark. On iPadOS 26 the iPhone app shows as a window over the wallpaper, portrait, with its own corner grip. The simulator is slow on GitHub's Macs (a picture can take minutes), so the job takes about 10 minutes, and it never holds up an upload.

The version is `APP_VERSION` at the top of the workflow (#573). Until 1.0.0 went on sale on 19 December 2026, every TestFlight build was 0.6; neither number can be sent again. The build number is the workflow's run number (`12`; a re-run of it is `12.2`), so it always climbs, and every new 1.0.0 build is numbered above the 5.1 uploaded before #573. Web changes need no new build: the app loads the live site.

**The next one is 1.0.1**, and it is what puts the flat Demos on the phone: the icon, the orange launch screen and the offline page are in the binary, where no deploy reaches them. The repo says 1.0.1 already, in three places a test holds together (`APP_VERSION` in the workflow, `capacitor.config.ts` `appendUserAgent`, `lib/native.ts` `SHELL_AGENT`):

1. Merge to main (the push builds and uploads it to TestFlight, and nothing goes on sale), or Actions, iOS, **Run workflow**, branch main.
2. Install it from TestFlight and go through step 10's list below on a phone: the icon, the launch screen becoming the way in, and the offline page in airplane mode.
3. App Store Connect, **+ Version**, 1.0.1, and `docs/native/app-review.md` section 8.

There is nothing to switch on after it is out. The page reads the shell's version: 1.0.1 opens on the orange, and a phone still on 1.0.0, whose launch screen is the old white one, keeps an opening that matches it.

Once, in this order:

1. **Register the app's ID.** developer.apple.com, Account, **Certificates, Identifiers & Profiles**, **Identifiers**, **+**, App IDs, App. Description `Ethos`, Bundle ID **Explicit** `com.speakethos.app`. Leave the capabilities as they are, then Continue and Register.
2. **Make the app in App Store Connect.** appstoreconnect.apple.com, **Apps**, **+**, New App: platform iOS, name **Ethos**, primary language English (Australia), bundle ID `com.speakethos.app`, SKU `ethos-ios`, user access Full Access. If the name is taken, add a few words (for example "Ethos: Speak Clearly"); the name under the icon on the phone stays Ethos, because the app itself sets it.
3. **Make the API key.** App Store Connect, **Users and Access**, **Integrations**, **App Store Connect API**, **Team Keys**, **+** (the first time, Request Access, then +). Name `GitHub`, access **Admin**: cloud signing refuses a Developer key. Download the `.p8` file: Apple lets you download it once. Note the **Key ID** (in the key's row) and the **Issuer ID** (above the table).
4. **Find the Team ID.** developer.apple.com, Account, **Membership details**, Team ID.
5. **Save four secrets on GitHub.** github.com/timmyvm/ethos, **Settings**, **Secrets and variables**, **Actions**, **New repository secret**, once for each:
   - `ASC_KEY_ID`: the Key ID
   - `ASC_ISSUER_ID`: the Issuer ID
   - `ASC_KEY_P8`: the whole `.p8` file, opened in Notepad or TextEdit, from `-----BEGIN PRIVATE KEY-----` to `-----END PRIVATE KEY-----`
   - `APPLE_TEAM_ID`: the Team ID
6. **Run it.** GitHub, **Actions**, **iOS**, **Run workflow**, branch main. About 15 minutes later the run's summary says the build is uploaded.
7. **Install it.** After Apple's processing (10 to 30 minutes), App Store Connect, the app, **TestFlight**, **Internal Testing**, **+** to make a group, and add yourself. Install **TestFlight** from the App Store on the iPhone, open the invite, install Ethos. Each later upload arrives in TestFlight by itself.
8. **The Supabase redirect URL** (step 11 below), so Google sign-in comes back to the app.

When a run fails, the red step has the reason:
- "Cloud signing permission error": the key is not Admin (step 3).
- "No suitable application records were found": step 2 is missing, or its bundle ID is not `com.speakethos.app`.
- "The bundle version must be higher": nothing to raise by hand. Start a new run; the number climbs by itself.
- "App Store uploads need Xcode 26": GitHub's Mac image is behind Apple's minimum; the `runs-on` line in the workflow names the image.
- "… is not in packageClassList": `npx cap sync ios` did not find a plugin. For `EthosNativePlugin`, check `native/ethos-native/package.json` still has its `capacitor.ios` key and the root `package.json` still lists `ethos-native`.
- "Apple's signing dropped Sign in with Apple's entitlement": the App ID lost the Sign in with Apple capability (developer.apple.com, Identifiers, `com.speakethos.app`). The log above the line prints the profile Apple made, with its entitlements.
- "No iPad simulator on this Mac image": GitHub's image changed; the step picks an iPad mini, then a plain iPad, then any iPad, on the newest iOS runtime it has.
- "The job was not acquired by Runner of type hosted": GitHub had no Mac free (it says it is short of them). Nothing is wrong with the app: on the run's page, **Re-run failed jobs**.

## On a Mac: what you need

- A Mac with **Xcode 26** or newer, from the App Store. Apple takes uploads built with Xcode 26 or newer, and Capacitor 9's packages need its Swift 6.
- **Node 24** or newer. Capacitor 9's command line refuses older versions. Check with `node -v`; install from nodejs.org if it says 22 or lower.
- Your iPhone and its cable.
- The **Apple Developer account** (A$149 a year). You can run the app on your own iPhone without it for 7 days at a time; TestFlight and the App Store need it.
- No CocoaPods. The project uses Swift Package Manager, which Xcode already has.

## Build it and run it on your iPhone

1. Get the code and install it:
   ```
   git pull
   npm ci
   ```
2. Make the iOS project (first time only):
   ```
   npx cap add ios
   ```
3. Make it Ethos's: the icon, the launch screen, the mic and camera words, the sign-in scheme, the app-bound domains, iPhone only.
   ```
   node scripts/ios-setup.mjs
   ```
   Run this again after every `npx cap sync ios`. It is safe to run twice.
4. Copy the config and plugins into the project:
   ```
   npx cap sync ios
   node scripts/ios-setup.mjs
   ```
5. Commit the new `ios/` folder (`git add ios && git commit`), so the project is tracked from now on.
6. Open it in Xcode:
   ```
   npx cap open ios
   ```
7. In Xcode, click **App** in the left column, then the **App** target, then **Signing & Capabilities**. Tick **Automatically manage signing** and pick your team (your Apple ID works before the developer account exists). The bundle identifier must read `com.speakethos.app`.
8. Plug in the iPhone and unlock it. On the iPhone: Settings, Privacy & Security, **Developer Mode**, on (it restarts). Tap Trust when it asks about the Mac.
9. In Xcode's top bar, pick your iPhone as the destination and press **Run** (the triangle). The first build takes a few minutes while Swift Package Manager fetches Capacitor.
10. On the iPhone, check:
    - The launch screen is Ethos's orange with the name in white, in light and in dark, and it becomes the app's own opening without a flash or a jump: the name stays where it is, a line says something once under it, and it all lifts off the page.
    - Record works, and the mic ask reads "Ethos records your voice and sends each recording to be transcribed and scored for pauses, pace and fillers."
    - Settings, your name at the top, the picture, "Your photo", then Take Photo in iOS's own menu: the camera ask reads "Ethos uses the camera when you take a profile photo or record a video to upload." (the recorder offers no Video on an iPhone).
    - Settings, Appearance, Dark: the status bar's clock turns light. Light: dark.
    - Sign in with Google opens a sheet over the app and comes back signed in (needs step 11 first).
    - Settings, Reminder holds the daily reminder's switch; a build without the notification plugin draws no Reminder row.
    - Airplane mode, then force-quit and open the app: it opens on what it last saw (the service worker) or on "You’re offline", with Demos asleep on Try again; the key goes down when it is pressed and the phone ticks.

## Supabase: let Google come back to the app

11. Supabase dashboard, your project, **Authentication**, **URL Configuration**, **Redirect URLs**, Add URL:
    ```
    com.speakethos.app://auth/callback
    ```
    Save. Without this Supabase refuses the app's sign-in and sends people to the site instead. The web's own entries stay as they are.

## Sign in with Apple

The sheet is Apple's own (`native/ethos-native`, its README is the page's contract). What it needs (the first three were done on 14 Dec 2026; the last two are Timothy's):
- **The capability on the App ID** (Identifiers, `com.speakethos.app`, Sign in with Apple, primary App ID). Apple's cloud signing makes the App Store profile from the App ID, so without it the export refuses the entitlement.
- **The entitlement in the app**: `native/ios/App/App/App.entitlements` (`com.apple.developer.applesignin`, `Default`). `scripts/ios-setup.mjs` copies it into `ios/` and names it in the App target's Debug and Release settings, which is what a Mac's Xcode signs with (Signing & Capabilities then shows Sign in with Apple). CI archives unsigned, and an unsigned archive has no entitlements for the cloud signing to keep (#572), so `ios.yml` signs the archive ad hoc with the file before the export, then reads the signed app's entitlements back and stops if Sign in with Apple is gone.
- **Supabase**: Authentication, Sign In / Providers, Apple, enabled, **Client IDs** `com.speakethos.app`, the secret left empty. A native-only sign-in needs no Services ID and no secret key (the web's Apple sign-in waits for after approval). **Allow manual linking** on, for Link Apple.
- **On the server, for deletion**: a Sign in with Apple key in Vercel (`APPLE_TEAM_ID`, `APPLE_SIWA_KEY_ID`, `APPLE_SIWA_KEY_P8`), so deleting an account revokes its Apple token. Until it is there, sign-in works and deletion goes ahead without the revoke and logs it.
- **Email to private relay addresses**: `hello@speakethos.com` and `speakethos.com` registered under Sign in with Apple for Email Communication, or confirmation and reset mails to a Hide My Email address are not delivered.

On a TestFlight build, a sheet that fails at once with `apple_unknown` (ASAuthorizationError 1000) means the entitlement did not reach the signed app: read the run's "Sign for the App Store" step.

One thing to know on a Mac: `npx cap sync ios` rewrites each plugin's `Package.swift` in place to point at the app's copy of Capacitor, `native/ethos-native/Package.swift` included. Never commit that change (`git checkout native/ethos-native/Package.swift`); CI makes it fresh on every build.

## TestFlight from a Mac

12. App Store Connect (appstoreconnect.apple.com), **Apps**, **+**, New App: platform iOS, name **Ethos**, language English (Australia), bundle ID `com.speakethos.app`, SKU `ethos-ios`.
13. In Xcode: set the destination to **Any iOS Device**, then **Product**, **Archive**. When the Organizer opens, **Distribute App**, **App Store Connect**, **Upload**.
14. In App Store Connect, the build appears under **TestFlight** after 10 to 30 minutes of processing. Add yourself under **Internal Testing**, install **TestFlight** on the iPhone, and install Ethos from there.
15. Each new build: raise the **Build** number in Xcode (App target, General, Identity) and archive again. Web changes need no new build: they are live in the app as soon as Vercel deploys.

## Before the App Store: what Apple will ask for

Done: 1.0.0 went on sale on 19 December 2026. Kept for its reasons; step 18 is the one still to build, and only if it is wanted.

16. **Sign in with Apple (Guideline 4.8).** An app that offers Google sign-in must also offer an equivalent option that keeps the email private. In the app: "Sign in with Apple" above. Native sign-in needs only the bundle id, `com.speakethos.app`, as the Client ID in Supabase, with no Services ID and no secret key. The web's Apple sign-in, which does need a Services ID and a secret renewed every six months, waits for after approval.
17. **In-app purchase (Guideline 3.1.1).** Premium bought inside the app must go through Apple. The plan (#401): one monthly subscription at **A$12.99**, the ladder's first step, so the web is never dearer; a plan bought on the web keeps working in the app (3.1.3(b)). It became three, weekly, monthly and yearly, before the submission (#833, `lib/premium-plans.ts`). Needed:
    - App Store Connect: Agreements, Tax and Banking signed; a subscription group "Premium" with one product, `com.speakethos.app.premium.monthly`, A$12.99.
    - The server path: `/api/billing/apple/verify` checks each signed transaction against Apple's root, `/api/billing/apple/notify` takes App Store Server Notifications V2, and `0042_apple.sql` adds `apple_subscriptions`, `apple_tokens` and `'apple'` as Premium's source (`lib/apple-billing.ts`).
    - **Restore purchases.** Settings, Plan's row and the Premium sheet's Restore call `restorePlan()` in `lib/native-store.ts`, only on a tap: capgo's `restorePurchases` (StoreKit's `AppStore.sync`, which can ask for the Apple Account password), then the transactions go to the verify route, and the row says what it found. It shows only where the bridge lists NativePurchases and Premium is offered, so builds 5.1 and 7 have no row. The `ethos:restore-purchases` event is gone.
    - A link from the app to the cheaper web price waits for the Federal Court order to take effect in Australia, 1 March 2027 at the latest (future.md, Deadlines).
18. **Native push for reminders** (after 1.0). The app's web view has no Web Push; since 0.6 the daily reminder is a local notification the phone books itself (`lib/native-reminders.ts`, C5), so push is needed only if a reminder must read the server when it rings. Needed: an APNs key (.p8) from the developer account, `@capacitor/push-notifications`, a device-token table and a sender path beside the Web Push one (`app/api/push/cron`).
19. **App Review notes.** The submission's notes, the phone matrix and both demo accounts are in `docs/native/app-review.md`, which replaces the first draft below. The first draft, kept for its history:
    - A **demo account** (email and password) with a few recordings on it, made for review only.
    - "Ethos measures how you speak. Tap Record on Today, speak for a minute, and the app scores your pauses, pace and fillers."
    - Guideline 4.2 (minimum functionality, the rule apps that load a website get rejected under): name what is native. The mic is the app's own permission, sign-in runs in the system browser's sheet, taps and results play the iPhone's own haptics (#571), and the launch screen, the status bar that follows the theme and the offline page are native.
    - Guideline 5.1.1(v), account deletion: Settings, your name at the top, **Delete your account** deletes the account and everything in it.
    - The privacy policy URL: https://speakethos.com/privacy.

## Decisions baked in (DECISIONS #570)

- **The app loads the live site** (`server.url`). Capacitor calls this "not intended for production" because the app needs the network to open, and Apple can reject a thin website wrapper (4.2). The native pieces above are the answer to 4.2; the offline page and the service worker are the answer to the network.
- **App-bound domains are on** (Info.plist `WKAppBoundDomains`: speakethos.com, www.speakethos.com, localhost; `limitsNavigationsToAppBoundDomains`). WKWebView runs a service worker only for app-bound domains, and the worker is what lets the app open offline and keep the lesson pictures cached. The cost: the web view can load only those domains. Every other site already opens in the system browser (the shell sends it there), but a Vercel preview URL will not load inside the app unless its host is added to the list, and the list holds at most 10.
- **Google opens in the system browser's sheet.** Google refuses sign-in inside an embedded web view (`disallowed_useragent`). If iOS asks "Open in Ethos?" when the sheet hands back, that is iOS confirming the app's own link; a later change can move the sheet to Apple's dedicated sign-in session, which does not ask.
- **The keyboard is the web's.** The Capacitor keyboard plugin is not installed: when it loads it removes WebKit's own keyboard handling, and the web app is built for that handling (the keyboard covers the page, the visual viewport shrinks, `lib/keyboard-up.ts` keeps the tap above it).
- **iPhone only, portrait only** (since 15 Dec 2026, over the first build's portrait and landscape). Every screen is laid out and checked as a portrait phone; a landscape phone would put the recorder, the tab bar and sheets in 390pt of height. iPads run the iPhone build in its compatibility frame, portrait too (`UISupportedInterfaceOrientations` and its `~ipad` twin, `scripts/ios-plist.mjs`).
- **The web view does not act like Safari.** Long-press link previews are off (`allowsLinkPreview: false`; Capacitor's default shows Safari's card with the site's address) and pinch zoom is written off (`zoomEnabled: false`, already Capacitor 9's default). The page never sets `maximum-scale=1`, which would clamp the iPhone text size zoom (#451).
- **Ethos's own Swift is a local Capacitor plugin** (`native/ethos-native`, a devDependency on the folder), never edits to the generated `project.pbxproj`. `npx cap sync ios` wires it in like any npm plugin. The App Store half is `@capgo/native-purchases`, with `autoFinishTransactions` off so a purchase is finished only after Ethos's server has checked it.
- **Android is out of scope** for now.

## When something goes wrong

- `npx cap` says it needs Node 24: install Node 24 and run `npm ci` again.
- A white screen with no offline page: in Safari on the Mac, **Develop**, your iPhone, **Ethos** opens the web inspector for the app's web view (debug builds only).
- Sign-in comes back to the site instead of the app: step 11 is missing or has a typo.
- The icon or launch screen is Capacitor's: step 3 did not run after the last `npx cap sync ios`.
