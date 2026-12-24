// The three story types of Step 1 share one board helper: Photorealistic (no type key), Ricks
// ("look":"ricks") and Funny Clyde ("format":"funny"). Ricks is already comic, so it never takes Funny Clyde.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkBoard, newBoard, renderBoard, runFacts, selectIdea } from './facts.mjs'

const story2 = JSON.parse(readFileSync(new URL('./funny-clyde.fixture.json', import.meta.url), 'utf8'))
function folder(t) {
  const dir = mkdtempSync(join(tmpdir(), 'clyde-types-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}
// A filled Ricks board, structure only.
function ricks() {
  const b = newBoard(60, 'general', 'ricks')
  for (const row of b.ideas) {
    Object.assign(row, {
      title: 'Fable ' + 'abcdefghij'[row.id - 1],
      opening: 'A door hides',
      mystery: 'Who knocks?',
      reveal: 'The wind does',
      animation: 'The door opens',
      replay: 'The curtain moves',
      recommendation: 'The door reads muted',
    })
    row.beats.forEach((beat) => (beat.action = 'The door shakes'))
    row.sources = [{ publisher: 'Museum', url: 'https://museum.org/' + row.id, claim: 'Wind moves doors', role: 'mechanism' }]
  }
  b.top = [3, 1, 2]
  return b
}
// A filled Japan board whose idea 2 is story 2 as a Funny Clyde pitch; the other nine are standard.
function funnyJapan() {
  const b = newBoard(undefined, 'japan')
  b.ideas[1] = structuredClone(story2)
  for (const row of b.ideas.filter((x) => x.id !== 2)) {
    Object.assign(row, structuredClone(story2), { id: row.id, format: undefined, funny: undefined })
    row.title = row.title + ' ' + row.id
    row.sources = story2.sources.map((s, k) => ({ ...s, url: s.url + (s.url.includes('?') ? '&' : '?') + 'v=' + row.id + k }))
  }
  b.top = [2, 1, 3]
  for (const row of b.ideas) if (b.top.includes(row.id)) row.recommendation = row.recommendation || 'Clear stakes'
  return b
}
const funnyRecord = (duration) => ({
  ...structuredClone(story2.funny),
  gags: story2.funny.gags.filter((g) => g.at < duration),
})

test('init writes each story type from its own flag, and --ricks stands alone', (t) => {
  const dir = folder(t)
  const messages = []
  const run = (...args) => runFacts(args, (...s) => messages.push(s.join(' ')))
  const cases = [
    [[], undefined, 'japan', 'standard'],
    [['--general'], undefined, 'general', 'standard'],
    [['--funny'], undefined, 'japan', 'funny'],
    [['--funny', '--general'], undefined, 'general', 'funny'],
    [['--ricks'], undefined, 'general', 'ricks'],
    [['75', '--ricks'], 75, 'general', 'ricks'],
  ]
  for (const [k, [args, seconds, focus, type]] of cases.entries()) {
    const path = join(dir, 'ok-' + k + '.json')
    run('init', path, ...args)
    const saved = JSON.parse(readFileSync(path, 'utf8'))
    assert.deepEqual(saved, newBoard(seconds, focus, type))
    assert.equal(saved.look, type === 'ricks' ? 'ricks' : undefined)
    assert.equal(saved.format, type === 'funny' ? 'funny' : undefined)
  }
  for (const args of [
    ['--ricks', '--funny'],
    ['--funny', '--ricks'],
    ['--ricks', '--general'],
    ['--general', '--ricks'],
    ['--ricks', '--ricks'],
    ['--ricks', '60'],
  ]) {
    const bad = join(dir, 'bad.json')
    assert.throws(() => run('init', bad, ...args), /Use facts\.mjs init FILE \[SECONDS\] \[--general\] \[--funny\] \| init FILE \[SECONDS\] --ricks/)
    assert.equal(existsSync(bad), false, args.join(' '))
  }
})

test('newBoard names the story type in its third argument and keeps older boards Photorealistic', () => {
  assert.deepEqual(newBoard(undefined, 'japan', 'standard'), newBoard())
  assert.equal('look' in newBoard(), false)
  assert.equal('format' in newBoard(), false)
  const r = newBoard(60, 'general', 'ricks')
  assert.equal(r.look, 'ricks')
  assert.equal('format' in r, false)
  assert.ok(r.ideas.every((row) => !('funny' in row) && row.recommendation === ''))
  const f = newBoard(undefined, 'japan', 'funny')
  assert.equal(f.format, 'funny')
  assert.equal('look' in f, false)
  for (const bad of [null, '', 'Ricks', 'photoreal', 'comic', 1, true, {}])
    assert.throws(() => newBoard(undefined, 'japan', bad), /Board format must be standard or funny, or the story type ricks/)
})

test('A Ricks board refuses Funny Clyde on the board or on any pitch', () => {
  assert.doesNotThrow(() => checkBoard(ricks()))
  const onBoard = { ...ricks(), format: 'funny' }
  onBoard.ideas.forEach((row) => (row.funny = funnyRecord(60)))
  assert.throws(() => checkBoard(onBoard), /is on a Ricks board, which is already comic/)
  const everyPitchStandard = { ...ricks(), format: 'funny' }
  everyPitchStandard.ideas.forEach((row) => (row.format = 'standard'))
  assert.throws(() => checkBoard(everyPitchStandard), /is on a Ricks board, which is already comic/)
  assert.throws(() => renderBoard(everyPitchStandard), /Ricks board/)
  const onPitch = ricks()
  Object.assign(onPitch.ideas[4], { format: 'funny', funny: funnyRecord(60) })
  assert.throws(() => checkBoard(onPitch), /Idea 5 is on a Ricks board/)
  assert.throws(() => renderBoard(onPitch), /Ricks board/)
  assert.throws(() => selectIdea(onPitch, 3), /Ricks board/)
  // An explicit standard pitch, or a stray record without the format, stays allowed.
  const plain = ricks()
  Object.assign(plain.ideas[4], { format: 'standard', funny: funnyRecord(60) })
  assert.doesNotThrow(() => checkBoard(plain))
})

test('Each selection carries only its own type and opens the matching starter', (t) => {
  const pick = selectIdea(ricks(), 3)
  assert.equal(pick.look, 'ricks')
  assert.equal('format' in pick, false)
  assert.equal('funny' in pick, false)
  assert.match(pick.performance.narrator, /storyteller/)
  // Story 2 as a Funny Clyde pitch on a Japan board, selected without the Ricks look.
  const b = funnyJapan()
  const dir = folder(t)
  writeFileSync(join(dir, 'b.json'), JSON.stringify(b))
  const funny = selectIdea(JSON.parse(readFileSync(join(dir, 'b.json'), 'utf8')), 2)
  assert.equal(funny.format, 'funny')
  assert.equal('look' in funny, false)
  assert.equal(funny.performance.narrator, 'Joel')
  assert.match(renderBoard(b), /^# CLYDE · Ten facts about Japan\n/)
  assert.match(renderBoard(b), /· Funny Clyde\*/)
})

test('A Funny Clyde selection opens only a Photorealistic project, never a Ricks starter', (t) => {
  const dir = folder(t), pick = join(dir, 'funny.json')
  writeFileSync(pick, JSON.stringify(selectIdea(funnyJapan(), 2)))
  const three = fileURLToPath(new URL('./three.mjs', import.meta.url))
  const init = (...args) => execFileSync(process.execPath, [three, 'init', ...args], { stdio: 'pipe' })
  for (const type of ['--ricks', '--ricks-film']) {
    const film = join(dir, 'no' + type)
    assert.throws(() => init(film, type, '--factual', pick))
    assert.equal(existsSync(film), false, type)
  }
  assert.throws(
    () => init(join(dir, 'x'), '--ricks', '--factual', pick),
    (e) => /A Funny Clyde selection opens a Photorealistic project\. Leave out --ricks/.test(String(e.stderr)),
  )
  init(join(dir, 'ok'), '--factual', pick)
  const direction = JSON.parse(readFileSync(join(dir, 'ok', 'direction.json'), 'utf8'))
  const plan = JSON.parse(readFileSync(join(dir, 'ok', 'assets', 'timing.json'), 'utf8'))
  assert.equal(direction.format, 'funny')
  assert.equal(plan.world.look, 'photoreal')
  assert.ok(!existsSync(join(dir, 'ok', 'src', 'style', 'bridge.js')))
})
