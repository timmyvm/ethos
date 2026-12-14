// swift-tools-version: 5.9
//
// The parse gate for Ethos's haptic patterns, run on a Mac (the YAY wave,
// plan 5.2 and 5.5, WP4): every AHAP file the app ships is read by Apple's
// own reader (CHHapticPattern(contentsOf:)), which no Linux machine has.
// A package of its own, so it needs no Xcode project and no test target in
// the app: Core Haptics parses a pattern without a Taptic Engine, on macOS.
//
//     swift test --package-path native/ios-tests
//
// It reads native/www/haptics (what the binary carries) and
// public/haptics (what the site serves) in place.
import PackageDescription

let package = Package(
    name: "EthosHapticsTests",
    platforms: [.macOS(.v13), .iOS(.v16)],
    targets: [
        .testTarget(name: "EthosHapticsTests", path: "Tests/EthosHapticsTests")
    ]
)
