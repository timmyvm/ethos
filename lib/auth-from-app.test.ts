import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ItsYours } from "@/components/auth/ItsYours";
import { waysOn } from "@/components/auth/Landed";
import { FROM_APP_COPY, backToApp, fromAppLink, markFromApp, withNext } from "./auth";
import { appAddress } from "./native";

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

  /* read in Safari on the phone that has the app, or on a computer, or (never, before Universal Links) in the app */
  const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1";
  const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15";
  const read = (userAgent: string, maxTouchPoints = 0) => vi.stubGlobal("navigator", { userAgent, maxTouchPoints });
  afterEach(() => vi.unstubAllGlobals());

  it("goes back to the app where there can be one, and carries on where it is where there cannot", () => {
    expect(appAddress(IPHONE)).toBe("com.speakethos.app://");
    /* an iPad's Safari says it is a Mac, and has fingers on it */
    expect(appAddress(MAC, 5)).toBe("com.speakethos.app://");
    expect(appAddress(MAC)).toBeNull();
    expect(appAddress("Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/143.0 Mobile Safari/537.36")).toBeNull();
    const today = { href: "/", label: "On to Today" };
    read(IPHONE, 5);
    expect(waysOn(backToApp("?first=1&from=app"), today)).toEqual({ action: { href: "com.speakethos.app://", label: "Open the app" }, quiet: { href: "/", label: "Carry on here" } });
    read(MAC);
    expect(waysOn(backToApp("?first=1&from=app"), today)).toEqual({ action: { href: "/", label: "Carry on here" } });
    /* and a letter the web sent, or one read in the app, has nowhere else to go */
    expect(waysOn(backToApp("?first=1"), today)).toEqual({ action: today });
    vi.stubGlobal("window", { Capacitor: { isNativePlatform: () => true } });
    expect(backToApp("?first=1&from=app")).toBeNull();
  });

  it("says where what they recorded is waiting, and its key is the app and not a page of ours", () => {
    const page = (outside: ReturnType<typeof backToApp>) => renderToStaticMarkup(createElement(ItsYours, { email: "sam@example.com", theirs: null, onward: { href: "/", label: "On to Today" }, outside }));
    const app = page({ app: "com.speakethos.app://" });
    /* as it is read: each sentence is a piece of its own (components/auth/Sentences.tsx) */
    expect(app.replace(/<\/?span[^>]*>/g, "")).toContain("Everything you’ve said is waiting in the app. Sign in there with the password you just picked.");
    /* a scheme with dots in it is a way out of the page, never the router's */
    expect(app).toMatch(/<a href="com\.speakethos\.app:\/\/"[^>]*>Open the app<\/a>/);
    expect(page({ app: null })).toMatch(/Sign in to the app with .*sam.*and that password, and everything you’ve said is there\./);
    expect(page(null)).toMatch(/Sign in with .*sam.*on any device, and everything you’ve said is there\./);
  });

  it("says what to do in Safari: a title with no stop, one line", () => {
    expect(FROM_APP_COPY.title).toBe("You’re confirmed");
    expect(FROM_APP_COPY.title).not.toMatch(/\.$/);
    expect(FROM_APP_COPY.line).toBe("Now open the Ethos app and sign in.");
  });
});
