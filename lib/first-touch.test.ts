import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  FIRST_TOUCH_KEY,
  MAX_TAG,
  cleanTag,
  cleanTouch,
  firstTouchForAccount,
  keepsGoogleTouch,
  noteFirstTouch,
  readFirstTouch,
  touchFrom,
} from "./first-touch";

function fakeStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => Array.from(m.keys())[i] ?? null,
    get length() {
      return m.size;
    },
  } as Storage;
}

const IG =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/23F84 Instagram 444.0.0.31.65 (iPhone18,3; iOS 26_5_2; en_US; en; scale=3.00; 1206x2622; IABMV/1; 1047335181) NW/7 Safari/604.1";
const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1";
const SHELL = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0";
const TAGGED = "?utm_source=instagram&utm_medium=social&utm_campaign=bio&utm_content=p01&email=a%40b.com&utm_term=x";

/* Site audit F3: which platform and which post brought a sign-up, with the least kept. */
describe("where a web visitor came from (site audit F3)", () => {
  beforeEach(() => {
    (globalThis as { localStorage?: Storage }).localStorage = fakeStorage();
  });
  afterEach(() => {
    delete (globalThis as { localStorage?: Storage }).localStorage;
  });

  it("keeps the four campaign tags and the app, and nothing else from the address", () => {
    expect(touchFrom(TAGGED, IG, false)).toEqual({ source: "instagram", medium: "social", campaign: "bio", content: "p01", app: "Instagram" });
    expect(touchFrom(TAGGED, SAFARI, false)).toEqual({ source: "instagram", medium: "social", campaign: "bio", content: "p01" });
    expect(touchFrom("", IG, false)).toEqual({ app: "Instagram" });
    expect(touchFrom("?next=%2F", SAFARI, false)).toBeNull();
  });

  it("notes nothing in the iPhone shell, by its agent or its bridge", () => {
    expect(touchFrom(TAGGED, SHELL, false)).toBeNull();
    expect(touchFrom(TAGGED, IG, true)).toBeNull();
    noteFirstTouch(TAGGED, SHELL, false);
    expect(localStorage.getItem(FIRST_TOUCH_KEY)).toBeNull();
    localStorage.setItem(FIRST_TOUCH_KEY, JSON.stringify({ source: "tiktok" }));
    expect(firstTouchForAccount(SHELL, false)).toEqual({});
    expect(firstTouchForAccount(SAFARI, true)).toEqual({});
  });

  it("cuts a tag to a short word: lower case, letters, digits, - and _", () => {
    expect(cleanTag(" TikTok ")).toBe("tiktok");
    expect(cleanTag("me@mail.com")).toBe("memailcom");
    expect(cleanTag("p<script>01")).toBe("pscript01");
    expect(cleanTag("x".repeat(90))).toHaveLength(MAX_TAG);
    expect(cleanTag("!!!")).toBeNull();
    expect(cleanTag(7)).toBeNull();
    expect(cleanTouch({ source: "ig", app: "Insta gram", extra: "no" })).toEqual({ source: "ig" });
    expect(cleanTouch({})).toBeNull();
  });

  it("is the first touch: written once, never over", () => {
    noteFirstTouch("?utm_source=tiktok&utm_content=p03", SAFARI, false);
    noteFirstTouch(TAGGED, IG, false);
    expect(readFirstTouch()).toEqual({ source: "tiktok", content: "p03" });
    expect(firstTouchForAccount(SAFARI, false)).toEqual({ first_touch: { source: "tiktok", content: "p03" } });
  });

  it("gives a sign-up nothing when this browser noted nothing", () => {
    noteFirstTouch("", SAFARI, false);
    expect(localStorage.getItem(FIRST_TOUCH_KEY)).toBeNull();
    expect(firstTouchForAccount(SAFARI, false)).toEqual({});
    localStorage.setItem(FIRST_TOUCH_KEY, "{broken");
    expect(firstTouchForAccount(SAFARI, false)).toEqual({});
  });

  /*
   * Site review final F3: what Privacy's "Where you came from" has to
   * describe. The visit kept is the first that has a tag or an app's
   * browser, which is not always the first visit (an untagged one in
   * Safari notes nothing) and not always the first tagged one (an
   * untagged one inside Instagram is noted, and holds).
   */
  it("keeps the first visit that has a tag or an app's browser, and only that one", () => {
    noteFirstTouch("", SAFARI, false);
    noteFirstTouch("?utm_source=tiktok&utm_content=p07", SAFARI, false);
    expect(readFirstTouch()).toEqual({ source: "tiktok", content: "p07" });

    localStorage.clear();
    noteFirstTouch("", IG, false);
    noteFirstTouch("?utm_source=tiktok&utm_content=p07", SAFARI, false);
    expect(readFirstTouch()).toEqual({ app: "Instagram" });
  });
});

/*
 * Review R2-2: a Google sign-up keeps the first touch through one write
 * at /auth/callback. Only a Google account made by that return: an older
 * account's Google sign-in is another visit, and its first touch was
 * kept (or not) when it was made.
 */
describe("which Google return keeps the first touch (review R2-2)", () => {
  const made = { fresh: true, google: true, resent: false };

  it("a Google account made just now", () => {
    expect(keepsGoogleTouch(made)).toBe(true);
  });

  it("never an older account's Google sign-in", () => {
    expect(keepsGoogleTouch({ ...made, fresh: false })).toBe(false);
  });

  it("never an email link: its sign-up kept the touch at signUp", () => {
    expect(keepsGoogleTouch({ ...made, google: false })).toBe(false);
  });

  it("never a resent link opened in Google's tab", () => {
    expect(keepsGoogleTouch({ ...made, resent: true })).toBe(false);
  });
});
