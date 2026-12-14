// Ethos's haptic patterns, read by Apple's own AHAP reader (plan 5.5, WP4).
// scripts/haptics/validate_ahap.py checks the same files on any machine;
// this is the check only a Mac can make: that Core Haptics itself takes
// every file, as EthosHapticsPlugin (native/ios/App/App/CapacitorView.swift)
// will on the phone, and that each keeps the plugin's limits.

import CoreHaptics
import CryptoKit
import Foundation
import XCTest

final class EthosHapticsPatternTests: XCTestCase {
    /// The repository's root, from this file: native/ios-tests/Tests/EthosHapticsTests/.
    private let root = URL(fileURLWithPath: #filePath)
        .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
        .deletingLastPathComponent().deletingLastPathComponent()

    /// The plugin's limits (EthosHapticsPlugin, lib/native-haptics.ts PLUGIN_LIMITS).
    private let maxPatternSeconds = 2.6
    private let maxEvents = 64
    private let maxContinuousSeconds = 1.2

    private func patterns(in folder: String) throws -> [URL] {
        let dir = root.appendingPathComponent(folder, isDirectory: true)
        let all = try FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil)
        return all.filter { $0.pathExtension == "ahap" }.sorted { $0.lastPathComponent < $1.lastPathComponent }
    }

    private func manifest(in folder: String) throws -> [String: Any] {
        let data = try Data(contentsOf: root.appendingPathComponent("\(folder)/manifest.json"))
        return try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])
    }

    func testTheBinaryCarriesTheTwentyThreePatterns() throws {
        let files = try patterns(in: "native/www/haptics")
        XCTAssertEqual(files.count, 23, "native/www/haptics holds \(files.count) patterns")
        for url in files {
            let name = url.deletingPathExtension().lastPathComponent
            XCTAssertNotNil(name.range(of: "^[a-z0-9-]{1,40}$", options: .regularExpression), "\(name) is not a name the plugin takes")
        }
    }

    func testEveryPatternParsesThroughCoreHapticsAndStaysShort() throws {
        for url in try patterns(in: "native/www/haptics") {
            let pattern = try CHHapticPattern(contentsOf: url)
            XCTAssertGreaterThan(pattern.duration, 0, url.lastPathComponent)
            // A transient's own length can run a little past its start: the plugin's limit is on the file's times.
            XCTAssertLessThanOrEqual(pattern.duration, maxPatternSeconds + 0.2, "\(url.lastPathComponent) runs \(pattern.duration) s")
        }
    }

    func testEveryPatternKeepsThePluginsLimits() throws {
        for url in try patterns(in: "native/www/haptics") {
            let doc = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [String: Any])
            let items = try XCTUnwrap(doc["Pattern"] as? [[String: Any]], url.lastPathComponent)
            XCTAssertLessThanOrEqual(items.count, maxEvents, url.lastPathComponent)
            var end = 0.0
            for item in items {
                let event = try XCTUnwrap(item["Event"] as? [String: Any], "\(url.lastPathComponent): only events")
                let type = try XCTUnwrap(event["EventType"] as? String)
                XCTAssertTrue(type == "HapticTransient" || type == "HapticContinuous", "\(url.lastPathComponent): \(type)")
                let time = try XCTUnwrap((event["Time"] as? NSNumber)?.doubleValue)
                var stops = time
                if type == "HapticContinuous" {
                    let length = try XCTUnwrap((event["EventDuration"] as? NSNumber)?.doubleValue)
                    XCTAssertLessThanOrEqual(length, maxContinuousSeconds, url.lastPathComponent)
                    stops += length
                }
                end = max(end, stops)
            }
            XCTAssertLessThanOrEqual(end, maxPatternSeconds, url.lastPathComponent)
        }
    }

    func testTheManifestListsEachFileByItsBytes() throws {
        let rows = try XCTUnwrap(manifest(in: "native/www/haptics")["patterns"] as? [[String: Any]])
        let files = try patterns(in: "native/www/haptics")
        XCTAssertEqual(Set(rows.compactMap { $0["file"] as? String }), Set(files.map(\.lastPathComponent)))
        for url in files {
            let row = try XCTUnwrap(rows.first { ($0["file"] as? String) == url.lastPathComponent })
            let data = try Data(contentsOf: url)
            let sha = SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
            XCTAssertEqual(row["sha256"] as? String, sha, url.lastPathComponent)
            XCTAssertEqual((row["bytes"] as? NSNumber)?.intValue, data.count, url.lastPathComponent)
        }
        XCTAssertEqual((try manifest(in: "native/www/haptics")["contract"] as? NSNumber)?.intValue, 1)
    }

    func testTheSiteServesTheSameBytes() throws {
        for url in try patterns(in: "native/www/haptics") {
            let site = root.appendingPathComponent("public/haptics/\(url.lastPathComponent)")
            XCTAssertEqual(try Data(contentsOf: site), try Data(contentsOf: url), url.lastPathComponent)
        }
    }
}
