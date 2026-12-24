import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { checkBoard, newBoard, renderBoard, runFacts, selectIdea } from './facts.mjs'

// Funny Clyde. Nine rows are invented structure-only fixtures. Row 2 is story 2, "The Subway on the
// Third Floor", re-expressed as a Funny Clyde pitch with its four public source pages (see funny-clyde.md).
const story2 = JSON.parse(readFileSync(new URL('./funny-clyde.fixture.json', import.meta.url), 'utf8'))
function sample(format) {
  const board = newBoard(undefined, 'japan')
  if (format !== undefined) board.format = format
  board.top = [2, 7, 5]
  board.ideas = board.ideas.map((row) => {
    if (row.id === 2) return structuredClone(story2)
    const { id } = row
    Object.assign(row, {
      title: '見本の線路・第' + id + '案',
      duration: 53,
      timingReason: '第' + id + '案では最後に図形を見比べる。',
      japan: { scope: '架空の地区・第' + id + '区', period: '見本の時期・第' + id + '期' },
      recommendation: board.top.includes(id) ? '第' + id + '案の動きが見やすい。' : '',
      opening: '白い円を中央に置く。',
      mystery: 'どちらの図形が動く？',
      reveal: '最後に青い四角を示す。',
      animation: '二つの図形を横に並べる。',
      replay: '最初の円に戻る。',
      sources: ['a', 'b'].map((part) => ({
        role: 'mechanism',
        publisher: '見本資料室',
        url: 'https://catalog.example.jp/fixtures/' + id + '/' + part,
        claim: '構成確認用の見本・' + part,
        locator: '見本・第' + id + '節' + part,
      })),
    })
    row.beats = [0, 6, 40, 53].slice(0, 3).map((start, j) => ({
      start,
      end: [6, 40, 53][j],
      action: ['円を出す。', '四角を動かす。', '全体を映す。'][j],
    }))
    if (format === 'funny') row.funny = structuredClone(story2.funny)
    return row
  })
  board.ideas.reverse()
  return board
}
const row = (board, id) => board.ideas.find((r) => r.id === id)

test('Funny Clyde has its own template and init flag, and the standard template is unchanged', (t) => {
  const funny = newBoard(undefined, 'japan', 'funny')
  assert.equal(funny.format, 'funny')
  for (const r of funny.ideas) {
    assert.equal(r.format, undefined)
    assert.deepEqual(r.funny, {
      wrongGuess: '',
      clue: '',
      gesture: '',
      gags: [0, 1, 2].map(() => ({ at: null, gag: '', fact: '' })),
      lastLine: '',
      loop: '',
    })
  }
  funny.ideas[0].funny.gags[0].gag = 'x'
  assert.equal(funny.ideas[1].funny.gags[0].gag, '')
  for (const board of [newBoard(), newBoard(42, 'general'), newBoard(undefined, 'japan', 'standard')]) {
    assert.equal('format' in board, false)
    assert.ok(board.ideas.every((r) => !('funny' in r)))
  }
  assert.deepEqual(newBoard(undefined, 'japan', 'standard'), newBoard())
  const dir = mkdtempSync(join(tmpdir(), 'clyde-funny-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const messages = []
  const run = (...args) => runFacts(args, (...s) => messages.push(s.join(' ')))
  for (const [seconds, focus, format, args] of [
    [undefined, 'japan', 'funny', ['--funny']],
    [42, 'japan', 'funny', ['42', '--funny']],
    [42, 'general', 'funny', ['42', '--general', '--funny']],
    [undefined, 'general', 'funny', ['--funny', '--general']],
    [42, 'general', 'standard', ['42', '--general']],
  ]) {
    const path = join(dir, [seconds, focus, format, args.length].join('-') + '.json')
    run('init', path, ...args)
    assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')), newBoard(seconds, focus, format))
  }
  const bad = join(dir, 'bad.json')
  for (const args of [['--funny', '--funny'], ['--funny', '--unknown'], ['--unknown', '--funny'], ['--funny', '42']]) {
    assert.throws(() => run('init', bad, ...args), /Use facts.mjs init FILE \[SECONDS\] \[--general\] \[--funny\]/)
    assert.equal(existsSync(bad), false)
  }
  const file = join(dir, 'board.json')
  writeFileSync(file, JSON.stringify(sample()))
  run('check', file)
  assert.match(messages.at(-1), /^Checked 10 ideas at 0:53–0:55 and 3 ranked IDs\. Funny Clyde fields on 1 idea\. Structure only\./)
  writeFileSync(join(dir, 'funny.json'), JSON.stringify(sample('funny')))
  run('check', join(dir, 'funny.json'))
  assert.match(messages.at(-1), /Funny Clyde fields on 10 ideas\./)
})

test('init refuses a missing FILE rather than writing a board to a file named after a flag', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'clyde-funny-flag-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const facts = fileURLToPath(new URL('./facts.mjs', import.meta.url))
  for (const args of [['--funny'], ['--general'], ['--general', '--funny'], ['--funny', '42']]) {
    const run = () => execFileSync(process.execPath, [facts, 'init', ...args], { cwd: dir, stdio: 'pipe' })
    assert.throws(run, (error) => error.status === 1 && /Use facts\.mjs init FILE/.test(String(error.stderr)))
    assert.equal(existsSync(join(dir, args[0])), false, args.join(' '))
  }
  for (const op of [['check', '--funny'], ['board', '--funny', 'out.md'], ['select', '--funny', '2', 'out.json']])
    assert.throws(() => runFacts(op, () => {}), /Use facts\.mjs init FILE/)
})

test('A Funny Clyde pitch needs every comic field, and each gag carries a fact at a whole second', () => {
  checkBoard(sample())
  checkBoard(sample('funny'))
  const fails = (edit, pattern) => {
    const board = sample()
    edit(row(board, 2))
    assert.throws(() => checkBoard(board), pattern)
    assert.throws(() => renderBoard(board), pattern)
    assert.throws(() => selectIdea(board, 2), pattern)
  }
  for (const edit of [(r) => delete r.funny, (r) => (r.funny = null), (r) => (r.funny = []), (r) => (r.funny = 'funny')])
    fails(edit, /Idea 2 needs a funny record for Funny Clyde/)
  for (const key of ['wrongGuess', 'clue', 'gesture', 'lastLine', 'loop'])
    for (const value of [undefined, null, '', ' ', 'TBD', '<line>', 'n/a', 7])
      fails((r) => (r.funny[key] = value), new RegExp('Idea 2 funny ' + key + ' needs specific text'))
  for (const gags of [undefined, null, {}, [], story2.funny.gags.slice(0, 2)])
    fails((r) => (r.funny.gags = structuredClone(gags)), /Idea 2 needs at least 3 funny gags/)
  for (const at of [undefined, null, -1, 1.5, '14', 55, 60])
    fails((r) => (r.funny.gags[1].at = at), /Idea 2 funny gag 2 must start at a whole second from 0 to 54/)
  fails((r) => (r.funny.gags[2] = null), /Idea 2 funny gag 3 must start/)
  fails((r) => (r.funny.gags[0].gag = 'placeholder'), /Idea 2 funny gag 1 gag needs specific text/)
  fails((r) => delete r.funny.gags[0].fact, /Idea 2 funny gag 1 fact needs specific text/)
  // A fixed brief limits gags to its shared duration.
  const fixed = sample()
  fixed.duration = 53
  for (const r of fixed.ideas) {
    delete r.duration
    delete r.timingReason
    r.beats = structuredClone(row(sample(), 1).beats)
  }
  checkBoard(fixed)
  row(fixed, 2).funny.gags[7].at = 53
  assert.throws(() => checkBoard(fixed), /Idea 2 funny gag 8 must start at a whole second from 0 to 52/)
})

test('The format is set per board or per pitch, and boards without it are unchanged', () => {
  // A standard board with one re-designed pitch asks for comic fields on that pitch only.
  const mixed = sample()
  assert.equal(mixed.format, undefined)
  checkBoard(mixed)
  delete row(mixed, 2).funny
  assert.throws(() => checkBoard(mixed), /Idea 2 needs a funny record/)
  // A funny board can keep one pitch standard.
  const funny = sample('funny')
  row(funny, 7).format = 'standard'
  delete row(funny, 7).funny
  checkBoard(funny)
  delete row(funny, 5).funny
  assert.throws(() => checkBoard(funny), /Idea 5 needs a funny record/)
  // Without a funny format the comic fields are ignored, and the board reads exactly as before.
  const legacy = sample()
  row(legacy, 2).format = 'standard'
  const plain = structuredClone(legacy)
  delete row(plain, 2).format
  delete row(plain, 2).funny
  const explicit = structuredClone(plain)
  explicit.format = 'standard'
  for (const board of [legacy, explicit]) {
    assert.equal(renderBoard(board), renderBoard(plain))
    assert.deepEqual(selectIdea(board, 2), selectIdea(plain, 2))
  }
  assert.doesNotMatch(renderBoard(plain), /Funny Clyde|Wrong guess|\*\*Gags\*\*/)
  assert.equal('format' in selectIdea(plain, 2), false)
  assert.equal('funny' in selectIdea(plain, 2), false)
})

test('Unsupported format values cannot bypass validation on new boards, loaded boards or pitches', () => {
  for (const mode of ['comic', 'Funny', '', null, 1, true, {}]) {
    assert.throws(() => newBoard(undefined, 'japan', mode), /Board format must be standard or funny/)
    const loaded = sample()
    loaded.format = mode
    assert.throws(() => checkBoard(loaded), /Board format must be standard or funny/)
    const pitch = sample()
    row(pitch, 4).format = mode
    assert.throws(() => checkBoard(pitch), /Idea 4 format must be standard or funny/)
  }
})

test('The board shows the comic fields under the original ID, escaped, with gag times', () => {
  const board = sample()
  const r = row(board, 2)
  r.funny.gags[0].gag = 'He slides *down* the [map] <fast>'
  const md = renderBoard(board)
  assert.match(md, /^# CLYDE · Ten facts about Japan$/m)
  assert.match(md, /^1\. \[#2 · The Subway on the Third Floor.*\]\(#story-2\) · 0:55 — The joke is the fact/m)
  assert.match(md, /^2\. \[#7 /m)
  assert.match(md, /^3\. \[#5 /m)
  const entry = md.slice(md.indexOf('<a id="story-2">'), md.indexOf('<a id="story-3">'))
  assert.match(entry, /^\*Illustrated explanation · Funny Clyde\*$/m)
  assert.ok(entry.indexOf('**On replay**') < entry.indexOf('**Wrong guess**'))
  assert.ok(entry.indexOf('**Loop**') < entry.indexOf('### Evidence'))
  for (const label of ['Wrong guess', 'Clue', 'Recurring gesture', 'Last line', 'Loop'])
    assert.match(entry, new RegExp('^\\*\\*' + label + '\\*\\*  \\S', 'm'))
  assert.ok(entry.includes("**Clue**  'Hint: look at the ground.'"))
  assert.ok(entry.includes('- **0:14**  He slides \\*down\\* the \\[map\\] &lt;fast&gt; · *carries* Omotesando sits on high ground'))
  assert.equal(entry.match(/^- \*\*\d:\d\d\*\*  /gm).length, 8)
  assert.ok(entry.includes('- **0:48**  The old station'))
  const other = md.slice(md.indexOf('<a id="story-3">'), md.indexOf('<a id="story-4">'))
  assert.match(other, /^\*Illustrated explanation\*$/m)
  assert.doesNotMatch(other, /Wrong guess|Gags/)
  assert.match(renderBoard(sample('funny')), /^# CLYDE · Ten facts about Japan · Funny Clyde$/m)
})

test('Selection carries the comic plan to direction.json, outside the proof, voice and timing', (t) => {
  const board = sample()
  const before = structuredClone(board)
  const draft = selectIdea(board, 2)
  assert.deepEqual(board, before)
  assert.equal(draft.format, 'funny')
  assert.deepEqual(draft.funny, story2.funny)
  assert.notEqual(draft.funny, row(board, 2).funny)
  assert.notEqual(draft.funny.gags[0], row(board, 2).funny.gags[0])
  assert.match(draft.recheck.at(-1), /^Funny Clyde: tie every gag except the wrong guess to a sourced fact/)
  assert.equal(draft.timing.durationInFrames, 55 * 30)
  assert.deepEqual(draft.timing.scenes.map((s) => s.cut), [0, 270, 1080])
  const kept = JSON.stringify([draft.performance, draft.evidence, draft.timing])
  for (const key of ['wrongGuess', 'gesture', 'lastLine', 'loop']) assert.equal(kept.includes(draft.funny[key]), false, key)
  assert.equal(kept.includes(draft.funny.gags[0].gag), false)
  const standard = selectIdea(board, 7)
  assert.equal('format' in standard, false)
  assert.doesNotMatch(JSON.stringify(standard.recheck), /Funny Clyde/)
  const root = mkdtempSync(join(tmpdir(), 'clyde-funny-direction-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const file = join(root, 'selection.json')
  const film = join(root, 'film')
  writeFileSync(file, JSON.stringify(draft))
  execFileSync(process.execPath, [fileURLToPath(new URL('./three.mjs', import.meta.url)), 'init', film, '--factual', file])
  const read = (path) => JSON.parse(readFileSync(join(film, path), 'utf8'))
  const direction = read('direction.json')
  const timing = read('assets/timing.json')
  assert.equal(direction.format, 'funny')
  assert.deepEqual(direction.funny, story2.funny)
  assert.equal(timing.durationInFrames, 1650)
  assert.equal('funny' in timing, false)
  assert.doesNotMatch(JSON.stringify(timing), /wrongGuess|Since when do subways/)
})

test('select copies the whole comic record, so nested extra keys never stay shared with the board', () => {
  const board = sample()
  const r = row(board, 2)
  r.funny.notes = { frames: [436, 454] }
  r.funny.gags[0].frames = [436, 454]
  checkBoard(board)
  const before = structuredClone(board)
  const draft = selectIdea(board, 2)
  assert.deepEqual(draft.funny.notes, { frames: [436, 454] })
  draft.funny.notes.frames.push(999)
  draft.funny.gags[0].frames.push(999)
  assert.deepEqual(board, before)
})
