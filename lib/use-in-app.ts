"use client";

import { useLayoutEffect, useState } from "react";
import { isNativeApp } from "./native";
import { socialBrowser } from "./in-app";

/**
 * Another app's browser (lib/in-app.ts `socialBrowser`), read before
 * paint and after hydration, as useNativeApp is: null on the server and
 * in the first render, so every browser hydrates the same markup; null
 * for good in Safari, Chrome and Ethos's own shell.
 */
export function useSocialBrowser(): string | null {
  const [app, setApp] = useState<string | null>(null);
  useLayoutEffect(() => setApp(socialBrowser(navigator.userAgent, isNativeApp())), []);
  return app;
}
