#!/usr/bin/env node
// Run from the user's project root. The starter is a fallback, never an update.
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  mkdtempSync,
  copyFileSync,
  renameSync,
  readFileSync,
} from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const [command, arg, ...extra] = process.argv.slice(2);
const usage =
  'studio.mjs init NEW_DIRECTORY | init-examples NEW_DIRECTORY | next | plan EPISODE | align EPISODE | timeline EPISODE | check EPISODE | preview EPISODE | render EPISODE';
const fail = (message) => {
  throw new Error(message);
};
const wavVoices = ['af_heart', 'am_michael'];
const starter = fileURLToPath(new URL('../assets/starter/', import.meta.url));

function initialize(dir) {
  if (!dir) fail('Specify a new directory.');
  const target = resolve(dir);
  mkdirSync(target); // Fails atomically if any file or directory already uses this name.
  for (const item of readdirSync(starter))
    cpSync(join(starter, item), join(target, item), {
      recursive: true,
      force: false,
      errorOnExist: true,
    });
  if (command === 'init-examples') {
    const examples = fileURLToPath(new URL('../assets/examples/', import.meta.url));
    for (const group of ['scripts', 'stories']) {
      for (const item of readdirSync(join(examples, group))) {
        const output = item.replace(/\.template$/, '');
        cpSync(join(examples, group, item), join(target, group, output), {
          force: false,
          errorOnExist: true,
        });
      }
    }
  }
  console.log('Created', target);
}
function next() {
  const ids = readdirSync('stories').flatMap((file) => {
    const match = file.match(/^episode-(\d+)\.json$/);
    return match ? [Number(match[1])] : [];
  });
  console.log('episode-' + String(Math.max(0, ...ids) + 1).padStart(3, '0'));
}
function run(app, args, env) {
  execFileSync(app, args, { env, stdio: 'inherit' });
}
async function loadProject(episode) {
  if (!/^episode-\d{3,}$/.test(episode || ''))
    fail('Specify episode-NNN without a file extension.');
  const { storyFrom } = await import(pathToFileURL(resolve('scripts/story.mjs')).href);
  const env = {
    ...process.env,
    EPISODE: episode,
    QUALITY: command === 'preview' ? 'preview' : '1080p',
    ONNXRUNTIME_NODE_INSTALL_CUDA: 'skip',
  };
  delete env.ELEVENLABS_API_KEY;
  delete env.ELEVENLABS_VOICE_ID;
  const planning = ['plan', 'align', 'timeline'].includes(command);
  if (planning && !env.NARRATION_FILE) fail('Set NARRATION_FILE to the attached voiceover.');
  if (
    (env.NARRATION_FILE !== undefined || env.VOICE === 'upload') &&
    !existsSync('scripts/cinema.mjs')
  )
    fail('Merge the uploaded narration changes from the Clyde starter first.');
  if (!env.NARRATION_FILE && env.VOICE === 'elevenlabs' && !existsSync('scripts/elevenlabs.mjs'))
    fail('This checkout needs the ElevenLabs integration from the skill starter.');
  if (env.CAPTIONS !== undefined && !['true', 'false'].includes(env.CAPTIONS))
    fail('Use CAPTIONS=true or false.');
  let story = storyFrom(env, { planning });
  let document;
  if (env.NARRATION_FILE !== undefined && story.voice !== 'upload')
    fail('This checkout needs the Clyde upload integration.');
  if (story.voice === 'upload') {
    for (const path of [
      'scripts/align.mjs',
      'scripts/direction.mjs',
      'scripts/review.mjs',
      'src/direction.tsx',
      'src/motion.ts',
    ]) {
      if (!existsSync(path))
        fail('This project predates Clyde 2. Merge the upgraded starter first. Missing ' + path);
    }
    const { cinema } = await import(pathToFileURL(resolve('scripts/cinema.mjs')).href);
    const cut = cinema(story, env, command === 'plan' || command === 'align');
    if (command === 'align') {
      if (!env.WORDS_FILE && !existsSync('node_modules/onnxruntime-node')) {
        const installEnv = { ...env };
        delete installEnv.NARRATION_FILE;
        delete installEnv.WORDS_FILE;
        run('npm', ['ci', '--no-audit', '--no-fund'], installEnv);
      }
      const { alignPlan } = await import(pathToFileURL(resolve('scripts/align.mjs')).href);
      await alignPlan(cut.path, env);
      return { env, story };
    }
    if (command === 'plan') return { env, story };
    story = cut.story;
    document = cut.document;
  }
  const timeline = story.scenes.map(({ at, shot, line }, i) => {
    const duration = (story.scenes[i + 1]?.at ?? story.duration ?? 60) - at;
    if (!Number.isFinite(duration) || duration < 1 || !Number.isFinite(at) || at < 0 || at >= (story.duration ?? 60))
      fail('Invalid time in scene ' + (i + 1));
    return { at, shot, duration, words: line.trim().split(/\s+/).length };
  });
  console.table(timeline);
  console.log(episode, story.title, story.voice, story.captions ? 'captions' : 'no captions');
  return { env, story, document };
}
async function checkVoices(story) {
  if (['off', 'upload'].includes(story.voice)) return;
  if (story.voice === 'elevenlabs') {
    const chars = story.scenes.reduce((total, scene) => total + scene.line.length, 0);
    console.log('ElevenLabs settings present. No API call during check.');
    console.log(
      'Narration characters before caching:',
      chars,
      'Timing is checked during generation.',
    );
    return;
  }
  const { narration } = await import(pathToFileURL(resolve('scripts/voice.mjs')).href);
  const { rate } = await import(pathToFileURL(resolve('scripts/sound.mjs')).href);
  for (const voice of wavVoices) {
    console.log('Testing timing for', voice);
    const pcm = await narration({ ...story, voice }, rate);
    if (pcm.length !== (story.duration ?? 60) * rate || !pcm.some(Boolean)) fail('Unexpected voice track for ' + voice);
  }
}
function contactSheet(movie, story, output, env) {
  const frames = story.scenes.map(({ at }, i) =>
    Math.floor(12 * (at + (story.scenes[i + 1]?.at ?? story.duration ?? 60))),
  );
  const select = frames.map((f) => 'eq(n,' + f + ')').join('+');
  run(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      movie,
      '-vf',
      "select='" + select + "',scale=384:216,tile=3x" + Math.ceil(frames.length / 3),
      '-frames:v',
      '1',
      '-q:v',
      '2',
      output,
    ],
    env,
  );
  if (!existsSync(output)) fail('No contact sheet was written');
}
async function main() {
  if (extra.length) fail(usage);
  if (command === 'init' || command === 'init-examples') return initialize(arg);
  if (
    !existsSync('package.json') ||
    JSON.parse(readFileSync('package.json')).name !== 'stickman-studio' ||
    !existsSync('stories') ||
    !existsSync('scripts/story.mjs')
  )
    fail('Run from a Stickman Studio project root, or use init NEW_DIRECTORY.');
  if (command === 'next' && !arg) return next();
  if (!['plan', 'align', 'timeline', 'check', 'render', 'preview'].includes(command)) fail(usage);
  const { env, story, document } = await loadProject(arg);
  if (['plan', 'align', 'timeline'].includes(command)) return;
  const audioEnv = { ...env };
  delete env.NARRATION_FILE;
  delete env.WORDS_FILE;
  if (story.voice === 'elevenlabs') {
    const { elevenLabs } = await import(pathToFileURL(resolve('scripts/elevenlabs.mjs')).href);
    const { rate } = await import(pathToFileURL(resolve('scripts/sound.mjs')).href);
    elevenLabs(rate); // Validate configuration without sending any text.
    audioEnv.ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
    audioEnv.ELEVENLABS_VOICE_ID = process.env.ELEVENLABS_VOICE_ID;
  }
  if (!existsSync('node_modules/.bin/remotion')) run('npm', ['ci', '--no-audit', '--no-fund'], env);
  run('npm', ['run', 'check'], env);
  if (command === 'check') return checkVoices(story);
  if (!env.CHROME_PATH && existsSync('/usr/bin/chromium')) env.CHROME_PATH = '/usr/bin/chromium';
  mkdirSync('out', { recursive: true });
  const dest = mkdtempSync(join('out', arg + '-' + env.QUALITY + '-'));
  // The renderer uses a fixed working filename. Preserve older exports.
  const working = 'out/story.mp4';
  if (existsSync(working)) {
    const old = mkdtempSync('out/previous-');
    renameSync(working, join(old, 'story.mp4'));
    console.log('Preserved the previous movie in', old);
  }
  run('node', ['scripts/prepare.mjs'], audioEnv);
  run('node', ['scripts/render.mjs'], env);
  run('npm', ['run', 'verify'], env);
  const movie = join(dest, arg + '.mp4');
  copyFileSync(working, movie);
  if (document) copyFileSync(document, join(dest, 'production-plan.md'));
  const sheet = join(dest, 'scenes.jpg');
  contactSheet(movie, story, sheet, env);
  if (existsSync('scripts/review.mjs')) {
    run('node', ['scripts/review.mjs', movie, dest], env);
    console.log('Checkpoints A–C:', resolve(dest, 'review.md'));
  }
  if (command === 'render') console.log('Step 9 · review this delivery and any prior fixes before closing the episode.', resolve(dest));
  console.log('Verified movie:', resolve(movie));
  console.log('Inspect scenes:', resolve(sheet));
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
