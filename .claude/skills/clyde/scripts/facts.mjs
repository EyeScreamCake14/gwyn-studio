#!/usr/bin/env node
// Local, offline Step 1 board and provisional Step 2 handoff. No network or speech generation.
import { readFileSync, writeFileSync } from 'node:fs'
import { isMain } from './is-main.mjs'

const fps = 30
const perStory = 'per-story'
const labels = ['Hook', 'Complication', 'Payoff']
const beatNames = ['opening', 'test', 'result']
const types = { event: 'Documented event', explanation: 'Illustrated explanation' }
// Funny Clyde: the comic fields of a pitch, in board order. See references/funny-clyde.md.
const funnyText = ['wrongGuess', 'clue', 'gesture', 'lastLine', 'loop']
const funnyLabels = {
  wrongGuess: 'Wrong guess',
  clue: 'Clue',
  gesture: 'Recurring gesture',
  lastLine: 'Last line',
  loop: 'Loop',
}

function requireThat(pass, message) {
  if (!pass) throw new Error(message)
}
function durationCheck(n) {
  requireThat(
    Number.isSafeInteger(n) && n >= 3 && Number.isSafeInteger(n * fps),
    'Set duration to whole seconds with at least one second per beat',
  )
}
function text(s, where) {
  const blank = /^(?:n\/a|pending|unknown|untitled|(?:idea|story|title|source)\s*#?\d+)$/iu
  requireThat(
    typeof s === 'string' &&
      /[\p{L}\p{N}]/u.test(s) &&
      !blank.test(s.trim()) &&
      !/\b(?:todo|tbd|placeholder|lorem ipsum|fill me|insert here)\b|^\s*<[^>]+>\s*$/i.test(s),
    where + ' needs specific text. Replace any placeholder.',
  )
}
function sourceKey(raw, where) {
  let u
  try {
    u = new URL(raw)
  } catch {
    /* Give the author the source location below. */
  }
  requireThat(
    typeof raw === 'string' &&
      /^https?:\/\//i.test(raw) &&
      !/\s/.test(raw) &&
      u &&
      !u.username &&
      !u.password &&
      u.hostname.includes('.') &&
      !/(?:^|\.)(?:example\.(?:org|com|net)|example|invalid|localhost|test)$/i.test(u.hostname),
    where + ' needs a direct public HTTP(S) URL for the supporting page',
  )
  // A link to a different paragraph on the same page is still one source.
  for (const key of [...u.searchParams.keys()]) {
    if (/^(utm_.*|fbclid|gclid)$/i.test(key)) u.searchParams.delete(key)
  }
  u.searchParams.sort()
  return u.host.replace(/^www\./, '') + u.pathname.replace(/\/+$/, '') + u.search
}

function checkFocus(focus) {
  requireThat(focus === 'japan' || focus === 'general', 'Board focus must be japan or general')
}
function checkFormat(format, who) {
  requireThat(format === 'standard' || format === 'funny', who + ' format must be standard or funny')
}
// A pitch's own format wins over the board's. Boards saved before 3.7.0 have neither.
function formatOf(board, idea) {
  return idea?.format === undefined ? (board?.format ?? 'standard') : idea.format
}
function checkFunny(funny, duration, where) {
  requireThat(
    funny !== null && typeof funny === 'object' && !Array.isArray(funny),
    where + 'needs a funny record for Funny Clyde',
  )
  for (const key of funnyText) text(funny[key], where + 'funny ' + key)
  requireThat(
    Array.isArray(funny.gags) && funny.gags.length >= 3,
    where + 'needs at least 3 funny gags, each tied to the fact it carries',
  )
  for (const [k, gag] of funny.gags.entries()) {
    const at = where + 'funny gag ' + (k + 1) + ' '
    requireThat(
      Number.isSafeInteger(gag?.at) && gag.at >= 0 && gag.at < duration,
      at + 'must start at a whole second from 0 to ' + (duration - 1),
    )
    text(gag.gag, at + 'gag')
    text(gag.fact, at + 'fact')
  }
}

// type is the story type from Step 1: standard (Photorealistic), funny (Funny Clyde) or ricks (Ricks).
// Ricks is saved as look and Funny Clyde as format, so boards from before 3.7.0 read as Photorealistic.
export function newBoard(duration = perStory, focus = 'japan', type = 'standard') {
  const adaptive = duration === perStory
  if (!adaptive) durationCheck(duration)
  checkFocus(focus)
  requireThat(
    type === 'standard' || type === 'funny' || type === 'ricks',
    'Board format must be standard or funny, or the story type ricks',
  )
  const look = type === 'ricks' ? 'ricks' : undefined
  const format = look ? 'standard' : type
  const japan = focus === 'japan'
  const funny = format === 'funny'
  const ideas = Array.from({ length: 10 }, (_, i) => {
    // A blank idea has no timing yet. Keep the original starter splits for fixed briefs.
    const cuts = adaptive
      ? [0, null, null, null]
      : [
          0,
          Math.max(1, Math.round((duration * (4 + (i % 4))) / 65)),
          Math.min(duration - 1, Math.round((duration * (47 + (i % 6))) / 65)),
          duration,
        ]
    const source = () => ({
      publisher: '',
      url: '',
      claim: '',
      role: 'mechanism',
      ...(japan ? { locator: '' } : {}),
    })
    return {
      id: i + 1,
      title: '',
      kind: 'explanation',
      ...(adaptive ? { duration: null, timingReason: '' } : {}),
      ...(japan ? { japan: { scope: '', period: '' } } : {}),
      ...(japan || look ? { recommendation: '' } : {}),
      opening: '',
      mystery: '',
      beats: labels.map((_, j) => ({ start: cuts[j], end: cuts[j + 1], action: '' })),
      reveal: '',
      animation: '',
      replay: '',
      ...(funny
        ? {
            funny: {
              wrongGuess: '',
              clue: '',
              gesture: '',
              gags: [0, 1, 2].map(() => ({ at: null, gag: '', fact: '' })),
              lastLine: '',
              loop: '',
            },
          }
        : {}),
      sources: japan ? [source(), source()] : [source()],
    }
  })
  return { ...(look ? { look } : {}), focus, ...(funny ? { format } : {}), duration, top: [], ideas }
}

export function checkBoard(board) {
  // Saved boards from before 3.6.1 have no focus field.
  const { duration: shared, top, ideas, focus = 'general', look } = board ?? {}
  const adaptive = shared === perStory
  if (!adaptive) durationCheck(shared)
  checkFocus(focus)
  requireThat(look === undefined || look === 'ricks', 'Board look must be ricks, or left out for photorealistic')
  checkFormat(board.format === undefined ? 'standard' : board.format, 'Board')
  requireThat(!look || board.format === undefined || board.format === 'standard', 'Funny Clyde format is on a Ricks board, which is already comic. Leave it out')
  const japan = focus === 'japan'
  requireThat(Array.isArray(ideas) && ideas.length === 10, 'Supply exactly 10 ideas')
  const ids = new Set(),
    titles = new Set()
  for (const [i, idea] of ideas.entries()) {
    const { id, kind, beats, sources } = idea ?? {}
    requireThat(
      Number.isInteger(id) && id >= 1 && id <= 10 && !ids.has(id),
      'Row ' + (i + 1) + ' needs a unique integer id 1–10',
    )
    ids.add(id)
    const where = 'Idea ' + id + ' '
    for (const key of ['title', 'opening', 'mystery', 'reveal', 'animation', 'replay']) {
      text(idea[key], where + key)
    }
    const title = idea.title
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '')
    requireThat(!titles.has(title), where + 'needs a distinct title')
    titles.add(title)
    requireThat(kind === 'event' || kind === 'explanation', where + 'kind must be event or explanation')
    if (japan) {
      text(idea.japan?.scope, where + 'Japan scope')
      requireThat(
        !/^(?:japan|日本|日本国)$/iu.test(idea.japan.scope.trim()),
        where + 'scope needs a specific place, institution or national rule',
      )
      text(idea.japan?.period, where + 'Japan period')
    }
    const duration = adaptive ? idea.duration : shared
    if (adaptive) {
      requireThat(
        Number.isInteger(duration) && duration >= 40 && duration <= 120,
        where + 'duration must be 40–120 whole seconds',
      )
      text(idea.timingReason, where + 'timingReason')
    }
    requireThat(Array.isArray(beats) && beats.length === 3, where + 'needs exactly 3 beats')
    let last = 0
    for (const [j, beat] of beats.entries()) {
      const { start, end, action } = beat ?? {}
      const at = where + labels[j]
      requireThat(start === last, at + ' must start at ' + last + ' seconds')
      requireThat(
        Number.isSafeInteger(end) && end > start && end <= duration,
        at + ' must end at a whole second after ' + start + ' and at or before ' + duration,
      )
      text(action, at + ' action')
      last = end
    }
    requireThat(last === duration, where + 'payoff must end at ' + duration + ' seconds')
    const format = formatOf(board, idea)
    checkFormat(format, 'Idea ' + id)
    requireThat(!look || format === 'standard', 'Idea ' + id + ' is on a Ricks board, which is already comic. Leave out Funny Clyde')
    if (format === 'funny') checkFunny(idea.funny, duration, where)
    requireThat(Array.isArray(sources) && sources.length > 0, where + 'needs supporting sources')
    if (japan)
      requireThat(
        sources.length >= 2,
        where + 'needs at least two distinct source pages for the Japan fact and its explanation',
      )
    const roles = new Set(),
      seen = new Set()
    for (const [j, source] of sources.entries()) {
      const at = where + 'source ' + (j + 1) + ' '
      const { publisher, url, claim, role } = source ?? {}
      text(publisher, at + 'publisher')
      text(claim, at + 'claim')
      if (japan) text(source.locator, at + 'locator')
      requireThat(role === 'mechanism' || role === 'event', at + 'role must be mechanism or event')
      const key = sourceKey(url, at + 'url')
      requireThat(
        !seen.has(key),
        at + 'reuses a page. Combine related claims and independently source the mechanism and event.',
      )
      roles.add(role)
      seen.add(key)
    }
    requireThat(roles.has('mechanism'), where + 'needs a mechanism source')
    if (kind === 'event') requireThat(roles.has('event'), where + 'needs a separate event source')
    else
      requireThat(
        !roles.has('event'),
        where + 'cites an event. Use kind event or remove the historical claim.',
      )
  }
  requireThat(
    Array.isArray(top) && top.length === 3 && new Set(top).size === 3 && top.every((id) => ids.has(id)),
    'Rank three different idea IDs in top, strongest first',
  )
  if (japan || look) {
    for (const id of top)
      text(ideas.find((row) => row.id === id).recommendation, 'Idea ' + id + ' recommendation')
  }
  return board
}

const stamp = (n) => Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')
const md = (s) =>
  s
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/([\\*_[\]`|~])/g, '\\$1')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')

export function renderBoard(input) {
  const { duration, top, ideas, focus, look } = checkBoard(input)
  const japan = focus === 'japan'
  const ricks = look === 'ricks'
  const adaptive = duration === perStory
  const runtime = (row) => (adaptive ? ' · ' + stamp(row.duration) : '')
  const funny = (row) => formatOf(input, row) === 'funny'
  const lines = [
    (ricks ? '# CLYDE · Ten Ricks stories' : japan ? '# CLYDE · Ten facts about Japan' : '# CLYDE · Ten factual stories') +
      (input.format === 'funny' ? ' · Funny Clyde' : ''),
    '',
    adaptive
      ? 'Each title shows the estimated runtime for that story.'
      : 'Each outline runs ' + stamp(duration) + '.',
    '',
    '## Top three',
    '',
  ]
  for (const [i, id] of top.entries()) {
    const row = ideas.find((item) => item.id === id)
    const { title, recommendation } = row
    lines.push(
      i +
        1 +
        '. [#' +
        id +
        ' · ' +
        md(title) +
        '](#story-' +
        id +
        ')' +
        runtime(row) +
        (japan || ricks ? ' — ' + md(recommendation) : ''),
    )
  }
  for (const row of [...ideas].sort((a, b) => a.id - b.id)) {
    lines.push(
      '',
      '<a id="story-' + row.id + '"></a>',
      '',
      '## ' + row.id + '. [' + md(row.title) + '](<' + new URL(row.sources[0].url).href + '>)' + runtime(row),
      '',
      '*' +
        (ricks && row.kind === 'explanation' ? 'Comic fable around a true idea' : types[row.kind]) +
        (funny(row) ? ' · Funny Clyde' : '') +
        '*',
      '',
      ...(adaptive ? ['**Why this length**  ' + md(row.timingReason), ''] : []),
      ...(japan ? ['**Scope**  ' + md(row.japan.scope) + ' · ' + md(row.japan.period), ''] : []),
      '**Opening shot**  ' + md(row.opening),
      '',
      '**Mystery**  ' + md(row.mystery),
      '',
    )
    row.beats.forEach(({ start, end, action }, j) => {
      lines.push(
        '- **' +
          labels[j] +
          ' · ' +
          stamp(start) +
          '–' +
          stamp(end) +
          ' (' +
          (end - start) +
          ' s)**  ' +
          md(action),
      )
    })
    lines.push(
      '',
      '**Reveal**  ' + md(row.reveal),
      '',
      '**Animation**  ' + md(row.animation),
      '',
      '**On replay**  ' + md(row.replay),
      '',
    )
    if (funny(row)) {
      const { gags } = row.funny
      for (const key of funnyText.slice(0, 3)) lines.push('**' + funnyLabels[key] + '**  ' + md(row.funny[key]), '')
      lines.push('**Gags**', '')
      for (const { at, gag, fact } of gags) lines.push('- **' + stamp(at) + '**  ' + md(gag) + ' · *carries* ' + md(fact))
      lines.push('')
      for (const key of funnyText.slice(3)) lines.push('**' + funnyLabels[key] + '**  ' + md(row.funny[key]), '')
    }
    lines.push('### Evidence', '')
    for (const src of row.sources) {
      lines.push(
        '- [' +
          md(src.publisher) +
          '](<' +
          new URL(src.url).href +
          '>) · ' +
          src.role +
          ' · ' +
          md(src.claim) +
          (japan ? ' · ' + md(src.locator) : ''),
      )
    }
  }
  lines.push('', 'Choose a story by number or title to develop the script.', '')
  return lines.join('\n')
}

export function selectIdea(input, id) {
  const { duration: shared, ideas, look } = checkBoard(input)
  const row = ideas.find((item) => item.id === id)
  requireThat(row, 'Choose a listed integer ID 1–10')
  const duration = shared === perStory ? row.duration : shared
  const funny = formatOf(input, row) === 'funny'
  const delivery = [
    'Curious and direct. Start on the odd detail.',
    'Let the audience predict the outcome. Pause for the test.',
    'Let the result land, then return to the opening detail.',
  ]
  const cameras = [
    'Show the clue and its stakes together on frame 0. ' + row.opening,
    row.animation + ' Move only to reveal new information. Hold the comparison at a fixed scale.',
    'Match the test angle. Hold on the consequence, then revisit the clue. ' + row.replay,
  ]
  const sounds = [
    'Start with the action. Leave space for the opening words.',
    'Keep the bed quiet and steady. Let the spoken phrase lead the change of view.',
    'Align the accent with contact. Keep the last words clear.',
  ]
  const tests = [
    row.mystery,
    'Watch the comparison muted. Can you see which condition changed?',
    'Confirm the result on screen. ' + row.reveal + ' Revisit the clue. ' + row.replay,
  ]
  return {
    status:
      'Provisional. Recheck the evidence, write the narration and retime every cue to the approved take.',
    id,
    ...(look ? { look } : {}),
    ...(shared === perStory ? { duration, timingReason: row.timingReason } : {}),
    ...(input.focus === 'japan' ? { focus: 'japan', japan: { ...row.japan } } : {}),
    // The comic plan travels in direction.json for the script, outside the proof and the timing.
    ...(funny ? { format: 'funny', funny: structuredClone(row.funny) } : {}),
    // Editorial guidance travels in direction.json, outside the factual proof and the spoken copy.
    directionReference: {
      name: 'Ricks Clips',
      channel: 'https://www.youtube.com/@RicksClips3000',
      sample: 'https://www.youtube.com/shorts/PLe2Gu3FDuA',
      edit: 'Try centring the edit about five frames after the clause starts at 30 fps. Keep the proof clear of the transition.',
      captions: 'Time short cards to the take. Keep faces, hands and the clue clear.',
    },
    kind: row.kind,
    title: row.title,
    mystery: row.mystery,
    reveal: row.reveal,
    depiction:
      row.kind === 'event'
        ? 'Separate documented events from reconstructions. Check every historical quote, date and person.'
        : 'Present the test as an illustration. Do not imply that a staged incident happened.',
    evidence: row.sources.map((source, i) => ({
      id: 'source-' + (i + 1),
      ...source,
      status: 'pending review',
      passage: '',
      checkedOn: '',
      limits: '',
      shots: [],
    })),
    recheck: [
      ...(input.focus === 'japan'
        ? [
            'Recheck the Japanese names, dates and geography. Keep the claim within the documented scope and period.',
          ]
        : []),
      'Read each original source. Match claims to passages and shot IDs. Verify the mechanism independently of the incident.',
      'Check quantities, units, variants and period details. Label reconstructions and remove unsupported specifics.',
      'Link maps on first mention and verify models, geometry and usage rights against their records.',
      'Split beats into actual shots. Check action, framing, continuity, contact, captions, sound and both mobile and master exports.',
      ...(funny
        ? [
            'Funny Clyde: tie every gag except the wrong guess to a sourced fact. Keep the wrong guess claim-free, never confirmed, never denied with an unsourced claim, and tagged as an illustration. Keep a story standard if anyone was killed or injured in it or in the event that caused it or that it is part of (an earthquake, tsunami, storm, sinking, fire, crash or war), even when the featured train and its passengers were unharmed. Never make a real person, operator or company the butt.',
          ]
        : []),
    ],
    performance: {
      narrator: look === 'ricks' ? 'One exaggerated storyteller who also plays the characters' : 'Joel',
      perspective: 'third person',
      characterVoices: [],
      beats: beatNames.map((shot, j) => ({ shot, direction: delivery[j], line: '' })),
    },
    timing: {
      title: row.title,
      fps,
      durationInFrames: duration * fps,
      throughline: row.mystery + ' ' + row.reveal,
      continuity: 'Opening image — ' + row.opening + ' Returning detail — ' + row.replay,
      scenes: row.beats.map(({ start, action }, j) => ({
        shot: beatNames[j],
        cut: start * fps,
        transitionIn: 'cut',
        action,
        camera: cameras[j],
        sound: sounds[j],
        verify: tests[j],
      })),
      phrases: [],
      review: row.beats.map(({ start, end }, j) => ({
        start: start * fps,
        end: end * fps,
        reason: tests[j],
      })),
    },
  }
}

export function runFacts([op, file, ...args], log = console.log) {
  const usage =
    'Use facts.mjs init FILE [SECONDS] [--general] [--funny] | init FILE [SECONDS] --ricks | check FILE | board FILE OUTPUT.md | select FILE ID OUTPUT.json'
  // Each init flag may follow the seconds once, in any order. --ricks stands alone: a Ricks board is general and not Funny Clyde.
  const flags = new Set()
  while (op === 'init' && ['--general', '--funny', '--ricks'].includes(args.at(-1)) && !flags.has(args.at(-1)))
    flags.add(args.pop())
  requireThat(!flags.has('--ricks') || flags.size === 1, usage)
  requireThat(
    file &&
      !file.startsWith('--') &&
      (op === 'init'
        ? args.length <= 1 && !String(args[0]).startsWith('--')
        : (op === 'check' && !args.length) ||
          (op === 'board' && args.length === 1) ||
          (op === 'select' && args.length === 2 && /^(?:[1-9]|10)$/.test(args[0]))),
    usage,
  )
  const save = (path, value) => {
    writeFileSync(path, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n', {
      flag: 'wx',
    })
    log('Created', path)
  }
  if (op === 'init')
    return save(
      file,
      newBoard(
        args.length ? Number(args[0]) : undefined,
        flags.has('--general') || flags.has('--ricks') ? 'general' : 'japan',
        flags.has('--ricks') ? 'ricks' : flags.has('--funny') ? 'funny' : 'standard',
      ),
    )
  const board = JSON.parse(readFileSync(file, 'utf8'))
  if (op === 'board') return save(args[0], renderBoard(board))
  if (op === 'select') return save(args[1], selectIdea(board, Number(args[0])))
  checkBoard(board)
  let range = board.duration + ' seconds'
  if (board.duration === perStory) {
    const times = board.ideas.map((idea) => idea.duration)
    const min = Math.min(...times)
    const max = Math.max(...times)
    range = min === max ? stamp(min) : stamp(min) + '–' + stamp(max)
  }
  const funny = board.ideas.filter((idea) => formatOf(board, idea) === 'funny').length
  log(
    'Checked 10 ideas at',
    range,
    'and 3 ranked IDs.' +
      (funny ? ' Funny Clyde fields on ' + funny + (funny === 1 ? ' idea.' : ' ideas.') : '') +
      ' Structure only. Verify the sources and claims separately.',
  )
}

if (isMain(import.meta)) {
  try {
    runFacts(process.argv.slice(2))
  } catch (error) {
    console.error('facts.mjs —', error.message)
    process.exitCode = 1
  }
}
