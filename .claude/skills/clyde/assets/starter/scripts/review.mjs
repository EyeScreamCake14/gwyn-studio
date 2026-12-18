import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { comparisons } from './direction.mjs';
import { dissolveFrames } from '../src/motion.ts';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export function reviewRows(story) {
  const frames = (story.duration ?? 60) * 24;
  const rows = [];
  for (const [i, s] of story.scenes.entries()) {
    const start = Math.round(24 * s.at),
      stop = Math.round(24 * (story.scenes[i + 1]?.at ?? story.duration ?? 60));
    const cues = new Map();
    function mark(f, reason) {
      if (f == null) return;
      cues.set(f, [...(cues.get(f) ?? []), reason]);
    }
    const offset = {
      boat: 1.1,
      wave: 1.45,
      storm: 0.53,
      run: 2,
      beam: 0.55,
      reply: 1.1,
      fleet: 0.3,
      dawn: 2,
    }[s.shot];
    const primary =
      s.cue ??
      (Number.isFinite(offset) ? Math.min(stop - 1, start + Math.round(24 * offset)) : undefined);
    mark(primary ?? Math.floor((start + stop) / 2), primary == null ? 'midpoint' : 'main');
    for (const e of s.events ?? []) mark(e.frame, e.type + ' ' + e.value);
    if (i > 0 && s.transitionIn === 'dissolve') mark(start + Math.floor(dissolveFrames / 2), 'dissolve');
    for (const phrase of s.phrases ?? []) mark(phrase.start, 'caption phrase');
    for (const e of s.view ?? []) mark(e.frame, 'camera');
    for (const [frame, reasons] of Array.from(cues.entries()).sort((a, b) => a[0] - b[0]))
      rows.push({
        shot: s.shot,
        reason: reasons.join(', '),
        frames: [Math.max(0, frame - 6), frame, Math.min(frames - 1, frame + 6)],
      });
  }
  return rows;
}

function sheets(movie, dest, story) {
  const events = reviewRows(story);
  const matches = comparisons(story.scenes);
  const cuts = story.scenes.map((s, i) => {
    const f = Math.round(s.at * 24),
      end = Math.round((story.scenes[i + 1]?.at ?? story.duration ?? 60) * 24);
    return {
      shot: s.shot,
      reason: 'cut, text and exit',
      frames: [f, Math.floor(((s.captionIn ?? f) + (s.captionOut ?? end)) / 2), end - 1],
    };
  });
  const selected = Array.from(new Set([...events, ...cuts].flatMap((r) => r.frames))).sort(
    (a, b) => a - b,
  );
  // Keep the expression tree shallow even for several hundred cue and cut frames.
  const selection = (batch) => {
    if (batch.length < 20) return batch.map((n) => 'eq(n,' + n + ')').join('+');
    const mid = Math.floor(batch.length / 2);
    return '(' + selection(batch.slice(0, mid)) + ')+(' + selection(batch.slice(mid)) + ')';
  };
  const filter =
    "scale=384:216,drawtext=text='F%{n}':x=5:y=4:fontsize=13:fontcolor=white:box=1:boxcolor=black@0.7,select='" +
    selection(selected) +
    "'";
  const bytes = 384 * 216 * 3;
  const raw = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      movie,
      '-an',
      '-vf',
      filter,
      '-fps_mode',
      'passthrough',
      '-pix_fmt',
      'rgb24',
      '-f',
      'rawvideo',
      'pipe:1',
    ],
    { maxBuffer: bytes * (selected.length + 1) },
  );
  if (raw.length !== selected.length * bytes) throw Error('Some review frames are missing.');
  const tiles = new Map(selected.map((f, i) => [f, raw.subarray(i * bytes, (i + 1) * bytes)]));
  const groups = [];
  for (const [name, rows] of [
    ['cuts', cuts],
    ['events', events],
    ['comparisons', matches],
  ]) {
    for (let i = 0; i < rows.length; i += 5) {
      const slice = rows.slice(i, i + 5),
        file = name + '-' + String(i / 5 + 1).padStart(2, '0') + '.jpg';
      const packet = Buffer.concat(slice.flatMap((row) => row.frames.map((n) => tiles.get(n))));
      execFileSync(
        'ffmpeg',
        [
          '-v',
          'error',
          '-y',
          '-f',
          'rawvideo',
          '-s',
          '384x216',
          '-pix_fmt',
          'rgb24',
          '-i',
          'pipe:0',
          '-vf',
          'tile=3x' + slice.length + ':padding=2:color=black',
          '-frames:v',
          '1',
          '-q:v',
          '2',
          join(dest, file),
        ],
        { input: packet, timeout: 30000, killSignal: 'SIGKILL' },
      );
      groups.push({ file, rows: slice });
    }
  }
  return groups;
}
export function report(movie, dest, story, checks) {
  const groups = sheets(movie, dest, story);
  const digest = createHash('sha256').update(readFileSync(movie)).digest('hex');
  const feedback = story.scenes.flatMap((s) => (s.warnings ?? []).map((t) => s.shot + ' · ' + t));
  const lines = [
    '# ' + story.title + ' · Review',
    '',
    '## A · Design and timing',
    '',
    'Review the opening, silhouettes, prop handoffs and caption clearance in the cut sheets.',
    ...feedback.map((t) => '- ' + t),
    '',
    '## B · Motion and sound',
    '',
    'Cut rows show entry, middle of caption and exit. Event rows show six frames before the cue, the cue and six frames after it, clamped at film edges. Watch the transitions at speed.',
    '',
    ...(groups.some(g => g.file.startsWith('comparisons-')) ? [
      'Compare each row from left to right. Check the same feature, the test and the outcome. Verify scale, cast, object placement and the visible change with sound muted.', ''
    ] : []),
    ...groups.flatMap((g) => [
      '### ' + g.file,
      '',
      '![' + g.file + '](' + g.file + ')',
      '',
      ...g.rows.map((r) => '- ' + r.shot + ' · ' + r.reason + ' · ' + r.frames.join(' / ')),
      '',
    ]),
    '## C · Final playback',
    '',
    'Decoded ' +
      checks.frames +
      ' frames at ' +
      checks.width +
      ' × ' +
      checks.height +
      '. Integrated loudness ' +
      checks.lufs +
      ' LUFS. True peak ' +
      checks.peak +
      ' dBTP.',
    ...checks.warnings.map((t) => '- ' + t),
    '',
    'Visual and listening review pending. Record observations, fixes and rechecks separately.',
    '',
    'Movie SHA-256 · ' + digest,
    '',
  ];
  writeFileSync(join(dest, 'review.md'), lines.join('\n'));
  writeFileSync(
    join(dest, 'review.json'),
    JSON.stringify(
      { digest, feedback, groups, checks,
        ...(process.env.QUALITY === 'preview' ? {} : {step8: {state:'pending',fps:24}}),
        visualReview: 'pending', listeningReview: 'pending' },
      null,
      2,
    ),
  );
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  report(
    process.argv[2],
    process.argv[3],
    JSON.parse(readFileSync('public/generated/story.json')),
    JSON.parse(readFileSync('out/verification.json')),
  );
}
