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
    if (board.duration === 'per-story') {
      row.duration = [40, 58, 75, 92, 49, 65, 83, 120, 61, 103][row.id - 1]
      row.timingReason = 'Hold the tilt until disk ' + row.id + ' reaches the edge.'
      const cuts = [0, 4, row.duration - 12, row.duration]
      row.beats.forEach((beat, j) => {
        beat.start = cuts[j]
        beat.end = cuts[j + 1]
      })
    }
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

test('New boards leave each story length and beat split open for the author', () => {
  const blank = newBoard()
  assert.equal(blank.duration, 'per-story')
  for (const row of blank.ideas) {
    assert.equal(row.duration, null)
    assert.equal(row.timingReason, '')
    assert.deepEqual(row.beats, [
      { start: 0, end: null, action: '' },
      { start: null, end: null, action: '' },
      { start: null, end: null, action: '' },
    ])
  }
  assert.throws(() => checkBoard(blank), /Idea 1 title/)
})

test('Explicit runtimes still set all three beats, including lengths outside the default range', () => {
  for (const n of [3, 5, 25, 60, 65, 70, 150]) {
    const board = checkBoard(sample(n))
    assert.equal(board.ideas.length, 10)
    for (const item of board.ideas) assert.equal(item.beats[2].end, n)
    assert.equal(selectIdea(board, 8).timing.durationInFrames, n * 30)
  }
  assert.equal(new Set(newBoard(65).ideas.map((row) => row.beats[0].end)).size, 4)
  for (const n of [2, -1, '60', 65.5, Infinity, 1e21]) assert.throws(() => newBoard(n), /duration/)
})

test('Require whole seconds from 40 to 120 and a reason for every story, including unranked ones', () => {
  for (const duration of [undefined, null, '45', 39, 120.5, 73.5, 121, Infinity, NaN]) {
    const board = sample()
    const row = board.ideas[3]
    row.beats[1].end = row.beats[2].start = 30
    row.duration = row.beats[2].end = duration
    assert.throws(() => checkBoard(board), /Idea 4.*duration/i)
  }
  for (const reason of [undefined, null, '', '  ', 'TBD', '<reason>', 55]) {
    const board = sample()
    board.ideas[3].timingReason = reason
    assert.throws(() => checkBoard(board), /Idea 4.*(timing|reason)/i)
  }
})

test('Selection keeps each original runtime, rationale and beat boundaries after reordering', () => {
  const board = sample()
  board.ideas.reverse()
  const md = renderBoard(board)
  const [ranking, ...sections] = md.split(/(?=<a id="story-\d+"><\/a>)/)
  assert.equal(sections.length, 10)
  for (const row of board.ideas) {
    const { duration, timingReason, id, beats } = row
    const stamp = Math.floor(duration / 60) + ':' + String(duration % 60).padStart(2, '0')
    const section = sections[id - 1]
    assert.ok(section.split('\n').some((line) => line.startsWith('## ' + id + '. ') && line.includes(stamp)))
    assert.ok(section.includes(timingReason))
    if (board.top.includes(id)) {
      const line = ranking.split('\n').find((s) => s.includes('](#story-' + id + ')'))
      assert.ok(line?.includes(stamp))
    }
    const plan = selectIdea(board, id)
    assert.equal(plan.duration, duration)
    assert.equal(plan.timingReason, timingReason)
    validate(plan.timing, ['opening', 'test', 'result'])
    assert.equal(plan.timing.durationInFrames, duration * 30)
    assert.deepEqual(plan.timing.scenes.map((s) => s.cut), beats.map((b) => b.start * 30))
    assert.deepEqual(
      plan.timing.review.map(({ start, end }) => [start, end]),
      beats.map(({ start, end }) => [start * 30, end * 30]),
    )
  }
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
  const board = sample(65)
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
  const board = sample(65)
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
  const input = sample()
  input.ideas[0].duration = input.ideas[0].beats[2].end = 43
  writeFileSync(board, JSON.stringify(input))
  run('check', board)
  assert.match(messages.at(-1), /0:43.*2:00/)
  assert.match(messages.at(-1), /Structure only/)
  run('board', board, join(dir, 'review.md'))
  assert.match(readFileSync(join(dir, 'review.md'), 'utf8'), /^## 8\..*2:00/m)
  assert.throws(() => run('select', board, '01', draft), /Use facts.mjs/)
  run('select', board, '8', draft)
  const selected = JSON.parse(readFileSync(draft))
  assert.equal(selected.id, 8)
  assert.equal(selected.timing.durationInFrames, 3600)
})
