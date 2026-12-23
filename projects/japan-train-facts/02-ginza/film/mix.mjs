#!/usr/bin/env node
// The mix step for Three.js films: the approved take, a seeded music bed and cue-timed one-shots become
// assets/sound.m4a (AAC, 48 kHz stereo, exactly durationInFrames / 30 seconds), which encode.mjs copies.
// The take is only resampled: never stretched, trimmed while audible or regenerated. The bed and the named
// synths are ported from the classic starter's score and Foley (assets/starter/scripts/sound.mjs).
// FFmpeg places and sums every part (adelay, amix, volume, -bitexact), ebur128 measures, one gain
// normalizes, and the result must pass the loudness gates or nothing is written.
// No clock and no unseeded randomness: every sample follows from the plan, its input files and the seed,
// so a rerun writes the same bytes on the same FFmpeg build.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { extname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const FPS = 30,
  RATE = 48000,
  SYNTH_RATE = 24000
const PER_FRAME = RATE / FPS
export const MIX_DEFAULTS = Object.freeze({ target: -16, tolerance: 2, truePeak: -1, normalize: true })
export const BED_DEFAULTS = Object.freeze({ style: 'steady', under: 19, duck: 0, gain: 0 })
export const BED_STYLES = Object.freeze(['steady', 'discovery', 'noise'])
// Headroom kept under the true-peak ceiling before AAC, which can overshoot by a few tenths of a dB.
const MARGIN = 0.5
const CHAIN = 'aresample=48000,aformat=sample_fmts=flt:channel_layouts=stereo'
const BITEXACT = '-fflags +bitexact -flags:a +bitexact -map_metadata -1'.split(' ')
const AAC = '-c:a aac -b:a 192k -ar 48000 -ac 2'.split(' ')
const tau = Math.PI * 2
const fail = (msg) => {
  throw Error(msg)
}
const ok = (b, msg) => b || fail(msg)
const pitch = (note) => 440 * 2 ** ((note - 69) / 12)
const fade = (n) => Math.max(0, Math.min(1, n))
const hash = (buf) => createHash('sha256').update(buf).digest('hex')
const db = (x) => x.toFixed(2) + 'dB'
const round2 = (x) => Math.round(x * 100) / 100

// FNV-1a folded into the Park–Miller range, so a title or cue key gives a stable seed.
export function seedOf(text) {
  let h = 0x811c9dc5
  for (const b of Buffer.from(String(text))) h = Math.imul(h ^ b, 0x01000193) >>> 0
  return (h % 2147483646) + 1
}
// The starter's noise: s → 16807·s mod (2³¹ − 1), mapped to [−1, 1).
export function noiseFrom(seed) {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 1073741824 - 1
}
// A mono buffer with the starter's mix() note envelope (4 ms attack, 42 ms release) and its chime voice.
function track(seconds, rate) {
  const out = new Float32Array(Math.ceil(seconds * rate))
  const add = (at, duration, sound) => {
    const start = Math.round(rate * at)
    for (let i = 0; i < duration * rate && i + start < out.length; i++) {
      const t = i / rate
      out[start + i] += sound(t) * fade(t * 250) * fade((duration - t) * 24)
    }
  }
  const chime = (at, note, vol = 0.05, len = 2) => {
    const w = tau * pitch(note)
    add(
      at,
      len,
      (t) =>
        vol *
        Math.exp((-3 * t) / len) *
        (Math.sin(w * t) + 0.36 * Math.sin(2.003 * w * t) + 0.14 * Math.sin(3.99 * w * t)),
    )
  }
  return { out, add, chime }
}

const CHORDS = [
  [50, 57, 62, 66, 69],
  [45, 52, 61, 64, 69],
  [47, 54, 62, 66, 71],
  [43, 50, 59, 62, 69],
]
const ORDERS = [
  [0, 3, 1, 2],
  [0, 1, 3, 2],
  [0, 2, 3, 1],
  [0, 3, 2, 1],
]
// The starter's discovery score: three-second bars of pads and two chimes that follow the cut's length.
// The seed picks a transposition (−4…+3 semitones) and a chord order. "steady" keeps one level and pattern
// throughout (the measured static bed); "discovery" keeps the starter's arc: a quieter test from 42% of the
// film, warning chimes from 64%, and the home chord on the last bar.
export function bedSamples(seconds, { seed = 253, style = 'steady', rate = SYNTH_RATE } = {}) {
  ok(BED_STYLES.includes(style), 'bed.style must be one of ' + BED_STYLES.join(', '))
  const pick = noiseFrom(seedOf('bed:' + seed)),
    roll = (n) => Math.floor(((pick() + 1) / 2) * n)
  if (style === 'noise') {
    let low = 0,
      slow = 0
    return Float32Array.from({ length: Math.round(seconds * rate) }, (_, i) => {
      low = 0.92 * low + 0.08 * pick()
      slow = 0.997 * slow + 0.003 * low
      return (low - slow) * 0.35 * Math.min(1, i / (rate * 0.05), (seconds * rate - i) / (rate * 0.05))
    })
  }
  const shift = roll(8) - 4,
    order = ORDERS[roll(ORDERS.length)],
    chords = CHORDS.map((c) => c.map((n) => n + shift))
  const { out, add, chime } = track(seconds, rate),
    bars = Math.ceil(seconds / 3),
    arc = style === 'discovery'
  for (let i = 0; i < bars; i++) {
    const at = 3 * i,
      progress = i / bars,
      ending = i === bars - 1
    const test = arc && progress >= 0.42 && progress < 0.64
    const warning = arc && progress >= 0.64 && progress < 0.88
    const chord = chords[ending ? 0 : (warning ? [2, 1, 2, 3] : order)[i % 4]]
    const len = Math.min(3.42, seconds - at)
    for (const note of [chord[0] - 12, chord[1], chord[2]]) {
      const w = pitch(note) * tau
      add(
        at,
        len,
        (t) =>
          (test ? 0.012 : 0.022) *
          Math.sin((Math.PI * t) / len) *
          (Math.sin(w * t) + 0.32 * Math.sin(1.003 * w * t)),
      )
    }
    if (warning) for (let j = 0; j < 4; j++) chime(at + j * 0.75, chord[j % 2], 0.029, 0.54)
    else if (!test || i % 2 === 0) {
      chime(at + 0.1, chord[2], 0.032, 1.24)
      chime(at + 0.85, chord[ending ? 4 : 3], 0.026, 1.8)
    }
  }
  // Short edge fades so a cut-off chime never clicks at the first or last frame.
  const head = Math.round(0.02 * rate),
    tail = Math.round(0.3 * rate)
  for (let i = 0; i < out.length; i++) out[i] *= fade(i / head) * fade((out.length - 1 - i) / tail)
  return out
}

// A frame speaks when its RMS is within 30 dB of the take's loudest frame. Gaps up to 7 frames are bridged.
// `samples` is the mono take at RATE, placed at frame `at`.
export function speechFrames(samples, frames, at = 0) {
  const rms = new Float64Array(frames)
  for (let k = at; k < frames; k++) {
    let sum = 0
    const from = (k - at) * PER_FRAME
    if (from >= samples.length) break
    const to = Math.min(samples.length, from + PER_FRAME)
    for (let i = from; i < to; i++) sum += samples[i] * samples[i]
    rms[k] = Math.sqrt(sum / PER_FRAME)
  }
  const floor = Math.max(...rms) * 10 ** (-30 / 20),
    active = new Uint8Array(frames)
  if (!(floor > 0)) return active
  for (let k = 0; k < frames; k++) active[k] = rms[k] >= floor ? 1 : 0
  for (let k = 0, last = -1; k < frames; k++) {
    if (!active[k]) continue
    if (last >= 0 && k - last > 1 && k - last <= 8) active.fill(1, last + 1, k)
    last = k
  }
  return active
}
// Per-sample bed gain: `duck` dB lower while the voice speaks, eased in over 0.12 s before each phrase and
// out over 0.28 s after it (the starter's upload windows). 0 dB keeps the bed static.
export function duckGains(active, duck, rate = SYNTH_RATE) {
  const per = rate / FPS,
    n = active.length * per,
    gains = new Float32Array(n).fill(1)
  if (!duck) return gains
  const lead = 0.12 * rate,
    release = 0.28 * rate,
    w = new Float32Array(n)
  for (let i = 0, since = Infinity; i < n; i++) {
    since = active[Math.floor(i / per)] ? 0 : since + 1
    w[i] = fade(1 - since / release)
  }
  for (let i = n - 1, until = Infinity; i >= 0; i--) {
    until = active[Math.floor(i / per)] ? 0 : until + 1
    w[i] = Math.max(w[i], fade(1 - until / lead))
  }
  for (let i = 0; i < n; i++) gains[i] = 10 ** ((-duck * w[i]) / 20)
  return gains
}

// Named one-shots: the starter's Foley plus the demo's click and chime, unchanged in pitch and shape.
// `sync` is the hit in seconds: 0 for impulsive sounds, the envelope peak for swells.
const SYNTHS = {
  click: {
    len: 0.25,
    sync: 0,
    play: (s) => s.add(0, 0.25, (t) => 0.19 * Math.sin(tau * 470 * t) * Math.exp(-43 * t)),
  },
  chime: {
    len: 1.6,
    sync: 0,
    play: (s) => s.add(0, 1.6, (t) => 0.112 * Math.sin(tau * 890 * t) * Math.exp(-4 * t)),
  },
  bell: { len: 1.05, sync: 0, play: (s) => s.chime(0, 78, 0.08, 1.05) },
  ping: {
    len: 0.34,
    sync: 0,
    play: (s) =>
      s.add(
        0,
        0.34,
        (t) => Math.exp(-13 * t) * (0.066 * Math.sin(tau * 1418 * t) + 0.024 * Math.sin(tau * 3140 * t)),
      ),
  },
  clack: {
    len: 0.13,
    sync: 0,
    play: (s, noise) =>
      s.add(
        0,
        0.13,
        (t) =>
          Math.exp(-36 * t) *
          (0.135 * Math.sin(tau * 312 * t) +
            0.067 * Math.sin(tau * 890 * t) +
            0.08 * noise() * Math.exp(-80 * t)),
      ),
  },
  strain: {
    len: 0.84,
    sync: 0.42,
    play: (s, noise) =>
      s.add(0, 0.84, (t) => {
        const phase = tau * (102 * t + 39 * t * t) + 0.6 * Math.sin(43 * t)
        return (
          Math.sin((Math.PI * t) / 0.84) *
          (0.78 + 0.22 * Math.sin(66 * t)) *
          (0.083 * Math.sin(phase) + 0.037 * Math.sin(2.04 * phase) + 0.009 * noise())
        )
      }),
  },
  impact: {
    len: 0.68,
    sync: 0,
    play: (s, noise) => {
      let low = 0
      s.add(0, 0.68, (t) => {
        low = 0.91 * low + 0.09 * noise()
        return (
          Math.exp(-7 * t) *
          (0.2 * Math.sin(tau * (96 * t - 52 * t * t)) + 0.48 * low + 0.07 * noise() * Math.exp(-60 * t))
        )
      })
    },
  },
  swish: {
    len: 0.24,
    sync: 0.12,
    play: (s, noise) => {
      let band = 0
      s.add(0, 0.24, (t) => {
        band += (0.16 + t) * (noise() - band)
        return 0.14 * band * Math.sin((Math.PI * t) / 0.24) ** 2
      })
    },
  },
  bounce: {
    len: 0.19,
    sync: 0,
    play: (s) => s.add(0, 0.19, (t) => 0.18 * Math.exp(-19 * t) * Math.sin(tau * (235 * t - 390 * t * t))),
  },
  pop: {
    len: 0.12,
    sync: 0,
    play: (s) => s.add(0, 0.12, (t) => 0.13 * Math.exp(-31 * t) * Math.sin(tau * (420 * t + 1800 * t * t))),
  },
  step: {
    len: 0.16,
    sync: 0,
    play: (s, noise) =>
      s.add(0, 0.16, (t) => Math.exp(-27 * t) * (0.17 * Math.sin(tau * 102 * t) + 0.045 * noise())),
  },
  pencil: {
    len: 0.22,
    sync: 0.11,
    play: (s, noise) =>
      s.add(
        0,
        0.22,
        (t) => 0.073 * noise() * (0.65 + 0.35 * Math.cos(100 * t)) * Math.sin((Math.PI * t) / 0.22),
      ),
  },
  bark: {
    len: 0.22,
    sync: 0,
    play: (s, noise) => {
      for (const [delay, hz] of [
        [0, 415],
        [0.105, 365],
      ])
        s.add(delay, 0.115, (t) => {
          const phase = tau * (hz * t + 1150 * t * t - 10400 * t * t * t)
          return (
            0.095 *
            Math.sin((Math.PI * t) / 0.115) *
            (Math.sin(phase) + 0.4 * Math.sin(2 * phase) + 0.24 * noise())
          )
        })
    },
  },
  wind: { len: 1.2, sync: 0.6, play: (s, noise) => breeze(s, noise, 1.2) },
  rub: { len: 0.29, sync: 0.145, play: (s, noise) => breeze(s, noise, 0.29) },
  clap: {
    len: 3.86,
    sync: 0,
    play: (s, noise) => {
      for (let i = 0; i < 520; i++) {
        const offset = (noise() + 1) * 1.87,
          gain = (0.075 + 0.02 * noise()) * (1 - offset / 4)
        let x = 0
        s.add(offset, 0.108, (t) => {
          x = x * 0.56 + noise() * 0.44
          return x * gain * Math.exp(-37 * t)
        })
      }
    },
  },
  squeak: {
    len: 0.27,
    sync: 0.135,
    play: (s, noise) =>
      s.add(
        0,
        0.27,
        (t) =>
          (0.035 * Math.sin(tau * (650 * t + 2600 * t * t - 5700 * t ** 3)) + 0.019 * noise()) *
          Math.sin((Math.PI * t) / 0.27) ** 2,
      ),
  },
  steam: {
    len: 1.1,
    sync: 0,
    play(s, n) {
      let low = 0
      s.add(0, 1.1, (t) => {
        const x = n()
        low = 0.65 * low + 0.35 * x
        return 0.28 * (x - low) * Math.min(1, t * 40) * Math.exp(-3 * t)
      })
    },
  },
  screech: {
    len: 0.8,
    sync: 0,
    play(s, n) {
      s.add(
        0,
        0.8,
        (t) =>
          Math.sin((Math.PI * t) / 0.8) ** 2 *
          (0.13 * Math.sin(tau * (1710 * t + 250 * t * t) + 2 * Math.sin(84 * t)) +
            0.06 * Math.sin(tau * 2577 * t) +
            0.035 * n()),
      )
    },
  },
  whistle: {
    len: 1.4,
    sync: 0,
    play(s, n) {
      s.add(
        0,
        1.4,
        (t) =>
          Math.min(1, t * 14, (1.4 - t) * 4) *
          (0.12 * Math.sin(tau * 489 * t + Math.sin(32 * t)) + 0.09 * Math.sin(tau * 616 * t) + 0.02 * n()),
      )
    },
  },
  cough: {
    len: 0.41,
    sync: 0,
    play: (s, noise) => {
      for (const offset of [0, 0.23]) {
        let x = 0
        s.add(offset, 0.18, (t) => {
          x = x * 0.64 + noise() * 0.36
          return (
            (0.15 * x + 0.048 * Math.sin(tau * (164 * t - 176 * t * t))) * Math.sin((Math.PI * t) / 0.18) ** 2
          )
        })
      }
    },
  },
}
function breeze(s, noise, len) {
  let n = 0
  s.add(0, len, (t) => {
    n = 0.93 * n + 0.07 * noise()
    return 0.42 * n * Math.sin((Math.PI * t) / len) * (len < 1 ? 0.72 + 0.28 * Math.sin(135 * t) : 0.6)
  })
}
export const SYNTH_NAMES = Object.freeze(Object.keys(SYNTHS))
export const synthSync = (name) => SYNTHS[name]?.sync
// One synth at SYNTH_RATE. The seed only shapes its noise, so a cue sounds the same wherever it is heard.
export function synthSamples(name, seed = 253, rate = SYNTH_RATE) {
  const def = SYNTHS[name] ?? fail('Unknown synth "' + name + '". Use one of: ' + SYNTH_NAMES.join(', '))
  const s = track(def.len, rate)
  def.play(s, noiseFrom(seed))
  return s.out
}
// Mono IEEE-float WAV.
export function wavFloat(samples, rate) {
  const b = Buffer.alloc(44 + samples.length * 4)
  b.write('RIFF', 0)
  b.writeUInt32LE(b.length - 8, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(3, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(rate, 24)
  b.writeUInt32LE(rate * 4, 28)
  b.writeUInt16LE(4, 32)
  b.writeUInt16LE(32, 34)
  b.write('data', 36)
  b.writeUInt32LE(samples.length * 4, 40)
  for (let i = 0; i < samples.length; i++) b.writeFloatLE(samples[i], 44 + 4 * i)
  return b
}

const MIX_KEYS = ['voice', 'bed', 'sounds', 'cues', 'seed', 'target', 'tolerance', 'truePeak', 'normalize', 'limit']
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
const number = (value, fallback, lo, hi, name) => {
  const x = value ?? fallback
  ok(
    typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi,
    name + ' must be a number from ' + lo + ' to ' + hi,
  )
  return x
}
const syncOf = (v, name) =>
  v === undefined ? undefined : number(isObject(v) ? v.at : v, undefined, 0, 10, name + ' sync (seconds)')
// Validate plan.mix and fill the defaults. Pure: reads no file. `voice` overrides mix.voice's file.
export function mixConfig(plan, { voice: cliVoice } = {}) {
  const n = plan?.durationInFrames
  ok(plan?.fps === 30 && Number.isSafeInteger(n) && n >= 2, 'Expected 30 fps and an integer durationInFrames')
  const m = plan.mix ?? {}
  ok(isObject(m), 'mix must be an object')
  for (const k of Object.keys(m))
    ok(MIX_KEYS.includes(k), 'Unknown mix field "' + k + '". Use ' + MIX_KEYS.join(', '))
  const seed = m.seed ?? seedOf(plan.title ?? '')
  ok(
    Number.isSafeInteger(seed) && seed >= 1 && seed <= 2147483646,
    'mix.seed must be a whole number from 1 to 2147483646',
  )
  const frame = (x, name) => (
    ok(Number.isSafeInteger(x) && x >= 0 && x < n, name + ' must be a whole frame from 0 to ' + (n - 1)), x
  )
  let v = m.voice
  if (cliVoice !== undefined) v = { ...(isObject(v) ? v : {}), file: cliVoice }
  ok(
    v !== undefined,
    'Supply the approved take with --voice FILE or mix.voice. Use "voice": null for a film without narration.',
  )
  if (typeof v === 'string') v = { file: v }
  ok(
    v === null || v === false || (isObject(v) && typeof v.file === 'string' && v.file.trim()),
    'mix.voice needs a file',
  )
  const take = v
    ? {
        file: v.file,
        at: frame(v.at ?? 0, 'mix.voice.at'),
        gain: number(v.gain, 0, -24, 24, 'mix.voice.gain'),
      }
    : null
  ok(
    m.bed === undefined || m.bed === null || m.bed === false || isObject(m.bed),
    'mix.bed must be an object or false',
  )
  let bed = null
  if (m.bed !== null && m.bed !== false) {
    const b = { ...BED_DEFAULTS, ...m.bed }
    for (const k of Object.keys(b)) ok(k in BED_DEFAULTS, 'Unknown mix.bed field "' + k + '"')
    ok(BED_STYLES.includes(b.style), 'mix.bed.style must be one of ' + BED_STYLES.join(', '))
    bed = {
      style: b.style,
      under: number(b.under, 19, 6, 40, 'mix.bed.under'),
      duck: number(b.duck, 0, 0, 24, 'mix.bed.duck'),
      gain: number(b.gain, 0, -24, 24, 'mix.bed.gain'),
    }
  }
  ok(m.sounds === undefined || isObject(m.sounds), 'mix.sounds must map names to sound records')
  const sounds = {}
  for (const [name, e] of Object.entries(m.sounds ?? {})) {
    const where = 'mix.sounds.' + name
    ok(
      isObject(e) && (typeof e.url === 'string') !== (typeof e.file === 'string'),
      where + ' needs either url or file',
    )
    const licence = e.licence ?? e.license
    ok(typeof licence === 'string' && licence.trim(), where + ' needs its licence, e.g. "CC0-1.0"')
    if (e.url !== undefined) ok(/^https:\/\/\S+$/.test(e.url), where + '.url must be an https URL')
    ok(
      e.sha256 === undefined ? e.file !== undefined : /^[0-9a-f]{64}$/.test(e.sha256),
      where + ' needs a lowercase hex sha256' + (e.url ? ' for its download' : ''),
    )
    sounds[name] = {
      ...(e.url ? { url: e.url } : { file: e.file }),
      sha256: e.sha256,
      licence,
      source: typeof e.source === 'string' ? e.source : undefined,
      sync: syncOf(e.sync, where) ?? 0,
    }
  }
  ok(m.cues === undefined || Array.isArray(m.cues), 'mix.cues must be a list')
  const cues = (m.cues ?? []).map((c, i) => {
    const where = 'mix.cues[' + i + ']'
    ok(isObject(c), where + ' must be an object')
    const kinds = ['synth', 'sound', 'file'].filter((k) => c[k] !== undefined)
    ok(kinds.length === 1, where + ' needs exactly one of synth, sound or file')
    if (c.synth !== undefined)
      ok(
        SYNTH_NAMES.includes(c.synth),
        where + ': unknown synth "' + c.synth + '". Use one of: ' + SYNTH_NAMES.join(', '),
      )
    if (c.sound !== undefined) ok(c.sound in sounds, where + ': "' + c.sound + '" is not in mix.sounds')
    if (c.file !== undefined) ok(typeof c.file === 'string' && c.file.trim(), where + '.file must be a path')
    return {
      frame: frame(c.frame, where + '.frame'),
      [kinds[0]]: c[kinds[0]],
      gain: number(c.gain, 0, -60, 24, where + '.gain'),
      sync: syncOf(c.sync, where),
      ...(c.lowpass === undefined ? {} : { lowpass: number(c.lowpass, undefined, 40, 20000, where + '.lowpass (Hz)') }),
    }
  })
  const target = number(m.target, MIX_DEFAULTS.target, -24, -10, 'mix.target')
  const tolerance = number(m.tolerance, MIX_DEFAULTS.tolerance, 0.5, 3, 'mix.tolerance')
  const truePeak = number(m.truePeak, MIX_DEFAULTS.truePeak, -9, -0.1, 'mix.truePeak')
  ok(m.normalize === undefined || typeof m.normalize === 'boolean', 'mix.normalize must be true or false')
  ok(m.limit === undefined || typeof m.limit === 'boolean', 'mix.limit must be true or false')
  ok(take || bed || cues.length, 'Nothing to mix: add a voice, a bed or cues')
  return {
    frames: n,
    samples: n * PER_FRAME,
    seed,
    voice: take,
    bed,
    sounds,
    cues,
    target,
    tolerance,
    truePeak,
    normalize: m.normalize ?? MIX_DEFAULTS.normalize,
    limit: m.limit ?? false,
  }
}

// For npm run check: validate plan.mix when the plan has one. A missing voice may still come from --voice.
export const checkMix = (plan) =>
  plan?.mix === undefined ? null : mixConfig(plan, plan.mix?.voice === undefined ? { voice: '--voice' } : {})

export const defaultCache = () =>
  process.env.CLYDE_SFX_CACHE || join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'clyde', 'sfx')
function curl(url, dest) {
  const r = spawnSync('curl', ['-fsSL', '--proto', '=https', '--max-time', '300', '-o', dest, url], {
    stdio: ['ignore', 'ignore', 'pipe'],
  })
  if (r.error) fail('curl is needed to fetch ' + url + ': ' + r.error.message)
  if (r.status) fail('Could not fetch ' + url + ': ' + String(r.stderr).trim())
}
// A downloaded sound lives in the cache under its sha256 and is used only when its bytes match.
export function fetchSound(name, entry, { cache = defaultCache(), offline = false, download = curl } = {}) {
  const ext = (extname(new URL(entry.url).pathname) || '.bin').toLowerCase(),
    path = join(cache, entry.sha256 + ext)
  if (existsSync(path)) {
    if (hash(readFileSync(path)) === entry.sha256) return path
    rmSync(path)
  }
  ok(
    !offline,
    name + ' is not in the sound cache ' + cache + '. Fetch it once with the network, or copy it there.',
  )
  mkdirSync(cache, { recursive: true })
  const part = path + '.part'
  rmSync(part, { force: true })
  download(entry.url, part)
  const got = existsSync(part) ? hash(readFileSync(part)) : 'nothing'
  if (got !== entry.sha256) {
    rmSync(part, { force: true })
    fail(
      `sha256 mismatch for ${name} from ${entry.url}: expected ${entry.sha256}, got ${got}. Nothing was cached.`,
    )
  }
  renameSync(part, path)
  return path
}
// Resolve every mix.sounds record to a verified local file.
export function resolveSounds(cfg, { root = '.', ...opts } = {}) {
  const out = {}
  for (const [name, e] of Object.entries(cfg.sounds)) {
    let path
    if (e.url) path = fetchSound(name, e, opts)
    else {
      path = resolve(root, e.file)
      ok(existsSync(path), 'mix.sounds.' + name + ': missing ' + e.file)
      const got = hash(readFileSync(path))
      ok(
        !e.sha256 || got === e.sha256,
        'sha256 mismatch for ' + name + ' (' + e.file + '): expected ' + e.sha256 + ', got ' + got,
      )
    }
    out[name] = { ...e, path, sha256: hash(readFileSync(path)) }
  }
  return out
}

function ffmpeg(args, opts = {}) {
  const r = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', ...args], { maxBuffer: 1 << 30, ...opts })
  if (r.error) fail('FFmpeg is needed for the mix: ' + r.error.message)
  if (r.status) fail('FFmpeg failed: ' + String(r.stderr).trim().split('\n').slice(-3).join(' '))
  return r
}
// Integrated loudness, range and true peak (ebur128), measured as the mix hears the file: 48 kHz stereo.
export function loudness(path) {
  const err = String(
    ffmpeg(['-nostats', '-i', path, '-af', CHAIN + ',ebur128=peak=true:framelog=quiet', '-f', 'null', '-'])
      .stderr,
  )
  const summary = err.slice(err.lastIndexOf('Summary:')),
    read = (re) => {
      const m = summary.match(re)
      ok(m, 'Could not read the ebur128 summary for ' + path)
      return m[1] === '-inf' ? -Infinity : +m[1]
    }
  return {
    integrated: read(/I:\s+(-?[\d.]+|-inf) LUFS/),
    lra: read(/LRA:\s+(-?[\d.]+|-inf) LU/),
    truePeak: read(/Peak:\s+(-?[\d.]+|-inf) dBFS/),
  }
}
// Mono float samples at RATE, for the length check and the voice activity used by ducking.
export function decodeMono(path, filter = 'anull') {
  const raw = ffmpeg([
    '-v',
    'error',
    '-i',
    path,
    '-af',
    filter,
    ...'-ac 1 -ar 48000 -f f32le -'.split(' '),
  ]).stdout
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength))
}
export function audioInfo(path) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', path])
  if (r.error || r.status) fail('ffprobe could not read ' + path)
  return JSON.parse(String(r.stdout)).streams.find((s) => s.codec_type === 'audio')
}
// encode.mjs's audio rule: AAC whose length matches the plan to within one frame.
export const encodeAccepts = (info, frames) =>
  info?.codec_name === 'aac' && Math.abs(+info.duration - frames / 30) < 1 / 30 + 0.002

const reportPath = (out) => out.replace(/\.m4a$/i, '') + '.mix.json'
// Mix the plan's sound into `out`. Returns the report that is also written beside it.
export function mixSound(plan, opts = {}) {
  const { root = '.', voice, out = 'assets/sound.m4a', force = false, log = () => {} } = opts
  const cfg = mixConfig(plan, { voice })
  ok(/\.m4a$/i.test(out), 'Write the mix to an .m4a file')
  const dest = resolve(root, out),
    record = resolve(root, reportPath(out))
  if (existsSync(dest) && !force) {
    let made
    try {
      made = JSON.parse(readFileSync(record, 'utf8')).output?.sha256
    } catch {}
    ok(
      made === hash(readFileSync(dest)),
      out + ' exists and was not made by this mix. Move it, or pass --force to replace it.',
    )
  }
  const sounds = resolveSounds(cfg, { root, ...opts })
  const N = cfg.samples,
    inputs = [],
    chains = [],
    warnings = [],
    report = {
      tool: 'mix.mjs',
      version: 1,
      fps: FPS,
      frames: cfg.frames,
      rate: RATE,
      samples: N,
      seed: cfg.seed,
    }
  const work = mkdtempSync(join(tmpdir(), 'clyde-mix-'))
  const place = (path, start, gain, trim = 0, lowpass = 0) => {
    inputs.push(path)
    chains.push(
      CHAIN +
        (lowpass ? ',lowpass=f=' + lowpass + ':p=2' : '') +
        (trim ? ',atrim=start_sample=' + trim + ',asetpts=PTS-STARTPTS' : '') +
        (start ? ',adelay=' + start + 'S:all=1' : '') +
        ',volume=' +
        db(gain),
    )
  }
  try {
    let active = null
    if (cfg.voice) {
      const path = resolve(root, cfg.voice.file)
      ok(existsSync(path), 'Missing take ' + cfg.voice.file)
      const mono = decodeMono(path),
        start = cfg.voice.at * PER_FRAME
      let last = mono.length - 1
      while (last >= 0 && Math.abs(mono[last]) < 0.001) last--
      const end = start + last + 1
      ok(
        end <= N,
        `The take is audible until ${(end / RATE).toFixed(3)} s, past the plan (${N / RATE} s). ` +
          `Set durationInFrames to at least ${Math.ceil(end / PER_FRAME)} or move mix.voice.at. ` +
          'The take is never trimmed while audible.',
      )
      const level = loudness(path).integrated
      ok(level > -70, `The take ${cfg.voice.file} is silent`)
      // The take is first brought to the target, so cue and bed levels do not depend on how it was recorded.
      const gain = round2(cfg.target - level + cfg.voice.gain)
      active = speechFrames(mono, cfg.frames, cfg.voice.at)
      place(path, start, gain)
      report.voice = { ...cfg.voice, sha256: hash(readFileSync(path)), loudness: level, applied: gain }
    }
    if (cfg.bed) {
      const raw = bedSamples(N / RATE, { seed: cfg.seed, style: cfg.bed.style }),
        dry = join(work, 'bed-dry.wav')
      writeFileSync(dry, wavFloat(raw, SYNTH_RATE))
      const level = loudness(dry).integrated
      // Static by default: the bed sits `under` LU below the voice (or at the target without one).
      const gain = round2((cfg.voice ? cfg.target - cfg.bed.under : cfg.target) - level + cfg.bed.gain)
      let path = dry
      if (cfg.bed.duck && active) {
        const g = duckGains(active, cfg.bed.duck)
        for (let i = 0; i < raw.length; i++) raw[i] *= g[i]
        writeFileSync((path = join(work, 'bed.wav')), wavFloat(raw, SYNTH_RATE))
      }
      if (cfg.bed.duck && !active) warnings.push('mix.bed.duck needs a voice, so the bed stays static.')
      place(path, 0, gain)
      report.bed = { ...cfg.bed, loudness: level, applied: gain, sha256: hash(readFileSync(path)) }
    }
    report.cues = cfg.cues.map((cue, k) => {
      let path, sync, source, licence
      if (cue.synth) {
        path = join(work, 'cue' + k + '.wav')
        writeFileSync(
          path,
          wavFloat(synthSamples(cue.synth, seedOf(cfg.seed + ':' + cue.frame + ':' + cue.synth)), SYNTH_RATE),
        )
        ;[sync, source, licence] = [
          SYNTHS[cue.synth].sync,
          'synth:' + cue.synth,
          'original (synthesized by mix.mjs)',
        ]
      } else if (cue.sound) {
        const s = sounds[cue.sound]
        ;[path, sync, source, licence] = [
          s.path,
          s.sync,
          'sound:' + cue.sound + ' ' + (s.url ?? s.file),
          s.licence,
        ]
      } else {
        path = resolve(root, cue.file)
        ok(existsSync(path), 'Missing cue file ' + cue.file)
        ;[sync, source, licence] = [0, 'file:' + cue.file, null]
        warnings.push(cue.file + ' has no licence record. Add it to mix.sounds with its licence.')
      }
      sync = cue.sync ?? sync
      const at = cue.frame * PER_FRAME - Math.round(sync * RATE),
        trim = Math.max(0, -at)
      place(path, Math.max(0, at), cue.gain, trim, cue.lowpass)
      return {
        frame: cue.frame,
        source,
        sha256: hash(readFileSync(path)),
        licence,
        sync,
        gain: cue.gain,
        ...(cue.lowpass ? { lowpass: cue.lowpass } : {}),
        startSample: at,
      }
    })
    const pre = join(work, 'pre.wav'),
      labels = chains.map((_, i) => '[a' + i + ']')
    const sum = chains.length > 1 ? `amix=inputs=${chains.length}:normalize=0:duration=longest,` : ''
    const graph = [
      ...chains.map((c, i) => `[${i}:a]${c}${labels[i]}`),
      `${labels.join('')}${sum}apad=whole_len=${N},atrim=end_sample=${N}[mix]`,
    ].join(';')
    ffmpeg([
      ...'-v error -filter_complex_threads 1'.split(' '),
      ...inputs.flatMap((p) => ['-i', p]),
      ...['-filter_complex', graph, '-map', '[mix]', '-c:a', 'pcm_f32le', ...BITEXACT, pre],
    ])
    const before = loudness(pre)
    ok(before.integrated > -70, 'The mix is silent')
    // One deterministic gain to the target, capped so the true peak keeps its margin under the ceiling.
    // With mix.limit the gain goes all the way to the target and a look-ahead peak limiter (run at 4x the
    // rate, so it holds inter-sample peaks) keeps the true peak under the ceiling instead.
    let gain = 0,
      limited = false,
      ceiling = round2(cfg.truePeak - MARGIN)
    if (cfg.normalize) {
      const toTarget = cfg.target - before.integrated,
        toCeiling = cfg.truePeak - MARGIN - before.truePeak
      limited = !cfg.limit && toCeiling < toTarget
      gain = round2(cfg.limit ? toTarget : Math.min(toTarget, toCeiling))
    }
    const master = () =>
      'volume=' +
      db(gain) +
      (cfg.limit
        ? ',aresample=192000,alimiter=limit=' +
          (10 ** (ceiling / 20)).toFixed(6) +
          ':attack=1.5:release=80:level=0:latency=1,aresample=48000'
        : '')
    const aac = join(work, 'sound.m4a')
    let after
    for (let pass = 0; ; pass++) {
      rmSync(aac, { force: true })
      ffmpeg(['-v', 'error', '-i', pre, '-af', master(), ...AAC, ...BITEXACT, aac])
      after = loudness(aac)
      if (cfg.normalize && cfg.limit) {
        // The limiter takes a little loudness with the peaks: make it up, and lower the ceiling if AAC overshot
        // (keeping 0.2 dB clear of the gate, since ebur128 reports a tenth of a dB).
        const short = round2(cfg.target - after.integrated),
          over = after.truePeak - (cfg.truePeak - 0.2)
        if ((over <= 0 && Math.abs(short) <= 0.1) || pass === 3) break
        if (over > 0) ceiling = round2(ceiling - over - 0.1)
        if (Math.abs(short) > 0.1) gain = round2(gain + short)
        continue
      }
      if (!cfg.normalize || after.truePeak <= cfg.truePeak || pass === 2) break
      // AAC overshot the ceiling: take the excess off and encode again.
      gain = round2(gain - (after.truePeak - cfg.truePeak) - 0.1)
      limited = true
    }
    const problems = []
    if (!(Math.abs(after.integrated - cfg.target) <= cfg.tolerance))
      problems.push(
        'integrated loudness ' + after.integrated + ' LUFS is outside ' + cfg.target + ' ±' + cfg.tolerance,
      )
    if (!(after.truePeak <= cfg.truePeak))
      problems.push('true peak ' + after.truePeak + ' dBTP is above ' + cfg.truePeak)
    const advice = !cfg.normalize
      ? 'Normalization is off (mix.normalize false): adjust the voice, bed and cue gains.'
      : limited
        ? `The true-peak ceiling capped the gain at ${db(gain)}, so a cue or the take peaks too far above ` +
          'its loudness. Lower the hottest cue gains or the bed, or supply a less peaky take.'
        : 'Check the take and the gains.'
    if (problems.length) fail(`Mix gate failed: ${problems.join('; ')}. ${advice} Nothing was written.`)
    const info = audioInfo(aac)
    ok(
      encodeAccepts(info, cfg.frames),
      'The AAC length ' + info?.duration + ' s does not match the plan within one frame',
    )
    Object.assign(report, {
      normalize: {
        enabled: cfg.normalize,
        gain,
        limitedByPeak: limited,
        ...(cfg.limit ? { limiter: { ceiling, attackMs: 1.5, releaseMs: 80, oversample: 4 } } : {}),
      },
      loudness: { ...after, target: cfg.target, tolerance: cfg.tolerance, ceiling: cfg.truePeak },
      output: {
        file: out,
        sha256: hash(readFileSync(aac)),
        duration: +info.duration,
        codec: 'aac',
        channels: 2,
      },
      warnings,
    })
    mkdirSync(resolve(dest, '..'), { recursive: true })
    const temp = dest + '.' + process.pid + '.tmp'
    copyFileSync(aac, temp)
    renameSync(temp, dest)
    writeFileSync(record, JSON.stringify(report, null, 2) + '\n')
    for (const w of warnings) log('Check · ' + w)
    return report
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

const usage =
  'Usage: node mix.mjs [--voice TAKE] [--plan assets/timing.json] [--out assets/sound.m4a] [--force] [--offline]'
export function cli(argv) {
  const o = { plan: 'assets/timing.json' }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i],
      value = () => argv[++i] ?? fail(usage)
    if (a === '--voice') o.voice = value()
    else if (a === '--plan') o.plan = value()
    else if (a === '--out') o.out = value()
    else if (a === '--force') o.force = true
    else if (a === '--offline') o.offline = true
    else fail(usage)
  }
  const r = mixSound(JSON.parse(readFileSync(o.plan, 'utf8')), { ...o, log: console.error })
  const { bed, loudness: l, output } = r,
    parts = [
      r.voice && 'voice',
      bed && `bed (${bed.style}, ${bed.under} LU under${bed.duck ? `, ducked ${bed.duck} dB` : ''})`,
      r.cues.length + (r.cues.length === 1 ? ' cue' : ' cues'),
    ].filter(Boolean)
  console.error(
    `Mixed ${parts.join(' + ')} → ${output.file} · ${l.integrated} LUFS · LRA ${l.lra} LU · ${l.truePeak} dBTP · ` +
      `${output.duration.toFixed(3)} s · sha256 ${output.sha256.slice(0, 12)}`,
  )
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
