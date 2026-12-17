import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

// Direct npm renders can inherit shell secrets. Keep those out of Remotion and Chrome.
delete process.env.ELEVENLABS_API_KEY;
delete process.env.ELEVENLABS_VOICE_ID;

const preview = process.argv.includes('--preview') || process.env.QUALITY === 'preview';
const browser = process.env.CHROME_PATH;
mkdirSync('out', { recursive: true });
execFileSync(
  'node_modules/.bin/remotion',
  [
    'render',
    'src/index.tsx',
    'Story',
    'out/story.mp4',
    '--codec=h264',
    '--audio-codec=aac',
    '--pixel-format=yuv420p',
    '--color-space=bt709',
    '--jpeg-quality=94',
    '--crf=17',
    '--concurrency=' + (process.env.EPISODE === 'episode-003' ? 4 : 2),
    '--overwrite',
    '--scale=' + (preview ? '0.5' : '1'),
    ...(browser ? ['--browser-executable=' + browser] : []),
  ],
  { stdio: 'inherit' },
);
