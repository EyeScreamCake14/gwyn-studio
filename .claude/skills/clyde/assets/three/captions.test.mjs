import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validate } from './src/rules.js'
import { checkProof } from './src/proof.js'
import { CAPTION_DEFAULTS, captionPlan, chunkWords, readTimings, timeWords } from './captions.mjs'

const line = 'The tide came in. Then, slowly — the lamps went out! Nobody on the pier saw it happen.'
// Seeded word timings: a fixed LCG, never Math.random, so every run builds the same file.
function timed(text = line, seed = 7) {
  let x = seed
  const rnd = () => (x = (x * 1664525 + 1013904223) >>> 0) / 2 ** 32
  let t = 0.1
  return text
    .split(' ')
    .filter((w) => /[\p{L}\p{N}]/u.test(w))
    .map((word) => {
      const start = t,
        end = +(t + 0.12 + 0.2 * rnd()).toFixed(3)
      t = +(end + (rnd() < 0.2 ? 0.35 : 0.02)).toFixed(3)
      return { word, start: +start.toFixed(3), end }
    })
}
const spoken = (text = line) => text.split(' ').filter((w) => /[\p{L}\p{N}]/u.test(w))
// ElevenLabs character alignment for text, each word's letters spread over its time.
function eleven(text, words) {
  const characters = [],
    s = [],
    e = []
  let k = 0,
    lastEnd = 0
  for (const token of text.split(/(\s+)/)) {
    if (!token) continue
    const w = /[\p{L}\p{N}]/u.test(token) && !token.startsWith('[') ? words[k++] : null
    const chars = [...token],
      a = w ? w.start : lastEnd,
      d = w ? (w.end - w.start) / chars.length : 0
    chars.forEach(
      (c, i) => (characters.push(c), s.push(+(a + i * d).toFixed(3)), e.push(+(a + (i + 1) * d).toFixed(3))),
    )
    if (w) lastEnd = w.end
  }
  return { characters, character_start_times_seconds: s, character_end_times_seconds: e }
}
const scene = { shot: 'a', cut: 0, transitionIn: 'cut', camera: 'x', action: 'x', sound: 'x', verify: 'x' }
const film = (extra = {}) => ({
  title: 'Test',
  fps: 30,
  durationInFrames: 240,
  scenes: [scene],
  phrases: [],
  ...extra,
})
const proof = {
  kind: 'explanation',
  question: 'Which?',
  change: 'air',
  heldConstant: 'release',
  result: 'tie',
  callback: 'line',
  limits: 'illustration',
  take: 'test',
  before: 0,
  test: 10,
  after: 15,
  reaction: 17,
  sources: [
    {
      role: 'mechanism',
      claim: 'fall',
      publisher: 'test',
      url: 'https://example.org/g',
      status: 'verified',
      checkedOn: '2026-12-01',
      passage: 'Motion',
      limits: 'Model',
      shots: ['a'],
    },
  ],
  words: line,
}
const factual = (extra = {}) =>
  film({ proof, review: [{ start: 9, end: 16, continuous: true, sightlines: ['ball'] }], ...extra })
const words = (p) => p.text.split(' ').filter((t) => /[\p{L}\p{N}]/u.test(t)).length
function shape(phrases, plan, transcript) {
  let last = 0
  for (const p of phrases) {
    assert.ok(words(p) >= 1 && words(p) <= 3, 'card of 1–3 words: ' + p.text)
    assert.ok(Number.isInteger(p.start) && Number.isInteger(p.end) && p.end > p.start, 'integer frames')
    assert.ok(p.start >= last, 'monotonic and non-overlapping')
    last = p.end
  }
  assert.ok(last <= plan.durationInFrames)
  // Each card is held until the next one starts.
  phrases.slice(1).forEach((p, i) => assert.equal(phrases[i].end, p.start))
  assert.equal(phrases.map((p) => p.text).join(' '), transcript.replace(/\s+/g, ' ').trim())
}

test('ElevenLabs timestamps become 1–3-word cards that validate and keep the exact transcript', () => {
  const tagged = '[warmly] ' + line.replace('Nobody', '[whispers] Nobody')
  const data = { audio_base64: '', alignment: eleven(tagged, timed()) }
  const r = captionPlan(film(), data)
  assert.equal(r.format, 'elevenlabs')
  assert.equal(r.transcript, line, 'tags and their timings are dropped')
  shape(r.phrases, r.plan, line)
  assert.ok(r.phrases.every((p) => !/\[/.test(p.text)))
  assert.ok(r.phrases.some((p) => words(p) > 1) && r.phrases.some((p) => words(p) === 1))
  validate(r.plan, ['a'])
  // The same fields at the root and the forced-alignment list of character objects agree.
  const root = captionPlan(film(), data.alignment).phrases
  assert.deepEqual(root, r.phrases)
  const a = data.alignment,
    forced = {
      characters: a.characters.map((text, i) => ({
        text,
        start: a.character_start_times_seconds[i],
        end: a.character_end_times_seconds[i],
      })),
      words: [],
    }
  assert.deepEqual(captionPlan(film(), forced).phrases, r.phrases)
})

test('A factual plan captions from proof.words, passes the transcript-drift check and keeps the Shorts dock', () => {
  // Whisper hears the words but not the script's punctuation or case.
  const plain = {
    segments: [
      { words: timed().map((w) => ({ ...w, word: ' ' + w.word.replace(/[^\p{L}]/gu, '').toLowerCase() })) },
    ],
  }
  const r = captionPlan(factual(), plain, { y: 640 })
  assert.equal(r.transcript, line)
  shape(r.phrases, r.plan, proof.words)
  assert.ok(r.phrases.every((p) => p.y === 640))
  checkProof(r.plan)
  validate(r.plan, ['a'])
  assert.throws(() => captionPlan(factual(), plain, { y: 672 }), /128–650/)
  // Non-factual films may dock lower, inside the rules.js limits.
  assert.equal(captionPlan(film(), plain, { y: 672 }).phrases[0].y, 672)
  assert.throws(() => captionPlan(film(), plain, { y: 900 }), /60–868/)
  assert.throws(
    () => captionPlan(factual({ proof: { ...proof, words: '[sighs] ' + line } }), plain),
    /\[tag\]/,
  )
  assert.throws(() => captionPlan(factual(), plain, { text: 'Something else entirely.' }), /differs/)
})

test('Whisper segments, WhisperX word_segments, flat lists, millisecond captions and classic align output parse', () => {
  const base = timed(),
    want = captionPlan(film(), base).phrases
  const whisper = {
    segments: [
      {
        text: ' The tide came in.',
        words: base.slice(0, 4).map((w) => ({ word: ' ' + w.word, start: w.start, end: w.end, prob: 0.9 })),
      },
      {
        text: ' Then…',
        words: base.slice(4).map((w) => ({ word: ' ' + w.word, start: w.start, end: w.end, prob: 0.9 })),
      },
    ],
  }
  const variants = {
    whisper,
    'whisperx word_segments': {
      word_segments: base.map((w) => ({ word: w.word, start: w.start, end: w.end, score: 1 })),
    },
    'w/s/e list': base.map((w) => ({ w: w.word, s: w.start, e: w.end })),
    'words list': { words: base.map((w) => ({ text: w.word, start: w.start, end: w.end })) },
    'ms list': base.map((w) => ({
      text: w.word,
      startMs: Math.round(w.start * 1000),
      endMs: Math.round(w.end * 1000),
    })),
    'speech-to-text': {
      text: line,
      words: base.flatMap((w, i) => [
        ...(i ? [{ text: ' ', type: 'spacing', start: w.start, end: w.start }] : []),
        ...(i === 3
          ? [
              { text: '(laughter)', type: 'audio_event', start: w.start, end: w.start },
              { text: ' ', type: 'spacing' },
            ]
          : []),
        { text: w.word, type: 'word', start: w.start, end: w.end },
      ]),
    },
  }
  for (const [name, data] of Object.entries(variants)) {
    const r = captionPlan(film(), data)
    assert.deepEqual(r.phrases, want, name)
    assert.equal(r.transcript, spoken().join(' '), name)
  }
  assert.equal(readTimings(whisper).format, 'whisper')
  // The classic plan stores 24 fps frames: carry them via seconds, never as raw frame numbers.
  const classic = {
    fps: 24,
    alignmentReviewed: true,
    scenes: [
      {
        line: 'The tide came in.',
        words: [0, 4, 12, 16].map((f, i) => ({
          word: ['The', 'tide', 'came', 'in'][i],
          start: f + 24,
          end: f + 29,
        })),
      },
      {
        line: 'Lamps out!',
        words: [
          { word: 'Lamps', start: 72, end: 80 },
          { word: 'out', start: 96, end: 108 },
        ],
      },
    ],
  }
  const c = captionPlan(film(), classic)
  assert.equal(c.format, 'classic')
  assert.equal(c.transcript, 'The tide came in. Lamps out!')
  assert.deepEqual(
    c.phrases.map((p) => [p.start, p.text]),
    [
      [30, 'The tide'],
      [45, 'came in.'],
      [90, 'Lamps'],
      [120, 'out!'],
    ],
  )
  assert.equal(c.phrases.at(-1).end, 135 + CAPTION_DEFAULTS.hold)
  assert.match(
    captionPlan(film(), { ...classic, alignmentReviewed: false }).warnings.join(),
    /alignmentReviewed/,
  )
  assert.throws(() => readTimings({ foo: 1 }), /Supply/)
  assert.throws(() => readTimings([{ word: '[sighs', start: 0, end: 1 }]), /unclosed/)
  assert.throws(() => readTimings([{ word: 'late', start: 2, end: 1 }]), /invalid time/)
  assert.throws(
    () => readTimings({ scenes: [{ line: 'x', words: [] }, { words: [{ word: 'x', start: 0, end: 1 }] }] }),
    /Align/,
  )
})

test('The 200 ms window groups from the card start, caps three words and splits long cards', () => {
  const w = (text, start, end = start + 0.1) => ({ text, start, end })
  const plan = { durationInFrames: 300 }
  const run = (list, o = {}) => chunkWords(list, { ...plan, ...o }).map((p) => p.text)
  // 0.15 s from the card start joins; 0.25 s opens a new card.
  assert.deepEqual(run([w('a', 1), w('b', 1.15), w('c', 1.25)]), ['a b', 'c'])
  assert.deepEqual(run([w('a', 1), w('b', 1.2), w('c', 1.4)]), ['a b', 'c'], 'exactly 200 ms still joins')
  assert.deepEqual(run(['a', 'b', 'c', 'd', 'e'].map((t, i) => w(t, 1 + i * 0.01))), ['a b c', 'd e'])
  assert.deepEqual(
    run(
      ['a', 'b', 'c'].map((t, i) => w(t, 1 + i * 0.01)),
      { maxWords: 1 },
    ),
    ['a', 'b', 'c'],
  )
  assert.deepEqual(
    run([w('wonderful', 1), w('everything', 1.05)]),
    ['wonderful', 'everything'],
    'maxChars 18',
  )
  assert.deepEqual(run([w('wonderful', 1), w('everything', 1.05)], { maxChars: 0 }), ['wonderful everything'])
  // Frames: floor with an epsilon (0.3 s is frame 9), the take offset, and a cascade for equal frames.
  assert.deepEqual(
    chunkWords([w('a', 0.3), w('b', 0.6)], plan).map((p) => p.start),
    [9, 18],
  )
  assert.deepEqual(
    chunkWords([w('a', 0.3), w('b', 0.6)], { ...plan, at: 12 }).map((p) => p.start),
    [21, 30],
  )
  const same = chunkWords(
    ['a', 'b', 'c', 'd'].map((t, i) => w(t, 2 + i * 0.001)),
    { ...plan, maxWords: 1 },
  )
  assert.deepEqual(
    same.map((p) => [p.start, p.end]),
    [
      [60, 61],
      [61, 62],
      [62, 63],
      [63, 64 + CAPTION_DEFAULTS.hold],
    ],
  )
  // The last card holds past its word, clipped to the film; a card after the end fails.
  assert.equal(chunkWords([w('a', 9.7, 9.95)], plan).at(-1).end, 300)
  assert.throws(() => chunkWords([w('a', 10.1)], plan), /after durationInFrames/)
  for (const bad of [
    { window: -1 },
    { maxWords: 4 },
    { maxChars: 1.5 },
    { hold: 91 },
    { at: 300 },
    { y: 20 },
  ])
    assert.throws(() => chunkWords([w('a', 1)], { ...plan, ...bad }))
})

test('A transcript that differs slightly from the word file keeps its own text; a different one fails', () => {
  const heard = timed().map((w) => (w.word === 'pier' ? { ...w, word: 'peer' } : w))
  const r = captionPlan(film(), heard, { text: line })
  shape(r.phrases, r.plan, line)
  assert.match(r.warnings.join(), /pier/)
  // An extra unheard word borrows its neighbours' times and still appears in order.
  const extra = line.replace('Nobody', 'Really, nobody')
  const e = captionPlan(film(), timed(), { text: extra })
  shape(e.phrases, e.plan, extra)
  assert.throws(
    () =>
      captionPlan(film(), timed(), { text: 'Completely unrelated sentences about weather in another town.' }),
    /differ in/,
  )
  // Punctuation-only tokens ride with a neighbour and never count as words.
  const t = timeWords(readTimings(timed()), '— ' + line)
  assert.equal(t.words[0].text, '— The')
  assert.equal(t.words.length, spoken().length)
})

test('Captions are deterministic and leave their inputs untouched', () => {
  const data = { alignment: eleven(line, timed()) },
    plan = factual(),
    before = JSON.stringify([data, plan])
  const a = JSON.stringify(captionPlan(plan, data)),
    b = JSON.stringify(captionPlan(structuredClone(plan), structuredClone(data)))
  assert.equal(a, b)
  assert.equal(JSON.stringify([data, plan]), before)
  assert.deepEqual(Object.keys(CAPTION_DEFAULTS), ['window', 'maxWords', 'maxChars', 'hold', 'at'])
})

test('The CLI prints by default, writes a new copy with --out and replaces only with --write', () => {
  const dir = mkdtempSync(join(tmpdir(), 'captions-')),
    cli = fileURLToPath(new URL('./captions.mjs', import.meta.url))
  try {
    mkdirSync(join(dir, 'assets'))
    const planPath = join(dir, 'assets', 'timing.json'),
      original =
        JSON.stringify(film({ phrases: [{ start: 0, end: 30, text: 'Old', y: 500 }] }), null, 2) + '\n'
    writeFileSync(planPath, original)
    writeFileSync(join(dir, 'words.json'), JSON.stringify(timed()))
    writeFileSync(join(dir, 'clean.txt'), line + '\n')
    const run = (...args) => spawnSync(process.execPath, [cli, ...args], { cwd: dir, encoding: 'utf8' })
    const print = run('words.json')
    assert.equal(print.status, 0, print.stderr)
    const printed = JSON.parse(print.stdout)
    assert.equal(printed.map((p) => p.text).join(' '), spoken().join(' '), 'the word file supplies the text')
    assert.equal(readFileSync(planPath, 'utf8'), original, 'printing never touches the plan')
    const withText = run('words.json', '--text', 'clean.txt', '--at', '3', '--y', '672', '--out', 'next.json')
    assert.equal(withText.status, 0, withText.stderr)
    const next = JSON.parse(readFileSync(join(dir, 'next.json'), 'utf8'))
    assert.equal(next.phrases.map((p) => p.text).join(' '), line)
    assert.equal(next.phrases[0].start, 3 + 3, 'first word at 0.1 s plus the offset')
    assert.ok(next.phrases.every((p) => p.y === 672))
    assert.match(withText.stderr, /own y or accent/)
    assert.equal(readFileSync(planPath, 'utf8'), original)
    assert.notEqual(run('words.json', '--out', 'next.json').status, 0, '--out never overwrites')
    assert.notEqual(run('words.json', '--out', 'x.json', '--write').status, 0)
    assert.notEqual(run('words.json', '--max-words', '4').status, 0)
    const write = run('words.json', '--text', 'clean.txt', '--write')
    assert.equal(write.status, 0, write.stderr)
    const replaced = JSON.parse(readFileSync(planPath, 'utf8'))
    assert.equal(replaced.phrases.map((p) => p.text).join(' '), line)
    validate(replaced, ['a'])
    assert.ok(!existsSync(join(dir, 'assets', 'timing.json.' + write.pid + '.tmp')))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
