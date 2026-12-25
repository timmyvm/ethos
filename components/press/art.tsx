/**
 * The flat pictures beside words: one base, one shade, one small light, no
 * outline, on a 48 grid. The same recipe as the stat marks (components/icons/flat),
 * so a briefcase, a record and an ice cube look drawn by one hand.
 */
import type { ReactNode } from "react";

const S = ({ children, moves = false }: { children: ReactNode; /** something in it goes outside its square for a moment */ moves?: boolean }) => <svg viewBox="0 0 48 48" width="100%" height="100%" overflow={moves ? "visible" : undefined} aria-hidden="true">{children}</svg>;
const light = "rgb(255 255 255 / .38)";
/** along his tail, from its rounded end to the tip */
const TAIL = "M11.5 37.2C24 39.6 35.6 37 36 13";
const STAR = "M21.1 7.7Q24 2.2 26.9 7.7L30.1 13.8Q31.2 15.7 33.3 16.1L40.1 17.3Q46.3 18.4 41.9 22.8L37.1 27.8Q35.6 29.4 35.9 31.5L36.9 38.4Q37.8 44.5 32.2 41.8L26 38.8Q24 37.8 22 38.8L15.8 41.8Q10.2 44.5 11.1 38.4L12.1 31.5Q12.4 29.4 10.9 27.8L6.1 22.8Q1.7 18.4 7.9 17.3L14.7 16.1Q16.8 15.7 17.9 13.8Z";

/** How long to talk: the time, over as much of the recorder's row of dots as it is. */
const Length = ({ time, dots }: { time: string; dots: number }) => (
  <svg viewBox="0 0 64 64" width="100%" style={{ display: "block" }} aria-hidden="true">
    <text x="32" y="35" textAnchor="middle" fill="var(--ink)" style={{ font: "800 24px var(--font-lexend), system-ui, sans-serif", letterSpacing: "-0.035em" }}>{time}</text>
    {Array.from({ length: 10 }, (_, i) => <circle key={i} cx={5 + i * 6} cy="50" r="2.1" fill={i < dots ? "var(--ink)" : "var(--off)"} />)}
  </svg>
);

const PAGE = <S><path d="M10 3h22a6 6 0 0 1 6 6v30a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6V9a6 6 0 0 1 6-6z" fill="#2b66ff" /><path d="M30 3h2a6 6 0 0 1 6 6v30a6 6 0 0 1-6 6h-2z" fill="#1c49c4" /><path d="M11 11.500h15M12 22.500h12M11 33.500h8.500" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" /><path d="M30.300 16.500C22 14.500 8.500 16 7.800 22c-.7 6.300 20.300 7.600 22.300 1.600.7-2.400-1.500-4.700-5.300-5.900" fill="none" stroke="#ffb800" strokeWidth="2.800" strokeLinecap="round" /><path d="M42.700 21.700a3.600 3.600 0 0 1 0 5.100L29.800 39.700l-7.100 2 2-7.100L37.600 21.700a3.600 3.600 0 0 1 5.100 0z" fill="#ffb800" /><path d="M43 22.100a3.600 3.600 0 0 1-.3 4.700L29.800 39.700l-7.100 2 .5-1.700 4.300-1.300L40.800 25.400a3.600 3.600 0 0 0 .5-4.600c.6.200 1.200.700 1.700 1.300z" fill="#eb9500" /><path d="m22.700 41.700 1-3.500a4.200 4.200 0 0 1 2.500 2.500z" fill="#2a2523" /></S>;

/**
 * Him asleep, curled round his own tail, in a coin of night blue: a day off. The same drawing
 * as `asleep` (components/demos/rig.ts) in its own colours, without the light on it, because
 * it is on a row and in a strip, and every page has this file. The ground is `DAY_OFF`'s
 * (lib/picture.ts), and big he is the rig's own (components/shop/ItemArt.tsx).
 */
const NAP = <S><circle cx="24" cy="24" r="24" fill="#24367a" /><g transform="scale(.0992) translate(58 -10.400) scale(.88)"><path d="M92 430C74 330 150 236 284 232 394 230 442 318 438 386 436 416 420 430 398 430Z" fill="#ec6438" /><path d="M300 416C276 372 316 316 372 318 420 320 442 360 438 396" fill="none" stroke="#f57f55" strokeWidth="11" strokeLinecap="round" /><g fill="none" strokeWidth="66"><path d="M396 392C350 398 250 398 96 397" stroke="#ec6438" /><path d="M396 392C350 398 250 398 96 397" stroke="#fbcfa2" strokeDasharray="0 34 28 26 28 26 28 26 28 999" /><path d="M150 397H96" stroke="#6e2518" strokeLinecap="round" /></g><g transform="translate(-64 128) rotate(-5 200 262)"><path d="M80 122C54 76 50 30 72 16c22-12 70 12 92 48zM320 122c26-46 30-92 8-106-22-12-70 12-92 48z" fill="#fbcfa2" /><path d="M94 108C80 76 76 48 88 41c14-6 40 13 54 37zM306 108c14-32 18-60 6-67-14-6-40 13-54 37z" fill="#6e2518" /><path d="M200 46C278 46 332 92 339 158C340 170 346 178 358 183C351 193 343 197 335 198C337 207 333 215 324 219C304 252 256 272 200 272C144 272 96 252 76 219C67 215 63 207 65 198C57 197 49 193 42 183C54 178 60 170 61 158C68 92 122 46 200 46Z" fill="#ec6438" /><path d="M92 172c-22 12-26 50-2 70 22 16 48 20 56 12-24-22-32-54-24-78-8-10-22-10-30-4zM308 172c22 12 26 50 2 70-22 16-48 20-56 12 24-22 32-54 24-78 8-10 22-10 30-4zM200 176c34 0 62 22 62 52 0 28-28 42-62 42s-62-14-62-42c0-30 28-52 62-52z" fill="#fff3e3" /><path d="M124 163q22 21 44 0M232 163q22 21 44 0" fill="none" stroke="#2a1310" strokeWidth="13" strokeLinecap="round" /><path d="M176 196q24-9 48 0q3 15-17 26q-7 4-14 0q-20-11-17-26z" fill="#2a1310" /><ellipse cx="137" cy="108" rx="25" ry="12" fill="#fff3e3" transform="rotate(15 137 108)" /><ellipse cx="263" cy="108" rx="25" ry="12" fill="#fff3e3" transform="rotate(-15 263 108)" /></g></g><path d="M32.700 13.900h2.400l-2.400 3.200h2.400M36.900 8.600h3l-3 4h3" fill="none" stroke="#a9bff2" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round" /></S>;

export const art = {
  /** sharper at work or class: a page, one line of it ringed, and the pencil that did it. Two colours, and each of them holds on white and in the dark. */
  page: PAGE,
  /** what it was called when it was a picture of a paw */
  paw: PAGE,
  stage: <S><path d="m15 33-5 11M33 33l5 11M24 33v11" stroke="#8a7f78" strokeWidth="4" strokeLinecap="round" /><rect x="3" y="7" width="42" height="28" rx="5" fill="#2b66ff" /><path d="M37 7h3a5 5 0 0 1 5 5v18a5 5 0 0 1-5 5h-3z" fill="#1c49c4" /><rect x="8" y="12" width="32" height="18" rx="2.5" fill="#fff" /><rect x="12" y="21" width="5" height="6" rx="1.5" fill="#94b6ff" /><rect x="20" y="18" width="5" height="9" rx="1.5" fill="#5c8cff" /><rect x="28" y="15" width="5" height="12" rx="1.5" fill="#ffb800" /><rect x="19" y="3" width="10" height="5" rx="2.5" fill="#1c49c4" /></S>,
  feet: <S><path d="M24 4c11.6 0 20 7.2 20 17s-8.4 17-20 17c-1.7 0-3.3-.2-4.9-.5L9.6 43.7c-1 .6-2.2-.3-1.9-1.4l1.6-7.9C6 31.3 4 26.5 4 21 4 11.2 12.4 4 24 4z" fill="#ff8a00" /><path d="M33 6.2C39.7 8.9 44 14.3 44 21c0 9.8-8.4 17-20 17-1.7 0-3.3-.2-4.9-.5 11-1.2 18.9-9 18.9-17.8 0-5.2-1.9-10-5-13.5z" fill="#d96f00" /><path d="M26.8 9.5 14.9 22.7c-.7.8-.1 2 .9 2h5.9l-1.9 7.7c-.3 1.2 1.2 2 2 1.1l12-13.4c.7-.8.1-2-.9-2h-5.7l1.6-7.5c.3-1.2-1.2-2-2-1.1z" fill="#fff" /></S>,
  people: <S><path d="M31 17c7.7 0 14 5 14 11.5 0 3.4-1.7 6.4-4.4 8.5l1.2 5.6c.2 1-.9 1.7-1.7 1.2l-6-3.7c-1 .2-2 .3-3.1.3-7.7 0-14-5-14-11.9S23.3 17 31 17z" fill="#0ea5a5" /><path d="M39 19.3c3.7 2 6 5.4 6 9.2 0 3.4-1.7 6.4-4.4 8.5l1.2 5.6c.2 1-.9 1.7-1.7 1.2l-6-3.7c6.3-1.9 8.9-7.6 8-12.6-.5-3-1.5-5.9-3.1-8.2z" fill="#0a7c7d" /><path d="M18 4C9.7 4 3 9.5 3 16.5c0 3.7 1.9 7 4.9 9.3l-1.3 6c-.2 1 .9 1.8 1.8 1.2l6.5-4c1 .1 2.1.2 3.1.2 8.3 0 15-5.5 15-12.7S26.3 4 18 4z" fill="#ffb800" /><circle cx="11.5" cy="16.5" r="2.3" fill="#fff" /><circle cx="18" cy="16.5" r="2.3" fill="#fff" /><circle cx="24.5" cy="16.5" r="2.3" fill="#fff" /></S>,
  um: <S><path d="M24 5c11.6 0 21 7 21 16.5S35.6 38 24 38c-1.9 0-3.8-.2-5.5-.6L9.2 43.5c-1 .6-2.2-.3-1.9-1.4l1.7-7.5C5.3 31.5 3 26.8 3 21.5 3 12 12.4 5 24 5z" fill="#e83a80" /><path d="M36 8c5.5 3 9 7.9 9 13.5C45 31 35.6 38 24 38c-1.9 0-3.8-.2-5.5-.6C29.5 36.6 39 30 39 20c0-4.5-1-8.8-3-12z" fill="#b92a63" /><path d="M9.8 17v6.2c0 3 1.9 4.6 4.6 4.6s4.6-1.6 4.6-4.6V17M24 27.8V17m0 4.2c0-2.7 1.5-4.4 3.9-4.4s3.7 1.6 3.7 4.2v6.8m0-6.6c0-2.7 1.6-4.4 3.9-4.4 2.5 0 3.7 1.6 3.7 4.2v6.8" fill="none" stroke="#fff" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" /></S>,
  rush: <S><path d="M24 8c11.6 0 21 9.2 21 20.5 0 4-1.2 7.7-3.2 10.8-.5.8-1.4 1.2-2.3 1.2h-31c-.9 0-1.8-.4-2.3-1.2A19.9 19.9 0 0 1 3 28.5C3 17.2 12.4 8 24 8z" fill="#1fa85a" /><path d="M35 11c6 3.6 10 10 10 17.5 0 4-1.2 7.7-3.2 10.8-.5.8-1.4 1.2-2.3 1.2H33c4-3.2 6-8 6-13.5 0-6-1.3-11.7-4-16z" fill="#157c41" /><path d="M24 14c8.3 0 15 6.5 15 14.5 0 2.2-.5 4.2-1.4 6.1H10.4A13.9 13.9 0 0 1 9 28.5C9 20.5 15.7 14 24 14z" fill="#fff" /><path d="m24 29 9.5-7" stroke="#f2433d" strokeWidth="4.5" strokeLinecap="round" /><circle cx="24" cy="29" r="4" fill="#3a3633" /><path d="M13.5 28h1.5M17 20.5l1 1M24 17.5V19" stroke="#b9b4b0" strokeWidth="2.6" strokeLinecap="round" /></S>,
  trail: <S><path d="M24 5c11.6 0 21 7 21 16.5S35.6 38 24 38c-1.9 0-3.8-.2-5.5-.6L9.2 43.5c-1 .6-2.2-.3-1.9-1.4l1.7-7.5C5.3 31.5 3 26.8 3 21.5 3 12 12.4 5 24 5z" fill="#f08a00" /><path d="M36 8c5.5 3 9 7.9 9 13.5C45 31 35.6 38 24 38c-1.9 0-3.8-.2-5.5-.6C29.5 36.6 39 30 39 20c0-4.5-1-8.8-3-12z" fill="#bb6600" /><path d="M12.5 21.5h10M28 21.5h4M37 21.5h.1" stroke="#fff" strokeWidth="4.4" strokeLinecap="round" /></S>,
  /** a day off: a night's sleep */
  dayoff: NAP,
  /** what it was called when it was a picture of a pillow */
  pillow: NAP,
  freeze: <S><path d="M10 14 24 6l14 8v18l-14 9-14-9z" fill="#8fdcff" /><path d="M24 23 38 14v18l-14 9z" fill="#2fb2ee" /><path d="M10 14l14 9v18l-14-9z" fill="#5cc8f8" /><path d="M10 14 24 6l14 8-14 9z" fill="#c9efff" /><path d="M14 20v7M17.5 27v3" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" opacity=".85" /><path d="M6 42h36" stroke="#cfeeff" strokeWidth="4" strokeLinecap="round" /></S>,
  ramble: <S><path d="M6 11h27c5 0 8 2.7 8 6.3S38 24 33 24H16c-4.6 0-7.5 2.6-7.5 6.2s2.9 6.3 7.5 6.3h20" fill="none" stroke="#bb6600" strokeWidth="7" strokeLinecap="round" transform="translate(0 1.8)" /><path d="M6 10h27c5 0 8 2.7 8 6.3S38 23 33 23H16c-4.6 0-7.5 2.6-7.5 6.2s2.9 6.3 7.5 6.3h20" fill="none" stroke="#ffb800" strokeWidth="7" strokeLinecap="round" /><circle cx="37" cy="35.5" r="6" fill="#f2433d" /></S>,
  /** the same thing said again: one bubble in front of its double */
  twice: <S><path d="M9.5 4h19A6.5 6.5 0 0 1 35 10.5v11a6.5 6.5 0 0 1-6.5 6.5h-19A6.5 6.5 0 0 1 3 21.5v-11A6.5 6.5 0 0 1 9.5 4z" fill="#6530c8" /><path d="M19.5 15.5h19A6.5 6.5 0 0 1 45 22v11a6.5 6.5 0 0 1-6.5 6.5h-1.6l-5.4 4.8c-1 .8-2.4.1-2.4-1.2v-3.6h-9.6A6.5 6.5 0 0 1 13 33V22a6.5 6.5 0 0 1 6.5-6.5z" fill="#8a4dff" /><path d="M20 27.5h6.5M31.5 27.5H38" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" /></S>,
  /** what he listens on */
  phones: <S><path d="M9 29v-6a15 15 0 0 1 30 0v6" fill="none" stroke="#2b66ff" strokeWidth="5.6" /><path d="M24 8a15 15 0 0 1 15 15v6" fill="none" stroke="#1c49c4" strokeWidth="5.6" /><rect x="3" y="24" width="13" height="20" rx="6" fill="#2b66ff" /><path d="M11 24.1A6 6 0 0 1 16 30v8a6 6 0 0 1-5 5.9z" fill="#1c49c4" /><rect x="32" y="24" width="13" height="20" rx="6" fill="#2b66ff" /><path d="M40 24.1A6 6 0 0 1 45 30v8a6 6 0 0 1-5 5.9z" fill="#1c49c4" /><path d="M7.2 30v5.5M36.2 30v5.5" stroke="#fff" strokeOpacity=".45" strokeWidth="2.6" strokeLinecap="round" /></S>,
  /** a voice, never a phone signal: five bars on a centre line, and a dot where there is none */
  voice: (hs: readonly number[]) => <S>{hs.map((h, i) => <rect key={i} x={3 + i * 9} y={24 - h / 2} width="6" height={h} rx="3" fill={h > 6 ? "var(--voice)" : "var(--voice-2)"} />)}</S>,
  length: (time: string, dots: number) => <Length time={time} dots={dots} />,
  /** the Log: a record half out of its sleeve, and apart from it (`tab-slides`) */
  sleeve: <S moves><g className="tab-slides"><circle cx="30" cy="24" r="16" fill="#2a2523" stroke="#6a615c" strokeWidth="1.4" /><circle cx="30" cy="24" r="6.5" fill="#ff4d90" /></g><rect x="2" y="6" width="28" height="36" rx="5" fill="#2b66ff" /><path d="M25 6a5 5 0 0 1 5 5v26a5 5 0 0 1-5 5h-2V6z" fill="#1c49c4" /><path d="M8 15h10M8 21h7" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" opacity=".9" /></S>,
  /* what Premium gives (components/premium/Gives.tsx) */
  /** every recording scored: the card a judge holds up */
  paddle: <S><rect x="19.5" y="29" width="9" height="17" rx="4" fill="#c9772a" /><path d="M24.5 34h4v8a4 4 0 0 1-4 4z" fill="#a35c18" /><circle cx="24" cy="18.5" r="17.5" fill="#e83a80" /><path d="M30.6 2.3A17.5 17.5 0 0 1 24 36c-1.3 0-2.5-.1-3.7-.4C28.8 34 35 27 35 18.3c0-6.3-1.6-12.2-4.4-16z" fill="#b92a63" /><circle cx="24" cy="18.5" r="12.8" fill="#fff" /><text x="24" y="25.6" textAnchor="middle" fill="#2a2523" style={{ font: "800 20px var(--font-lexend), system-ui, sans-serif" }}>9</text></S>,
  /** the four skills the coach judges: a line for each */
  four: <S>{[[3, 17], [14, 5], [25, 23], [36, 11]].map(([x, y]) => <g key={x}><rect x={x} y={y} width="9" height={45 - y} rx="4.5" fill="#f5600a" /><path d={`M${x + 5.4} ${y + 0.1}A4.5 4.5 0 0 1 ${x + 9} ${y + 4.5}v${36 - y}a4.5 4.5 0 0 1-3.6 4.4z`} fill="#bf4300" /></g>)}</S>,
  /** your presence on video */
  camera: <S><path d="M31 20.5 42.6 12.7c1.4-.9 3.2.1 3.2 1.7v19.2c0 1.6-1.8 2.6-3.2 1.7L31 27.5z" fill="#0a7c7d" /><rect x="2" y="9.5" width="32" height="29" rx="7.5" fill="#0ea5a5" /><path d="M25.5 9.5h1a7.5 7.5 0 0 1 7.5 7.5v14a7.5 7.5 0 0 1-7.5 7.5h-1z" fill="#0a7c7d" /><circle cx="16.5" cy="24.5" r="8.6" fill="#fff" /><circle cx="16.5" cy="24.5" r="4.6" fill="#2a2523" /><path d="M7.5 15.5h5" stroke={light} strokeWidth="3.2" strokeLinecap="round" /></S>,
  /** his tail, lying as it does on its own screen: gold stripes for the days in a row, his own when there are none. The one at its tip is today's, and until today is spoken it is only its edge. */
  tail: (gold: boolean, today = true) => (
    <svg viewBox="3 0 45 48" width="100%" height="100%" fill="none" aria-hidden="true">
      <path d={TAIL} stroke="#ec6438" strokeWidth="17" strokeLinecap="round" />
      <path d={TAIL} stroke={gold ? "#ffc21a" : "#fbcfa2"} strokeWidth="17" strokeDasharray="0 1.4 7 3.4 7 3.6 7 99" />
      {today ? null : <path d={TAIL} stroke="var(--ground)" strokeWidth="13.6" strokeDasharray="0 24.1 3.6 99" />}
      <path d="M36 15.5V12.5" stroke="var(--demos-dark, #6e2518)" strokeWidth="17.4" strokeLinecap="round" />
    </svg>
  ),
  /** gold, with three bars of the line on it. Where it is under 24, or cannot be spent, it is `Coin`'s to draw. */
  coin: <Coin />,
  /** earned: gold with one shade on its far side. The empty one is the same shape in the ground's grey, and never an outline. */
  star: <S><path d={STAR} fill="#ffb800" /><path d="M24 4.9c1.1 0 2.1.9 2.9 2.8l3.2 6.1c.7 1.3 1.9 2.1 3.2 2.3l6.8 1.2c4.1.7 4.7 2.6 1.8 5.5l-4.8 5c-1 1.1-1.7 2.3-1.5 3.7l1 6.9c.6 4.1-1 5.3-4.7 3.4L26 38.8c-.6-.3-1.3-.5-2-.5 6.5-4 9.5-9.3 9-15.3-.4-5.6-3.6-10.5-9-18.1z" fill="#eb9500" /><path d="m13.5 20.7 5.3-1" stroke={light} strokeWidth="3.6" strokeLinecap="round" /></S>,
  slot: <S><path d={STAR} fill="var(--off)" /></S>,
  /*
   * The tab bar. Each is in the parts it needs to do its one thing, once, when it is chosen (the
   * tabs' own stylesheet does it, components/Nav.tsx), and standing still each is one picture:
   *   record  `tab-turns`, the vinyl, about its own middle under an arm that stays. A record is the
   *           same all the way round, so what shows that it turns is `tab-turning`: a few ums and a
   *           light on it, there only while it goes. Its deck is orange for as long as there is
   *           something to press on Today (`--deck`, `--deck-lip`, `--deck-label`).
   *   games   `tab-hops`, the die, and two sets of faces for it, `tab-face-a` and `tab-face-b` (at nought)
   *   sleeve  `tab-slides`, the disc, along its own way out
   *   face    `tab-lid`, over the eye on our right: up out of sight, and down it is a wink
   */
  record: <S><circle cx="21" cy="28.5" r="18.5" fill="var(--deck-lip, #bf4300)" /><circle cx="21" cy="25.5" r="18.5" fill="var(--deck, #f5600a)" /><g className="tab-turns"><circle cx="21" cy="25.5" r="15.8" fill="#2a2523" /><g className="tab-turning" opacity="0"><path d="M21 25.500 16.900 11.900A14.200 14.200 0 0 1 25.100 11.900ZM21 25.500 25.100 39.100A14.200 14.200 0 0 1 16.900 39.100Z" fill="#fff" opacity=".2" /><path d="M33.500 21v4M10 32.300l2.400-2M29.400 37.300l-1.800-2.600" stroke="#fff" strokeWidth="2.400" strokeLinecap="round" /></g><circle cx="21" cy="25.5" r="11.2" fill="none" stroke="#6a615c" strokeWidth="1.5" /><circle cx="21" cy="25.5" r="6.4" fill="var(--deck-label, #f5600a)" /><circle cx="21" cy="25.5" r="1.7" fill="#fff" /></g><path d="M41 10.5 38.5 20 32 26.5" stroke="#8894a3" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" fill="none" /><circle cx="42" cy="7.5" r="5.5" fill="#6d7988" /></S>,
  games: <S moves><g className="tab-hops"><path d="M24 4 44 15v18L24 44 4 33V15z" fill="#8a4dff" /><path d="M24 24 44 15v18L24 44z" fill="#6530c8" /><path d="M24 24 4 15l20-11 20 11z" fill="#b08aff" /><g className="tab-face-a"><circle cx="24" cy="14.5" r="3.2" fill="#fff" /><circle cx="14" cy="27" r="2.9" fill="#fff" /><circle cx="30.5" cy="35" r="2.6" fill="#d8c6ff" /><circle cx="37.5" cy="24" r="2.6" fill="#d8c6ff" /></g><g className="tab-face-b" opacity="0"><circle cx="15" cy="15" r="2.8" fill="#fff" /><circle cx="24" cy="14.5" r="2.8" fill="#fff" /><circle cx="33" cy="14.500" r="2.8" fill="#fff" /><circle cx="9.500" cy="22.500" r="2.6" fill="#fff" /><circle cx="18.500" cy="34" r="2.6" fill="#fff" /><circle cx="34" cy="29.500" r="2.900" fill="#d8c6ff" /></g></g></S>,
  /* the games, each the one thing you would hold in it */
  /** Q&A: what you are saying, and him cutting in on it */
  qa: <S><path d="M19 4c9.4 0 16.5 5.8 16.5 13.5S28.4 31 19 31c-1.5 0-3-.2-4.4-.5l-6.3 4.2c-1 .6-2.2-.2-1.9-1.4l1.1-5.6C4.3 25.2 2.5 21.6 2.5 17.5 2.5 9.8 9.6 4 19 4z" fill="#2b66ff"/><path d="M11 13.5h15M11 20h7" stroke="#fff" strokeWidth="3.6" strokeLinecap="round"/><path d="M33 18.5c7.3 0 12.8 4.9 12.8 11.4 0 3.5-1.6 6.5-4.1 8.6l.9 4.6c.2 1.2-1 2-2 1.4l-5-3.4c-.9.1-1.7.2-2.6.2-7.3 0-12.8-4.9-12.8-11.4S25.7 18.5 33 18.5z" fill="#ff8a00"/><path d="M40.2 20.7c3.4 2 5.6 5.4 5.6 9.2 0 3.5-1.6 6.5-4.1 8.6l.9 4.6c.2 1.2-1 2-2 1.4l-5-3.4c4.7-1 8.2-5.2 8.2-11 0-3.6-1.3-6.9-3.6-9.4z" fill="#d96f00"/><path d="M29.3 27c.3-2.1 1.8-3.3 3.9-3.3 2.2 0 3.8 1.3 3.8 3.2 0 2.7-3.5 2.8-3.5 5.4" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round"/><circle cx="33.4" cy="36.6" r="2" fill="#fff"/></S>,
  /** Hostile Q&A: a question with horns on it */
  horns: <S><path d="M9.5 17C5 14 3.5 8.5 5 3.2c.2-.9 1.3-1 1.8-.3C9.3 6.6 13 8.5 18 9zM38.5 17c4.5-3 6-8.5 4.5-13.8-.2-.9-1.3-1-1.8-.3C38.7 6.6 35 8.5 30 9z" fill="#ffb800"/><path d="M24 8c11 0 19 6.7 19 16s-8 16-19 16c-1.7 0-3.3-.2-4.9-.5l-8.8 5.4c-1 .6-2.2-.3-1.9-1.4l1.6-7.3C7 33.3 5 29 5 24 5 14.7 13 8 24 8z" fill="#f2433d"/><path d="M33 10.2c6.3 2.6 10 7.5 10 13.8 0 9.3-8 16-19 16-1.7 0-3.3-.2-4.9-.5C30 38.2 37.5 31 37.5 22.7c0-4.9-1.7-9.3-4.5-12.5z" fill="#c22a25"/><path d="M14.6 19.3c.4-2.6 2.2-4.1 4.8-4.1 2.7 0 4.6 1.6 4.6 4 0 3.3-4.3 3.5-4.3 6.7" fill="none" stroke="#fff" strokeWidth="3.9" strokeLinecap="round"/><circle cx="19.7" cy="31.2" r="2.4" fill="#fff"/><path d="M30.2 15.8v9.7" stroke="#fff" strokeWidth="4.2" strokeLinecap="round"/><circle cx="30.2" cy="31.2" r="2.4" fill="#fff"/></S>,
  /** the practice interview: the pen he wants sold to him */
  pen: <S><g transform="rotate(42 24 24)"><rect x="21" y="-3" width="6" height="8" rx="2.2" fill="#8894a3"/><path d="M17.8 5.5A3.5 3.5 0 0 1 21.3 2h5.4a3.5 3.5 0 0 1 3.5 3.5V31H17.8z" fill="#2b66ff"/><path d="M25.7 2h1a3.5 3.5 0 0 1 3.5 3.5V31h-4.5z" fill="#1c49c4"/><path d="M17.8 27h12.4v5.5H17.8z" fill="#ffb800"/><path d="M25.7 27h4.5v5.5h-4.5z" fill="#d18f00"/><path d="M17.8 32.5h12.4l-4.5 13c-.6 1.7-2.8 1.7-3.4 0z" fill="#dfe5ee"/><path d="M25.7 32.5h4.5l-4.5 13c-.3.9-1 1.3-1.7 1.3z" fill="#b9c3d1"/><path d="m22.3 45.5 1.7 4.8 1.7-4.8c-1.1.8-2.3.8-3.4 0z" fill="#6d7988"/><rect x="28.6" y="6" width="4.2" height="16" rx="2.1" fill="#ffc21a"/><path d="M21.2 8.5v8" stroke="#fff" strokeOpacity=".5" strokeWidth="2.4" strokeLinecap="round"/></g></S>,
  /** something recorded somewhere else */
  tape: <S><rect x="2.5" y="7.5" width="43" height="33" rx="6" fill="#0ea5a5"/><path d="M37.5 7.5h2a6 6 0 0 1 6 6v21a6 6 0 0 1-6 6h-2z" fill="#0a7c7d"/><path d="M7.5 15.5a3.5 3.5 0 0 1 3.5-3.5h26a3.5 3.5 0 0 1 3.5 3.5v12a3.5 3.5 0 0 1-3.5 3.5H11a3.5 3.5 0 0 1-3.5-3.5z" fill="#fff"/><path d="M7.5 15.5a3.5 3.5 0 0 1 3.5-3.5h26a3.5 3.5 0 0 1 3.5 3.5v1.5h-33z" fill="#ffb800"/><rect x="13" y="19" width="22" height="9.6" rx="4.8" fill="#2a2523"/><circle cx="17.9" cy="23.8" r="2.5" fill="#fff"/><circle cx="30.1" cy="23.8" r="2.5" fill="#fff"/><path d="m13 40.5 2-5.2a2.5 2.5 0 0 1 2.3-1.6h13.4a2.5 2.5 0 0 1 2.3 1.6l2 5.2z" fill="#0a7c7d"/></S>,
  /** Speed rush */
  sand: <S><path d="M12 8h24c0 9-8.5 11-8.5 16S36 31 36 40H12c0-9 8.5-11 8.5-16S12 17 12 8z" fill="#cfe0ff"/><path d="M15.3 15h17.4c-2 4.3-6.3 5.5-7.5 8.3h-2.4c-1.2-2.8-5.5-4-7.5-8.3z" fill="#ffb800"/><path d="M24 22v11" stroke="#ffb800" strokeWidth="2.6" strokeLinecap="round"/><path d="M13 40c1-5.5 6-8.5 11-8.5s10 3 11 8.5z" fill="#ffb800"/><path d="M27 31.9c4 1 7.2 3.7 8 8.1h-5.5c0-3.3-.8-6.1-2.5-8.1z" fill="#eb9500"/><rect x="7" y="2.5" width="34" height="8" rx="4" fill="#8a4dff"/><path d="M33 2.5h4a4 4 0 0 1 0 8h-4c1.2-2.5 1.2-5.5 0-8z" fill="#6530c8"/><rect x="7" y="37.5" width="34" height="8" rx="4" fill="#8a4dff"/><path d="M33 37.5h4a4 4 0 0 1 0 8h-4c1.2-2.5 1.2-5.5 0-8z" fill="#6530c8"/><path d="M12.5 5.7h6M12.5 40.7h6" stroke="#fff" strokeOpacity=".45" strokeWidth="2.4" strokeLinecap="round"/></S>,
  /** Interview */
  brief: <S><path d="M17 14v-3.5A4.5 4.5 0 0 1 21.5 6h5a4.5 4.5 0 0 1 4.5 4.5V14" fill="none" stroke="#8a4d14" strokeWidth="4.4"/><rect x="3" y="12.5" width="42" height="30" rx="6" fill="#c9772a"/><path d="M37 12.5h2a6 6 0 0 1 6 6v18a6 6 0 0 1-6 6h-2z" fill="#a35c18"/><path d="M3 18.5a6 6 0 0 1 6-6h30a6 6 0 0 1 6 6v6.3C39 28 31.8 29.5 24 29.5S9 28 3 24.8z" fill="#e8993f"/><path d="M37 12.5h2a6 6 0 0 1 6 6v6.3c-2.4 1.3-5.1 2.3-8 3.1z" fill="#c9772a"/><rect x="20" y="24.5" width="8" height="9.5" rx="2.6" fill="#ffc21a"/><path d="M24.8 24.5h.6a2.6 2.6 0 0 1 2.6 2.6v4.3a2.6 2.6 0 0 1-2.6 2.6h-.6z" fill="#e09e00"/><path d="M9.5 17.5h6" stroke="#fff" strokeOpacity=".45" strokeWidth="2.6" strokeLinecap="round"/></S>,
  /* what becomes of a recording (components/AiConsentGate.tsx) */
  /** a voice, and the words it turns into */
  heard: <S><g fill="var(--voice)"><rect x="1" y="17" width="5" height="14" rx="2.5" /><rect x="9" y="8" width="5" height="32" rx="2.5" /><rect x="17" y="14" width="5" height="20" rx="2.5" /></g><path d="M30.7 14.7h13.600M30.7 24h7.600M30.7 33.300h11.600" stroke="#2b66ff" strokeWidth="5.4" strokeLinecap="round" /></S>,
  /** and the words, on their way to him */
  read: <S><path d="M3.7 14.7h9.200M3.7 24h5.200M3.7 33.300h7.600" stroke="#2b66ff" strokeWidth="5.4" strokeLinecap="round" /><g transform="translate(16.2 9.6)"><Face size={31.8} /></g></S>,
  /** the weekly boss: him, and he means it. Never a watch: the boss has no clock anybody is told about. */
  boss: <Face size="100%" mean />,
};

/**
 * A coin, at the size it is drawn: one rim and three bars of the line, thick enough to be told
 * at 20, which is as small as it goes. From 24 it has its light. `pale` is on a grey key, for
 * what cannot be had yet: the same gold with the key's own colour coming through it.
 */
export function Coin({ size, pale = false }: { size?: number; pale?: boolean }) {
  return (
    <svg viewBox="0 0 48 48" width={size ?? "100%"} height={size ?? "100%"} opacity={pale ? 0.5 : undefined} aria-hidden="true">
      <circle cx="24" cy="24" r="23" fill="#d18f00" />
      <circle cx="24" cy="24" r="18" fill="#ffc21a" />
      <path d="M14.500 20.500v7M24 15.500v17M33.500 19v10" stroke="#a86c00" strokeWidth="5.4" strokeLinecap="round" />
      {size !== undefined && size < 24 ? null : <path d="M10.200 17.300A15.300 15.300 0 0 1 17.300 10.200" fill="none" stroke="#fff3c2" strokeWidth="3" strokeLinecap="round" />}
    </svg>
  );
}

/** Demos's face alone, for a tab or a coin: ears, brows, eyes, muzzle. `mean` is the look he has over the boss (`focused`, components/demos/rig.ts), in a square of its own. `winks`: the eye on our right has a lid to shut (`tab-lid`), and it is up. */
export function Face({ size = 34, mean = false, winks = false }: { size?: number | string; mean?: boolean; winks?: boolean }) {
  return (
    <svg viewBox={mean ? "36 -19 328 328" : "36 0 328 290"} width={size} height={typeof size === "number" ? size * (mean ? 1 : 0.885) : size} aria-hidden="true">
      <path d="M80 122C54 76 50 30 72 16c22-12 70 12 92 48zM320 122c26-46 30-92 8-106-22-12-70 12-92 48z" fill="#fbcfa2" />
      <path d="M94 108C80 76 76 48 88 41c14-6 40 13 54 37zM306 108c14-32 18-60 6-67-14-6-40 13-54 37z" fill="#6e2518" />
      <path d="M200 46C278 46 332 92 339 158C340 170 346 178 358 183C351 193 343 197 335 198C337 207 333 215 324 219C304 252 256 272 200 272C144 272 96 252 76 219C67 215 63 207 65 198C57 197 49 193 42 183C54 178 60 170 61 158C68 92 122 46 200 46Z" fill="#ec6438" />
      <path d="M92 172c-22 12-26 50-2 70 22 16 48 20 56 12-24-22-32-54-24-78-8-10-22-10-30-4zM308 172c22 12 26 50 2 70-22 16-48 20-56 12 24-22 32-54 24-78 8-10 22-10 30-4zM200 176c34 0 62 22 62 52 0 28-28 42-62 42s-62-14-62-42c0-30 28-52 62-52z" fill="#fff3e3" />
      {mean ? <>
        <ellipse cx="137" cy="113" rx="25" ry="12" fill="#fff3e3" transform="rotate(23 137 113)" /><ellipse cx="263" cy="113" rx="25" ry="12" fill="#fff3e3" transform="rotate(-23 263 113)" />
        {([[146, 1], [254, -1]] as const).map(([x, side]) => (
          <g key={x}>
            <path d={`M${x - 24.9} ${148.3 - 4.5 * side}Q${x} 154.5 ${x + 24.9} ${148.3 + 4.5 * side}A28 32 0 1 1 ${x - 24.9} ${148.3 - 4.5 * side}Z`} fill="#fff" />
            <path d={`M${x - 10.6} ${149.5 - 2 * side}Q${x + 4} 154 ${x + 18.6} ${149.5 + 2 * side}A20 24.5 0 1 1 ${x - 10.6} ${149.5 - 2 * side}Z`} fill="#2a1310" />
            <circle cx={x - 3} cy="161" r="7" fill="#fff" />
            <path d={`M${x - 28} ${148.3 - 4.5 * side}Q${x} 154.5 ${x + 28} ${148.3 + 4.5 * side}`} fill="none" stroke="#2a1310" strokeWidth="9" strokeLinecap="round" />
          </g>
        ))}
        <path d="M185 241Q205 250 222 233" fill="none" stroke="#2a1310" strokeWidth="8" strokeLinecap="round" />
      </> : <>
        <ellipse cx="137" cy="108" rx="25" ry="12" fill="#fff3e3" transform="rotate(15 137 108)" /><ellipse cx="263" cy="108" rx="25" ry="12" fill="#fff3e3" transform="rotate(-15 263 108)" />
        <ellipse cx="146" cy="163" rx="28" ry="32" fill="#fff" /><ellipse cx="254" cy="163" rx="28" ry="32" fill="#fff" /><ellipse cx="150" cy="164" rx="20" ry="25" fill="#2a1310" /><ellipse cx="258" cy="164" rx="20" ry="25" fill="#2a1310" />
        <circle cx="143" cy="154" r="8" fill="#fff" /><circle cx="251" cy="154" r="8" fill="#fff" />
        {winks ? <><clipPath id="face-winks"><ellipse cx="254" cy="163" rx="30" ry="34" /></clipPath><g clipPath="url(#face-winks)"><g className="tab-lid" transform="translate(0 -78)"><path d="M216 90h76v82q-38 24-76 0z" fill="#ec6438" /><path d="M222 166q32 30 64 0" fill="none" stroke="#2a1310" strokeWidth="13" strokeLinecap="round" /></g></g></> : null}
      </>}
      <path d="M176 196q24-9 48 0q3 15-17 26q-7 4-14 0q-20-11-17-26z" fill="#2a1310" />
    </svg>
  );
}
