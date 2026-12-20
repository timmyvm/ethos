import postsFile from '../../launch/posts.json';
import d01 from './vo/d01.json';
import d02 from './vo/d02.json';
import d04 from './vo/d04.json';
import d06 from './vo/d06.json';
import d07 from './vo/d07.json';
import d11 from './vo/d11.json';
import d14 from './vo/d14.json';
import d15 from './vo/d15.json';
import d19 from './vo/d19.json';
import d21 from './vo/d21.json';
import d23 from './vo/d23.json';
import d26 from './vo/d26.json';
import d30 from './vo/d30.json';
import h01 from './vo/h01.json';

// The posts come from marketing/launch/posts.json, the plan as data. This
// project never retypes a line from it: hooks, stage lines, voiceover
// captions and the cover text are all read from the file at render time.

export type Beat = {
  t_start: number;
  t_end: number;
  visual: unknown;
  on_screen_text: string | null;
  vo: string | null;
  clip?: string;
  draw?: string;
};
export type Slide = {n: number; visual: unknown; on_screen_text: string};
export type Post = {
  id: string;
  /** null for a post off the 30-day calendar (the high-quality series, h01 on). */
  day: number | null;
  format: 'walkthrough' | 'one_number' | 'pov' | 'answer_this' | 'demos_moment' | 'carousel' | 'day_n' | 'tip';
  post_type: 'video' | 'carousel';
  platforms: string;
  hook: string;
  beats: Beat[] | null;
  slides?: Slide[];
  vo_full: string | null;
  seconds: number | null;
  needs_timothy: boolean;
  needs_capture: unknown[];
  cover_text: string;
  sound: 'vo' | 'bed' | 'take' | 'photo_bed';
  prompt?: string;
  /**
   * A second file for TikTok whose voice ends after this caption word (h01: "Store."), while TikTok's bio
   * link waits for 1,000 followers (playbook.md section 1); the card still holds its 1.9 s.
   */
  tiktok_cut?: {file: string; vo_ends_after: string};
};

export const POSTS = (postsFile as unknown as {posts: Post[]}).posts;

export const post = (id: string): Post => {
  const p = POSTS.find((x) => x.id === id);
  if (!p) throw new Error(`No post ${id} in marketing/launch/posts.json`);
  return p;
};

/** One caption word: the script's spelling, the time the take says it (voice seconds). */
export type VoWord = {i: number; text: string; start: number; end: number};
export type Vo = {id: string; file: string; seconds: number; text: string; words: VoWord[]};

/** Written by scripts/words.py from each take (faster-whisper small.en plus energy onsets). */
export const VO: Record<string, Vo> = {d01, d02, d04, d06, d07, d11, d14, d15, d19, d21, d23, d26, d30, h01};

/** Lines of an on_screen_text: ' | ' separates them (posts.json schema). */
export const lines = (s: string | null | undefined): string[] => (s ? s.split(' | ').map((l) => l.trim()) : []);

/** The address, which the stage draws as the ink pill rather than a line of type. */
export const URL_LINE = 'speakethos.com';
