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

/** The pen he wants sold to him, on a 48 grid. */
const PEN = <g transform="rotate(42 24 24)"><rect x="21" y="-3" width="6" height="8" rx="2.2" fill="#8894a3"/><path d="M17.8 5.5A3.5 3.5 0 0 1 21.3 2h5.4a3.5 3.5 0 0 1 3.5 3.5V31H17.8z" fill="#2b66ff"/><path d="M25.7 2h1a3.5 3.5 0 0 1 3.5 3.5V31h-4.5z" fill="#1c49c4"/><path d="M17.8 27h12.4v5.5H17.8z" fill="#ffb800"/><path d="M25.7 27h4.5v5.5h-4.5z" fill="#d18f00"/><path d="M17.8 32.5h12.4l-4.5 13c-.6 1.7-2.8 1.7-3.4 0z" fill="#dfe5ee"/><path d="M25.7 32.5h4.5l-4.5 13c-.3.9-1 1.3-1.7 1.3z" fill="#b9c3d1"/><path d="m22.3 45.5 1.7 4.8 1.7-4.8c-1.1.8-2.3.8-3.4 0z" fill="#6d7988"/><rect x="28.6" y="6" width="4.2" height="16" rx="2.1" fill="#ffc21a"/><path d="M21.2 8.5v8" stroke="#fff" strokeOpacity=".5" strokeWidth="2.4" strokeLinecap="round"/></g>;

const C = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 84 84" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{children}</svg>;
/**
 * The games, each the thing in its own room (components/rep/sets, components/hostile, components/room):
 * what is on the card is what they get. Full to the edges of a square, and nothing where the wall is,
 * because the wall is the card's own colour (`MENU` in lib/games-menu.ts).
 */
export const cover = {
  /** Interrupted: the door is ajar, and there is half of him in it */
  qa: <C>
    <path d="M9 84V13a6 6 0 0 1 6-6h54a6 6 0 0 1 6 6v71z" fill="#163732" />
    <path d="M16 14h52v70H16z" fill="#f7c98b" />
    {/* cut off by the door, and not by an svg of its own: what a card says of the picture on it would be said of that one too */}
    <clipPath id="cover-door"><path d="M16 14h32v70H16z" /></clipPath><g clipPath="url(#cover-door)"><g transform="translate(-.5 14.500) rotate(6 42 55) scale(.224)"><path d="M150 254C138 292 134 330 138 380H262C266 330 262 292 250 254Z" fill="#ec6438" /><path d="M152 278C120 290 104 316 112 352h40z" fill="#6e2518" /><ellipse cx="204" cy="338" rx="37" ry="48" fill="#fff3e3" />{HEAD}{LIT}{EYES}{NOSE}<path d="M182 243q20 10 40-6" fill="none" stroke="#2a1310" strokeWidth="9" strokeLinecap="round" /></g></g>
    <path d="M48 14h20v70H48z" fill="#2f6b61" />
    <path d="M48 14h2.200v70H48z" fill="#4a8f82" />
    <path d="M54 21h9.500v22H54zM54 49h9.500v28H54z" fill="#285b53" />
    <path d="M54.500 46h-6.500" stroke="#e09e00" strokeWidth="2.600" strokeLinecap="round" /><circle cx="54.500" cy="46" r="3" fill="#ffc53d" />
    <path d="M46 66.600h6.500M46 71h7.500M46 75.400h7.200M46 79.800h5.800" stroke="#561a10" strokeWidth="4.400" strokeLinecap="round" />
    <path d="M46 66h6.100M46 70.400h7.100M46 74.800h6.800M46 79.200h5.400" stroke="#6e2518" strokeWidth="3.700" strokeLinecap="round" />
  </C>,
  /** Hostile Q&A: he has come so close that his cheeks do not go on it */
  hostile: <C><g transform="translate(-20.600 4) scale(.313)">{HEAD}{LIT}{MEANT}{NOSE}</g></C>,
  /** Sell me this pen */
  room: <C><g transform="translate(-1.800 -3) scale(1.850)">{PEN}</g></C>,
  /** Interview: the clock on the wall of it, with a third of its face green */
  interview: <C>
    <circle cx="42" cy="42" r="34.500" fill="#22283a" /><path d="M64 15.500A34.500 34.500 0 1 1 20 68.500 34.500 34.500 0 0 0 64 15.500Z" fill="#171c2b" />
    <circle cx="42" cy="42" r="28" fill="#fff" /><path d="M42 42 17.750 56A28 28 0 0 1 42 14Z" fill="#2fb765" />
    <path d="M61 21.500A28 28 0 0 1 24 63.400 28 28 0 0 0 61 21.500Z" fill="#d9e2ec" /><path d="M42 42 17.750 56A28 28 0 0 0 24 63.400L42 42Z" fill="#fff" />
    <path d="M42 17.500V21M66.500 42H63M42 66.500V63" stroke="#8d98a8" strokeWidth="3.200" strokeLinecap="round" />
    <path d="M42 42 55 58.500" stroke="#22283a" strokeWidth="6" strokeLinecap="round" /><circle cx="42" cy="42" r="4.600" fill="#22283a" />
    <path d="M13.500 33.500A30 30 0 0 1 25 17" fill="none" stroke="#fff" strokeOpacity=".3" strokeWidth="3" strokeLinecap="round" />
  </C>,
  /** Speed rush: the glass he is in the bottom of, with half its sand down */
  rush: <C>
    <path d="M67.500 13C67.500 33.300 44.600 37.100 44.600 42S67.500 50.700 67.500 71H16.500C16.500 50.700 39.400 46.900 39.400 42S16.500 33.300 16.500 13Z" fill="#33447c" />
    <path d="M62.800 27C56.100 35.600 44.600 38.500 44.600 42H39.400C39.400 38.500 27.900 35.600 21.200 27Q42 31 62.800 27Z" fill="#f3d9a4" /><path d="M62.800 27C56.100 35.600 44.600 38.500 44.600 42H42C44 36 52 33 54.500 28.300Q58.700 27.800 62.800 27Z" fill="#dcb876" />
    <path d="M42 41V52" stroke="#f3d9a4" strokeWidth="3.200" />
    <path d="M64.800 60C66.400 63 67.500 66.600 67.500 71H16.500C16.500 66.600 17.600 63 19.200 60Q33 51.500 42 48.500Q51 51.500 64.800 60Z" fill="#f3d9a4" /><path d="M64.800 60C66.400 63 67.500 66.600 67.500 71H54Q54 57.500 46 50.300Q54 53.600 64.800 60Z" fill="#dcb876" />
    <path d="M21.500 18.500q1.300 6 5.500 10M21 65q1-6 5-9.500" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="3.400" strokeLinecap="round" />
    <rect x="10" y="5" width="64" height="10" rx="5" fill="#1c49c4" /><rect x="10" y="5" width="64" height="7" rx="3.500" fill="#2b66ff" /><rect x="10" y="69" width="64" height="10" rx="5" fill="#1c49c4" /><rect x="10" y="69" width="64" height="7" rx="3.500" fill="#2b66ff" />
  </C>,
};
/** The same on its own wall, where there is no card round it: a row of the Log, the label of a record. */
const Sleeved = ({ on, children }: { on: string; children: ReactNode }) => <span aria-hidden="true" style={{ display: "block", width: "100%", height: "100%", overflow: "hidden", borderRadius: "17%", background: on }}>{children}</span>;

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
  stage: <S><path d="m15 33-5 11M33 33l5 11M24 33v11" stroke="#8a7f78" strokeWidth="4" strokeLinecap="round" /><rect x="3" y="7" width="42" height="28" rx="5" fill="#2b66ff" /><path d="M37 7h3a5 5 0 0 1 5 5v18a5 5 0 0 1-5 5h-3z" fill="#1c49c4" /><rect x="8" y="12" width="32" height="18" rx="2.5" fill="#fff" /><rect x="12" y="21" width="5" height="6" rx="1.5" fill="#94b6ff" /><rect x="20" y="18" width="5" height="9" rx="1.5" fill="#5c8cff" /><rect x="28" y="15" width="5" height="12" rx="1.5" fill="#ffb800" /><rect x="19" y="3" width="10" height="5" rx="2.5" fill="#1c49c4" /></S>,
  feet: <S><path d="M24 4c11.6 0 20 7.2 20 17s-8.4 17-20 17c-1.7 0-3.3-.2-4.9-.5L9.6 43.7c-1 .6-2.2-.3-1.9-1.4l1.6-7.9C6 31.3 4 26.5 4 21 4 11.2 12.4 4 24 4z" fill="#ff8a00" /><path d="M33 6.2C39.7 8.9 44 14.3 44 21c0 9.8-8.4 17-20 17-1.7 0-3.3-.2-4.9-.5 11-1.2 18.9-9 18.9-17.8 0-5.2-1.9-10-5-13.5z" fill="#d96f00" /><path d="M26.8 9.5 14.9 22.7c-.7.8-.1 2 .9 2h5.9l-1.9 7.7c-.3 1.2 1.2 2 2 1.1l12-13.4c.7-.8.1-2-.9-2h-5.7l1.6-7.5c.3-1.2-1.2-2-2-1.1z" fill="#fff" /></S>,
  people: <S><path d="M31 17c7.7 0 14 5 14 11.5 0 3.4-1.7 6.4-4.4 8.5l1.2 5.6c.2 1-.9 1.7-1.7 1.2l-6-3.7c-1 .2-2 .3-3.1.3-7.7 0-14-5-14-11.9S23.3 17 31 17z" fill="#0ea5a5" /><path d="M39 19.3c3.7 2 6 5.4 6 9.2 0 3.4-1.7 6.4-4.4 8.5l1.2 5.6c.2 1-.9 1.7-1.7 1.2l-6-3.7c6.3-1.9 8.9-7.6 8-12.6-.5-3-1.5-5.9-3.1-8.2z" fill="#0a7c7d" /><path d="M18 4C9.7 4 3 9.5 3 16.5c0 3.7 1.9 7 4.9 9.3l-1.3 6c-.2 1 .9 1.8 1.8 1.2l6.5-4c1 .1 2.1.2 3.1.2 8.3 0 15-5.5 15-12.7S26.3 4 18 4z" fill="#ffb800" /><circle cx="11.5" cy="16.5" r="2.3" fill="#fff" /><circle cx="18" cy="16.5" r="2.3" fill="#fff" /><circle cx="24.5" cy="16.5" r="2.3" fill="#fff" /></S>,
  um: <S><path d="M24 5c11.6 0 21 7 21 16.5S35.6 38 24 38c-1.9 0-3.8-.2-5.5-.6L9.2 43.5c-1 .6-2.2-.3-1.9-1.4l1.7-7.5C5.3 31.5 3 26.8 3 21.5 3 12 12.4 5 24 5z" fill="#e83a80" /><path d="M36 8c5.5 3 9 7.9 9 13.5C45 31 35.6 38 24 38c-1.9 0-3.8-.2-5.5-.6C29.5 36.6 39 30 39 20c0-4.5-1-8.8-3-12z" fill="#b92a63" /><path d="M9.8 17v6.2c0 3 1.9 4.6 4.6 4.6s4.6-1.6 4.6-4.6V17M24 27.8V17m0 4.2c0-2.7 1.5-4.4 3.9-4.4s3.7 1.6 3.7 4.2v6.8m0-6.6c0-2.7 1.6-4.4 3.9-4.4 2.5 0 3.7 1.6 3.7 4.2v6.8" fill="none" stroke="#fff" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" /></S>,
  rush: <S><path d="M24 8c11.6 0 21 9.2 21 20.5 0 4-1.2 7.7-3.2 10.8-.5.8-1.4 1.2-2.3 1.2h-31c-.9 0-1.8-.4-2.3-1.2A19.9 19.9 0 0 1 3 28.5C3 17.2 12.4 8 24 8z" fill="#1fa85a" /><path d="M35 11c6 3.6 10 10 10 17.5 0 4-1.2 7.7-3.2 10.8-.5.8-1.4 1.2-2.3 1.2H33c4-3.2 6-8 6-13.5 0-6-1.3-11.7-4-16z" fill="#157c41" /><path d="M24 14c8.3 0 15 6.5 15 14.5 0 2.2-.5 4.2-1.4 6.1H10.4A13.9 13.9 0 0 1 9 28.5C9 20.5 15.7 14 24 14z" fill="#fff" /><path d="m24 29 9.5-7" stroke="#f2433d" strokeWidth="4.5" strokeLinecap="round" /><circle cx="24" cy="29" r="4" fill="#3a3633" /><path d="M13.5 28h1.5M17 20.5l1 1M24 17.5V19" stroke="#b9b4b0" strokeWidth="2.6" strokeLinecap="round" /></S>,
  trail: <S><path d="M24 5c11.6 0 21 7 21 16.5S35.6 38 24 38c-1.9 0-3.8-.2-5.5-.6L9.2 43.5c-1 .6-2.2-.3-1.9-1.4l1.7-7.5C5.3 31.5 3 26.8 3 21.5 3 12 12.4 5 24 5z" fill="#f08a00" /><path d="M36 8c5.5 3 9 7.9 9 13.5C45 31 35.6 38 24 38c-1.9 0-3.8-.2-5.5-.6C29.5 36.6 39 30 39 20c0-4.5-1-8.8-3-12z" fill="#bb6600" /><path d="M12.5 21.5h10M28 21.5h4M37 21.5h.1" stroke="#fff" strokeWidth="4.4" strokeLinecap="round" /></S>,
  /** a day off: a night's sleep */
  dayoff: NAP,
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
  /** his tail, lying as it does on its own screen: a gold stripe for each of the days in a row, up to five, after what there is room for of his own; and from four weeks a woven band, with the days since. The one at its tip is today's, and until today is spoken it is only its edge. With no `days` it has three, gold or his own. */
  tail: (gold: boolean, today = true, days?: number) => <SmallTail gold={gold} today={today} days={days} />,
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
  /* the games, each on the wall of its own room (`cover`) */
  qa: <Sleeved on="#1f4a44">{cover.qa}</Sleeved>,
  horns: <Sleeved on="#6e2518">{cover.hostile}</Sleeved>,
  pen: <Sleeved on="#5b4d86">{cover.room}</Sleeved>,
  /** something recorded somewhere else */
  tape: <S><rect x="2.5" y="7.5" width="43" height="33" rx="6" fill="#0ea5a5"/><path d="M37.5 7.5h2a6 6 0 0 1 6 6v21a6 6 0 0 1-6 6h-2z" fill="#0a7c7d"/><path d="M7.5 15.5a3.5 3.5 0 0 1 3.5-3.5h26a3.5 3.5 0 0 1 3.5 3.5v12a3.5 3.5 0 0 1-3.5 3.5H11a3.5 3.5 0 0 1-3.5-3.5z" fill="#fff"/><path d="M7.5 15.5a3.5 3.5 0 0 1 3.5-3.5h26a3.5 3.5 0 0 1 3.5 3.5v1.5h-33z" fill="#ffb800"/><rect x="13" y="19" width="22" height="9.6" rx="4.8" fill="#2a2523"/><circle cx="17.9" cy="23.8" r="2.5" fill="#fff"/><circle cx="30.1" cy="23.8" r="2.5" fill="#fff"/><path d="m13 40.5 2-5.2a2.5 2.5 0 0 1 2.3-1.6h13.4a2.5 2.5 0 0 1 2.3 1.6l2 5.2z" fill="#0a7c7d"/></S>,
  sand: <Sleeved on="#1e2a52">{cover.rush}</Sleeved>,
  brief: <Sleeved on="#465166">{cover.interview}</Sleeved>,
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
      {HEAD}
      {mean ? MEANT : <>
        {EYES}
        {winks ? <><clipPath id="face-winks"><ellipse cx="254" cy="163" rx="30" ry="34" /></clipPath><g clipPath="url(#face-winks)"><g className="tab-lid" transform="translate(0 -78)"><path d="M216 90h76v82q-38 24-76 0z" fill="#ec6438" /><path d="M222 166q32 30 64 0" fill="none" stroke="#2a1310" strokeWidth="13" strokeLinecap="round" /></g></g></> : null}
      </>}
      {NOSE}
    </svg>
  );
}
