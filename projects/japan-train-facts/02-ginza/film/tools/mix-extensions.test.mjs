// Tests for the two opt-in mix.mjs extensions the remake's soundtrack needs:
//   mix.limit: true   -> normalize to the target and hold the true peak with a 4x-oversampled look-ahead limiter
//   cue.lowpass (Hz)  -> a 2-pole low-pass on that cue only (the plan's "low-passed impact")
// Run: node --test tools/mix-extensions.test.mjs   (FFmpeg needed; nothing touches the network)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { audioInfo, decodeMono, encodeAccepts, loudness, mixConfig, mixSound } from '../mix.mjs'

const scratch = mkdtempSync(join(tmpdir(), 'mix-ext-test-'))
process.on('exit', () => rmSync(scratch, { recursive: true, force: true }))
const ffmpeg = (...args) => {
  const r = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args])
  assert.equal(r.status, 0, String(r.stderr))
}
// A peaky stand-in for a dynamic take: a soft 150 Hz tone with a sharp click every 0.5 s (high crest factor,
// like plosives), so a plain gain to -16 LUFS would put the true peak far above -1 dBTP.
const voiceFile = join(scratch, 'peaky.wav')
ffmpeg(
  '-f',
  'lavfi',
  '-i',
  'aevalsrc=0.12*sin(2*PI*150*t)*(0.6+0.4*sin(2*PI*1.3*t))+0.9*exp(-400*mod(t\\,0.5))*sin(2*PI*900*t):s=48000:d=4.5',
  voiceFile,
)
const plan = (mix, frames = 150) => ({ title: 'Mix ext test', fps: 30, durationInFrames: frames, scenes: [], phrases: [], mix })
let n = 0
function project() {
  const root = join(scratch, 'p' + n++)
  mkdirSync(join(root, 'assets'), { recursive: true })
  writeFileSync(join(root, 'voice.wav'), readFileSync(voiceFile))
  return root
}

test('limit and lowpass are validated; both are off unless asked for', () => {
  const base = { voice: 'voice.wav', bed: false }
  assert.equal(mixConfig(plan(base)).limit, false)
  assert.equal(mixConfig(plan({ ...base, limit: true })).limit, true)
  assert.throws(() => mixConfig(plan({ ...base, limit: 'yes' })), /mix\.limit must be true or false/)
  const c = mixConfig(plan({ ...base, cues: [{ frame: 3, synth: 'impact', lowpass: 500 }, { frame: 9, synth: 'click' }] }))
  assert.equal(c.cues[0].lowpass, 500)
  assert.ok(!('lowpass' in c.cues[1]))
  assert.throws(
    () => mixConfig(plan({ ...base, cues: [{ frame: 3, synth: 'impact', lowpass: 10 }] })),
    /mix\.cues\[0\]\.lowpass \(Hz\) must be a number from 40 to 20000/,
  )
})

test('without limit a peaky take fails the -16 ±1 gate; with limit it passes, same length, peak held', () => {
  const mix = { voice: 'voice.wav', bed: false, target: -16, tolerance: 1, truePeak: -1 }
  assert.throws(() => mixSound(plan(mix), { root: project() }), /Mix gate failed: integrated loudness .*true-peak ceiling capped/)
  const root = project()
  const r = mixSound(plan({ ...mix, limit: true }), { root })
  const out = join(root, 'assets/sound.m4a'),
    level = loudness(out),
    info = audioInfo(out)
  assert.ok(Math.abs(level.integrated + 16) <= 1, 'integrated ' + level.integrated)
  assert.ok(level.truePeak <= -1, 'true peak ' + level.truePeak)
  assert.ok(encodeAccepts(info, 150))
  assert.equal(r.normalize.limitedByPeak, false)
  assert.ok(r.normalize.limiter && r.normalize.limiter.ceiling <= -1.5)
  // the limiter's look-ahead is compensated: the first click still starts on sample 0 of the take's place
  const x = decodeMono(out)
  let first = 0
  while (Math.abs(x[first]) < 0.05) first++
  assert.ok(first < 48 * 3, 'first click at sample ' + first)
  // a rerun is byte-identical
  const again = project()
  mixSound(plan({ ...mix, limit: true }), { root: again })
  assert.deepEqual(readFileSync(join(again, 'assets/sound.m4a')), readFileSync(out))
})

test('a lowpass cue loses its top and keeps its place; the report records it', () => {
  const run = (lowpass) => {
    const root = project()
    const cue = { frame: 30, file: 'voice.wav', ...(lowpass ? { lowpass } : {}) }
    const r = mixSound(plan({ voice: null, bed: false, cues: [cue], limit: true, target: -16, tolerance: 1 }), { root })
    const out = join(root, 'assets/sound.m4a')
    return { r, x: decodeMono(out), hi: decodeMono(out, 'highpass=f=600,highpass=f=600') }
  }
  const plain = run(0),
    low = run(200)
  assert.equal(low.r.cues[0].lowpass, 200)
  assert.ok(!('lowpass' in plain.r.cues[0]))
  // share of the energy above 600 Hz (FFmpeg's high-pass, twice)
  const energy = (x) => x.reduce((e, v) => e + v * v, 0)
  const ratio = (o) => energy(o.hi) / energy(o.x)
  // the 900 Hz clicks carry most of the plain cue; a 200 Hz 2-pole low-pass leaves mostly the 150 Hz tone
  assert.ok(ratio(low) < ratio(plain) * 0.1, 'low ' + ratio(low) + ' plain ' + ratio(plain))
  // nothing sounds before the cue frame in either
  const peakBefore = (x) => x.slice(0, 30 * 1600 - 400).reduce((m, v) => Math.max(m, Math.abs(v)), 0)
  assert.ok(peakBefore(low.x) < 1e-3 && peakBefore(plain.x) < 1e-3)
})
