import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { begin, finish, clock } from './step8.mjs'
function setup(t, classic = false) {
  const dir = mkdtempSync(join(tmpdir(), 'gwyn-review-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'one.json'),
    out = join(dir, 'one.md'),
    pairs = []
  for (const id of classic ? ['classic'] : ['hd', 'phone']) {
    const path = join(dir, id + '.mp4'),
      r = path + '.json'
    const hash = createHash('sha256').update(id).digest('hex')
    writeFileSync(path, id)
    writeFileSync(
      r,
      JSON.stringify(
        classic
          ? {
              digest: hash,
              feedback: [],
              checks: { frames: 1440, width: 1920, height: 1080, warnings: ['audio'] },
            }
          : {
              sha256: hash,
              frames: 90,
              seconds: 3,
              approvedAudio: 'SHA256=' + '0'.repeat(64),
              flags: id === 'hd' ? [] : [[77, 'hold']],
            },
      ),
    )
    pairs.push(path, r)
  }
  const d = begin(file, 'Harbor', pairs)
  for (const k of ['strengths', 'feedback', 'efficiency', 'checks', 'limits', 'followUp'])
    d[k] = 'Example ' + k
  for (const k of ['tests', 'change', 'installation']) d.release[k] = 'Checked ' + k
  const dec = d.decisions.at(-1)[0]
  Object.assign(dec, { status: 'intentional', evidence: 'Replay confirms the pause.' })
  const complete = () => {
    writeFileSync(file, JSON.stringify(d))
    return finish(file, out)
  }
  return { d, dir, file, out, pairs, dec, complete }
}
test('No new rule keeps the version. Both hashes and the phone-only decision survive.', (t) => {
  const { complete, out, d } = setup(t)
  assert.deepEqual(complete(), [])
  const txt = readFileSync(out, 'utf8')
  assert.match(txt, /Frame 77/)
  for (const x of d.outputs) assert(txt.includes(x.digest))
  assert.throws(complete, /EEXIST/)
})
test('Classic final accepts the 24 fps review schema and preserves unresolved warnings', (t) => {
  const { d, dec, complete } = setup(t, true)
  assert.equal(d.outputs[0].fps, 24)
  dec.status = 'open'
  assert.equal(complete().length, 1)
})
test('A stale report or changed warning cannot be silently reused', (t) => {
  const { complete, pairs } = setup(t)
  writeFileSync(pairs[3], JSON.stringify({ ...JSON.parse(readFileSync(pairs[3])), flags: [] }))
  assert.throws(complete, /changed evidence/)
  writeFileSync(pairs[0], 'new encode')
  assert.throws(complete, /another movie/)
})
test('Feedback reopens the same episode without overwriting it or inheriting sign-off', (t) => {
  const { pairs, complete, file, dir } = setup(t)
  complete()
  const before = readFileSync(file)
  const next = begin(join(dir, 'two.json'), 'Harbor', pairs, file, 'Inspect final frame')
  assert.equal(next.revision, 2)
  assert.equal(next.decisions[1][0].status, 'pending')
  assert.deepEqual(readFileSync(file), before)
  assert.throws(() => begin(file, 'Harbor', pairs, file, 'Check'), /EEXIST/)
})
test('All warnings require an explicit decision with evidence', (t) => {
  const { dec, complete } = setup(t)
  dec.status = 'pending'
  assert.throws(complete, /Decide/)
  dec.status = 'intentional'
  dec.evidence = ''
  assert.throws(complete, /evidence/)
})
test('A speculative explanation cannot become a permanent fix', (t) => {
  const { d, complete } = setup(t)
  const item = { id: 'A', status: 'open', origin: 'reported', causeStatus: 'suspected' }
  for (const k of [
    'where',
    'observation',
    'cause',
    'missed',
    'correction',
    'verification',
    'prevention',
    'source',
  ])
    item[k] = 'Example ' + k
  d.issues = [item]
  d.lessons = [
    {
      issue: 'A',
      category: 'delivery',
      scope: 'reusable',
      lesson: 'Retry',
      action: 'Check',
      evidence: 'Report',
      test: 'Reproduce',
    },
  ]
  assert.throws(complete, /speculative/)
  d.lessons[0].scope = 'candidate'
  assert.equal(complete().length, 1)
})
test('No release without verified integration, rollback and package', (t) => {
  const { d, complete } = setup(t)
  d.release.to = '99.9'
  assert.throws(complete, /verified improvement/)
  d.lessons = [
    {
      scope: 'reusable',
      category: 'camera',
      lesson: 'Test edges',
      evidence: 'Confirmed',
      action: 'Check',
      test: 'Ray fixture',
      integrated: true,
    },
  ]
  assert.throws(complete, /package/)
  Object.assign(d.release, { package: 'Release', backup: 'Backup', changelog: 'Changes' })
  assert.deepEqual(complete(), [])
})
test('Reject incomplete pairs and mismatched decoded audio', (t) => {
  const { pairs, dir } = setup(t)
  const start = (p) => begin(join(dir, 'bad.json'), 'x', p)
  assert.throws(() => start(pairs.slice(0, 2)), /both portrait/)
  assert.throws(() => start([...pairs.slice(0, 2), ...pairs.slice(0, 2)]), /Duplicate/)
  writeFileSync(
    pairs[3],
    JSON.stringify({ ...JSON.parse(readFileSync(pairs[3])), approvedAudio: 'SHA256=' + 'f'.repeat(64) }),
  )
  assert.throws(() => start(pairs), /audio disagree/)
})
test('Reopened records must address prior unresolved alerts and keep the original intact', (t) => {
  const { pairs, complete, file, dir, dec, d } = setup(t)
  dec.status = 'open'
  complete()
  const path = join(dir, 'reopen.json'),
    output = join(dir, 'reopen.md')
  const next = begin(path, 'Harbor', pairs, file, 'Check frame again')
  assert.equal(next.rechecks.length, 1)
  const run = () => {
    writeFileSync(path, JSON.stringify(next))
    finish(path, output)
  }
  Object.assign(next, {
    strengths: d.strengths,
    limits: d.limits,
    checks: d.checks,
    efficiency: d.efficiency,
    followUp: d.followUp,
    release: d.release,
  })
  next.decisions[1][0] = { status: 'intentional', evidence: 'New review of intended pause' }
  assert.throws(run, /prior finding/)
  next.rechecks[0].result = 'Examined both sides of the cut'
  writeFileSync(file, JSON.stringify({ ...d, episode: 'Another title' }))
  assert.throws(run, /Prior revision changed/)
  writeFileSync(file, JSON.stringify(d))
  run()
  assert.match(readFileSync(output, 'utf8'), /Examined both sides/)
})

function history(t, classic = false) {
  const review = setup(t, classic)
  const { d, dir, file, pairs } = review
  const old = join(dir, 'coast.json')
  const prior = {
    ...d,
    episode: 'Coast | dusk',
    issues: [
      {
        id: 'B2',
        where: 'First cut',
        observation: 'Hidden',
        origin: 'reported',
        cause: 'Post',
        causeStatus: 'verified',
        missed: 'Sample gap',
        correction: 'Move post',
        verification: 'Frames checked',
        prevention: 'Check edges',
        source: 'Original render',
        status: 'verified',
      },
    ],
  }
  writeFileSync(old, JSON.stringify(prior))
  const generated = begin(join(dir, 'with-history.json'), d.episode, pairs, null, '', [old])
  d.baselines = generated.baselines
  d.comparisons = [
    {
      baseline: 1,
      area: 'Sightlines',
      before: 'After release',
      now: 'During preview',
      result: 'improved',
      reason: 'Earlier detection',
      from: 'B2',
      to: 'checks',
    },
  ]
  return { ...review, old, prior }
}
test('Earlier films have named rows, two evidence references, escaped text and preserved history', (t) => {
  const { d, complete, out, old } = history(t)
  const archived = readFileSync(old)
  d.comparisons[0].reason = 'Earlier\ndetection | preview'
  complete()
  const md = readFileSync(out, 'utf8')
  assert.match(md, /\| Area \| Earlier video \| Current video \| Assessment \| Evidence \|/)
  assert.match(
    md,
    /Coast &#124; dusk · review 1 — After release \| During preview \| Improved — Earlier detection &#124; preview \| B2 → checks \|/,
  )
  assert.deepEqual(readFileSync(old), archived)
})
test('A new or legacy review without earlier evidence reports a baseline', (t) => {
  for (const legacy of [false, true]) {
    const { d, complete, out } = setup(t, legacy)
    if (legacy) {
      delete d.comparisons
      delete d.baselines
    }
    complete()
    assert.match(readFileSync(out, 'utf8'), /Baseline only — no improvement claimed/)
  }
})
test('Classic reviews support multiple prior films, maintained results and regressions', (t) => {
  const { d, complete, out, dir, old, pairs, prior } = history(t, true)
  const second = join(dir, 'second.json')
  writeFileSync(second, JSON.stringify({ ...prior, episode: 'Light' }))
  d.baselines = begin(join(dir, 'other.json'), d.episode, pairs, null, '', [old, second]).baselines
  d.comparisons[0].result = 'maintained'
  assert.throws(complete, /each earlier video/)
  d.comparisons.push({ ...d.comparisons[0], baseline: 2, result: 'regressed', reason: 'Later detection' })
  complete()
  const result = readFileSync(out, 'utf8')
  assert.match(result, /Maintained/)
  assert.match(result, /Light · review 1 .*Regressed/)
})
test('Comparisons reject altered evidence, missing citations and unsupported outcomes', (t) => {
  const { d, complete, old } = history(t)
  const row = d.comparisons[0]
  for (const [key, value] of [
    ['reason', ''],
    ['from', 'R999'],
    ['to', 'Q'],
    ['result', 'great'],
    ['baseline', 2],
  ]) {
    const saved = row[key]
    row[key] = value
    assert.throws(complete, /comparison|named earlier/)
    row[key] = saved
  }
  writeFileSync(old, '{}')
  assert.throws(complete, /Earlier video review changed/)
})
test('No comparable verdict from an unresolved, speculative or intentional issue', (t) => {
  for (const [status, causeStatus] of [
    ['open', 'verified'],
    ['verified', 'suspected'],
    ['intentional', 'verified'],
  ]) {
    const { d, prior, complete, out } = history(t)
    d.issues = [{ ...prior.issues[0], id: 'H2', status, causeStatus }]
    Object.assign(d.comparisons[0], { to: 'H2' })
    assert.throws(complete, /Only verified/)
    d.comparisons[0].result = 'unverified'
    complete()
    assert.match(readFileSync(out, 'utf8'), /Unverified/)
  }
})
test('Reject a duplicate earlier video or the same episode presented as another film', (t) => {
  const { dir, pairs, old, d, file, complete } = history(t)
  complete()
  for (const refs of [[old, old], [file]]) {
    assert.throws(
      () => begin(join(dir, 'bad.json'), d.episode, pairs, null, '', refs),
      /distinct earlier video/,
    )
  }
})
test('Reopening starts fresh and keeps the previous film separate from the prior cut', (t) => {
  const { d, dir, pairs, old, complete, file } = history(t)
  complete()
  const next = join(dir, 'next.json'),
    out = next + '.md'
  const x = begin(next, d.episode, pairs, file, 'New feedback', [old])
  assert.deepEqual(x.comparisons, [])
  for (const k of ['strengths', 'efficiency', 'checks', 'limits', 'release', 'followUp', 'decisions'])
    x[k] = d[k]
  x.comparisons = [
    ...d.comparisons,
    {
      ...d.comparisons[0],
      baseline: 'revision',
      from: 'checks',
      result: 'not comparable',
      reason: 'Different test',
    },
  ]
  writeFileSync(next, JSON.stringify(x))
  finish(next, out)
  const text = readFileSync(out, 'utf8')
  assert.match(text, /Same film · Harbor · review 1 .*Not comparable/)
  assert.match(text, /Coast &#124; dusk/)
})

const reading = (value, method = 'elapsed') => ({ value, scope: 'Full film', source: 'Usage log', method })
const inventory = (...ids) => ({ ids, scope: 'Confirmed production defects', basis: 'Checked issue IDs' })
function measured(t, previous, current, classic = false) {
  const x = history(t, classic)
  x.prior.usage = previous
  writeFileSync(x.old, JSON.stringify(x.prior))
  x.d.baselines[0].hash = createHash('sha256').update(readFileSync(x.old)).digest('hex')
  x.d.usage = current
  return x
}
test('Clock records elapsed seconds, refuses time reversal and protects earlier evidence', (t) => {
  const { dir } = setup(t)
  const a = join(dir, 'start.json'),
    b = join(dir, 'elapsed.json')
  clock(a, null, new Date('2026-01-01T00:00:00Z'))
  assert.throws(() => clock(a), /EEXIST/)
  assert.throws(() => clock(a, b, new Date('2025-12-31T23:59:59Z')), /clock/)
  assert.equal(clock(a, b, new Date('2026-01-01T01:06:31Z')).value, 3991)
  assert.throws(() => clock(a, b, new Date('2026-01-02T00:00:00Z')), /EEXIST/)
})
test('Measured savings use earlier usage as denominator and report increases', (t) => {
  const { complete, out } = measured(
    t,
    { time: reading(7200), tokens: reading(1000, 'meter') },
    { time: reading(5400), tokens: reading(1250, 'meter') },
  )
  complete()
  const s = readFileSync(out, 'utf8')
  assert.match(s, /Time saved .*00:30:00 saved \(25.0%\)/)
  assert.match(s, /Tokens saved .*250 more used \(25.0%\)/)
})
test('Classic records handle more time, token reductions, zero baselines and no change', (t) => {
  for (const total of [0, 60]) {
    const { complete, out } = measured(
      t,
      { time: reading(0), tokens: reading(2000, 'counter') },
      { time: reading(total), tokens: reading(1000, 'counter') },
      true,
    )
    complete()
    const text = readFileSync(out, 'utf8')
    assert.match(text, total ? /00:01:00 more used/ : /No change/)
    assert.match(text, /1,000 saved \(50.0%\)/)
    assert.doesNotMatch(text, /Infinity|NaN/)
  }
})
test('First film and older records show unmeasured data separately from zero bugs', (t) => {
  const { complete, out, d } = setup(t)
  d.bugReview = inventory()
  complete()
  const s = readFileSync(out, 'utf8')
  assert.match(s, /Time saved .*Not measured .*Unavailable/)
  assert.match(s, /Tokens saved .*Not measured .*Unavailable/)
  assert.match(s, /Bugs encountered .*\| 0 \|/)
  assert.match(s, /Verified fixes .*\| 0 of 0 \|/)
  assert.doesNotMatch(s, /0%|NaN/)
})
test('Incompatible production scope or token accounting suppresses savings', (t) => {
  const { complete, out } = measured(
    t,
    { time: reading(900), tokens: reading(3000, 'other model') },
    { time: { ...reading(90), scope: 'Only revision' }, tokens: reading(230, 'meter') },
  )
  complete()
  const s = readFileSync(out, 'utf8')
  assert.equal(s.match(/Not comparable — scope or method differs/g).length, 2)
  assert.doesNotMatch(s, /saved \(/)
})
test('A clock from before world generation was numbered compares with a 3.2 clock', (t) => {
  const old = { ...reading(7200), scope: 'Production through Step 7' },
    cur = { ...reading(5400), scope: 'Production through Step 8' }
  const { complete, out } = measured(t, { time: old, tokens: null }, { time: cur, tokens: null })
  complete()
  assert.match(readFileSync(out, 'utf8'), /Time saved .*00:30:00 saved \(25.0%\)/)
})
test('Bad totals, missing measurement sources and duplicate manual savings are rejected', (t) => {
  const { complete, d } = setup(t)
  for (const value of [-1, 1.5, '1200', Number.MAX_SAFE_INTEGER + 1]) {
    d.usage.tokens = reading(value)
    assert.throws(complete, /integer/)
  }
  d.usage.tokens = { ...reading(1), source: '' }
  assert.throws(complete, /source/)
  d.usage.tokens = null
  d.comparisons = [{ area: 'Tokens saved' }]
  assert.throws(complete, /calculated/)
})
test('One confirmed open bug and one fixed count separately against a reviewed older record', (t) => {
  const { complete, d, out, prior } = history(t)
  const issue = prior.issues[0]
  d.issues = [
    { ...issue, id: 'X' },
    { ...issue, id: 'Y', status: 'open' },
  ]
  d.baselines[0].bugReview = inventory('B2')
  d.bugReview = inventory('X', 'Y')
  complete()
  const text = readFileSync(out, 'utf8')
  assert.match(text, /Bugs encountered .*1 · B2 .*2 · X, Y .*1 more/)
  assert.match(text, /Verified fixes .*1 of 1 · B2 .*1 of 2 · X .*1 confirmed bug open/)
})
test('Unknown, duplicate, suspected and intentional issues cannot inflate bug or fix totals', (t) => {
  const { complete, d, prior } = history(t)
  d.issues = [{ ...prior.issues[0], id: 'X' }]
  for (const ids of [['Z'], ['X', 'X']]) {
    d.bugReview = inventory(...ids)
    assert.throws(complete, /unique bug|confirmed bugs/)
  }
  d.bugReview = inventory('X')
  for (const bad of [{ causeStatus: 'unknown' }, { origin: 'suspected' }, { status: 'intentional' }]) {
    d.issues = [{ ...prior.issues[0], id: 'X', ...bad }]
    assert.throws(complete, /confirmed bugs/)
  }
})
test('A later cut starts with fresh counters and no inherited fix count', (t) => {
  const { complete, d, dir, pairs, file } = setup(t)
  d.usage.time = reading(65)
  d.bugReview = inventory()
  complete()
  const next = begin(join(dir, 'revised.json'), d.episode, pairs, file, 'Review the change')
  assert.deepEqual(next.usage, { time: null, tokens: null })
  assert.equal(next.bugReview, null)
})
