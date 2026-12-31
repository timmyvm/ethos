/**
 * The flat pictures beside words: one base, one shade, one small light, no
 * outline, on a 48 grid. The same recipe as the stat marks (components/icons/flat),
 * so a briefcase, a record and an ice cube look drawn by one hand.
 */
import type { ReactNode } from "react";

const S = ({ children, moves = false }: { children: ReactNode; /** something in it goes outside its square for a moment */ moves?: boolean }) => <svg viewBox="0 0 48 48" width="100%" height="100%" overflow={moves ? "visible" : undefined} aria-hidden="true">{children}</svg>;
const light = "rgb(255 255 255 / .38)";
const STAR = "M21.1 7.7Q24 2.2 26.9 7.7L30.1 13.8Q31.2 15.7 33.3 16.1L40.1 17.3Q46.3 18.4 41.9 22.8L37.1 27.8Q35.6 29.4 35.9 31.5L36.9 38.4Q37.8 44.5 32.2 41.8L26 38.8Q24 37.8 22 38.8L15.8 41.8Q10.2 44.5 11.1 38.4L12.1 31.5Q12.4 29.4 10.9 27.8L6.1 22.8Q1.7 18.4 7.9 17.3L14.7 16.1Q16.8 15.7 17.9 13.8Z";

/** along his tail, from its rounded end to the tip, and the place that is so far along it and so far across */
const TAIL = "M11.5 37.2C24 39.6 35.6 37 36 13";
const onTail = (along: number, across: number): string => {
  const c = (t: number, i: 0 | 1) => [[11.5, 24, 35.6, 36], [37.2, 39.6, 37, 13]][i].reduce((sum, p, n) => sum + p * [1, 3, 3, 1][n] * (1 - t) ** (3 - n) * t ** n, 0);
  let t = 0;
  for (let far = 0; far < along && t < 1; t += 0.01) far += Math.hypot(c(t + 0.01, 0) - c(t, 0), c(t + 0.01, 1) - c(t, 1));
  const [dx, dy] = [c(t + 0.01, 0) - c(t - 0.01, 0), c(t + 0.01, 1) - c(t - 0.01, 1)];
  const m = Math.hypot(dx, dy);
  return `${(c(t, 0) - (dy / m) * across * 8.5).toFixed(1)} ${(c(t, 1) + (dx / m) * across * 8.5).toFixed(1)}`;
};
/** His tail as it is on Today, 28 high: what is on it fills it from his end to the tip, and there is never more than can be told there. */
function SmallTail({ gold, today, days }: { gold: boolean; today: boolean; days?: number }) {
  const [woven, since] = days === undefined ? [0, today ? 3 : 2] : [Math.floor(days / 28), days % 28];
  const bands = Math.min(2, woven);
  const stripes = Math.min(woven ? 3 - bands : 5, since + (today ? 0 : 1));
  /* each with how long it is against a stripe */
  const all = [...Array(Math.max(0, (woven ? 2 : 3) - bands - stripes)).fill(["own", 1]), ...Array(bands).fill(["band", 2]), ...Array(stripes).fill(["day", 1])] as ["own" | "band" | "day", number][];
  const GAP = 0.5;
  const one = 28 / (all.reduce((sum, [, long]) => sum + long, 0) + (all.length - 1) * GAP);
  let far = 1.4;
  const at = all.map(([what, long]) => { const from = far; far += (long + GAP) * one; return { what, from, long: long * one }; });
  const line = (paint: string, from: number, long: number, wide = 17) => <path key={`${from} ${paint}`} d={TAIL} stroke={paint} strokeWidth={wide} strokeDasharray={`0 ${from.toFixed(2)} ${long.toFixed(2)} 99`} />;
  const last = at[at.length - 1];
  return (
    <svg viewBox="3 0 45 48" width="100%" height="100%" fill="none" aria-hidden="true">
      <path d={TAIL} stroke="#ec6438" strokeWidth="17" strokeLinecap="round" />
      {at.map(({ what, from, long }) => line(what === "own" || !gold ? "#fbcfa2" : "#ffc21a", from, long))}
      {at.filter(({ what }) => what === "band").map(({ from, long }) => <path key={from} d={`M${[-0.92, -0.46, 0, 0.46, 0.92].map((v, i) => onTail(from + long / 2 + (i % 2 ? 1 : -1) * long * 0.19, v)).join("L")}`} stroke="#d18f00" strokeWidth="2.3" strokeLinejoin="round" />)}
      {today || !last ? null : line("var(--ground)", last.from + Math.min(1.6, last.long * 0.25), last.long - 2 * Math.min(1.6, last.long * 0.25), 13.6)}
      <path d="M36 15.5V12.5" stroke="var(--demos-dark, #6e2518)" strokeWidth="17.4" strokeLinecap="round" />
    </svg>
  );
}

/** How long to talk: the time, over as much of the recorder's row of dots as it is. */
const Length = ({ time, dots }: { time: string; dots: number }) => (
  <svg viewBox="0 0 64 64" width="100%" style={{ display: "block" }} aria-hidden="true">
    <text x="32" y="35" textAnchor="middle" fill="var(--ink)" style={{ font: "700 24px var(--font-lexend), system-ui, sans-serif", letterSpacing: "-0.035em" }}>{time}</text>
    {Array.from({ length: 10 }, (_, i) => <circle key={i} cx={5 + i * 6} cy="50" r="2.1" fill={i < dots ? "var(--ink)" : "var(--off)"} />)}
  </svg>
);

/* His face, a part at a time and in the rig's own units (components/demos/rig.ts): the whole of it is `Face`, and half of it is behind a door. */
const HEAD = <>
  <path d="M80 122C54 76 50 30 72 16c22-12 70 12 92 48zM320 122c26-46 30-92 8-106-22-12-70 12-92 48z" fill="#fbcfa2" />
  <path d="M94 108C80 76 76 48 88 41c14-6 40 13 54 37zM306 108c14-32 18-60 6-67-14-6-40 13-54 37z" fill="#6e2518" />
  <path d="M200 46C278 46 332 92 339 158C340 170 346 178 358 183C351 193 343 197 335 198C337 207 333 215 324 219C304 252 256 272 200 272C144 272 96 252 76 219C67 215 63 207 65 198C57 197 49 193 42 183C54 178 60 170 61 158C68 92 122 46 200 46Z" fill="#ec6438" />
  <path d="M92 172c-22 12-26 50-2 70 22 16 48 20 56 12-24-22-32-54-24-78-8-10-22-10-30-4zM308 172c22 12 26 50 2 70-22 16-48 20-56 12 24-22 32-54 24-78 8-10 22-10 30-4zM200 176c34 0 62 22 62 52 0 28-28 42-62 42s-62-14-62-42c0-30 28-52 62-52z" fill="#fff3e3" />
</>;
/** the light on it and the shade, where it is big enough to have any */
const LIT = <><path d="M328 16c22 14 18 56-6 90l-13-16c12-26 17-54 4-75 5-2 11-2 15 1z" fill="#efb27c" /><path d="M248 53C296 70 333 108 339 158 340 170 346 178 358 183 351 193 343 197 335 198 337 207 333 215 324 219 309 243 279 260 243 267 292 247 325 208 324 158 321 112 291 72 248 53Z" fill="#d04e28" /><path d="M308 172c22 12 26 50 2 70-7 5-14 9-21 11 21-20 29-52 19-81z" fill="#f6dcc2" /><path d="M61 158C68 92 122 46 200 46 210 46 220 47 229 48 154 44 82 88 70 162 68 172 62 180 52 185 48 187 45 186 42 183 54 178 60 170 61 158Z" fill="#f57f55" /></>;
const NOSE = <path d="M176 196q24-9 48 0q3 15-17 26q-7 4-14 0q-20-11-17-26z" fill="#2a1310" />;
const EYES = <>
  <ellipse cx="137" cy="108" rx="25" ry="12" fill="#fff3e3" transform="rotate(15 137 108)" /><ellipse cx="263" cy="108" rx="25" ry="12" fill="#fff3e3" transform="rotate(-15 263 108)" />
  <ellipse cx="146" cy="163" rx="28" ry="32" fill="#fff" /><ellipse cx="254" cy="163" rx="28" ry="32" fill="#fff" /><ellipse cx="150" cy="164" rx="20" ry="25" fill="#2a1310" /><ellipse cx="258" cy="164" rx="20" ry="25" fill="#2a1310" />
  <circle cx="143" cy="154" r="8" fill="#fff" /><circle cx="251" cy="154" r="8" fill="#fff" />
</>;
/** and when he means it */
const MEANT = <>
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
</>;

const Ink = ({ children }: { children: ReactNode }) => <S><g fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">{children}</g></S>;
/** A game's cover: a muted field, one geometric mark, and a light glyph. Full to the edges of a square. */
const Field = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true">{children}</svg>;
const Mark = ({ children }: { children: ReactNode }) => <g fill="none" stroke="#f7f3ee" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{children}</g>;
export const cover = {
  /** Interrupted: a door, cut across */
  qa: <Field><rect width="48" height="48" fill="#1F4A44" /><circle cx="38" cy="10" r="14" fill="#2d635b" /><Mark><path d="M16 36V14.5A2 2 0 0 1 18 12.5h10v23.5H18A2 2 0 0 1 16 34" /><path d="M28 13.2 35 16v20l-7 2.8" /><circle cx="25.4" cy="24" r="0.8" fill="#f7f3ee" stroke="none" /></Mark></Field>,
  /** Hostile Q&A: two marks facing */
  hostile: <Field><rect width="48" height="48" fill="#6E2518" /><path d="M0 32h48v16H0z" fill="#541c12" /><Mark><path d="M11 15h12a2.5 2.5 0 0 1 2.5 2.5v6A2.5 2.5 0 0 1 23 26h-5l-3.5 3V26H11a2.5 2.5 0 0 1-2.5-2.5v-6A2.5 2.5 0 0 1 11 15z" /><path d="M25 22h12a2.5 2.5 0 0 1 2.5 2.5v6A2.5 2.5 0 0 1 37 33h-1v3l-3.5-3H25a2.5 2.5 0 0 1-2.5-2.5v-6A2.5 2.5 0 0 1 25 22z" /></Mark></Field>,
  /** Sell me this pen */
  room: <Field><rect width="48" height="48" fill="#5B4D86" /><circle cx="12" cy="36" r="10" fill="#4a3e6e" /><Mark><path d="M29.5 12.5 35.5 18.5 19 35h-6v-6z" /><path d="M27 15 33 21" /></Mark></Field>,
  /** Interview: a case */
  interview: <Field><rect width="48" height="48" fill="#465166" /><rect x="0" y="0" width="48" height="14" fill="#3a4456" /><Mark><rect x="11" y="18" width="26" height="16" rx="2" /><path d="M19 18v-3a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v3" /><path d="M11 25h26" /></Mark></Field>,
  /** Speed rush: the glass */
  rush: <Field><rect width="48" height="48" fill="#1E2A52" /><path d="M28 0h20v48H34z" fill="#182344" /><Mark><path d="M16 11h16M16 37h16" /><path d="M18 11c0 7 6 9 6 13s-6 6-6 13" /><path d="M30 11c0 7-6 9-6 13s6 6 6 13" /></Mark></Field>,
};
/** The same on its own wall, where there is no card round it: a row of the Log, the label of a record. */
const Sleeved = ({ children }: { on?: string; children: ReactNode }) => <span aria-hidden="true" style={{ display: "grid", placeItems: "center", width: "100%", height: "100%", overflow: "hidden", borderRadius: "17%", background: "transparent", color: "#f7f3ee" }}>{children}</span>;

const PAGE = <Ink><path d="M14 8h14l8 8v24H14a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2z" /><path d="M28 8v8h8" /><path d="M18 24h12M18 30h8" /></Ink>;

/**
 * Him asleep, curled round his own tail, in a coin of night blue: a day off. The same drawing
 * as `asleep` (components/demos/rig.ts) in its own colours, without the light on it, because
 * it is on a row and in a strip, and every page has this file. The ground is `DAY_OFF`'s
 * (lib/picture.ts), and big he is the rig's own (components/shop/ItemArt.tsx).
 */
const NAP = <S><circle cx="24" cy="24" r="24" fill="#2a2623" /><g transform="scale(.0992) translate(58 -10.400) scale(.88)"><path d="M92 430C74 330 150 236 284 232 394 230 442 318 438 386 436 416 420 430 398 430Z" fill="#ec6438" /><path d="M300 416C276 372 316 316 372 318 420 320 442 360 438 396" fill="none" stroke="#f57f55" strokeWidth="11" strokeLinecap="round" /><g fill="none" strokeWidth="66"><path d="M396 392C350 398 250 398 96 397" stroke="#ec6438" /><path d="M396 392C350 398 250 398 96 397" stroke="#fbcfa2" strokeDasharray="0 34 28 26 28 26 28 26 28 999" /><path d="M150 397H96" stroke="#6e2518" strokeLinecap="round" /></g><g transform="translate(-64 128) rotate(-5 200 262)"><path d="M80 122C54 76 50 30 72 16c22-12 70 12 92 48zM320 122c26-46 30-92 8-106-22-12-70 12-92 48z" fill="#fbcfa2" /><path d="M94 108C80 76 76 48 88 41c14-6 40 13 54 37zM306 108c14-32 18-60 6-67-14-6-40 13-54 37z" fill="#6e2518" /><path d="M200 46C278 46 332 92 339 158C340 170 346 178 358 183C351 193 343 197 335 198C337 207 333 215 324 219C304 252 256 272 200 272C144 272 96 252 76 219C67 215 63 207 65 198C57 197 49 193 42 183C54 178 60 170 61 158C68 92 122 46 200 46Z" fill="#ec6438" /><path d="M92 172c-22 12-26 50-2 70 22 16 48 20 56 12-24-22-32-54-24-78-8-10-22-10-30-4zM308 172c22 12 26 50 2 70-22 16-48 20-56 12 24-22 32-54 24-78 8-10 22-10 30-4zM200 176c34 0 62 22 62 52 0 28-28 42-62 42s-62-14-62-42c0-30 28-52 62-52z" fill="#fff3e3" /><path d="M124 163q22 21 44 0M232 163q22 21 44 0" fill="none" stroke="#2a1310" strokeWidth="13" strokeLinecap="round" /><path d="M176 196q24-9 48 0q3 15-17 26q-7 4-14 0q-20-11-17-26z" fill="#2a1310" /><ellipse cx="137" cy="108" rx="25" ry="12" fill="#fff3e3" transform="rotate(15 137 108)" /><ellipse cx="263" cy="108" rx="25" ry="12" fill="#fff3e3" transform="rotate(-15 263 108)" /></g></g><path d="M32.700 13.900h2.400l-2.400 3.200h2.400M36.900 8.600h3l-3 4h3" fill="none" stroke="#d6d1cd" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round" /></S>;

export const art = {
  /** sharper at work or class: a page, one line of it ringed, and the pencil that did it. Two colours, and each of them holds on white and in the dark. */
  page: PAGE,
  stage: <Ink><rect x="8" y="10" width="32" height="20" rx="2" /><path d="M16 38h16M24 30v8" /><path d="M14 16h8M14 21h12" /></Ink>,
  feet: <Ink><path d="M12 14h24a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H22l-8 6v-6h-2a4 4 0 0 1-4-4V18a4 4 0 0 1 4-4z" /></Ink>,
  people: <Ink><circle cx="18" cy="16" r="5" /><path d="M9 36c0-6 4-9 9-9s9 3 9 9" /><circle cx="32" cy="18" r="4.2" /><path d="M26 36c.4-4.5 3.2-7 7.2-7 3.6 0 6.3 2.2 7.3 6" /></Ink>,
  um: <Ink><path d="M12 14h24a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H22l-8 6v-6h-2a4 4 0 0 1-4-4V18a4 4 0 0 1 4-4z" /><path d="M18 24h.1M24 24h.1M30 24h.1" /></Ink>,
  rush: <Ink><path d="M10 30a14 14 0 0 1 28 0" /><path d="M24 30 33 20" /><circle cx="24" cy="30" r="2" fill="currentColor" stroke="none" /></Ink>,
  trail: <Ink><path d="M10 16h20" /><path d="M10 24h12" /><path d="M10 32h6" /><path d="M34 18 38 32" /></Ink>,
  /** a day off: a night's sleep */
  dayoff: NAP,
  freeze: <Ink><path d="M18 14v20M30 14v20" /></Ink>,
  ramble: <Ink><path d="M8 16c8 0 8 8 16 8s8-8 16-8" /><path d="M8 28c8 0 8 8 16 8s8-6 16-6" /></Ink>,
  /** the same thing said again: one bubble in front of its double */
  twice: <Ink><path d="M10 12h16a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-8l-5 4v-4h0a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3z" /><path d="M20 20h16a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-1v4l-5-4h-10a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3z" /></Ink>,
  /** what he listens on */
  phones: <Ink><path d="M12 28v-5a12 12 0 0 1 24 0v5" /><rect x="8" y="26" width="8" height="12" rx="3" /><rect x="32" y="26" width="8" height="12" rx="3" /></Ink>,
  /** a voice, never a phone signal: five bars on a centre line, and a dot where there is none */
  voice: (hs: readonly number[]) => <S>{hs.map((h, i) => <rect key={i} x={3 + i * 9} y={24 - h / 2} width="6" height={h} rx="3" fill={h > 6 ? "var(--ink-2)" : "var(--voice-2)"} />)}</S>,
  length: (time: string, dots: number) => <Length time={time} dots={dots} />,
  /** the Log: a record half out of its sleeve, and apart from it (`tab-slides`) */
  sleeve: <S moves><g className="tab-slides"><circle cx="30" cy="24" r="16" fill="#2a2523" stroke="#6a615c" strokeWidth="1.4" /><circle cx="30" cy="24" r="6.5" fill="#ff4d90" /></g><rect x="2" y="6" width="28" height="36" rx="5" fill="#2b66ff" /><path d="M25 6a5 5 0 0 1 5 5v26a5 5 0 0 1-5 5h-2V6z" fill="#1c49c4" /><path d="M8 15h10M8 21h7" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" opacity=".9" /></S>,
  /** his tail, lying as it does on its own screen: a gold stripe for each of the days in a row, up to five, after what there is room for of his own; and from four weeks a woven band, with the days since. The one at its tip is today's, and until today is spoken it is only its edge. With no `days` it has three, gold or his own. */
  tail: (gold: boolean, today = true, days?: number) => <SmallTail gold={gold} today={today} days={days} />,
  /** gold, with three bars of the line on it. Where it is under 24, or cannot be spent, it is `Coin`'s to draw. */
  coin: <Coin />,
  /** earned: gold with one shade on its far side. The empty one is the same shape in the ground's grey, and never an outline. */
  star: <S><path d={STAR} fill="#d9a400" /></S>,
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
  /* the games, each on the wall of its own room (`cover`) */
  qa: <Sleeved>{cover.qa}</Sleeved>,
  horns: <Sleeved>{cover.hostile}</Sleeved>,
  pen: <Sleeved>{cover.room}</Sleeved>,
  /** something recorded somewhere else */
  tape: <Ink><path d="M10 30c4-10 8-10 12 0s8 10 12 0" /><path d="M12 36h24l-3 6H15z" /></Ink>,
  sand: <Sleeved>{cover.rush}</Sleeved>,
  brief: <Sleeved>{cover.interview}</Sleeved>,
  /* what becomes of a recording (components/AiConsentGate.tsx) */
  /** a voice, and the words it turns into */
  heard: <S><g fill="var(--voice)"><rect x="1" y="17" width="5" height="14" rx="2.5" /><rect x="9" y="8" width="5" height="32" rx="2.5" /><rect x="17" y="14" width="5" height="20" rx="2.5" /></g><path d="M30.7 14.7h13.600M30.7 24h7.600M30.7 33.300h11.600" stroke="#2b66ff" strokeWidth="5.4" strokeLinecap="round" /></S>,
  /** and the words, on their way to him */
  read: <S><path d="M3.7 14.7h9.200M3.7 24h5.200M3.7 33.300h7.600" stroke="#2b66ff" strokeWidth="5.4" strokeLinecap="round" /><g transform="translate(16.2 9.6)"><Face size={31.8} /></g></S>,
  /** the weekly boss: him, and he means it. Never a watch: the boss has no clock anybody is told about. */
  boss: <Face size="100%" mean />,
};

/** One 24 grid, outline at rest and filled when the tab is lit. */
const T = ({ line, solid }: { line: ReactNode; solid: ReactNode }) => (
  <span className="tab-ico">
    <svg className="tab-ico-line" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{line}</svg>
    <svg className="tab-ico-solid" viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">{solid}</svg>
  </span>
);

export const tabIcon = {
  today: <T
    line={<><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0" /><path d="M12 17.5V21" /><path d="M8.5 21h7" /></>}
    solid={<><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" /><path d="M12 17.5V21" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" /><path d="M8.5 21h7" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" /></>}
  />,
  games: <T
    line={<><rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2" /><rect x="13" y="3.5" width="7.5" height="7.5" rx="2" /><rect x="3.5" y="13" width="7.5" height="7.5" rx="2" /><rect x="13" y="13" width="7.5" height="7.5" rx="2" /></>}
    solid={<><rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2" /><rect x="13" y="3.5" width="7.5" height="7.5" rx="2" /><rect x="3.5" y="13" width="7.5" height="7.5" rx="2" /><rect x="13" y="13" width="7.5" height="7.5" rx="2" /></>}
  />,
  log: <T
    line={<><circle cx="4.5" cy="6" r="1" fill="currentColor" stroke="none" /><circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none" /><circle cx="4.5" cy="18" r="1" fill="currentColor" stroke="none" /><path d="M9 6h11" /><path d="M9 12h11" /><path d="M9 18h11" /></>}
    solid={<><circle cx="4.5" cy="6" r="1.15" /><circle cx="4.5" cy="12" r="1.15" /><circle cx="4.5" cy="18" r="1.15" /><path d="M9 6h11" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" /><path d="M9 12h11" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" /><path d="M9 18h11" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" /></>}
  />,
  you: <T
    line={<><circle cx="12" cy="8" r="3.75" /><path d="M4.75 20.5a7.25 7.25 0 0 1 14.5 0" /></>}
    solid={<><circle cx="12" cy="8" r="3.75" /><path d="M4.75 20.5a7.25 7.25 0 0 1 14.5 0Z" /></>}
  />,
};

/**
 * A coin, at the size it is drawn: one rim and three bars of the line, thick enough to be told
 * at 20, which is as small as it goes. From 24 it has its light. `pale` is on a grey key, for
 * what cannot be had yet: the same gold with the key's own colour coming through it.
 */
export function Coin({ size, pale = false }: { size?: number; pale?: boolean }) {
  return (
    <svg viewBox="0 0 48 48" width={size ?? "100%"} height={size ?? "100%"} opacity={pale ? 0.5 : undefined} aria-hidden="true">
      <circle cx="24" cy="24" r="23" fill="#b8860b" />
      <circle cx="24" cy="24" r="20.5" fill="#d9a400" />
      <path d="M14.500 20.500v7M24 15.500v17M33.500 19v10" stroke="#8a6a08" strokeWidth="5.4" strokeLinecap="round" />
    </svg>
  );
}

/** Demos's face alone, for a tab or a coin: ears, brows, eyes, muzzle. `mean` is the look he has over the boss (`focused`, components/demos/rig.ts), in a square of its own. `winks`: the eye on our right has a lid to shut (`tab-lid`), and it is up. */
export function Face({ size = 34, mean = false, winks = false }: { size?: number | string; mean?: boolean; winks?: boolean }) {
  return (
    <svg viewBox={mean ? "36 -19 328 328" : "36 0 328 290"} width={size} height={typeof size === "number" ? size * (mean ? 1 : 0.885) : size} aria-hidden="true">
      {HEAD}
      {mean ? MEANT : <>
        {EYES}
        {winks ? <><clipPath id="face-winks"><ellipse cx="254" cy="163" rx="30" ry="34" /></clipPath><g clipPath="url(#face-winks)"><g className="tab-lid" transform="translate(0 -78)"><path d="M216 90h76v82q-38 24-76 0z" fill="#ec6438" /><path d="M222 166q32 30 64 0" fill="none" stroke="#2a1310" strokeWidth="13" strokeLinecap="round" /></g></g></> : null}
      </>}
      {NOSE}
    </svg>
  );
}
