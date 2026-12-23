/**
 * The flat pictures beside words: one base, one shade, one small light, no
 * outline, on a 48 grid. The same recipe as the stat marks (components/icons/flat),
 * so a flame, a briefcase and a snowflake look drawn by one hand.
 */
import type { ReactNode } from "react";

const S = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true">{children}</svg>;
const light = "rgb(255 255 255 / .38)";
const STAR = "M21.1 7.7Q24 2.2 26.9 7.7L30.1 13.8Q31.2 15.7 33.3 16.1L40.1 17.3Q46.3 18.4 41.9 22.8L37.1 27.8Q35.6 29.4 35.9 31.5L36.9 38.4Q37.8 44.5 32.2 41.8L26 38.8Q24 37.8 22 38.8L15.8 41.8Q10.2 44.5 11.1 38.4L12.1 31.5Q12.4 29.4 10.9 27.8L6.1 22.8Q1.7 18.4 7.9 17.3L14.7 16.1Q16.8 15.7 17.9 13.8Z";

/** One recording on its own: a small record with its length on the label. */
export const Single = ({ length, hue = "blue" }: { length: string; hue?: "blue" | "pink" | "go" }) => (
  <svg viewBox="0 0 64 64" width="100%" style={{ display: "block" }} aria-hidden="true">
    <circle cx="32" cy="32" r="31" fill="#2a2523" />
    <g fill="none" stroke="#4b433f" strokeWidth="1.2"><circle cx="32" cy="32" r="27.4" /><circle cx="32" cy="32" r="24.2" /></g>
    <path d="M9.6 14.4A28.6 28.6 0 0 1 17.7 7.2L22 14.6A20 20 0 0 0 16.4 19.6zM54.4 49.6A28.6 28.6 0 0 1 46.3 56.8L42 49.4A20 20 0 0 0 47.6 44.4z" fill="#fff" opacity=".12" />
    <circle cx="32" cy="32" r="20.5" fill={hue === "blue" ? "#2b66ff" : hue === "pink" ? "#e01f6c" : "#f5600a"} />
    <text x="32" y="37" textAnchor="middle" fill="#fff" style={{ font: "800 14.5px var(--font-lexend), system-ui, sans-serif", letterSpacing: "-0.03em" }}>{length}</text>
  </svg>
);

export const art = {
  /** a paw up: his, with a cuff on it */
  paw: <S><path d="M15 46V24h18v22z" fill="#6e2518" /><circle cx="24" cy="17.5" r="15" fill="#6e2518" /><path d="M30 3.8a15 15 0 0 1 3 25.7V37h-5V28c6-4 7.5-15 2-24.2z" fill="#561a10" /><ellipse cx="23.5" cy="21" rx="6.8" ry="5.6" fill="#ec6438" /><circle cx="13.8" cy="15" r="2.9" fill="#ec6438" /><circle cx="19.8" cy="9.2" r="3" fill="#ec6438" /><circle cx="27.4" cy="9.2" r="3" fill="#ec6438" /><circle cx="33.2" cy="15" r="2.9" fill="#ec6438" /><rect x="11" y="35" width="26" height="12" rx="4" fill="#2b66ff" /><path d="M31 35h2a4 4 0 0 1 4 4v4a4 4 0 0 1-4 4h-2z" fill="#1c49c4" /></S>,
  stage: <S><path d="m15 33-5 11M33 33l5 11M24 33v11" stroke="#8a7f78" strokeWidth="4" strokeLinecap="round" /><rect x="3" y="7" width="42" height="28" rx="5" fill="#2b66ff" /><path d="M37 7h3a5 5 0 0 1 5 5v18a5 5 0 0 1-5 5h-3z" fill="#1c49c4" /><rect x="8" y="12" width="32" height="18" rx="2.5" fill="#fff" /><rect x="12" y="21" width="5" height="6" rx="1.5" fill="#94b6ff" /><rect x="20" y="18" width="5" height="9" rx="1.5" fill="#5c8cff" /><rect x="28" y="15" width="5" height="12" rx="1.5" fill="#ffb800" /><rect x="19" y="3" width="10" height="5" rx="2.5" fill="#1c49c4" /></S>,
  feet: <S><path d="M24 4c11.6 0 20 7.2 20 17s-8.4 17-20 17c-1.7 0-3.3-.2-4.9-.5L9.6 43.7c-1 .6-2.2-.3-1.9-1.4l1.6-7.9C6 31.3 4 26.5 4 21 4 11.2 12.4 4 24 4z" fill="#ff8a00" /><path d="M33 6.2C39.7 8.9 44 14.3 44 21c0 9.8-8.4 17-20 17-1.7 0-3.3-.2-4.9-.5 11-1.2 18.9-9 18.9-17.8 0-5.2-1.9-10-5-13.5z" fill="#d96f00" /><path d="M26.8 9.5 14.9 22.7c-.7.8-.1 2 .9 2h5.9l-1.9 7.7c-.3 1.2 1.2 2 2 1.1l12-13.4c.7-.8.1-2-.9-2h-5.7l1.6-7.5c.3-1.2-1.2-2-2-1.1z" fill="#fff" /></S>,
  people: <S><path d="M31 17c7.7 0 14 5 14 11.5 0 3.4-1.7 6.4-4.4 8.5l1.2 5.6c.2 1-.9 1.7-1.7 1.2l-6-3.7c-1 .2-2 .3-3.1.3-7.7 0-14-5-14-11.9S23.3 17 31 17z" fill="#0ea5a5" /><path d="M39 19.3c3.7 2 6 5.4 6 9.2 0 3.4-1.7 6.4-4.4 8.5l1.2 5.6c.2 1-.9 1.7-1.7 1.2l-6-3.7c6.3-1.9 8.9-7.6 8-12.6-.5-3-1.5-5.9-3.1-8.2z" fill="#0a7c7d" /><path d="M18 4C9.7 4 3 9.5 3 16.5c0 3.7 1.9 7 4.9 9.3l-1.3 6c-.2 1 .9 1.8 1.8 1.2l6.5-4c1 .1 2.1.2 3.1.2 8.3 0 15-5.5 15-12.7S26.3 4 18 4z" fill="#ffb800" /><circle cx="11.5" cy="16.5" r="2.3" fill="#fff" /><circle cx="18" cy="16.5" r="2.3" fill="#fff" /><circle cx="24.5" cy="16.5" r="2.3" fill="#fff" /></S>,
  um: <S><path d="M24 5c11.6 0 21 7 21 16.5S35.6 38 24 38c-1.9 0-3.8-.2-5.5-.6L9.2 43.5c-1 .6-2.2-.3-1.9-1.4l1.7-7.5C5.3 31.5 3 26.8 3 21.5 3 12 12.4 5 24 5z" fill="#e83a80" /><path d="M36 8c5.5 3 9 7.9 9 13.5C45 31 35.6 38 24 38c-1.9 0-3.8-.2-5.5-.6C29.5 36.6 39 30 39 20c0-4.5-1-8.8-3-12z" fill="#b92a63" /><path d="M9.8 17v6.2c0 3 1.9 4.6 4.6 4.6s4.6-1.6 4.6-4.6V17M24 27.8V17m0 4.2c0-2.7 1.5-4.4 3.9-4.4s3.7 1.6 3.7 4.2v6.8m0-6.6c0-2.7 1.6-4.4 3.9-4.4 2.5 0 3.7 1.6 3.7 4.2v6.8" fill="none" stroke="#fff" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" /></S>,
  rush: <S><path d="M24 8c11.6 0 21 9.2 21 20.5 0 4-1.2 7.7-3.2 10.8-.5.8-1.4 1.2-2.3 1.2h-31c-.9 0-1.8-.4-2.3-1.2A19.9 19.9 0 0 1 3 28.5C3 17.2 12.4 8 24 8z" fill="#1fa85a" /><path d="M35 11c6 3.6 10 10 10 17.5 0 4-1.2 7.7-3.2 10.8-.5.8-1.4 1.2-2.3 1.2H33c4-3.2 6-8 6-13.5 0-6-1.3-11.7-4-16z" fill="#157c41" /><path d="M24 14c8.3 0 15 6.5 15 14.5 0 2.2-.5 4.2-1.4 6.1H10.4A13.9 13.9 0 0 1 9 28.5C9 20.5 15.7 14 24 14z" fill="#fff" /><path d="m24 29 9.5-7" stroke="#f2433d" strokeWidth="4.5" strokeLinecap="round" /><circle cx="24" cy="29" r="4" fill="#3a3633" /><path d="M13.5 28h1.5M17 20.5l1 1M24 17.5V19" stroke="#b9b4b0" strokeWidth="2.6" strokeLinecap="round" /></S>,
  trail: <S><path d="M24 5c11.6 0 21 7 21 16.5S35.6 38 24 38c-1.9 0-3.8-.2-5.5-.6L9.2 43.5c-1 .6-2.2-.3-1.9-1.4l1.7-7.5C5.3 31.5 3 26.8 3 21.5 3 12 12.4 5 24 5z" fill="#f08a00" /><path d="M36 8c5.5 3 9 7.9 9 13.5C45 31 35.6 38 24 38c-1.9 0-3.8-.2-5.5-.6C29.5 36.6 39 30 39 20c0-4.5-1-8.8-3-12z" fill="#bb6600" /><path d="M12.5 21.5h10M28 21.5h4M37 21.5h.1" stroke="#fff" strokeWidth="4.4" strokeLinecap="round" /></S>,
  freeze: <S><path d="M10 14 24 6l14 8v18l-14 9-14-9z" fill="#8fdcff" /><path d="M24 23 38 14v18l-14 9z" fill="#2fb2ee" /><path d="M10 14l14 9v18l-14-9z" fill="#5cc8f8" /><path d="M10 14 24 6l14 8-14 9z" fill="#c9efff" /><path d="M14 20v7M17.5 27v3" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" opacity=".85" /><path d="M6 42h36" stroke="#cfeeff" strokeWidth="4" strokeLinecap="round" /></S>,
  flat: <S><rect x="4" y="5" width="40" height="38" rx="7" fill="#8a4dff" /><path d="M36 5h1a7 7 0 0 1 7 7v24a7 7 0 0 1-7 7h-1z" fill="#6530c8" /><path d="M11 24h26" stroke="#fff" strokeWidth="4.4" strokeLinecap="round" /></S>,
  ramble: <S><path d="M6 11h27c5 0 8 2.7 8 6.3S38 24 33 24H16c-4.6 0-7.5 2.6-7.5 6.2s2.9 6.3 7.5 6.3h20" fill="none" stroke="#bb6600" strokeWidth="7" strokeLinecap="round" transform="translate(0 1.8)" /><path d="M6 10h27c5 0 8 2.7 8 6.3S38 23 33 23H16c-4.6 0-7.5 2.6-7.5 6.2s2.9 6.3 7.5 6.3h20" fill="none" stroke="#ffb800" strokeWidth="7" strokeLinecap="round" /><circle cx="37" cy="35.5" r="6" fill="#f2433d" /></S>,
  /** a voice, never a phone signal: five bars on a centre line, and a dot where there is none */
  voice: (hs: readonly number[]) => <S>{hs.map((h, i) => <rect key={i} x={3 + i * 9} y={24 - h / 2} width="6" height={h} rx="3" fill={h > 6 ? "var(--go)" : "var(--go-edge)"} />)}</S>,
  single: (length: string, hue: "blue" | "pink" = "blue") => <Single length={length} hue={hue} />,
  /** the Log: a record half out of its sleeve */
  sleeve: <S><circle cx="30" cy="24" r="16" fill="#2a2523" stroke="#6a615c" strokeWidth="1.4" /><circle cx="30" cy="24" r="6.5" fill="#ff4d90" /><rect x="2" y="6" width="28" height="36" rx="5" fill="#2b66ff" /><path d="M25 6a5 5 0 0 1 5 5v26a5 5 0 0 1-5 5h-2V6z" fill="#1c49c4" /><path d="M8 15h10M8 21h7" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" opacity=".9" /></S>,
  coin: <S><ellipse cx="24" cy="26.5" rx="19" ry="18.5" fill="#d18f00" /><ellipse cx="24" cy="22.5" rx="19" ry="18.5" fill="#ffc21a" /><ellipse cx="24" cy="22.5" rx="13" ry="12.5" fill="#ffd75e" /><path d="M19 17v11M24 14v17M29 18v9" stroke="#d18f00" strokeWidth="3.6" strokeLinecap="round" /></S>,
  ear: <S><path d="M24 3a11 11 0 0 1 11 11v10a11 11 0 0 1-22 0V14A11 11 0 0 1 24 3z" fill="#e83a80" /><path d="M29 4.2A11 11 0 0 1 35 14v10a11 11 0 0 1-13 10.8C27 33 29.5 29 29.5 24V13c0-3.5-.1-6-.5-8.8z" fill="#b92a63" /><path d="M6 23a18 18 0 0 0 36 0M24 41v5" fill="none" stroke="#b92a63" strokeWidth="4.2" strokeLinecap="round" /><path d="M18 13h5M18 19h5" stroke="#fff" strokeOpacity=".55" strokeWidth="3" strokeLinecap="round" /></S>,
  /** earned: gold with one shade on its far side. The empty one is the same shape in the ground's grey, and never an outline. */
  star: <S><path d={STAR} fill="#ffb800" /><path d="M24 4.9c1.1 0 2.1.9 2.9 2.8l3.2 6.1c.7 1.3 1.9 2.1 3.2 2.3l6.8 1.2c4.1.7 4.7 2.6 1.8 5.5l-4.8 5c-1 1.1-1.7 2.3-1.5 3.7l1 6.9c.6 4.1-1 5.3-4.7 3.4L26 38.8c-.6-.3-1.3-.5-2-.5 6.5-4 9.5-9.3 9-15.3-.4-5.6-3.6-10.5-9-18.1z" fill="#eb9500" /><path d="m13.5 20.7 5.3-1" stroke={light} strokeWidth="3.6" strokeLinecap="round" /></S>,
  slot: <S><path d={STAR} fill="var(--off)" /></S>,
  /* the tab bar */
  record: <S><circle cx="21" cy="28.5" r="18.5" fill="#bf4300" /><circle cx="21" cy="25.5" r="18.5" fill="#f5600a" /><circle cx="21" cy="25.5" r="15.8" fill="#2a2523" /><circle cx="21" cy="25.5" r="11.2" fill="none" stroke="#6a615c" strokeWidth="1.5" /><circle cx="21" cy="25.5" r="6.4" fill="#f5600a" /><circle cx="21" cy="25.5" r="1.7" fill="#fff" /><path d="M41 10.5 38.5 20 32 26.5" stroke="#8894a3" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" fill="none" /><circle cx="42" cy="7.5" r="5.5" fill="#6d7988" /></S>,
  games: <S><path d="M24 4 44 15v18L24 44 4 33V15z" fill="#8a4dff" /><path d="M24 24 44 15v18L24 44z" fill="#6530c8" /><path d="M24 24 4 15l20-11 20 11z" fill="#b08aff" /><circle cx="24" cy="14.5" r="3.2" fill="#fff" /><circle cx="14" cy="27" r="2.9" fill="#fff" /><circle cx="30.5" cy="35" r="2.6" fill="#d8c6ff" /><circle cx="37.5" cy="24" r="2.6" fill="#d8c6ff" /></S>,
  lock: <S><path d="M14 22v-7a10 10 0 0 1 20 0v7" fill="none" stroke="currentColor" strokeWidth="5" /><rect x="8" y="20" width="32" height="23" rx="6" fill="currentColor" /></S>,
};

/** Demos's face alone, for a tab or a coin: ears, brows, eyes, muzzle. */
export const Face = ({ size = 34 }: { size?: number }) => (
  <svg viewBox="36 0 328 290" width={size} height={size * 0.885} aria-hidden="true">
    <path d="M80 122C54 76 50 30 72 16c22-12 70 12 92 48zM320 122c26-46 30-92 8-106-22-12-70 12-92 48z" fill="#ffe9d2" />
    <path d="M94 108C80 76 76 48 88 41c14-6 40 13 54 37zM306 108c14-32 18-60 6-67-14-6-40 13-54 37z" fill="#6e2518" />
    <path d="M200 46C278 46 332 92 339 158C340 170 346 178 358 183C351 193 343 197 335 198C337 207 333 215 324 219C304 252 256 272 200 272C144 272 96 252 76 219C67 215 63 207 65 198C57 197 49 193 42 183C54 178 60 170 61 158C68 92 122 46 200 46Z" fill="#ec6438" />
    <path d="M92 172c-22 12-26 50-2 70 22 16 48 20 56 12-24-22-32-54-24-78-8-10-22-10-30-4zM308 172c22 12 26 50 2 70-22 16-48 20-56 12 24-22 32-54 24-78 8-10 22-10 30-4zM200 176c34 0 62 22 62 52 0 28-28 42-62 42s-62-14-62-42c0-30 28-52 62-52z" fill="#fff3e3" />
    <ellipse cx="137" cy="108" rx="25" ry="12" fill="#fff3e3" transform="rotate(15 137 108)" /><ellipse cx="263" cy="108" rx="25" ry="12" fill="#fff3e3" transform="rotate(-15 263 108)" />
    <ellipse cx="146" cy="163" rx="28" ry="32" fill="#fff" /><ellipse cx="254" cy="163" rx="28" ry="32" fill="#fff" /><ellipse cx="150" cy="164" rx="20" ry="25" fill="#2a1310" /><ellipse cx="258" cy="164" rx="20" ry="25" fill="#2a1310" />
    <circle cx="143" cy="154" r="8" fill="#fff" /><circle cx="251" cy="154" r="8" fill="#fff" /><path d="M176 196q24-9 48 0q3 15-17 26q-7 4-14 0q-20-11-17-26z" fill="#2a1310" />
  </svg>
);
