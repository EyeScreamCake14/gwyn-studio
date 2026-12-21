import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { shots } from './src/shots.js'
import { validate, editWarnings, ONSET_LEAD } from './src/rules.js'
import { worldSummary } from './src/worldplan.js'
const plan = JSON.parse(readFileSync('assets/timing.json', 'utf8'))
import { mixConfig } from './mix.mjs'
validate(plan, Object.keys(shots))
if (
  plan.mix?.bed?.style === 'noise' ||
  plan.mix?.cues?.some((c) => ['steam', 'screech', 'whistle'].includes(c.synth))
)
  mixConfig(plan)
// Opt-in edit timing ("editOnsets": true): warnings only, never a failure.
const edits = editWarnings(plan)
for (const e of edits) console.warn('Edit timing · ' + e.reason)
// Step 4: every declared world file must be present and unchanged since it was recorded.
for (const a of plan.world?.assets ?? [])
  for (const f of a.files) {
    if (!existsSync(f.path)) throw Error('world: missing ' + f.path)
    if (createHash('md5').update(readFileSync(f.path)).digest('hex') !== f.md5)
      throw Error('world: ' + f.path + ' differs from its recorded md5')
  }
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
    ...worldSummary(plan.world),
    ...(plan.proof
      ? [
          '## Factual review',
          plan.proof.kind + ' · ' + plan.proof.question,
          'Take · ' + plan.proof.take,
          'Hold constant · ' + plan.proof.heldConstant,
          'Change · ' + plan.proof.change,
          'Result · ' + plan.proof.result,
          'Return to · ' + plan.proof.callback,
          'Limits · ' + plan.proof.limits,
          ['before', 'test', 'after', 'reaction'].map((k) => k + ' · ' + time(plan.proof[k])).join(' → '),
          ...plan.proof.sources.map(
            (a) => '- [' + a.publisher + '](<' + a.url + '>) · ' + a.role + ' · ' + a.claim,
          ),
        ]
      : []),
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
          r.gesture
            ? 'Hand ' +
              r.gesture.id +
              ' · ' +
              r.gesture.kind +
              ' ' +
              (r.gesture.target || '') +
              (r.gesture.active
                ? ' · active from ' + time(r.gesture.active[0]) + ' to ' + time(r.gesture.active[1])
                : '') +
              '. Check approach, hold, release and matching appearance.'
            : '',
          r.reason ? r.reason.trim().replace(/([^.!?])$/, '$1.') : 'Inspect this interval.',
          r.sightlines?.length ? 'Check visibility of ' + r.sightlines.join(', ') + '.' : '',
          r.continuous ? 'Keep this action continuous.' : '',
          r.still ? 'Check for movement in ' + JSON.stringify(r.still.box) + '.' : '',
        ]
          .filter(Boolean)
          .join(' '),
    ),
    ...(plan.editOnsets
      ? [
          '## Edit timing',
          edits.length
            ? edits.map((e) => '- ' + e.reason).join('\n')
            : 'Every edit is centred ' + ONSET_LEAD.join('–') + ' f after a phrase onset.',
        ]
      : []),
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
