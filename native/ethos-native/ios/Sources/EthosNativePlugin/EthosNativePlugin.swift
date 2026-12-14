import Capacitor

/// Ethos's own plugin, reached from the page as `EthosNative`
/// (`registerPlugin("EthosNative")`, lib/apple-auth.ts). This is the stub
/// the build proves first (docs/native/ios.md): one method, `ping`, so CI
/// shows the package compiles and the bridge registers it. Sign in with
/// Apple (`signInWithApple`, `capabilities`) is added here next.
@objc(EthosNativePlugin)
public class EthosNativePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "EthosNativePlugin"
    public let jsName = "EthosNative"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "ping", returnType: CAPPluginReturnPromise)
    ]

    /// Answers at once: proof the bridge reached this class.
    @objc public func ping(_ call: CAPPluginCall) {
        call.resolve(["pong": true, "version": 1])
    }
}
