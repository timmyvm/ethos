import type { CSSProperties, ReactNode } from "react";
import { Demos } from "@/components/demos/Demos";
import { asTitle } from "@/lib/title";

/**
 * What Ethos does, done to a sentence everybody has said. The words land one at
 * a time, and every um among them is caught as it does, and counted.
 *
 * It is drawn by the server and moved by the stylesheet alone (`.pitch`), so it has
 * played before any of a page's own code is here.
 */
const ROWS: readonly (readonly (readonly [word: string, um?: number])[])[] = [[["Um,", 1], [" so"], [" I,"]], [["like,", 2], [" just"]], [["wanted"], [" to"]], [["um,", 3], [" say"]]];
const WORDS = ROWS.flat();
/** Where in the sentence each um is, which is when it lands. */
const UMS = WORDS.flatMap(([, um], i) => (um ? [i] : []));
/** How many it catches, so what comes after it on a page can go on counting. */
export const PITCHED = UMS.length;

const at = (i: number) => ({ "--i": i }) as CSSProperties;

/** One of them, caught and numbered. `i` is its place in the sentence, which is when it lands. */
export const Caught = ({ n, i = 0, children }: { n: number; i?: number; children: ReactNode }) => <mark style={at(i)}><em>{children}</em><b aria-hidden="true">{n}</b></mark>;

function Pitch() {
  let word = -1;
  return (
    <h1 className="pitch" aria-label="Um, so I, like, just wanted to um, say">
      {ROWS.map((row, r) => (
        <span key={r} aria-hidden="true" className="row">
          {row.map(([said, um]) => {
            word++;
            return <span key={said + r} style={at(word)}>{um ? <Caught n={um} i={word}>{said}</Caught> : said}</span>;
          })}
        </span>
      ))}
    </h1>
  );
}

/** Where on the groove the first word is cut, in degrees from the top, and how far on the next is: on the part of the record nothing stands in front of. */
const CUT_FROM = -36, CUT_STEP = 10;

/** A record as a picture behind something, on a grid 400 across: in the booth's own steps, never orange, because it is not one to press (DESIGN.md, section 6). `rings` are the grooves of it that are drawn. */
const Blank = ({ rings = [189, 178] }: { rings?: readonly number[] }) => (
  <>
    <circle cx="200" cy="200" r="200" fill="var(--booth-2)" />
    <circle cx="200" cy="200" r="158" fill="var(--booth-3)" />
    <circle cx="200" cy="200" r="100" fill="var(--booth-2)" />
    {rings.map((r) => <circle key={r} cx="200" cy="200" r={r} stroke="var(--booth-4)" strokeWidth="1.2" />)}
    <circle cx="200" cy="200" r="64" fill="var(--booth-4)" />
    <circle cx="200" cy="200" r="52" stroke="var(--booth-edge)" strokeWidth="1.2" />
    <circle cx="200" cy="200" r="7" fill="var(--booth)" />
  </>
);

/** One with nothing on it that is known here: where its grooves would be there is a dot for each thing somebody has yet to say, or that has yet to be read (the line's own two marks, components/press/Line.tsx). It is behind him wherever he stands in front of a booth with nobody's record in it. */
export const Unread = () => (
  <svg className="booth-unread" viewBox="0 0 400 400" aria-hidden="true" fill="none">
    <Blank />
    {[112, 130, 148].map((r) => { const round = 2 * Math.PI * r; return <circle key={r} cx="200" cy="200" r={r} stroke="var(--unlit)" strokeWidth="3.4" strokeLinecap="round" strokeDasharray={`0.01 ${(round / Math.round(r / 2.4) - 0.01).toFixed(3)}`} />; })}
  </svg>
);

/**
 * The record all of it is kept on, behind the sentence. Its edge is cut by the booth's. On its
 * groove are the words as they land, a bar each, and the three that were caught are white, as an
 * um is on anybody's record.
 */
const Pressed = () => (
  <span className="opening-record" aria-hidden="true">
    <svg viewBox="0 0 400 400" fill="none">
      <Blank rings={[189, 178, 147, 136, 125]} />
      {WORDS.map(([, um], i) => <path key={i} className="opening-cut" data-um={um ? "" : undefined} style={at(i)} transform={`rotate(${CUT_FROM + i * CUT_STEP} 200 200)`} d={um ? "M200 109v14" : "M200 112v8"} strokeWidth="3.6" strokeLinecap="round" />)}
    </svg>
  </span>
);

/**
 * The opening of the landing and of About: the sentence in its booth, with the record behind
 * it and him on the booth's foot, counting; and under it what Ethos is, there from the first
 * frame, because all that moves is what is being said. His eyes are on the
 * words; his thumb goes down and his counter goes up as each um is caught; and when he has had
 * all of them he looks at you. They are one opening, so on a computer, where the landing is
 * laid out as About is, nothing moves between the two (app/look/front.css `.opening`).
 */
export const Opening = ({ children }: { /** what Ethos is, in a line: said as a sentence wherever it is one, and here it is the title of the page */ children: string }) => (
  <section className="opening" data-gap-stage="">
    <div className="opening-booth booth" data-dark="">
      <Pressed />
      <Pitch />
      <div className="opening-him" aria-hidden="true"><Demos pose="count" size="100%" tally={UMS} arrive /></div>
    </div>
    <p className="opening-what">{asTitle(children)}</p>
  </section>
);

/** A figure that counts up as the sentence lands, from nought, as his counter does: each number comes as the word it counts is caught, and the last of them stays. Aloud it is only what it comes to. */
const Count = ({ when }: { /** the place in the sentence of each thing it counts */ when: readonly number[] }) => (
  <b className="fig opening-count">
    <span className="sr-only">{when.length}</span>
    <span aria-hidden="true">{[null, ...when].map((i, n) => <i key={n} style={{ "--i": i ?? undefined, "--o": when[n] } as CSSProperties}>{n}</i>)}</span>
  </b>
);

/** How tall a word stands in the line: an um is a whole bar, as it is on anybody's recording, and the rest are as tall as they are long. */
const tallOf = (word: string, um?: number) => (um ? 1 : Math.min(0.8, 0.26 + word.trim().length * 0.09));

/**
 * What was counted in that sentence, held (DESIGN.md, section 2), as a result holds it
 * (components/result/Score.tsx): the skill, its figure, and what the figure is of, in the
 * skill's own colour. Beside it is the sentence as the line (components/press/Line.tsx): a dot
 * for each word until it is said, and then a bar, and the three that were caught have their
 * numbers over them. It is a count of the words on the page and of nothing else: there is no
 * pace and no score of a sentence nobody said. The landing has it under what Ethos is.
 */
export const Counted = () => (
  <div className="pane opening-counted" data-hue="pink" role="group" aria-label="In that sentence">
    <p>
      <span className="cap">Fillers</span>
      <Count when={UMS} />
      <span className="cap">ums and likes in {WORDS.length} words</span>
    </p>
    <span className="opening-line" aria-hidden="true">{WORDS.map(([word, um], i) => <i key={i} data-um={um ? "" : undefined} style={{ "--i": i, "--h": tallOf(word, um).toFixed(2) } as CSSProperties}>{um ? <b>{um}</b> : null}</i>)}</span>
  </div>
);
