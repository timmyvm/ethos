import SwiftUI
import Capacitor

// Capacitor's own CapacitorView (its iOS template), with one change for Ethos
// (DECISIONS #570): it makes EthosBridgeViewController, below. Copied over the
// generated file by scripts/ios-setup.mjs.
public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        EthosBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Capacitor's bridge with Ethos's ground. Capacitor paints the web view the
/// system background (#000000 in dark) wherever the page has not painted yet;
/// Ethos's ground is #ffffff in light and #121212 in dark (app/globals.css),
/// so the frames before the first paint match the page and the launch screen.
/// One colour in capacitor.config.ts could not be both.
final class EthosBridgeViewController: CAPBridgeViewController {
    private static let ground = UIColor { traits in
        traits.userInterfaceStyle == .dark
            ? UIColor(red: 18.0 / 255.0, green: 18.0 / 255.0, blue: 18.0 / 255.0, alpha: 1)
            : UIColor.white
    }

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        webView?.backgroundColor = Self.ground
        webView?.scrollView.backgroundColor = Self.ground
    }
}
