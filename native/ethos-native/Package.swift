// swift-tools-version: 5.9
import PackageDescription

// Ethos's own iPhone code, a local Capacitor plugin. The root package.json
// lists it as `"ethos-native": "file:native/ethos-native"`, so `npx cap sync
// ios` writes it into ios/App/CapApp-SPM/Package.swift and lists its class in
// capacitor.config.json's packageClassList, which the bridge registers at
// start. Two names are fixed by the CLI and must not change:
//   - the package and product "EthosNative": the CLI's fixName("ethos-native"),
//     which CapApp-SPM's `.package(name:)` and `.product(package:)` use;
//   - `@objc(EthosNativePlugin)` as the first `@objc(...)` in each Swift file
//     that holds a plugin: the CLI registers the first match per file.
// The Capacitor dependency is written in the form @capacitor/haptics ships;
// `cap sync` rewrites it in place to the app's own copy (capacitor-ios), so
// the app and this plugin link one Capacitor.
let package = Package(
    name: "EthosNative",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "EthosNative",
            targets: ["EthosNativePlugin"])
    ],
    dependencies: [
        .package(url: "https://github.com/ionic-team/capacitor.git", from: "9.0.0")
    ],
    targets: [
        .target(
            name: "EthosNativePlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor")
            ],
            path: "ios/Sources/EthosNativePlugin",
            // No tracking and no required-reason API (no UserDefaults, file
            // dates, disk space or boot time): Apple reads it at upload.
            resources: [.copy("PrivacyInfo.xcprivacy")])
    ]
)
