/**
 * What somebody has earned, each a mark on an ink disc (lib/achievements.ts names them).
 * One family, made of the app's own instruments and nothing else: the line (a bar is what
 * somebody said, a dot is what nobody has), the dial's ticks for a score, his tail's stripes
 * for days in a row, the record's grooves for recordings, a pause. One hue each, in three
 * flat tones of it: gold for days, scores and recordings, and the skill's own colour for a
 * skill (`HUE`). The joke is in the name, so the drawing stays plain.
 *
 * A disc is the same in both themes: ink in the light, and lifted off the ground in the dark
 * (`--booth`). One not yet earned is the same disc in the page's off with its mark in off-ink:
 * whoever draws it says so with `--disc`, `--m`, `--m-lo` and `--m-hi` (app/look/you.css
 * `.you-not`). Drawn with none of them it is itself, so it can stand on a record's label too
 * (components/result/Groove.tsx).
 */
import type { CSSProperties, ReactNode } from "react";

export type MarkHue = "gold" | "pink" | "blue" | "teal";
/** the mark, its shade, its light: the mark is the colour a skill has at the size of a dot (app/globals.css `--dot-…`), and gold is gold */
const TONES: Record<MarkHue, readonly [string, string, string]> = {
  gold: ["#ffb800", "#b47a00", "#ffe08a"],
  pink: ["#ff4d90", "#c8195e", "#ffb3d0"],
  blue: ["#3f7dff", "#2450c8", "#b3c8ff"],
  teal: ["#19c2cf", "#0a8f99", "#9ae8ee"],
};
const tones = (hue: MarkHue) => ({ m: `var(--m, ${TONES[hue][0]})`, lo: `var(--m-lo, ${TONES[hue][1]})`, hi: `var(--m-hi, ${TONES[hue][2]})` });

const S = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 48 48" width="100%" height="100%" fill="none" aria-hidden="true">
    <circle cx="24" cy="24" r="24" fill="var(--disc, var(--booth, #1c1a19))" />
    <circle cx="24" cy="24" r="23.2" stroke="var(--disc-rim, var(--booth-edge, #4a4542))" strokeWidth="1.6" />
    {children}
  </svg>
);
const digits = (size: number): CSSProperties => ({ font: `800 ${size}px var(--font-digits), var(--font-lexend), system-ui, sans-serif` });
const Count = ({ y, size, fill, children }: { y: number; size: number; fill: string; children: string }) => <text x="24" y={y} textAnchor="middle" fill={fill} style={digits(size)}>{children}</text>;

/** A score: the dial's sweep of ticks, lit as far as the score goes, and the score in the middle of it. */
function Dial({ score }: { score: 700 | 800 }) {
  const { m, lo, hi } = tones("gold");
  const n = 13, lit = Math.round((score / 1000) * n);
  return (
    <S>
      {Array.from({ length: n }, (_, i) => {
        const a = ((-120 + (i * 240) / (n - 1)) * Math.PI) / 180;
        const at = (r: number) => `${(24 + r * Math.sin(a)).toFixed(2)} ${(25.5 - r * Math.cos(a)).toFixed(2)}`;
        return <path key={i} d={`M${at(13.4)}L${at(i === lit - 1 ? 18.6 : 17.4)}`} stroke={i === lit - 1 ? hi : i < lit ? m : lo} strokeWidth="2.1" strokeLinecap="round" />;
      })}
      <Count y={30.2} size={10.5} fill={hi}>{String(score)}</Count>
    </S>
  );
}

/** Days in a row: his tail's gold stripes, one for each day, all the way round the count. */
function Stripes({ days }: { days: 7 | 14 }) {
  const { m, lo, hi } = tones("gold");
  return (
    <S>
      <circle cx="24" cy="24" r="15.4" stroke={lo} strokeWidth="5.4" />
      <circle cx="24" cy="24" r="15.4" stroke={m} strokeWidth="5.4" pathLength={days * 2} strokeDasharray="1.16 0.84" transform="rotate(-90 24 24)" />
      <Count y={days === 7 ? 30.4 : 29.6} size={days === 7 ? 18 : 15} fill={hi}>{String(days)}</Count>
    </S>
  );
}

const gold = tones("gold"), pink = tones("pink"), blue = tones("blue"), teal = tones("teal");
const bar = (x: number, top: number, foot: number, fill: string, w = 3.4) => <rect x={x} y={top} width={w} height={foot - top} rx={w / 2} fill={fill} />;

export const EARNED: Record<string, ReactNode> = {
  /** the first bar to stand up out of the dots */
  first: <S>{bar(13.6, 13, 35, gold.m, 5.2)}<rect x="13.6" y="13" width="5.2" height="8" rx="2.6" fill={gold.hi} /><circle cx="26.4" cy="32.4" r="2.6" fill={gold.lo} /><circle cx="34.4" cy="32.4" r="2.6" fill={gold.lo} /></S>,
  /** a whole minute of the line, every bar of it said */
  minute: <S>{[[11, 8, gold.lo], [15, 15, gold.m], [19, 22, gold.hi], [23, 13, gold.m], [27, 19, gold.m], [31, 11, gold.m], [35, 6, gold.lo]].map(([x, h, fill]) => <rect key={x as number} x={(x as number) - 1.3} y={24 - (h as number) / 2} width="2.6" height={h as number} rx="1.3" fill={fill as string} />)}</S>,
  /** the chip an um or a like is drawn as, struck out */
  nolike: <S><rect x="10" y="17" width="28" height="14" rx="7" fill={pink.m} /><path d="M24 17h7a7 7 0 0 1 0 14h-7z" fill={pink.lo} /><path d="M12.5 33.5 35.5 14.5" stroke="var(--disc, var(--booth, #1c1a19))" strokeWidth="6.4" strokeLinecap="round" /><path d="M12.5 33.5 35.5 14.5" stroke={pink.hi} strokeWidth="3" strokeLinecap="round" /></S>,
  /** two sentences, and the quiet between them */
  between: <S>{bar(10.3, 19, 29, blue.lo)}{bar(15.5, 15, 33, blue.m)}<circle cx="24" cy="24" r="2.9" fill={blue.hi} />{bar(29.1, 16, 32, blue.m)}{bar(34.3, 20, 28, blue.lo)}</S>,
  /** two, and no third */
  under3: <S><circle cx="13" cy="24" r="4.3" fill={pink.m} /><circle cx="24" cy="24" r="4.3" fill={pink.m} /><circle cx="35" cy="24" r="3.3" stroke={pink.lo} strokeWidth="2" /><circle cx="11.8" cy="22.8" r="1.3" fill={pink.hi} /><circle cx="22.8" cy="22.8" r="1.3" fill={pink.hi} /></S>,
  /** a minute of the line with no nick in it: seven bars, all of them whole and as tall as each other */
  clean: <S>{[0, 1, 2, 3, 4, 5, 6].map((i) => <rect key={i} x={9.9 + i * 4.3} y="15" width="2.8" height="18" rx="1.4" fill={i === 0 || i === 6 ? pink.lo : pink.m} />)}<rect x="14.2" y="15" width="2.8" height="6.4" rx="1.4" fill={pink.hi} /></S>,
  /** pauses, kept clean */
  silence: <S><rect x="14.4" y="13" width="7.2" height="22" rx="3.6" fill={blue.m} /><rect x="26.4" y="13" width="7.2" height="22" rx="3.6" fill={blue.lo} /><rect x="16.2" y="15.4" width="1.8" height="9" rx=".9" fill={blue.hi} /></S>,
  seven: <Dial score={700} />,
  /** the same pace, five times over, under one line */
  zone: <S>{[11.3, 16.8, 22.3, 27.8, 33.3].map((x, i) => <rect key={x} x={x} y="19" width="3.4" height="16" rx="1.7" fill={i % 4 ? teal.m : teal.lo} />)}<path d="M11.3 14.4h25.4" stroke={teal.hi} strokeWidth="2.2" strokeLinecap="round" /></S>,
  /** the sign a musician reads as: hold it */
  held: <S><path d="M11.5 27.5a12.5 12.5 0 0 1 25 0" stroke={blue.m} strokeWidth="4.4" strokeLinecap="round" /><circle cx="24" cy="27" r="3.4" fill={blue.hi} /><path d="M16 35h16" stroke={blue.lo} strokeWidth="2.6" strokeLinecap="round" /></S>,
  week: <Stripes days={7} />,
  eight: <Dial score={800} />,
  /** thirty of them, cut into a record */
  thirty: <S><circle cx="24" cy="24" r="16.6" stroke={gold.m} strokeWidth="2.4" /><circle cx="24" cy="24" r="12.8" stroke={gold.lo} strokeWidth="1.8" /><Count y={28.6} size={12.5} fill={gold.hi}>30</Count></S>,
  fortnight: <Stripes days={14} />,
};

/** Say it better, beside its row: the phrases as the line, on a disc as big as the lessons' record over it. A bar is a phrase they say now and a dot is one still to say: seven places, as a skill's line has in its pane, and so many of them bars (lib/you.ts `saidPlaces`). A phrase is a moment of a voice, so its bar goes up and down from the middle, where the dots are. It is the page's ink on a disc, as a bar somebody has said is anywhere. */
export const Phrases = ({ bars }: { bars: number }) => (
  <svg viewBox="0 0 44 44" width="44" height="44" fill="none" style={{ flex: "none", display: "block" }} aria-hidden="true">
    <circle cx="22" cy="22" r="21.6" fill="var(--vinyl, #2a2523)" />
    {[0, 1, 2, 3, 4, 5, 6].map((i) => (i < bars ? <rect key={i} x={7.3 + i * 4.4} y="14" width="3" height="16" rx="1.5" fill="#f3f1ef" /> : <circle key={i} cx={8.8 + i * 4.4} cy="22" r="1.5" fill="#928b85" />))}
  </svg>
);

/** The hue of each: gold for what is counted in days, scores and recordings, and a skill's own for a skill. */
export const HUE: Record<string, MarkHue> = { first: "gold", minute: "gold", nolike: "pink", between: "blue", under3: "pink", clean: "pink", silence: "blue", seven: "gold", zone: "teal", held: "blue", week: "gold", eight: "gold", thirty: "gold", fortnight: "gold" };
