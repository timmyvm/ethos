import XCTest

/// Opens the installed Ethos (iPhone only) on an iPad, drags its window's
/// corner toward the screen's bottom right, then turns the iPad, and keeps
/// a picture and the window's frame at each step. docs/ipad/plan.md 5.9.
/// Every line it prints starts with PROBE, so the workflow can grep them.
final class WindowProbe: XCTestCase {
    private let ethos = XCUIApplication(bundleIdentifier: "com.speakethos.app")
    private let board = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    override func setUp() {
        continueAfterFailure = true
    }

    private func note(_ line: String) {
        print("PROBE " + line)
        let a = XCTAttachment(string: line)
        a.name = "note"
        a.lifetime = .keepAlways
        add(a)
    }

    /// The window's frame as XCUITest reports it, with the app's and the
    /// screen's, so a reader can tell a stretch from a scale.
    @discardableResult
    private func frames(_ step: String) -> CGRect {
        let win = ethos.windows.firstMatch
        let f = win.exists ? win.frame : .zero
        note("\(step): window \(f) app \(ethos.frame) screen \(board.frame) orientation \(XCUIDevice.shared.orientation.rawValue)")
        return f
    }

    private func picture(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = name
        a.lifetime = .keepAlways
        add(a)
        note("picture \(name)")
    }

    private func drag(from: CGPoint, to: CGPoint) {
        let origin = board.coordinate(withNormalizedOffset: .zero)
        let a = origin.withOffset(CGVector(dx: from.x, dy: from.y))
        let b = origin.withOffset(CGVector(dx: to.x, dy: to.y))
        a.press(forDuration: 0.8, thenDragTo: b, withVelocity: .slow, thenHoldForDuration: 0.6)
    }

    // Three tests, run one at a time by the workflow (-only-testing), so a
    // runner that dies under the simulator still leaves the earlier steps.
    // Ethos keeps running between them: activate() never relaunches it.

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

        // The grip sits just inside the window's bottom right corner. Try
        // the frame's corner when the frame is in screen points, then where
        // the 16 Dec pictures show the grip on an iPad mini (26.5 and 27.0).
        var starts: [CGPoint] = []
        if before.width > 0, before.minX > 1, before.maxX <= screen.width + 1 {
            starts.append(CGPoint(x: before.maxX - 12, y: before.maxY - 12))
        }
        starts.append(CGPoint(x: screen.width * 0.903, y: screen.height * 0.982))
        starts.append(CGPoint(x: screen.width * 0.915, y: screen.height * 0.99))
        let end = CGPoint(x: screen.width - 3, y: screen.height - 3)
        var after = before
        for (i, start) in starts.enumerated() {
            drag(from: start, to: end)
            sleep(8)
            after = frames("drag \(i + 1) from \(start)")
            if after.size != before.size { break }
        }
        let ratio = { (r: CGRect) in r.height > 0 ? r.width / r.height : 0 }
        note("RESULT width \(before.width) -> \(after.width), height \(before.height) -> \(after.height), shape \(ratio(before)) -> \(ratio(after))")
        picture("2-dragged")
    }

    func test3Turn() {
        ethos.activate()
        XCUIDevice.shared.orientation = .landscapeLeft
        sleep(15)
        frames("landscape")
        picture("3-landscape")
    }
}
