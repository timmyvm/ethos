import type { MouseEvent } from "react";
import { isNativeApp } from "./native";

/**
 * Terms or Privacy without leaving what they are in the middle of: in the app,
 * Safari's sheet over the screen (as another site's link opens,
 * lib/native-shell.ts); in a browser, a new tab, which is the link's own target.
 */
export function openOver(e: MouseEvent<HTMLAnchorElement>): void {
  if (!isNativeApp()) return;
  e.preventDefault();
  const url = e.currentTarget.href;
  void import("@capacitor/browser")
    .then(({ Browser }) => Browser.open({ url, presentationStyle: "popover" }))
    .catch(() => window.location.assign(url));
}
