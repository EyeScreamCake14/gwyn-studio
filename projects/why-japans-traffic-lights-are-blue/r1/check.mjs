import { readFileSync, writeFileSync } from 'node:fs'
import { shots } from './src/shots.js'
import { validate } from './src/rules.js'
const plan = JSON.parse(readFileSync('assets/timing.json', 'utf8'))
validate(plan, Object.keys(shots))
const time = (f) => new Date(Math.round((f * 1000) / plan.fps)).toISOString().slice(11, 23).replace('.', ',')
writeFileSync(
  'captions.srt',
  plan.phrases
    .map((p, i) => [i + 1, time(p.start) + ' --> ' + time(p.end), p.text, ''].join('\n'))
    .join('\n'),
)
writeFileSync(
  'plan.md',
  [
    '# ' + plan.title,
    plan.throughline,
    plan.continuity,
    ...plan.scenes.map(
      (s) =>
        '## ' + time(s.cut) + ' · ' + s.shot + '\n\n' + [s.action, s.camera, s.sound, s.verify].join(' '),
    ),
    ...(plan.review ?? []).map(
      (r) =>
        '### Review · ' +
        time(r.start) +
        ' – ' +
        time(r.end) +
        ' (exclusive)\n\n' +
        [
          r.reason ? r.reason.trim().replace(/([^.!?])$/, '$1.') : 'Inspect this interval.',
          r.sightlines?.length ? 'Check visibility of ' + r.sightlines.join(', ') + '.' : '',
          r.continuous ? 'Keep this action continuous.' : '',
          r.still ? 'Check for movement in ' + JSON.stringify(r.still.box) + '.' : '',
        ]
          .filter(Boolean)
          .join(' '),
    ),
  ].join('\n\n') + '\n',
)
console.log(
  'Checked',
  plan.scenes.length,
  'shots,',
  plan.durationInFrames,
  'frames,',
  plan.phrases.length,
  'phrases',
)
