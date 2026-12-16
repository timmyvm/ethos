import nowWords from './vo-words-now.json';
import storeWords from './vo-words-store.json';

// Everything on screen is timed from the voiceover's own word starts, never
// typed by hand. The words come from faster-whisper small.en; their starts
// are then set from the voice itself (scripts/word-starts.py: the energy
// onset after a pause, otherwise the median of Whisper, a wav2vec2 forced
// alignment and the rise after the dip between words). A new take: run
// both, and every beat, caption and tap follows. A changed script line:
// change its words in the JSON and in LINES below; `cue()` stops the
// render if an index no longer holds the word it expects.

export type Ending = 'now' | 'store';
export type Word = {word: string; start: number; end: number};

export const WORDS: Record<Ending, Word[]> = {now: nowWords, store: storeWords};
export const VO_FILE: Record<Ending, string> = {now: 'audio/vo-now.flac', store: 'audio/vo-store.flac'};

/** Seconds of picture before the first word, so the icon lands as "Meet" starts. */
export const LEAD = 0.1;
/**
 * The end card holds this long after the last word. The store cut's badge
 * comes in on "App", late in its line, so it holds longer: 2.0 s gives the
 * badge about 2.35 s fully in, the reference's end card held 2.3 s (review 2,
 * D6). The NOW pill comes in on "at" and holds 2.9 s with 1.3 s.
 */
export const TAIL: Record<Ending, number> = {now: 1.3, store: 2.0};
/**
 * A caption word shows this long after its start. The starts are measured
 * onsets now (review D1: Whisper's starts plus 80 ms put phrase starts up
 * to 7 frames late), so a word shows on the frame its sound begins.
 */
export const WORD_DELAY = 0;

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9']/g, '');

/** The start of word `i`, checked against the word the timeline expects there. */
function cueOf(words: Word[]) {
  return (i: number, expect: string) => {
    const w = words[i];
    if (!w || norm(w.word) !== norm(expect)) {
      throw new Error(`Timeline: word ${i} should be "${expect}", the take has "${w?.word}". Update src/timeline.ts.`);
    }
    return w.start;
  };
}

/** A caption line: word indices, which word is the accent, which is sage (earned). */
export type Line = {from: number; to: number; accent?: number[]; sage?: number[]};

/**
 * Caption lines, cut for rhythm (the reference's grammar: 2 to 5 words,
 * one accent at most, the payload word). Indices are the take's words; the
 * end card carries the call to action, so it has no caption.
 */
export const LINES: Line[] = [
  {from: 0, to: 1, accent: [1]}, // Meet Ethos
  {from: 2, to: 5}, // Talk for a minute
  {from: 6, to: 8, accent: [8]}, // and it measures
  {from: 9, to: 11}, // how you speak
  {from: 12, to: 13, accent: [13]}, // Tap Start
  {from: 14, to: 15, accent: [15]}, // then Record
  {from: 16, to: 19}, // and answer today's topic
  {from: 20, to: 23, accent: [23]}, // It counts your fillers
  {from: 24, to: 26, accent: [26]}, // times your pauses
  {from: 27, to: 29, accent: [29]}, // clocks your pace
  {from: 30, to: 33}, // and scores the recording
  {from: 34, to: 36, accent: [36]}, // out of 1000
  {from: 37, to: 38, accent: [38]}, // Then Demos
  {from: 39, to: 41}, // the red panda
  {from: 42, to: 46, accent: [43, 44]}, // picks one thing to fix
  {from: 47, to: 51, accent: [49]}, // with the number to beat
  {from: 52, to: 52}, // Tomorrow
  {from: 53, to: 57, sage: [57]}, // he checks if it held
  {from: 58, to: 60}, // Three scored recordings
  {from: 61, to: 63, accent: [63]}, // a day, free
];

/** The beats, in voiceover seconds (0 = the first word). */
export function beats(ending: Ending) {
  const words = WORDS[ending];
  const cue = cueOf(words);
  const show = (i: number, w: string) => cue(i, w) + WORD_DELAY;
  const last = words[words.length - 1];

  const phoneIn = cue(12, 'Tap') - 0.4;
  const startPress = show(13, 'Start');
  const recordPress = show(15, 'Record');
  const stopPress = cue(20, 'It') - 0.2;
  // the wait comes in already filled, two frames after Stop (review D3: no
  // white frame, no skeleton): the words with their fillers underlined
  const waitFilled = stopPress + 2 / 30;
  const end = cue(64, ending === 'now' ? 'Try' : 'Get') - 0.22;
  const park = cue(37, 'Then') - 0.05;

  return {
    // 1. Name: the icon arrives on "Meet" and holds.
    // 2. Talk: the world outside the app, its own scene (review D5: the
    //    icon never opens into the footage, no app UI rides on it).
    footageIn: cue(2, 'Talk') - 0.2,
    // 3. Start, Record: the phone arrives as the footage leaves, picture before words.
    phoneIn,
    startPress,
    recordPress,
    pushIn: cue(16, 'and'),
    pullOut: cue(20, 'It') - 0.9,
    // 4. Counts, times, clocks: Stop, the wait, one card per noun.
    stopPress,
    waitFilled,
    cardFillers: show(23, 'fillers'),
    cardPausing: show(26, 'pauses'),
    cardPace: show(29, 'pace'),
    // 5. The score: the glance's own landing, counted 0 to 625.
    score: cue(30, 'and') - 0.1,
    // 6. Demos's moment: the score parks, and his card comes in on "Then"
    //    while it settles (review D12: no empty stage before "Demos").
    park,
    demos: park + 0.12,
    oneThing: show(43, 'one'),
    number: show(49, 'number'),
    // 7. Tomorrow: the warm-up, then his answer.
    day2: cue(52, 'Tomorrow') - 0.3,
    warmup: cue(52, 'Tomorrow') - 0.18,
    answer: cue(53, 'he') - 0.15,
    // 8. The offer: three score cards, dealt on the words.
    offer: cue(58, 'Three') - 0.15,
    deal: [cue(58, 'Three') - 0.05, show(59, 'scored'), show(60, 'recordings')],
    // 9. End card.
    end,
    cta: ending === 'now' ? show(66, 'at') : show(68, 'App'),
    lastWord: last.end,
    // walk clip cut points (see EthosVideo's PhoneScreen)
    walkCut: startPress + 0.7,
    waitIn: stopPress - 0.15,
  };
}

export type Beats = ReturnType<typeof beats>;

/** The caption line on screen: its first word's show time to the next line's. */
export function lineTimes(ending: Ending, endAt: number) {
  const words = WORDS[ending];
  return LINES.map((l, i) => {
    const t0 = words[l.from].start + WORD_DELAY;
    const next = LINES[i + 1];
    const t1 = next ? words[next.from].start + WORD_DELAY - 1 / 30 : endAt;
    return {...l, t0, t1};
  });
}

/** Caption text is the script's: trailing punctuation goes, a comma inside a line stays. */
export function lineWords(ending: Ending, l: Line) {
  const words = WORDS[ending];
  const out = [] as {i: number; text: string; t: number}[];
  for (let i = l.from; i <= l.to; i++) {
    let text = words[i].word;
    if (i === l.to) text = text.replace(/[.,]$/, '');
    out.push({i, text, t: words[i].start + WORD_DELAY});
  }
  return out;
}

export function durationSeconds(ending: Ending) {
  const words = WORDS[ending];
  return LEAD + words[words.length - 1].end + TAIL[ending];
}
