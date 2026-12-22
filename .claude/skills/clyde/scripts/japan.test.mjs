import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { checkBoard, newBoard, renderBoard, runFacts, selectIdea } from './facts.mjs'

// Offline schema fixtures. All labels, page paths and scene descriptions are invented.
function sample(focus = 'japan') {
  const board = newBoard(53, focus)
  board.top = [9, 1, 6]
  for (const row of board.ideas) {
    const { id } = row
    Object.assign(row, {
      title: '図形の見本・第' + id + '案',
      opening: '白い円を中央に置く。',
      mystery: 'どちらの図形が動く？',
      reveal: '最後に青い四角を示す。',
      animation: '二つの図形を横に並べる。',
      replay: '最初の円に戻る。',
    })
    row.beats.forEach((beat, i) => {
      beat.action = ['円を出す。', '四角を動かす。', '全体を映す。'][i]
    })
    const page = (part) => ({
      role: 'mechanism',
      publisher: '見本資料室',
      url: 'https://catalog.example.jp/fixtures/' + id + '/' + part,
      claim: '構成確認用の見本・' + part,
    })
    row.sources = [page('a')]
    if (focus === 'japan') {
      row.japan = { scope: '架空の地区・第' + id + '区', period: '見本の時期・第' + id + '期' }
      row.sources.push(page('b'))
      row.sources[0].locator = '国内資料・第' + id + '章'
      row.sources[1].locator = '図解資料・第' + id + '節'
      if (board.top.includes(id)) row.recommendation = '第' + id + '案の動きが見やすい。'
      if (id === 9) {
        row.kind = 'event'
        row.sources[0].role = 'event'
      }
    }
  }
  board.ideas.reverse()
  return board
}

test('Japan is the default for ten independent pitches with a local source and a second page', () => {
  const board = newBoard()
  assert.deepEqual(board, newBoard(undefined, 'japan'))
  assert.equal(board.duration, 'per-story')
  assert.equal(board.focus, 'japan')
  assert.deepEqual(
    board.ideas.map((r) => r.id),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  )
  for (const row of board.ideas) {
    assert.deepEqual(row.japan, { scope: '', period: '' })
    assert.equal(row.recommendation, '')
    assert.ok(row.sources.length >= 2)
    for (const page of row.sources) {
      assert.equal(page.locator, '')
      assert.ok(['mechanism', 'event'].includes(page.role))
    }
  }
  board.ideas[0].japan.scope = '地区の見本'
  board.ideas[0].sources[0].locator = '資料の第九章'
  assert.equal(board.ideas[0].sources[1].locator, '')
  assert.equal(board.ideas[1].sources[0].locator, '')
  assert.equal(board.ideas[1].japan.scope, '')
})

test('Every Japan pitch needs a scope, period and locator on every supporting page', () => {
  checkBoard(sample())
  for (const edit of [
    (r) => delete r.japan,
    (r) => (r.japan = null),
    (r) => (r.japan.scope = '　'),
    (r) => (r.japan.scope = ' 日本 '),
    (r) => (r.japan.scope = 'JAPAN'),
    (r) => (r.japan.period = ''),
    (r) => (r.japan.period = 123),
    (r) => r.sources.pop(),
    (r) => delete r.sources[0].locator,
    (r) => (r.sources[1].locator = '  '),
    (r) => (r.sources[0].locator = 'TBD'),
    (r) => r.sources.push({ ...r.sources[1], url: r.sources[1].url + '/extra', locator: '' }),
  ]) {
    const board = sample()
    edit(board.ideas.find((row) => row.id === 4))
    assert.throws(() => checkBoard(board), /Idea 4/)
  }
})

test('A second locator, fragment or tracking tag on one page cannot count as independent support', () => {
  for (const id of [4, 9]) {
    const board = sample()
    const { sources } = board.ideas.find((row) => row.id === id)
    for (const suffix of ['', '/?utm_source=fixture#other-section']) {
      sources[1].url = sources[0].url + suffix
      assert.throws(() => checkBoard(board), /reuses a page/)
    }
  }
  const event = sample()
  event.ideas.find((r) => r.id === 9).sources[0].role = 'mechanism'
  assert.throws(() => checkBoard(event), /separate event/)
  const explanation = sample()
  explanation.ideas.find((r) => r.id === 4).sources[0].role = 'event'
  assert.throws(() => checkBoard(explanation), /cites an event/)
})

test('Reasons follow only the three ranked IDs, independent of array position', () => {
  const board = sample()
  assert.equal(board.ideas.filter((r) => r.recommendation).length, 3)
  checkBoard(board)
  for (const id of board.top) {
    const bad = structuredClone(board)
    bad.ideas.find((r) => r.id === id).recommendation = '  '
    const reason = new RegExp('Idea ' + id + ' recommendation')
    assert.throws(() => checkBoard(bad), reason)
    assert.throws(() => renderBoard(bad), reason)
    assert.throws(() => selectIdea(bad, id), reason)
  }
  const reranked = structuredClone(board)
  reranked.top[0] = 4
  assert.throws(() => checkBoard(reranked), /Idea 4 recommendation/)
  reranked.ideas.find((r) => r.id === 4).recommendation = '動きの違いが見える。'
  checkBoard(reranked)
})

test('Review links use the first page and keep Japanese context and evidence under the original IDs', () => {
  const board = sample()
  const before = structuredClone(board)
  const md = renderBoard(board)
  const [ranking, ...sections] = md.split(/(?=<a id="story-\d+"><\/a>)/)
  assert.equal(sections.length, 10)
  const order = [...ranking.matchAll(/\]\(#story-(\d+)\)/g)]
  assert.deepEqual(
    order.map((m) => Number(m[1])),
    board.top,
  )
  for (const row of board.ideas) {
    const body = sections[row.id - 1]
    assert.ok(body.startsWith('<a id="story-' + row.id + '"></a>'))
    assert.ok(body.includes('[' + row.title + '](<' + row.sources[0].url + '>)'))
    for (const value of [row.japan.scope, row.japan.period, ...row.sources.map((s) => s.locator)]) {
      assert.ok(body.includes(value), 'Missing ' + value)
    }
    const index = board.top.indexOf(row.id)
    if (index >= 0) {
      const entry = ranking.slice(order[index].index, order[index + 1]?.index)
      assert.ok(entry.includes(row.recommendation) || body.includes(row.recommendation))
    }
  }
  assert.deepEqual(board, before)
})

test('Selection preserves original ID, scope, period, source order and pending review', () => {
  const board = sample()
  const before = structuredClone(board)
  for (const id of [9, 4]) {
    const row = board.ideas.find((r) => r.id === id)
    const draft = selectIdea(board, id)
    assert.equal(draft.id, id)
    assert.equal(draft.title, row.title)
    assert.equal(draft.focus, 'japan')
    assert.deepEqual(draft.japan, row.japan)
    assert.notEqual(draft.japan, row.japan)
    assert.equal(draft.timing.durationInFrames, 53 * 30)
    assert.equal(draft.evidence.length, row.sources.length)
    for (const [i, source] of row.sources.entries()) {
      const evidence = draft.evidence[i]
      for (const field of ['url', 'publisher', 'claim', 'role', 'locator']) {
        assert.equal(evidence[field], source[field])
      }
      assert.equal(evidence.status, 'pending review')
    }
  }
  assert.deepEqual(board, before)
})

test('New selections use the Ricks Clips study while keeping the chosen action and runtime', () => {
  for (const focus of ['japan', 'general']) {
    const board = sample(focus)
    const row = board.ideas.find((idea) => idea.id === 4)
    const draft = selectIdea(board, row.id)
    assert.equal(draft.directionReference.name, 'Ricks Clips')
    assert.equal(draft.directionReference.channel, 'https://www.youtube.com/@RicksClips3000')
    assert.equal(draft.directionReference.sample, 'https://www.youtube.com/shorts/PLe2Gu3FDuA')
    const { scenes, durationInFrames } = draft.timing
    assert.equal(durationInFrames, board.duration * 30)
    assert.deepEqual(scenes.map((s) => s.cut), row.beats.map((b) => b.start * 30))
    assert.ok(scenes[0].camera.includes(row.opening))
    assert.ok(scenes[1].camera.includes(row.animation))
    assert.match(scenes[1].camera, /Hold the comparison/)
    assert.ok(scenes[2].camera.includes(row.replay))
    assert.doesNotMatch(JSON.stringify([draft.performance, draft.evidence, draft.timing]), /Ricks Clips|youtube\.com/)
  }
})

test('Japan stories can share a runtime, and a longer selection reaches Three.js with its own timing', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'clyde-direction-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const board = sample()
  board.duration = 'per-story'
  for (const row of board.ideas) {
    row.duration = 53
    row.timingReason = '第' + row.id + '案では最後に図形を見比べる時間を取る。'
  }
  checkBoard(board)
  const story = board.ideas.find((r) => r.id === 9)
  story.duration = story.beats[2].end = 97
  story.beats[1].end = story.beats[2].start = 82
  const md = renderBoard(board)
  assert.match(md, /^1\. .*#story-9.*1:37|^1\. .*1:37.*#story-9/m)
  assert.ok(md.includes(story.timingReason))
  const draft = selectIdea(board, 9)
  const file = join(root, 'draft.json')
  const film = join(root, 'film')
  writeFileSync(file, JSON.stringify(draft))
  const cli = fileURLToPath(new URL('./three.mjs', import.meta.url))
  execFileSync(process.execPath, [cli, 'init', film, '--factual', file])
  const read = (path) => JSON.parse(readFileSync(join(film, path), 'utf8'))
  const timing = read('assets/timing.json')
  const direction = read('direction.json')
  assert.deepEqual(direction.directionReference, draft.directionReference)
  assert.equal(direction.timingReason, story.timingReason)
  assert.equal(direction.duration, 97)
  assert.equal(timing.durationInFrames, 97 * 30)
  assert.equal(timing.scenes[2].cut, 82 * 30)
  assert.equal(timing.review[2].end, 97 * 30)
  assert.deepEqual(timing.proof.sources, draft.evidence)
  assert.equal(timing.proof.sources.length, 2)
  assert.equal(timing.world.look, 'photoreal')
  assert.doesNotMatch(JSON.stringify(timing), /Ricks Clips|youtube\.com/)
})

test('Explicit general and pre-focus boards still support one-page explanations', () => {
  const general = sample('general')
  assert.equal(general.focus, 'general')
  const legacy = structuredClone(general)
  delete legacy.focus
  for (const board of [general, legacy]) {
    const row = board.ideas[0]
    assert.equal(row.japan, undefined)
    assert.equal(row.recommendation, undefined)
    assert.equal(row.sources[0].locator, undefined)
    checkBoard(board)
    assert.ok(renderBoard(board).includes(row.title))
    const draft = selectIdea(board, row.id)
    assert.equal(draft.japan, undefined)
    assert.equal(draft.evidence.length, 1)
    assert.equal(draft.evidence[0].status, 'pending review')
  }
})

test('Unsupported focus values cannot bypass validation on either new or loaded boards', () => {
  for (const mode of ['regional', '', null, 1, true]) {
    assert.throws(() => newBoard(65, mode), /focus/)
    const loaded = sample('general')
    loaded.focus = mode
    assert.throws(() => checkBoard(loaded), /focus/)
  }
})

test('CLI init handles each runtime and focus combination and rejects unknown or repeated flags', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'clyde-japan-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const init = (file, args) => runFacts(['init', file, ...args], () => {})
  for (const [seconds, focus, args] of [
    [undefined, 'japan', []],
    [42, 'japan', ['42']],
    [undefined, 'general', ['--general']],
    [42, 'general', ['42', '--general']],
  ]) {
    const path = join(dir, focus + seconds + '.json')
    init(path, args)
    assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')), newBoard(seconds, focus))
  }
  const path = join(dir, 'invalid.json')
  for (const args of [['--unknown'], ['65', '--unknown'], ['--general', '--general']]) {
    assert.throws(() => init(path, args), /Use facts.mjs/)
    assert.equal(existsSync(path), false)
  }
})
