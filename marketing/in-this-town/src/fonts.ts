import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';

// Lexend, the app's face (variable 100 to 900), loaded from public/ so the
// render never waits on a CDN. Captions use the 900 end of it.
export const fontsReady = loadFont({
  family: 'Lexend',
  url: staticFile('fonts/lexend-latin-wght-normal.woff2'),
  weight: '100 900',
});

export const FONT = '"Lexend", sans-serif';
