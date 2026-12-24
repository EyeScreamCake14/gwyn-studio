// The Ricks story type: the choice in Step 1, its board, and the two starters it can create.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { newBoard, renderBoard, runFacts, selectIdea } from './facts.mjs'

const skill = fileURLToPath(new URL('..', import.meta.url)),
  read = (f) => readFileSync(join(skill, f), 'utf8'),
  json = (...p) => JSON.parse(readFileSync(join(...p), 'utf8'))
function folder(t) {
  const dir = mkdtempSync(join(tmpdir(), 'clyde-ricks-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}
const init = (dir, ...args) =>
  execFileSync(process.execPath, [join(skill, 'scripts/three.mjs'), 'init', dir, ...args], { stdio: 'pipe' })

function board() {
  const b = newBoard(60, 'general', 'ricks')
  for (const row of b.ideas) {
    Object.assign(row, { title: 'Fable ' + 'abcdefghij'[row.id - 1], opening: 'A door hides', mystery: 'Who knocks?', reveal: 'The wind does', animation: 'The door opens', replay: 'The curtain moves', recommendation: 'The door reads muted' })
    row.beats.forEach((beat) => (beat.action = 'The door shakes'))
    row.sources = [{ publisher: 'Museum', url: 'https://museum.org/' + row.id, claim: 'Wind moves doors', role: 'mechanism' }]
  }
  b.top = [3, 1, 2]
  return b
}

test('Step 1 offers exactly three story types and waits, in the skill and in the launcher', () => {
  const step1 = read('SKILL.md').split('### Step 1 ·')[1].split('\n### ')[0]
  assert.deepEqual([...step1.matchAll(/^\d\. \*\*([^*]+)\*\*/gm)].map((m) => m[1]), ['Photorealistic', 'Ricks', 'Funny Clyde'])
  assert.match(step1, /offer exactly these three/)
  assert.match(step1, /wait for the (?:user's )?answer/i)
  assert.match(read('agents/openai.yaml'), /Photorealistic, Ricks or Funny Clyde/)
})

test('A Ricks board keeps the look from the first file to the finished selection', (t) => {
  const dir = folder(t), file = join(dir, 'pitches.json')
  runFacts(['init', file, '--ricks'], () => {})
  assert.deepEqual([json(file).look, json(file).focus, json(file).duration], ['ricks', 'general', 'per-story'])
  assert.throws(() => runFacts(['init', join(dir, 'x.json'), '--ricks', '--ricks'], () => {}), /Use facts.mjs/)
  assert.throws(() => renderBoard({ ...board(), look: 'other' }), /look/)
  assert.match(renderBoard(board()), /^# CLYDE · Ten Ricks stories\n/)
  assert.match(renderBoard(board()), /\*\*\[Fable c\][^\n]* — The door reads muted|Fable c[^\n]*— The door reads muted/)
  assert.throws(() => renderBoard({ ...board(), ideas: board().ideas.map((x) => ({ ...x, recommendation: '' })) }), /recommendation/)
  assert.match(renderBoard(board()), /\*Comic fable around a true idea\*/)
  assert.equal(selectIdea(board(), 3).look, 'ricks')
  assert.ok(!('look' in newBoard())) // photorealistic boards are unchanged
})

test('A selected Ricks story opens the Ricks starter by itself, with its sources and without a photoreal world', (t) => {
  const dir = folder(t), pick = join(dir, 'pick.json'), film = join(dir, 'film')
  writeFileSync(pick, JSON.stringify(selectIdea(board(), 3)))
  init(film, '--factual', pick)
  const plan = json(film, 'assets/timing.json'), own = json(skill, 'assets/ricks/assets/timing.json')
  assert.deepEqual(plan.world, { look: 'ricks' })
  assert.equal(plan.durationInFrames, 1800)
  for (const k of ['vignette', 'captionStyle']) assert.deepEqual(plan[k], own[k])
  assert.ok(!plan.proof && !plan.demo)
  assert.equal(json(film, 'direction.json').evidence[0].url, 'https://museum.org/3')
  assert.ok(existsSync(join(film, 'src/style/characterRig.js')))
})

test('Each story type starts from its own files', (t) => {
  const dir = folder(t), at = (p, f) => existsSync(join(dir, p, f))
  init(join(dir, 'photo'))
  init(join(dir, 'ricks'), '--ricks')
  init(join(dir, 'film'), '--ricks-film')
  assert.ok(!at('photo', 'src/style') && !at('ricks', 'src/act.js') && at('film', 'src/act.js'))
  for (const p of ['ricks', 'film']) {
    assert.ok(at(p, 'src/style/moves.js') && at(p, 'render.mjs') && at(p, 'package-lock.json'))
    assert.equal(json(dir, p, 'assets/timing.json').world.look, 'ricks')
  }
  assert.throws(() => init(join(dir, 'both'), '--ricks-film', '--factual'))
  assert.ok(!existsSync(join(dir, 'both')))
})

test('The renderer hands a Ricks shot its plan and lets its set draw itself', () => {
  assert.match(read('assets/three/src/film.js'), /look === 'ricks' \|\|[\s\S]*?\? shots\[id\]\(film\)\s*: shots\[id\]\(\)/)
  assert.match(read('assets/three/src/photoreal.js'), /if \(scene\.userData\.present\) return scene\.userData\.present\(renderer, scene, cam, f\)/)
})

test('No recording or video is bundled with Ricks', () => {
  for (const d of ['assets/ricks', 'assets/ricks-film'])
    for (const f of readdirSync(join(skill, d), { recursive: true })) assert.doesNotMatch(String(f), /\.(mp3|m4a|wav|mp4|mov|jpe?g|png)$/i)
})
