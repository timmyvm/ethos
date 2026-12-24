import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Confirm, type ConfirmProps } from "@/components/ui/Confirm";

/*
 * "Are you sure" is one part for the whole app (components/ui/Confirm.tsx,
 * DESIGN.md): what goes, what stays, the verb and the thing on the key, and the
 * way back in words under it. These hold what it says, and that nothing that
 * cannot be undone is asked any other way.
 */
const draw = (over: Partial<ConfirmProps> = {}) =>
  renderToStaticMarkup(
    createElement(Confirm, { title: "All 38 recordings", goes: "The audio.", stays: "Your account.", final: "There’s no undo.", action: "Delete 38 recordings", keep: "Keep them", onYes: async () => null, onClose: () => {}, ...over })
  ).replace(/&#x27;/g, "'");
const keys = (html: string) => [...html.matchAll(/<button\b([^>]*)>(.*?)<\/button>/gs)].map((m) => ({ attrs: m[1], says: m[2].replace(/<[^>]+>/g, "").trim() }));

describe("the one 'are you sure'", () => {
  it("is headed with the thing itself, says what goes and what stays and that it is final, then the key with the thing on it, then the way back", () => {
    const html = draw();
    const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    expect(text).toMatch(/All 38 recordings .*Goes The audio\. .*Stays Your account\. .*There’s no undo\. .*Delete 38 recordings .*Keep them/);
    expect(html).toMatch(/role="dialog"/);
  });

  it("has two answers and nothing else to press: no cross beside them", () => {
    expect(keys(draw()).map((k) => k.says)).toEqual(["Delete 38 recordings", "Keep them"]);
    expect(draw()).not.toContain('data-look="sheet-done"');
  });

  it("leaves out Stays where nothing does", () => {
    expect(draw({ stays: undefined })).not.toContain("Stays");
  });

  it("is red only when it deletes: anything else asked twice is the orange one", () => {
    expect(keys(draw())[0].attrs).toContain('data-tone="bad"');
    expect(keys(draw({ tone: "go" }))[0].attrs).toContain('data-tone="go"');
  });

  it("holds its key down until what it asks for is done, and never the way back", () => {
    const [yes, no] = keys(draw({ ready: false }));
    expect(yes.attrs).toContain('aria-disabled="true"');
    expect(no.attrs).not.toContain("aria-disabled");
  });

  it("presses nothing for them: neither key takes the focus", () => {
    expect(draw()).not.toMatch(/autofocus/i);
    expect(readFileSync("components/ui/Confirm.tsx", "utf8")).not.toMatch(/autoFocus|\.focus\(/);
  });
});

describe("everything that can't be taken back asks through it", () => {
  const read = (f: string) => readFileSync(f, "utf8");
  const asks = (f: string) => read(f).split("<Confirm\n").slice(1).map((s) => s.slice(0, s.indexOf("onClose=")));

  it("deleting recordings, deleting the account and withdrawing the yes", () => {
    const page = asks("app/settings/data/page.tsx");
    expect(page).toHaveLength(3);
    const [withdraw, recordings, account] = page;
    expect(withdraw).toMatch(/tone="go"/);
    expect(withdraw).toMatch(/onYes=\{withdraw\}/);
    // The number they are about to lose is on the key.
    expect(recordings).toMatch(/action=\{count \? `Delete \$\{recordings\(count\)\}` : "Delete every recording"\}/);
    expect(recordings).not.toMatch(/tone=/);
    // Two deletions a finger apart are never headed alike: over a keyboard on a small phone the heading is all that is left to tell them by.
    expect(recordings).toMatch(/title=\{!count \? "Every recording" : count === 1 \? "Your one recording" : `All \$\{recordings\(count\)\}`\}/);
    expect(account).toMatch(/title="Your whole account"/);
    for (const gone of [recordings, account]) expect(gone).toMatch(/final=\{NO_UNDO\}/);
    // The account still has to be typed for, and an App Store plan is still said before it is (C10).
    expect(account).toMatch(/ready=\{typed\.trim\(\) === "DELETE"\}/);
    expect(account).toMatch(/APPLE_BILLING\.account/);
    expect(account).toMatch(/APPLE_BILLING\.manage/);
    expect(account).toMatch(/\{deleteLine \?/);
    expect(account).not.toMatch(/tone=/);
  });

  it("signing out everywhere, a guest's sign out, and stopping the test", () => {
    const everywhere = asks("app/settings/account/page.tsx");
    expect(everywhere).toHaveLength(1);
    expect(everywhere[0]).toMatch(/onYes=\{leaveEverywhere\}/);
    const guest = asks("components/settings/GuestSignOut.tsx");
    expect(guest).toHaveLength(1);
    // Signing out of a guest account deletes it: red, and the plan that keeps billing is named.
    expect(guest[0]).toMatch(/title="This guest account"/);
    expect(guest[0]).toMatch(/action="Delete and sign out"/);
    expect(guest[0]).toMatch(/APPLE_BILLING\.guest/);
    expect(guest[0]).not.toMatch(/tone=/);
    expect(read("app/tester/page.tsx")).toMatch(/<Confirm\b/);
  });

  it("an answer that comes once its sheet has been put away is still said, by the page it was over", () => {
    expect(read("app/settings/account/page.tsx")).toMatch(/\{stayed && !asking \? <p role="alert"/);
    expect(read("app/settings/data/page.tsx")).toMatch(/\{undeleted && asking !== "account" \? <p role="alert"/);
    const tester = read("app/tester/page.tsx");
    expect(tester).toMatch(/\{unstopped && !asking \? <p role="alert"/);
    expect(tester).toMatch(/if \(stopped && !asking\) \{\s*return \(\s*<main className="whole-page" data-no-tabs="">/);
    expect(tester).toMatch(/busy=\{stopping\} onClick=\{\(\) => setAsking\(true\)\}/);
  });

  it("the goodbye waits for them: nothing behind it to press by mistake, no clock on it, and one way on that forgets this visit", () => {
    const data = read("app/settings/data/page.tsx");
    expect(data).toMatch(/<main className="whole-page" data-no-tabs="">/);
    expect(read("app/globals.css")).toMatch(/:root:has\(\.whole-page\[data-no-tabs\]\) nav\.tabs \{ display: none; \}/);
    expect(data).not.toMatch(/setTimeout|router\.push/);
    expect(data).toMatch(/<a href="\/about" className=\{[^}]*\} data-tone=\{bills \? "quiet" : "go"\}>Back to the start<\/a>/);
  });

  it("nothing in Settings deletes, withdraws or signs out from the first press", () => {
    const data = read("app/settings/data/page.tsx");
    for (const call of ["deleteAllRecordings()", "withdrawAiConsent()", "deleteAccount("]) expect(data.split(call).length - 1, call).toBe(1);
    // Each of the three is called by the function its asking runs, and no key on the page runs one of those.
    expect(data).not.toMatch(/onClick=\{\(\) => (?:void )?(?:wipe|withdraw|runDelete)\(/);
    expect(read("app/settings/account/page.tsx")).not.toMatch(/onClick=\{\(\) => (?:void )?leaveEverywhere\(/);
  });
});
