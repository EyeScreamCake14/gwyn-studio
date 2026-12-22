import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { s } from './src/world.js'
import { shots } from './src/shots.js'
import {
  DISSOLVE_FRAMES,
  ONSET_LEAD,
  dissolveAlpha,
  dissolveLength,
  editWarnings,
  validate,
} from './src/rules.js'

const here = fileURLToPath(new URL('.', import.meta.url))
const sha = (x) => createHash('sha256').update(JSON.stringify(x)).digest('hex')
// The held frame's opacity for each blended frame, as film.js gates and ramps it.
const ramp = (sc) => {
  const out = []
  for (let d = 0; d < 40 && d < dissolveLength(sc); d++) out.push(dissolveAlpha(d, dissolveLength(sc)))
  return out
}
const scene = (shot, cut, more = {}) => ({
  shot,
  cut,
  transitionIn: 'cut',
  action: 'x',
  camera: 'x',
  sound: 'x',
  verify: 'x',
  ...more,
})
// Two shots, the second dissolving in at frame 45.
const plan = (second = {}, more = {}) => ({
  title: 'Dissolve',
  fps: 30,
  durationInFrames: 90,
  scenes: [scene('a', 0), scene('b', 45, { transitionIn: 'dissolve', ...second })],
  phrases: [],
  ...more,
})
const keys = ['a', 'b', 'c']

test('A dissolve without transitionFrames keeps the 6-frame ramp exactly', () => {
  assert.equal(DISSOLVE_FRAMES, 6)
  assert.equal(dissolveLength({ transitionIn: 'dissolve' }), 6)
  assert.equal(dissolveLength({ transitionIn: 'cut' }), 0)
  assert.equal(dissolveLength({ transitionIn: 'cut', transitionFrames: 8 }), 0)
  const base = [0, 1, 2, 3, 4, 5].map((d) => 1 - s(0, 6, d + 0.85))
  for (const sc of [{ transitionIn: 'dissolve' }, { transitionIn: 'dissolve', transitionFrames: 6 }]) {
    const a = ramp(sc)
    assert.equal(a.length, 6)
    a.forEach((v, d) => assert.ok(Object.is(v, base[d]), 'frame ' + d))
    // The 3.3 alpha sequence, recorded from its film.js formula.
    assert.equal(sha(a), 'c883f7869000b22d42b3e55b9445595dde620918203161657842d41f478a29b1')
  }
  // Fractional inputs too, so the 6-frame formula is the same function, not only the same samples.
  for (let x = -1; x <= 7; x += 0.125) {
    if (x >= 0 && x < 6) assert.ok(Object.is(dissolveAlpha(x), 1 - s(0, 6, x + 0.85)))
    else assert.equal(dissolveAlpha(x), 0)
  }
  assert.deepEqual(ramp({ transitionIn: 'cut' }), [])
})

test('transitionFrames 8 blends over 8 frames and then shows the new shot alone', () => {
  const a = ramp({ transitionIn: 'dissolve', transitionFrames: 8 })
  assert.equal(a.length, 8)
  assert.ok(a.every((v) => v > 0 && v < 1))
  a.slice(1).forEach((v, d) => assert.ok(v < a[d], 'falls at frame ' + (d + 1)))
  assert.equal(dissolveAlpha(8, 8), 0)
  // Every valid length blends on each of its frames, falls steadily and crosses half near its centre.
  for (let n = 2; n <= 15; n++) {
    const r = ramp({ transitionIn: 'dissolve', transitionFrames: n })
    assert.equal(r.length, n)
    assert.ok(
      r.every((v, d) => v > 0 && v < 1 && (!d || v < r[d - 1])),
      'ramp ' + n,
    )
    assert.ok(r[0] > 0.6 && r.at(-1) < 0.02, 'ends ' + n)
    assert.ok(Math.abs(r.findIndex((v) => v < 0.5) - (n - 1) / 2) <= 1, 'centre ' + n)
  }
})

test('film.js reads the per-cut length for the blend test and the ramp', () => {
  const src = readFileSync(join(here, 'src/film.js'), 'utf8')
  assert.match(src, /delta < fade/)
  assert.match(src, /dissolveAlpha\(f - fadeFrame, fade\)/)
  assert.doesNotMatch(src, /< 6\b|s\(0, 6/)
})

test('transitionFrames must be a whole number from 2 to 15 on a dissolve', () => {
  validate(plan(), keys)
  for (const n of [2, 6, 8, 15]) validate(plan({ transitionFrames: n }), keys)
  for (const n of [1, 0, -6, 16, 6.5, '8', null, NaN, Infinity, true])
    assert.throws(() => validate(plan({ transitionFrames: n }), keys), /transitionFrames/)
  assert.throws(() => validate(plan({ transitionIn: 'cut', transitionFrames: 8 }), keys), /transitionFrames/)
})

test('A dissolving shot must outlast its dissolve by one frame', () => {
  const shortShot = (len, more) => ({
    ...plan(more),
    scenes: [...plan(more).scenes, scene('c', 45 + len)],
  })
  // The 3.3 rule: a default dissolve needs 7 frames.
  validate(shortShot(7), keys)
  assert.throws(() => validate(shortShot(6), keys), /Invalid transition/)
  validate(shortShot(9, { transitionFrames: 8 }), keys)
  assert.throws(() => validate(shortShot(8, { transitionFrames: 8 }), keys), /Invalid transition/)
  validate(shortShot(3, { transitionFrames: 2 }), keys)
  assert.throws(() => validate(shortShot(2, { transitionFrames: 2 }), keys), /Invalid transition/)
})

test('The edit-onset check is off by default and never fails a plan', () => {
  const late = { phrases: [{ start: 25, end: 40, text: 'Too early' }] }
  assert.deepEqual(editWarnings(plan({}, late)), [])
  assert.deepEqual(editWarnings(plan({}, { ...late, editOnsets: false })), [])
  validate(plan({}, { ...late, editOnsets: true }), keys)
  assert.ok(editWarnings(plan({}, { ...late, editOnsets: true })).length)
  for (const v of ['yes', 1, null])
    assert.throws(() => validate(plan({}, { editOnsets: v }), keys), /editOnsets/)
})

test('An edit 20 f off a phrase onset is flagged and one 5 f after an onset passes', () => {
  const at = (cut, onset, sc = {}, more = {}) =>
    editWarnings({
      ...plan(sc, more),
      scenes: [scene('a', 0), scene('b', cut, sc)],
      phrases: [{ start: onset, end: 90, text: 'Now' }],
      editOnsets: true,
    })
  assert.deepEqual(ONSET_LEAD, [4, 6])
  // Hard cuts: the centre is the cut frame.
  assert.deepEqual(at(50, 45), [])
  const off = at(65, 45)
  assert.equal(off.length, 1)
  assert.equal(off[0].lead, 20)
  assert.equal(off[0].onset, 45)
  assert.equal(off[0].kind, 'cut')
  assert.match(off[0].reason, /20 f after the phrase onset at 45/)
  assert.equal(at(48, 45).length, 1)
  assert.equal(at(52, 45).length, 1)
  // A dissolve is centred on its blended frames: a 6-frame dissolve cut at 48 is centred at 50.5.
  const dissolve = { transitionIn: 'dissolve' }
  assert.deepEqual(at(48, 45, dissolve), [])
  assert.equal(at(48, 28, dissolve)[0].lead, 22.5)
  // An 8-frame dissolve cut at 47 is centred at 50.5, 5.5 f after the onset.
  assert.deepEqual(at(47, 45, { ...dissolve, transitionFrames: 8 }), [])
  assert.equal(at(50, 45, { ...dissolve, transitionFrames: 8 }).length, 1)
  // An edit before any onset is reported without a lead.
  const early = at(5, 30)
  assert.equal(early.length, 1)
  assert.equal(early[0].lead, null)
})

test('Internal cuts are checked and a plan with no phrases gets one warning', () => {
  const base = {
    ...plan({ transitionIn: 'cut' }),
    phrases: [
      { start: 10, end: 40, text: 'One' },
      { start: 40, end: 90, text: 'Two' },
    ],
    editOnsets: true,
  }
  assert.deepEqual(editWarnings({ ...base, internalCuts: [15] }), [])
  const w = editWarnings({ ...base, internalCuts: [30] })
  assert.deepEqual(
    w.map((e) => [e.kind, e.shot, e.centre, e.lead]),
    [['internal cut', 'a', 30, 20]],
  )
  const silent = editWarnings({ ...base, phrases: [] })
  assert.equal(silent.length, 1)
  assert.match(silent[0].reason, /no phrases/)
  assert.deepEqual(editWarnings({ ...base, scenes: [scene('a', 0)] }), [])
})

// check.mjs runs on a plan built here, never on the project's own assets/timing.json, so the result is the same
// in factual, toon and opted-in projects. Only the shot names come from the project: check.mjs validates them
// against its src/shots.js.
const names = Object.keys(shots)
test(
  'check.mjs prints edit warnings only when asked and still passes',
  { skip: names.length < 2 && 'needs two shots in src/shots.js' },
  () => {
    const run = (more) => {
      const dir = mkdtempSync(join(tmpdir(), 'clyde-dissolve-'))
      try {
        mkdirSync(join(dir, 'assets'))
        // One edit: an 8-frame dissolve cut at 46, centred at 49.5, 29.5 f after the only onset.
        const fixture = {
          title: 'Dissolve',
          fps: 30,
          durationInFrames: 90,
          scenes: [
            scene(names[0], 0),
            scene(names[1], 46, { transitionIn: 'dissolve', transitionFrames: 8 }),
          ],
          phrases: [{ start: 20, end: 32, text: 'Early' }],
          ...more,
        }
        writeFileSync(join(dir, 'assets/timing.json'), JSON.stringify(fixture))
        const r = spawnSync(process.execPath, [join(here, 'check.mjs')], { cwd: dir, encoding: 'utf8' })
        return { ...r, md: r.status === 0 ? readFileSync(join(dir, 'plan.md'), 'utf8') : '' }
      } finally {
        rmSync(dir, { recursive: true, force: true })
      }
    }
    for (const quiet of [run({}), run({ editOnsets: false })]) {
      assert.equal(quiet.status, 0, quiet.stderr)
      assert.doesNotMatch(quiet.stderr, /Edit timing/)
      assert.doesNotMatch(quiet.md, /Edit timing/)
    }
    const loud = run({ editOnsets: true })
    assert.equal(loud.status, 0, loud.stderr)
    assert.match(
      loud.stderr,
      /Edit timing · .*dissolve centred at frame 49\.5 is 29\.5 f after the phrase onset at 20/,
    )
    assert.match(loud.md, /## Edit timing\n\n- /)
    // Centred 5.5 f after an onset: no warning, and plan.md says every edit is on time.
    const good = run({ editOnsets: true, phrases: [{ start: 44, end: 60, text: 'On time' }] })
    assert.equal(good.status, 0, good.stderr)
    assert.doesNotMatch(good.stderr, /Edit timing/)
    assert.match(good.md, /## Edit timing\n\nEvery edit is centred 4–6 f after a phrase onset\./)
  },
)
