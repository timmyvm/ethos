import type { CSSProperties, ReactNode } from "react";
import { Demos } from "@/components/demos/Demos";
import { tailMarkup } from "@/components/demos/tail";
import { cover } from "@/components/press/art";
import { Line } from "@/components/press/Line";
import { Reel } from "@/components/press/Reel";
import { Dial } from "@/components/ui/Dial";
import { heroLies } from "@/components/you/tail-hero";
import { LESSONS } from "@/content/lessons";
import { FREE_DAYS } from "@/lib/allowance-copy";
import { CUT, pressedFor } from "@/lib/groove";
import { HOSTILE_FREE_ROUNDS } from "@/lib/hostile";
import { DAILY_GRANT } from "@/lib/metering";
import { PER_RECORD, PIVOT, R, REACH, bars, lay, line, marks, swing, type Groove, type Hue } from "@/lib/record";
import { Voice } from "./Plays";
import { DAYS, ON_IT, QUIET_SLOTS, TAKE, UM_SLOTS, VOICE, aRecord } from "./example";

/**
 * What About is made of: the app's own instruments and rooms, handed an example (./example.ts),
 * as pictures nobody can press. So nothing in here is orange, nothing has a lip, and each of the
 * three that could be taken for somebody's own says that it is an example.
 *
 *   Minute, Counts   the score's booth, with the line they made across its foot, and what was counted in it
 *   Record           Today's booth: the record that is on, the one before it gone gold, and the microphone
 *   Tail             You's: the days in a row, and what they come to on his tail
 *   Figures, Boss, Rooms   what somebody gets: how much of it, the week's boss, and the games
 *
 * All of it is drawn by the server, once, with everything on it. What moves in the first three as
 * they are met is the stylesheet's (app/look/front.css, "about"; when is ./Plays.tsx).
 */
const css = (o: Record<string, string | number>) => o as CSSProperties;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, "0")}`;

/* ------------------------------------------------------------- a minute is a line */

/** How long each slot of the line waits for the one before it: the minute is said in two seconds, and whatever is counted in it is counted as it goes by. */
const SLOT_MS = 42;
/** the line has stood up, and what it came to can be said */
const SAID_MS = TAKE.loud.length * SLOT_MS;
const QUIET = new Map(TAKE.loud.flatMap((v, i) => (v ? [] : [[i, "var(--quiet)"] as const])));

/** The dial with its number, the two ends of what it is a dial of, and under it the line with its ums numbered and its pauses in the quiet blue. */
export const Minute = () => (
  <div className="about-score booth" data-dark="" role="img" aria-label={`An example recording. ${TAKE.ums.length} ums, at ${TAKE.ums.map(clock).join(", ")}, and ${TAKE.quiet.length} pauses. It scored ${TAKE.score} out of 1000.`} style={css({ "--slot": `${SLOT_MS}ms`, "--said": `${SAID_MS}ms` })}>
    <div className="about-dial">
      <Dial value={TAKE.score} size={240}><b className="huge"><Reel to={TAKE.score} /></b><span className="cap">score</span></Dial>
      <span className="cap">0</span><span className="cap">1000</span>
    </div>
    <Voice bars={VOICE} ums={UM_SLOTS} counted hues={QUIET} height="var(--tall-line)" className="about-line" />
    <div className="ends" data-met=""><span>0:00</span><span>an example</span><span>{clock(TAKE.seconds)}</span></div>
  </div>
);

/** A figure that counts up as the line goes by, from nought, each number as the thing it counts is reached, and the last of them stays. The numbers on the way there are drawn (`data-n`), so all the page says is what it comes to. */
const Counting = ({ at, from = 0 }: { /** when each thing it counts is reached, in milliseconds */ at: readonly number[]; from?: number }) => (
  <b className="fig about-counting">{at.map((ms, i) => <i key={i} data-n={from + i} style={css({ "--at": `${at[i - 1] ?? 0}ms`, "--until": `${ms}ms` })} />)}<i style={css({ "--at": `${at[at.length - 1]}ms` })}>{from + at.length}</i></b>
);
/** What was counted in it, held as a result holds it (components/result/Score.tsx): the skill, its figure in the skill's own ink, and what the figure is of. */
export const Counts = () => (
  <div className="about-counts bento" role="group" aria-label="In that example">
    <p className="pane" data-hue="pink"><span className="cap">Fillers</span><Counting at={UM_SLOTS.map((i) => i * SLOT_MS)} /><span className="cap">ums</span></p>
    <p className="pane" data-hue="blue"><span className="cap">Pausing</span><Counting at={QUIET_SLOTS.map((i) => i * SLOT_MS)} /><span className="cap">pauses</span></p>
    <p className="pane" data-hue="teal"><span className="cap">Pace</span><b className="fig" data-lands="" style={css({ "--at": `${SAID_MS}ms` })}>{TAKE.pace}</b><span className="cap">words a minute</span></p>
  </div>
);

/* ------------------------------------------------------- a recording is a groove */

/** One groove where it lies, as the record itself draws one (components/record/Disc.tsx `Ring`): a wide one in bars, and one that has settled as a thread. */
const READABLE = 2.4;
function Ring({ g, r, wide }: { g: Groove; r: number; wide: number }) {
  const { at } = swing(r), tone = CUT[g.hue];
  if (wide <= READABLE) return <g><path d={line(g, r, at)} stroke={tone} strokeWidth={wide} /><path d={marks(g, r, at)} stroke="#fff" strokeWidth="1.9" /></g>;
  const b = bars(g, r, wide, at), fat = Math.min(b.fat, 1.4 + wide * 0.24);
  return <g strokeLinecap="round" strokeWidth={fat}><path d={b.quiet} stroke={tone} strokeWidth={Math.min(b.dot, fat)} /><path d={b.talk} stroke={tone} /><path d={b.ums} stroke="#fff" /></g>;
}
/** The one that went gold, as much of it as looks out from behind: its rings are whole circles with a break or two in each, because nobody can read one there. */
const GILT = Array.from({ length: 17 }, (_, i) => ({ r: 180 - i * 7.2, dash: `${110 + ((i * 67) % 190)} ${7 + ((i * 5) % 11)}`, from: (i * 131) % 400 }));

/** The microphone and the needle at the end of its arm, on the newest of them: the record's own (components/record/Disc.tsx `Arm`), with nobody holding it. */
const Arm = ({ turn, hue }: { turn: number; hue: string }) => (
  <g className="about-arm"><g transform={`translate(${PIVOT[0]} ${PIVOT[1]}) rotate(${turn})`} strokeLinecap="round" strokeLinejoin="round">
    <path d={`M-6 0H${REACH * 0.74}L${REACH - 34} -8`} stroke="var(--arm)" strokeWidth="8" /><path d={`M-6 2.5H${REACH * 0.74}L${REACH - 33} -5.5`} stroke="var(--arm-lo)" strokeWidth="3" />
    <g transform={`translate(${REACH} 0) rotate(15)`}><path d="M-42 -6Q-42 -10 -38 -10H-10Q-3 -10 -1 -3V3Q-3 10 -10 10H-38Q-42 10 -42 6Z" fill="var(--arm)" /><path d="M-42 4H-1Q-3 10 -10 10H-38Q-42 10 -42 6Z" fill="var(--arm-lo)" /><circle cx="-9" cy="-0.5" r="5.6" fill={hue} /></g>
    <path d="M-32 -8.5H-6V8.5H-32Z" fill="#3B4653" /><rect x="-66" y="-17" width="36" height="34" rx="17" fill="#8894A3" /><path d="M-54 -16.2V16.2M-44 -16.8V16.8" stroke="#6D7988" strokeWidth="3.4" strokeLinecap="butt" /><rect x="-36" y="-19.5" width="9" height="39" rx="4.5" fill="#FFC53D" />
  </g></g>
);

/** The newest goes on as they get to it: the needle comes down, the record goes once round under it, and what has been under the needle is groove. Its number on the label is the next one. */
const CUT_MS = 1050;
export function Record() {
  const on = aRecord(), { at: places, next } = lay(ON_IT), newest = places[ON_IT - 1], needle = swing(newest.r);
  const [vinyl, ghost] = pressedFor(PER_RECORD), lap = Math.ceil(2 * Math.PI * newest.r);
  return (
    <div className="about-record booth" data-dark="" role="img" aria-label={`An example record, with ${ON_IT} of ${PER_RECORD} recordings on it. Behind it is a full one, and it is gold.`}>
      <span className="booth-rings" />
      <span className="about-lies"><span className="about-disc">
        <svg className="about-gold" viewBox="0 0 400 400" fill="none"><circle cx="200" cy="200" r="198" fill="#DD9600" /><circle cx="200" cy="200" r="189" fill="#FFC21A" />{GILT.map(({ r, dash, from }) => <circle key={r} cx="200" cy="200" r={r} stroke="#E8A100" strokeWidth="2.6" strokeDasharray={dash} strokeDashoffset={from} />)}</svg>
        <svg viewBox="0 0 400 400" fill="none">
          <circle cx="200" cy="200" r="200" fill="var(--edge)" />
          <g className="about-turns">
            <circle cx="200" cy="200" r={R.vinyl} fill={vinyl} />
            {lay(PER_RECORD).at.filter((p) => p.r < next + 3).map(({ r }) => <circle key={r} cx="200" cy="200" r={r} stroke={ghost} strokeWidth="0.45" />)}
            {on.slice(0, -1).map((g, i) => <Ring key={i} g={g} {...places[i]} />)}
            <mask id="about-under" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="400"><circle className="about-under" cx="200" cy="200" r={newest.r} transform={`rotate(${needle.at} 200 200)`} stroke="#fff" strokeWidth={newest.wide + 6} strokeDasharray={`${lap} ${lap}`} style={css({ "--lap": `${lap}px` })} /></mask>
            <g mask="url(#about-under)"><Ring g={on[ON_IT - 1]} {...newest} /></g>
          </g>
          <circle cx="200" cy="200" r={R.label} fill="var(--paper)" /><circle cx="200" cy="200" r="54" stroke="rgb(58 54 51 / 0.16)" strokeWidth="1.9" />
          <Arm turn={needle.turn} hue={CUT[on[ON_IT - 1].hue]} />
        </svg>
        <span className="about-label"><Counting at={[CUT_MS]} from={ON_IT - 1} /><small>of {PER_RECORD}</small></span>
      </span></span>
      <span className="about-eg cap" data-met="">an example</span>
    </div>
  );
}

/* ------------------------------------------------------------- a day is a stripe */

/** You's own booth on a phone 393 wide (components/you/Tail.tsx), and all of it keeps step with how wide this one is: so one drawing does for a phone and a computer. */
const W = 361, H = 238, BAND = 66, PAST = 38;
export function Tail() {
  const { shape } = heroLies(DAYS, W, H, BAND, [], { past: PAST, inset: 8 }), { pts, s } = shape.way, long = Math.ceil(s[s.length - 1]);
  /* the way it lies along, as wide as it is and a little over: it comes in along that */
  const way = pts.filter((_, i) => i % 4 === 0 || i === pts.length - 1).map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`).join("L");
  return (
    <div className="about-tail booth" data-dark="" role="img" aria-label={`An example. ${DAYS} days in a row, on a tail with a gold stripe for each day, and every four weeks of them woven into a gold band.`}>
      <span className="about-lies"><svg viewBox={`0 0 ${W + PAST} ${H}`}>
        <mask id="about-way" maskUnits="userSpaceOnUse" x="-20" y="-20" width={W + PAST + 60} height={H + 40}><path className="about-way" d={`M${way}`} fill="none" stroke="#fff" strokeWidth={BAND + 20} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${long} ${long}`} style={css({ "--long": `${long}px` })} /></mask>
        <g mask="url(#about-way)" dangerouslySetInnerHTML={{ __html: tailMarkup(shape, DAYS, "about", []) }} />
      </svg></span>
      <span className="about-days" data-met=""><b>{DAYS}</b><span><b>days in a row</b><span className="cap">an example</span></span></span>
    </div>
  );
}

/* ------------------------------------------------------------------ what you get */

/** All fifteen as one record: a ring a lesson, three for each skill, in the skill's own colour. */
const SKILLS: readonly Hue[] = ["pink", "blue", "amber", "teal", "violet"];
const Fifteen = () => (
  <svg className="about-lessons" viewBox="0 0 100 100" aria-hidden="true" fill="none">
    <circle cx="50" cy="50" r="50" fill="#2a2523" />
    {LESSONS.map((l, i) => { const skill = Math.floor(i / 3); return <circle key={l.id} cx="50" cy="50" r={(46.6 - skill * 6.1 - (i % 3) * 1.85).toFixed(2)} stroke={CUT[SKILLS[skill]]} strokeWidth="1.25" />; })}
    <circle cx="50" cy="50" r="14.5" fill="var(--paper)" /><circle cx="50" cy="50" r="2" fill="#2a2523" />
  </svg>
);
/** What the free plan's Log has of a line that long: the first recording there was, dots for what it keeps back, and the last seven days. */
const LOG = [0.42, 0, 0, 0, 0, 0, 0, 0.5, 0.46, 0.62, 0.55, 0.74, 0.7, 1];

/** How much of it: three figures, held, each with the thing it is a figure of. */
export const Figures = () => (
  <ul className="about-figures bento">
    <li className="pane booth" data-dark=""><b className="fig">{DAILY_GRANT}</b><span className="cap">scores a day</span><Dial value={TAKE.score} size={100} /></li>
    <li className="pane"><b className="fig">{LESSONS.length}</b><span className="cap">lessons</span><Fifteen /></li>
    <li className="pane"><b className="fig">{FREE_DAYS}</b><span className="cap">days of your Log, and day&nbsp;1</span><Line stands bars={LOG} slots={LOG.length} height="var(--tall)" className="about-log" /></li>
  </ul>
);

/** One of his topics (lib/cold-topics.ts), for the poster: the week's own is not the server's to say. In the words Games and Today have for him, and as big as Games says one that long: spelt here, because what says them there needs a phone, and held to them by lib/public-pages.test.ts. */
export const BOSS = { asks: "Explain plate tectonics", fit: "l", does: "Read it, then say it from memory" } as const;
/** The poster of Games (components/games/BossKey.tsx), with what a week has of him on the front of it, where that has the key. */
export const Boss = () => (
  <article className="boss-key about-boss">
    <span className="boss-wall booth" data-dark="" aria-hidden="true"><span className="booth-rings" /></span>
    <span className="boss-him" data-dark="" aria-hidden="true"><Demos pose="focused" size="100%" quiet /></span>
    <div className="boss-face">
      <div className="boss-says" data-dark=""><h3 className="cap">The weekly boss</h3><p className="boss-ask" data-fit={BOSS.fit}>{BOSS.asks}</p></div>
      <div className="boss-band" data-dark="">
        <p className="boss-beat"><b className="fig">1</b> <span className="cap">go a week</span></p>
        <p className="about-takes">{BOSS.does}</p>
        <svg className="boss-paw" viewBox="0 0 30 24" aria-hidden="true"><ellipse cx="15.8" cy="12.8" rx="14" ry="11" fill="var(--demos-dark-lo, #561A10)" /><ellipse cx="15" cy="11" rx="13.6" ry="10.6" fill="var(--demos-dark, #6E2518)" /><path d="M10.4 15.2v4.6M19 15.5V20" stroke="var(--demos-dark-lo, #561A10)" strokeWidth="2.4" strokeLinecap="round" /></svg>
      </div>
    </div>
  </article>
);

/**
 * Every game: its name, its line and the colour of its room, which are Games' own (lib/games-menu.ts `MENU`, spelt here for the
 * same reason and held the same way), and how often it is open to somebody who has paid nothing. Interrupted always is, Hostile
 * Q&A so many rounds a day (lib/hostile.ts), and the last two a round of one of them each day, in turn (lib/games.ts `DAY_ROTATION`).
 */
const ANY_TIME = "Any time", IN_TURN = "Once every other day";
export const ROOMS = [
  { id: "qa", name: "Interrupted", line: "I cut in. Hold your nerve", cover: "#17594F", free: ANY_TIME },
  { id: "hostile", name: "Hostile Q&A", line: "Pick a side. I attack it", cover: "#7A2417", free: `${HOSTILE_FREE_ROUNDS} rounds a day` },
  { id: "room", name: "Sell me this pen", line: "He says no to everybody", cover: "#5A45A0", free: ANY_TIME },
  { id: "rush", name: "Speed rush", line: "Finish before time runs out", cover: "#1B2F6E", free: IN_TURN },
  { id: "interview", name: "Interview", line: "Finish while the clock is green", cover: "#3F5578", free: IN_TURN },
] as const;
/** The line under a game's name turns between its two sentences and nowhere else, as it does on its tile in Games (components/press/PictureKey.tsx). */
const each = (says: string): ReactNode => (says.match(/[^.]+(?:\.|$)/g) ?? []).map((s, i) => <span key={s}>{i ? " " : null}<span className="inline-block">{s.trim()}</span></span>);
/** The games, each its own room in small, as they are on Games. Read and never pressed, so they are flat. */
export const Rooms = () => (
  <ul className="about-rooms">
    {ROOMS.map(({ id, name, line, cover: wall, free }) => <li key={id} className="about-room" style={css({ "--cover": wall })}><span className="about-wall" aria-hidden="true">{cover[id]}</span><div><h3>{name}</h3><p>{each(line)}</p><p className="about-free">{free}</p></div></li>)}
  </ul>
);
