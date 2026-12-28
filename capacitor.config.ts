import type { CapacitorConfig } from "@capacitor/cli";

/**
 * The iPhone app (#570): a Capacitor shell around the live site.
 *
 * The web view loads https://speakethos.com itself, so every deploy is
 * in the app the moment it ships, and the screens are the web's own.
 * `native/www` is only what the app holds on the phone: one offline page,
 * shown when the site cannot load (`server.errorPath`). docs/native/ios.md
 * is the runbook; scripts/ios-setup.mjs applies what this file cannot
 * (the plist, the icon, the launch screen) after `npx cap add ios`.
 */
const config: CapacitorConfig = {
  appId: "com.speakethos.app",
  appName: "Ethos",
  webDir: "native/www",
  server: {
    url: "https://speakethos.com",
    // www redirects to the apex (308); without this the shell would send
    // a www link out to Safari before the redirect could bring it home.
    allowNavigation: ["www.speakethos.com"],
    errorPath: "index.html",
  },
  ios: {
    // Restore purchases and the mic steps read this (lib/native.ts SHELL_AGENT),
    // and the way in reads the number: from 1.0.1 the launch screen in the
    // binary is the flat one (lib/native.ts LAUNCH_SHELL).
    appendUserAgent: "EthosApp/1.0.1",
    // The page draws its own safe areas from env(safe-area-inset-*) under
    // viewport-fit=cover (lib/text-size.ts), as on an iPhone's Home Screen:
    // the web view runs edge to edge and adds no inset of its own.
    contentInset: "never",
    // App-bound domains (Info.plist WKAppBoundDomains, scripts/ios-setup.mjs):
    // WKWebView runs a service worker only for these, so public/sw.js keeps
    // the shell and the lesson cuts as it does on the web. The cost: the web
    // view navigates nowhere else, which the shell already sends to Safari.
    limitsNavigationsToAppBoundDomains: true,
    // No long-press link preview. Capacitor's default is on
    // (CAPInstanceDescriptor.m), and a preview is Safari's card with
    // speakethos.com and Safari's menu: the clearest "this is a website"
    // an app can show (4.2). A long press on a link gives iOS's plain menu.
    allowsLinkPreview: false,
    // No pinch zoom. Already Capacitor 9's default (zoom off, and a pinch
    // stopped as it begins), written here so a later default cannot turn
    // it on. A double tap and a tap into a field are held by the page
    // instead: in this agent lib/text-size.ts locks the viewport at the
    // scale the text size set (#832). Never `maximum-scale=1` in the page:
    // that would clamp the text size zoom it writes as `initial-scale` (#451).
    zoomEnabled: false,
    // No backgroundColor: one colour cannot be both grounds. The web view's
    // ground is set natively, #ffffff light and #121212 dark
    // (native/ios/CapacitorView.swift, copied in by scripts/ios-setup.mjs).
  },
  plugins: {
    NativePurchases: {
      // A purchase is finished only after /api/billing/apple/verify has
      // answered (lib/native-store.ts, design.md A4): one the server never
      // heard of stays unfinished and comes back on the next start.
      autoFinishTransactions: false,
    },
    SplashScreen: {
      // Hidden by the page once it has painted (lib/native-shell.ts); this
      // is only the cap, so a page that never loads is never stuck behind it.
      launchShowDuration: 3000,
      launchAutoHide: true,
      launchFadeOutDuration: 200,
      showSpinner: false,
    },
  },
};

export default config;
