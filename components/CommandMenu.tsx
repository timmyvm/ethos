"use client";

import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ComponentType, type RefObject } from "react";
// The keys alone: the list and its topics load with the sheet (#508).
import { Key } from "@/components/press/Key";
import { commandsAllowed, tabForKey } from "@/lib/command-keys";
import { isAppleKeyboard, isTyping, modOnly, shortcutLabel } from "@/lib/keys";
import { underLayer } from "@/lib/overlay-layers";

/* The sheet and its list load on the first open: a phone, which has no
   ⌘K to press, never fetches them. It is in the layout, so code that never
   comes (pressed with no signal) must not take the page down with it: nothing
   opens, the hint is back, and the next press asks again. */
type SheetProps = { onClose: () => void; closeRef?: RefObject<(() => void) | null> };
function Never({ onClose }: SheetProps) {
  useEffect(onClose, [onClose]);
  return null;
}
const load = () => dynamic<SheetProps>(() => import("@/components/CommandSheet").then((m) => m.CommandSheet, () => Never), { ssr: false });

/**
 * The command menu's door (#438): the keys that open it, and the one
 * hint that says it is there.
 *
 * ⌘K (Ctrl K off a Mac) opens a search of every page and action, from
 * any screen that shows the tab bar, a lesson's page or a stored
 * recording. The screens that keep the keyboard for themselves (a
 * recording, a walk, the introduction, a form) do not answer it
 * (lib/commands.ts `commandsAllowed`). The digits 1 to 4 open the tabs
 * in the bar's order, the shortcut the menu prints beside each;
 * a digit never fires over a field, under a sheet, or with a modifier.
 *
 * A phone has no keyboard to hold, so it sees nothing new: the hint is
 * drawn only where a fine pointer can hover and the window is wider
 * than the app's column has any use for.
 */
export function CommandMenu() {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  /** The sheet's code, asked for on the first open and kept. One that never came is asked for again on the next. */
  const [sheet, setSheet] = useState<{ Sheet: ComponentType<SheetProps> } | null>(null);
  /** null on the server and until mounted: the key's name is the keyboard's own. */
  const [apple, setApple] = useState<boolean | null>(null);
  const allowed = commandsAllowed(path);
  /** The open sheet's own way out (its exit plays, then it unmounts): the keys close it the way Escape does. */
  const closeSheet = useRef<(() => void) | null>(null);

  useEffect(() => setApple(isAppleKeyboard()), []);
  // A screen that holds the keyboard closes a menu left open on the way in.
  useEffect(() => {
    if (!allowed) setOpen(false);
  }, [allowed]);

  const show = useCallback(() => {
    setSheet((s) => s ?? { Sheet: load() });
    setOpen(true);
  }, []);
  const hide = useCallback(() => {
    setOpen(false);
    /* Shut without ever having been there: its code did not come. */
    if (!closeSheet.current) setSheet(null);
  }, []);

  useEffect(() => {
    if (apple === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return;
      if (e.key.toLowerCase() === "k" && modOnly(e, apple)) {
        if (!allowed) return;
        e.preventDefault();
        if (open) closeSheet.current?.();
        else show();
        return;
      }
      // A tab by its number: bare, never over a field or under a sheet.
      if (!allowed || open || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (isTyping(e.target) || underLayer(document.body)) return;
      const href = tabForKey(e.key);
      if (!href || href === path) return;
      e.preventDefault();
      /* The tab itself is pressed, so it is lit and does its one thing from the key going down (components/Nav.tsx). A page with no bar on it only opens it. */
      const tab = document.querySelector<HTMLElement>(`nav.tabs .tab[href="${href}"]`);
      if (tab) tab.click();
      else router.push(href, { scroll: false });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [allowed, apple, open, path, router, show]);

  return (
    <>
      {/* It stays under the sheet it opens, so the keyboard has it to come back to, and out of sight at the rail's side where there is no rail, so that it comes and goes with it (app/globals.css). */}
      {apple !== null && (
        <div className="command-hint" inert={!allowed}>
          <Key tone="plain" size="s" onClick={show} aria-keyshortcuts={apple ? "Meta+K" : "Control+K"}>
            Search
            <kbd aria-hidden className="keycap">{shortcutLabel("K", apple)}</kbd>
          </Key>
        </div>
      )}
      {sheet && open && <sheet.Sheet closeRef={closeSheet} onClose={hide} />}
    </>
  );
}
