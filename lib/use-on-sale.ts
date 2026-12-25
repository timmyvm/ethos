"use client";

import { onSaleHere } from "./app-money";
import { useNativeApp } from "./use-native";

/**
 * Whether anything is for sale where this page is open (lib/app-money.ts `onSaleHere`), for a
 * component to draw by. It is false on the server and in the first render of a browser while
 * Checkout is shut, and the app has its own answer before anything is painted, so a door that is
 * not there is never seen going.
 */
export function useOnSale(): boolean {
  return onSaleHere(useNativeApp());
}
