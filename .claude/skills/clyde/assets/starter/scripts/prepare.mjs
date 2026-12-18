import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { storyFrom } from './story.mjs';
import { narration } from './voice.mjs';
import { soundtrack, rate } from './sound.mjs';
import { cinema } from './cinema.mjs';
const script = storyFrom(process.env);
const { story, speech } =
  script.voice === 'upload'
    ? cinema(script, process.env)
    : { story: script, speech: await narration(script, rate) };
mkdirSync('public/generated', { recursive: true });
execFileSync(
  'ffmpeg',
  [
    '-v',
    'error',
    '-y',
    '-i',
    'pipe:0',
    '-af',
    'loudnorm=I=-16:TP=-1.8:LRA=9',
    '-ar',
    '48000',
    'public/generated/score.wav',
  ],
  { input: soundtrack(speech, story) },
);
writeFileSync('public/generated/story.json', JSON.stringify(story));
