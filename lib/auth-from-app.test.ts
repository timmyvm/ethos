import { describe, expect, it } from "vitest";
import { FROM_APP_COPY, fromAppLink, markFromApp, withNext } from "./auth";

/*
 * A confirmation link sent from the iPhone app (plan C2, audit S2): Mail
 * opens it in Safari, so the link says it came from the app, and the
 * callback there says to open the app and sign in.
 */
describe("a link sent from the app", () => {
  it("is marked only when it was sent from the app", () => {
    expect(markFromApp("/auth/callback", true)).toBe("/auth/callback?from=app");
    expect(markFromApp(withNext("/auth/callback", "/practice"), true)).toBe("/auth/callback?next=%2Fpractice&from=app");
    expect(markFromApp("/auth/callback?resent=1", true)).toBe("/auth/callback?resent=1&from=app");
    expect(markFromApp("/auth/callback", false)).toBe("/auth/callback");
  });

  it("is read back off the callback's query", () => {
    expect(fromAppLink("?from=app")).toBe(true);
    expect(fromAppLink("?next=%2F&from=app")).toBe(true);
    expect(fromAppLink("?from=web")).toBe(false);
    expect(fromAppLink("")).toBe(false);
    expect(fromAppLink(null)).toBe(false);
  });

  it("says what to do in Safari: a title with no stop, one line", () => {
    expect(FROM_APP_COPY.title).toBe("You're confirmed");
    expect(FROM_APP_COPY.title).not.toMatch(/\.$/);
    expect(FROM_APP_COPY.line).toBe("Now open the Ethos app and sign in.");
  });
});
