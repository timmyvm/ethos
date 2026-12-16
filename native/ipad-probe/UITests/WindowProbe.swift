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

    /// The grip as Springboard names it ('resize-grabber', "Resize Ethos").
    private func grabber() -> CGRect {
        let g = board.otherElements.matching(identifier: "resize-grabber").firstMatch
        let f = g.exists ? g.frame : .zero
        note("grabber \(f)")
        return f
    }

    /// A press at the grip's top edge, 2 points in: on 16 Dec a press
    /// at the grip's middle, 10 points off the screen's bottom edge, did
    /// nothing, and one just above its corner resized the window.
    private func grip(_ g: CGRect, fallback: CGPoint) -> CGPoint {
        g.width > 0 ? CGPoint(x: g.minX + 2, y: g.minY) : fallback
    }

    func test2Corner() {
        ethos.activate()
        sleep(5)
        let screen = board.frame
        let before = frames("before drag")
        let w = before.window

        // In: up and to the left. A window locked to the phone's shape
        // keeps width/height; a resizable one changes it, and the app's own
        // width leaves 375.
        var g = grabber()
        var from = grip(g, fallback: CGPoint(x: screen.width * 0.903, y: screen.height * 0.982))
        var small = before
        for lift in [CGFloat(0), 6, 14] where small.window.size == w.size {
            let start = CGPoint(x: from.x, y: from.y - lift)
            drag(from: start, to: CGPoint(x: start.x - w.width * 0.25, y: start.y - w.height * 0.35))
            sleep(8)
            small = frames("drag in from \(start)")
        }
        note("RESULT in: window \(w.size) -> \(small.window.size), shape \(shape(w)) -> \(shape(small.window)); app \(before.app.size) -> \(small.app.size)")
        picture("2-smaller")

        // Out to the right only, at the same height.
        g = grabber()
        from = grip(g, fallback: CGPoint(x: small.window.maxX - 18, y: small.window.maxY - 18))
        drag(from: from, to: CGPoint(x: screen.width - 3, y: from.y))
        sleep(8)
        let side = frames("drag right from \(from)")
        note("RESULT right: window \(small.window.size) -> \(side.window.size), shape \(shape(small.window)) -> \(shape(side.window)); app \(small.app.size) -> \(side.app.size)")
        picture("3-right")

        // Out, down and to the right, as far as the screen goes.
        g = grabber()
        from = grip(g, fallback: CGPoint(x: side.window.maxX - 18, y: side.window.maxY - 18))
        drag(from: from, to: CGPoint(x: screen.width - 3, y: screen.height - 24))
        sleep(8)
        let big = frames("drag out from \(from)")
        note("RESULT out: window \(side.window.size) -> \(big.window.size), shape \(shape(side.window)) -> \(shape(big.window)); app \(side.app.size) -> \(big.app.size)")
        picture("4-out")
    }

    func test3Turn() {
        ethos.activate()
        XCUIDevice.shared.orientation = .landscapeLeft
        sleep(15)
        frames("landscape")
        picture("5-landscape")
    }
}
