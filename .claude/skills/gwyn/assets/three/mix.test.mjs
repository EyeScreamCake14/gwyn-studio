import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  BED_DEFAULTS,
  MIX_DEFAULTS,
  RATE,
  SYNTH_NAMES,
  SYNTH_RATE,
  audioInfo,
  bedSamples,
  checkMix,
  decodeMono,
  duckGains,
  encodeAccepts,
  fetchSound,
  loudness,
  mixConfig,
  mixSound,
  seedOf,
  speechFrames,
  synthSamples,
} from './mix.mjs'

// Every input is synthesized here with FFmpeg. Nothing touches the network.
const scratch = mkdtempSync(join(tmpdir(), 'mix-test-'))
process.on('exit', () => rmSync(scratch, { recursive: true, force: true }))
const sha = (path) => createHash('sha256').update(readFileSync(path)).digest('hex')
const ffmpeg = (...args) => {
  const r = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args])
  assert.equal(r.status, 0, String(r.stderr))
}
// A low, smooth stand-in for narration: 150 Hz with a slow swell and a soft start, so it never looks like a hit.
const voiceFile = join(scratch, 'voice.wav')
ffmpeg(
  '-f',
  'lavfi',
  '-i',
  'aevalsrc=0.3*sin(2*PI*150*t)*(0.55+0.45*sin(2*PI*2.3*t)):s=44100:d=4.5',
  '-af',
  'afade=t=in:d=0.08',
  voiceFile,
)
// A 2 kHz hit 50 ms into its file, as a library sound with a sync point would be.
const burstFile = join(scratch, 'burst.wav')
ffmpeg(
  '-f',
  'lavfi',
  '-i',
  'aevalsrc=0.5*sin(2*PI*2000*t)*exp(-30*(t-0.05))*gte(t\\,0.05):s=48000:d=0.3',
  burstFile,
)
const plan = (mix, frames = 150) => ({
  title: 'Mix test',
  fps: 30,
  durationInFrames: frames,
  scenes: [],
  phrases: [],
  mix,
})
let projects = 0
function project(files = {}) {
  const root = join(scratch, 'p' + projects++)
  mkdirSync(join(root, 'assets'), { recursive: true })
  for (const [name, from] of Object.entries({ 'voice.wav': voiceFile, 'burst.wav': burstFile, ...files }))
    writeFileSync(join(root, name), readFileSync(from))
  return root
}
const burst = () => ({ file: 'burst.wav', sha256: sha(burstFile), licence: 'CC0-1.0', sync: 0.05 })
const cues = [
  { frame: 20, synth: 'click' },
  { frame: 45, sound: 'burst', gain: -6 },
  { frame: 61, synth: 'ping' },
  { frame: 100, synth: 'clack' },
  { frame: 133, synth: 'impact' },
]

test('defaults: static bed 19 LU under the voice, −16 LUFS ±2, −1 dBTP, title seed', () => {
  const c = mixConfig(plan({ voice: 'voice.wav' }))
  assert.deepEqual(MIX_DEFAULTS, { target: -16, tolerance: 2, truePeak: -1, normalize: true })
  assert.deepEqual(c.bed, { style: 'steady', under: 19, duck: 0, gain: 0 })
  assert.deepEqual(BED_DEFAULTS, c.bed)
  assert.deepEqual(c.voice, { file: 'voice.wav', at: 0, gain: 0 })
  assert.equal(c.seed, seedOf('Mix test'))
  assert.equal(c.samples, 150 * 1600)
  assert.deepEqual([c.target, c.tolerance, c.truePeak, c.normalize], [-16, 2, -1, true])
  assert.equal(mixConfig(plan({ voice: 'a.wav' }), { voice: 'b.wav' }).voice.file, 'b.wav')
  assert.equal(mixConfig(plan(undefined), { voice: 'b.wav' }).voice.file, 'b.wav')
  assert.equal(mixConfig(plan({ voice: null, bed: false, cues: [{ frame: 3, synth: 'pop' }] })).voice, null)
})

test('the plan is validated before anything is mixed', () => {
  const bad = [
    [{}, /Supply the approved take/],
    [{ voice: 'v.wav', ducking: 3 }, /Unknown mix field "ducking"/],
    [{ voice: 'v.wav', bed: { style: 'jazz' } }, /bed.style/],
    [{ voice: 'v.wav', bed: { duck: 30 } }, /mix.bed.duck must be a number from 0 to 24/],
    [{ voice: 'v.wav', target: -5 }, /mix.target/],
    [{ voice: 'v.wav', cues: [{ frame: 150, synth: 'pop' }] }, /whole frame from 0 to 149/],
    [{ voice: 'v.wav', cues: [{ frame: 2.5, synth: 'pop' }] }, /whole frame/],
    [
      { voice: 'v.wav', cues: [{ frame: 3, synth: 'pop', file: 'x.wav' }] },
      /exactly one of synth, sound or file/,
    ],
    [{ voice: 'v.wav', cues: [{ frame: 3, synth: 'kazoo' }] }, /unknown synth "kazoo"/],
    [{ voice: 'v.wav', cues: [{ frame: 3, sound: 'hit' }] }, /"hit" is not in mix.sounds/],
    [{ voice: 'v.wav', cues: [{ frame: 3, synth: 'pop', gain: 40 }] }, /gain/],
    [{ voice: 'v.wav', sounds: { hit: { url: 'https://x.test/a.wav', sha256: 'f'.repeat(64) } } }, /licence/],
    [{ voice: 'v.wav', sounds: { hit: { url: 'https://x.test/a.wav', licence: 'CC0-1.0' } } }, /sha256/],
    [
      {
        voice: 'v.wav',
        sounds: { hit: { url: 'http://x.test/a.wav', sha256: 'f'.repeat(64), licence: 'CC0' } },
      },
      /https/,
    ],
    [{ voice: null, bed: false }, /Nothing to mix/],
  ]
  for (const [mix, re] of bad) assert.throws(() => mixConfig(plan(mix)), re, JSON.stringify(mix))
  assert.equal(checkMix({ ...plan(), mix: undefined }), null)
  assert.equal(checkMix(plan({ cues: [{ frame: 3, synth: 'pop' }] })).voice.file, '--voice')
  assert.throws(() => checkMix(plan({ cues: [{ frame: 3, synth: 'kazoo' }] })), /unknown synth/)
  const kit = mixConfig(
    plan({
      voice: 'v.wav',
      sounds: {
        hit: { url: 'https://x.test/a.wav', sha256: 'a'.repeat(64), license: 'CC0-1.0', sync: { at: 0.012 } },
      },
      cues: [{ frame: 9, sound: 'hit', gain: -4 }],
    }),
  )
  assert.equal(kit.sounds.hit.sync, 0.012)
  assert.equal(kit.sounds.hit.licence, 'CC0-1.0')
  assert.deepEqual(kit.cues, [{ frame: 9, sound: 'hit', gain: -4, sync: undefined }])
})

test('synths and the bed are pure functions of their seed', () => {
  for (const name of SYNTH_NAMES) {
    const a = synthSamples(name, 99),
      b = synthSamples(name, 99)
    assert.deepEqual(a, b, name)
    const peak = a.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
    assert.ok(peak > 0.005 && peak < 1 && a.every(Number.isFinite), name + ' peak ' + peak)
  }
  assert.notDeepEqual(synthSamples('impact', 1), synthSamples('impact', 2))
  assert.deepEqual(synthSamples('click', 1), synthSamples('click', 2))
  const bed = bedSamples(7, { seed: 5 })
  assert.equal(bed.length, 7 * SYNTH_RATE)
  assert.deepEqual(bed, bedSamples(7, { seed: 5 }))
  assert.notDeepEqual(bed, bedSamples(7, { seed: 6 }))
  assert.notDeepEqual(bed, bedSamples(7, { seed: 5, style: 'discovery' }))
  assert.equal(bed[0], 0)
  assert.equal(bed[bed.length - 1], 0)
  const code = readFileSync(new URL('./mix.mjs', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '')
  assert.doesNotMatch(code, /Math\.random|Date\.now|new Date|performance\.now/)
})

test('ducking follows the voice with the starter’s 0.12 s lead and 0.28 s release', () => {
  const samples = new Float32Array(40 * 1600)
  for (let i = 10 * 1600; i < 20 * 1600; i++) samples[i] = 0.3 * Math.sin(i / 7)
  for (let i = 23 * 1600; i < 25 * 1600; i++) samples[i] = 0.3 * Math.sin(i / 7)
  const active = speechFrames(samples, 40)
  // Frames 20–22 form a gap of three frames, bridged into one phrase.
  assert.deepEqual(
    [...active].map((a, k) => (a ? k : -1)).filter((k) => k >= 0),
    [...Array(15)].map((_, i) => 10 + i),
  )
  assert.deepEqual([...speechFrames(samples, 40, 2)].indexOf(1), 12)
  assert.ok(duckGains(active, 0).every((g) => g === 1))
  const g = duckGains(active, 12),
    per = SYNTH_RATE / 30,
    at = (s) => g[Math.round(s * SYNTH_RATE)]
  assert.equal(g.length, 40 * per)
  assert.ok(Math.abs(g[15 * per] - 10 ** (-12 / 20)) < 1e-6)
  assert.equal(at(10 / 30 - 0.13), 1)
  assert.ok(at(10 / 30 - 0.06) < 1 && at(10 / 30 - 0.06) > 10 ** (-12 / 20))
  assert.ok(at(25 / 30 + 0.2) < 1 && at(25 / 30 + 0.2) > at(25 / 30 + 0.1))
  assert.equal(at(25 / 30 + 0.29), 1)
  assert.equal(g[g.length - 1], 1)
})

test('a rerun writes byte-identical audio and report', () => {
  const runs = [project(), project()].map((root) => {
    const r = mixSound(plan({ voice: 'voice.wav', sounds: { burst: burst() }, cues }), { root })
    return {
      root,
      r,
      bytes: sha(join(root, 'assets/sound.m4a')),
      json: readFileSync(join(root, 'assets/sound.mix.json')),
    }
  })
  assert.equal(runs[0].bytes, runs[1].bytes)
  assert.equal(runs[0].r.output.sha256, runs[0].bytes)
  assert.deepEqual(runs[0].json, runs[1].json)
  // Rerunning in place replaces its own earlier mix without --force and gives the same bytes again.
  mixSound(plan({ voice: 'voice.wav', sounds: { burst: burst() }, cues }), { root: runs[0].root })
  assert.equal(sha(join(runs[0].root, 'assets/sound.m4a')), runs[0].bytes)
})

test('cue onsets land within one frame of their frames, sync points included', () => {
  const root = project()
  const r = mixSound(plan({ voice: 'voice.wav', bed: false, sounds: { burst: burst() }, cues }), { root })
  assert.deepEqual(
    r.cues.map((c) => c.startSample),
    [32000, 45 * 1600 - 2400, 97600, 160000, 212800],
  )
  // High-pass the decoded AAC well above the 150 Hz voice, then find each rise out of a quiet stretch.
  const x = decodeMono(join(root, 'assets/sound.m4a'), 'highpass=f=1000,highpass=f=1000')
  const max = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0),
    quiet = 0.15 * RATE,
    onsets = []
  for (let i = 0, below = quiet; i < x.length; i++) {
    if (Math.abs(x[i]) < max * 0.01) below++
    else {
      if (below >= quiet) onsets.push((i / RATE) * 30)
      below = 0
    }
  }
  assert.equal(onsets.length, cues.length, 'onsets at frames ' + onsets.map((f) => f.toFixed(2)).join(', '))
  for (const [i, cue] of cues.entries())
    assert.ok(Math.abs(onsets[i] - cue.frame) <= 1, cue.frame + ' heard at ' + onsets[i].toFixed(2))
})

test('the output passes the gates, matches the plan length and satisfies encode.mjs', () => {
  const root = project()
  const r = mixSound(plan({ voice: 'voice.wav', bed: { duck: 6 }, cues: cues.slice(2) }), { root })
  const out = join(root, 'assets/sound.m4a'),
    info = audioInfo(out),
    level = loudness(out)
  assert.equal(info.codec_name, 'aac')
  assert.equal(+info.sample_rate, 48000)
  assert.equal(info.channels, 2)
  assert.ok(Math.abs(+info.duration - 150 / 30) < 1 / 30, 'duration ' + info.duration)
  assert.ok(encodeAccepts(info, 150))
  assert.ok(!encodeAccepts(info, 152) && !encodeAccepts({ ...info, codec_name: 'mp3' }, 150))
  // encode.mjs is unchanged: it still demands AAC within one frame of the plan, the rule mirrored above.
  const encode = readFileSync(new URL('./encode.mjs', import.meta.url), 'utf8')
  assert.match(encode, /const sound = 'assets\/sound\.m4a'/)
  assert.match(encode, /info\.codec_name !== 'aac'/)
  assert.match(encode, /Math\.abs\(\+info\.duration - cfg\.durationInFrames \/ 30\) < 1 \/ 30 \+ 0\.002/)
  assert.ok(Math.abs(level.integrated + 16) <= 2, 'integrated ' + level.integrated)
  assert.ok(level.truePeak <= -1, 'true peak ' + level.truePeak)
  assert.equal(r.loudness.integrated, level.integrated)
  // The undocked bed sits 19 LU under the voice, both before the final gain.
  assert.ok(Math.abs(r.bed.loudness + r.bed.applied - (-16 - 19)) < 0.011)
  assert.ok(Math.abs(r.voice.loudness + r.voice.applied + 16) < 0.011)
})

test('a deliberately hot mix fails the gate and writes nothing', () => {
  const root = project()
  assert.throws(
    () =>
      mixSound(plan({ voice: 'voice.wav', bed: false, cues: [{ frame: 30, synth: 'impact', gain: 24 }] }), {
        root,
      }),
    /Mix gate failed: integrated loudness -\d+(\.\d)? LUFS is outside -16 ±2\. The true-peak ceiling capped the gain/,
  )
  assert.throws(
    () => mixSound(plan({ voice: { file: 'voice.wav', gain: 12 }, normalize: false }), { root }),
    /Mix gate failed: integrated loudness .* outside -16 ±2.*Normalization is off/,
  )
  assert.deepEqual(readdirSync(join(root, 'assets')), [])
})

test('downloads are verified by sha256 and cached; a wrong sha256 fails', () => {
  const cache = join(scratch, 'cache'),
    good = sha(burstFile),
    url = 'https://sfx.example.invalid/v1.0.0/hit.wav'
  let calls = 0
  const download = (from, to) => {
    calls++
    assert.equal(from, url)
    writeFileSync(to, readFileSync(burstFile))
  }
  assert.throws(
    () => fetchSound('hit', { url, sha256: 'b'.repeat(64) }, { cache, download }),
    /sha256 mismatch for hit .*expected b{64}, got [0-9a-f]{64}\. Nothing was cached\./,
  )
  assert.ok(!existsSync(cache) || readdirSync(cache).length === 0)
  const path = fetchSound('hit', { url, sha256: good }, { cache, download })
  assert.equal(path, join(cache, good + '.wav'))
  assert.equal(fetchSound('hit', { url, sha256: good }, { cache, offline: true }), path)
  assert.equal(calls, 2)
  writeFileSync(path, 'damaged')
  assert.throws(
    () => fetchSound('hit', { url, sha256: good }, { cache, offline: true }),
    /not in the sound cache/,
  )
  // A mix that names the download uses the cached file and records its licence.
  fetchSound('hit', { url, sha256: good }, { cache, download })
  const root = project()
  const r = mixSound(
    plan({
      voice: 'voice.wav',
      sounds: { hit: { url, sha256: good, licence: 'CC0-1.0', sync: 0.05 } },
      cues: [{ frame: 30, sound: 'hit', gain: -6 }],
    }),
    { root, cache, offline: true },
  )
  assert.deepEqual(
    [r.cues[0].licence, r.cues[0].sha256, r.cues[0].startSample],
    ['CC0-1.0', good, 48000 - 2400],
  )
  // A local library file is checked against its recorded sha256 too.
  assert.throws(
    () =>
      mixSound(
        plan({ voice: 'voice.wav', sounds: { burst: { ...burst(), sha256: 'c'.repeat(64) } }, cues: [] }),
        {
          root: project(),
        },
      ),
    /sha256 mismatch for burst/,
  )
})

test('the take is never cut while audible, and a foreign mix is never overwritten', () => {
  const root = project()
  assert.throws(
    () => mixSound(plan({ voice: 'voice.wav' }, 120), { root }),
    /audible until 4\.\d+ s.*at least 13[45]/,
  )
  assert.throws(
    () => mixSound(plan({ voice: { file: 'voice.wav', at: 30 } }, 150), { root }),
    /past the plan/,
  )
  writeFileSync(join(root, 'assets/sound.m4a'), 'approved mix')
  assert.throws(() => mixSound(plan({ voice: 'voice.wav' }), { root }), /exists and was not made by this mix/)
  assert.equal(readFileSync(join(root, 'assets/sound.m4a'), 'utf8'), 'approved mix')
  mixSound(plan({ voice: 'voice.wav' }), { root, force: true })
  assert.ok(encodeAccepts(audioInfo(join(root, 'assets/sound.m4a')), 150))
})
