import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { analyticsUrl, loadsWebAnalytics, vitalsEvent, webAnalyticsOn } from "./web-analytics";

const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1";
const SHELL = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0.1";

/* Site audit F3: page visits by Vercel Web Analytics, off by default, web only. */
describe("Vercel Web Analytics (site audit F3)", () => {
  it("is off unless the switch says 1", () => {
    expect(webAnalyticsOn(undefined)).toBe(false);
    expect(webAnalyticsOn("")).toBe(false);
    expect(webAnalyticsOn("true")).toBe(false);
    expect(webAnalyticsOn("0")).toBe(false);
    expect(webAnalyticsOn(" 1 ")).toBe(true);
  });

  it("loads in a browser only, never in the iPhone shell", () => {
    expect(loadsWebAnalytics(SAFARI, false, "1")).toBe(true);
    expect(loadsWebAnalytics(SHELL, false, "1")).toBe(false);
    expect(loadsWebAnalytics(SAFARI, true, "1")).toBe(false);
    expect(loadsWebAnalytics(SAFARI, false, undefined)).toBe(false);
  });

  it("sends a page's path and campaign tags, never an email, a walk or a token", () => {
    expect(analyticsUrl("https://speakethos.com/welcome?utm_source=tiktok&utm_medium=social&utm_campaign=p01&fbclid=abc")).toBe(
      "https://speakethos.com/welcome?utm_source=tiktok&utm_medium=social&utm_campaign=p01"
    );
    expect(analyticsUrl("https://speakethos.com/signin?email=sam%40mail.com")).toBe("https://speakethos.com/signin");
    expect(analyticsUrl("https://speakethos.com/auth/callback?next=%2F&walk=eyJ2IjoxfQ#access_token=secret")).toBe(
      "https://speakethos.com/auth/callback"
    );
    expect(analyticsUrl("/about?x=1#top")).toBe("/about");
  });

  it("cuts Speed Insights' vitals the same way (review R1-4)", () => {
    expect(vitalsEvent({ type: "vital" as const, url: "https://speakethos.com/auth/callback?walk=eyJ2IjoxfQ&next=%2F", route: "/auth/callback" })).toEqual({
      type: "vital",
      url: "https://speakethos.com/auth/callback",
      route: "/auth/callback",
    });
    expect(vitalsEvent({ type: "vital" as const, url: "https://speakethos.com/signin?email=sam%40mail.com&utm_source=tiktok" }).url).toBe(
      "https://speakethos.com/signin?utm_source=tiktok"
    );
    // The layout renders Speed Insights only through the cut.
    const layout = readFileSync("app/layout.tsx", "utf8");
    expect(layout).not.toMatch(/<SpeedInsights\b/);
    expect(layout).toMatch(/<SpeedVitals \/>/);
    expect(readFileSync("components/SpeedVitals.tsx", "utf8")).toMatch(/<SpeedInsights beforeSend=\{vitalsEvent\} \/>/);
  });
});
