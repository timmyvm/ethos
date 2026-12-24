"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { isNativeApp } from "@/lib/native";

/* In the layout, so code that never comes would take the whole app down: without it there is only no sheet, and what is owed is kept (lib/bought.ts). */
const Nothing = () => null;
const Owed = dynamic(() => import("@/components/premium/Owed").then((m) => m.Owed, () => Nothing), { ssr: false });

/**
 * The iPhone app's wiring (#570), mounted once in the root layout. In a
 * browser it asks one question of `window` and renders nothing; inside
 * the app it loads lib/native-shell.ts, and with it the plugins, which
 * no browser ever downloads, and the sheet that says what a purchase came to
 * when its own has been put away.
 */
export function NativeShell() {
  const [app, setApp] = useState(false);
  useEffect(() => {
    if (!isNativeApp()) return;
    setApp(true);
    void import("@/lib/native-shell").then((m) => m.startNativeShell()).catch(() => {});
  }, []);
  return app ? <Owed /> : null;
}
