"use client";

import { useEffect } from "react";
import { isNativeApp } from "@/lib/native";

/**
 * The iPhone app's wiring (#570), mounted once in the root layout. In a
 * browser it asks one question of `window` and renders nothing; inside
 * the app it loads lib/native-shell.ts, and with it the plugins, which
 * no browser ever downloads.
 */
export function NativeShell() {
  useEffect(() => {
    if (!isNativeApp()) return;
    void import("@/lib/native-shell").then((m) => m.startNativeShell()).catch(() => {});
  }, []);
  return null;
}
