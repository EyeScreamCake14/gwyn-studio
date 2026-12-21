#!/usr/bin/env node
// Word timings become short caption cards for assets/timing.json `phrases`.
// Each card holds 1–3 words. A word joins the open card while it starts within `window` ms of the
// card's first word; otherwise, or once the card is full, it opens the next card. A card stays on
// screen until the next one starts; the last one until its final word ends plus `hold` frames.
// Card texts are whitespace tokens of the clean transcript, so the joined phrases equal it exactly.
// Pure functions of their inputs: no clock, no randomness, no file access outside the CLI.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { extname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { validate } from './src/rules.js'

export const CAPTION_DEFAULTS = Object.freeze({ window: 200, maxWords: 3, maxChars: 18, hold: 6, at: 0 })
const fail = (msg) => {
  throw Error(msg)
}
const clean = (s) => s.replace(/\s+/g, ' ').trim()
const tagged = (s) => /\[[^\]]*\]/.test(s)
const num = (...v) => v.find((x) => typeof x === 'number' && Number.isFinite(x))
// Letters and digits only, case and accents folded, so "Don't," matches "dont" and "shingō" matches "shingo".
const fold = (ch) =>
  [...ch.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()].filter((k) => /[\p{L}\p{N}]/u.test(k))

// A timed stream is one character per entry with its start and end in seconds (NaN when untimed).
function stream() {
  const s = { chars: [], start: [], end: [] }
  s.add = (text, a, b) => {
    for (const ch of text) s.chars.push(ch), s.start.push(a), s.end.push(b)
  }
  return s
}
function fromWords(list, secs) {
  const s = stream(),
    items = list.map((w) => ({
      text: String(w?.word ?? w?.text ?? w?.w ?? ''),
      type: w?.type,
      ...secs(w),
    })),
    raw = items.some((w) => /^\s/.test(w.text))
  for (const [i, w] of items.entries()) {
    if (w.type === 'audio_event') continue
    if (!raw && i) s.add(' ', NaN, NaN)
    if (!w.text.trim()) {
      s.add(' ', NaN, NaN)
      continue
    }
    if (Number.isFinite(w.start) && Number.isFinite(w.end) && (w.start < 0 || w.end < w.start))
      fail('Word ' + (i + 1) + ' "' + w.text.trim() + '" has an invalid time')
    s.add(w.text, w.start, w.end)
  }
  return s
}
const seconds = (w) => {
  const ms = [w?.startMs, w?.endMs].every(Number.isFinite)
  return ms
    ? { start: w.startMs / 1000, end: w.endMs / 1000 }
    : { start: num(w?.start, w?.s), end: num(w?.end, w?.e) }
}
// ElevenLabs alignment: parallel arrays, or a list of {text,start,end} from forced alignment.
function fromCharacters(a) {
  const s = stream(),
    { characters: c } = a
  if (c.every((x) => typeof x === 'string')) {
    const { character_start_times_seconds: b, character_end_times_seconds: e } = a
    if (b?.length !== c.length || e?.length !== c.length)
      fail('ElevenLabs alignment needs equal characters, start and end arrays')
    c.forEach((ch, i) => s.add(ch, b[i], e[i]))
  } else c.forEach((x) => s.add(String(x?.text ?? x?.character ?? ''), num(x?.start), num(x?.end)))
  return s
}

// Supported word files, detected by shape:
// · ElevenLabs text-to-speech with timestamps ({alignment}), the same fields at the root,
//   forced alignment ({characters:[{text,start,end}], words}) and speech-to-text ({words:[{text,type,start,end}]})
// · faster-whisper / openai-whisper / WhisperX JSON (segments[].words[] or word_segments)
// · the classic path's aligned plan (scenes[].words[] in frames at the plan's fps, normally 24)
// · a flat list of {word|text|w, start|s, end|e} in seconds or {text, startMs, endMs}
export function readTimings(data) {
  const warnings = [],
    isChars = (a) => Array.isArray(a?.characters) && a.characters.length > 0
  let format, s, text
  if (isChars(data?.alignment) || isChars(data)) {
    format = 'elevenlabs'
    s = fromCharacters(isChars(data.alignment) ? data.alignment : data)
  } else if (isChars(data?.normalized_alignment)) {
    format = 'elevenlabs'
    s = fromCharacters(data.normalized_alignment)
    warnings.push('Only normalized_alignment was supplied: numbers and symbols may be spelled out')
  } else if (Array.isArray(data?.segments) && data.segments.some((g) => Array.isArray(g?.words))) {
    format = 'whisper'
    s = fromWords(
      data.segments.flatMap((g) => g?.words ?? []),
      seconds,
    )
  } else if (Array.isArray(data?.word_segments)) {
    format = 'whisper'
    s = fromWords(data.word_segments, seconds)
  } else if (Array.isArray(data?.scenes) && data.scenes.some((sc) => Array.isArray(sc?.words))) {
    format = 'classic'
    const fps = data.fps ?? 24
    if (!(fps > 0)) fail('The classic plan has an invalid fps')
    if (data.scenes.some((sc) => !sc?.words?.length)) fail('Align every scene of the classic plan first')
    s = fromWords(
      data.scenes.flatMap((sc) => sc.words),
      (w) => ({ start: w.start / fps, end: w.end / fps }),
    )
    if (data.scenes.every((sc) => typeof sc.line === 'string'))
      text = data.scenes.map((sc) => sc.line).join(' ')
    if (data.alignmentReviewed !== true)
      warnings.push('The classic alignment is not marked alignmentReviewed: check each phrase')
  } else if (Array.isArray(data?.words) || Array.isArray(data)) {
    format = 'words'
    s = fromWords(Array.isArray(data) ? data : data.words, seconds)
  } else
    fail(
      'Supply ElevenLabs timestamps, Whisper JSON (segments[].words), a classic aligned plan or a list of {word,start,end}',
    )
  // Performance tags such as [whispers] are never spoken text. Drop them with their timings.
  const kept = stream()
  let depth = 0
  for (const [i, ch] of s.chars.entries()) {
    if (ch === '[') depth++
    else if (ch === ']' && depth) depth--
    else if (!depth) kept.add(ch, s.start[i], s.end[i])
  }
  if (depth) fail('The word file has an unclosed [ tag')
  const spoken = clean(kept.chars.join(''))
  if (!spoken) fail('The word file has no words')
  return {
    format,
    stream: kept,
    text: text === undefined ? spoken : clean(text.replace(/\[[^\]]*\]/g, ' ')),
    warnings,
  }
}

// Map each transcript letter to a timed letter. Identical letter sequences map one to one;
// otherwise a minimal edit alignment anchors substituted letters and leaves inserted ones untimed.
function align(a, b) {
  const map = new Int32Array(a.length).fill(-1),
    exact = new Uint8Array(a.length)
  let p = 0,
    q = 0
  while (p < a.length && p < b.length && a[p] === b[p]) (map[p] = p), (exact[p] = 1), p++
  while (q < a.length - p && q < b.length - p && a[a.length - 1 - q] === b[b.length - 1 - q]) {
    map[a.length - 1 - q] = b.length - 1 - q
    exact[a.length - 1 - q] = 1
    q++
  }
  const n = a.length - p - q,
    m = b.length - p - q,
    w = m + 1
  if (!n && !m) return { map, exact, edits: 0 }
  if ((n + 1) * w > 4e7)
    fail('The transcript and the word file differ too much to align. Check the files belong together')
  const back = new Uint8Array((n + 1) * w)
  let prev = Int32Array.from({ length: w }, (_, j) => j),
    cur = new Int32Array(w)
  back.fill(2, 1, w)
  for (let i = 1; i <= n; i++) {
    cur[0] = i
    back[i * w] = 1
    for (let j = 1; j <= m; j++) {
      const d = prev[j - 1] + (a[p + i - 1] === b[p + j - 1] ? 0 : 1),
        u = prev[j] + 1,
        l = cur[j - 1] + 1
      ;[cur[j], back[i * w + j]] = d <= u && d <= l ? [d, 0] : u <= l ? [u, 1] : [l, 2]
    }
    ;[prev, cur] = [cur, prev]
  }
  const edits = prev[m]
  for (let i = n, j = m; i || j; ) {
    const k = back[i * w + j]
    if (k === 0) {
      map[p + i - 1] = p + j - 1
      exact[p + i - 1] = +(a[p + i - 1] === b[p + j - 1])
      i--, j--
    } else if (k === 1) i--
    else j--
  }
  return { map, exact, edits }
}

// Timed words for the transcript: one entry per whitespace token that has letters or digits.
// Punctuation-only tokens ("—", "...") ride with the previous word, or the next one at the start.
export function timeWords(timings, transcript = timings.text) {
  const tokens = clean(transcript).split(' ').filter(Boolean),
    keys = [],
    units = []
  let lead = []
  for (const t of tokens) {
    const k = fold(t)
    if (!k.length) {
      if (units.length) units.at(-1).text += ' ' + t
      else lead.push(t)
      continue
    }
    units.push({ text: [...lead, t].join(' '), first: keys.length, n: k.length })
    lead = []
    keys.push(...k)
  }
  if (!units.length) fail('The transcript has no words')
  if (lead.length) units.at(-1).text += ' ' + lead.join(' ')
  const s = timings.stream,
    tk = [],
    at = []
  s.chars.forEach((ch, i) => fold(ch).forEach((k) => (tk.push(k), at.push(i))))
  const { map, exact, edits } = align(keys, tk),
    warnings = []
  if (edits > 0.25 * Math.max(keys.length, tk.length))
    fail(
      'The transcript and the word file differ in ' +
        Math.round((100 * edits) / Math.max(keys.length, tk.length)) +
        '% of letters. Check that the word file belongs to this recording and transcript',
    )
  const changed = []
  for (const u of units) {
    let start = Infinity,
      end = -Infinity,
      same = true
    for (let i = u.first; i < u.first + u.n; i++) {
      same &&= !!exact[i]
      if (map[i] < 0) continue
      const c = at[map[i]]
      if (Number.isFinite(s.start[c])) start = Math.min(start, s.start[c])
      if (Number.isFinite(s.end[c])) end = Math.max(end, s.end[c])
    }
    if (!same) changed.push(u.text)
    u.start = Number.isFinite(start) ? start : null
    u.end = Number.isFinite(end) ? Math.max(end, start) : null
  }
  // Untimed words borrow the neighbouring times; starts never run backwards.
  for (const [i, u] of units.entries()) {
    if (u.start === null) {
      const next = units.slice(i + 1).find((v) => v.start !== null)?.start
      u.start = units[i - 1]?.end ?? next ?? 0
      u.end = Math.max(u.start, next ?? u.start)
    }
    u.start = Math.max(u.start, units[i - 1]?.start ?? 0)
    u.end = Math.max(u.end, u.start)
  }
  if (changed.length)
    warnings.push(
      changed.length +
        ' word(s) differ from the word file, so their times are estimated: ' +
        changed.slice(0, 10).join(', ') +
        (changed.length > 10 ? ', …' : ''),
    )
  return { words: units.map(({ text, start, end }) => ({ text, start, end })), warnings }
}

// Cards in frames. `at` is the film frame where the recording starts.
export function chunkWords(words, options = {}) {
  const o = { ...CAPTION_DEFAULTS, fps: 30, ...options },
    n = o.durationInFrames
  if (!(o.fps > 0)) fail('fps must be positive')
  if (!Number.isSafeInteger(n) || n < 1) fail('Supply durationInFrames')
  if (!(Number.isFinite(o.window) && o.window >= 0 && o.window <= 2000)) fail('window must be 0–2000 ms')
  if (![1, 2, 3].includes(o.maxWords)) fail('maxWords must be 1, 2 or 3')
  if (!(Number.isInteger(o.maxChars) && o.maxChars >= 0))
    fail('maxChars must be a whole number (0 turns it off)')
  if (!(Number.isInteger(o.hold) && o.hold >= 0 && o.hold <= 90)) fail('hold must be 0–90 frames')
  if (!(Number.isInteger(o.at) && o.at >= 0 && o.at < n)) fail('at must be a frame inside the film')
  if (o.y !== undefined && !(Number.isFinite(o.y) && o.y >= 60 && o.y <= 868)) fail('y must be 60–868')
  if (!Number.isInteger(o.lead ?? 0) || Math.abs(o.lead ?? 0) > 90) fail('lead must be -90 to 90 frames')
  if (!Number.isFinite(o.gap ?? 0) || (o.gap ?? 0) < 0) fail('gap must be nonnegative ms')
  if (o.pairs !== undefined && typeof o.pairs !== 'boolean') fail('pairs must be boolean')
  if (!words.length) return []
  const cards = []
  for (const w of words) {
    const c = cards.at(-1)
    if (
      !c ||
      c.words.length >= o.maxWords ||
      (o.pairs
        ? c.words.length > 1 ||
          c.words[0].length > 5 ||
          w.text.length > 5 ||
          /\p{P}$/u.test(c.words[0]) ||
          (w.start - c.start) * 1000 > o.window + 1e-6
        : (w.start - c.start) * 1000 > o.window + 1e-6) ||
      (o.maxChars && c.words.join(' ').length + 1 + w.text.length > o.maxChars)
    )
      cards.push({ start: w.start, end: w.end, words: [w.text] })
    else c.words.push(w.text), (c.end = Math.max(c.end, w.end))
  }
  // A small epsilon keeps 0.3 s × 30 on frame 9, not 8.
  const frame = (t) => o.at + Math.floor(t * o.fps + 1e-6)
  let last = -1
  const starts = cards.map((c) => (last = Math.max(frame(c.start) - (o.lead ?? 0), last + 1)))
  if (starts.at(-1) >= n)
    fail(
      'Caption "' +
        cards.at(-1).words.join(' ') +
        '" starts at frame ' +
        starts.at(-1) +
        ', after durationInFrames ' +
        n,
    )
  return cards.map((c, i) => ({
    start: starts[i],
    end:
      i + 1 < cards.length && !(o.gap !== undefined && (cards[i + 1].start - c.end) * 1000 >= o.gap)
        ? starts[i + 1]
        : Math.min(
            starts[i + 1] ?? n,
            Math.max(starts[i] + 1, o.at + Math.ceil(c.end * o.fps - 1e-6) + o.hold),
          ),
    text: c.words.join(' '),
    ...(o.y === undefined ? {} : { y: o.y }),
  }))
}

// The plan's clean transcript: proof.words in a factual plan, else the supplied text, else the word file's text.
export function captionPlan(plan, data, options = {}) {
  const { text, ...rest } = options,
    timings = readTimings(data),
    warnings = [...timings.warnings],
    words = plan.proof?.words
  if (plan.proof && options.y !== undefined && !(options.y >= 128 && options.y <= 650))
    fail('A factual plan docks captions at y 128–650, clear of the Shorts UI')
  for (const [name, t] of [
    ['proof.words', words],
    ['The clean text', text],
  ])
    if (typeof t === 'string' && tagged(t)) fail(name + ' contains a [tag]. Use the clean transcript')
  if (typeof words === 'string' && words.trim() && text !== undefined && clean(text) !== clean(words))
    fail('The clean text differs from proof.words')
  const transcript = typeof words === 'string' && words.trim() ? words : (text ?? timings.text),
    timed = timeWords(timings, transcript)
  warnings.push(...timed.warnings)
  if (plan.proof && !(typeof words === 'string' && words.trim()) && plan.captions !== false)
    warnings.push('proof.words is empty: paste the clean transcript there before npm run check')
  if (plan.captions === false) warnings.push('This plan has captions false, so the cards will not be drawn')
  const phrases = chunkWords(timed.words, {
    ...rest,
    fps: plan.fps ?? 30,
    durationInFrames: plan.durationInFrames,
  })
  return {
    plan: { ...plan, phrases },
    phrases,
    transcript: clean(transcript),
    format: timings.format,
    warnings,
  }
}

// A transcript file: plain text, or a story JSON whose scenes[].line form the clean narration.
const readText = (path) => {
  const input = readFileSync(path, 'utf8').replace(/^\uFEFF/, '')
  return extname(path).toLowerCase() === '.json'
    ? JSON.parse(input)
        .scenes.map((s) => s.line)
        .join(' ')
    : input
}
const usage =
  'Usage: node captions.mjs WORDS.json [PLAN.json] [--text CLEAN.txt] [--at FRAME] [--y DOCK]\n' +
  '  [--pairs] [--lead FRAMES] [--gap MS] [--window MS] [--max-words 1-3] [--max-chars N] [--hold FRAMES] [--out NEW.json | --write]\n' +
  'PLAN defaults to assets/timing.json. Without --out or --write the phrases are printed as JSON.'
export function cli(argv) {
  const pos = [],
    o = {},
    flags = {
      '--at': 'at',
      '--y': 'y',
      '--window': 'window',
      '--max-words': 'maxWords',
      '--max-chars': 'maxChars',
      '--lead': 'lead',
      '--gap': 'gap',
      '--hold': 'hold',
    }
  let out, write, text
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--pairs') o.pairs = true
    else if (a === '--write') write = true
    else if (a === '--out' || a === '--text') {
      if (!argv[i + 1]) fail(usage)
      ;(a === '--out' ? (v) => (out = v) : (v) => (text = v))(argv[++i])
    } else if (flags[a]) {
      const v = Number(argv[++i])
      if (!Number.isFinite(v)) fail(a + ' needs a number')
      o[flags[a]] = v
    } else if (a.startsWith('--') || pos.length === 2) fail(usage)
    else pos.push(a)
  }
  const [wordsPath, planPath = 'assets/timing.json'] = pos
  if (!wordsPath || (out && write)) fail(usage)
  if (out && existsSync(out)) fail(out + ' exists. Choose a new name')
  const plan = JSON.parse(readFileSync(planPath, 'utf8')),
    r = captionPlan(plan, JSON.parse(readFileSync(wordsPath, 'utf8')), {
      ...o,
      ...(text === undefined ? {} : { text: readText(text) }),
    })
  try {
    validate(
      r.plan,
      r.plan.scenes.map((s) => s.shot),
    )
  } catch (e) {
    r.warnings.push('npm run check will still fail: ' + e.message)
  }
  const count = (p) => p.text.split(' ').filter((t) => fold(t).length).length,
    sizes = [1, 2, 3].map((k) => r.phrases.filter((p) => count(p) === k).length),
    held = r.phrases.map((p) => p.end - p.start).sort((a, b) => a - b)
  console.error(
    r.phrases.length +
      ' cards from ' +
      r.format +
      ' timings · median ' +
      held[held.length >> 1] +
      ' f · ' +
      sizes.join('/') +
      ' cards of 1/2/3 words',
  )
  const kept = (plan.phrases ?? []).filter((p) => p.y !== undefined || p.accent).length
  if ((out || write) && kept) r.warnings.push(kept + ' replaced phrase(s) had their own y or accent')
  for (const w of r.warnings) console.error('Check · ' + w)
  const json = JSON.stringify(r.plan, null, 2) + '\n'
  if (out) writeFileSync(out, json, { flag: 'wx' })
  else if (write) {
    const temp = planPath + '.' + process.pid + '.tmp'
    writeFileSync(temp, json, { flag: 'wx' })
    renameSync(temp, planPath)
  } else console.log(JSON.stringify(r.phrases, null, 2))
  if (out || write) console.error('Wrote ' + r.phrases.length + ' phrases to ' + (out ?? planPath))
  return r
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    cli(process.argv.slice(2))
  } catch (e) {
    console.error(e.message)
    process.exitCode = 1
  }
}
