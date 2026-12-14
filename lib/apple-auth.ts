/**
 * Sign in with Apple, from the page (plan C2; design.md B1, B5, B6).
 *
 * Inside the iPhone app the button opens Apple's own sheet through
 * Ethos's plugin (`EthosNative`, native/ethos-native), and the identity
 * token it returns signs in on Supabase. The web has no Apple button in
 * 1.0 (design.md B8).
 *
 * This is the contract, ahead of the code (Wave 0):
 * `appleSignInAvailable()` answers false and `signInWithApple` answers
 * `{ status: "unavailable" }`, so no Apple button shows yet. C2 fills it
 * in, with these signatures:
 *
 *   - available only in the app, on a build whose plugin says
 *     `capabilities()` → `{ appleSignIn: true }` (a build with the
 *     `ping`-only plugin, or none, answers false);
 *   - a raw nonce made here; its SHA-256 goes to Apple, the raw one to
 *     Supabase (`signInWithIdToken`, or `linkIdentity` for a guest with
 *     progress on sign-up, as Google's link does in lib/auth.ts);
 *   - the authorization code goes to /api/auth/apple/token right after,
 *     so the account can be revoked at Apple when it is deleted;
 *   - the name Apple gives on the first authorization is saved, and the
 *     introduction then never asks for it;
 *   - nothing here throws: a cancel gives the button back, and every
 *     other failure is a line for the person.
 */

/** Ethos's plugin on the bridge: the Swift class's `jsName` (EthosNativePlugin.swift). */
export const APPLE_PLUGIN = "EthosNative";

/** The same two doors Google has (lib/auth.ts `signInWithGoogle`). */
export type AppleMode = "signup" | "signin";

export type AppleSignInResult =
  /** In: a session on this page. `linked` when a guest's account took the Apple identity; `named` when Apple gave a name. */
  | { status: "signedIn"; linked: boolean; named: boolean }
  /** The person closed Apple's sheet: the button comes back, nothing is said. */
  | { status: "cancelled" }
  /** Shown to the person as it is (plain, never blaming). */
  | { status: "failed"; error: string }
  /** No Sign in with Apple here: the web, an older build, or not yet built (this stub). */
  | { status: "unavailable" };

/** Whether to draw the Apple button: in the app, on a build that can sign in with Apple. Read after mount. */
export async function appleSignInAvailable(): Promise<boolean> {
  return false;
}

/** Sign in, or sign up, with Apple; then on to `next`, as Google's return does. */
export async function signInWithApple(mode: AppleMode, next?: string | null): Promise<AppleSignInResult> {
  return { status: "unavailable" };
}
