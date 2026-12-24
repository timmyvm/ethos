/**
 * What somebody has earned, each as a thing (lib/achievements.ts names them). The
 * same hand as components/press/art.tsx: one base, one shade, one small light, no
 * outline, on a 48 grid. The joke is in the picture, so the words under it can be
 * plain. They are here and not in the kit because only You draws them, and the kit's
 * pictures are carried by every page.
 */
import type { CSSProperties, ReactNode } from "react";
import { art } from "@/components/press/art";

const S = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 48 48" width="100%" height="100%" fill="none" aria-hidden="true">{children}</svg>;
const light = "rgb(255 255 255 / .38)";
const digits = (size: number): CSSProperties => ({ font: `800 ${size}px var(--font-lexend), system-ui, sans-serif`, letterSpacing: "-0.03em" });

export const EARNED: Record<string, ReactNode> = {
  /** he waved first */
  first: <S><path d="M24 5c11.6 0 21 7 21 16.5S35.6 38 24 38c-1.9 0-3.8-.2-5.5-.6L9.2 43.5c-1 .6-2.2-.3-1.9-1.4l1.7-7.5C5.3 31.5 3 26.8 3 21.5 3 12 12.4 5 24 5z" fill="#f5600a" /><path d="M36 8c5.5 3 9 7.9 9 13.5C45 31 35.6 38 24 38c-1.9 0-3.8-.2-5.5-.6C29.5 36.6 39 30 39 20c0-4.5-1-8.8-3-12z" fill="#c94a00" /><path d="M14.5 14.5v14M24 14.5v14M14.5 21.5H24M32 20.5v8M32 14.6v.1" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" /></S>,
  /** all of it */
  minute: <S><rect x="2.5" y="8" width="43" height="33" rx="8" fill="#0ea5a5" /><path d="M37 8h.5a8 8 0 0 1 8 8v17a8 8 0 0 1-8 8H37z" fill="#0a7c7d" /><rect x="7" y="12.5" width="34" height="24" rx="4.5" fill="#fff" /><text x="24" y="30.3" textAnchor="middle" fill="#2a2523" style={digits(15.5)}>1:00</text><path d="M13 41v3.5M35 41v3.5" stroke="#0a7c7d" strokeWidth="5" strokeLinecap="round" /></S>,
  /** the word, and what everybody else does with one */
  nolike: <S><path d="M24 42.5C11 33.5 4 26.8 4 17.9 4 11.4 8.9 6.5 15 6.5c3.7 0 7 1.9 9 4.9 2-3 5.3-4.9 9-4.9 6.1 0 11 4.9 11 11.4 0 8.9-7 15.6-20 24.6z" fill="#e83a80" /><path d="M34.5 6.6c5.4.7 9.5 5.3 9.5 11.3 0 8.9-7 15.6-20 24.6-1.3-.9-2.5-1.7-3.6-2.6C31.5 32 38 25.5 38 17c0-4-1.3-7.6-3.5-10.4z" fill="#b92a63" /><path d="M10 18.5c0-3.3 2-5.8 4.8-6.3" stroke={light} strokeWidth="3.4" strokeLinecap="round" /><path d="M7 41 41 7" stroke="var(--ground)" strokeWidth="10" strokeLinecap="round" /><path d="M7 41 41 7" stroke="var(--ink)" strokeWidth="4.6" strokeLinecap="round" /></S>,
  /** three lines of talking, and the thing that ends them */
  between: <S><path d="M5 12h38M5 23h29" stroke="#b9c3d1" strokeWidth="6" strokeLinecap="round" /><path d="M5 34h9" stroke="#b9c3d1" strokeWidth="6" strokeLinecap="round" /><circle cx="31" cy="34" r="11" fill="#2b66ff" /><path d="M36.5 24.5A11 11 0 0 1 25 43.2c7-.8 11.5-5.5 11.5-11.7 0-2.5 0-4.8 0-7z" fill="#1c49c4" /><path d="M25 33c0-2.8 1.7-4.9 4-5.4" stroke={light} strokeWidth="2.8" strokeLinecap="round" /></S>,
  /** a slip */
  under3: <S><path d="M5 42.5h38" stroke="var(--off)" strokeWidth="4" strokeLinecap="round" /><path d="M22 11C17 17 11 24 3.8 29.5c-2 1.5-1.2 4.6 1.3 4.9C14 35.3 22 30 27 20z" fill="#ffc21a" /><path d="M26 11c5 6 11 13 18.2 18.5 2 1.5 1.2 4.6-1.3 4.9C34 35.3 26 30 21 20z" fill="#e09e00" /><path d="M19.5 12c-2.5 9-2.3 19 1.2 27.5 1.2 3 5.4 3 6.6 0C30.8 31 31 21 28.5 12z" fill="#ffd75e" /><path d="M24 17v19" stroke="#fff3c9" strokeWidth="3" strokeLinecap="round" /><path d="M19.3 14.5 21 5.2C21.3 3.9 22.4 3 23.7 3h1.6c1.3 0 2.3.9 2.5 2.2l1 9.3z" fill="#ffc21a" /><path d="M21 5.2C21.3 3.9 22.4 3 23.7 3h1.6c1.3 0 2.3.9 2.5 2.2l.2 1.8h-7.3z" fill="#8a5a00" /></S>,
  /** and nothing to wash */
  clean: <S><g transform="rotate(-10 24 30)"><rect x="4" y="18" width="38" height="24" rx="10" fill="#2fb2ee" /><rect x="4" y="15" width="38" height="23" rx="10" fill="#7fd6fb" /><rect x="11" y="20.5" width="24" height="12" rx="6" fill="none" stroke="#2fb2ee" strokeWidth="2.8" /><path d="M9.5 22c.8-1.7 2.3-2.8 4.2-3" stroke="#fff" strokeOpacity=".8" strokeWidth="2.8" strokeLinecap="round" /></g><circle cx="35" cy="9.5" r="6.5" fill="#c9efff" /><path d="M32 9c.2-1.5 1.2-2.6 2.6-2.9" stroke="#fff" strokeWidth="2" strokeLinecap="round" /><circle cx="24" cy="6.5" r="3.7" fill="#c9efff" /><circle cx="43.5" cy="19" r="2.7" fill="#c9efff" /></S>,
  /** one you can sit in */
  silence: <S><path d="M12 42v3M36 42v3" stroke="#8a4d14" strokeWidth="4.4" strokeLinecap="round" /><path d="M9 17C9 9.5 14 4 21 4h6c7 0 12 5.5 12 13v15H9z" fill="#8a4dff" /><path d="M28.5 4.1C34.7 4.8 39 10.1 39 17v15h-7V15c0-4.3-1.3-8.2-3.5-10.9z" fill="#6530c8" /><path d="M15.5 15c0-2.7 1.5-4.7 3.8-5.2" stroke={light} strokeWidth="3" strokeLinecap="round" /><rect x="11" y="24" width="26" height="14" rx="4.5" fill="#b08aff" /><path d="M3 25.5a5.5 5.5 0 0 1 11 0V34h20v-8.5a5.5 5.5 0 0 1 11 0V36a6.5 6.5 0 0 1-6.5 6.5h-29A6.5 6.5 0 0 1 3 36z" fill="#8a4dff" /><path d="M34 25.5a5.5 5.5 0 0 1 11 0V36a6.5 6.5 0 0 1-6.5 6.5H34z" fill="#6530c8" /></S>,
  seven: <S><path d="M15 30 9.5 46l6.3-2.2L20 48l5-15z" fill="#157c41" /><path d="M33 30l5.5 16-6.3-2.2L28 48l-5-15z" fill="#157c41" /><path d="M41.4 20.5A4.9 4.9 0 0 1 39.07 29.2A4.9 4.9 0 0 1 32.7 35.57A4.9 4.9 0 0 1 24 37.9A4.9 4.9 0 0 1 15.3 35.57A4.9 4.9 0 0 1 8.93 29.2A4.9 4.9 0 0 1 6.6 20.5A4.9 4.9 0 0 1 8.93 11.8A4.9 4.9 0 0 1 15.3 5.43A4.9 4.9 0 0 1 24 3.1A4.9 4.9 0 0 1 32.7 5.43A4.9 4.9 0 0 1 39.07 11.8A4.9 4.9 0 0 1 41.4 20.5Z" fill="#1fa85a" /><path d="M32.7 5.43A4.9 4.9 0 0 1 39.07 11.8A4.9 4.9 0 0 1 41.4 20.5A4.9 4.9 0 0 1 39.07 29.2A4.9 4.9 0 0 1 32.7 35.57A4.9 4.9 0 0 1 24 37.9A4.9 4.9 0 0 1 15.3 35.57C27 35.5 36 28.5 36 18.5 36 13.5 34.9 9 32.7 5.43Z" fill="#157c41" /><circle cx="24" cy="20.5" r="13.6" fill="#fff" /><text x="24" y="25.3" textAnchor="middle" fill="#0f7a3d" style={digits(13)}>700</text></S>,
  /** 130 to 160, in the middle of it */
  zone: <S><circle cx="23" cy="26" r="19.5" fill="#f2433d" /><path d="M33 9.3A19.5 19.5 0 0 1 15 43.8c13-1 21.5-9 22-18.8.3-6-1.2-11.7-4-15.7z" fill="#c22a25" /><circle cx="23" cy="26" r="13.2" fill="#fff" /><circle cx="23" cy="26" r="7.2" fill="#f2433d" /><path d="M23 26 39 9.5" stroke="#2a2523" strokeWidth="3.6" strokeLinecap="round" /><path d="m37 11.5.4-6.7L42 1.3l.9 3.9 3.8.9-3.3 4.7z" fill="#2b66ff" /></S>,
  /** his paw up: wait for it */
  held: art.paw,
  /** a gold stripe a day, and there are seven of them */
  week: <S><path d="M9 38.5C24 41 34.5 38 34.5 14" stroke="#ec6438" strokeWidth="14" strokeLinecap="round" /><path pathLength="17" d="M9 38.5C24 41 34.5 38 34.5 14" stroke="#ffc21a" strokeWidth="14" strokeDasharray="0 0.6 1 1 1 1 1 1 1 1 1 1 1 1 1 1 99" /><path d="M34.5 14V12" stroke="var(--demos-dark,#6e2518)" strokeWidth="14.4" strokeLinecap="round" /><circle cx="13.5" cy="14.5" r="11" fill="#f5600a" /><text x="13.5" y="19.8" textAnchor="middle" fill="#fff" style={digits(15)}>7</text></S>,
  eight: <S><path d="M15 30 9.5 46l6.3-2.2L20 48l5-15z" fill="#d18f00" /><path d="M33 30l5.5 16-6.3-2.2L28 48l-5-15z" fill="#d18f00" /><path d="M41.4 20.5A4.9 4.9 0 0 1 39.07 29.2A4.9 4.9 0 0 1 32.7 35.57A4.9 4.9 0 0 1 24 37.9A4.9 4.9 0 0 1 15.3 35.57A4.9 4.9 0 0 1 8.93 29.2A4.9 4.9 0 0 1 6.6 20.5A4.9 4.9 0 0 1 8.93 11.8A4.9 4.9 0 0 1 15.3 5.43A4.9 4.9 0 0 1 24 3.1A4.9 4.9 0 0 1 32.7 5.43A4.9 4.9 0 0 1 39.07 11.8A4.9 4.9 0 0 1 41.4 20.5Z" fill="#ffb800" /><path d="M32.7 5.43A4.9 4.9 0 0 1 39.07 11.8A4.9 4.9 0 0 1 41.4 20.5A4.9 4.9 0 0 1 39.07 29.2A4.9 4.9 0 0 1 32.7 35.57A4.9 4.9 0 0 1 24 37.9A4.9 4.9 0 0 1 15.3 35.57C27 35.5 36 28.5 36 18.5 36 13.5 34.9 9 32.7 5.43Z" fill="#eb9500" /><circle cx="24" cy="20.5" r="13.6" fill="#fff" /><text x="24" y="25.3" textAnchor="middle" fill="#8a5a00" style={digits(13)}>800</text></S>,
  /** where thirty of them go */
  thirty: <S><rect x="9" y="10" width="26" height="24" rx="3" fill="#2b66ff" /><circle cx="32" cy="16" r="12" fill="#2a2523" /><circle cx="32" cy="16" r="4.6" fill="#f5600a" /><rect x="5.5" y="14" width="24" height="22" rx="3" fill="#e83a80" /><rect x="9" y="18" width="30" height="20" rx="3" fill="#ffb800" /><path d="M2.5 25.5A3.5 3.5 0 0 1 6 22h36a3.5 3.5 0 0 1 3.5 3.5V40a5 5 0 0 1-5 5h-33a5 5 0 0 1-5-5z" fill="#c9772a" /><path d="M38 22h4a3.5 3.5 0 0 1 3.5 3.5V40a5 5 0 0 1-5 5H38z" fill="#a35c18" /><path d="M2.5 33.5H38" stroke="#a35c18" strokeWidth="2.4" /><rect x="16" y="26" width="14" height="4.6" rx="2.3" fill="#7a4210" /></S>,
  /** fourteen, so it has to go round */
  fortnight: <S><path d="M6.5 40.5C30 46.5 42.5 35.5 41.5 21.5 40.4 9.8 27.5 4.8 18 10.3 9 15.5 10.2 27.7 19.5 29.6c6.5 1.2 11-3.6 9.2-8.3" stroke="#ec6438" strokeWidth="9.4" fill="none" strokeLinecap="round" /><path pathLength="30" d="M6.5 40.5C30 46.5 42.5 35.5 41.5 21.5 40.4 9.8 27.5 4.8 18 10.3 9 15.5 10.2 27.7 19.5 29.6c6.5 1.2 11-3.6 9.2-8.3" stroke="#ffc21a" strokeWidth="9.4" fill="none" strokeDasharray="0 0.4 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 99" /><path d="M29.1 24.3c.4-1.1.2-2.1-.4-3" stroke="var(--demos-dark,#6e2518)" strokeWidth="9.7" strokeLinecap="round" /></S>,
};

/** Where the ink of each begins, of its 48: on the shelf a drawing stands on the page's own left edge, over its name, and not a few pixels in with its box. */
export const EDGE: Record<string, number> = { first: 3, minute: 2.5, nolike: 4, between: 2, under3: 2.6, clean: 3.3, silence: 3, seven: 4.7, zone: 3.5, held: 9, week: 2, eight: 4.7, thirty: 2.5, fortnight: 1.8 };

/* The marks beside the three numbers. His tail is the kit's (`art.tail`), as it is on Today, and the longest it has been is the one that had to go round. */

/** a recording: what they are cut on */
export const Vinyl = () => (
  <S><circle cx="24" cy="24" r="22" fill="#2a2523" />{[17.4, 13.6].map((r) => <circle key={r} cx="24" cy="24" r={r} stroke="#6a615c" strokeWidth="1.8" />)}<circle cx="24" cy="24" r="8.4" fill="#f5600a" /><circle cx="24" cy="24" r="2.2" fill="#fff" /></S>
);
/** forty five of them */
export const GoldRecord = () => (
  <S><circle cx="24" cy="24" r="22" fill="#dd9600" /><circle cx="24" cy="24" r="20.4" fill="#ffc21a" />{[16.8, 13.2].map((r) => <circle key={r} cx="24" cy="24" r={r} stroke="#e8a100" strokeWidth="1.8" />)}<path d="M8.6 17.2A16.8 16.8 0 0 1 17 8.7" stroke="#fff3c2" strokeWidth="2.6" strokeLinecap="round" /><circle cx="24" cy="24" r="8.4" fill="#f5600a" /><circle cx="24" cy="24" r="2.2" fill="#fff" /></S>
);
