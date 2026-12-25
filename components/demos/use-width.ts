import { useLayoutEffect, useRef, useState } from "react";
import { useWarm } from "@/lib/use-warm";

/** How wide a thing is, for as long as it is there. `first` is what it is drawn at before anybody has looked: a phone's column less its two edges, and this phone's wherever the page is not the server's (a tab coming in under a thumb is drawn, and never measured). */
export function useWidth<T extends HTMLElement = HTMLDivElement>(first: number) {
  const box = useRef<T>(null);
  const warm = useWarm();
  const [w, setW] = useState(() => (warm ? Math.min(first, Math.min(430, window.innerWidth) - 32) : first));
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const look = () => { if (el.clientWidth) setW(el.clientWidth); };
    look();
    const watch = new ResizeObserver(look);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return [box, w] as const;
}
