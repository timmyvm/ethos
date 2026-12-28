/**
 * What somebody has earned, each as a line mark in a circle (lib/achievements.ts names them).
 * One family: 48 grid, round caps, currentColor. The joke is in the name, so the drawing stays plain.
 */
import type { CSSProperties, ReactNode } from "react";

const S = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 48 48" width="100%" height="100%" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="24" cy="24" r="22.2" strokeWidth="1.5" />
    {children}
  </svg>
);
const digits = (size: number): CSSProperties => ({ font: `800 ${size}px var(--font-lexend), system-ui, sans-serif`, letterSpacing: "-0.03em" });

export const EARNED: Record<string, ReactNode> = {
  first: <S><path d="M16 28c0-6 3.6-10 8-10s8 4 8 10" /><path d="M18 22.5c.4-3 2.4-5 6-5s5.6 2 6 5" /><path d="M24 18v-4" /></S>,
  minute: <S><circle cx="24" cy="24" r="10" /><path d="M24 18.5V24l4 2.5" /></S>,
  nolike: <S><path d="M15 20h18v10H21l-5 4v-4h-1a3 3 0 0 1-3-3v-4a3 3 0 0 1 3-3z" /><path d="M18 28.5 30 19.5" /></S>,
  between: <S><path d="M14 18h20M14 24h14M14 30h8" /><circle cx="32" cy="30" r="4.5" /></S>,
  under3: <S><path d="M16 30c2-8 6-12 8-12s6 4 8 12" /><path d="M18 30h12" /></S>,
  clean: <S><path d="M16 28c2.5-8 13.5-8 16 0" /><path d="M18 28h12" /><path d="M20 22.5h8" /></S>,
  silence: <S><path d="M17 30V20h14v10" /><path d="M15 30h18" /><path d="M20 20v-3h8v3" /></S>,
  seven: <S><text x="24" y="28.5" textAnchor="middle" fill="currentColor" stroke="none" style={digits(13)}>700</text></S>,
  zone: <S><circle cx="24" cy="24" r="10" /><circle cx="24" cy="24" r="3.2" /><path d="M24 24 32 16" /></S>,
  held: <S><path d="M24 16v10" /><path d="M18 30h12" /><circle cx="24" cy="16" r="2.2" /></S>,
  week: <S><text x="24" y="28.5" textAnchor="middle" fill="currentColor" stroke="none" style={digits(15)}>7</text></S>,
  eight: <S><text x="24" y="28.5" textAnchor="middle" fill="currentColor" stroke="none" style={digits(13)}>800</text></S>,
  thirty: <S><rect x="15" y="16" width="18" height="16" rx="2" /><path d="M15 21h18" /><path d="M20 16v-2M28 16v-2" /></S>,
  fortnight: <S><path d="M16 30c8 2 16-2 16-10 0-6-6-9-10-7-5 2.5-4 9 1 10" /></S>,
};

/** Where the ink of each begins, of its 48: the circle is centred, so a shelf of them starts at one edge. */
export const EDGE: Record<string, number> = { first: 1.8, minute: 1.8, nolike: 1.8, between: 1.8, under3: 1.8, clean: 1.8, silence: 1.8, seven: 1.8, zone: 1.8, held: 1.8, week: 1.8, eight: 1.8, thirty: 1.8, fortnight: 1.8 };
