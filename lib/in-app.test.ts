import { describe, expect, it } from "vitest";
import { GOOGLE_IN_BROWSER, inAppBrowser, inAppLine, socialBrowser } from "./in-app";

describe("the app inside another app's browser (#412)", () => {
  it("knows Instagram's browser, Vincent's", () => {
    const vincent =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 453.0.0.39.58 (iPhone17,1; iOS 26_5_2; en_AU; en; scale=3.00; 1206x2622; IAB)";
    expect(inAppBrowser(vincent)).toBe("Instagram");
  });

  it("knows Facebook's and TikTok's", () => {
    expect(inAppBrowser("Mozilla/5.0 (iPhone) Mobile/15E148 [FBAN/FBIOS;FBAV/450.0]")).toBe("Facebook");
    expect(inAppBrowser("Mozilla/5.0 (Linux; Android 14) musical_ly_2023")).toBe("TikTok");
  });

  it("knows Messenger's on both phones, never as Facebook", () => {
    const ios =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/MessengerForiOS;FBAV/458.0.0.41.109;FBBV/658745839;FBDV/iPhone16,2;FBMD/iPhone;FBSN/iOS;FBSV/18.7;FBSS/3;FBCR/;FBID/phone;FBLC/en_AU;FBOP/5]";
    const android =
      "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A.240805.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.6723.58 Mobile Safari/537.36 [FB_IAB/Orca-Android;FBAV/460.0.0.48.109;]";
    expect(inAppBrowser(ios)).toBe("Messenger");
    expect(inAppBrowser(android)).toBe("Messenger");
    expect(inAppLine(inAppBrowser(ios)!)).toMatch(/inside Messenger\./);
    // Facebook's own browser is still Facebook.
    expect(inAppBrowser("Mozilla/5.0 (Linux; Android 14; wv) Chrome/130.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/460.0.0.48.109;]")).toBe("Facebook");
  });

  it("leaves Safari, Chrome and the home-screen app alone", () => {
    expect(inAppBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Mobile/15E148 Safari/604.1")).toBeNull();
    expect(inAppBrowser("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36")).toBeNull();
    expect(inAppBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148")).toBeNull();
  });

  it("speaks plainly", () => {
    const s = inAppLine("Instagram");
    expect(s).not.toMatch(/—|–/);
    expect(s).not.toMatch(/\b(gym|workout|drill|rep|training)\b/i);
  });

  it("speaks plainly about Google too", () => {
    expect(GOOGLE_IN_BROWSER).not.toMatch(/—|–/);
    expect(GOOGLE_IN_BROWSER).not.toMatch(/\b(gym|workout|drill|reps?|training)\b/i);
    expect(GOOGLE_IN_BROWSER).not.toMatch(/App Store/);
  });
});

/*
 * The launch round (site audit F1): a visitor from a post lands in the
 * app's own browser, where Google refuses OAuth (disallowed_useragent),
 * so the sign-up screens offer email there. The strings below are the
 * ones the audit walked with (launch/site-audit.md, "User agents used":
 * HackerNoon's verbatim Instagram iOS sample, the others composed from
 * its fragments), plus the shell's own and the browsers that must never
 * be caught.
 */
const UA = {
  instagramIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/23F84 Instagram 444.0.0.31.65 (iPhone18,3; iOS 26_5_2; en_US; en; scale=3.00; 1206x2622; IABMV/1; 1047335181) NW/7 Safari/604.1",
  instagramAndroid:
    "Mozilla/5.0 (Linux; Android 15; K; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/141.0.0.0 Mobile Safari/537.36 Instagram 444.0.0.46.85 Android (35/15; 420dpi; 1080x2400; samsung; SM-S921B; e1q; qcom; en_AU; 812345678)",
  tiktokIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/23F84 Safari/604.1 musical_ly_46.4.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/en Region/AU isDarkMode/0 WKWebView/1 RevealType/Dialog BytedanceWebview/d8a21c6",
  tiktokAndroid:
    "Mozilla/5.0 (Linux; Android 15; K; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/141.0.0.0 Mobile Safari/537.36 trill_2024204030 JsSdk/1.0 NetType/WIFI Channel/googleplay AppName/musical_ly app_version/42.4.3 ByteLocale/en ByteFullLocale/en Region/AU AppId/1233 Spark/1.7.6 BytedanceWebview/d8a21c6",
  tiktokLite:
    "Mozilla/5.0 (Linux; Android 14; K; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 AppName/ultralite app_version/36.2.3 ByteLocale/en",
  facebookIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 26_6_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/23G93 Safari/604.1 [FBAN/FBIOS;FBAV/577.1.0.69.74;FBBV/1058113930;FBDV/iPhone18,2;FBMD/iPhone;FBSN/iOS;FBSV/26.6.1;FBSS/3;FBID/phone;FBLC/en_US;FBOP/5;FBRV/0]",
  facebookAndroid:
    "Mozilla/5.0 (Linux; Android 14; wv) Chrome/130.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/460.0.0.48.109;IABMV/1;]",
  messengerIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/MessengerForiOS;FBAV/458.0.0.41.109;FBBV/658745839;FBDV/iPhone16,2;FBMD/iPhone;FBSN/iOS;FBSV/18.7;FBSS/3;FBCR/;FBID/phone;FBLC/en_AU;FBOP/5]",
  snapchatIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Snapchat/13.60.0.48 (like Safari/8620.2.4.10.8, panda)",
  threadsIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Barcelona 359.0.0.27.109 (iPhone16,2; iOS 18_7; en_AU; en; scale=3.00; 1290x2796; 650541222)",
  linkedinIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.30.1234",
  xIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Twitter for iPhone/11.20",
  // The shell: WKWebView's own agent plus capacitor.config.ts appendUserAgent. No Safari/ token.
  shell10: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0",
  shell101: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0.1",
  safariIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1",
  chromeIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  firefoxIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/133.0 Mobile/15E148 Safari/605.1.15",
  chromeAndroid: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36",
  samsungAndroid: "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36",
  desktopChrome: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36",
  twitterbot: "Twitterbot/1.0",
} as const;

describe("another app's browser at sign-up (site audit F1)", () => {
  it("names each app the launch posts open in, on both phones", () => {
    expect(inAppBrowser(UA.instagramIos)).toBe("Instagram");
    expect(inAppBrowser(UA.instagramAndroid)).toBe("Instagram");
    expect(inAppBrowser(UA.tiktokIos)).toBe("TikTok");
    expect(inAppBrowser(UA.tiktokAndroid)).toBe("TikTok");
    expect(inAppBrowser(UA.tiktokLite)).toBe("TikTok");
    expect(inAppBrowser(UA.facebookIos)).toBe("Facebook");
    expect(inAppBrowser(UA.facebookAndroid)).toBe("Facebook");
    expect(inAppBrowser(UA.messengerIos)).toBe("Messenger");
    expect(inAppBrowser(UA.snapchatIos)).toBe("Snapchat");
  });

  it("names Threads, LinkedIn and X by their own marks", () => {
    expect(inAppBrowser(UA.threadsIos)).toBe("Threads");
    expect(inAppBrowser(UA.linkedinIos)).toBe("LinkedIn");
    expect(inAppBrowser(UA.xIos)).toBe("X");
  });

  it("names X's Android browser, whose agent ends in TwitterAndroid (review R2-3)", () => {
    const xAndroid =
      "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A.240805.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/127.0.6533.103 Mobile Safari/537.36 TwitterAndroid";
    expect(inAppBrowser(xAndroid)).toBe("X");
    expect(socialBrowser(xAndroid, false)).toBe("X");
    expect(inAppLine(inAppBrowser(xAndroid)!)).toMatch(/inside X\./);
    // The link previewer is still nobody's browser.
    expect(inAppBrowser("Twitterbot/1.0")).toBeNull();
    expect(inAppBrowser(UA.twitterbot)).toBeNull();
  });

  it("never catches the iPhone shell, 1.0 or 1.0.1", () => {
    expect(inAppBrowser(UA.shell10)).toBeNull();
    expect(inAppBrowser(UA.shell101)).toBeNull();
    expect(socialBrowser(UA.shell10, false)).toBeNull();
    expect(socialBrowser(UA.shell101, false)).toBeNull();
    // The bridge alone is enough, whatever the agent says.
    expect(socialBrowser(UA.instagramIos, true)).toBeNull();
    // Even a shell agent with another app's mark in it stays the shell.
    expect(socialBrowser(`${UA.instagramIos} EthosApp/1.0`, false)).toBeNull();
  });

  it("never catches a real browser", () => {
    for (const ua of [UA.safariIos, UA.chromeIos, UA.firefoxIos, UA.chromeAndroid, UA.samsungAndroid, UA.desktopChrome, UA.twitterbot]) {
      expect(inAppBrowser(ua)).toBeNull();
      expect(socialBrowser(ua, false)).toBeNull();
    }
    expect(socialBrowser("", false)).toBeNull();
    expect(socialBrowser(null, false)).toBeNull();
  });

  it("keeps Google off in the other embedded browsers Google refuses (review R1-7)", () => {
    const pinterestIos = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [Pinterest/iOS]";
    const pinterestAndroid = "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/122.0 Mobile Safari/537.36 [Pinterest/Android]";
    const lineIos = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.10.0";
    const wechatIos = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50(0x18003231) NetType/WIFI Language/en";
    const webView = "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/122.0 Mobile Safari/537.36";
    expect(socialBrowser(pinterestIos, false)).toBe("Pinterest");
    expect(socialBrowser(pinterestAndroid, false)).toBe("Pinterest");
    expect(socialBrowser(lineIos, false)).toBe("LINE");
    expect(socialBrowser(wechatIos, false)).toBe("WeChat");
    expect(socialBrowser(webView, false)).not.toBeNull();
    // A named app's WebView keeps its own name.
    expect(socialBrowser(UA.instagramAndroid, false)).toBe("Instagram");
    // The recording screen and the first touch name only the launch apps.
    for (const ua of [pinterestIos, lineIos, wechatIos, webView]) expect(inAppBrowser(ua)).toBeNull();
    // A future Android shell is a WebView too, and stays the shell.
    expect(socialBrowser(`${webView} EthosApp/2.0`, false)).toBeNull();
    expect(socialBrowser(webView, true)).toBeNull();
  });

  it("is the same answer the recording screen gets, in a browser", () => {
    for (const ua of [UA.instagramIos, UA.tiktokAndroid, UA.facebookIos, UA.messengerIos, UA.snapchatIos]) {
      expect(socialBrowser(ua, false)).toBe(inAppBrowser(ua));
    }
  });
});
