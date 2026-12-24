"use client";

import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import { Key } from "@/components/press/Key";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetPage } from "@/components/ui/SheetPage";

/**
 * A sheet whose code is fetched apart from the page that opens it (#508), and what comes up
 * where that code cannot be had: the signal has gone, or a deploy took the file away. A lazy
 * component throws there. The page under it went down to "That screen didn’t load", with
 * whatever was on it, and since a lazy component remembers, no press could bring it up again.
 *
 * This asks each time it is opened, and again at Try again. Where the file has gone for good
 * only a fresh page knows its new name, so a second miss with a signal loads one.
 */
export function late<P extends { onClose: () => void }>(load: () => Promise<ComponentType<P>>): ComponentType<P> {
  let here: ComponentType<P> | null = null;
  return function Late(props: P) {
    const [Sheet, setSheet] = useState<ComponentType<P> | null>(() => here);
    const [missing, setMissing] = useState(false);
    const live = useRef(true);
    const ask = useCallback(() => load().then((it) => {
      here = it;
      if (live.current) setSheet(() => it);
      return true;
    }, () => false), []);
    useEffect(() => {
      live.current = true;
      if (!here) void ask().then((came) => { if (!came && live.current) setMissing(true); });
      return () => { live.current = false; };
    }, [ask]);
    if (Sheet) return <Sheet {...props} />;
    return missing ? <NeverCame onAgain={ask} onClose={props.onClose} /> : null;
  };
}

function NeverCame({ onAgain, onClose }: { onAgain: () => Promise<boolean>; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(() => navigator.onLine === false);
  async function again() {
    setBusy(true);
    if (await onAgain()) return;
    if (navigator.onLine !== false) return window.location.reload();
    setOffline(true);
    setBusy(false);
  }
  const title = offline ? "You’re offline" : "That didn’t open";
  return (
    <SheetPage id="never-came" label={title} title={title} cross={false} look="never-came" onClose={onClose} foot={<><Key busy={busy} onClick={() => void again()}>Try again</Key><NotNow onClose={onClose} /></>}>
      <p className="mt-1 text-read text-ink-2">{offline ? "Connect, then try again." : "Nothing’s lost."}</p>
    </SheetPage>
  );
}

function NotNow({ onClose }: { onClose: () => void }) {
  return <Key tone="quiet" onClick={useOverlayClose(onClose)}>Not now</Key>;
}
