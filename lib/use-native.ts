"use client";

import { useLayoutEffect, useState } from "react";
import { isNativeApp } from "./native";

/**
 * Inside the iPhone app (#570), read before paint and after hydration:
 * false on the server and in the first render, so a browser and the app
 * hydrate the same markup, then the app redraws before anything shows.
 */
export function useNativeApp(): boolean {
  const [native, setNative] = useState(false);
  useLayoutEffect(() => setNative(isNativeApp()), []);
  return native;
}
