import AVFoundation
import Capacitor
import CoreHaptics
import CryptoKit
import SwiftUI
import UIKit

// Capacitor's own CapacitorView (its iOS template), with Ethos's changes
// (DECISIONS #570; the YAY wave's WP4): it makes EthosBridgeViewController,
// below, which paints Ethos's ground, sets the audio session, and registers
// EthosHapticsPlugin. Copied over the generated file by scripts/ios-setup.mjs.
// Everything native Ethos adds lives in this one file on purpose: Capacitor
// 9's template lists the target's sources by hand, so a new .swift file
// would not join the build without editing project.pbxproj.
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

    /// Called from loadView, after the bridge exists and before the page
    /// loads, so the page sees EthosHaptics from its first script.
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        EthosAudioSession.configure()
        bridge?.registerPluginInstance(EthosHapticsPlugin())
        webView?.backgroundColor = Self.ground
        webView?.scrollView.backgroundColor = Self.ground
    }
}

/// The app's audio session, set once at launch (plan section 4, "Silent
/// mode on iPhone"). iOS's default for an app is SoloAmbient, which stops
/// the person's music the moment the kit plays a ding. Ambient mixes with
/// it and, like the web in Safari, is muted by the Ring/Silent switch. Not
/// activated here, so launching Ethos interrupts nothing; WebKit activates
/// it when the page plays, and switches to play-and-record by itself for
/// the mic, as it must from the default too (neither category records).
/// Unproven until a phone: that WebKit's Web Audio follows this category,
/// and that a take still records after a ding.
enum EthosAudioSession {
    static func configure() {
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.ambient, mode: .default, options: [.mixWithOthers])
        } catch {
            // Ambient mixes by definition; a system that refuses the explicit option still takes the category.
            try? session.setCategory(.ambient)
        }
        // Never a haptic while the mic records (#571's open item, closed by
        // the YAY plan): a motor in the take is a sound the envelope hears
        // as the person's own. False is iOS's default; this says it outright.
        try? session.setAllowHapticsAndSystemSoundsDuringRecording(false)
    }
}

/// Ethos's own haptic patterns for the iPhone app (the YAY wave, plan 2D,
/// 5.2 and 5.4): one AHAP file per win, played by name through Core
/// Haptics, scheduled on the engine's clock. The page's side is
/// lib/native-haptics.ts, and lib/haptics.ts decides whether a moment
/// plays (Settings' Haptics switch, the guard, a take playing back); this
/// class only plays what it is asked to, and never makes the page wait.
///
/// The patterns ship in the binary (native/www/haptics, copied by `npx cap
/// sync` to App/App/public/haptics). Once a launch, on the page's first
/// `preload` (which it sends only with Haptics on), the site's copy is
/// asked for with its ETag, never on Low Data Mode, and a pattern that
/// matches its manifest's sha256 and keeps the limits replaces the bundled
/// one, so a web deploy can retune the feel without an App Store build.
/// Every pattern, bundled or fetched, is refused over 2.6 s, over 64
/// events, with a continuous event over 1.2 s, or with anything but
/// haptic events in it.
///
/// Real only after an Xcode build, the parse test (native/ios-tests) and a
/// TestFlight install. Until then every binary plays the old app's
/// @capacitor/haptics primitives, which lib/haptics.ts falls back to.
@objc(EthosHapticsPlugin)
public class EthosHapticsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "EthosHapticsPlugin"
    public let jsName = "EthosHaptics"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "capabilities", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "preload", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "play", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)
    ]

    /// The JS-facing contract (lib/native-haptics.ts CONTRACT). Bumped only when the calls change shape.
    static let contract = 1
    /// The plugin's limits, mirrored in lib/native-haptics.ts PLUGIN_LIMITS and scripts/haptics/validate_ahap.py.
    static let maxPatternSeconds = 2.6
    static let maxEvents = 64
    static let maxContinuousSeconds = 1.2
    static let maxFileBytes = 64_000
    private static let bundleDir = "public/haptics"
    private static let etagKey = "ethos.haptics.etag"

    /// Every touch of the engine and the tables below happens on this queue.
    private let q = DispatchQueue(label: "com.speakethos.haptics", qos: .userInteractive)
    private let supported = CHHapticEngine.capabilitiesForHardware().supportsHaptics
    private var engine: CHHapticEngine?
    private var running = false
    /// Patterns by name, with the sha256 of the bytes they came from.
    private var patterns: [String: (pattern: CHHapticPattern, sha: String)] = [:]
    private var bundledNames: [String] = []
    private var bundleLoaded = false
    /// A player built ahead by `preload`, used by the next play of its name.
    private var ready: [String: CHHapticPatternPlayer] = [:]
    private struct Live {
        let rank: Int
        let player: CHHapticPatternPlayer
        let ends: TimeInterval
    }
    private var live: [Live] = []
    private var remoteAsked = false

    override public func load() {
        // Nothing plays while the app leaves: the engine is stopped cleanly
        // rather than by the system (.applicationSuspended).
        NotificationCenter.default.addObserver(
            self, selector: #selector(didEnterBackground),
            name: UIApplication.didEnterBackgroundNotification, object: nil)
    }

    // MARK: - The page's calls

    /// { supportsHaptics, bundled, contract }. `bundled` names only the
    /// patterns that parsed and keep the limits, so the page plays its own
    /// fallback for anything else. False on an iPad (no Taptic Engine).
    @objc public func capabilities(_ call: CAPPluginCall) {
        q.async {
            self.loadBundle()
            call.resolve([
                "supportsHaptics": self.supported,
                "bundled": self.supported ? self.bundledNames : [],
                "contract": Self.contract
            ])
        }
    }

    /// { names } -> { ready, missing }. Starts the engine and builds these
    /// players now, so the moment pays no start-up cost: the glance as it
    /// mounts, the streak's moment as it opens, and with no names on Stop's
    /// press (the engine alone). The first one of a launch also asks the
    /// site for newer patterns.
    @objc public func preload(_ call: CAPPluginCall) {
        let names = call.getArray("names", String.self) ?? []
        q.async {
            self.loadBundle()
            guard self.supported, self.startEngine() else {
                call.resolve(["ready": [], "missing": names])
                return
            }
            var done: [String] = []
            for name in names {
                if self.ready[name] == nil, let player = self.makePlayer(name) {
                    self.ready[name] = player
                }
                if self.ready[name] != nil { done.append(name) }
            }
            call.resolve(["ready": done, "missing": names.filter { !done.contains($0) }])
            if !self.remoteAsked {
                self.remoteAsked = true
                self.refreshFromSite()
            }
        }
    }

    /// { name, rank, delayMs? }. Resolves at once. `delayMs` schedules on
    /// the engine's clock. A higher rank stops every lower-rank pattern
    /// still playing at the new one's start (the rank cut, on time); equal
    /// ranks layer.
    @objc public func play(_ call: CAPPluginCall) {
        guard let name = call.getString("name") else {
            call.reject("play needs a name")
            return
        }
        let rank = call.getInt("rank", 1)
        let delay = max(0, min(5000, call.getDouble("delayMs", 0))) / 1000
        call.resolve()
        q.async {
            guard self.supported, self.startEngine(), let engine = self.engine else { return }
            guard let player = self.ready.removeValue(forKey: name) ?? self.makePlayer(name) else { return }
            let now = engine.currentTime
            let at = delay > 0 ? now + delay : CHHapticTimeImmediate
            let starts = delay > 0 ? now + delay : now
            self.live.removeAll { $0.ends <= now }
            for l in self.live where l.rank < rank {
                try? l.player.stop(atTime: at)
            }
            do {
                try player.start(atTime: at)
                let length = self.patterns[name]?.pattern.duration ?? 1
                self.live.append(Live(rank: rank, player: player, ends: starts + length))
            } catch {
                // The engine stopped under us (a call, Siri, a server reset): start afresh next time.
                self.running = false
            }
        }
    }

    /// Everything off now: Record pressed, a screen left mid-celebration,
    /// Haptics switched off. The engine stops too; the next preload or play
    /// starts it again.
    @objc public func stop(_ call: CAPPluginCall) {
        q.async {
            self.stopAll()
            call.resolve()
        }
    }

    // MARK: - The engine

    private func startEngine() -> Bool {
        if engine == nil {
            guard let e = try? CHHapticEngine() else { return false }
            // The patterns carry no audio (the sound plays from the page's
            // Web Audio): haptics only starts faster and leaves WebKit's
            // audio alone.
            e.playsHapticsOnly = true
            // Idle a while and it stops itself; the next start wakes it.
            e.isAutoShutdownEnabled = true
            e.stoppedHandler = { [weak self] _ in
                // .audioSessionInterrupt, .applicationSuspended, .idleTimeout, .systemError ...
                guard let self else { return }
                self.q.async { self.forgetPlayers() }
            }
            e.resetHandler = { [weak self] in
                // The haptic server restarted: players are gone, patterns survive.
                guard let self else { return }
                self.q.async { self.forgetPlayers() }
            }
            engine = e
        }
        if !running {
            do {
                try engine?.start()
                running = true
            } catch {
                return false
            }
        }
        return true
    }

    /// The engine stopped or reset under us: the next call starts it afresh and builds new players.
    private func forgetPlayers() {
        running = false
        live.removeAll()
        ready.removeAll()
    }

    private func makePlayer(_ name: String) -> CHHapticPatternPlayer? {
        guard let engine, let p = patterns[name]?.pattern else { return nil }
        return try? engine.makePlayer(with: p)
    }

    private func stopAll() {
        for l in live {
            try? l.player.stop(atTime: CHHapticTimeImmediate)
        }
        live.removeAll()
        ready.removeAll()
        if running {
            engine?.stop(completionHandler: nil)
            running = false
        }
    }

    @objc private func didEnterBackground() {
        q.async { self.stopAll() }
    }

    // MARK: - The patterns

    /// The binary's own patterns, each checked and parsed once.
    private func loadBundle() {
        if bundleLoaded { return }
        bundleLoaded = true
        let urls = Bundle.main.urls(forResourcesWithExtension: "ahap", subdirectory: Self.bundleDir) ?? []
        for url in urls.sorted(by: { $0.lastPathComponent < $1.lastPathComponent }) {
            let name = url.deletingPathExtension().lastPathComponent
            guard Self.validName(name), let data = try? Data(contentsOf: url), let p = Self.pattern(data, at: url) else { continue }
            patterns[name] = (p, Self.sha256(data))
            bundledNames.append(name)
        }
    }

    /// A pattern from its bytes, or nil when it breaks a limit or Apple's reader refuses it.
    static func pattern(_ data: Data, at url: URL) -> CHHapticPattern? {
        guard keepsLimits(data) else { return nil }
        return try? CHHapticPattern(contentsOf: url)
    }

    /// The limits, read from the AHAP's own JSON: only haptic events, at
    /// most 64, ending by 2.6 s, no continuous event over 1.2 s.
    static func keepsLimits(_ data: Data) -> Bool {
        guard data.count <= maxFileBytes,
              let doc = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let items = doc["Pattern"] as? [[String: Any]],
              !items.isEmpty, items.count <= maxEvents
        else { return false }
        var end = 0.0
        for item in items {
            guard item.count == 1, let event = item["Event"] as? [String: Any],
                  let type = event["EventType"] as? String,
                  type == "HapticTransient" || type == "HapticContinuous",
                  event["EventWaveformPath"] == nil,
                  let time = (event["Time"] as? NSNumber)?.doubleValue, time >= 0
            else { return false }
            var stops = time
            if type == "HapticContinuous" {
                guard let length = (event["EventDuration"] as? NSNumber)?.doubleValue,
                      length > 0, length <= maxContinuousSeconds
                else { return false }
                stops += length
            }
            end = max(end, stops)
        }
        return end <= maxPatternSeconds
    }

    static func validName(_ name: String) -> Bool {
        name.range(of: "^[a-z0-9-]{1,40}$", options: .regularExpression) != nil
    }

    static func sha256(_ data: Data) -> String {
        SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
    }

    // MARK: - The site's copy

    private var cacheDir: URL? {
        guard let caches = try? FileManager.default.url(for: .cachesDirectory, in: .userDomainMask, appropriateFor: nil, create: true) else { return nil }
        let dir = caches.appendingPathComponent("haptics", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir
    }

    /// Once a launch, with Haptics on (the page sent a preload) and never on
    /// Low Data Mode: the copy fetched last time, then the site's manifest
    /// with that copy's ETag. A pattern is swapped in only when its bytes
    /// match the manifest's sha256 and keep the limits; any failure leaves
    /// the bundled pattern playing, and no ETag is kept, so the next launch
    /// asks again. Runs on `q`.
    private func refreshFromSite() {
        let cached = useCachedCopy()
        guard let origin = bridge?.config.serverURL, origin.scheme == "https", let host = origin.host,
              let site = URL(string: "https://\(host)\(origin.port.map { ":\($0)" } ?? "")/haptics/")
        else { return }

        let config = URLSessionConfiguration.ephemeral
        config.allowsConstrainedNetworkAccess = false  // Low Data Mode: the system refuses the request
        config.requestCachePolicy = .reloadIgnoringLocalCacheData
        config.timeoutIntervalForRequest = 15
        let session = URLSession(configuration: config)

        var request = URLRequest(url: site.appendingPathComponent("manifest.json"))
        if cached, let etag = UserDefaults.standard.string(forKey: Self.etagKey) {
            request.setValue(etag, forHTTPHeaderField: "If-None-Match")
        }
        session.dataTask(with: request) { [weak self] data, response, _ in
            guard let self, let http = response as? HTTPURLResponse, http.statusCode == 200,
                  let data, data.count <= 512_000,
                  let manifest = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                  (manifest["contract"] as? NSNumber)?.intValue == Self.contract,
                  let rows = manifest["patterns"] as? [[String: Any]]
            else {
                // 304 (the cached copy stands), offline, Low Data Mode, another contract: nothing changes.
                session.finishTasksAndInvalidate()
                return
            }
            let etag = http.value(forHTTPHeaderField: "ETag")
            self.q.async {
                self.fetching = self.changedRows(rows)
                self.fetchFailed = false
                self.fetchNext(site: site, session: session) {
                    session.finishTasksAndInvalidate()
                    guard !self.fetchFailed, let dir = self.cacheDir else { return }
                    try? data.write(to: dir.appendingPathComponent("manifest.json"), options: .atomic)
                    if let etag { UserDefaults.standard.set(etag, forKey: Self.etagKey) }
                }
            }
        }.resume()
    }

    /// The manifest's rows whose pattern differs from the one playing now; only names the binary ships.
    private func changedRows(_ rows: [[String: Any]]) -> [(name: String, file: String, sha: String)] {
        var out: [(name: String, file: String, sha: String)] = []
        for row in rows {
            guard let name = row["name"] as? String, let file = row["file"] as? String, let sha = row["sha256"] as? String,
                  Self.validName(name), file == "\(name).ahap", bundledNames.contains(name)
            else { continue }
            if patterns[name]?.sha != sha { out.append((name, file, sha)) }
        }
        return out
    }

    /// The patterns still to fetch, one at a time, and whether one failed: touched only on `q`.
    private var fetching: [(name: String, file: String, sha: String)] = []
    private var fetchFailed = false

    /// Fetches the next changed pattern, checks it, swaps it in, then the next; `done` on `q` when none is left.
    private func fetchNext(site: URL, session: URLSession, done: @escaping () -> Void) {
        guard !fetching.isEmpty, let dir = cacheDir else {
            if !fetching.isEmpty { fetchFailed = true }
            fetching.removeAll()
            done()
            return
        }
        let item = fetching.removeFirst()
        session.dataTask(with: site.appendingPathComponent(item.file)) { [weak self] data, response, _ in
            guard let self else { return }
            self.q.async {
                let target = dir.appendingPathComponent(item.file)
                if (response as? HTTPURLResponse)?.statusCode == 200, let data,
                   Self.sha256(data) == item.sha,
                   (try? data.write(to: target, options: .atomic)) != nil,
                   let p = Self.pattern(data, at: target) {
                    self.patterns[item.name] = (p, item.sha)
                    self.ready[item.name] = nil
                } else {
                    self.fetchFailed = true
                }
                self.fetchNext(site: site, session: session, done: done)
            }
        }.resume()
    }

    /// The copy fetched on an earlier launch, swapped in when its manifest
    /// is this contract's and each file still matches its sha256. True
    /// when a cached manifest was there to send its ETag for.
    private func useCachedCopy() -> Bool {
        guard let dir = cacheDir,
              let data = try? Data(contentsOf: dir.appendingPathComponent("manifest.json")),
              let manifest = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              (manifest["contract"] as? NSNumber)?.intValue == Self.contract,
              let rows = manifest["patterns"] as? [[String: Any]]
        else { return false }
        for row in rows {
            guard let name = row["name"] as? String, let sha = row["sha256"] as? String,
                  Self.validName(name), bundledNames.contains(name), patterns[name]?.sha != sha
            else { continue }
            let url = dir.appendingPathComponent("\(name).ahap")
            guard let bytes = try? Data(contentsOf: url), Self.sha256(bytes) == sha, let p = Self.pattern(bytes, at: url) else { continue }
            patterns[name] = (p, sha)
            ready[name] = nil
        }
        return true
    }
}
