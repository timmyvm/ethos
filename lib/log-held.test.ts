import { describe, expect, it } from "vitest";
import { wentWrong } from "./log-held";
import { readFailure } from "./load";
import { curly } from "./typeset";

describe("a read that did not come", () => {
  it("is said in the app's own words, with the marks the rest of the page has", () => {
    const [ours, app] = [wentWrong("Your Log"), readFailure("Your Log")];
    expect(ours).toEqual({ title: curly(app.title), body: curly(app.body) });
    expect(ours.title + ours.body).not.toContain("'");
  });
  it("says that what they would worry about is safe: recordings, or their coins in the Shop", () => {
    expect(wentWrong("Your Log").body).toBe("The server didn’t answer. Your recordings are safe.");
    expect(wentWrong("The Shop", "coins").body).toBe("The server didn’t answer. Your coins are safe.");
  });
});
