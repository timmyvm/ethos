import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';

// The app's face (app/layout.tsx, #557): Lexend, variable 100 to 900. This
// file is byte-identical to what next/font/google serves for Lexend latin
// (@fontsource-variable/lexend 5.3.1). Loaded from public/, never from a CDN
// at render time; loadFont holds the render until the file is in.
export const fontsReady = loadFont({
  family: 'Lexend',
  url: staticFile('fonts/lexend-latin-wght-normal.woff2'),
  weight: '100 900',
});

export const FONT = '"Lexend", sans-serif';
