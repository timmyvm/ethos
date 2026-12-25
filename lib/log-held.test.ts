import { describe, expect, it, vi } from "vitest";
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
    expect(wentWrong("Your Log")).toEqual({ title: "Your Log didn’t load", body: "Your recordings are safe." });
    expect(wentWrong("The Shop", "coins").body).toBe("Your coins are safe.");
    /* or whatever is true of that page */
    expect(wentWrong("Your plan", "Nothing about it has changed.").body).toBe("Nothing about it has changed.");
  });
  it("is a page waiting for a signal where the phone has none, and never blames a server", () => {
    vi.stubGlobal("navigator", { onLine: false });
    expect(wentWrong("The Shop")).toEqual({ title: "The Shop needs a signal", body: "It opens by itself when you’re online." });
    expect(wentWrong("Your coins").title).toBe("Your coins need a signal");
    vi.unstubAllGlobals();
    expect(JSON.stringify(wentWrong("Your Log"))).not.toMatch(/server/i);
  });
});
