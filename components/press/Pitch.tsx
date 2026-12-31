import type { CSSProperties, ReactNode } from "react";
import { Demos } from "@/components/demos/Demos";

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
/** And each word that is not one: the sentence without them. */
const SAID = WORDS.flatMap(([, um], i) => (um ? [] : [i]));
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

/**
 * The record all of it is kept on, as a picture behind the sentence: in the booth's own
 * steps, never orange, because it is not one to press (DESIGN.md, section 6). Its edge is cut
 * by the booth's. On its groove are the words as they land, a bar each, and the three that
 * were caught are white, as an um is on anybody's record.
 */
const Pressed = () => (
  <span className="opening-record" aria-hidden="true">
    <svg viewBox="0 0 400 400" fill="none">
      <circle cx="200" cy="200" r="200" fill="var(--booth-2)" />
      <circle cx="200" cy="200" r="158" fill="var(--booth-3)" />
      <circle cx="200" cy="200" r="100" fill="var(--booth-2)" />
      {[189, 178, 147, 136, 125].map((r) => <circle key={r} cx="200" cy="200" r={r} stroke="var(--booth-4)" strokeWidth="1.2" />)}
      <circle cx="200" cy="200" r="64" fill="var(--booth-4)" />
      <circle cx="200" cy="200" r="52" stroke="var(--booth-edge)" strokeWidth="1.2" />
      <circle cx="200" cy="200" r="7" fill="var(--booth)" />
      {WORDS.map(([, um], i) => <path key={i} className="opening-cut" data-um={um ? "" : undefined} style={at(i)} transform={`rotate(${CUT_FROM + i * CUT_STEP} 200 200)`} d={um ? "M200 109v14" : "M200 112v8"} strokeWidth="3.6" strokeLinecap="round" />)}
    </svg>
  </span>
);

/**
 * The opening of the landing and of About: the sentence in its booth, with the record behind
 * it and him on the booth's foot, counting; and under it what Ethos is. His eyes are on the
 * words; his thumb goes down and his counter goes up as each um is caught; and when he has had
 * all of them he looks at you. They are one opening, so on a computer, where the landing is
 * laid out as About is, nothing moves between the two (app/look/front.css `.opening`).
 */
export const Opening = ({ children }: { /** what Ethos is, in a line */ children: ReactNode }) => (
  <section className="opening" data-gap-stage="">
    <div className="opening-booth booth" data-dark="">
      <Pressed />
      <Pitch />
      <div className="opening-him" aria-hidden="true"><Demos pose="count" size="100%" tally={UMS} arrive /></div>
    </div>
    <p className="opening-what">{children}</p>
  </section>
);

/** A figure that counts up as the sentence lands: each number comes as the word it counts does, and the last of them stays. Aloud it is only what it comes to. */
const Count = ({ when, size }: { /** the place in the sentence of each thing it counts */ when: readonly number[]; size?: "m" }) => (
  <b className="fig opening-count" data-size={size}>
    <span className="sr-only">{when.length}</span>
    <span aria-hidden="true">{when.map((i, n) => <i key={i} style={{ "--i": i, "--o": when[n + 1] } as CSSProperties}>{n + 1}</i>)}</span>
  </b>
);

/**
 * What was counted in that sentence, held (DESIGN.md, section 2): the three that were caught,
 * in the colour of the skill they are counted for, how many words it was, and how many it is
 * without them. Each is a count of the words on the page and of nothing else: there is no
 * pace and no score of a sentence nobody said. The landing has them under what Ethos is.
 */
export const Counted = () => (
  <div className="bento opening-counted" role="group" aria-label="In that sentence">
    <p className="pane" data-hue="pink"><Count when={UMS} /><span className="cap">ums and likes</span></p>
    <p className="pane"><Count when={WORDS.map((_, i) => i)} size="m" /><span className="cap">words</span></p>
    <p className="pane"><Count when={SAID} size="m" /><span className="cap">without them</span></p>
  </div>
);
