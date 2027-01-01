import type { Metadata, Viewport } from "next";
import { Lexend } from "next/font/google";
import localFont from "next/font/local";
import { CommandMenu } from "@/components/CommandMenu";
import { Nav } from "@/components/Nav";
import { PageTransition } from "@/components/PageTransition";
import { DeleteOwed } from "@/components/DeleteOwed";
import { OutboxRetry } from "@/components/OutboxRetry";
import { TesterLayer } from "@/components/tester/TesterLayer";
import { AccountGate } from "@/components/AccountGate";
import { BringGuest } from "@/components/BringGuest";
import { EmailWatch } from "@/components/EmailWatch";
import { AuthNote } from "@/components/LazyAuthNote";
import { ServiceWorker } from "@/components/ServiceWorker";
import { ThemeSync } from "@/components/Theme";
// From a plain module, never a "use client" one: see lib/theme-boot.ts.
import { themeBootScript } from "@/lib/theme-boot";
import { wornBootScript } from "@/components/demos/wear/boot";
import { textSizeBootScript, VIEWPORT_PLAIN } from "@/lib/text-size";
import { graphicsBootScript } from "@/lib/graphics";
import { googleTakenBootScript } from "@/lib/google-taken";
import { GoogleTakenSwitch } from "@/components/GoogleTakenSwitch";
import { Splash, splashBootScript } from "@/components/Splash";
import { firstRunBootScript, walkBootScript } from "@/lib/walk-boot";
import { SplashLift } from "@/components/SplashLift";
import { NativeShell } from "@/components/NativeShell";
import { SoundUnlock } from "@/components/SoundUnlock";
import { PressRoot } from "@/components/press/PressRoot";
import { pressBootScript } from "@/lib/press-boot";
import { SpeedVitals } from "@/components/SpeedVitals";
import { WebAttribution } from "@/components/WebAttribution";
import { OG_BASE, OG_IMAGE } from "@/lib/og";
import "./globals.css";
/* each screen's own look, after the stylesheet it stands on, in the order they are met. The Shop's is with the Shop (app/shop/page.tsx): nothing else wears any of it */
import "./look/front.css";
import "./look/today.css";
import "./look/recorder.css";
import "./look/result.css";
import "./look/games.css";
import "./look/log.css";
import "./look/you.css";
import "./look/lessons.css";
import "./look/say.css";
import "./look/settings.css";

/*
 * The face — Lexend (DECISIONS #557, Timothy's pick from ten set on the
 * real app): one family for the numbers, the UI and Demos's voice.
 * Variable, so every weight the scale names is a real one. It was
 * drawn for reading ease, wide and open; globals.css maps both roles,
 * display and body, to it.
 */
const lexend = Lexend({
  subsets: ["latin"],
  variable: "--font-lexend",
});

/*
 * Lexend ships no tabular figures, and a number that changes in place
 * must not reflow as its digits change. Ethos Digits is Lexend's own
 * ten figures with each one centred on the widest one's advance, one
 * file per weight (scripts/build-digits.py; OFL, app/fonts/OFL-Lexend.txt).
 * Only the digits: everything else falls through to Lexend. globals.css
 * puts it in front wherever `tabular-nums` asks for fixed figures.
 */
const digits = localFont({
  src: [
    { path: "./fonts/ethos-digits-300.woff2", weight: "300", style: "normal" },
    { path: "./fonts/ethos-digits-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/ethos-digits-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/ethos-digits-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/ethos-digits-700.woff2", weight: "700", style: "normal" },
    { path: "./fonts/ethos-digits-800.woff2", weight: "800", style: "normal" },
    { path: "./fonts/ethos-digits-900.woff2", weight: "900", style: "normal" },
  ],
  variable: "--font-digits",
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0030-0039" }],
});

export const metadata: Metadata = {
  // §8 — the acquisition line goes anywhere a stranger meets Ethos
  // first. Clarity converts at zero awareness.
  metadataBase: new URL("https://speakethos.com"),
  title: "Ethos: speaking practice that counts your ums",
  description: "Talk for a minute. Ethos counts your ums, your pauses and your pace, and shows you where each one was.",
  icons: { apple: "/apple-touch-icon.png" },
  /* Every segment spreads the same base under its own title (lib/og.ts),
     so each page's link card keeps the picture. */
  openGraph: {
    ...OG_BASE,
    url: "/",
    title: "Ethos: speaking practice that counts your ums",
    description: "Talk for a minute. Ethos counts your ums, your pauses and your pace, and shows you where each one was.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Ethos: speaking practice that counts your ums",
    description: "Talk for a minute. Ethos counts your ums, your pauses and your pace, and shows you where each one was.",
    images: [{ url: OG_IMAGE.url, alt: OG_IMAGE.alt }],
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  /*
   * No viewport tag from Next (#451): `width` and `initialScale` are
   * named and left undefined, which overrides Next's defaults with
   * nothing, and a viewport with nothing in it is not rendered. The
   * page's one viewport tag is written by the head's first script
   * (lib/text-size.ts), which is where an iPhone's text size is
   * followed. It cannot be Next's: Next re-inserts its tag on every
   * client navigation, and the last viewport tag in the head wins.
   * `viewport-fit=cover` lives in that tag now (today-14: without cover,
   * iOS resolves every env(safe-area-inset-*) to 0).
   */
  width: undefined,
  initialScale: undefined,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    /* No theme attribute from the server: with the OS back in the answer
       (#286) only the browser knows it, and a guess here would be a
       wrong first paint half the time. */
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* First: the page's one viewport tag, at the scale this phone's
            text size asks for (#451). Before anything is laid out. */}
        <script dangerouslySetInnerHTML={{ __html: textSizeBootScript }} />
        <noscript>
          <meta name="viewport" content={VIEWPORT_PLAIN} />
        </noscript>
        {/* Before paint, or a dark-mode user gets a white flash. */}
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        {/* And what they bought Demos to wear, which the server cannot know. */}
        <script dangerouslySetInnerHTML={{ __html: wornBootScript }} />
        {/* After the theme's: lite graphics (#412), from the first paint
            of the page a crash reloads. */}
        <script dangerouslySetInnerHTML={{ __html: graphicsBootScript }} />
        {/* The press, before the page's own code is here (DESIGN.md, the press). */}
        <script dangerouslySetInnerHTML={{ __html: pressBootScript }} />
        {/* And whether this open is Google saying the account already
            has Ethos (#414), before a redirect drops the fragment. */}
        <script dangerouslySetInnerHTML={{ __html: googleTakenBootScript }} />
        {/* A phone that has never opened Ethos goes to the first run before
            Today's code loads (#508); before the splash's script, so the
            splash plays on the landing, not on the way to it. */}
        <script dangerouslySetInnerHTML={{ __html: firstRunBootScript }} />
        {/* Also before paint: whether this open gets the splash. */}
        <script dangerouslySetInnerHTML={{ __html: splashBootScript }} />
        {/* And on /welcome, whether the server's door is this walk's
            first frame or stays hidden for one that resumes (#508). */}
        <script dangerouslySetInnerHTML={{ __html: walkBootScript }} />
      </head>
      <body
        className={`${lexend.variable} ${digits.variable} antialiased`}
      >
        {/* First in the body, so it is in the very first paint. */}
        <Splash />
        {/* The kit's app-wide tap, route and hidden page (plan 5.2):
            before the page, so a route change silences the last screen
            before the new one lays its first sound. Renders nothing. */}
        <SoundUnlock />
        {/* Everything pressable goes down under a finger, and is felt there. */}
        <PressRoot />
        <div className="mx-auto min-h-dvh max-w-[var(--app)]">
          <PageTransition>{children}</PageTransition>
        </div>
        <Nav />
        {/* ⌘K and the tabs by number (#438): a keyboard's way around. A
            phone, with no key to press, never loads the sheet. */}
        <CommandMenu />
        <ServiceWorker />
        <ThemeSync />
        <SplashLift />
        {/* The iPhone app's wiring (#570); nothing in a browser. */}
        <NativeShell />
        <OutboxRetry />
        <DeleteOwed />
        {/* Testers on consent version 3 only (docs/testers.md): renders
            nothing, and on any other device reads nothing. */}
        <TesterLayer />
        {/* Before the gate: a Google account that already has Ethos signs
            in instead of being asked to sign up again (#414). */}
        <GoogleTakenSwitch />
        <AccountGate />
        {/* What a guest recorded follows them to the account they signed in to. */}
        <BringGuest />
        {/* A guest whose link was opened in another browser goes on here too. */}
        <EmailWatch />
        {/* What a sign-in just did, once, on the page it landed on (#497). */}
        <AuthNote />
        {/* DESIGN.md: speed is the loudest signal. Vercel's Speed
            Insights is where the field numbers for that claim land, each
            address cut to its path and campaign tags first. */}
        <SpeedVitals />
        {/* Where a web visitor came from, and page visits when the
            switch is on (lib/first-touch.ts, lib/web-analytics.ts). Web
            only: nothing in the iPhone app. */}
        <WebAttribution />
      </body>
    </html>
  );
}
