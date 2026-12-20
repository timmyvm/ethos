import {Post, Vo, VO, VoWord} from './data';

// Every beat of a voiced post is timed from the take's own word starts
// (src/vo/<id>.json, scripts/words.py), never from the planned t_start in
// posts.json: the plan was written at 2.75 words a second and the voice
// reads at its own pace. A silent post keeps the planned times.
//
// A beat with no voice inside a voiced post (d14's three questions) holds
// for its planned length: the take is cut in the silence between its
// sentences and the picture plays on with the bed alone.

/** Seconds of picture before the first word: the hook is read before the voice starts (posts.json `timing.lead` overrides). */
export const LEAD = 0.25;
/** The picture for a voiced beat arrives this long before its first word (picture first, words confirm). */
export const PRE = 0.18;
/** The last beat holds this long after the last word, the pill on screen (posts.json `timing.tail` overrides). */
export const TAIL = 1.9;

export type Run = {
  /** Voice seconds the run plays, cut in the silences either side. */
  from: number;
  to: number;
  /** Video second the run's `from` plays at. */
  at: number;
};

export type CaptionWord = VoWord & {t: number};

export type Timeline = {
  /** Video seconds each beat starts at; the last entry is the end of the video. */
  starts: number[];
  end: number;
  runs: Run[];
  words: CaptionWord[];
  /** Voice file (public path), when the post is voiced. */
  file: string | null;
  /** First and last word index of each beat, or null for a beat with no voice. */
  span: ([number, number] | null)[];
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9.&:]/g, '').replace(/[.:]$/, '');

/**
 * `cut`: the post's TikTok file (posts.json `tiktok_cut`): the take ends in the silence after the named
 * caption word, the words after it are neither heard nor captioned, and the last beat still holds TAIL.
 */
export function timeline(p: Post, cut = false): Timeline {
  const beats = p.beats ?? [];
  let vo: Vo | undefined = VO[p.id];
  let beatVo = beats.map((b) => b.vo);
  if (cut && vo && !p.tiktok_cut) throw new Error(`${p.id} has no tiktok_cut in posts.json`);
  // a cut that only changes the end card's line (h02) keeps the whole take
  if (cut && vo && p.tiktok_cut?.vo_ends_after) {
    const at = vo.words.findIndex((w) => w.text === p.tiktok_cut!.vo_ends_after);
    if (at < 0) throw new Error(`${p.id}: no take word "${p.tiktok_cut.vo_ends_after}" to end the TikTok cut on`);
    const next = vo.words[at + 1];
    vo = {...vo, words: vo.words.slice(0, at + 1), seconds: next ? (vo.words[at].end + next.start) / 2 : vo.seconds};
    let k = 0;
    beatVo = beats.map((b) => {
      if (!b.vo) return b.vo;
      const toks = b.vo.split(/\s+/).filter(Boolean);
      const keep = toks.slice(0, Math.max(0, vo!.words.length - k));
      k += toks.length;
      return keep.length ? keep.join(' ') : null;
    });
  }
  if (p.sound !== 'vo' || !vo) {
    const starts = beats.map((b) => b.t_start);
    const end = Math.max(p.seconds ?? 0, beats.length ? beats[beats.length - 1].t_end : 0);
    return {starts: [...starts, end], end, runs: [], words: [], file: null, span: beats.map(() => null)};
  }

  // 1. Each beat's words, read in order off the take's caption words.
  let k = 0;
  const W0 = vo.words;
  const span: ([number, number] | null)[] = beats.map((b, bi) => {
    const said = beatVo[bi];
    if (!said) return null;
    const toks = said.split(/\s+/).filter(Boolean);
    const first = k;
    for (const tok of toks) {
      const w = W0[k];
      if (!w || norm(w.text) !== norm(tok)) {
        throw new Error(`${p.id}: beat word "${tok}" does not match take word ${k} "${w?.text}". Run scripts/words.py again.`);
      }
      k++;
    }
    return [first, k - 1];
  });
  if (k !== W0.length) throw new Error(`${p.id}: the beats hold ${k} words, the take ${W0.length}`);

  // 2. Runs of voiced beats, cut in the middle of the silence between them.
  const W = W0;
  const take = vo;
  type R = {beats: number[]; first: number; last: number};
  const groups: R[] = [];
  beats.forEach((b, i) => {
    const s = span[i];
    if (!s) return;
    const g = groups[groups.length - 1];
    if (g && g.beats[g.beats.length - 1] === i - 1) {
      g.beats.push(i);
      g.last = s[1];
    } else groups.push({beats: [i], first: s[0], last: s[1]});
  });
  const cuts = groups.map((g, gi) => {
    const from = gi === 0 ? 0 : (W[groups[gi - 1].last].end + W[g.first].start) / 2;
    const to = gi === groups.length - 1 ? take.seconds : (W[g.last].end + W[groups[gi + 1].first].start) / 2;
    return {from, to};
  });

  // 3. Lay the beats on the video clock (a post may set its own lead and tail, posts.json `timing`).
  const lead = p.timing?.lead ?? LEAD;
  const tail = p.timing?.tail ?? TAIL;
  const starts: number[] = [];
  const runs: Run[] = [];
  let clock = 0; // video time the next unvoiced beat starts at
  let gi = 0;
  const vt = (g: number, v: number) => runs[g].at + (v - runs[g].from);
  for (let i = 0; i < beats.length; i++) {
    const s = span[i];
    if (!s) {
      if (beatVo[i] !== beats[i].vo) throw new Error(`${p.id}: the cut leaves beat ${i} without words`);
      starts.push(clock);
      clock += beats[i].t_end - beats[i].t_start;
      continue;
    }
    if (groups[gi].beats[0] === i) {
      const at = gi === 0 ? lead : clock;
      runs.push({from: cuts[gi].from, to: cuts[gi].to, at});
    }
    const g = runs.length - 1;
    starts.push(i === 0 ? 0 : Math.max(vt(g, W[s[0]].start) - PRE, starts[i - 1] + 0.4));
    if (groups[gi].beats[groups[gi].beats.length - 1] === i) {
      clock = vt(g, cuts[gi].to);
      gi++;
    }
  }
  const lastRun = runs.length - 1;
  const lastWord = W[W.length - 1];
  const end = Math.max(clock, vt(lastRun, lastWord.end) + tail);

  // 4. Every caption word on the video clock.
  const words: CaptionWord[] = W.map((w) => {
    const g = runs.findIndex((r) => w.start >= r.from && w.start < r.to);
    return {...w, t: vt(g < 0 ? lastRun : g, w.start)};
  });

  return {starts: [...starts, end], end, runs, words, file: take.file, span};
}

/** The time a caption word is said (video seconds); `n` picks the n-th time it is said. */
export function wordTime(tl: Timeline, word: string, n = 1): number {
  const want = norm(word);
  let seen = 0;
  for (const w of tl.words) {
    if (norm(w.text) === want && ++seen === n) return w.t;
  }
  throw new Error(`No word "${word}" (${n}) in the take`);
}
