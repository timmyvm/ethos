import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {lines, post, URL_LINE} from './data';
import {FONT} from './fonts';
import {useMetrics} from './metrics';
import {C, EDGE, GROUND, R, SHADOW, TONE} from './tokens';

// A carousel slide, 1080x1350 (Instagram's 4:5; the same file is a TikTok
// photo post). Every word is the slide's on_screen_text in posts.json; the
// marks are the app's own: a filler underlined in Fillers' tone, a vague
// word waved in Variety's (components/InteractiveTranscript.tsx), a
// trait's name after its tone's square (the Every number rows). The icon,
// Demos's head, is the brand mark on the end slide only (posts.json
// look.demos_rule).

export type CarouselProps = {id: string; n: number};

const SW = 1080;
const SH = 1350;
const SIDE = 110;
const COL = SW - 2 * SIDE;

type Kind = 'topics' | 'fillers' | 'vague' | 'tips';
const KIND: Record<string, Kind> = {d10: 'topics', d18: 'fillers', d25: 'vague', d29: 'tips'};

/** d29's heads are the five traits, each in its tone. */
const TRAIT_TONE: Record<string, string> = {
  Pausing: TONE.pause,
  Fillers: TONE.fillers,
  'Filler control': TONE.fillers,
  'Sentence restarts': TONE.repairs,
  Pace: TONE.pace,
  Variety: TONE.range,
};

const isQuote = (s: string) => s.startsWith('“') && s.endsWith('”');
const isSentence = (s: string) => /[.?!]$|”$/.test(s) && /\s/.test(s);

/** A head is a list of the words the transcript marks when it has commas or is one lowercase word; otherwise a name (a trait, a score). */
const isWordList = (t: string) => /,/.test(t) || /^[a-z]+$/.test(t);

const Head: React.FC<{text: string; kind: Kind}> = ({text, kind}) => {
  const words = (kind === 'fillers' || kind === 'vague') && isWordList(text);
  const tone = kind === 'vague' ? TONE.range : TONE.fillers;
  if (!words) {
    const sq = TRAIT_TONE[text];
    return (
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 22}}>
        {sq || TRAIT_TONE[text.split(' ')[0]] ? <div style={{width: 34, height: 34, borderRadius: 9, background: sq ?? TRAIT_TONE[text.split(' ')[0]]}} /> : null}
        <div style={{fontSize: 72, fontWeight: 800, letterSpacing: '-0.012em', lineHeight: 1.05}}>{text}</div>
      </div>
    );
  }
  // the words of a list are marked one by one, as the transcript marks them
  const parts = text.split(', ');
  return (
    // one line gap inside a list and between two lists (review 2, L7): 1.55 leaves the mark 20 px clear of the next line's ascenders
    <div style={{fontSize: 80, fontWeight: 800, letterSpacing: '-0.012em', lineHeight: 1.55, textAlign: 'center', textWrap: 'balance'}}>
      {parts.map((w, i) => (
        <React.Fragment key={i}>
          <span
            style={{
              textDecorationLine: 'underline',
              textDecorationColor: tone,
              textDecorationThickness: kind === 'vague' ? 6 : 9,
              textDecorationStyle: kind === 'vague' ? 'wavy' : 'solid',
              // drawn whole, clear of the descenders: on the slide about the underline it never breaks (review 1, M4);
              // the wave stands 0.44em under the baseline, below the tail of a g (review 2, L7)
              textDecorationSkipInk: 'none',
              textUnderlineOffset: kind === 'vague' ? '0.44em' : '0.3em',
              whiteSpace: 'nowrap',
            }}
          >
            {w}
          </span>
          {i < parts.length - 1 ? ', ' : ''}
        </React.Fragment>
      ))}
    </div>
  );
};

const QuoteCard: React.FC<{text: string; size?: number}> = ({text, size = 54}) => (
  <div
    style={{
      background: C.raised,
      borderRadius: R.card,
      boxShadow: `${SHADOW.card}, ${EDGE}`,
      padding: '46px 54px',
      fontSize: size,
      fontWeight: 700,
      lineHeight: 1.18,
      letterSpacing: '-0.012em',
      textAlign: 'center',
    }}
  >
    {text}
  </div>
);

const Pill: React.FC = () => (
  <div
    style={{
      alignSelf: 'center',
      background: C.ink,
      color: '#fff',
      borderRadius: 999,
      padding: '28px 58px',
      fontWeight: 600,
      fontSize: 48,
      lineHeight: 1,
      letterSpacing: '-0.005em',
      boxShadow: SHADOW.card,
    }}
  >
    speakethos.com
  </div>
);

export const CarouselSlide: React.FC<CarouselProps> = ({id, n}) => {
  useMetrics(); // holds the still until Lexend is in
  const p = post(id);
  const slide = p.slides!.find((s) => s.n === n)!;
  const all = lines(slide.on_screen_text);
  const text = all.filter((l) => l !== URL_LINE);
  const url = all.includes(URL_LINE);
  const kind = KIND[id];
  const end = Array.isArray(slide.visual) && (slide.visual as string[]).includes('brand:icon');

  let body: React.ReactNode;
  if (n === 1) {
    body = (
      <>
        <div style={{fontSize: 104, fontWeight: 800, lineHeight: 1.08, letterSpacing: '-0.012em', textAlign: 'center'}}>{text[0]}</div>
        {text[1] ? <div style={{fontSize: 46, fontWeight: 500, lineHeight: 1.25, color: C.stone500, textAlign: 'center', marginTop: 40}}>{text[1]}</div> : null}
      </>
    );
  } else if (end) {
    body = (
      <>
        <Img src={staticFile('brand/icon-512.png')} style={{width: 240, height: 240, borderRadius: 240 * 0.2237, boxShadow: SHADOW.card, alignSelf: 'center'}} />
        <div style={{fontSize: 60, fontWeight: 700, lineHeight: 1.18, letterSpacing: '-0.012em', textAlign: 'center', marginTop: 64}}>{text.join(' ')}</div>
        {url ? <div style={{marginTop: 64, display: 'flex', justifyContent: 'center'}}><Pill /></div> : null}
      </>
    );
  } else if (text.every(isQuote)) {
    body = (
      <div style={{display: 'flex', flexDirection: 'column', gap: 44}}>
        {text.map((l) => (
          <QuoteCard key={l} text={l} />
        ))}
      </div>
    );
  } else if (text.length === 1) {
    body = <div style={{fontSize: 76, fontWeight: 700, lineHeight: 1.16, letterSpacing: '-0.012em', textAlign: 'center'}}>{text[0]}</div>;
  } else {
    const [head, ...rest] = text;
    const restIsWords = rest.length === 1 && !isSentence(rest[0]) && (kind === 'vague' || kind === 'fillers') && isWordList(head) && /,/.test(rest[0]);
    body = (
      <>
        <Head text={head} kind={kind} />
        {restIsWords ? (
          <Head text={rest[0]} kind={kind} />
        ) : kind === 'tips' ? (
          <div style={{display: 'flex', flexDirection: 'column', gap: 36, marginTop: 64}}>
            {rest.map((l) => (
              <QuoteCard key={l} text={l} size={48} />
            ))}
          </div>
        ) : (
          rest.map((l) => (
            <div key={l} style={{fontSize: 52, fontWeight: 500, lineHeight: 1.3, color: C.ink, textAlign: 'center', marginTop: 60}}>
              {l}
            </div>
          ))
        )}
      </>
    );
  }

  return (
    <AbsoluteFill style={{background: GROUND, fontFamily: FONT, color: C.ink, textWrap: 'balance'}}>
      <div style={{position: 'absolute', left: SIDE, width: COL, top: 120, bottom: 150, display: 'flex', flexDirection: 'column', justifyContent: 'center'}}>
        {body}
      </div>
    </AbsoluteFill>
  );
};

export const CAROUSEL_SIZE = {w: SW, h: SH};
