import XCTest

/// Opens the installed Ethos (iPhone only) on an iPad, drags its window's
/// corner, then turns the iPad, and keeps a picture and the window's frame
/// at each step. docs/ipad/plan.md 5.9.
///
/// Xcode on a GPU-less runner takes about 20 minutes to wrap up after a
/// test run, so the workflow runs all three tests in one go and this file
/// writes each note and picture straight to the Mac's disk as it happens
/// ($SIMULATOR_HOST_HOME/probe-out). Those survive a step that times out.
/// Every line it prints starts with PROBE, so the workflow can grep them.
final class WindowProbe: XCTestCase {
    private let ethos = XCUIApplication(bundleIdentifier: "com.speakethos.app")
    private let board = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    private static let out: URL = {
        let home = ProcessInfo.processInfo.environment["SIMULATOR_HOST_HOME"] ?? NSTemporaryDirectory()
        let dir = URL(fileURLWithPath: home).appendingPathComponent("probe-out")
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir
    }()

    override func setUp() {
        continueAfterFailure = true
    }

    private func note(_ line: String) {
        print("PROBE " + line)
        let file = Self.out.appendingPathComponent("probe.txt")
        let data = Data(("PROBE " + line + "\n").utf8)
        if let h = try? FileHandle(forWritingTo: file) {
            h.seekToEndOfFile()
            h.write(data)
            h.closeFile()
        } else {
            try? data.write(to: file)
        }
    }

    /// The window's frame on screen, and the app's own frame in its points,
    /// so a reader can tell a stretch (the app's width changes) from a
    /// scale (the window grows, the app stays 375 wide).
    @discardableResult
    private func frames(_ step: String) -> (window: CGRect, app: CGRect) {
        let win = ethos.windows.firstMatch
        let w = win.exists ? win.frame : .zero
        let a = ethos.frame
        note("\(step): window \(w) app \(a) screen \(board.frame) orientation \(XCUIDevice.shared.orientation.rawValue)")
        return (w, a)
    }

    private func picture(_ name: String) {
        let shot = XCUIScreen.main.screenshot()
        try? shot.pngRepresentation.write(to: Self.out.appendingPathComponent(name + ".png"))
        note("picture \(name)")
    }

    private func drag(from: CGPoint, to: CGPoint) {
        let origin = board.coordinate(withNormalizedOffset: .zero)
        let a = origin.withOffset(CGVector(dx: from.x, dy: from.y))
        let b = origin.withOffset(CGVector(dx: to.x, dy: to.y))
        a.press(forDuration: 0.8, thenDragTo: b, withVelocity: .slow, thenHoldForDuration: 0.6)
    }

    private func shape(_ r: CGRect) -> String {
        r.height > 0 ? String(format: "%.3f", r.width / r.height) : "none"
    }

    // XCTest runs these in name order. Ethos keeps running between them:
    // activate() never relaunches it.

    func test1Open() {
        XCUIDevice.shared.orientation = .portrait
        ethos.activate()
        sleep(60)
        frames("open")
        picture("1-open")
    }

    func test2Corner() {
        ethos.activate()
        sleep(5)
        let screen = board.frame
        let before = frames("before drag")

        // Anything on screen that names a resize grip, and where it is.
        let tree = board.debugDescription
        try? tree.write(to: Self.out.appendingPathComponent("springboard-tree.txt"), atomically: true, encoding: .utf8)
        for line in tree.split(separator: "\n") where line.range(of: "resiz|grabber|handle|corner", options: [.regularExpression, .caseInsensitive]) != nil {
            note("tree: " + line.trimmingCharacters(in: .whitespaces))
        }

        // The window opens as tall as the screen, so it cannot grow down.
        // Drag the grip up and in, then out to the right: a window locked to
        // the phone's shape keeps width/height the same both times; a
        // resizable one changes it, and the app's own width leaves 375.
        let w = before.window
        var grips: [CGPoint] = []
        if w.width > 0, w.minX >= 0, w.maxX <= screen.width + 1 {
            grips.append(CGPoint(x: w.maxX - 10, y: w.maxY - 10))
        }
        grips.append(CGPoint(x: screen.width * 0.903, y: screen.height * 0.982))
        grips.append(CGPoint(x: screen.width * 0.915, y: screen.height * 0.99))

        var now = before
        for (i, grip) in grips.enumerated() {
            let inward = CGPoint(x: grip.x - w.width * 0.25, y: grip.y - w.height * 0.35)
            drag(from: grip, to: inward)
            sleep(8)
            now = frames("drag in \(i + 1) from \(grip) to \(inward)")
            if now.window.size != before.window.size || now.app.size != before.app.size { break }
        }
        note("RESULT in: window \(before.window.size) -> \(now.window.size), shape \(shape(before.window)) -> \(shape(now.window)); app \(before.app.size) -> \(now.app.size)")
        picture("2-smaller")

        // Now out to the right, at the same height.
        let small = now
        if small.window.size != before.window.size {
            let grip = CGPoint(x: small.window.maxX - 10, y: small.window.maxY - 10)
            drag(from: grip, to: CGPoint(x: screen.width - 3, y: grip.y))
            sleep(8)
            now = frames("drag out from \(grip)")
            note("RESULT out: window \(small.window.size) -> \(now.window.size), shape \(shape(small.window)) -> \(shape(now.window)); app \(small.app.size) -> \(now.app.size)")
            picture("3-wider")
        } else {
            note("RESULT out: skipped, the first drag did not move the window's size")
        }
    }

    func test3Turn() {
        ethos.activate()
        XCUIDevice.shared.orientation = .landscapeLeft
        sleep(15)
        frames("landscape")
        picture("4-landscape")
    }
}
