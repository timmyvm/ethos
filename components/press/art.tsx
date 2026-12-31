/**
 * The flat pictures beside words: one base, one shade, one small light, no
 * outline, on a 48 grid. The same recipe as the stat marks (components/icons/flat),
 * so a briefcase, a record and a coin look drawn by one hand. The answers of the first
 * run are drawn in the line instead (`Bars`).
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
/**
 * A game's cover: its room in small (components/rep/sets, components/hostile/Room.tsx, components/room/art). What stands
 * in the room stands on the foot of a square, as tall as there is wall, and there is nothing where the wall is: the wall
 * is the card's own colour (`MENU`, lib/games-menu.ts). Flat shapes one in front of another, no line round any of them,
 * and one light in each: what falls out of the door, the lamp's, the window's, the sand, the day in the panes. He is not
 * in any of them: he is on the boss's poster. What is wider than the square is only there where a card is (`overflow`),
 * and is what the card may cut.
 *
 * What stands in the room as well has the name it has there (`data-lands`): pressed, the tile's own goes to where the
 * room's is, and lies on it, and back again when they come out (components/press/carry.ts, which measures both). What goes
 * with it is in one group with it (`data-along`), and light that is only on the tile goes out on the way (`data-fades`).
 */
const Room = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 120 120" width="100%" height="100%" aria-hidden="true">{children}</svg>;
/** The sole of one of his shoes, up on the desk, and the end of the trouser leg behind it. Its welt is the shade its heel is, a unit and a half of it: three of a dark brown was a line drawn round it, and nothing else in any of the rooms has one. */
const Sole = ({ x, turn }: { x: number; turn: number }) => (
  <g transform={`translate(${x} 64) rotate(${turn})`}>
    <path d="M-11-36h22v20h-22z" fill="#1E275C" />
    <path d="M0-25C8-25 12.700-18 12.700-7 12.700 1.500 10.500 7 10.500 13.500 10.500 21.500 6.500 25.500 0 25.500S-10.500 21.500-10.500 13.500C-10.500 7-12.700 1.500-12.700-7-12.700-18-8-25 0-25Z" fill="#B27D49" />
    <path d="M0-23.500C7-23.500 11.200-17 11.200-7 11.200 1 9 6.500 9 12.500H-9C-9 6.500-11.200 1-11.200-7-11.200-17-7-23.500 0-23.500Z" fill="#D9A871" />
    <path d="M-9 15h18c0 6.200-3 9-9 9s-9-2.800-9-9z" fill="#B27D49" />
    <path d="M-6.500-17.500C-4-20 4-20 6.500-17.500 3-18.500-3-18.500-6.500-17.500Z" fill="#EAC08F" />
  </g>
);
/** the two who sit across the table from them: a shape against the wall, and two pale marks for eyes */
const SAT = "#1D2946", COLLAR = "#34476F", DAY = "#CFE0EF";
export const cover = {
  /** Interrupted: the door is ajar, and the light in there falls out across the wall */
  qa: <Room><g data-along="">
    <path data-fades="" d="M57 26V120H-26Z" fill="#2C7A66" />
    <path data-lands="door" d="M49 120V22a6 6 0 0 1 6-6h48a6 6 0 0 1 6 6v98z" fill="#0C3832" />
    <path d="M55 22h48v98H55z" fill="#F7C98B" /><path d="M55 99h48v21H55z" fill="#E2A765" /><path d="M55 22h17L55 66z" fill="#FBDCAE" />
    <path d="M103 22v98L80 111V30z" fill="#2C8975" /><path d="M80 30l2.600-.800v82.700L80 111z" fill="#4BA892" />
    <path d="M86 35 98 31.200v33H86zM86 70h12v42.300l-12-4.200z" fill="#1F6C5C" />
    <path d="M73.500 66.200h11a2.300 2.300 0 0 1 0 4.600h-11a2.300 2.300 0 0 1 0-4.600z" fill="#FFC53D" /><path d="M71.500 68.800h15a2.300 2.300 0 0 1-2 2h-11a2.300 2.300 0 0 1-2-2z" fill="#E09E00" />
    <circle cx="85" cy="68.500" r="4.200" fill="#E09E00" /><circle cx="84.600" cy="68" r="3.500" fill="#FFC53D" />
  </g></Room>,
  /** Hostile Q&A: one lamp, and its light on whoever has to answer */
  hostile: <Room><g data-along="">
    <g data-fades=""><path d="M39 45H81L128 120H-8Z" fill="#A04A2B" /><path d="M-5.500 116H125.500L128 120H-8Z" fill="#DC9C66" /></g>
    <path d="M59 0h2v25h-2z" fill="#230803" /><path d="M54 27v-3.500a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2V27z" fill="#230803" />
    <circle cx="60" cy="45.500" r="7" fill="#FFE9BD" />
    <path data-lands="lamp" d="M37 45C38 32 46 26 53 26h14c7 0 15 6 16 19z" fill="#34100A" /><path d="M83 45C82 32 74 26 67 26h-5c6.500 3 10.500 9.500 11 19z" fill="#230803" />
    <path d="M41.500 41C43 33.500 48 29.300 54.500 28.600l-.300 2.300C49.500 31.600 45.800 35 44.300 41z" fill="#8A4030" />
    <path d="M35.800 43h48.400a2.200 2.200 0 0 1 0 4.400H35.800a2.200 2.200 0 0 1 0-4.400z" fill="#F2C489" />
  </g></Room>,
  /** Sell me this pen: his feet are up on the desk, and the pen is on it. The desk is as wide as the square here, where there is no tile round it (a row of the Log). On a tile in Games there is none: his feet and the pen are on the tile's own ledge, as what is in every other room is (`cover-desk`, `cover-feet`, `cover-pen`, app/look/games.css). */
  room: <Room>
    <g className="cover-desk"><path d="M0 84h120v36H0z" fill="#33265F" /><path d="M0 84h120v3H0z" fill="#7B68C2" /></g>
    <path d="M-4 16a3 3 0 0 1 3-3h34a3 3 0 0 1 3 3v46H-4z" fill="#3F2F82" />
    <path d="M0 17h14v19H0z" fill="#9C8BE3" /><path d="M18 17h14v19H18z" fill="#AC95E6" /><path d="M0 40h14v21H0z" fill="#CC9EDE" /><path d="M18 40h14v21H18z" fill="#E3ACD4" />
    <path d="M-7 61h46v3a2 2 0 0 1-2 2H-5a2 2 0 0 1-2-2z" fill="#2F2367" />
    <g className="cover-feet"><Sole x={50} turn={-9} /><Sole x={80} turn={9} /></g>
    <g className="cover-pen" data-lands="pen" transform="translate(98 103) rotate(-13) scale(.205)">
      <path d="M-196 40H214Q226 40 226 50 226 62 206 62H-150Q-196 62-196 40Z" fill="#251A4A" />
      <path d="M-244 0L-164-27V27Z" fill="#E8EDF4" /><path d="M-244 0L-164 8V27Z" fill="#B9C3D1" /><path d="M-252 0L-222-9V9Z" fill="#6D7988" />
      <path d="M-166-34H-132V34H-166Z" fill="#FFC21A" /><path d="M-166 12H-132V34H-166Z" fill="#D18F00" />
      <path d="M-134-38H156V38H-134Z" fill="#2B66FF" /><path d="M-134 14H156V38H-134Z" fill="#1C49C4" />
      <path d="M-108-27.500H20a5.500 5.500 0 0 1 0 11H-108a5.500 5.500 0 0 1 0-11z" fill="#8FB0FF" />
      <path d="M156-38H206Q232-38 232-12V12Q232 38 206 38H156Z" fill="#2B66FF" /><path d="M156 14H231Q228 38 206 38H156Z" fill="#1C49C4" />
      <path d="M148-40H168V40H148Z" fill="#FFC21A" /><path d="M148 14H168V40H148Z" fill="#D18F00" />
      <path d="M66-58H196Q208-58 208-48 208-38 196-38H66Q56-38 56-48 56-58 66-58Z" fill="#FFC21A" /><path d="M58-43H206Q203-38 196-38H66Q61-38 58-43Z" fill="#D18F00" />
    </g>
  </Room>,
  /** Interview: the two who sit across the table, the day in the window behind them, and the clock with a third of its face green */
  interview: <Room>
    <g data-lands="window">
    <path d="M38 15a4 4 0 0 1 4-4h36a4 4 0 0 1 4 4v52H38z" fill="#2A3A5C" />
    <path d="M42 15h16v21H42zM62 15h16v21H62zM42 40h16v24H42zM62 40h16v24H62z" fill={DAY} /><path d="M50 15h5l-6 21h-5zM72 40h4l-7 24h-4z" fill="#EAF3FA" />
    <path d="M34 65h52v3a2 2 0 0 1-2 2H36a2 2 0 0 1-2-2z" fill="#22304E" />
    </g>
    <g data-lands="clock">
    <circle cx="105" cy="27" r="14" fill="#1A2440" /><circle cx="105" cy="27" r="11.500" fill="#fff" /><path d="M105 27 95.040 32.750A11.500 11.500 0 0 1 105 15.500Z" fill="#2FB765" />
    <path d="M104 27.600 110.300 35.400a1.300 1.300 0 0 0 2-1.600L106 26z" fill="#1A2440" /><circle cx="105" cy="27" r="2.200" fill="#1A2440" />
    </g>
    <g data-lands="bun" transform="translate(13 120) scale(.37)">
      <path d="M-76 8C-76-44-58-66-28-74-14-78 14-78 28-74 58-66 74-44 74 8Z" fill={SAT} /><path d="M-11-104H11V-70H-11Z" fill={SAT} /><circle cx="3" cy="-179" r="17" fill={SAT} />
      <path d="M0-166C23-166 35-148 34-124 33-101 18-86 0-86-18-86-33-101-34-124-35-148-23-166 0-166Z" fill={SAT} />
      <path d="M-21-126.500h13a2.500 2.500 0 0 1 0 5h-13a2.500 2.500 0 0 1 0-5zM8-126.500h13a2.500 2.500 0 0 1 0 5H8a2.500 2.500 0 0 1 0-5z" fill={DAY} />
      <path d="M-17-79Q0-68 17-79V-70Q0-58-17-70Z" fill={COLLAR} /><path d="M-30-3H34L30-9H-26Z" fill="#DFE8F1" />
    </g>
    <g data-lands="broad" transform="translate(107 120) scale(.37)">
      <path d="M-86 8C-86-42-70-70-34-76H34C70-70 88-42 88 8Z" fill={SAT} /><path d="M-17-100H17V-70H-17Z" fill={SAT} />
      <path d="M0-160C24-160 37-147 37-126V-110C37-90 22-78 0-78-22-78-37-90-37-110V-126C-37-147-24-160 0-160Z" fill={SAT} />
      <path d="M-35-123Q-46-124-45-112-44-102-35-104ZM35-123Q46-124 45-112 44-102 35-104Z" fill={SAT} />
      <circle cx="-14.500" cy="-119" r="12.200" fill={DAY} /><circle cx="14.500" cy="-119" r="12.200" fill={DAY} /><circle cx="-14.500" cy="-119" r="7.800" fill={SAT} /><circle cx="14.500" cy="-119" r="7.800" fill={SAT} />
      <path d="M-20-82L0-66 20-82 26-72 9-52 0-62-9-52-26-72Z" fill={COLLAR} /><path d="M-5.500-60H5.500L4-51 8-14 0-5-8-14-4-51Z" fill={COLLAR} /><path d="M-36-3H26L22-9H-32Z" fill="#DFE8F1" />
    </g>
  </Room>,
  /** Speed rush: the glass, with half its sand down, and the light it stands in */
  rush: <Room>
    <circle cx="60" cy="64" r="52" fill="#fff" fillOpacity=".06" />
    <g data-lands="glass">
    <path d="M90 16C90 47 65.500 55.500 65.500 64S90 81 90 112H30C30 81 54.500 72.500 54.500 64S30 47 30 16Z" fill="#5670C8" />
    <path d="M87.500 16C87.500 46 63 55 63 64S87.500 82 87.500 112H32.500C32.500 82 57 73 57 64S32.500 46 32.500 16Z" fill="#2C4396" />
    <path d="M35.500 35Q60 41 84.500 35C82.500 48 63 56 63 64H57C57 56 37.500 48 35.500 35Z" fill="#F3D9A4" /><path d="M60 38.300Q73 38 84.500 35C82.500 48 63 56 63 64H60Z" fill="#DCB876" />
    <path d="M58.600 63h2.800v34h-2.800z" fill="#F3D9A4" />
    <path d="M33.500 112C38 103.500 48.500 96.500 60 92.500 71.500 96.500 82 103.500 86.500 112Z" fill="#F3D9A4" /><path d="M60 92.500C71.500 96.500 82 103.500 86.500 112H68C68 104 65 97.500 60 92.500Z" fill="#DCB876" />
    <path d="M38.500 21c.300 8.500 3.600 15 8.500 20l-2.300 2C39.500 37.500 36 30 35.800 21zM38 108c.800-7 3.800-12.500 8-16.500l2 2c-3.800 3.700-6.300 8.500-7 14.500z" fill="#8CA3F0" />
    <path d="M28 8h64a4 4 0 0 1 4 4v1a4 4 0 0 1-4 4H28a4 4 0 0 1-4-4v-1a4 4 0 0 1 4-4zM28 111h64a4 4 0 0 1 4 4v5H24v-5a4 4 0 0 1 4-4z" fill="#1C49C4" />
    <path d="M28 8h64a4 4 0 0 1 4 4v1.500H24V12a4 4 0 0 1 4-4zM28 111h64a4 4 0 0 1 4 4v1.500H24V115a4 4 0 0 1 4-4z" fill="#2B66FF" />
    </g>
  </Room>,
};
/** The same on its own wall, where there is no card round it: a row of the Log, the label of a record. */
const Sleeved = ({ on, children }: { on: string; children: ReactNode }) => <span aria-hidden="true" style={{ display: "block", width: "100%", height: "100%", overflow: "hidden", borderRadius: "17%", background: on }}>{children}</span>;

/*
 * The answers of the first run, and the same questions in Settings: what each of them is, said in
 * the line (components/press/Line.tsx), as a recording draws it. A bar is what somebody has said and
 * a dot what nobody has. What it names is in the colour of the skill that is counted for it, as a
 * groove is cut in it (`trait`, content/portfolio.ts), so the five colours are met here first; all
 * the rest is ink.
 */
const SAID = "var(--voice)", YET = "var(--voice-2)";
const PINK = "var(--dot-pink)", BLUE = "var(--dot-blue)", AMBER = "var(--dot-amber)", TEAL = "var(--dot-teal)", VIOLET = "var(--dot-violet)";
/** So many bars side by side, each how tall it is and in what. One no taller than it is wide is a dot. */
const Bars = ({ of, mid = 24, wide = 5, from = 2.5, step = 7.6 }: { of: readonly (readonly [tall: number, hue: string])[]; mid?: number; wide?: number; from?: number; step?: number }) => <>{of.map(([tall, hue], i) => <rect key={i} x={from + i * step} y={mid - tall / 2} width={wide} height={tall} rx={wide / 2} fill={hue} />)}</>;
/** the same three again */
const ONCE = [[16, VIOLET], [38, VIOLET], [24, VIOLET]] as const;

/**
 * Him asleep, curled round his own tail, in a coin of night blue: a day off. The same drawing
 * as `asleep` (components/demos/rig.ts) in its own colours, without the light on it, because
 * it is on a row and in a strip, and every page has this file. The ground is `DAY_OFF`'s
 * (lib/picture.ts), and big he is the rig's own (components/shop/ItemArt.tsx).
 */
const NAP = <S><circle cx="24" cy="24" r="24" fill="#2a2623" /><g transform="scale(.0992) translate(58 -10.400) scale(.88)"><path d="M92 430C74 330 150 236 284 232 394 230 442 318 438 386 436 416 420 430 398 430Z" fill="#ec6438" /><path d="M300 416C276 372 316 316 372 318 420 320 442 360 438 396" fill="none" stroke="#f57f55" strokeWidth="11" strokeLinecap="round" /><g fill="none" strokeWidth="66"><path d="M396 392C350 398 250 398 96 397" stroke="#ec6438" /><path d="M396 392C350 398 250 398 96 397" stroke="#fbcfa2" strokeDasharray="0 34 28 26 28 26 28 26 28 999" /><path d="M150 397H96" stroke="#6e2518" strokeLinecap="round" /></g><g transform="translate(-64 128) rotate(-5 200 262)"><path d="M80 122C54 76 50 30 72 16c22-12 70 12 92 48zM320 122c26-46 30-92 8-106-22-12-70 12-92 48z" fill="#fbcfa2" /><path d="M94 108C80 76 76 48 88 41c14-6 40 13 54 37zM306 108c14-32 18-60 6-67-14-6-40 13-54 37z" fill="#6e2518" /><path d="M200 46C278 46 332 92 339 158C340 170 346 178 358 183C351 193 343 197 335 198C337 207 333 215 324 219C304 252 256 272 200 272C144 272 96 252 76 219C67 215 63 207 65 198C57 197 49 193 42 183C54 178 60 170 61 158C68 92 122 46 200 46Z" fill="#ec6438" /><path d="M92 172c-22 12-26 50-2 70 22 16 48 20 56 12-24-22-32-54-24-78-8-10-22-10-30-4zM308 172c22 12 26 50 2 70-22 16-48 20-56 12 24-22 32-54 24-78 8-10 22-10 30-4zM200 176c34 0 62 22 62 52 0 28-28 42-62 42s-62-14-62-42c0-30 28-52 62-52z" fill="#fff3e3" /><path d="M124 163q22 21 44 0M232 163q22 21 44 0" fill="none" stroke="#2a1310" strokeWidth="13" strokeLinecap="round" /><path d="M176 196q24-9 48 0q3 15-17 26q-7 4-14 0q-20-11-17-26z" fill="#2a1310" /><ellipse cx="137" cy="108" rx="25" ry="12" fill="#fff3e3" transform="rotate(15 137 108)" /><ellipse cx="263" cy="108" rx="25" ry="12" fill="#fff3e3" transform="rotate(-15 263 108)" /></g></g><path d="M32.700 13.900h2.400l-2.400 3.200h2.400M36.900 8.600h3l-3 4h3" fill="none" stroke="#d6d1cd" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round" /></S>;

export const art = {
  /** sharper at work or class: the ums go down as the voice comes up */
  page: <S><Bars of={[[26, PINK], [18, PINK], [12, PINK], [24, SAID], [34, SAID], [42, SAID]]} /></S>,
  /** a room held: an even pace, over the heads of whoever is in it */
  stage: <S><Bars mid={15} of={[[14, TEAL], [22, TEAL], [30, TEAL], [26, TEAL], [30, TEAL], [18, TEAL]]} />{[0, 1, 2, 3].map((i) => <g key={i} transform={`translate(${i * 11.2} 0)`} fill={SAID}><circle cx="7.6" cy="38" r="3.4" /><path d="M3 46a4.6 4.6 0 0 1 9.2 0z" /></g>)}</S>,
  /** asked something, a pause, and then the answer */
  feet: <S><text x="8.5" y="35" textAnchor="middle" fill={SAID} style={{ font: "800 31px var(--font-lexend), system-ui, sans-serif" }}>?</text><Bars wide={6} from={18} step={7} of={[[6, BLUE], [6, BLUE]]} /><Bars from={33.5} step={7.5} of={[[22, SAID], [38, SAID]]} /></S>,
  /** anyone at all: the other one's words, and theirs, which are other ones */
  people: <S><path d="M8 3h19a6.500 6.500 0 0 1 6.500 6.500v9A6.500 6.500 0 0 1 27 25H15.500l-6 5.200c-.8.700-2 .1-2-.9V25A6.500 6.500 0 0 1 1.500 18.500v-9A6.500 6.500 0 0 1 8 3z" fill={SAID} /><Bars mid={14} wide={3.6} from={9.2} step={6.5} of={[[9, "var(--sleeve)"], [14, "var(--sleeve)"], [7, "var(--sleeve)"]]} /><path d="M40 19H23a6.500 6.500 0 0 0-6.500 6.500v8A6.500 6.500 0 0 0 23 40h11l5.500 4.800c.8.700 2 .1 2-.9V40a6.500 6.500 0 0 0 5-6.300v-8.200A6.500 6.500 0 0 0 40 19z" fill={VIOLET} stroke="var(--sleeve)" strokeWidth="2.4" /><Bars mid={29.5} wide={3.6} from={23.2} step={6.5} of={[[8, "#fff"], [13, "#fff"], [6, "#fff"]]} /></S>,
  um: <S><Bars of={[[14, SAID], [38, PINK], [20, SAID], [38, PINK], [12, SAID], [38, PINK]]} /></S>,
  rush: <S><Bars wide={3.2} from={2.4} step={4.45} of={[[18, TEAL], [30, TEAL], [24, TEAL], [38, TEAL], [28, TEAL], [42, TEAL], [32, TEAL], [40, TEAL], [26, TEAL], [34, TEAL]]} /></S>,
  trail: <S><Bars of={[[40, AMBER], [30, AMBER], [20, AMBER], [11, AMBER], [5, AMBER], [5, YET]]} /></S>,
  /** a day off: a night's sleep */
  dayoff: NAP,
  freeze: <S><Bars of={[[24, SAID], [38, SAID]]} /><Bars wide={6.2} from={17.1} of={[[6.2, BLUE], [6.2, BLUE], [6.2, BLUE]]} /><Bars from={40.5} of={[[20, SAID]]} /></S>,
  ramble: <S><Bars mid={13} of={[[12, AMBER], [18, AMBER], [10, AMBER], [20, AMBER], [14, AMBER], [18, AMBER]]} /><Bars mid={36} of={[[16, AMBER], [10, AMBER], [18, AMBER], [12, AMBER], [5, AMBER], [5, YET]]} /></S>,
  /** the same thing said again */
  twice: <S><Bars from={2} step={6.8} of={ONCE} /><Bars from={27.4} step={6.8} of={ONCE} /></S>,
  /** what he listens on */
  phones: <Ink><path d="M12 28v-5a12 12 0 0 1 24 0v5" /><rect x="8" y="26" width="8" height="12" rx="3" /><rect x="32" y="26" width="8" height="12" rx="3" /></Ink>,
  /** a voice, never a phone signal: five bars on a centre line, and a dot where there is none */
  voice: (hs: readonly number[]) => <S><Bars wide={6} from={3} step={9} of={hs.map((h) => [h, h > 6 ? SAID : YET] as const)} /></S>,
  length: (time: string, dots: number) => <Length time={time} dots={dots} />,
  /** the Log: a record half out of its sleeve, and apart from it (`tab-slides`) */
  sleeve: <S moves><g className="tab-slides"><circle cx="30" cy="24" r="16" fill="#2a2523" stroke="#6a615c" strokeWidth="1.4" /><circle cx="30" cy="24" r="6.5" fill="#ff4d90" /></g><rect x="2" y="6" width="28" height="36" rx="5" fill="#2b66ff" /><path d="M25 6a5 5 0 0 1 5 5v26a5 5 0 0 1-5 5h-2V6z" fill="#1c49c4" /><path d="M8 15h10M8 21h7" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" opacity=".9" /></S>,
  /** his tail, lying as it does on its own screen: a gold stripe for each of the days in a row, up to five, after what there is room for of his own; and from four weeks a woven band, with the days since. The one at its tip is today's, and until today is spoken it is only its edge. With no `days` it has three, gold or his own. */
  tail: (gold: boolean, today = true, days?: number) => <SmallTail gold={gold} today={today} days={days} />,
  /** gold, with three bars of the line on it. Where it is under 24, or cannot be spent, it is `Coin`'s to draw. */
  coin: <Coin />,
  /** earned: gold with one shade on its far side. The empty one is the same shape in the ground's grey, and never an outline. */
  star: <S><path d={STAR} fill="#d9a400" /></S>,
  slot: <S><path d={STAR} fill="var(--unlit, var(--off))" /></S>,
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
  qa: <Sleeved on="#17594F">{cover.qa}</Sleeved>,
  horns: <Sleeved on="#7A2417">{cover.hostile}</Sleeved>,
  pen: <Sleeved on="#5A45A0">{cover.room}</Sleeved>,
  /** something recorded somewhere else */
  tape: <Ink><path d="M10 30c4-10 8-10 12 0s8 10 12 0" /><path d="M12 36h24l-3 6H15z" /></Ink>,
  sand: <Sleeved on="#1B2F6E">{cover.rush}</Sleeved>,
  brief: <Sleeved on="#3F5578">{cover.interview}</Sleeved>,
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
    <svg className="tab-ico-line" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{line}</svg>
    <svg className="tab-ico-solid" viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">{solid}</svg>
  </span>
);

export const tabIcon = {
  /* the record, and its label */
  today: <T
    line={<><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="2.5" /></>}
    solid={<><path fillRule="evenodd" d="M12 2.4a9.6 9.6 0 1 0 0 19.2 9.6 9.6 0 0 0 0-19.2Zm0 6a3.6 3.6 0 1 1 0 7.2 3.6 3.6 0 0 1 0-7.2Z" /><circle cx="12" cy="12" r="1.5" /></>}
  />,
  games: <T
    line={<><rect x="3.5" y="3.5" width="6.75" height="6.75" rx="1.75" /><rect x="13.75" y="3.5" width="6.75" height="6.75" rx="1.75" /><rect x="3.5" y="13.75" width="6.75" height="6.75" rx="1.75" /><rect x="13.75" y="13.75" width="6.75" height="6.75" rx="1.75" /></>}
    solid={<><rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2" /><rect x="13" y="3.5" width="7.5" height="7.5" rx="2" /><rect x="3.5" y="13" width="7.5" height="7.5" rx="2" /><rect x="13" y="13" width="7.5" height="7.5" rx="2" /></>}
  />,
  /* the line of every score, a bar a recording, standing on its floor */
  log: <T
    line={<><path d="M4.5 19.5v-5" /><path d="M9.5 19.5v-9" /><path d="M14.5 19.5V13" /><path d="M19.5 19.5v-15" /></>}
    solid={<><rect x="2.5" y="13" width="4" height="8" rx="1.75" /><rect x="7.5" y="9" width="4" height="12" rx="1.75" /><rect x="12.5" y="11.5" width="4" height="9.5" rx="1.75" /><rect x="17.5" y="3" width="4" height="18" rx="1.75" /></>}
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
