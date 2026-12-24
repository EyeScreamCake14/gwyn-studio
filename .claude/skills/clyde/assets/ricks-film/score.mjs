#!/usr/bin/env node
// The film's own music and effects, all synthesised here. Run: node score.mjs
// Writes out/score.wav (the music, already ducked under the words), out/fx/*.wav (sounds mix.mjs has no synth for)
// and out/mix.json, the plan's "mix" block. Every time is a cue from timelineBeats.js, and a line of music is spread
// evenly between two cues, so the tempo follows the picture. Seeded noise and no clock: the same bytes on every run.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { BEAT, CLICKS, CUE, CUT, DARE, END, HOOK, LEAD } from './src/timelineBeats.js'
import { FPS, RATE, duckGains, mixConfig, noiseFrom, seedOf } from './mix.mjs'

const tau = Math.PI * 2, N = (END * RATE) / FPS, FLAP = LEAD + HOOK.flap[1]
const DUCK = 5 // dB the music drops while a word is spoken
const LICENCE = 'original (synthesized by score.mjs)'
let noise = noiseFrom(seedOf('score'))
const chance = (lo, hi) => lo + ((noise() + 1) / 2) * (hi - lo)
const blank = (seconds) => new Float32Array(Math.round(seconds * RATE))
const lay = (out, at, part, gain = 1) => {
  const from = Math.round(at * RATE)
  for (let i = Math.max(0, -from); i < part.length && from + i < out.length; i++) out[from + i] += part[i] * gain
  return out
}
// Something struck or plucked: partials of [frequency ratio, level, decay per second], each a dying sine.
function ring(f, partials, seconds) {
  const out = blank(seconds)
  for (const [ratio, level, decay] of partials) {
    const w = (tau * f * ratio) / RATE, r = Math.exp(-decay / RATE), a = 2 * r * Math.cos(w), b = r * r
    if (w > 2.6) continue
    for (let i = 1, y0 = 0, y = level * Math.sin(w); i < out.length; i++) [y0, y, out[i]] = [y, a * y - b * y0, out[i] + y]
  }
  return out
}
// A band-pass filter whose centre may move. A small q rings, 1 is wide.
const band = () => {
  let low = 0, mid = 0
  return (x, f, q) => {
    const k = 2 * Math.sin((Math.PI * f) / RATE)
    low += k * mid
    mid += k * (x - low - q * mid)
    return mid * q
  }
}
const hiss = (seconds, f, q, shape) => {
  const filter = band()
  return blank(seconds).map((_, i) => filter(noise(), typeof f === 'function' ? f(i / RATE) : f, q) * shape(i / RATE))
}
// 16-bit WAV, one channel per array.
function wav(path, ...channels) {
  const c = channels.length, b = Buffer.alloc(44 + channels[0].length * 2 * c)
  b.write('RIFF', 0), b.writeUInt32LE(b.length - 8, 4), b.write('WAVEfmt ', 8), b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20), b.writeUInt16LE(c, 22), b.writeUInt32LE(RATE, 24), b.writeUInt32LE(RATE * 2 * c, 28)
  b.writeUInt16LE(2 * c, 32), b.writeUInt16LE(16, 34), b.write('data', 36), b.writeUInt32LE(b.length - 44, 40)
  channels.forEach((x, k) => x.forEach((v, i) => {
    if (!(Math.abs(v) < 1)) throw Error(path + ' clips at ' + (i / RATE).toFixed(2) + ' s')
    b.writeInt16LE(Math.round(v * 32767), 44 + 2 * (i * c + k))
  }))
  writeFileSync(path, b)
}

// ---- the band ----
const left = new Float32Array(N), right = new Float32Array(N)
// Notes that ring past the last frame come round to the first, because the film loops.
function put(at, part, gain, pan) {
  const from = Math.round(at * RATE), l = gain * Math.cos(((1 + pan) * Math.PI) / 4), r = gain * Math.sin(((1 + pan) * Math.PI) / 4)
  part.forEach((v, i) => ((left[(from + i) % N] += v * l), (right[(from + i) % N] += v * r)))
}
const STRING = Array.from({ length: 14 }, (_, i) => i + 1)
const WOOD = [[108, 0.1, 38], [205, 0.17, 46], [292, 0.12, 52], [455, 0.06, 70]] // the box of the instrument, always the same pitch
// Three players, never quite together or in tune. High partials die first, which is what makes it a finger and not a bell.
function pizz(at, f, _, gain) {
  for (const [cents, late, level, pan] of [[0, 0, 1, -0.25], [-6, 0.006, 0.6, 0.05], [5, 0.011, 0.5, 0.35]]) {
    const partials = STRING.map((k) => [k * (1 + 0.0003 * k * k), Math.sin(Math.PI * k * 0.19) / k / (1 + ((k * f) / 1000) ** 2), 4 + 0.03 * f + 3 * k])
    const note = ring(f * 2 ** (cents / 1200), partials, 0.9)
    lay(note, 0, ring(1, WOOD, 0.2)), lay(note, 0, hiss(0.01, 1500, 0.9, (t) => 0.3 * (1 - t / 0.01)))
    put(at + late + chance(0, 0.003), note, gain * level * 0.5, pan)
  }
}
// Blown and bowed notes: harmonics at level(frequency), brighter as they get louder.
const tone = (level, attack, release, vibrato, pan) => (at, f, seconds, gain, swell = 0) => {
  const out = blank(seconds + release), levels = STRING.map((k) => level(k * f))
  let phase = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE, up = Math.min(1, t / (swell || attack)), down = Math.min(1, (seconds + release - t) / release)
    const loud = Math.sin((Math.PI / 2) * up) ** 2 * Math.sin((Math.PI / 2) * down) ** 2
    phase += ((tau * f) / RATE) * (1 + vibrato * Math.min(1, 2 * t) * Math.sin(tau * 5.2 * t))
    for (let k = 1; k <= 14; k++) out[i] += levels[k - 1] * loud ** (1 + 0.12 * k) * Math.sin(k * phase)
  }
  put(at, out, gain, pan)
}
const hump = (h, f, w) => Math.exp(-(((h - f) / w) ** 2))
const tuba = (at, f, seconds, gain) => tone((h) => 0.5 / (1 + (h / 200) ** 2), 0.025, 0.07, 0, 0.1)(at, f, Math.min(seconds, 0.2), gain)
const bassoon = tone((h) => 0.32 * hump(h, 440, 190) + 0.05 * hump(h, 1150, 250) + 0.12 / (1 + (h / 250) ** 2), 0.03, 0.06, 0.003, 0.25)
const cello = tone((h) => 0.4 / (1 + (h / 330) ** 2), 0.12, 0.16, 0.005, -0.15)
const celesta = (at, f, _, gain) => put(at, ring(f, [[1, 1, 5], [2, 0.08, 9], [4, 0.14, 16]], 1.1), gain * 0.3, 0.4)
const brush = (at, _, __, gain) => put(at, hiss(0.06, 7200, 0.8, (t) => Math.min(1, t / 0.006) * Math.exp(-55 * t)), gain, -0.35)

const hz = (note) => {
  const [, letter, bend, octave] = note.match(/^([A-G])([#b]?)(\d)$/)
  return 440 * 2 ** ((' C D EF G A B'.indexOf(letter) - 1 + (bend === '#') - (bend === 'b') + 12 * octave - 57) / 12)
}
// A line of music from one frame to another. '.' rests, '-' holds, '+' stacks, 'x' has no pitch, '|' only helps reading.
function play(voice, from, to, line, gain) {
  const cells = line.replaceAll('|', ' ').trim().split(/\s+/), step = (to - from) / cells.length
  cells.forEach((cell, i) => {
    if (cell === '.' || cell === '-') return
    let held = 1
    while (cells[i + held] === '-') held++
    const at = (from + step * (i + (i % 2) * 0.08)) / FPS + chance(0, 0.004) // off-beats sit back a little: that is the bounce
    const loud = gain * chance(0.88, 1.06)
    for (const note of cell.split('+')) voice(at, note === 'x' ? 0 : hz(note), (held * step) / FPS, loud)
  })
}

// 1. The last frame's upbeat lands here, then tiptoe. The band holds its breath for the clack on "four". 98 bpm
play(pizz, 0, FLAP, 'D2+D3+F3 . . . A2 . . . | D3 . . . A2 . G#2 . | A2 . . . C#3 . . .', 0.8)
play(pizz, 0, FLAP, '. . . . . . F3+A3 . | . . F3+A3 . . . . . | . . E3+G3 . . . . .', 0.3)
play(pizz, FLAP, BEAT[2], '. . . . D3 . F3 . | A3 G#3 A3 . Bb3 . A3 C#3', 0.65)
play(tuba, FLAP, BEAT[2], '. . . . D2 . . . | D2 . . . A2 . . .', 0.5)
// 2. The groove, with a hole for "None!" and a run as ten guards pop up. 104 bpm
play(pizz, BEAT[2], BEAT[3], 'D4 . F4 . A4 G#4 A4 . | . . Bb3 A3 . D4 E4 F4 | G4 A4 . . E4 C#4', 0.6)
play(pizz, BEAT[2], BEAT[3], '. . F3+A3 . . . F3+A3 . | . . . . . . F3+A3 . | . . . . . .', 0.35)
play(tuba, BEAT[2], BEAT[3], 'D2 . . . A2 . . . | D2 . . . . . A2 . | D2 . . . A2 .', 0.7)
play(brush, BEAT[2], BEAT[3], '. x . x . x . x | . . . . . x . x | . . . . . x', 0.3)
// 3. The same mistake in the mirror: the tune upside down, on the bassoon, then nerves. 108 bpm
play(bassoon, BEAT[3], BEAT[4], 'A3 . F3 . D3 E3 D3 . | C#3 . D3 . F3 . . . | . . . . . . . . | . . . .', 0.3)
play(pizz, BEAT[3], BEAT[4], '. . F3+A3 . . . F3+A3 . | . . E3+G3 . . . F3+A3 . | G#3 . A3 . G#3 . A3 . | D3 F3 A3 C#4', 0.45)
play(tuba, BEAT[3], BEAT[4], 'D2 . . . A2 . . . | A2 . . . D2 . . . | . . . . . . . . | D2 . A2 .', 0.7)
play(brush, BEAT[3], BEAT[4], '. x . x . x . x | . x . x . x . x | . . . x . . . x | . x . x', 0.3)
// 4. Up a key and twice as busy while the number climbs. Two questions break off, then "No." gets its button. 109 bpm
play(pizz, BEAT[4], CUE.bell, 'E3 G3 B3 G3 E3 G3 B3 G3 F#3 A3 C4 A3 F#3 A3 C4 A3 | G3 B3 D4 B3 A3 C4 E4 C4 E4 . . . . . . . | . . . . . . . . . . . . . . . . | . . . . B2 . E2 .', 0.5)
play(pizz, CUE.askWarden, CUE.askCaptain, 'B3 C4 D#4 . . . . .', 0.45)
play(pizz, CUE.askCaptain, CUE.no, 'C4 C#4 E4 . . . . . . .', 0.45)
play(pizz, BEAT[4], CUE.bell, '. . E3+G3 . . . E3+G3 . | . . F#3+A3 . . . . . | . . . . . . . . | . . . .', 0.3)
play(tuba, BEAT[4], CUE.bell, 'E2 . B2 . E2 . B2 . | E2 . B2 . E2 . . . | . . . . . . . . | . . B2 E2', 0.7)
play(brush, BEAT[4], CUE.bell, 'x x x x x x x x x x x x x x x x | x x x x x x x x x . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . .', 0.22)
// 5. Noon: one slow warm line, cut off before its last note. 95 bpm
play(cello, CUE.bell, CUE.tip + 10, 'G3 - - - B3 - - - | D4 - - - C4 - B3 - | A3 - - - F#3', 0.5)
// 7. A panicky gallop, then a semitone higher and faster, chopped off as the duck lands. 103 then 116 bpm
play(pizz, BEAT[7], CUE.slam, 'E3 . E3 E3 G3 . G3 G3 A3 . A3 A3 B3 . D#4 D#4', 0.65)
play(tuba, BEAT[7], CUE.slam, 'E2 . B2 . E2 . B2 .', 0.75)
play(brush, BEAT[7], CUE.slam, 'x . x x x . x x x . x x x . x x', 0.3)
play(pizz, CUE.slam, CUE.land, 'F2+F3+C4 . . . F3 . F3 F3 | G#3 . G#3 G#3 A#3 . A#3 A#3 | B3 . B3 B3 C4 . E4 G4', 0.7)
play(tuba, CUE.slam, CUE.land, 'F2 . F2 . C2 . F2 . C2 . C2 .', 0.8)
play(brush, CUE.slam, CUE.land, '. . . . x . x x x . x x x . x x x . x x x . x x', 0.32)
// 9. One low string swells into the crane.
for (const [note, level] of [['A1', 0.28], ['A2', 0.32]]) cello(CUE.points / FPS, hz(note), (CUE.squeeze[0] - CUE.points) / FPS, level, (CUE.squeeze[0] - CUE.points) / FPS)
// 10. A rising pluck on each link of the loop, and each link keeps ticking under the next. The pulse tightens as it goes round.
const LINKS = [CUE.squeeze[0], CUE.pour[0], CUE.arrive[0], CUE.jump, BEAT[11]]
;[['A3 C4', 'D4+D3 . D3 A2'], ['C4 E4', 'F4+F3 . F3 A3 F3'], ['E4 G4', 'A4+A3 . F3 A3 D4 F3 A3 D4 F3 A3 D4'], ['A4 C#5', 'D5+D4+D3+D2 . . .']].forEach(([lead, line], i) => {
  play(pizz, LINKS[i] - 6, LINKS[i], lead, 0.55)
  play(pizz, LINKS[i], LINKS[i + 1], line, 0.6)
  play(tuba, LINKS[i], LINKS[i + 1], ['D2', 'F2', 'A2', 'D2'][i], 0.8)
})
// 11. A light pulse for the lesson. It waits through "The ducks call it", and the plop is on "lunch". 102 bpm
play(pizz, BEAT[11], CUE.tails, 'F3 . C3 . F3 . C3 . | C3 . G2 . C3 . E3 . | D3 . A2 . D3 F3 A3 . | Bb2 . F3 . Bb2 . D3 . | A2 . . .', 0.55)
play(brush, BEAT[11], CUE.tails, '. . x . . . x . | . . x . . . x . | . . x . . . x . | . . x . . . x . | . . . .', 0.25)
play(celesta, BEAT[11], CUE.tails, '. . . . . . . . | . . . . . . . . | . . . . . A4 C5 . | . . . . . . . E5 | C#5 . . .', 0.3)
pizz(CUE.tails / FPS, hz('D3'), 0, 0.6), tuba(CUE.tails / FPS, hz('D2'), 0.2, 0.9)
// 12. Warm and settled, in the major. The bird crosses the lens on the home chord. The clack leaves it hanging. 105 bpm
play(cello, BEAT[12], CUE.three, 'F#3 - A3 - B3 - A3 - G3 - E3 - | D3 - - - - - . .', 0.42)
play(pizz, BEAT[12], CUE.three, '. . F#3+A3 . . . G3+B3 . . . G3+C#4 . | . . F#3 . A3 . D4 C#4', 0.4)
play(tuba, BEAT[12], CUE.three, 'D2 . . . G2 . . . A2 . . . | D2 . . . . . . .', 0.6)
play(celesta, BEAT[12], CUE.three, '. . . . . A5 F#5 E5 D5 B4 A4 G4 | F#4 . . . . . . .', 0.22)
// 13. Tiptoe again. One upbeat, and the first frame answers it. 115 bpm
play(pizz, BEAT[13], END, 'D3 . F3 . A3 G#3 A3 . . . . .', 0.6)
play(pizz, CUE.set, END, 'A2+C#4+G4', 0.75)
play(tuba, CUE.set, END, 'A2', 0.8)

// A small room: four echoes a side, darker each time round, then smeared. It starts a second early to catch the loop.
function room(dry, times) {
  const run = (x, seconds, step) => {
    const line = blank(seconds), out = new Float32Array(N), state = { low: 0 }
    for (let i = -RATE, p = 0; i < N; i++, p = (p + 1) % line.length) {
      const y = step(x[(i + N) % N], line, p, state)
      if (i >= 0) out[i] = y
    }
    return out
  }
  let wet = new Float32Array(N)
  for (const s of times)
    lay(wet, 0, run(dry, s, (x, line, p, m) => {
      const y = line[p]
      m.low += 0.55 * (y - m.low)
      line[p] = x + 10 ** ((-3 * s) / 0.45) * m.low
      return y
    }))
  for (const s of [0.0053, 0.0019])
    wet = run(wet, s, (x, line, p) => {
      const y = line[p] - 0.6 * x
      line[p] = x + 0.6 * y
      return y
    })
  return wet
}
const wet = [room(left, [0.0231, 0.0287, 0.0331, 0.0379]), room(right, [0.0243, 0.0271, 0.0347, 0.0367])]
const spoken = new Uint8Array(END), words = JSON.parse(readFileSync('assets/film-words.json', 'utf8'))
words.forEach(({ start, end }, i) => {
  const next = words[i + 1]?.start
  spoken.fill(1, Math.floor(start * FPS), Math.ceil((next - end < 0.25 ? next : end) * FPS))
})
const under = duckGains(spoken, DUCK, RATE)
const music = [left, right].map((dry, c) => dry.map((x, i) => {
  // Stops dead means the room stops too: two frames from full to nothing.
  const f = (i / RATE) * FPS, cut = f > CUE.land && f < CUE.points ? CUE.land : f > CUE.tip && f < BEAT[7] ? CUE.tip : f
  return 0.4 * (x + 0.16 * wet[c][i]) * under[i] * Math.max(0, 1 - (f - cut) / 2)
}))

// ---- the effects ----
mkdirSync('out/fx', { recursive: true })
const sounds = {}
// sync is where the hit is, in seconds. Left out, it is the loudest hundredth of a second.
function save(name, x, sync) {
  let peak = 0, best = 0, at = 0
  for (const v of x) peak = Math.max(peak, Math.abs(v))
  for (let i = 0, sum = 0; i < x.length; i++) {
    sum += x[i] ** 2 - (x[i - 480] ?? 0) ** 2
    if (sum > best) [best, at] = [sum, Math.max(0, i - 240)]
  }
  const file = `out/fx/${name}.wav`, tail = 0.02 * RATE
  wav(file, x.map((v, i) => ((v * 0.8) / peak) * Math.min(1, (x.length - 1 - i) / tail)))
  sounds[name] = { file, licence: LICENCE, sync: +(sync ?? at / RATE).toFixed(3) }
}
const seconds = ([from, to]) => (to - from) / FPS

function quack(f, len) {
  const one = band(), two = band(), three = band(), out = blank(len)
  for (let i = 0, phase = 0, shake = 0; i < out.length; i++) {
    const t = i / RATE / len
    shake += 0.01 * (noise() - shake)
    phase += (f * (1.12 - 0.3 * t + 1.2 * shake)) / RATE
    const buzz = (2 * (phase % 1) - 1) * (1 + 0.4 * Math.sin(Math.PI * phase)) // every other pulse is weaker: the rasp
    const open = Math.sin(Math.PI * Math.min(1, t * 1.15)) // the bill opens and shuts: "wack"
    out[i] = Math.min(1, t * 14) * Math.min(1, (1 - t) * 5) * Math.tanh(4 * (one(buzz, 750 + 600 * open, 0.22) + 0.7 * two(buzz, 2050 + 350 * open, 0.16) + 0.25 * three(buzz, 3300, 0.2)))
  }
  return out
}
save('quack', quack(285, 0.24))
// Two flat wet feet, a hair apart.
const slap = blank(0.25)
for (const [at, level] of [[0, 1], [0.028, 0.55]])
  lay(slap, at, hiss(0.12, 1300, 0.9, (t) => 5 * Math.min(1, t / 0.001) * Math.exp(-55 * t)), level), lay(slap, at, ring(1, [[165, 1, 40], [92, 0.7, 30]], 0.2), level)
save('slap', slap)
// Crust breaking: a burst of tiny snaps for every mouth.
const bites = (out, mouths, spread, low, high) => {
  for (let m = 0; m < mouths; m++) {
    const at = m ? chance(0, spread) : 0
    for (let k = 0; k < 16; k++) {
      const late = 0.13 * chance(0, 1) ** 2.2, len = chance(0.004, 0.012)
      lay(out, at + late, hiss(len, chance(low, high), 0.5, (t) => 1 - t / len), (m ? 0.35 : 1) * (1 - 5 * late))
    }
  }
  return out
}
save('crunch', bites(blank(0.32), 10, 0.09, 700, 4200))
const munch = blank(seconds([CUE.helmetsOff, CUE.toss]))
for (let t = 0; t < munch.length / RATE - 0.3; t += chance(0.1, 0.22)) lay(munch, t, bites(blank(0.2), 1, 0, 350, 1500), chance(0.4, 1))
save('munch', munch, 0)
const patter = (len, crumbs) => {
  const out = blank(len + 0.1)
  for (let k = 0; k < crumbs; k++) {
    const t = chance(0, 1), f = chance(1500, 4200)
    lay(out, len * t, ring(f, [[1, 1, 260], [2.3, 0.6, 400]], 0.03), chance(0.2, 1) * Math.min(1, 8 * t, 3 * (1 - t) + 0.1))
  }
  return out
}
save('patter', patter(seconds(CUE.stream1), 90), 0)
save('past', patter(seconds(CUE.crumbs) + 0.15, 130), 0)
save('pour', patter(seconds(CUE.pour), 230), 0)
const TIN = [[232, 0.9, 20], [418, 1, 17], [655, 0.6, 24], [1010, 0.4, 32], [1630, 0.22, 45], [2600, 0.1, 70]]
const tin = (f, len = 0.4) => ring(f, TIN, len)
save('clunk', tin(1))
const clunks = tin(0.95, 0.6)
for (let k = 0; k < 7; k++) lay(clunks, chance(0.03, 0.16), tin(chance(0.8, 1.35)), chance(0.15, 0.4))
save('clunks', clunks)
// Helmets rocking to rest: each rock later and softer than the one before, the last on the cue.
const rest = seconds([CUE.dominoes[0], CUE.potStop]), wobble = blank(rest + 0.3)
for (let k = 0; k < 9; k++) lay(wobble, rest * (k / 8) ** 1.5, tin(k % 2 ? 1.5 : 1.35, 0.3), 1 - 0.095 * k)
save('wobble', wobble, rest)
// A forehead on a baking tray. Each partial is a pair 7 Hz apart, and the beating is the joke.
const gong = [[196, 1, 2.4], [298, 0.7, 2.8], [392, 0.8, 3.2], [537, 0.6, 4.5], [667, 0.4, 7], [902, 0.3, 11], [1156, 0.2, 16]]
save('gong', lay(ring(1, gong.flatMap(([f, a, d]) => [[f, a, d], [f + 7, a * 0.55, d]]), 1.2), 0, ring(1, [[118, 2, 28]], 0.3)))
save('bell', ring(392, [[0.5, 0.5, 1.1], [1, 0.7, 1.5], [1.25, 0.35, 2], [1.5, 0.2, 2.4], [2, 0.7, 2.8], [3, 0.22, 4.5], [4, 0.1, 7]], 3.2))
// Water: the hole a falling thing leaves closes with a rising note.
const drop = (f, len) => blank(len).map((_, i) => ((t) => Math.sin(tau * f * (t + 7 * t * t)) * Math.min(1, t * 200) * Math.exp((-4.5 * t) / len))(i / RATE))
save('plop', lay(drop(190, 0.3), 0, hiss(0.25, 900, 0.9, (t) => 0.5 * Math.exp(-22 * t))))
save('plip', drop(430, 0.14))
// Ten ducks come down on the water, one for each click of the sign.
const splashes = blank(seconds(CUE.arrive) + 0.5)
for (const { f } of CLICKS) {
  if (f < CUE.arrive[0] || f > CUE.arrive[1]) continue
  const at = seconds([CUE.arrive[0], f]), level = chance(0.6, 1)
  lay(splashes, at, hiss(0.4, (t) => 1900 - 2400 * t, 1, (t) => 2 * Math.min(1, t / 0.008) * Math.exp(-13 * t)), level), lay(splashes, at + 0.03, drop(chance(240, 420), 0.2), 0.5 * level)
}
save('splashes', splashes, 0)
// Few enough birds that the beats stay lumpy. More of them average out to wind.
const flock = (len, birds, shape) => {
  const out = blank(len)
  for (let b = 0; b < birds; b++) {
    const rate = chance(8, 10.5), from = chance(0, 1)
    lay(out, 0, hiss(len, chance(420, 1000), 0.7, (t) => Math.max(0, Math.sin(tau * (rate * t + from))) ** 3 * shape(t / len)), chance(0.5, 1))
  }
  return out
}
save('swarm', flock(seconds(CUE.swarm), 7, (t) => Math.min(1, 1.6 * t + 0.1) * Math.min(1, 6 * (1 - t))), 0)
save('lift', flock(seconds([CUE.lift[0], CUE.wipe[1]]), 7, (t) => Math.min(1, 3 * t + 0.05) * Math.min(1, 2.5 * (1 - t))), 0)
save('whoosh', hiss(0.9, (t) => 260 + 700 * hump(t, 0.45, 0.2), 0.8, (t) => hump(t, 0.45, 0.15)), 0.45)
const knock = (f) => ring(f, [[1, 1, 50], [2.42, 0.45, 80], [3.9, 0.15, 130]], 0.15)
// Forks laid down one after another, outward from the middle and away.
const ripple = blank(seconds(CUE.lower) + 0.2)
for (let k = 0; k < 26; k++) lay(ripple, seconds(CUE.lower) * (k / 26) ** 0.92 + chance(0, 0.02), knock(chance(430, 760)), (1 - 0.028 * k) * chance(0.6, 1))
save('ripple', ripple, 0)
// Something heavy on the deck: the last flap at two hundred, a fork butt, two armies landing.
save('thud', lay(ring(1, [[92, 1.2, 15], [185, 0.8, 26], [312, 0.7, 36], [890, 0.25, 60]], 0.5), 0, hiss(0.04, 1700, 0.9, (t) => 1.5 * Math.exp(-90 * t))))
const boots = blank(seconds(CUE.squeeze) + 0.2)
for (let k = 0; k < 6; k++)
  for (let foot = 0; foot < 5; foot++)
    lay(boots, k * 0.28 + chance(0, foot ? 0.035 : 0.002), lay(ring(1, [[88, 1, 34], [143, 0.6, 42]], 0.2), 0, hiss(0.07, 750, 0.8, (t) => 2.6 * Math.exp(-50 * t))), foot ? 0.4 : 0.8)
save('boots', boots, 0)
save('spring', blank(0.7).map((_, i) => ((t) => Math.sin(tau * 250 * t * (1 + 0.5 * t) + 4 * Math.exp(-3 * t) * Math.sin(tau * 17 * t)) * Math.min(1, t * 250) * Math.exp(-6.5 * t))(i / RATE)))
save('fweet', lay(blank(0.36).map((_, i) => ((t) => Math.sin(tau * (1500 * t + (850 / 8) * (1 - Math.cos(8 * Math.min(t, 0.39))))) * Math.min(1, t * 40) * Math.exp(-3 * t) * Math.min(1, (0.36 - t) * 20))(i / RATE)), 0, hiss(0.3, 2100, 0.4, (t) => 0.35 * Math.exp(-6 * t))))
save('chalk', lay(hiss(0.07, 2900, 0.7, (t) => Math.exp(-70 * t)), 0, knock(1300), 0.25))

// ---- the cue sheet ----
const cues = [], add = (frame, name, gain) => cues.push({ frame: Math.round(frame), [sounds[name] ? 'sound' : 'synth']: name, gain })
const spread = ([from, to], n, each) => { for (let k = 0; k < n; k++) each(from + ((to - from) * k) / (n - 1), k) }
wav('out/score.wav', ...music)
sounds.score = { file: 'out/score.wav', licence: LICENCE, sync: 0 }
add(0, 'score', 0)
// 1. Dive, wing, clack, hat.
add(DARE.captain.take + 3, 'swish', -10), add(LEAD + 18, 'swish', -14), add(FLAP, 'clack', -2), add(LEAD + HOOK.hat.clink, 'ping', -12)
// The sign's clacks: one every two frames at most, softer the faster they run. Four of them are blows.
noise = noiseFrom(seedOf('clacks'))
const HARD = [FLAP, CUE.slam, CUE.three, ...[212, 213].map((n) => CLICKS.find((c) => c.n === n).f)]
CLICKS.reduce((last, { f }, i) => {
  if (f === FLAP) return f
  const hard = HARD.includes(f)
  if (!hard && (f - last < 2 || HARD.includes(f + 1))) return last
  const gap = Math.min(f - last, (CLICKS[i + 1]?.f ?? END) - f, 12)
  add(f, 'clack', f === CUE.slam ? 8 : hard ? -1 : f === CUE.haul[1] ? -2 : Math.round(-6 + 0.3 * gap + chance(-1, 1)))
  return f
}, -99)
// 2
CUE.chalkMen.forEach((f) => add(f, 'pencil', 2))
add(CUE.whistle, 'fweet', -17), spread(CUE.ten, 10, (f, k) => add(f, 'pop', -4 - (k % 3))), add(CUE.slip, 'swish', -6)
add(CUE.bite1, 'crunch', -11), add(CUE.stream1[0], 'patter', -20)
// 3
CUE.chalkHelmets.forEach((f, k) => add(f, 'chalk', k < 10 ? -18 : -14))
add(CUE.sweat, 'ping', -6), add(CUE.stamp, 'thud', -13), spread(CUE.twenty, 10, (f, k) => add(f, 'pop', -3 - (k % 3))), add(CUE.bite2, 'crunch', -9)
// 4. Two breaths, cut short.
add(CUE.more[0], 'patter', -22), add(CUE.askWarden, 'squeak', 2), add(CUE.askCaptain, 'squeak', 2)
// 5
add(CUE.bell, 'bell', -15), [0, 3, 5, 9].forEach((d) => add(CUE.down + d, 'clack', -11 - d / 2)), add(CUE.helmetsOff, 'clunks', -18), add(CUE.helmetsOff, 'munch', -22)
add(CUE.toss, 'swish', -6), add(CUE.catch, 'step', -6), add(CUE.bite3, 'crunch', -15)
// 6
add(CUE.tip, 'clunks', -7), add(CUE.crumbs[0], 'past', -6), add(CUE.haul[0] + 5, 'squeak', -2)
// 7
add(CUE.swarm[0], 'swarm', -14), add(CUE.slam, 'thud', -4), add(CUE.armsUp, 'swish', -4), add(CUE.rollLands, 'step', -2), add(CUE.rollLands, 'bounce', -8), add(CUE.glint, 'ping', 0)
// 8
spread([CUE.surge, CUE.land - 2], 7, (f) => add(f, 'step', -5)), add(CUE.land, 'slap', -5), add(CUE.land + 6, 'quack', -6), add(CUE.forkGone, 'swish', 0), add(CUE.gong, 'gong', -2)
spread(CUE.dominoes, 6, (f, k) => add(f, 'clunk', -13 - k)), add(CUE.potStop, 'wobble', -10), add(CUE.second, 'slap', -8)
// 9, and one quack in the quiet
spread(CUE.getUp, 3, (f, k) => add(f, 'clunk', -24 + k)), add(CUE.points, 'swish', -8), add(BEAT[10] - 8, 'quack', -12)
// 10. The armies leap on the cue and come down 11 to 16 frames later.
add(CUE.squeeze[0], 'boots', -7), add(CUE.pour[0], 'pour', -19), add(CUE.arrive[0], 'splashes', -16), add(CUE.jump, 'clunks', -10), add(CUE.jump + 12, 'thud', -6)
// 11. Feet come down 9 to 15 frames after the hop on CUE.raise. The late ducks tip up 14, 20 and 26 frames after the rest.
add(CUE.raise + 12, 'step', -4), add(CUE.lower[0], 'clunk', -20), add(CUE.lower[0], 'ripple', -13), add(CUE.tails, 'plop', -8), [14, 20, 26].forEach((d) => add(CUE.tails + d, 'plip', -16 - d / 6))
// 12
add(CUE.leave[0], 'boots', -11), add(CUE.lift[0], 'lift', -16), add(CUT, 'whoosh', -6), add(CUE.snail, 'spring', -17)
// 13. Two halves of a roll fall for 11 frames and bounce, the Warden's 5 behind. Two scuffles, and a rattle as both men land.
;[11, 16, 22, 27].forEach((d, k) => add(CUE.bounce + d, 'bounce', -4 - 3 * k)), add(CUE.hop, 'rub', 2), add(CUE.hop + 4, 'rub', 0), add(CUE.hop + 17, 'clunk', -11)

// A fixed seed, so these sounds stay the same whatever the plan is called.
const mix = { voice: 'out/film-voice.wav', bed: false, seed: seedOf('The Sign That Nearly Started a War, beat 1'), sounds, cues: cues.sort((a, b) => a.frame - b.frame) }
mixConfig({ fps: FPS, durationInFrames: END, mix }) // throws on anything mix.mjs would refuse
writeFileSync('out/mix.json', JSON.stringify(mix, null, 2) + '\n')
console.log(`out/score.wav · ${END / FPS} s · ${Object.keys(sounds).length - 1} effects · ${cues.length} cues`)
