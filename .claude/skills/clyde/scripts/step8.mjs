#!/usr/bin/env node
// Local Step 9 evidence ledger (named step8.mjs for compatibility with earlier records). Only the two explicit output paths are written.
// No remote calls, file discovery, generated code execution or edits to the installed skill.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, openSync, readSync, closeSync } from 'node:fs'
import { resolve, dirname, relative, basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const load = (p) => JSON.parse(readFileSync(p, 'utf8'))
const skill = readFileSync(new URL('../SKILL.md', import.meta.url), 'utf8').match(
  /^# Clyde (\d+\.\d+(?:\.\d+)?)$/m,
)[1]
const present = (s, label) =>
  assert(
    typeof s === 'string' && s.trim() && !/^(pending|todo|tbd|unknown|n\/a|-)$/i.test(s.trim()),
    'Review ' + label,
  )
function sha(path) {
  const hash = createHash('sha256'),
    buf = Buffer.alloc(1 << 20),
    fd = openSync(path, 'r')
  try {
    let n
    while ((n = readSync(fd, buf, 0, buf.length, null))) hash.update(buf.subarray(0, n))
  } finally {
    closeSync(fd)
  }
  return hash.digest('hex')
}
export function evidence(movie, report, root) {
  const r = load(report),
    classic = !!r.checks && typeof r.digest === 'string'
  const digest = sha(movie),
    frames = classic ? r.checks.frames : r.frames
  assert.equal(digest, classic ? r.digest : r.sha256, 'Review belongs to another movie')
  assert(Number.isSafeInteger(frames) && frames > 0, 'Missing frame count')
  const fps = classic ? 24 : (r.step8?.fps ?? Math.round(frames / r.seconds))
  assert(fps > 0 && Number.isSafeInteger(fps), 'Invalid frame rate')
  if (!classic) {
    assert.equal(fps, 30, 'Expected portrait timing')
    assert(Math.abs(frames / fps - r.seconds) < 0.001, 'Frame clock mismatch')
    assert(/^SHA256=[a-f0-9]{64}$/.test(r.approvedAudio), 'Missing audio verification')
  } else {
    assert(
      r.checks.width === 1920 && r.checks.height === 1080,
      'Use the verified classic final, not the preview',
    )
  }
  const list = classic ? [...r.checks.warnings, ...r.feedback].map((t) => [null, t]) : r.flags
  assert(Array.isArray(list), 'Missing alerts')
  const flags = list.map(([f, t]) => {
    assert(classic ? f === null : Number.isSafeInteger(f) && f >= 0 && f < frames, 'Invalid alert frame')
    present(t, 'alert')
    return { frame: f, warning: t }
  })
  return {
    movie: relative(root, resolve(movie)),
    report: relative(root, resolve(report)),
    digest,
    reportDigest: sha(report),
    frames,
    fps,
    format: classic ? 'classic' : 'portrait',
    audio: classic ? null : r.approvedAudio,
    flags,
  }
}
function outputs(pairs, root) {
  assert(pairs.length >= 2 && pairs.length % 2 === 0, 'Supply MP4 and report pairs')
  const items = []
  for (let i = 0; i < pairs.length; i += 2) items.push(evidence(pairs[i], pairs[i + 1], root))
  const [a] = items
  assert(
    items.length === (a.format === 'classic' ? 1 : 2),
    'Supply both portrait exports or one classic final',
  )
  assert(new Set(items.map((x) => x.movie)).size === items.length, 'Duplicate export path')
  assert(new Set(items.map((x) => x.report)).size === items.length, 'Use separate verification reports')
  for (const x of items) {
    assert(
      x.frames === a.frames && x.fps === a.fps && x.format === a.format && x.audio === a.audio,
      'Export clocks, formats or decoded audio disagree',
    )
  }
  return items
}
export const categories = [
  'story',
  'voice',
  'references',
  'models',
  'animation',
  'camera',
  'continuity',
  'sound',
  'render',
  'delivery',
]
export function begin(target, episode, pairs, prior = null, feedback = '', baselines = []) {
  present(episode, 'episode')
  const root = dirname(resolve(target)),
    current = outputs(pairs, root)
  const data = {
    episode,
    revision: 1,
    previous: null,
    feedback,
    outputs: current,
    decisions: current.map((x) => x.flags.map(() => ({ status: 'pending', evidence: '' }))),
    strengths: '',
    efficiency: '',
    baselines: baselines.map((path) => ({ file: relative(root, resolve(path)), hash: sha(path) })),
    comparisons: [],
    usage: { time: null, tokens: null },
    bugReview: null,
    issues: [],
    lessons: [],
    checks: '',
    limits: '',
    followUp: '',
    release: { from: skill, to: skill, change: '', tests: '', installation: '', package: '' },
  }
  if (prior) {
    present(feedback, 'new feedback')
    const before = load(prior)
    assert(
      before.episode === episode && Number.isSafeInteger(before.revision) && before.revision >= 1,
      'Previous episode record required',
    )
    data.revision = before.revision + 1
    data.rechecks = priorActions(before).map((id) => ({ id, result: '' }))
    data.previous = { file: relative(root, resolve(prior)), hash: sha(prior) }
  }
  comparisonSources(data, root)
  writeFileSync(target, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' })
  return data
}
function priorActions(d) {
  const items = d.issues.map((i) => 'Issue ' + i.id)
  for (const [n, x] of d.outputs.entries())
    x.flags.forEach((alert, i) => {
      if (d.decisions[n][i]?.status === 'open')
        items.push(basename(x.movie) + ' · ' + i + ' · ' + alert.warning)
    })
  return items
}
function checkRecord(d) {
  const rel = d.release
  for (const key of ['episode', 'feedback', 'strengths', 'efficiency', 'checks', 'limits', 'followUp'])
    present(d[key], key)
  for (const key of ['from', 'to', 'change', 'tests', 'installation']) present(rel[key], key)
  assert(Array.isArray(d.issues) && Array.isArray(d.lessons), 'Expect issue and lesson arrays')
  assert(d.decisions.length === d.outputs.length, 'Review every export')
  const open = []
  for (const [i, x] of d.outputs.entries()) {
    assert(d.decisions[i].length === x.flags.length, 'Missing decision')
    d.decisions[i].forEach((a, j) => {
      assert(['intentional', 'open'].includes(a.status), 'Decide every alert on the current file')
      present(a.evidence, 'alert context and evidence')
      if (a.status === 'open') open.push(basename(x.movie) + ' · ' + x.flags[j].warning)
    })
  }
  const issues = new Map()
  for (const item of d.issues) {
    for (const k of [
      'id',
      'where',
      'observation',
      'cause',
      'missed',
      'correction',
      'verification',
      'prevention',
      'source',
    ])
      present(item[k], k)
    assert(!issues.has(item.id), 'Duplicate issue ID')
    assert(['reported', 'observed', 'suspected'].includes(item.origin), 'Identify the observation source')
    assert(['verified', 'suspected', 'unknown'].includes(item.causeStatus), 'Classify cause')
    assert(['verified', 'open', 'intentional'].includes(item.status), 'Record outcome')
    if (item.status === 'open') open.push(item.id + ' · ' + item.observation)
    issues.set(item.id, item)
  }
  for (const item of d.lessons) {
    if (item.integrated !== undefined)
      assert.equal(typeof item.integrated, 'boolean', 'Expected integration status')
    assert(categories.includes(item.category), 'Classify lesson')
    assert(['episode', 'candidate', 'reusable'].includes(item.scope), 'Classify scope')
    for (const k of ['lesson', 'evidence', 'action']) present(item[k], k)
    if (item.issue) {
      const issue = issues.get(item.issue)
      assert(issue, 'Unknown issue link')
      if (item.scope === 'reusable')
        assert(
          issue.status !== 'open' && issue.causeStatus === 'verified',
          'Unresolved or speculative cause cannot become a rule',
        )
    }
    if (item.scope === 'reusable') present(item.test, 'repeatable check')
  }
  if (rel.from !== rel.to) {
    assert(
      d.lessons.some((x) => x.scope === 'reusable' && x.integrated === true),
      'Version changes require a verified improvement',
    )
    assert(
      /^\d+\.\d+(\.\d+)?$/.test(rel.from) &&
        /^\d+\.\d+(\.\d+)?$/.test(rel.to) &&
        rel.from.localeCompare(rel.to, 'en', { numeric: true }) < 0,
      'Increment the skill version',
    )
    for (const k of ['package', 'backup', 'changelog']) present(rel[k], k)
  } else
    assert(!d.lessons.some((l) => l.integrated === true), 'Record any meaningful integration as a release')
  for (const l of d.lessons)
    if (l.integrated === true)
      assert(l.scope === 'reusable', 'Keep speculative and episode-only lessons local')
  if (open.length) assert(!/^none\b/i.test(d.followUp), 'Unresolved issues need follow-up')
  return open
}
// Episode history is separate from the same-film revision chain. Read only named reviews.
function comparisonSources(d, root) {
  assert(d.baselines === undefined || Array.isArray(d.baselines), 'Expected earlier video references')
  const sources = new Map()
  const episodes = new Set([d.episode])
  for (const [i, ref] of (d.baselines ?? []).entries()) {
    const path = resolve(root, ref.file)
    assert.equal(sha(path), ref.hash, 'Earlier video review changed. Recheck the comparison.')
    const old = load(path)
    assert(!episodes.has(old.episode), 'Choose one review per distinct earlier video')
    assert(
      Number.isSafeInteger(old.revision) && old.revision > 0 && old.outputs?.length,
      'Use a completed earlier review',
    )
    checkRecord(old)
    episodes.add(old.episode)
    sources.set(i + 1, old)
  }
  if (d.revision > 1) sources.set('revision', load(resolve(root, d.previous.file)))
  return sources
}

function cite(review, ref, verdict) {
  present(ref, 'comparison source')
  if (['strengths', 'efficiency', 'checks'].includes(ref)) {
    present(review[ref], 'cited review section')
    return
  }
  const issue = review.issues.find((item) => item.id === ref)
  assert(issue, 'Unknown comparison source ' + ref)
  if (!['unverified', 'not comparable'].includes(verdict))
    assert(
      issue.status === 'verified' && issue.causeStatus === 'verified',
      'Only verified findings can support a comparison verdict',
    )
}

// These are per-production observations. Revisions and earlier films are never summed.
function readings(record) {
  const usage = record.usage ?? {}
  assert(typeof usage === 'object' && !Array.isArray(usage), 'Check production measurements')
  for (const key of ['time', 'tokens']) {
    const entry = usage[key]
    if (entry == null) continue
    assert(
      Number.isSafeInteger(entry.value) && entry.value >= 0,
      'Expected measured nonnegative integer ' + key,
    )
    for (const field of ['scope', 'method', 'source']) present(entry[field], key + ' ' + field)
  }
  return usage
}
function bugCounts(record, classification = record.bugReview) {
  if (classification == null) return null
  const { ids, scope, basis } = classification
  present(scope, 'bug scope')
  present(basis, 'bug classification evidence')
  assert(Array.isArray(ids) && new Set(ids).size === ids.length, 'Use unique bug IDs')
  const bugs = ids.map((id) => {
    const bug = record.issues.find((x) => x.id === id)
    assert(
      bug && bug.causeStatus === 'verified' && bug.status !== 'intentional' && bug.origin !== 'suspected',
      'Use confirmed bugs only',
    )
    return bug
  })
  const fixes = bugs.filter((i) => i.status === 'verified')
  return { scope, basis, bugs, fixes }
}
const count = (n) => n.toLocaleString('en-US')
function duration(n) {
  return [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
    .map((x) => String(x).padStart(2, '0'))
    .join(':')
}
// CLYDE 3.2 inserted world generation as Step 4, so production now ends at Step 8.
// A clock recorded before 3.2 as 'Production through Step 7' covers the same work.
const sameScope = (scope) => (scope === 'Production through Step 7' ? 'Production through Step 8' : scope)
function changes(add, current, baseline, title, historical) {
  const then = baseline ? readings(baseline) : {}
  const now = readings(current)
  const earlier = (text) => (baseline ? title + ' — ' + text : 'No earlier review')
  for (const [key, area, fmt] of [
    ['time', 'Time saved', duration],
    ['tokens', 'Tokens saved', count],
  ]) {
    const a = then[key],
      b = now[key]
    const show = (v) => (v ? fmt(v.value) + ' · ' + v.scope : 'Not measured')
    let assessment = 'Unavailable — missing measurement'
    if (a && b) {
      if (a.method !== b.method || sameScope(a.scope) !== sameScope(b.scope))
        assessment = 'Not comparable — scope or method differs'
      else {
        const delta = a.value - b.value
        const rate = a.value ? ' (' + ((Math.abs(delta) * 100) / a.value).toFixed(1) + '%)' : ''
        assessment =
          delta === 0 ? 'No change' : fmt(Math.abs(delta)) + (delta > 0 ? ' saved' : ' more used') + rate
      }
    }
    const sources = [a, b].map((x) => (x ? x.source + ' · ' + x.method : 'No reading'))
    add(area, earlier(show(a)), show(b), assessment, sources.join(' → '))
  }
  if (historical != null) assert(baseline && baseline.bugReview == null, 'Preserve the previous bug review')
  const old = baseline ? bugCounts(baseline, historical ?? baseline.bugReview) : null
  const cur = bugCounts(current)
  for (const [key, area] of [
    ['bugs', 'Bugs encountered'],
    ['fixes', 'Verified fixes'],
  ]) {
    const show = (rec) => {
      if (!rec) return 'Not classified'
      const list = rec[key]
      const total = key === 'fixes' ? list.length + ' of ' + rec.bugs.length : String(list.length)
      return total + (list.length ? ' · ' + list.map((i) => i.id).join(', ') : '')
    }
    let assessment = 'Unavailable — incomplete classification'
    if (old && cur) {
      const change = cur[key].length - old[key].length
      assessment =
        old.scope !== cur.scope
          ? 'Not comparable — scope differs'
          : (!change ? 'Same count' : Math.abs(change) + (change > 0 ? ' more' : ' fewer')) +
            (key === 'fixes'
              ? ' · ' +
                (cur.bugs.length - cur.fixes.length) +
                (cur.bugs.length - cur.fixes.length === 1 ? ' confirmed bug open' : ' confirmed bugs open')
              : ' · ' + cur.scope)
    }
    add(
      area,
      earlier(show(old)),
      show(cur),
      assessment,
      key === 'bugs'
        ? [old?.basis, cur?.basis].filter(Boolean).join(' → ') || 'No bug inventory'
        : 'Issue IDs · correction and verification',
    )
  }
}

// Optional elapsed wall clock for the current production. Keep both files outside the skill.
export function clock(start, output, stamp = new Date()) {
  let data = { started: stamp.toISOString() }
  if (output) {
    const first = load(start)
    assert(stamp.getTime() >= Date.parse(first.started), 'Check the production clock')
    const seconds = Math.round((stamp.getTime() - Date.parse(first.started)) / 1000)
    assert(Number.isSafeInteger(seconds) && seconds >= 0, 'Check the production clock')
    data = {
      value: seconds,
      scope: 'Production through Step 8',
      method: 'Elapsed wall clock (HH:MM:SS)',
      source: first.started + ' to ' + stamp.toISOString(),
    }
  }
  writeFileSync(output || start, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' })
  return data
}

function comparisonTable(d, root) {
  const sources = comparisonSources(d, root)
  const rows = d.comparisons === undefined ? [] : d.comparisons
  assert(Array.isArray(rows), 'Expected comparison rows')
  const table = ['| Area | Earlier video | Current video | Assessment | Evidence |', '|---|---|---|---|---|']
  function add(...cells) {
    const safe = cells.map((v) =>
      v
        .trim()
        .replace(/\s+/g, ' ')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('|', '&#124;'),
    )
    table.push('| ' + safe.join(' | ') + ' |')
  }
  if (!sources.size) changes(add, d, null)
  for (const [key, old] of sources) {
    const same = key === 'revision'
    // Keep the inter-film table compact. Only compare cuts when there is a dedicated row or no other film.
    if (same && sources.size > 1 && !rows.some((row) => row.baseline === 'revision')) continue
    const label = (same ? 'Same film · ' : '') + old.episode + ' · review ' + old.revision
    changes(add, d, old, label, same ? d.previous.bugReview : d.baselines[key - 1].bugReview)
  }
  const used = new Set()
  for (const row of rows) {
    assert(
      !/^(time saved|tokens saved|bugs encountered|verified fixes)$/i.test(row.area?.trim()),
      'Use the calculated metric rows',
    )
    const old = sources.get(row.baseline)
    assert(old, 'Select a named earlier video or linked revision')
    const result = row.result
    assert(
      ['improved', 'maintained', 'regressed', 'not comparable', 'unverified'].includes(result),
      'Classify the comparison result',
    )
    for (const k of ['area', 'before', 'now', 'reason']) present(row[k], 'comparison ' + k)
    cite(old, row.from, result)
    cite(d, row.to, result)
    const identity =
      (row.baseline === 'revision' ? 'Same film · ' : '') + old.episode + ' · review ' + old.revision
    add(
      row.area,
      identity + ' — ' + row.before,
      row.now,
      result[0].toUpperCase() + result.slice(1) + ' — ' + row.reason,
      row.from + ' → ' + row.to,
    )
    used.add(row.baseline)
  }
  for (const [key, old] of sources) {
    if (used.has(key)) continue
    assert(key === 'revision', 'Include a comparison for each earlier video')
    add(
      'Same film',
      old.episode + ' · review ' + old.revision,
      'Review ' + d.revision,
      'Unverified — no comparable result recorded',
      'Linked revision',
    )
  }
  if (!sources.size)
    add(
      'Production history',
      'No earlier review supplied',
      d.episode + ' · review ' + d.revision,
      'Baseline only — no improvement claimed',
      'Current review',
    )
  else if (sources.size === 1 && sources.has('revision'))
    add(
      'Other videos',
      'No earlier film supplied',
      d.episode,
      'Unverified — only the same film is available',
      'Current review',
    )
  return table.join('\n')
}

export function finish(file, output) {
  const d = load(file),
    root = dirname(resolve(file))
  assert(Number.isSafeInteger(d.revision) && d.revision >= 1, 'Check revision')
  if (d.revision > 1) {
    assert(d.previous?.file, 'Supply prior revision')
    const prev = resolve(root, d.previous.file)
    assert(
      sha(prev) === d.previous.hash &&
        load(prev).revision === d.revision - 1 &&
        load(prev).episode === d.episode,
      'Prior revision changed',
    )
    assert.deepEqual(
      d.rechecks?.map((x) => x.id),
      priorActions(load(prev)),
      'Do not omit previous findings',
    )
    for (const x of d.rechecks) present(x.result, 'prior finding and current result')
  }
  const current = outputs(
    d.outputs.flatMap((x) => [resolve(root, x.movie), resolve(root, x.report)]),
    root,
  )
  assert.deepEqual(current, d.outputs, 'Reopen review for changed evidence')
  const open = checkRecord(d),
    r = d.release
  const lines = [
    '# ' + d.episode + ' · Step 9 · review ' + d.revision,
    ...(d.previous ? ['Follows ' + basename(d.previous.file) + ' · ' + d.previous.hash] : []),
    '## User feedback',
    d.feedback,
    ...(d.rechecks?.length ? ['## Rechecks', ...d.rechecks.map((x) => x.id + ' — ' + x.result)] : []),
    '## What worked',
    d.strengths,
    '## Efficiency',
    d.efficiency,
    '## Comparison with previous videos',
    comparisonTable(d, root),
    '## Findings and corrections',
  ]
  if (!d.issues.length) lines.push('No additional issue documented.')
  for (const i of d.issues)
    lines.push(
      '### ' + i.id + ' · ' + i.where + ' · ' + i.status,
      '**Observation (' + i.origin + ')** — ' + i.observation,
      '**Cause (' + i.causeStatus + ')** — ' + i.cause,
      '**Why it escaped** — ' + i.missed,
      '**Correction** — ' + i.correction,
      '**Verification** — ' + i.verification,
      '**Prevention** — ' + i.prevention,
      '**Source** — ' + i.source,
    )
  lines.push('## Lessons')
  for (const item of d.lessons)
    lines.push(
      '**' +
        item.category +
        ' · ' +
        item.scope +
        (item.integrated ? ' · integrated' : '') +
        '** — ' +
        [item.lesson, item.evidence, item.action, item.test].filter(Boolean).join(' '),
    )
  lines.push('## Export checks', d.checks)
  for (const [i, x] of current.entries()) {
    lines.push(
      '### ' + basename(x.movie) + ' · ' + x.frames + ' frames at ' + x.fps + ' fps',
      'SHA-256 `' + x.digest + '`',
    )
    if (!x.flags.length) lines.push('No automated alerts.')
    for (const [j, a] of x.flags.entries()) {
      const dec = d.decisions[i][j]
      lines.push(
        '- ' +
          (a.frame === null ? 'Review' : 'Frame ' + a.frame + ' (' + (a.frame / x.fps).toFixed(3) + ' s)') +
          ' · ' +
          a.warning +
          ' · ' +
          dec.status +
          ' — ' +
          dec.evidence,
      )
    }
  }
  lines.push(
    '## Limitations',
    d.limits,
    '## Open findings',
    ...(open.length ? open : ['None recorded.']),
    '## Next steps',
    d.followUp,
    '## CLYDE ' + r.from + ' → ' + r.to,
    r.change,
    r.tests,
    r.installation,
    ...[r.package, r.backup, r.changelog].filter(Boolean),
  )
  writeFileSync(output, lines.join('\n\n') + '\n', { flag: 'wx' })
  return open
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, a, b, ...args] = process.argv.slice(2)
  const baselines = []
  while (args.length >= 2 && args.at(-2) === '--compare') {
    baselines.unshift(args.pop())
    args.pop()
  }
  if (cmd === 'clock' && a && !args.length && !baselines.length) console.log(JSON.stringify(clock(a, b)))
  else if (cmd === 'begin') begin(a, b, args, null, '', baselines)
  else if (cmd === 'reopen') {
    const old = load(a),
      [feedback, ...pairs] = args
    begin(
      b,
      old.episode,
      pairs.length
        ? pairs
        : old.outputs.flatMap((x) => [x.movie, x.report].map((p) => resolve(dirname(a), p))),
      a,
      feedback,
      baselines,
    )
  } else if (cmd === 'finish' && !args.length && !baselines.length)
    console.log('Recorded review. Open findings:', finish(a, b).length)
  else throw Error('Use clock, begin, reopen or finish. See references/step8.md.')
}
