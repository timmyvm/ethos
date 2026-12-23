import type { CSSProperties } from "react";

/** The prototype's names for parts that are now the app's own. */
export { Foot, Go, TOP } from "@/components/press/Flow";
export { AppIcon, Wordmark } from "@/components/press/brand";
export { comeFrom, leaveAt } from "@/components/press/carry";
export const hue = (name: string): CSSProperties => ({ "--hue": `var(--${name})`, "--hue-lip": `var(--${name}-lip)` }) as CSSProperties;
