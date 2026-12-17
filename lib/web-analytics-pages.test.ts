import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { analyticsUrl } from "./web-analytics";

/*
 * Review R2-2: Privacy and What Ethos keeps name Vercel Web Analytics
 * only on a build that loads it. The switch is a Vercel variable that
 * comes with no code review, so both pages are drawn here as the server
 * draws them, on a build with the switch off and one with it on.
 */

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push() {}, replace() {}, back() {}, prefetch() {} }),
  usePathname: () => "/privacy",
  useParams: () => ({}),
}));

const VISITS = "Vercel Web Analytics counts visits to each page";

/** The two pages and the rows, drawn on a build whose switch is `flag`. */
async function drawn(flag: string | undefined) {
  vi.resetModules();
  if (flag === undefined) vi.stubEnv("NEXT_PUBLIC_WEB_ANALYTICS", undefined as unknown as string);
  else vi.stubEnv("NEXT_PUBLIC_WEB_ANALYTICS", flag);
  const { default: Privacy } = await import("@/app/(marketing)/privacy/page");
  const { default: Stored } = await import("@/app/settings/data/stored/page");
  const { STORED } = await import("@/content/settings-help");
  const text = (el: Parameters<typeof createElement>[0]) =>
    renderToString(createElement(el as never))
      .replace(/<!-- -->/g, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/&#x27;|&#39;/g, "'")
      .replace(/&amp;/g, "&")
      .replace(/\s+/g, " ");
  return { privacy: text(Privacy), stored: text(Stored), vercel: STORED.services.find((s) => s.label === "Vercel")?.note };
}

describe("Web Analytics named only where it runs (site audit F3, review R2-2)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("switch off: Privacy and What Ethos keeps say nothing of visit counts", async () => {
    for (const flag of [undefined, "", "0"]) {
      const { privacy, stored, vercel } = await drawn(flag);
      expect(privacy, String(flag)).toContain("Vercel Speed Insights measures how fast each page loads");
      expect(privacy, String(flag)).not.toContain("Web Analytics");
      expect(privacy, String(flag)).not.toContain("visit counts");
      expect(privacy, String(flag)).toContain("and Vercel (hosting, with standard server logs and page load timings).");
      expect(vercel, String(flag)).toBe("Runs the app.");
      expect(stored, String(flag)).toContain("Runs the app.");
      expect(stored, String(flag)).not.toContain("counts page visits");
    }
  });

  it("switch on: both say so, Privacy twice and the Vercel row once", async () => {
    // Every address it hears keeps the link's campaign tag (lib/web-analytics.ts analyticsUrl), so the sentence names it (review R3-3).
    expect(analyticsUrl("https://speakethos.com/welcome?utm_campaign=p01&email=a%40b.co")).toBe("https://speakethos.com/welcome?utm_campaign=p01");
    const { privacy, stored, vercel } = await drawn("1");
    expect(privacy).toContain(
      `${VISITS}, with the site and campaign tag that sent you, your country, browser, operating system and device type, also without cookies.`
    );
    expect(privacy).toContain("page load timings, and visit counts on the web).");
    expect(vercel).toBe("Runs the app, and counts page visits on the web.");
    expect(stored).toContain("Runs the app, and counts page visits on the web.");
  });

  it("names where a visitor came from on every build, and the walk in the link", async () => {
    for (const flag of [undefined, "1"]) {
      const { privacy, stored } = await drawn(flag);
      expect(privacy).toContain("Where you came from.");
      expect(privacy).toContain("the email that confirms a new account carries them in its link");
      expect(stored).toContain("Where you came from");
    }
  });

  // Site review final F3: the visit kept is the first with a tag or an app's browser (lib/first-touch.test.ts), not the first visit.
  it("says which visit's tag is kept, as lib/first-touch.ts keeps it", async () => {
    const { privacy } = await drawn(undefined);
    expect(privacy).not.toContain("first brought you");
    expect(privacy).toContain(
      "Where you came from. On the web only: the campaign tag on the link that brought you (the utm part of the address), and the app whose browser opened it, such as Instagram or TikTok. Your device notes them the first time it sees either, and an account made there keeps them, so we can count which posts bring people to Ethos. The iPhone app notes neither."
    );
    expect(privacy).toContain("Last updated 17 December 2026");
  });
});
