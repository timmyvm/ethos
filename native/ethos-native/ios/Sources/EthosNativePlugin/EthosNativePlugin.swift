import Capacitor
import Foundation

/// Ethos's own plugin, reached from the page as `EthosNative`
/// (`registerPlugin("EthosNative")`, lib/apple-auth.ts). The App Store
/// half is @capgo/native-purchases (plan C2); this class is Sign in with
/// Apple only, plus two answers the page uses to tell builds apart.
/// native/ethos-native/README.md is the contract the page codes against.
///
/// The CLI lists this class for the bridge by the first Objective-C name
/// annotation in the file (util/iosplugin.js matches the text anywhere,
/// comments included), so the one below stays the first, and the other
/// Swift files in this folder never write one.
@objc(EthosNativePlugin)
public class EthosNativePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "EthosNativePlugin"
    public let jsName = "EthosNative"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "ping", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "capabilities", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "signInWithApple", returnType: CAPPluginReturnPromise)
    ]

    /// Raised whenever a method is added, so the page can ask for it by number.
    static let version = 2

    /// The request in flight. ASAuthorizationController holds its delegate
    /// weakly, so this keeps it alive until Apple answers.
    private var appleSignIn: AppleSignIn?

    /// Answers at once: proof the bridge reached this class.
    @objc public func ping(_ call: CAPPluginCall) {
        call.resolve(["pong": true, "version": Self.version])
    }

    /// What this build can do. A build with the ping-only plugin has no
    /// `capabilities` method at all, which the page reads as false.
    @objc public func capabilities(_ call: CAPPluginCall) {
        call.resolve(["appleSignIn": true, "version": Self.version])
    }

    /// Apple's own sheet (design.md B1). `nonce` is the SHA-256 hex of the
    /// page's raw nonce; Apple signs it into the identity token, and the
    /// page hands the raw one to Supabase.
    ///
    /// Resolves `{ identityToken, authorizationCode, user, email?, givenName?,
    /// familyName? }` (the name and email come on the first authorization
    /// only), or `{ cancelled: true }` when the person closes the sheet.
    /// Anything else rejects with a `code` (AppleSignIn.Failure).
    @objc public func signInWithApple(_ call: CAPPluginCall) {
        guard let nonce = call.getString("nonce"), !nonce.isEmpty else {
            call.reject("signInWithApple needs a nonce.", AppleSignIn.Failure.noNonce.rawValue)
            return
        }
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            if self.appleSignIn != nil {
                call.reject("Apple's sheet is already open.", AppleSignIn.Failure.busy.rawValue)
                return
            }
            guard let window = self.bridge?.webView?.window ?? self.bridge?.viewController?.view.window else {
                call.reject("No window to show Apple's sheet over.", AppleSignIn.Failure.noWindow.rawValue)
                return
            }
            let request = AppleSignIn(anchor: window) { [weak self] outcome in
                self?.appleSignIn = nil
                switch outcome {
                case .signedIn(let answer):
                    call.resolve(answer)
                case .cancelled:
                    call.resolve(["cancelled": true])
                case .failed(let failure, let message, let raw):
                    call.reject(message, failure.rawValue, nil, ["raw": raw])
                }
            }
            self.appleSignIn = request
            request.start(nonce: nonce)
        }
    }
}
