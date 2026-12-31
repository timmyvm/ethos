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
  const LEAVING = "components/settings/Leaving.tsx", DATA = "app/settings/data/page.tsx";
  /** Each asking, from its title to what it does. */
  const asks = (f: string) => read(f).split(/<Confirm\n|<RedRow\b/).slice(1).map((s) => (s.includes("onClose=") ? s.slice(0, s.indexOf("onClose=")) : s));

  it("an account is deleted by one row, which asks at once wherever it stands, has it typed out and says what becomes of a plan", () => {
    const src = read(LEAVING);
    expect(src.match(/<RedRow /g)).toHaveLength(2);
    const [del] = asks(LEAVING).filter((s) => s.includes('title="Delete your account?"'));
    expect(del).toMatch(/action="Delete everything"/);
    expect(del).toMatch(/ready=\{typed\.trim\(\) === "DELETE"\}/);
    expect(del).toMatch(/\{planLine \?/);
    // An App Store plan goes on being billed by Apple, and it is said before they delete, with the way to it (App Review 3.1.2).
    expect(del).toMatch(/stays=\{apple \? <KeepsBilling line=\{APPLE_BILLING\.account\} \/> : undefined\}/);
    expect(src).toMatch(/onClick=\{\(\) => void openAppleSubscriptions\(true\)\} className="text-link">\{APPLE_BILLING\.manage\}/);
    // It is the last row of the page about the account and of the page about what is kept (App Review 5.1.1(v)): the same row, and never a way to another page.
    expect(src).toMatch(/<DeleteAccount onGone=\{onGone\} \/>/);
    expect(read(DATA)).toMatch(/account\.guestLogin \? <GuestLeaving>Delete everything here<\/GuestLeaving> : <DeleteAccount onGone=\{setGone\} asked=\{came\} \/>/);
    expect(read(DATA)).not.toMatch(/href="\/settings\/account"/);
  });

  it("signing out everywhere, a guest's sign out, and stopping the test", () => {
    const [everywhere] = asks(LEAVING).filter((s) => s.includes('title="Sign out everywhere?"'));
    expect(everywhere).toMatch(/onYes=\{everywhere\}/);
    expect(everywhere).toMatch(/tone="go"/);
    // Signing out of a guest account deletes it: it is red, it says so on the row and on the key, and the plan that keeps billing is named.
    const [guest] = asks(LEAVING).filter((s) => s.includes("This guest account, and every recording on it."));
    expect(read(LEAVING)).toMatch(/<RedRow look="settings-guest-out"[^>]*onPress=\{\(\) => void ask\(\)\}>\{children\}<\/RedRow>/);
    expect(read(LEAVING)).toMatch(/GuestLeaving\(\{ children = "Sign out and delete it all"[,\s}]/);
    // Where it is the whole of a page it is that page's one key, red, in the same words, and it asks the same way.
    expect(read(LEAVING)).toMatch(/<Key tone="bad" data-look="settings-guest-out"[^>]*onClick=\{\(\) => void ask\(\)\}>\{children\}<\/Key>/);
    expect(guest).toMatch(/action="Delete it and sign out"/);
    expect(guest).toMatch(/APPLE_BILLING\.guest/);
    expect(guest).not.toMatch(/tone=/);
    expect(read("app/tester/page.tsx")).toMatch(/<Confirm\b/);
  });

  it("deleting recordings has the number they are about to lose on the row and over the sheet, and withdrawing the yes is not red", () => {
    const data = read(DATA);
    for (const says of ["Delete every recording?", "Delete your one recording?", "Delete all ${recordings(count)}?"]) expect(data).toContain(says);
    expect(data).toMatch(/stays: "Your account, coins, points and saved phrases\."/);
    const [withdraw] = asks(DATA).filter((s) => s.includes('title="Take back your yes?"'));
    expect(withdraw).toMatch(/tone="go"/);
    expect(withdraw).toMatch(/onYes=\{withdraw\}/);
  });

  it("an answer that comes once its sheet has been put away is still said, by the page it was over", () => {
    const leaving = read(LEAVING);
    expect(leaving).toMatch(/\{stayed && !asking \? <p role="alert"/);
    expect(leaving).toMatch(/\{undeleted && !asking \? <p role="alert"/);
    expect(read(DATA)).toMatch(/\{wiped \? <p role=\{wiped\.wrong \? "alert" : "status"\}/);
    expect(read("app/tester/page.tsx")).toMatch(/\{unstopped && !asking \? <p role="alert"/);
  });

  it("the goodbye waits for them: nothing behind it to press by mistake, no clock on it, and one way on that forgets this visit", () => {
    const leaving = read(LEAVING), gone = leaving.slice(leaving.indexOf("export function AllGone"));
    expect(gone).toMatch(/<main className="whole-page[^"]*" data-no-tabs="">/);
    expect(read("app/globals.css")).toMatch(/:root:has\(\.whole-page\[data-no-tabs\]\) nav\.tabs \{ display: none; \}/);
    expect(gone).not.toMatch(/setTimeout|router\.push|<Link/);
    expect(gone).toMatch(/<a href="\/welcome" className="key" data-tone=\{tone\}>Start again<\/a>/);
    for (const f of ["app/settings/account/page.tsx", DATA]) expect(read(f), f).toMatch(/<AllGone /);
  });

  it("nothing in Settings deletes, withdraws or signs out everywhere from the first press", () => {
    const data = read(DATA), leaving = read(LEAVING);
    for (const [src, call] of [[data, "deleteAllRecordings()"], [data, "withdrawAiConsent()"], [data, "deleteAccount("], [leaving, "deleteAccount("], [leaving, "signOutEverywhere()"], [leaving, "signOutGuest()"]] as const) expect(src.split(call).length - 1, call).toBe(1);
    // Each is called by the function its asking runs, and nothing on either page runs one of those from a press.
    expect(data).not.toMatch(/onClick=\{\(\) => (?:void )?(?:wipe|withdraw|everything)\(/);
    expect(leaving).not.toMatch(/onClick=\{\(\) => (?:void )?everywhere\(/);
  });
});
