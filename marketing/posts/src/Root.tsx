import React from 'react';
import {CalculateMetadataFunction, Composition} from 'remotion';
import {CarouselSlide, CarouselProps} from './Carousel';
import {post, POSTS} from './data';
import {DayNProps, DayNVideo, dayNLength, SAMPLE_DAY} from './DayN';
import {PostProps, PostVideo} from './Post';
import {TierListVideo, TierProps} from './TierList';
import {timeline} from './timeline';
import {FPS, H, W} from './tokens';
import './fonts';

// One composition per format, each driven by props: {id} names a post in
// marketing/launch/posts.json, and the composition reads everything else
// from there (its beats, its type, its voice). Day N takes Timothy's
// numbers and screen recordings as props (README, "Day N").

const length: CalculateMetadataFunction<PostProps> = ({props}) => {
  const p = post(props.id);
  return {durationInFrames: Math.ceil(timeline(p, props.cut === 'tiktok').end * FPS)};
};

const first = (format: string) => POSTS.find((p) => p.format === format && p.post_type === 'video' && !p.needs_timothy)!.id;

const VIDEO_FORMATS: [string, string][] = [
  ['Walkthrough', 'walkthrough'],
  ['OneNumber', 'one_number'],
  ['Pov', 'pov'],
  ['AnswerThis', 'answer_this'],
  ['DemosMoment', 'demos_moment'],
  ['Tip', 'tip'],
];

export const RemotionRoot: React.FC = () => (
  <>
    {VIDEO_FORMATS.map(([id, format]) => (
      <Composition
        key={id}
        id={id}
        component={PostVideo}
        width={W}
        height={H}
        fps={FPS}
        durationInFrames={300}
        defaultProps={{id: first(format)} satisfies PostProps}
        calculateMetadata={length}
      />
    ))}
    <Composition
      id="TierList"
      component={TierListVideo}
      width={W}
      height={H}
      fps={FPS}
      durationInFrames={300}
      defaultProps={{id: first('tier')} satisfies TierProps}
      // one take serves both of a tier list's files (h02): the TikTok cut changes only the end card's last line
      calculateMetadata={({props}) => ({durationInFrames: Math.ceil(timeline(post(props.id), false).end * FPS)})}
    />
    <Composition
      id="DayN"
      component={DayNVideo}
      width={W}
      height={H}
      fps={FPS}
      durationInFrames={300}
      defaultProps={SAMPLE_DAY satisfies DayNProps}
      calculateMetadata={({props}) => ({durationInFrames: Math.ceil(dayNLength(props) * FPS)})}
    />
    <Composition
      id="Carousel"
      component={CarouselSlide}
      width={1080}
      height={1350}
      fps={FPS}
      durationInFrames={1}
      defaultProps={{id: 'd10', n: 1} satisfies CarouselProps}
    />
  </>
);
