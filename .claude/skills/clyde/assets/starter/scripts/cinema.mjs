// A single frame clock for a locked, continuous voice recording and the picture edit.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { direction, initial, cueFrame, comparisons } from './direction.mjs';
import { rate } from './sound.mjs';

const fps = 24;

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const tc = (frame) =>
  [Math.floor(frame / fps / 60), Math.floor(frame / fps) % 60, frame % fps]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');

export function readAudio(path, runtime = 60) {
  const end = runtime * fps;
  if (!path || !existsSync(path) || !statSync(path).isFile())
    throw Error('Set NARRATION_FILE to a local recording. No speech will be generated.');
  // Decode only a short overrun. Never truncate speech to fit the film.
  const bytes = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-nostdin',
      '-xerror',
      '-protocol_whitelist',
      'file,pipe',
      '-format_whitelist',
      'mp3,wav,mov,flac,aac,ogg,matroska',
      '-i',
      resolve(path),
      '-map',
      '0:a:0',
      '-t',
      String(runtime + 0.25),
      '-ac',
      '1',
      '-ar',
      String(rate),
      '-f',
      'f32le',
      'pipe:1',
    ],
    {
      maxBuffer: Math.ceil(rate * (runtime + 1) * 4),
      timeout: 30000,
      env: { PATH: process.env.PATH },
      stdio: 'pipe',
    },
  );
  const samples = new Float32Array(Uint8Array.from(bytes).buffer);
  if (samples.length > rate * runtime)
    throw Error(
      'Recording exceeds ' +
        runtime +
        ' seconds. Preserve the full take and adjust the film duration or use a shorter take.',
    );
  const speech = new Float32Array(rate * runtime);
  speech.set(samples);
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  if (!Number.isFinite(peak) || peak < 0.0005) throw Error('No audible narration found.');
  // Approximate speech windows help locate phrases. They never certify the words or timing.
  const windows = [];
  for (let i = 0; i < end; i++) {
    let energy = 0;
    const width = rate / fps;
    for (const v of speech.subarray(i * width, (i + 1) * width)) energy += v * v;
    if (Math.sqrt(energy / width) < peak * 0.015) continue;
    if (!windows.length || i - windows.at(-1)[1] >= 13) windows.push([i, i + 1]);
    else windows.at(-1)[1] = i + 1;
  }
  if (!windows.length) throw Error('No audible narration found.');
  return { speech, windows, duration: samples.length / rate, sha256: hash(bytes) };
}

export function draft(story, audio) {
  const matched = story.scenes.length === audio.windows.length;
  return {
    title: story.title,
    fps,
    end: (story.duration ?? 60) * fps,
    recording: audio.sha256,
    seconds: audio.duration,
    detectedWindows: audio.windows,
    version: 2,
    initialState: {},
    score: story.scenes[0]?.shot === 'tower' ? 'coast' : 'paper',
    alignmentReviewed: false,
    throughline: '',
    continuity: '',
    scoreArc: '',
    finalReview: '',
    scenes: story.scenes.map(({ at, shot, line }, i) => ({
      shot,
      line,
      cut: Math.round(at * fps),
      captionIn: matched ? audio.windows[i][0] : null,
      captionOut: matched ? audio.windows[i][1] : null,
      action: '',
      camera: '',
      transition: '',
      cue: null,
      words: [],
      reviewedWords: [],
      view: [],
      events: [],
      expects: {},
      captionDock: 'bottom',
      transitionIn: 'cut',
      music: '',
      sound: '',
      verify: '',
    })),
  };
}

function required(obj, fields, label) {
  for (const key of fields)
    if (typeof obj[key] !== 'string' || !obj[key].trim()) throw Error(label + ' needs ' + key + '.');
}
export function applyPlan(story, audio, plan) {
  const end = (story.duration ?? 60) * fps;
  if (
    plan.recording !== audio.sha256 ||
    plan.title !== story.title ||
    plan.fps !== fps ||
    plan.end !== end ||
    plan.scenes?.length !== story.scenes.length
  )
    throw Error('Story, recording or film settings changed. Plan the current version.');
  if (plan.alignmentReviewed !== true)
    throw Error('Review the recording against each caption and mark alignmentReviewed after checking.');
  required(plan, ['throughline', 'continuity', 'scoreArc', 'finalReview'], 'Film');
  const ledger = initial(plan);
  const scenes = story.scenes.map((scene, i) => {
    const row = plan.scenes[i];
    const { cut, captionIn, captionOut } = row;
    const cue = cueFrame(row.cue, row.words, 'Scene ' + (i + 1));
    const stop = i === plan.scenes.length - 1 ? end : plan.scenes[i + 1].cut;
    const label = 'Scene ' + (i + 1);
    if (scene.line !== row.line || scene.shot !== row.shot)
      throw Error(label + ' differs from the script. Reconcile before rendering.');
    required(row, ['action', 'camera', 'transition', 'music', 'sound', 'verify'], label);
    if (
      ![cut, captionIn, captionOut, cue, stop].every(Number.isInteger) ||
      (i === 0 && cut !== 0) ||
      stop - cut < fps ||
      cut < 0 ||
      stop > end ||
      cue < cut ||
      cue >= stop ||
      captionIn < cut ||
      captionOut <= captionIn ||
      captionOut > stop ||
      captionOut > Math.ceil(audio.duration * fps) + 6
    )
      throw Error(label + ' has invalid cut, caption or cue frames.');
    return {
      ...scene,
      at: cut / fps,
      captionIn,
      captionOut,
      ...direction(row, stop, ledger, label, story.captions),
    };
  });
  comparisons(scenes);
  return {
    ...story,
    score: plan.score ?? (story.scenes[0]?.shot === 'tower' ? 'coast' : 'paper'),
    scenes,
  };
}

export function timeline(plan) {
  const rows = [
    '# ' + plan.title + ' · Clyde production plan',
    '',
    'One continuous take · ' +
      plan.seconds.toFixed(2) +
      ' s of audio · 24 fps · 1920 × 1080 · ' +
      plan.end / fps +
      ' s',
    '',
    'Timecodes use minutes, seconds and frames. End points are exclusive.',
    '',
    'Word starts use absolute frames. An asterisk flags an uncertain match for review.',
    'Alignment · ' + (plan.alignmentSource ?? 'reviewed phrase windows'),
    'Score · ' + (plan.score ?? 'coast'),
    'Initial state · ' +
      (Object.entries(plan.initialState ?? {})
        .map(([k, v]) => k + ' = ' + v)
        .join(', ') || 'none declared'),
    '',
    '**Story**  ' + plan.throughline,
    '',
    '**Continuity**  ' + plan.continuity,
    '',
    '**Music**  ' + plan.scoreArc,
    '',
    '**Final review**  ' + plan.finalReview,
    '',
  ];
  for (const [i, s] of plan.scenes.entries()) {
    rows.push(
      '## ' +
        String(i + 1).padStart(2, '0') +
        '  ·  ' +
        tc(s.cut) +
        ' – ' +
        tc(plan.scenes[i + 1]?.cut ?? plan.end) +
        '  ·  ' +
        s.shot,
      '',
      '**4  Picture**  ' + s.camera + ' ' + s.action + ' ' + s.transition,
      '',
      '**5  Voice and captions**  ' + tc(s.captionIn) + ' – ' + tc(s.captionOut) + '  “' + s.line + '”',
      '',
      '**6  Score and effects**  ' + s.music + ' At ' + tc(cueFrame(s.cue, s.words)) + ' · ' + s.sound,
      '',
      '**7  Review**  ' + s.verify,
      '',
      'Camera · ' + (s.transitionIn ?? 'cut') + ' in · ' + (s.captionDock ?? 'bottom') + ' captions',
      ...(s.phraseStarts?.length ? ['Caption phrases start at words ' + s.phraseStarts.join(', ')] : []),
      ...Object.entries(s.expects ?? {}).map(([key, value]) => '- Entry · ' + key + ' = ' + value),
      ...[
        ...(s.view ?? []).map(
          (k) =>
            '- ' +
            tc(cueFrame(k.frame, s.words)) +
            ' · aim at ' +
            k.x +
            ', ' +
            k.y +
            ' · ' +
            k.zoom +
            '×' + (k.ease === 'linear' ? ' · linear travel' : ''),
        ),
        ...(s.events ?? []).map(
          (e) =>
            '- ' +
            tc(cueFrame(e.frame, s.words)) +
            ' · ' +
            e.type +
            ' · ' +
            (e.id ? e.id + ' ' + e.from + ' → ' : '') +
            e.value +
            (e.type === 'effect' ? ' at ' + e.x + ', ' + e.y : '') +
            (e.type === 'effect' && e.value === 'trace' ? ' → ' + e.x2 + ', ' + e.y2 : '') +
            (['action', 'effect'].includes(e.type) ? ' · ' + (e.duration ?? 24) + ' frames' : ''),
        ),
      ].sort(),
      ...(s.reviewedWords?.length ? ['', 'Checked word numbers · ' + s.reviewedWords.join(', ')] : []),
      ...(s.words?.length
        ? [
            '',
            'Word starts · ' +
              s.words.map((w) => w.word + ' ' + w.start + (w.confidence < 0.5 ? '*' : '')).join(' · '),
          ]
        : []),
      '',
    );
  }
  return rows.join('\n');
}

export function cinema(story, env, create = false) {
  const audio = readAudio(env.NARRATION_FILE, story.duration);
  const key = hash(
    JSON.stringify([
      audio.sha256,
      story.title,
      story.scenes,
      ...(story.duration ? [story.duration] : []),
    ]),
  );
  const base = resolve('.cache/gwyn', key.slice(0, 16));
  const path = base + '.json';
  if (create) {
    mkdirSync('.cache/gwyn', { recursive: true });
    if (!existsSync(path))
      writeFileSync(path, JSON.stringify(draft(story, audio), null, 2) + '\n', {
        flag: 'wx',
        mode: 0o600,
      });
    console.log(
      'Review',
      audio.windows.length,
      'possible phrases against',
      story.scenes.length,
      'lines.',
    );
    console.log('Editable plan', path);
    return { path };
  }
  if (!existsSync(path)) throw Error('Run plan for this script and recording before preview or render.');
  const plan = JSON.parse(readFileSync(path, 'utf8'));
  const edited = applyPlan(story, audio, plan);
  for (const s of edited.scenes) for (const msg of s.warnings) console.warn(s.shot, msg);
  writeFileSync(base + '.md', timeline(plan), { mode: 0o600 });
  console.log('Production plan', base + '.md');
  return { story: edited, speech: audio.speech, document: base + '.md', path };
}
