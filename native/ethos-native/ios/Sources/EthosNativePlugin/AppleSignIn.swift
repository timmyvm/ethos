import AuthenticationServices
import Foundation
import UIKit

/// One Sign in with Apple request: Apple's sheet over the app's window,
/// and its answer turned into what the page reads (design.md B1).
///
/// The scopes are the full name and the email, which Apple gives on the
/// first authorization only. The nonce is the SHA-256 hex of the page's
/// raw nonce (`ASAuthorizationOpenIDRequest.nonce`), signed into the
/// identity token Supabase checks.
///
/// No annotation here names an Objective-C class: the Capacitor CLI lists
/// the first one in each file as a plugin for the bridge.
final class AppleSignIn: NSObject, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    /// Every way it can fail, as the `code` the page's promise rejects with.
    enum Failure: String {
        /// ASAuthorizationError 1000. With the entitlement missing from the
        /// signed app, every request ends here (design.md B4).
        case unknown = "apple_unknown"
        /// 1002, 1003, 1004 and anything newer than this file.
        case failed = "apple_failed"
        /// 1005: the system could not show the sheet.
        case notInteractive = "apple_not_interactive"
        /// Apple answered without an identity token, or not as a UTF-8 string.
        case noToken = "apple_no_token"
        /// The page called without a nonce.
        case noNonce = "apple_no_nonce"
        /// A second request while Apple's sheet is open.
        case busy = "apple_busy"
        /// No window to present over (the app is not in front).
        case noWindow = "apple_no_window"
    }

    enum Outcome {
        case signedIn([String: Any])
        case cancelled
        case failed(Failure, String, Int)
    }

    private let anchor: UIWindow
    private var done: ((Outcome) -> Void)?
    private var controller: ASAuthorizationController?

    init(anchor: UIWindow, done: @escaping (Outcome) -> Void) {
        self.anchor = anchor
        self.done = done
        super.init()
    }

    /// Opens Apple's sheet. Call on the main thread.
    func start(nonce: String) {
        let request = ASAuthorizationAppleIDProvider().createRequest()
        request.requestedScopes = [.fullName, .email]
        request.nonce = nonce
        let controller = ASAuthorizationController(authorizationRequests: [request])
        controller.delegate = self
        controller.presentationContextProvider = self
        self.controller = controller
        controller.performRequests()
    }

    func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        anchor
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential else {
            finish(.failed(.failed, "Apple answered with another kind of credential.", -1))
            return
        }
        guard let tokenData = credential.identityToken, let identityToken = String(data: tokenData, encoding: .utf8) else {
            finish(.failed(.noToken, "Apple answered without an identity token.", -1))
            return
        }
        var answer: [String: Any] = ["identityToken": identityToken, "user": credential.user]
        // Single use, valid five minutes: the page sends it to
        // /api/auth/apple/token at once, so deletion can revoke (design.md B7).
        if let codeData = credential.authorizationCode, let code = String(data: codeData, encoding: .utf8) {
            answer["authorizationCode"] = code
        }
        if let email = credential.email, !email.isEmpty {
            answer["email"] = email
        }
        if let given = credential.fullName?.givenName, !given.isEmpty {
            answer["givenName"] = given
        }
        if let family = credential.fullName?.familyName, !family.isEmpty {
            answer["familyName"] = family
        }
        finish(.signedIn(answer))
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        let raw = (error as NSError).code
        switch raw {
        case ASAuthorizationError.Code.canceled.rawValue:
            finish(.cancelled)
        case ASAuthorizationError.Code.unknown.rawValue:
            finish(.failed(.unknown, error.localizedDescription, raw))
        case 1005:
            // ASAuthorizationError.notInteractive (iOS 15), written by number
            // so this file builds on every SDK the app supports.
            finish(.failed(.notInteractive, error.localizedDescription, raw))
        default:
            finish(.failed(.failed, error.localizedDescription, raw))
        }
    }

    /// Answers once, then lets go of the controller.
    private func finish(_ outcome: Outcome) {
        let reply = done
        done = nil
        controller = nil
        reply?(outcome)
    }
}
