import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { checkBoard, newBoard, renderBoard, runFacts, selectIdea } from './facts.mjs'
import { validate } from '../assets/three/src/rules.js'

// Structure-only fixtures. No network access, history or scientific claims in these examples.
function sample(duration) {
  const board = newBoard(duration, 'general')
  board.top = [8, 2, 7]
  for (const row of board.ideas) {
    Object.assign(row, {
      title: 'The moving clue ' + row.id,
      opening: 'A chipped disk rolls across an empty table.',
      mystery: 'What moved it?',
      reveal: 'The disk rolled downhill.',
      animation: 'Hold on the edge while the plane tilts.',
      replay: 'Look for the shadow under the table.',
    })
    row.beats.forEach((beat, j) => {
      beat.action = ['A disk rolls.', 'A tilt appears.', 'Check the horizon.'][j]
    })
    row.sources = [
      { role: 'mechanism', publisher: 'Test lab', url: 'https://www.nasa.gov/', claim: 'Test mechanism' },
    ]
  }
  board.ideas[7].kind = 'event'
  board.ideas[7].sources.push({
    role: 'event',
    publisher: 'Test archive',
    url: 'https://www.nps.gov/',
    claim: 'Test record',
  })
  return board
}

test('Generate a blank 65 s board and support explicit runtimes in all three beats', () => {
  assert.equal(newBoard().duration, 65)
  assert.throws(() => checkBoard(newBoard()), /Idea 1 title/)
  for (const n of [3, 5, 25, 60, 65, 70, 150]) {
    const board = checkBoard(sample(n))
    assert.equal(board.ideas.length, 10)
    for (const item of board.ideas) assert.equal(item.beats[2].end, n)
  }
  assert.equal(new Set(newBoard().ideas.map((row) => row.beats[0].end)).size, 4)
  for (const n of [2, -1, '60', 65.5, Infinity, 1e21]) assert.throws(() => newBoard(n), /duration/)
})

test('Reject duplicate, missing or malformed pitches, incomplete text and rankings', () => {
  for (const [mutate, expected] of [
    [(b) => b.ideas.pop(), /10 ideas/],
    [(b) => (b.ideas[1].id = 1), /unique integer/],
    [(b) => (b.ideas[2].id = 11), /unique integer/],
    [(b) => (b.ideas[2].title = 'THE MOVING CLUE 1!'), /distinct title/],
    [(b) => (b.ideas[2].kind = 'fiction'), /kind/],
    [(b) => (b.ideas[2].replay = ''), /Idea 3 replay/],
    [(b) => (b.ideas[2].mystery = '  TBD '), /Idea 3 mystery/],
    [(b) => (b.ideas[2].opening = 'TODO add opener'), /Idea 3 opening/],
    [(b) => (b.ideas[2].animation = '<replace>'), /Idea 3 animation/],
    [(b) => (b.ideas[2].reveal = 2), /Idea 3 reveal/],
    [(b) => (b.top = [1, '2', 3]), /Rank/],
    [(b) => (b.top = [1, 3, 11]), /Rank/],
    [(b) => (b.top = [1, 1, 2]), /Rank/],
    [(b) => (b.top = [1, 2]), /Rank/],
    [(b) => (b.top = [1, 2, 3, 4]), /Rank/],
  ]) {
    const board = sample()
    mutate(board)
    assert.throws(() => checkBoard(board), expected)
  }
})

test('Catch gaps, overlaps, fractional seconds, zero-length beats and a mismatched total', () => {
  for (const edit of [
    (a) => a.pop(),
    (a) => a[0].start++,
    (a) => a[1].end--,
    (a) => a[1].end++,
    (a) => a[2].end--,
    (a) => a[2].end++,
    (a) => (a[0].end = 0),
    (a) => (a[0].end = a[1].start = 1.5),
    (a) => (a[1].action = '...'),
  ]) {
    const board = sample()
    edit(board.ideas[9].beats)
    assert.throws(() => checkBoard(board), /Idea 10/)
  }
})

test('Require distinct incident and mechanism pages and reject placeholder or unsafe source links', () => {
  for (const [edit, pattern] of [
    [(s) => s.shift(), /needs a mechanism/],
    [(s) => s.pop(), /separate event/],
    [(s) => (s[0].claim = ''), /claim/],
    [(s) => (s[0].publisher = null), /publisher/],
    [(s) => (s[0].role = 'data'), /role/],
    [(s) => (s[0].url = 'javascript:alert(1)'), /URL/],
    [(s) => (s[0].url = 'https://example.com/definitely-real'), /URL/],
    [(s) => (s[0].url = 'https://pass@www.test.gov/path'), /URL/],
    [(s) => (s[0].url = 'http://nps.gov/?utm_source=search#more'), /reuses a page/],
  ]) {
    const board = sample()
    edit(board.ideas[7].sources)
    assert.throws(() => checkBoard(board), pattern)
  }
  const mislabeled = sample()
  mislabeled.ideas[7].kind = 'explanation'
  assert.throws(() => checkBoard(mislabeled), /cites an event/)
})

test('Rank without renumbering. Give each row its evidence, three durations and a selection prompt', () => {
  const board = sample()
  board.ideas.reverse()
  board.ideas[0].title = 'A <tiny> & [bright] clue'
  const md = renderBoard(board)
  assert.match(md, /1\. \[#8 · The moving clue 8\]\(#story-8\)/)
  assert.ok(md.indexOf('## 1. ') < md.indexOf('## 10. '))
  assert.match(md, /\*\*Hook · 0:00–0:04 \(4 s\)\*\*/)
  assert.match(md, /&lt;tiny&gt; &amp; /)
  assert.equal((md.match(/\(\d+ s\)\*\*/g) || []).length, 30)
  assert.equal((md.match(/^### Evidence$/gm) || []).length, 10)
  assert.match(md, /Test archive\]\(<https:\/\/www.nps.gov\/>\) · event · Test record/)
  assert.match(md, /Choose a story by number or title/)
})

test('Selection remains a draft with source trace, voice direction and 30 fps starter-compatible timing', () => {
  const board = sample()
  board.ideas.reverse()
  const original = structuredClone(board)
  const plan = selectIdea(board, 8)
  assert.equal(plan.performance.narrator, 'Joel')
  assert.ok(plan.performance.beats.every((b) => b.line === ''))
  assert.deepEqual(
    plan.evidence.map((e) => e.role),
    ['mechanism', 'event'],
  )
  assert.ok(plan.evidence.every((e) => e.status === 'pending review'))
  const { timing } = plan
  validate(timing, ['opening', 'test', 'result'])
  assert.equal(timing.durationInFrames, 1950)
  assert.deepEqual(
    timing.scenes.map((s) => s.cut),
    board.ideas[2].beats.map((b) => b.start * 30),
  )
  assert.equal(timing.review.at(-1).end, 1950)
  assert.deepEqual(board, original)
  assert.throws(() => selectIdea(board, 11), /Choose a listed/)
  board.ideas[2].replay = ''
  assert.throws(() => renderBoard(board), /Idea 8 replay/)
  assert.throws(() => selectIdea(board, 8), /Idea 8 replay/)
})

test('CLI exercises all four operations, refuses overwrite and leaves no output on validation failure', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'gwyn-board-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const messages = []
  const run = (...args) => runFacts(args, (...s) => messages.push(s.join(' ')))
  const blank = join(dir, 'blank.json'),
    board = join(dir, 'board.json'),
    draft = join(dir, 'draft.json')
  run('init', blank, '70')
  assert.equal(JSON.parse(readFileSync(blank)).duration, 70)
  assert.throws(() => run('init', blank), /EEXIST/)
  assert.throws(() => run('select', blank, '3', draft), /Idea 1 title/)
  writeFileSync(board, JSON.stringify(sample()))
  run('check', board)
  assert.match(messages.at(-1), /Structure only/)
  run('board', board, join(dir, 'review.md'))
  assert.throws(() => run('select', board, '01', draft), /Use facts.mjs/)
  run('select', board, '8', draft)
  assert.equal(JSON.parse(readFileSync(draft)).id, 8)
})
