import {Config} from '@remotion/cli/config';

// Render settings, proven in a Linux container (16 Dec 2026). The browser is
// Remotion's own Chrome Headless Shell (`npx remotion browser ensure` puts it
// in node_modules/.remotion). If that download is ever blocked, point at
// another headless Chromium: Config.setBrowserExecutable('/path/to/chrome').
Config.setChromeMode('headless-shell');
// This container's own headless shell, so no browser download is needed.
if (process.env.REMOTION_BROWSER) Config.setBrowserExecutable(process.env.REMOTION_BROWSER);
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
Config.setCodec('h264');
Config.setPixelFormat('yuv420p');
Config.setCrf(18);
Config.setAudioCodec('aac');
Config.setAudioBitrate('192k');
Config.setConcurrency(4);
Config.setOverwriteOutput(true);
