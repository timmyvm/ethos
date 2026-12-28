import { describe, expect, it } from "vitest";
import { browserFamily, micBar, permissionSteps, type BrowserFamily } from "./permission-help";

/** All of what one of them is told, first and last. */
const told = (family: BrowserFamily, video: boolean, phone = false): string => { const { steps, more } = permissionSteps(family, video, phone); return [...steps, ...more].join(" "); };

const UA = {
  iphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  macSafari:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
  chrome:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  edge: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0",
  firefox:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:127.0) Gecko/20100101 Firefox/127.0",
};

describe("browserFamily", () => {
  it("tells the families apart by their tells", () => {
    expect(browserFamily(UA.iphone)).toBe("ios-safari");
    expect(browserFamily(UA.macSafari)).toBe("safari");
    expect(browserFamily(UA.chrome)).toBe("chromium");
    expect(browserFamily(UA.edge)).toBe("chromium");
    expect(browserFamily(UA.firefox)).toBe("firefox");
    expect(browserFamily("curl/8.0")).toBe("unknown");
  });
});

describe("another browser on an iPhone", () => {
  it("has a bar of its own, so nobody is sent to press one of Safari's", () => {
    for (const name of ["CriOS/126.0.0.0", "FxiOS/127.0", "EdgiOS/126.0", "DuckDuckGo/7"]) {
      const family = browserFamily(UA.iphone.replace("Version/17.5", name));
      expect(family, name).toBe("ios-other");
      expect(micBar(family)).toBeNull();
      expect(told(family, false)).toMatch(/Apps, then the browser you’re in/);
    }
    expect(browserFamily(UA.iphone.replace("Version/17.5", "CriOS/126.0.0.0"), true)).toBe("ios-installed");
  });
});

/* "You told me to press it. The proper steps are there, and good, but only after you have failed twice." (somebody with a small old iPhone, 25 Dec) */
describe("the steps, from the start", () => {
  const all: BrowserFamily[] = ["ios-safari", "ios-other", "ios-installed", "ios-app", "safari", "firefox", "chromium", "unknown"];
  it("has the first of them drawn where that browser has a bar, and a phone's own where it is on one", () => {
    expect(all.filter((f) => micBar(f))).toEqual(["ios-safari", "safari", "firefox", "chromium"]);
    expect(micBar("chromium", true)).toBe("chrome-phone");
  });
  it("is two or three that do it, and what else it can be waits until it is still blocked", () => {
    for (const f of all) for (const phone of [false, true]) {
      const { steps, more } = permissionSteps(f, false, phone);
      expect(steps.length, f).toBeGreaterThanOrEqual(2);
      expect(steps.length, f).toBeLessThanOrEqual(3);
      for (const step of steps) expect(step.length, step).toBeLessThan(70);
      expect(steps.join(" "), f).not.toMatch(/\bIf it\b|Still blocked/);
      for (const step of more) expect(step, f).toMatch(/^(If it|Still blocked)/);
      expect(more.length > 0, f).toBe(f !== "ios-app");
    }
  });
  it("never says to press what is only drawn here, nor what the key under it says", () => {
    for (const f of all) for (const phone of [false, true]) expect(told(f, false, phone)).not.toMatch(/\b[Pp]ress\b|check again|Come back/);
  });
  it("speaks of a tap on a phone and a click on a computer", () => {
    expect(told("chromium", false, true)).toMatch(/^Tap the icon/);
    expect(told("chromium", false)).toMatch(/^Click the icon/);
  });
});

describe("an iPhone running Ethos from its Home Screen (#440)", () => {
  it("is its own family: there is no address bar to send anyone to", () => {
    expect(browserFamily(UA.iphone, true)).toBe("ios-installed");
    expect(browserFamily(UA.iphone, false)).toBe("ios-safari");
    // Only an iPhone or iPad: an installed desktop app keeps its browser's steps.
    expect(browserFamily(UA.chrome, true)).toBe("chromium");
  });

  it("is told to open the app again, never to find a button in a bar it does not have", () => {
    const { steps } = permissionSteps("ios-installed", false);
    const all = told("ios-installed", false);
    expect(all).not.toMatch(/address bar|aA|Website Settings|puzzle/);
    expect(steps[0]).toMatch(/Close Ethos/);
    expect(all).toMatch(/Open Ethos again/);
    expect(all).toMatch(/Tap Allow/);
    expect(all).toMatch(/Settings app → Apps → Safari → Microphone/);
    /* and by the name the key has */
    expect(all).toMatch(/tap Talk/);
    expect(told("ios-installed", true)).toMatch(/Camera/);
  });

  it("keeps the copy rules", () => {
    for (const video of [false, true]) {
      const { steps, more } = permissionSteps("ios-installed", video);
      for (const step of [...steps, ...more]) {
        expect(step).not.toMatch(/—|–/);
        expect(step.length).toBeLessThan(110);
      }
    }
  });
});

describe("permissionSteps", () => {
  it("every family gets concrete steps, never an empty shrug", () => {
    for (const f of [
      "ios-safari",
      "safari",
      "firefox",
      "chromium",
      "unknown",
    ] as const) {
      expect(told(f, false)).toContain("Microphone");
    }
  });

  it("names the camera too when video mode asked for it", () => {
    expect(told("chromium", true)).toContain("Camera");
  });
});

describe("the iPhone app (#570)", () => {
  const app = `${UA.iphone.replace(/ Version\/[\d.]+| Safari\/[\d.]+/g, "")} EthosApp/1.0`;

  it("is its own family, read off the app's user agent, Home Screen or not", () => {
    expect(browserFamily(app)).toBe("ios-app");
    expect(browserFamily(app, true)).toBe("ios-app");
    expect(browserFamily(UA.iphone)).toBe("ios-safari");
  });

  it("is sent to the phone's Settings under Ethos, never to Safari's", () => {
    const voice = told("ios-app", false);
    expect(voice).toMatch(/Settings app/);
    expect(voice).toMatch(/Apps, then Ethos/);
    expect(voice).not.toMatch(/Safari|address bar|aA/);
    expect(told("ios-app", true)).toMatch(/Microphone and Camera/);
  });
});
