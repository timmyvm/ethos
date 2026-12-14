# ethos-native

Ethos's own iPhone code, a local Capacitor plugin (plan C2, design.md C). The root `package.json` lists it as `"ethos-native": "file:native/ethos-native"`, so `npx cap sync ios` writes it into `ios/App/CapApp-SPM/Package.swift` and lists `EthosNativePlugin` in `capacitor.config.json`'s `packageClassList`. `.github/workflows/ios.yml` fails the build if that line is missing.

The App Store half is `@capgo/native-purchases`. This package is Sign in with Apple only.

## What the page can call

The page reaches it as `registerPlugin("EthosNative")` (`lib/apple-auth.ts`), inside the app only.

| Method | Answers |
|---|---|
| `ping()` | `{ pong: true, version }` |
| `capabilities()` | `{ appleSignIn: true, version }`. A build from before version 2 has no such method: the call rejects, which reads as "no Apple button". |
| `signInWithApple({ nonce })` | See below. |

`version` is 2 since 15 Dec 2026 (Sign in with Apple). It rises whenever a method is added.

### `signInWithApple({ nonce })`

`nonce` is the SHA-256 of the page's raw nonce, as lowercase hex. Apple signs it into the identity token; the page gives the raw one to Supabase (`signInWithIdToken` or `linkIdentity`, provider `apple`).

Resolves with one of:
- `{ identityToken, authorizationCode, user, email?, givenName?, familyName? }`. The name and email come on the first authorization only, and an email may be a private relay address. `authorizationCode` is single use and valid for five minutes: send it to `/api/auth/apple/token` at once.
- `{ cancelled: true }`: the person closed the sheet. Give the button back and say nothing.

Rejects with `code`, and `data.raw` holding ASAuthorizationError's number where there is one:

| `code` | When |
|---|---|
| `apple_unknown` | 1000. On a TestFlight build this means the entitlement did not survive signing (design.md B4). On a phone with no Apple Account it can mean that too: say so plainly and give the button back. |
| `apple_not_interactive` | 1005: the system could not show the sheet. |
| `apple_failed` | 1002, 1003, 1004, and any code newer than this plugin. |
| `apple_no_token` | Apple answered without an identity token. |
| `apple_no_nonce` | The page called without a nonce. |
| `apple_busy` | A second call while the sheet is open. |
| `apple_no_window` | The app was not in front. |

## The pieces

- `Package.swift`: the package and product `EthosNative` (the CLI's name for `ethos-native`), target `EthosNativePlugin`, iOS 16, Capacitor from 9.0.0 (rewritten by `cap sync` to the app's own copy).
- `ios/Sources/EthosNativePlugin/EthosNativePlugin.swift`: the plugin class. Its `@objc(EthosNativePlugin)` is the only such annotation in the folder, because the CLI registers the first one in each Swift file.
- `ios/Sources/EthosNativePlugin/AppleSignIn.swift`: one request, Apple's sheet over the app's window.
- `ios/Sources/EthosNativePlugin/PrivacyInfo.xcprivacy`: no tracking, nothing collected, no required-reason API.

The entitlement is the app's, not the package's: `native/ios/App/App/App.entitlements`, written into the Xcode project by `scripts/ios-setup.mjs` and put on the archive by `ios.yml` (docs/native/ios.md, "Sign in with Apple").
